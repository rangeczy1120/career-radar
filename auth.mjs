// 账号注册、登录、会话与限流。所有账号数据存 R2；密码 PBKDF2 哈希、会话令牌只存哈希。
// 身份约定：登录后由 Worker 入口把 oai-authenticated-user-id 覆盖为 'user:' + userId；
// 未登录保持原身份（本地预览 device:、生产网关注入），行为不变。
export const sessionCookieName = 'cr_session';
export const passwordMinLength = 6;
export const passwordMaxLength = 128;
const usernameMinLength = 3;
const usernameMaxLength = 32;
const usernamePattern = /^[A-Za-z0-9_-]+$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// PBKDF2-SHA256 迭代次数：取 OWASP 2023 推荐值 600,000（本机实测 ≈65ms，登录延迟可接受）。
// 生产 Cloudflare Workers 需付费计划 CPU 配额（免费计划 10ms 无法承担任何 PBKDF2）；
// 参数随账号记录保存，旧账号登录成功后自动按新参数重哈希升级。
const defaultIterations = 600000;
const sessionTtlMs = 7 * 24 * 60 * 60 * 1000;
const rateWindowMs = 15 * 60 * 1000;
const rateLimitFailures = 5;
// 注册限流：同一来源 IP 每 60 分钟最多注册 30 个账号（防批量注册；NAT 共享出口可能共享额度）。
const registerWindowMs = 60 * 60 * 1000;
const registerLimitPerIp = 30;
const encoder = new TextEncoder();

export class AuthError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const json = (body, status = 200, extraHeaders = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', ...extraHeaders } });

const hex = bytes => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, '0')).join('');
const base64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromBase64 = text => Uint8Array.from(atob(text), char => char.charCodeAt(0));
const base64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function digestHex(value) {
  return hex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

export const normalizeUsername = value => String(value ?? '').normalize('NFKC').trim().toLowerCase();

const accountKey = norm => digestHex(norm).then(id => 'accounts/' + id);
const accountByIdKey = userId => 'accounts-by-id/' + userId;
const sessionKey = token => digestHex(token).then(id => 'sessions/' + id);
const rateKey = (norm, ip) => digestHex(norm + '|' + ip).then(id => 'auth-rate/' + id);

function parseCookies(header) {
  const cookies = new Map();
  for (const part of String(header || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    cookies.set(part.slice(0, index).trim(), part.slice(index + 1).trim());
  }
  return cookies;
}

export function sessionTokenFrom(request) {
  const token = parseCookies(request.headers.get('cookie')).get(sessionCookieName);
  return token && /^[A-Za-z0-9_-]{16,128}$/.test(token) ? token : null;
}

function secureFlag(request) {
  return new URL(request.url).protocol === 'https:' ? '; Secure' : '';
}

function sessionCookieHeader(request, token, maxAgeSeconds) {
  return `${sessionCookieName}=${token}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax` + secureFlag(request);
}

function clearCookieHeader(request) {
  return `${sessionCookieName}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax` + secureFlag(request);
}

async function readJsonBody(request, limit = 8192) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    throw new AuthError('请求须为 JSON。', 415, 'VALIDATION');
  }
  if (!request.body || Number(request.headers.get('content-length')) > limit) {
    throw new AuthError('请求内容过大或为空。', 413, 'VALIDATION');
  }
  const text = await request.text();
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new AuthError('请求 JSON 格式无效。', 400, 'VALIDATION');
  }
}

async function hashPassword(password, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}

function timingSafeEqual(left, right) {
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a[i] ^ b[i];
  return difference === 0;
}

async function getAccount(bucket, norm) {
  const object = await bucket.get(await accountKey(norm));
  if (!object) return null;
  try { return await object.json(); } catch { return null; }
}

// 固定哑账号参数：用户不存在时也执行一次完整哈希，避免用响应时间探测用户名是否存在。
const dummySalt = Uint8Array.from([0x6d, 0x6f, 0x6f, 0x77, 0x6f, 0x72, 0x6b, 0x2d, 0x61, 0x75, 0x74, 0x68, 0x2d, 0x73, 0x61, 0x6c]);
const dummyHash = Uint8Array.from(Array(32).fill(0xa7));

