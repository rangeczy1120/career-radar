import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../dist/server/index.js';
import { seed } from '../dist/server/seed.mjs';
import { standardWord } from '../dist/server/word-template.mjs';

const origin = 'https://versions.test.invalid';
const user = 'versions-owner';
const userHash = createHash('sha256').update(user).digest('hex');
const resumeKey = 'private-resumes/' + userHash + '.json';
const templatesKey = 'resume-templates/' + userHash + '.json';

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

// 岗位目录（seed）
save('career-feed.json', JSON.stringify({ schema: 2, updated: '2026-12-12', note: '测试', jobs: seed.jobs }));
const job = seed.jobs[0];

// 基础 record：一个项目经历 + 一条本人确认事实（无项目简介，引用走已确认事实分支）
const baseRecord = () => ({
  summary: '候选人摘要',
  summaryUpdated: '2026-12-12T00:00:00.000Z',
  file: null,
  materials: [{
    id: 'mat-1', category: '项目经历', title: '数据核验项目', tags: '测试',
    text: '使用合成样本核对报告引用与字段。', result: '完成核验记录。',
  }],
  selections: {},
  careerProfile: {
    schemaVersion: 1,
    experiences: [{
      id: 'mat-1', type: 'project', title: '数据核验项目', state: 'active',
      facts: [{
        id: 'f1', revision: 1, kind: 'contribution', text: '独立完成报告引用核验', scope: 'individual',
        evidenceIds: [], verification: { status: 'user_confirmed', reviewedAt: '2026-12-12T00:00:00.000Z' },
      }],
    }],
    evidence: [],
  },
  profileRevision: 1,
});
save(resumeKey, JSON.stringify(baseRecord()));

// 自定义模板（用于冻结验证）
const templateBytes = standardWord();
const templateBase64 = btoa(String.fromCharCode(...templateBytes));
save(templatesKey, JSON.stringify([{
  id: 'custom-a', name: '自定义模板 A', fields: ['姓名', '联系方式', '目标岗位', '简历内容'], bytes: templateBase64,
}]));

const env = { BUCKET };
async function send(path, { method = 'GET', json, owner = user } = {}) {
  const headers = new Headers({ origin });
  if (owner) headers.set('oai-authenticated-user-id', owner);
  if (json !== undefined) headers.set('content-type', 'application/json');
  const response = await worker.fetch(new Request(origin + path, {
    method, headers, body: json !== undefined ? JSON.stringify(json) : undefined,
  }), env);
  const data = response.headers.get('content-type')?.includes('application/json')
    ? await response.json().catch(() => null) : await response.arrayBuffer().catch(() => null);
  return { status: response.status, data, headers: response.headers };
}
const post = (path, json, options) => send(path, { ...options, method: 'POST', json });
const validItems = () => [{
  id: 'mat-1', title: '数据核验项目', role: '核心成员', period: '2026.01-2026.06',
  bullets: ['引用核验：独立完成报告引用核验'],
  category: '项目经历',
  citations: [[{ id: 'f1', revision: 1, text: '独立完成报告引用核验' }]],
}];

// 1. 未登录 401
assert.equal((await send('/api/resume-versions', { owner: null })).status, 401);
// 2. 占位符姓名拒绝
const badName = await post('/api/resume-versions', { name: '点击填写姓名', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'finance-classic', items: validItems() });
assert.equal(badName.status, 400);
// 3. 保存内置模板版本
const created = await post('/api/resume-versions', { name: '演示用户', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'finance-classic', items: validItems(), requestId: 'req-a-1' });
assert.equal(created.status, 201, JSON.stringify(created.data));
const version = created.data.version;
assert.ok(version.versionId && version.docxChecksum?.length === 64);
assert.equal(version.jobCompany, job.company);
assert.equal(version.profileRevision, 1);
// 4. 幂等：同 requestId 重复保存不产生新版本
const duplicated = await post('/api/resume-versions', { name: '演示用户', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'finance-classic', items: validItems(), requestId: 'req-a-1' });
assert.equal(duplicated.status, 200);
assert.equal(duplicated.data.duplicated, true);
assert.equal(duplicated.data.version.versionId, version.versionId);
// 5. 列表
const list = await send('/api/resume-versions');
assert.equal(list.status, 200);
assert.equal(list.data.count, 1);
assert.equal(list.data.versions[0].versionId, version.versionId);
assert.equal(list.data.versions[0].sections, undefined, '列表不应含完整正文');
// 6. 详情
const detail = await send('/api/resume-versions/' + version.versionId);
assert.equal(detail.status, 200);
assert.ok(Array.isArray(detail.data.version.sections));
assert.equal(detail.data.factStatus[0].status, 'valid');
// 7. 导出 + 校验值
const firstExport = await send('/api/resume-versions/' + version.versionId + '/export');
assert.equal(firstExport.status, 200);
const firstBytes = new Uint8Array(firstExport.data);
const exportHash = createHash('sha256').update(firstBytes).digest('hex');
assert.equal(exportHash, version.docxChecksum, '导出字节与保存时校验值一致');
assert.equal(firstExport.headers.get('x-checksum-sha256'), version.docxChecksum);

