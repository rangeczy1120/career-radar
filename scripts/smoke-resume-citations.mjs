// F-04 引用去重冒烟：后端 citationList（事实ID+revision 去重 + 正文追溯）、checkExportFacts 校验、
// 导出与版本保存不受影响、旧格式快照兼容；另测前端 citation-view.js 兜底去重纯函数。
// 运行前先 node build.mjs。全程桩数据与合成 DeepSeek 响应，无真实网络与付费 AI。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import worker from '../dist/server/index.js';
import { seed } from '../dist/server/seed.mjs';
import { strFromU8, unzipSync } from '../dist/server/fflate.mjs';

const origin = 'https://citations.test.invalid';
const user = 'citations-owner';
const userHash = createHash('sha256').update(user).digest('hex');
const resumeKey = 'private-resumes/' + userHash + '.json';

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

save('career-feed.json', JSON.stringify({ schema: 2, updated: '2026-12-22', note: '测试', jobs: seed.jobs }));
const job = seed.jobs[0];

// 超过 90 字的事实原文：用于证明展示与存储均不截断
const LONG_FACT = '对虚构数据集执行引用抽取与逐条核对，建立从原文出处、页码到数字口径的完整核验记录，' +
  '并将异常项按严重程度归档，供团队在复核与抽检时逐条追溯，最终形成可供交付的核验底稿与问题清单，' +
  '以及供后续批次复用的核对规则说明。';
assert(LONG_FACT.length > 90);

// 两个项目：A 有两条已确认事实（f1、f2），B 有一条（f3）；A 的两条正文同时引用 f1 → 应去重
const baseRecord = () => ({
  summary: '候选人摘要',
  summaryUpdated: '2026-12-22T00:00:00.000Z',
  file: null,
  materials: [
    { id: 'mat-a', category: '项目经历', title: '合成报告验证项目', tags: '测试', text: LONG_FACT, result: '形成核验底稿与问题清单。' },
    { id: 'mat-b', category: '项目经历', title: '订单字段字典项目', tags: '测试', text: '整理虚构订单的字段字典。', result: '完成字段字典交付。' },
  ],
  selections: {},
  careerProfile: {
    schemaVersion: 1,
    experiences: [
      { id: 'mat-a', type: 'project', title: '合成报告验证项目', state: 'active',
        facts: [
          { id: 'f1', revision: 1, kind: 'contribution', text: LONG_FACT, scope: 'team',
            evidenceIds: [], verification: { status: 'user_confirmed', reviewedAt: '2026-12-22T00:00:00.000Z' } },
          { id: 'f2', revision: 1, kind: 'outcome', text: '形成核验底稿与问题清单。', scope: 'team',
            evidenceIds: [], verification: { status: 'user_confirmed', reviewedAt: '2026-12-22T00:00:00.000Z' } },
        ] },
      { id: 'mat-b', type: 'project', title: '订单字段字典项目', state: 'active',
        facts: [
          { id: 'f3', revision: 1, kind: 'contribution', text: '整理虚构订单的字段字典。', scope: 'individual',
            evidenceIds: [], verification: { status: 'user_confirmed', reviewedAt: '2026-12-22T00:00:00.000Z' } },
        ] },
    ],
    evidence: [],
  },
  profileRevision: 1,
});
save(resumeKey, JSON.stringify(baseRecord()));

const env = { BUCKET, DEEPSEEK_API_KEY: 'synthetic-citations-key' };
async function send(path, { method = 'GET', json, owner = user } = {}) {
  const headers = new Headers({ origin });
  if (owner) headers.set('oai-authenticated-user-id', owner);
  if (json !== undefined) headers.set('content-type', 'application/json');
  const response = await worker.fetch(new Request(origin + path, {
    method, headers, body: json !== undefined ? JSON.stringify(json) : undefined,
  }), env);
  const data = response.headers.get('content-type')?.includes('application/json')
    ? await response.json().catch(() => null) : await response.arrayBuffer().catch(() => null);
  return { status: response.status, data };
}
const post = (path, json) => send(path, { method: 'POST', json });