async function createSession(bucket, userId) {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const now = new Date();
  const session = { userId, createdAt: now.toISOString(), expiresAt: new Date(now.getTime() + sessionTtlMs).toISOString() };
  await bucket.put(await sessionKey(token), JSON.stringify(session), {
    onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: 'application/json' },
  });
  return token;
}

// Worker 入口使用：仅当请求带有效会话 Cookie 时返回 userId，否则返回 null（不抛错）。
export async function identityFromSession(bucket, request) {
  const token = sessionTokenFrom(request);
  if (!token) return null;
  const object = await bucket.get(await sessionKey(token));
  if (!object) return null;
  let session;
  try { session = await object.json(); } catch { return null; }
  if (!session?.userId || typeof session.expiresAt !== 'string') return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) return null;
  return session.userId;
}

async function deleteSession(bucket, request) {
  const token = sessionTokenFrom(request);
  if (token) await bucket.delete(await sessionKey(token));
}

const clientIp = request =>
  request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';

async function readRateEntry(bucket, key) {
  const object = await bucket.get(key);
  if (!object) return null;
  try { return await object.json(); } catch { return null; }
}

async function assertNotRateLimited(bucket, key) {
  const entry = await readRateEntry(bucket, key);
  if (entry?.lockedUntil && new Date(entry.lockedUntil).getTime() > Date.now()) {
    throw new AuthError('尝试次数过多，请 15 分钟后再试。', 429, 'RATE_LIMITED');
  }
}

async function recordFailure(bucket, key) {
  const entry = await readRateEntry(bucket, key);
  const now = Date.now();
  const windowStart = new Date(entry?.windowStart || 0).getTime();
  const failures = now - windowStart > rateWindowMs ? 0 : (entry?.failures || 0);
  const next = {
    failures: failures + 1,
    windowStart: failures ? entry.windowStart : new Date(now).toISOString(),
    lockedUntil: failures + 1 >= rateLimitFailures ? new Date(now + rateWindowMs).toISOString() : null,
  };
  await bucket.put(key, JSON.stringify(next), { httpMetadata: { contentType: 'application/json' } });
}

async function clearRate(bucket, key) {
  await bucket.delete(key);
}

async function assertRegisterAllowed(bucket, key) {
  const entry = await readRateEntry(bucket, key);
  if (!entry) return;
  const now = Date.now();
  const inWindow = now - new Date(entry.windowStart || 0).getTime() <= registerWindowMs;
  if (inWindow && (entry.failures || 0) >= registerLimitPerIp) {
    throw new AuthError('注册过于频繁，请稍后再试。', 429, 'RATE_LIMITED');
  }
}

async function recordRegisterAttempt(bucket, key) {
  const entry = await readRateEntry(bucket, key);
  const now = Date.now();
  const windowStart = new Date(entry?.windowStart || 0).getTime();
  const count = now - windowStart > registerWindowMs ? 0 : (entry?.failures || 0);
  await bucket.put(key, JSON.stringify({
    failures: count + 1,
    windowStart: count ? entry.windowStart : new Date(now).toISOString(),
    lockedUntil: null,
  }), { httpMetadata: { contentType: 'application/json' } });
}

function publicUser(account) {
  return {
    id: account.userId,
    username: account.username,
    email: account.email || null,
    createdAt: account.createdAt,
    birthday: account.birthday || null,
    gender: account.gender || null,
    city: account.city || '',
    school: account.school || '',
    avatarUpdatedAt: account.avatarUpdatedAt || null,
  };
}

const indexEntry = account => ({
  userId: account.userId, username: account.username, email: account.email || null, createdAt: account.createdAt,
  birthday: account.birthday || null, gender: account.gender || null,
  city: account.city || '', school: account.school || '', avatarUpdatedAt: account.avatarUpdatedAt || null,
});
const avatarKey = userId => 'auth-avatars/' + userId;