// 8. 不可变性：修改事实库与删除所用模板后，详情与导出不变
const modifiedRecord = baseRecord();
modifiedRecord.profileRevision = 2;
modifiedRecord.careerProfile.experiences[0].facts[0].text = '改动后的文本';
modifiedRecord.careerProfile.experiences[0].facts[0].revision = 2;
modifiedRecord.materials[0].text = '改动后的素材';
objects.set(resumeKey, { etag: crypto.randomUUID(), value: JSON.stringify(modifiedRecord) });
const detailAfter = await send('/api/resume-versions/' + version.versionId);
assert.equal(detailAfter.status, 200);
assert.equal(detailAfter.data.version.sections[0].items[0].bullets[0], '引用核验：独立完成报告引用核验', '历史正文不得随事实库变化');
assert.equal(detailAfter.data.factStatus[0].status, 'changed', '事实已修订应如实提示 changed');
assert.equal(detailAfter.data.factsChanged, 1);
const secondExport = await send('/api/resume-versions/' + version.versionId + '/export');
assert.equal(createHash('sha256').update(new Uint8Array(secondExport.data)).digest('hex'), version.docxChecksum, '导出字节不得变化');

// 9. 自定义模板版本：保存后删除模板，导出仍可用（先恢复未修改的 record）
objects.set(resumeKey, { etag: crypto.randomUUID(), value: JSON.stringify(baseRecord()) });
const custom = await post('/api/resume-versions', { name: '演示用户', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'custom-a', items: validItems() });
assert.equal(custom.status, 201, JSON.stringify(custom.data));
objects.delete(templatesKey);
const customExport = await send('/api/resume-versions/' + custom.data.version.versionId + '/export');
assert.equal(customExport.status, 200, '模板删除后历史版本仍可导出');

// 10. 跨账号隔离：他人读不到版本
const otherList = await send('/api/resume-versions', { owner: 'another-account' });
assert.equal(otherList.data.count, 0);
const otherDetail = await send('/api/resume-versions/' + version.versionId, { owner: 'another-account' });
assert.equal(otherDetail.status, 404, '伪造 versionId 读取他人版本应 404');
const otherExport = await send('/api/resume-versions/' + version.versionId + '/export', { owner: 'another-account' });
assert.equal(otherExport.status, 404, '伪造 versionId 下载他人版本应 404');
// 11. derivedFrom 必须属于当前账号
const badDerived = await post('/api/resume-versions', { name: '演示用户', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'finance-classic', items: validItems(), derivedFrom: 'someone-elses-version' });
assert.equal(badDerived.status, 404);
// 12. derivedFrom 血缘
const derived = await post('/api/resume-versions', { name: '演示用户', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'finance-classic', items: validItems(), derivedFrom: version.versionId });
assert.equal(derived.status, 201);
assert.equal(derived.data.version.derivedFrom, version.versionId);
// 13. 50 上限
const indexKey = 'resume-versions/' + userHash + '.json';
const index = JSON.parse(objects.get(indexKey).value);
const fakeSummaries = Array.from({ length: 50 }, (_, i) => ({
  versionId: 'fake-' + i, createdAt: '2026-01-01T00:00:00.000Z', name: 'x', target: 'x',
  jobId: '', jobCompany: '', jobTitle: '', templateId: 'x', templateName: 'x', profileRevision: 0,
  derivedFrom: null, docxChecksum: '',
}));
objects.set(indexKey, { etag: crypto.randomUUID(), value: JSON.stringify({ versions: fakeSummaries, recentRequestIds: [] }) });
const overLimit = await post('/api/resume-versions', { name: '演示用户', contact: 'test@example.invalid', target: job.title, jobId: job.id, template: 'finance-classic', items: validItems() });
assert.equal(overLimit.status, 409);
assert.match(overLimit.data.error, /50 个/);

console.log('PASS resume versions: save/list/detail/export, checksum integrity, immutability under profile and template changes, fact status honesty, idempotent saves, cross-account isolation, derivedFrom ownership, and 50 cap.');
