import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../dist/server/index.js';
import { seed } from '../dist/server/seed.mjs';

const origin = 'https://apps.test.invalid';
const user = 'apps-owner';
const userHash = createHash('sha256').update(user).digest('hex');
const objects = new Map();
const save = (key, value) => { const etag = crypto.randomUUID(); objects.set(key, { etag, value }); return { etag }; };
const BUCKET = {
  async get(key) {
    const entry = objects.get(key);
    if (!entry) return null;
    return { etag: entry.etag, json: async () => JSON.parse(entry.value) };
  },
  async put(key, value, { onlyIf } = {}) {
    const current = objects.get(key);
    if (onlyIf?.etagMatches && current?.etag !== onlyIf.etagMatches) return null;
    if (onlyIf?.etagDoesNotMatch === '*' && current) return null;
    return save(key, value);
  },
  async delete(key) { objects.delete(key); },
  async list({ prefix }) {
    return { truncated: false, objects: [...objects.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key })) };
  },
};
save('career-feed.json', JSON.stringify({ schema: 2, updated: '2026-12-12', note: '测试', jobs: seed.jobs }));
const job = seed.jobs[0];
// 预置两个简历版本对象（供绑定校验）
save(`resume-versions/${userHash}/ver-1.json`, JSON.stringify({
  versionId: 'ver-1', createdAt: '2026-12-12T00:00:00.000Z', name: '测试用户',
  target: '样例岗位 1', docxChecksum: 'a'.repeat(64),
}));

const env = { BUCKET };
async function send(path, { method = 'GET', json, owner = user } = {}) {
  const headers = new Headers({ origin });
  if (owner) headers.set('oai-authenticated-user-id', owner);
  if (json !== undefined) headers.set('content-type', 'application/json');
  const response = await worker.fetch(new Request(origin + path, {
    method, headers, body: json !== undefined ? JSON.stringify(json) : undefined,
  }), env);
  let data = null;
  try { data = await response.json(); } catch {}
  return { status: response.status, data };
}
const post = (path, json, options) => send(path, { ...options, method: 'POST', json });