async function accountByUserId(bucket, userId) {
  const object = await bucket.get(accountByIdKey(userId));
  if (!object) return null;
  let index;
  try { index = await object.json(); } catch { return null; }
  if (!index?.username) return null;
  const account = await getAccount(bucket, normalizeUsername(index.username));
  return account && account.userId === userId ? account : null;
}

async function writeAccount(bucket, account) {
  await bucket.put(await accountKey(account.usernameNorm || normalizeUsername(account.username)), JSON.stringify(account), {
    httpMetadata: { contentType: 'application/json' },
  });
  await bucket.put(accountByIdKey(account.userId), JSON.stringify(indexEntry(account)), {
    httpMetadata: { contentType: 'application/json' },
  });
}

function validateCredentials(body) {
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const email = body?.email ?? null;
  if (username.length < usernameMinLength || username.length > usernameMaxLength || !usernamePattern.test(username)) {
    throw new AuthError('用户名需为 3 至 32 位字母、数字、下划线或连字符。', 400, 'VALIDATION');
  }
  if (password.length < passwordMinLength || password.length > passwordMaxLength) {
    throw new AuthError(`密码长度需为 ${passwordMinLength} 至 ${passwordMaxLength} 位。`, 400, 'VALIDATION');
  }
  if (email !== null && email !== '' && (typeof email !== 'string' || email.length > 200 || !emailPattern.test(email))) {
    throw new AuthError('邮箱格式不正确。', 400, 'VALIDATION');
  }
  return { username, password, email: email === '' ? null : email };
}

async function register(bucket, request, body) {
  const { username, password, email } = validateCredentials(body);
  const norm = normalizeUsername(username);
  const ip = clientIp(request);
  const registerKey = await digestHex('register|' + ip).then(id => 'auth-rate/' + id);
  await assertRegisterAllowed(bucket, registerKey);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const passwordHash = await hashPassword(password, salt, defaultIterations);
  const account = {
    userId: crypto.randomUUID(),
    username,
    usernameNorm: norm,
    email,
    salt: base64(salt),
    passwordHash: base64(passwordHash),
    iterations: defaultIterations,
    createdAt: new Date().toISOString(),
  };
  const saved = await bucket.put(await accountKey(norm), JSON.stringify(account), {
    onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: 'application/json' },
  });
  if (!saved) throw new AuthError('这个用户名已被使用，请换一个。', 409, 'USERNAME_TAKEN');
  await recordRegisterAttempt(bucket, registerKey);
  await bucket.put(accountByIdKey(account.userId), JSON.stringify(indexEntry(account)), {
    onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: 'application/json' },
  });
  const token = await createSession(bucket, account.userId);
  return json({ user: publicUser(account), authenticated: true }, 201, {
    'set-cookie': sessionCookieHeader(request, token, sessionTtlMs / 1000),
  });
}

async function login(bucket, request, body) {
  const { username, password } = validateCredentials(body);
  const norm = normalizeUsername(username);
  const ip = clientIp(request);
  const key = await rateKey(norm, ip);
  await assertNotRateLimited(bucket, key);
  const account = await getAccount(bucket, norm);
  const salt = account ? fromBase64(account.salt) : dummySalt;
  const iterations = account?.iterations || defaultIterations;
  const expected = account ? fromBase64(account.passwordHash) : dummyHash;
  const candidate = await hashPassword(password, salt, iterations);
  if (account && timingSafeEqual(candidate, expected)) {
    await clearRate(bucket, key);
    // 平滑升级：旧账号用低于当前标准的迭代参数注册，登录成功后按新参数重哈希。
    if (Number.isInteger(account.iterations) && account.iterations < defaultIterations) {
      const upgradedHash = await hashPassword(password, salt, defaultIterations);
      await bucket.put(await accountKey(norm), JSON.stringify({
        ...account, passwordHash: base64(upgradedHash), iterations: defaultIterations,
      }), { httpMetadata: { contentType: 'application/json' } });
    }
    const token = await createSession(bucket, account.userId);
    return json({ user: publicUser(account), authenticated: true }, 200, {
      'set-cookie': sessionCookieHeader(request, token, sessionTtlMs / 1000),
    });
  }
  await recordFailure(bucket, key);
  throw new AuthError('用户名或密码不正确。', 401, 'INVALID_CREDENTIALS');
}

