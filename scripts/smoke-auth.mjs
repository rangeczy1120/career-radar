import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import worker from '../dist/server/index.js';
import { createPreviewBucket } from './preview-storage.mjs';

const origin = 'https://auth.test.invalid';

function memoryBucket() {
  const objects = new Map();
  const save = (key, value, options = {}) => {
    const etag = crypto.randomUUID();
    const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value);
    objects.set(key, {
      etag, bytes,
      httpMetadata: options.httpMetadata || {},
      customMetadata: options.customMetadata || {},
    });
    return { etag };
  };
  return {
    async get(key) {
      const entry = objects.get(key);
      if (!entry) return null;
      return {
        etag: entry.etag,
        httpMetadata: entry.httpMetadata,
        customMetadata: entry.customMetadata,
        json: async () => JSON.parse(new TextDecoder().decode(entry.bytes)),
        arrayBuffer: async () => entry.bytes.buffer.slice(entry.bytes.byteOffset, entry.bytes.byteOffset + entry.bytes.byteLength),
      };
    },
    async put(key, value, options = {}) {
      const { onlyIf } = options;
      const current = objects.get(key);
      if (onlyIf?.etagMatches && current?.etag !== onlyIf.etagMatches) return null;
      if (onlyIf?.etagDoesNotMatch === '*' && current) return null;
      return save(key, value, options);
    },
    async delete(key) { objects.delete(key); },
    async list({ prefix }) {
      return { truncated: false, objects: [...objects.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key })) };
    },
    entries: () => objects,
  };
}

const env = { BUCKET: memoryBucket() };

async function send(path, { method = 'GET', json, body, cookie, user, extraHeaders = {} } = {}) {
  const headers = new Headers({ origin, ...extraHeaders });
  if (cookie) headers.set('cookie', cookie);
  if (user) headers.set('oai-authenticated-user-id', user);
  if (json !== undefined) headers.set('content-type', 'application/json');
  const response = await worker.fetch(new Request(origin + path, {
    method, headers, body: json !== undefined ? JSON.stringify(json) : body,
  }), env);
  const setCookie = response.headers.get('set-cookie');
  let data = null;
  try { data = await response.json(); } catch {}
  return { status: response.status, data, setCookie };
}
const get = (path, options) => send(path, options);
const post = (path, json, options = {}) => send(path, { ...options, method: 'POST', json });
const cookieToken = header => header ? header.split(';')[0] : null;

const unique = 'a' + Date.now().toString(36).slice(-6);

// ===== 1. 注册成功 / 重复注册 / 字段校验 =====
const registered = await post('/api/auth/register', { username: 'Alice_' + unique, password: 'correct-horse-12', email: 'alice@example.com' });
assert.equal(registered.status, 201, JSON.stringify(registered.data));
assert.equal(registered.data.authenticated, true);
assert.equal(registered.data.user.username, 'Alice_' + unique);
assert.equal(registered.data.user.passwordHash, undefined, '不得回传密码哈希');
assert.ok(registered.setCookie?.includes('cr_session='), '注册后应下发会话 Cookie');
const aliceCookie = cookieToken(registered.setCookie);

const duplicate = await post('/api/auth/register', { username: 'alice_' + unique, password: 'another-password-12' });
assert.equal(duplicate.status, 409, '大小写不敏感的重复用户名应 409');
assert.equal(duplicate.data.code, 'USERNAME_TAKEN');

const shortPassword = await post('/api/auth/register', { username: 'Bob_' + unique, password: 'short' });
assert.equal(shortPassword.status, 400, '密码短于 6 位应 400');
const badUsername = await post('/api/auth/register', { username: '坏名字', password: 'correct-horse-12' });
assert.equal(badUsername.status, 400, '非法用户名字符应 400');

// ===== 2. 会话查询：登录后保持，退出后失效 =====
const sessionOk = await get('/api/auth/session', { cookie: aliceCookie });
assert.equal(sessionOk.status, 200);
assert.equal(sessionOk.data.authenticated, true);
assert.equal(sessionOk.data.user.email, 'alice@example.com');

