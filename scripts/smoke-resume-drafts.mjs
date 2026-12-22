// F-06/F-07 草稿持久化回归：resume-drafts.js 纯存储规则（岗位隔离、容量淘汰、损坏剔除、删除）。
// 前端接入（api-client 作用域隔离 + workspace.js 自动保存/恢复/切换）由浏览器 E2E 验收。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = readFileSync(new URL('../design-lab/site-mvp/shared/resume-drafts.js', import.meta.url), 'utf8');
const windowStub = {};
new Function('window', src)(windowStub);
const { saveDraft, validDraft, DRAFT_LIMIT } = windowStub.ResumeDrafts;
assert(saveDraft && validDraft && DRAFT_LIMIT === 12);

const draft = (jobId, updatedAt, items = [{ id: 'i1', title: '条目', bullets: ['要点'] }]) => ({
  jobId, updatedAt, items, sections: [{ title: '项目经历', items }],
});

// 1. 岗位隔离：A/B 各自独立保存与读取
let store = saveDraft({}, 'job-a', draft('job-a', '2026-12-22T01:00:00Z'));
store = saveDraft(store, 'job-b', draft('job-b', '2026-12-22T02:00:00Z'));
assert(store['job-a'] && store['job-b'], '两个岗位草稿并存');
assert.notEqual(store['job-a'].updatedAt, store['job-b'].updatedAt);

// 2. 容量淘汰：超过 12 个岗位时删除最旧
for (let i = 0; i < 15; i++) {
  store = saveDraft(store, 'job-' + i, draft('job-' + i, '2026-12-22T' + String(i).padStart(2, '0') + ':00:00Z'));
}
const ids = Object.keys(store);
assert.equal(ids.length, DRAFT_LIMIT, '只保留最近 12 个岗位草稿');
assert(!store['job-a'] && !store['job-b'], '最旧草稿被淘汰');
assert(store['job-14'], '最新草稿保留');

// 3. 损坏条目剔除：非法 jobId / 非法结构不进入存储，也不阻塞其他草稿
store = saveDraft({}, 'bad key with spaces', draft('bad', 'x'));
assert.deepEqual(store, {}, '非法岗位 ID 被剔除');
store = saveDraft({ jobOk: draft('jobOk', '2026-12-22T00:00:00Z') }, 'weird', { items: 'not-array' });
assert.deepEqual(Object.keys(store), ['jobOk'], '损坏草稿不覆盖已有数据');

// 4. 删除：draft = null 移除对应岗位
store = saveDraft(store, 'jobOk', null);
assert.deepEqual(store, {}, '删除草稿生效');

// 5. 校验器：空 items / 非数组结构视为无效
assert.equal(validDraft({ items: [], sections: [] }), false);
assert.equal(validDraft({ items: [{ id: 'x' }], sections: [{ title: 't', items: [] }] }), true);
assert.equal(validDraft(null), false);
assert.equal(validDraft('garbage'), false);

// 6. 与正式版本互不干扰：草稿存储键独立（前端 api-client 负责，此处仅验证结构不依赖 versions 字段）
store = saveDraft({}, 'job-a', draft('job-a', '2026-12-22T00:00:00Z'));
assert(store['job-a'].sections && Array.isArray(store['job-a'].items), '草稿结构自包含，与版本库字段解耦');

// 7. 个人信息与模板字段随草稿透传（F-06 补充修复），且为可选字段：旧草稿缺失时仍有效
const withIdentity = saveDraft({}, 'job-a', {
  ...draft('job-a', '2026-12-22T03:00:00Z'),
  name: '林研', contact: '电话：138-0000-0000', target: '腾讯 / 产品运营实习生', templateId: 'f05-tech',
});
assert.equal(withIdentity['job-a'].name, '林研', '姓名随草稿保存');
assert.equal(withIdentity['job-a'].contact, '电话：138-0000-0000', '联系方式随草稿保存');
assert.equal(withIdentity['job-a'].target, '腾讯 / 产品运营实习生', '求职目标随草稿保存');
assert.equal(withIdentity['job-a'].templateId, 'f05-tech', '模板选择随草稿保存');
assert(validDraft(draft('job-old', '2026-12-22T00:00:00Z')), '旧草稿（无个人信息字段）仍有效');

console.log('PASS F-06/F-07 草稿存储规则：岗位隔离、容量淘汰、损坏剔除、删除与自包含结构。');