async function logout(bucket, request) {
  await deleteSession(bucket, request);
  return json({ ok: true }, 200, { 'set-cookie': clearCookieHeader(request) });
}

function validateProfile(body) {
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  if (username.length < usernameMinLength || username.length > usernameMaxLength || !usernamePattern.test(username)) {
    throw new AuthError('用户名需为 3 至 32 位字母、数字、下划线或连字符。', 400, 'VALIDATION');
  }
  const emailRaw = typeof body?.email === 'string' ? body.email.trim() : '';
  if (emailRaw && (emailRaw.length > 200 || !emailPattern.test(emailRaw))) {
    throw new AuthError('邮箱格式不正确。', 400, 'VALIDATION');
  }
  const birthdayRaw = typeof body?.birthday === 'string' ? body.birthday.trim() : '';
  let birthday = null;
  if (birthdayRaw) {
    const matched = birthdayRaw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const parsed = matched ? new Date(birthdayRaw + 'T00:00:00Z') : null;
    if (!matched || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birthdayRaw) {
      throw new AuthError('生日格式不正确。', 400, 'VALIDATION');
    }
    if (Number(matched[1]) < 1940 || parsed.getTime() > Date.now()) {
      throw new AuthError('请填写有效的生日日期。', 400, 'VALIDATION');
    }
    birthday = birthdayRaw;
  }
  const genderRaw = typeof body?.gender === 'string' ? body.gender : '';
  const gender = ['male', 'female', 'other'].includes(genderRaw) ? genderRaw : null;
  const short = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  return {
    username, email: emailRaw || null, birthday, gender,
    city: short(body?.city, 40), school: short(body?.school, 60),
  };
}

async function updateProfile(bucket, request, body) {
  const userId = await identityFromSession(bucket, request);
  if (!userId) throw new AuthError('请先登录。', 401, 'UNAUTHORIZED');
  const account = await accountByUserId(bucket, userId);
  if (!account) throw new AuthError('账号不存在，请重新登录。', 404, 'NOT_FOUND');
  const next = validateProfile(body);
  const oldNorm = normalizeUsername(account.username);
  const newNorm = normalizeUsername(next.username);
  const updated = {
    ...account, username: next.username, usernameNorm: newNorm, email: next.email,
    birthday: next.birthday, gender: next.gender, city: next.city, school: next.school,
    updatedAt: new Date().toISOString(),
  };
  if (newNorm !== oldNorm) {
    const existing = await getAccount(bucket, newNorm);
    if (existing && existing.userId !== userId) throw new AuthError('这个用户名已被使用，请换一个。', 409, 'USERNAME_TAKEN');
    const saved = await bucket.put(await accountKey(newNorm), JSON.stringify(updated), {
      onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: 'application/json' },
    });
    if (!saved) throw new AuthError('这个用户名已被使用，请换一个。', 409, 'USERNAME_TAKEN');
    await bucket.delete(await accountKey(oldNorm));
    await bucket.put(accountByIdKey(userId), JSON.stringify(indexEntry(updated)), {
      httpMetadata: { contentType: 'application/json' },
    });
  } else {
    await writeAccount(bucket, updated);
  }
  return json({ ok: true, user: publicUser(updated) });
}