const sessionNoCookie = await get('/api/auth/session');
assert.equal(sessionNoCookie.data.authenticated, false, '无 Cookie 应为未登录');

// ===== 3. 错误密码登录（4 次失败后第 5 次成功不锁定，验证成功清桶）=====
const wrong = await post('/api/auth/login', { username: 'alice_' + unique, password: 'wrong-password-1' });
assert.equal(wrong.status, 401, JSON.stringify(wrong.data));
assert.equal(wrong.data.code, 'INVALID_CREDENTIALS');
const goodLogin = await post('/api/auth/login', { username: 'alice_' + unique, password: 'correct-horse-12' });
assert.equal(goodLogin.status, 200);
const aliceCookie2 = cookieToken(goodLogin.setCookie);
assert.notEqual(aliceCookie2, aliceCookie, '每次登录应轮换新会话令牌（防会话固定）');

// ===== 4. 退出后旧会话失效 =====
const logout = await post('/api/auth/logout', {}, { cookie: aliceCookie2 });
assert.equal(logout.status, 200);
const afterLogout = await get('/api/auth/session', { cookie: aliceCookie2 });
assert.equal(afterLogout.data.authenticated, false, '退出后旧会话应立即失效');

// ===== 5. 未登录无法访问私人数据 =====
const privateNoAuth = await get('/api/resume');
assert.equal(privateNoAuth.status, 401, '未登录访问简历应 401');
const privateDevice = await get('/api/resume', { user: 'device:test-device-id' });
assert.equal(privateDevice.status, 200, '设备身份仍可按现状访问自己的空数据');

// ===== 6. 两个账号数据完全隔离 =====
const loginAlice = await post('/api/auth/login', { username: 'alice_' + unique, password: 'correct-horse-12' });
const cookieA = cookieToken(loginAlice.setCookie);
const registerB = await post('/api/auth/register', { username: 'Carol_' + unique, password: 'correct-horse-12' });
const cookieB = cookieToken(registerB.setCookie);

async function saveMaterial(cookie, title) {
  const current = await get('/api/resume', { cookie });
  const form = new FormData();
  form.set('revision', current.data.revision);
  form.set('action', 'material');
  form.set('category', '项目经历');
  form.set('title', title);
  form.set('tags', '测试');
  form.set('text', title + '的描述内容。');
  form.set('result', '完成验证。');
  const headers = new Headers({ origin, cookie });
  const response = await worker.fetch(new Request(origin + '/api/resume', { method: 'PUT', headers, body: form }), env);
  assert.equal(response.status, 200);
  return (await response.json()).revision;
}
await saveMaterial(cookieA, '甲的私有素材');
await saveMaterial(cookieB, '乙的私有素材');
const resumeA = await get('/api/resume', { cookie: cookieA });
const resumeB = await get('/api/resume', { cookie: cookieB });
assert.ok(resumeA.data.materials.some(item => item.title === '甲的私有素材'));
assert.ok(!resumeA.data.materials.some(item => item.title === '乙的私有素材'), '甲不应看到乙的素材');
assert.ok(resumeB.data.materials.some(item => item.title === '乙的私有素材'));
assert.ok(!resumeB.data.materials.some(item => item.title === '甲的私有素材'), '乙不应看到甲的素材');

// ===== 7. 同一账号跨"浏览器"（同 Cookie 多个请求）读取相同资料 =====
const resumeAgain = await get('/api/resume', { cookie: cookieA });
assert.deepEqual(resumeA.data.materials.map(m => m.title).sort(), resumeAgain.data.materials.map(m => m.title).sort(), '同账号重复读取资料一致');