// 合成 DeepSeek：E1（项目A）两条正文均引用 R1（f1），第二条同时引用 R2（f2）；E2（项目B）引用 R1（f3）
const originalFetch = globalThis.fetch;
globalThis.fetch = async (endpoint, options) => {
  assert.equal(endpoint, 'https://api.deepseek.com/chat/completions');
  assert.equal(options.headers.authorization, 'Bearer synthetic-citations-key');
  const payload = JSON.parse(JSON.parse(options.body).messages[1].content);
  let content;
  if (payload.jd) {
    content = { priorities: [{ jdId: payload.jd[0].id, keyword: '引用核验', task: '核对合成引用' }] };
  } else {
    assert.equal(payload.facts.length, 2);
    assert.deepEqual(payload.facts.map(item => item.id), ['E1', 'E2']);
    assert.deepEqual(payload.facts[0].approvedFacts.map(item => item.id), ['R1', 'R2']);
    assert.deepEqual(payload.facts[1].approvedFacts.map(item => item.id), ['R1']);
    content = { items: [
      { id: 'E1', title: '合成报告验证项目', role: '', period: '',
        bullets: [
          { keyword: '引用核验', text: '团队核对报告的引用并记录异常情况。', factIds: ['R1'] },
          { keyword: '核验底稿', text: '整理核对过程与结论并存档。', factIds: ['R1', 'R2'] },
        ],
        priority: { relevance: 0, evidence: 2, jdIds: [], factIds: ['R1'] } },
      { id: 'E2', title: '订单字段字典项目', role: '', period: '',
        bullets: [{ keyword: '字段整理', text: '梳理订单字段与含义。', factIds: ['R1'] }],
        priority: { relevance: 0, evidence: 1, jdIds: [], factIds: ['R1'] } },
    ] };
  }
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] });
};

let draft;
let items;
try {
  const response = await post('/api/resume-builder/draft', { mode: 'deepseek', template: 'standard', job: job.id, materials: ['mat-a', 'mat-b'] });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  draft = response.data;
  items = draft.sections.flatMap(section => section.items);
  assert.equal(items.length, 2);
  const a = items.find(item => item.id === 'mat-a');
  const b = items.find(item => item.id === 'mat-b');
  assert(a && b);

  // citations 保留逐条正文的追溯分组（正文1 → [f1]，正文2 → [f1, f2]）
  assert.equal(a.citations.length, 2);
  assert.deepEqual(a.citations[0].map(ref => ref.id), ['f1']);
  assert.deepEqual(a.citations[1].map(ref => ref.id), ['f1', 'f2']);

  // citationList 按 事实ID+revision 去重：f1 只出现一次，bullets 标注其支撑的正文
  assert.equal(a.citationList.length, 2);
  const f1Entry = a.citationList.find(ref => ref.id === 'f1');
  const f2Entry = a.citationList.find(ref => ref.id === 'f2');
  assert(f1Entry && f2Entry);
  assert.equal(f1Entry.revision, 1);
  assert.deepEqual(f1Entry.bullets, [1, 2]);
  assert.deepEqual(f2Entry.bullets, [2]);
  assert.equal(f1Entry.text, LONG_FACT, '引用原文必须完整保留，不做 90 字截断');

  // 不同项目的引用互不合并：B 项目保留自己的事实 f3
  assert.equal(b.citationList.length, 1);
  assert.equal(b.citationList[0].id, 'f3');
  assert.deepEqual(b.citationList[0].bullets, [1]);
} finally {
  globalThis.fetch = originalFetch;
}

const exportPayload = () => ({
  template: 'standard', name: '演示用户', contact: 'sample@example.invalid', target: '演示岗位',
  items, profileRevision: draft.profileRevision, factReviewAccepted: true,
});

// 导出 Word 不受影响（含 citationList 的新结构）
const exported = await post('/api/resume-builder/export', exportPayload());
assert.equal(exported.status, 200, JSON.stringify(exported.data));
const xml = strFromU8(unzipSync(new Uint8Array(exported.data))['word/document.xml']);
assert.match(xml, /引用核验：/);
assert.match(xml, /核验底稿：/);