async function saveAvatar(bucket, request) {
  const userId = await identityFromSession(bucket, request);
  if (!userId) throw new AuthError('请先登录。', 401, 'UNAUTHORIZED');
  const account = await accountByUserId(bucket, userId);
  if (!account) throw new AuthError('账号不存在，请重新登录。', 404, 'NOT_FOUND');
  const body = await readJsonBody(request, 3 * 1024 * 1024);
  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl : '';
  const matched = dataUrl.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!matched) throw new AuthError('请选择 JPG、PNG 或 WebP 图片。', 400, 'VALIDATION');
  const mime = matched[1];
  const bytes = fromBase64(matched[2]);
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw new AuthError('头像图片不能超过 2 MB。', 413, 'VALIDATION');
  const magicOk = (mime === 'image/png' && bytes[0] === 0x89 && bytes[1] === 0x50) ||
    (mime === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8) ||
    (mime === 'image/webp' && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50);
  if (!magicOk) throw new AuthError('图片文件格式不正确。', 400, 'VALIDATION');
  await bucket.put(avatarKey(userId), bytes, {
    httpMetadata: { contentType: mime }, customMetadata: { contentType: mime },
  });
  const updated = { ...account, avatarUpdatedAt: new Date().toISOString() };
  await writeAccount(bucket, updated);
  return json({ ok: true, user: publicUser(updated) });
}

async function sendAvatar(bucket, request) {
  const userId = await identityFromSession(bucket, request);
  if (!userId) return json({ error: '请先登录。' }, 401);
  const object = await bucket.get(avatarKey(userId));
  if (!object) return json({ error: '尚未上传头像。' }, 404);
  const bytes = new Uint8Array(await object.arrayBuffer());
  return new Response(bytes, {
    status: 200,
    headers: {
      'content-type': object.httpMetadata?.contentType || object.customMetadata?.contentType || 'image/png',
      'cache-control': 'private, no-cache',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function removeAvatar(bucket, request) {
  const userId = await identityFromSession(bucket, request);
  if (!userId) throw new AuthError('请先登录。', 401, 'UNAUTHORIZED');
  const account = await accountByUserId(bucket, userId);
  if (!account) throw new AuthError('账号不存在，请重新登录。', 404, 'NOT_FOUND');
  await bucket.delete(avatarKey(userId));
  const updated = { ...account, avatarUpdatedAt: null };
  await writeAccount(bucket, updated);
  return json({ ok: true, user: publicUser(updated) });
}

export async function authEndpoint(env, request, url) {
  const path = url.pathname.slice('/api/auth'.length) || '/session';
  const bucket = env.BUCKET;
  try {
    if (!bucket) throw new AuthError('账号存储暂不可用。', 503, 'STORAGE_UNAVAILABLE');
    if (request.method === 'GET' && path === '/session') {
      const userId = await identityFromSession(bucket, request);
      if (!userId) return json({ authenticated: false });
      const object = await bucket.get(accountByIdKey(userId));
      const account = object ? await object.json().catch(() => null) : null;
      return json({ authenticated: true, user: { ...publicUser(account || {}), id: userId } });
    }
    if (request.method === 'GET' && path === '/avatar') return await sendAvatar(bucket, request);
    if (request.method !== 'POST' && request.method !== 'DELETE') return json({ error: '操作不支持。' }, 405);
    if (request.headers.get('origin') !== url.origin) {
      throw new AuthError('请求必须来自本站。', 403, 'FORBIDDEN');
    }
    if (path === '/logout' && request.method === 'POST') return await logout(bucket, request);
    if (path === '/avatar') {
      if (request.method === 'DELETE') return await removeAvatar(bucket, request);
      return await saveAvatar(bucket, request);
    }
    if (request.method !== 'POST') return json({ error: '操作不支持。' }, 405);
    const body = await readJsonBody(request);
    if (path === '/profile') return await updateProfile(bucket, request, body);
    if (path === '/register') return await register(bucket, request, body);
    if (path === '/login') return await login(bucket, request, body);
    if (path === '/change-password' || path === '/import-device') {
      throw new AuthError('该功能待团队确认后开放。', 501, 'NOT_IMPLEMENTED');
    }
    return json({ error: '找不到该操作。' }, 404);
  } catch (error) {
    if (error instanceof AuthError) {
      return json({ error: error.message, code: error.code }, error.status);
    }
    return json({ error: '认证服务暂不可用，请稍后重试。' }, 503);
  }
}