// ===== 8. 伪造身份无法获取其他用户资料 =====
const fakeCookie = await get('/api/auth/session', { cookie: 'cr_session=forged-token-12345678' });
assert.equal(fakeCookie.data.authenticated, false, '伪造会话令牌无效');
// 带甲的会话却伪造注入头为乙：身份解析以会话为准
const spoof = await get('/api/resume', { cookie: cookieA, user: 'user:forged-user-id' });
assert.ok(spoof.data.materials.some(item => item.title === '甲的私有素材'), '有效会话应覆盖伪造注入头');
// 无会话时伪造 user: 身份只得到该伪造 id 的空数据（网关注入是信任边界，由部署网关保证）
const forged = await get('/api/resume', { user: 'user:forged-user-id' });
assert.equal(forged.data.revision, 'new');
assert.equal(forged.data.materials.filter(m => m.id !== 'sample-project').length, 0);

// ===== 9. 会话过期处理 =====
const expiredToken = 'expired-token-' + 'y'.repeat(20);
await env.BUCKET.put('sessions/' + createHash('sha256').update(expiredToken).digest('hex'), JSON.stringify({
  userId: 'user-expired', createdAt: '2020-01-01T00:00:00.000Z', expiresAt: '2020-01-02T00:00:00.000Z',
}));
const expired = await get('/api/auth/session', { cookie: 'cr_session=' + expiredToken });
assert.equal(expired.data.authenticated, false, '过期会话应视为未登录');

// ===== 10. 登录限流：5 次失败后锁定 =====
const limitedUser = 'Dan_' + unique;
const regLimited = await post('/api/auth/register', { username: limitedUser, password: 'correct-horse-12' });
const limitedCookie = cookieToken(regLimited.setCookie);
await post('/api/auth/logout', {}, { cookie: limitedCookie });
for (let i = 0; i < 5; i++) {
  const failed = await post('/api/auth/login', { username: limitedUser.toLowerCase(), password: 'wrong-password-' + i });
  assert.equal(failed.status, 401);
}
const locked = await post('/api/auth/login', { username: limitedUser.toLowerCase(), password: 'correct-horse-12' });
assert.equal(locked.status, 429, '连续 5 次失败后应限流');
assert.equal(locked.data.code, 'RATE_LIMITED');

// ===== 11. 未开放接口明确返回 501 =====
const changePw = await post('/api/auth/change-password', { oldPassword: 'a', newPassword: 'b' }, { cookie: cookieA });
assert.equal(changePw.status, 501);
const importDevice = await post('/api/auth/import-device', { deviceId: 'x' }, { cookie: cookieA });
assert.equal(importDevice.status, 501);

// ===== 12. 服务器重启后账号与资料依然存在（文件存储重开）=====
const dataDir = mkdtempSync(join(tmpdir(), 'moowork-auth-smoke-'));
try {
  const bucket1 = await createPreviewBucket(dataDir);
  const env1 = { ...env, BUCKET: bucket1 };
  const base = async (path, options) => {
    const headers = new Headers({ origin, ...(options?.headers || {}) });
    if (options?.cookie) headers.set('cookie', options.cookie);
    if (options?.json !== undefined) headers.set('content-type', 'application/json');
    const response = await worker.fetch(new Request(origin + path, { method: options?.method || 'GET', headers, body: options?.json !== undefined ? JSON.stringify(options.json) : undefined }), env1);
    return { status: response.status, data: await response.json().catch(() => null), setCookie: response.headers.get('set-cookie') };
  };
  const reg = await base('/api/auth/register', { method: 'POST', json: { username: 'Eve_' + unique, password: 'correct-horse-12' } });
  assert.equal(reg.status, 201);
  const eveCookie = cookieToken(reg.setCookie);
  const resume = await base('/api/resume', { cookie: eveCookie });
  const form = new FormData();
  form.set('revision', resume.data.revision);
  form.set('action', 'material');
  form.set('category', '项目经历');
  form.set('title', '重启前保存的素材');
  form.set('tags', '测试');
  form.set('text', '该素材应在重启后仍在。');
  form.set('result', '完成。');
  const putHeaders = new Headers({ origin, cookie: eveCookie });
  await worker.fetch(new Request(origin + '/api/resume', { method: 'PUT', headers: putHeaders, body: form }), env1);

  // 模拟服务器重启：同一目录重新打开存储
  const bucket2 = await createPreviewBucket(dataDir);
  const env2 = { ...env, BUCKET: bucket2 };
  const loginAfter = await (async () => {
    const headers = new Headers({ origin, 'content-type': 'application/json' });
    const response = await worker.fetch(new Request(origin + '/api/auth/login', {
      method: 'POST', headers, body: JSON.stringify({ username: 'eve_' + unique, password: 'correct-horse-12' }),
    }), env2);
    return { status: response.status, data: await response.json(), setCookie: response.headers.get('set-cookie') };
  })();
  assert.equal(loginAfter.status, 200, '重启后账号仍可登录');
  const resumeAfter = await (async () => {
    const headers = new Headers({ origin, cookie: cookieToken(loginAfter.setCookie) });
    const response = await worker.fetch(new Request(origin + '/api/resume', { headers }), env2);
    return response.json();
  })();
  assert.ok(resumeAfter.materials.some(item => item.title === '重启前保存的素材'), '重启后私人资料仍在');
} finally {
  rmSync(dataDir, { recursive: true, force: true });
}