// 1. 未登录 401
assert.equal((await send('/api/applications', { owner: null })).status, 401);
// 2. 创建（待投递）：不生成虚假 submitted 事件
const preparing = await post('/api/applications', { jobId: job.id, initialStatus: 'preparing', requestId: 'req-c-1' });
assert.equal(preparing.status, 201, JSON.stringify(preparing.data));
assert.equal(preparing.data.application.status, 'preparing');
assert.equal(preparing.data.application.eventCount, 0, '待投递不应生成虚假投递事件');
// 3. 创建（已投递）：自动 submitted 事件 + 版本绑定快照
const applied = await post('/api/applications', { jobId: job.id, initialStatus: 'applied', resumeVersionId: 'ver-1', requestId: 'req-c-2' });
assert.equal(applied.status, 201);
assert.equal(applied.data.application.status, 'applied');
assert.equal(applied.data.application.eventCount, 1);
assert.equal(applied.data.application.versionSnapshot.docxChecksum, 'a'.repeat(64));
assert.equal(applied.data.application.jobSnapshot.company, job.company, '岗位快照由服务端生成');
// 4. 幂等：同 requestId 同内容 → duplicated；同 id 不同内容 → 409
const dup = await post('/api/applications', { jobId: job.id, initialStatus: 'applied', resumeVersionId: 'ver-1', requestId: 'req-c-2' });
assert.equal(dup.status, 200);
assert.equal(dup.data.duplicated, true);
assert.equal(dup.data.application.applicationId, applied.data.application.applicationId);
const conflictId = await post('/api/applications', { jobId: job.id, initialStatus: 'preparing', requestId: 'req-c-2' });
assert.equal(conflictId.status, 409, '同 requestId 不同内容应拒绝');
assert.equal(conflictId.data.code, 'IDEMPOTENCY_CONFLICT');
// 5. 列表
const list = await send('/api/applications');
assert.equal(list.data.count, 2);
assert.equal(list.data.revision, 2, '两次真实写入 + 幂等重放不写 → revision=2');
// 6. 事件驱动状态：筛选通过 → 面试 → offer
const appId = preparing.data.application.applicationId;
let rev = list.data.revision;
let r = await post(`/api/applications/${appId}/events`, { expectedRevision: rev, type: 'screening_passed', requestId: 'req-e-1' });
assert.equal(r.status, 200, JSON.stringify(r.data));
assert.equal(r.data.application.status, 'screening');
rev += 1;
r = await post(`/api/applications/${appId}/events`, { expectedRevision: rev, type: 'interview', occurredAt: '2026-12-15T14:00:00+08:00' });
assert.equal(r.data.application.status, 'interview');
assert.equal(r.data.event.occurredAt, '2026-12-15T14:00:00+08:00', '面试具体时间与时区原样保留');
rev += 1;
r = await post(`/api/applications/${appId}/events`, { expectedRevision: rev, type: 'offer' });
assert.equal(r.data.application.status, 'offer');
assert.equal(r.data.application.hasOffer, true);
rev += 1;
// 7. 撤回 offer：状态回退、hasOffer 重算
r = await post(`/api/applications/${appId}/events`, { expectedRevision: rev, type: 'retract_event', retractsEventId: r.data.event.eventId });
assert.equal(r.data.application.status, 'interview', '撤回后状态回退到前一有效事件');
assert.equal(r.data.application.hasOffer, false);
rev += 1;
// 8. 归档独立于求职状态
r = await post(`/api/applications/${appId}`, { expectedRevision: rev, archived: true });
assert.equal(r.data.application.archived, true);
assert.equal(r.data.application.status, 'interview', '归档不改变求职状态');
rev += 1;
// 9. 备注/待办更新
r = await post(`/api/applications/${appId}`, { expectedRevision: rev, note: '面试官是量化组组长', nextAction: '准备复面', nextDate: '2026-12-20' });
assert.equal(r.status, 200);
assert.equal(r.data.application.nextAction, '准备复面');
assert.equal(r.data.application.nextDate, '2026-12-20');
const detailNote = (await send(`/api/applications/${appId}`)).data.application.note;
assert.equal(detailNote, '面试官是量化组组长', '备注保存于详情');
rev += 1;
// 10. 版本绑定变更：version_bound 事件留痕 + 归属校验
r = await post(`/api/applications/${appId}`, { expectedRevision: rev, resumeVersionId: 'ver-1' });
assert.equal(r.status, 200, JSON.stringify(r.data));
const bound = (await send(`/api/applications/${appId}`)).data.application;
assert.equal(bound.events.filter(e => e.type === 'version_bound').length, 1);
assert.match(bound.events.find(e => e.type === 'version_bound').note, /→/);
rev += 1;
r = await post(`/api/applications/${appId}`, { expectedRevision: rev, resumeVersionId: 'other-accounts-version' });
assert.equal(r.status, 404, '绑定不存在的版本应 404');
// 11. 旧 revision 更新 → 409 并发保护
r = await post(`/api/applications/${appId}`, { expectedRevision: rev - 3, note: '过期页面修改' });
assert.equal(r.status, 409);
assert.equal(r.data.code, 'REVISION_CONFLICT');
// 12. 同一岗位多次投递：独立记录
const secondApply = await post('/api/applications', { jobId: job.id, initialStatus: 'applied' });
assert.equal(secondApply.status, 201);
assert.notEqual(secondApply.data.application.applicationId, applied.data.application.applicationId);
// 13. 岗位快照：jobId 空 + 客户端快照
const noJob = await post('/api/applications', { initialStatus: 'preparing', jobSnapshot: { company: '外部公司', title: '外部岗位', cities: ['远程'], url: 'https://example.com/job' } });
assert.equal(noJob.status, 201);
assert.equal(noJob.data.application.jobSnapshot.company, '外部公司');
// 14. 双账号隔离
const otherList = await send('/api/applications', { owner: 'another-account' });
assert.equal(otherList.data.count, 0);
const otherDetail = await send(`/api/applications/${appId}`, { owner: 'another-account' });
assert.equal(otherDetail.status, 404, '他人访问申请 404');
// 15. 200 条上限
const storeNow = JSON.parse(objects.get(`applications/${userHash}.json`).value);
const fullApplications = Array.from({ length: 200 }, (_, i) => ({
  applicationId: 'full-' + i, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
  status: 'preparing', hasOffer: false, archived: false, jobId: '', jobSnapshot: { company: 'x', title: 'x', cities: [], url: '' },
  resumeVersionId: '', versionSnapshot: null, note: '', nextAction: '', nextDate: null, events: [],
}));
objects.set(`applications/${userHash}.json`, { etag: crypto.randomUUID(), value: JSON.stringify({ applications: fullApplications, recentRequestIds: [], revision: storeNow.revision }) });
const overLimit = await post('/api/applications', { initialStatus: 'preparing' });
assert.equal(overLimit.status, 409);
assert.match(overLimit.data.error, /200 条/);

// 16. reset 清理申请记录
const store = JSON.parse(objects.get(`applications/${userHash}.json`).value);
assert.ok(store.applications.length >= 4);
await send('/api/reset-device', { method: 'POST', json: { confirm: true } });
assert.equal(await BUCKET.get(`applications/${userHash}.json`), null, 'reset 应清理申请记录');
assert.ok(objects.has('career-feed.json'), '公共岗位库不受影响');

console.log('PASS applications: preparing/applied creation without fake events, event-driven status, retract re-derivation, independent archive, snapshots, version binding with history, expectedRevision conflicts, content-bound idempotency, multi-apply independence, isolation and reset cleanup.');