// 版本保存不受影响（saveVersion 同样走 checkExportFacts）
const savedVersion = await post('/api/resume-versions', {
  name: '演示用户', contact: 'sample@example.invalid', target: job.title, jobId: job.id,
  template: 'standard', items, requestId: 'req-f04-1',
});
assert.equal(savedVersion.status, 201, JSON.stringify(savedVersion.data));

// 校验防线：citationList 指向不存在的引用 → 409
const ghostItems = JSON.parse(JSON.stringify(items));
ghostItems[0].citationList = [{ id: 'f-ghost', revision: 1, text: '不存在', bullets: [1] }];
assert.equal((await post('/api/resume-builder/export', { ...exportPayload(), items: ghostItems })).status, 409);
// 校验防线：citationList 内部重复键（同事实出现两次）→ 409
const dupItems = JSON.parse(JSON.stringify(items));
dupItems[0].citationList = [...items[0].citationList, items[0].citationList[0]];
assert.equal((await post('/api/resume-builder/export', { ...exportPayload(), items: dupItems })).status, 409);
// 校验防线：citationList 引用已更新的事实（revision 不匹配）→ 409
const staleItems = JSON.parse(JSON.stringify(items));
staleItems[0].citationList[0].revision = 999;
assert.equal((await post('/api/resume-builder/export', { ...exportPayload(), items: staleItems })).status, 409);

// 旧格式兼容：无 citationList 的快照仍可导出（前端兜底去重）
const legacyItems = JSON.parse(JSON.stringify(items));
for (const item of legacyItems) delete item.citationList;
assert.equal((await post('/api/resume-builder/export', { ...exportPayload(), items: legacyItems })).status, 200);

// ---- 前端兜底去重纯函数（design-lab/site-mvp/shared/citation-view.js，浏览器与 Node 共用） ----
const citationSrc = readFileSync(new URL('../design-lab/site-mvp/shared/citation-view.js', import.meta.url), 'utf8');
const windowStub = {};
new Function('window', citationSrc)(windowStub);
const { collectCitations } = windowStub.CitationView;
assert(collectCitations);

// 旧格式：同一事实被两条正文引用 → 仅保留一条，bullets 合并为 [1,2]
const oldStyle = {
  id: 'mat-a',
  citations: [
    [{ id: 'f1', revision: 1, text: LONG_FACT }],
    [{ id: 'f1', revision: 1, text: LONG_FACT }, { id: 'f2', revision: 1, text: '形成核验底稿与问题清单。' }],
  ],
};
const oldCollected = collectCitations(oldStyle);
assert.equal(oldCollected.length, 2);
assert.deepEqual(oldCollected.map(ref => ref.id), ['f1', 'f2']);
assert.deepEqual(oldCollected[0].bullets, [1, 2]);
assert.deepEqual(oldCollected[1].bullets, [2]);
assert.equal(oldCollected[0].text, LONG_FACT);

// 新格式：citationList 优先；与 citations 同时存在时仍不重复
const newStyle = {
  id: 'mat-a',
  citations: oldStyle.citations,
  citationList: [
    { id: 'f1', revision: 1, text: LONG_FACT, bullets: [1, 2] },
    { id: 'f2', revision: 1, text: '形成核验底稿与问题清单。', bullets: [2] },
  ],
};
const newCollected = collectCitations(newStyle);
assert.equal(newCollected.length, 2);
assert.deepEqual(newCollected[0].bullets, [1, 2]);
assert.deepEqual(newCollected[1].bullets, [2]);

// 同一事实 ID 的不同 revision 视为不同证据，不合并
const revSplit = collectCitations({ id: 'm', citations: [[{ id: 'f1', revision: 1, text: '旧版本' }], [{ id: 'f1', revision: 2, text: '新版本' }]] });
assert.equal(revSplit.length, 2);
assert.equal(revSplit[0].revision, 1);
assert.equal(revSplit[1].revision, 2);

// 无引用 → 空列表；非法条目容错
assert.deepEqual(collectCitations({ id: 'm' }), []);
assert.deepEqual(collectCitations({ id: 'm', citations: [[{ id: 42 }]] }), []);

console.log('PASS F-04 引用去重：后端 citationList 去重与追溯、校验防线、导出与版本保存兼容、旧格式兜底、前端纯函数。');