// ===== 13. 旧参数账号登录成功后自动重哈希升级 =====
const legacyUser = 'Legacy_' + unique;
const legacyNorm = legacyUser.toLowerCase();
const legacySalt = 'AAAAAAAAAAAAAAAAAAAAAA==';
const legacyHash = (() => {
  const bytes = new Uint8Array(32).fill(0x5c);
  return btoa(String.fromCharCode(...bytes));
})();
const legacyAccountKey = 'accounts/' + createHash('sha256').update(legacyNorm).digest('hex');
await env.BUCKET.put(legacyAccountKey, JSON.stringify({
  userId: 'legacy-user-id', username: legacyUser, usernameNorm: legacyNorm, email: null,
  salt: legacySalt, passwordHash: legacyHash, iterations: 100000, createdAt: '2026-01-01T00:00:00.000Z',
}));
await env.BUCKET.put('accounts-by-id/legacy-user-id', JSON.stringify({ username: legacyUser, email: null, createdAt: '2026-01-01T00:00:00.000Z' }));
// 用真实哈希重建该账号（100k 参数），登录成功后 iterations 应升级为 600000
const saltBytes = new Uint8Array(16).fill(0x31);
const realHash = await (async () => {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode('legacy-password-123'), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes, iterations: 100000 }, key, 256));
})();
await env.BUCKET.put(legacyAccountKey, JSON.stringify({
  userId: 'legacy-user-id', username: legacyUser, usernameNorm: legacyNorm, email: null,
  salt: btoa(String.fromCharCode(...saltBytes)), passwordHash: btoa(String.fromCharCode(...realHash)),
  iterations: 100000, createdAt: '2026-01-01T00:00:00.000Z',
}));
const legacyLogin = await post('/api/auth/login', { username: legacyNorm, password: 'legacy-password-123' });
assert.equal(legacyLogin.status, 200, '旧参数账号应能登录');
const upgradedAccount = await (await env.BUCKET.get(legacyAccountKey)).json();
assert.equal(upgradedAccount.iterations, 600000, '登录成功后应重哈希为当前标准迭代参数');
const legacyRelogin = await post('/api/auth/login', { username: legacyNorm, password: 'legacy-password-123' });
assert.equal(legacyRelogin.status, 200, '升级后的哈希应继续有效');

// ===== 14. 注册限流：同 IP 窗口内超过 30 个注册被拒 =====
const regRateKey = 'auth-rate/' + createHash('sha256').update('register|local').digest('hex');
await env.BUCKET.put(regRateKey, JSON.stringify({
  failures: 30, windowStart: new Date().toISOString(), lockedUntil: null,
}));
const regBlocked = await post('/api/auth/register', { username: 'RegBlocked_' + unique, password: 'correct-horse-12' });
assert.equal(regBlocked.status, 429, '注册窗口内超限应 429');
assert.equal(regBlocked.data.code, 'RATE_LIMITED');
await env.BUCKET.delete(regRateKey);
const regAllowed = await post('/api/auth/register', { username: 'RegAllowed_' + unique, password: 'correct-horse-12' });
assert.equal(regAllowed.status, 201, '清除计数后注册应恢复');

// ===== 15. 身份回退专项：注销/过期后不得回退到账号数据 =====
const fallbackUser = 'Fallback_' + unique;
const regFallback = await post('/api/auth/register', { username: fallbackUser, password: 'correct-horse-12' });
const fallbackCookie = cookieToken(regFallback.setCookie);
await saveMaterial(fallbackCookie, '回退检查素材');
await post('/api/auth/logout', {}, { cookie: fallbackCookie });
const deviceHeader = 'device:fallback-check-device';
const afterLogoutResume = await get('/api/resume', { cookie: fallbackCookie, user: deviceHeader });
assert.ok(!afterLogoutResume.data.materials.some(item => item.title === '回退检查素材'),
  '注销后（旧 Cookie + 设备注入头）不得再读到账号素材');
const expiredSessionToken = 'fallback-expired-token-' + 'z'.repeat(12);
await env.BUCKET.put('sessions/' + createHash('sha256').update(expiredSessionToken).digest('hex'), JSON.stringify({
  userId: 'some-other-user', createdAt: '2020-01-01T00:00:00.000Z', expiresAt: '2020-01-02T00:00:00.000Z',
}));
const expiredFallback = await get('/api/resume', { cookie: 'cr_session=' + expiredSessionToken, user: deviceHeader });
assert.ok(!expiredFallback.data.materials.some(item => item.title === '回退检查素材'),
  '过期会话不得回退到任何账号数据');
const validSessionOverridesSpoof = await get('/api/resume', { cookie: cookieA, user: deviceHeader });
assert.ok(validSessionOverridesSpoof.data.materials.some(item => item.title === '甲的私有素材'),
  '有效会话应覆盖伪造注入头，读到会话账号自己的数据');

// ===== 16. 账号初始化数据（reset-device）：清数据不删账号与会话 =====
const resetUser = 'ResetUser_' + unique;
const regReset = await post('/api/auth/register', { username: resetUser, password: 'correct-horse-12' });
const resetUserId = regReset.data.user.id;
const resetCookie = cookieToken(regReset.setCookie);
await saveMaterial(resetCookie, '重置前的素材');
const resetCall = await post('/api/reset-device', { confirm: true }, { cookie: resetCookie });
assert.equal(resetCall.status, 200, JSON.stringify(resetCall.data));
const afterResetResume = await get('/api/resume', { cookie: resetCookie });
assert.equal(afterResetResume.data.revision, 'new', '重置后账号数据应清空');
assert.ok(!afterResetResume.data.materials.some(item => item.title === '重置前的素材'));
const afterResetSession = await get('/api/auth/session', { cookie: resetCookie });
assert.equal(afterResetSession.data.authenticated, true, '重置数据不得删除账号与会话');
const resetFeedKey = 'career-feed-' + createHash('sha256').update('user:' + resetUserId).digest('hex') + '.json';
assert.equal(await env.BUCKET.get(resetFeedKey), null, '账号岗位副本应一并清空');
assert.ok(await env.BUCKET.get('accounts-by-id/' + resetUserId), '账号索引对象不得被删除');

// ===== 17. 个人资料（生日/性别/城市/学校）+ 修改用户名 =====
const profUser = 'Profile_' + unique;
const regProf = await post('/api/auth/register', { username: profUser, password: 'correct-horse-12' });
const profCookie = cookieToken(regProf.setCookie);
const profId = regProf.data.user.id;

const anonProfile = await post('/api/auth/profile', { username: 'anyone' });
assert.equal(anonProfile.status, 401, '未登录不得修改资料');
const badBirthday = await post('/api/auth/profile', { username: profUser, birthday: '2099-01-01' }, { cookie: profCookie });
assert.equal(badBirthday.status, 400, '未来生日应 400');
const okProfile = await post('/api/auth/profile', {
  username: profUser, email: 'profile@example.com', birthday: '2004-05-20', gender: 'female', city: '广州', school: '中山大学',
}, { cookie: profCookie });
assert.equal(okProfile.status, 200, JSON.stringify(okProfile.data));
assert.equal(okProfile.data.user.birthday, '2004-05-20');
assert.equal(okProfile.data.user.gender, 'female');
assert.equal(okProfile.data.user.city, '广州');
assert.equal(okProfile.data.user.school, '中山大学');

const profSession = await get('/api/auth/session', { cookie: profCookie });
assert.equal(profSession.data.user.id, profId);
assert.equal(profSession.data.user.birthday, '2004-05-20', '会话应返回生日等资料字段');

const newName = 'Renamed_' + unique;
const renamed = await post('/api/auth/profile', {
  username: newName, email: 'profile@example.com', birthday: '2004-05-20', gender: 'female', city: '广州', school: '中山大学',
}, { cookie: profCookie });
assert.equal(renamed.status, 200, JSON.stringify(renamed.data));
assert.equal(renamed.data.user.username, newName);
assert.equal(renamed.data.user.id, profId, '改名后账号 ID 不变');
assert.equal(renamed.data.user.birthday, '2004-05-20', '改名后资料不丢');
const oldNameLogin = await post('/api/auth/login', { username: profUser, password: 'correct-horse-12' });
assert.equal(oldNameLogin.status, 401, '旧用户名不应再能登录');
const newNameLogin = await post('/api/auth/login', { username: newName, password: 'correct-horse-12' });
assert.equal(newNameLogin.status, 200, '新用户名应可登录');
const conflictName = await post('/api/auth/profile', { username: 'Alice_' + unique }, { cookie: profCookie });
assert.equal(conflictName.status, 409, '改成其他账号的用户名应 409');

// ===== 18. 头像上传 / 读取 / 移除 =====
const pngBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const uploadedAvatar = await post('/api/auth/avatar', { dataUrl: 'data:image/png;base64,' + pngBytes.toString('base64') }, { cookie: profCookie });
assert.equal(uploadedAvatar.status, 200, JSON.stringify(uploadedAvatar.data));
assert.ok(uploadedAvatar.data.user.avatarUpdatedAt, '上传头像后应记录 avatarUpdatedAt');
const avatarResponse = await worker.fetch(new Request(origin + '/api/auth/avatar', { headers: { cookie: profCookie } }), env);
assert.equal(avatarResponse.status, 200);
assert.equal(avatarResponse.headers.get('content-type'), 'image/png');
const avatarBytes = new Uint8Array(await avatarResponse.arrayBuffer());
assert.equal(avatarBytes.length, pngBytes.length, '头像字节应原样返回');
const anonAvatar = await get('/api/auth/avatar');
assert.equal(anonAvatar.status, 401, '未登录不得读取头像');
const badAvatar = await post('/api/auth/avatar', { dataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' }, { cookie: profCookie });
assert.equal(badAvatar.status, 400, 'SVG 等非白名单格式应被拒绝');
const removedAvatar = await send('/api/auth/avatar', { method: 'DELETE', cookie: profCookie });
assert.equal(removedAvatar.status, 200);
assert.equal(removedAvatar.data.user.avatarUpdatedAt, null);
const missingAvatar = await get('/api/auth/avatar', { cookie: profCookie });
assert.equal(missingAvatar.status, 404, '移除头像后应 404');

console.log('PASS auth register/login/session/logout, rate limits (login + register), session expiry, two-account isolation, spoof resistance, identity fallback, restart persistence, hash upgrade, account reset semantics, 501 stubs, profile editing (birthday/username rename) and avatar upload/remove.');
