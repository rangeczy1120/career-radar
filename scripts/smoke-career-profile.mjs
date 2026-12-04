import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import { seed } from '../dist/server/seed.mjs';
import { unzipSync, strFromU8 } from '../dist/server/fflate.mjs';

const values = new Map();
let writes = 0;
const BUCKET = {
  async get(key) {
    const value = values.get(key);
    return value && { etag: value.etag, json: async () => JSON.parse(value.body) };
  },
  async put(key, body, { onlyIf } = {}) {
    const previous = values.get(key);
    if ((onlyIf?.etagMatches && onlyIf.etagMatches !== previous?.etag) || (onlyIf?.etagDoesNotMatch && previous)) return null;
    const etag = crypto.randomUUID();
    values.set(key, { etag, body });
    writes++;
    return { etag };
  },
};
const env = { BUCKET, DEEPSEEK_API_KEY: 'synthetic-preview-credential' };
const origin = 'https://profile.test.invalid';
const root = '/api/career-profile';
const user = 'sample-owner';
const job = seed.jobs[0];

function send(path, data, { owner = user, host = origin, form } = {}) {
  const headers = new Headers({ origin: host });
  if (owner) headers.set('oai-authenticated-user-id', owner);
  if (data) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(origin + path, {
    headers, method: form ? 'PUT' : data ? 'POST' : 'GET',
    body: form || (data ? JSON.stringify(data) : undefined),
  }), env);
}
const profile = (path = '', data, opts) => send(root + path, data, opts);
const result = async response => {
  assert(response.ok, await response.clone().text());
  return response.json();
};
async function legacyForm(fields, owner = user) {
  const current = await result(await send('/api/resume', null, { owner }));
  const form = new FormData();
  form.set('revision', current.revision);
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  if (fields.action === 'selection') for (const id of fields.materials) form.append('material', id);
  return result(await send('/api/resume', null, { form, owner }));
}
const created = await legacyForm({
  action: 'material', category: '项目经历', title: '虚构仓储项目', tags: '分析、模拟',
  text: '整理了虚构订单的字段字典。', result: '团队在演示中核对了 8 条订单。',
});
const material = created.materials.find(item => item.title === '虚构仓储项目');
const old = await legacyForm({ action: 'selection', job: job.id, materials: [material.id] });
const file = new File(['%PDF-1.4\nsynthetic\n%%EOF'], 'sample.pdf', { type: 'application/pdf' });
const oldPdf = await legacyForm({ action: 'resume', summary: '合成候选人摘要', file });
const before = writes;
const preview = await result(await profile('/migration/preview', {}));
assert.equal(writes, before);
assert.equal(preview.revision, oldPdf.revision);
assert.deepEqual(preview.selections[job.id], [material.id]);
assert.equal((await profile('/migration/commit', { revision: 'stale', token: preview.token })).status, 409);
assert.equal(writes, before);
let current = await result(await profile('/migration/commit', { revision: preview.revision, token: preview.token }));
assert.equal(writes, before + 1);
assert.equal(current.profile.experiences.find(item => item.id === material.id).legacy.original.text, material.text);
const migrated = await result(await send('/api/resume'));
assert.deepEqual(migrated.selections, old.selections);
assert.equal(migrated.summary, '合成候选人摘要');
assert.equal(await (await send('/api/resume/file')).text(), '%PDF-1.4\nsynthetic\n%%EOF');
assert.equal((await profile('', null, { owner: null })).status, 401);
assert.equal((await profile('/archive', { id: material.id }, { host: 'https://other.invalid' })).status, 403);
assert.equal((await result(await profile('', null, { owner: 'other' }))).active, false);
assert.equal((await profile('/export', null, { owner: 'other' })).status, 409);
await result(await profile('/migration/commit', { revision: preview.revision, token: preview.token }));
assert.equal(writes, before + 1);

const generate = () => send('/api/resume-builder/draft', { template: 'standard', mode: 'deepseek', job: job.id, materials: [material.id] });
assert.equal((await generate()).status, 409);
const experience = current.profile.experiences.find(item => item.id === material.id);
const fact = experience.facts.find(item => item.kind === 'outcome');
current = await result(await profile('/review', {
  revision: current.revision, experience: experience.id, fact: fact.id, status: 'user_confirmed',
}));
const original = globalThis.fetch;
let wrongDraft = true;
globalThis.fetch = async (endpoint, options) => {
  assert.equal(endpoint, 'https://api.deepseek.com/chat/completions');
  assert.equal(options.headers.authorization, 'Bearer synthetic-preview-credential');
  const payload = JSON.parse(JSON.parse(options.body).messages[1].content);
  let content;
  if (payload.jd) content = { priorities: [{ jdId: payload.jd[0].id, keyword: '记录核对', task: '检查记录一致性' }] };
  else if (payload.job) {
    assert.equal(payload.facts[0].description, '');
    assert.deepEqual(payload.facts[0].approvedFacts.map(x => x.id), [fact.id]);
    assert(!JSON.stringify(payload).includes('字段字典'));
    content = { items: [{ id: material.id, bullets: [{
      keyword: '验收核对', text: wrongDraft ? '本人主导核对了 8 份合同。' : fact.text, factIds: [fact.id],
    }] }] };
  } else if (payload.groups) content = { experiences: [{ title: '新练习', type: 'project', facts: [
    { kind: 'contribution', text: '为模拟数据创建了检查规则。', scope: 'individual', quote: '为模拟数据创建了检查规则。' },
    { kind: 'contribution', text: '自动上涨 999%', scope: 'individual', quote: '这条引用不存在' },
  ] }] };
  else if (payload.text) content = { groups: [{ title: '新练习', type: 'project' }] };
  else content = { questions: ['你亲自参与了哪些步骤？'] };
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] });
};
try {
  assert.equal((await generate()).status, 502);
  wrongDraft = false;
  const generated = await result(await generate());
  const items = generated.sections.flatMap(section => section.items);
  assert.equal(items[0].citations[0][0].id, fact.id);
  const exportData = { template: 'standard', name: '演示用户', target: '合成岗位', contact: '', items, profileRevision: generated.profileRevision };
  assert.equal((await send('/api/resume-builder/export', exportData)).status, 409);
  const approved = await send('/api/resume-builder/export', { ...exportData, factReviewAccepted: true });
  assert.equal(approved.status, 200, await approved.clone().text());
  const zip = unzipSync(new Uint8Array(await approved.arrayBuffer()));
  assert.match(strFromU8(zip['word/document.xml']), /验收核对/);

  const providerBefore = writes;
  assert.equal((await profile('/suggest', { text: '为模拟数据创建了检查规则。' })).status, 400);
  const extracted = await result(await profile('/suggest', { text: '为模拟数据创建了检查规则。', consent: true }));
  assert.equal(extracted.suggestions[0].facts.length, 1);
  assert.equal((await result(await profile('/interview', { id: experience.id, consent: true }))).questions.length, 1);
  assert.equal(writes, providerBefore);
  const conflicting = structuredClone(current.profile.experiences.find(item => item.id === material.id));
  const edited = conflicting.facts.find(item => item.id === fact.id);
  edited.text = '团队在演示中重新核对了 8 条订单。';
  current = await result(await profile('/edit', { revision: current.revision, experience: conflicting }));
  assert.equal(current.profile.experiences.find(item => item.id === material.id).facts.find(item => item.id === fact.id).verification.status, 'pending');
  assert.equal((await send('/api/resume-builder/export', { ...exportData, factReviewAccepted: true })).status, 409);
} finally {
  globalThis.fetch = original;
}

const markdown = await (await profile('/export?format=markdown')).text();
const plan = await result(await profile('/import/preview', { revision: current.revision, format: 'markdown', text: markdown }));
assert.equal(plan.unchanged, current.profile.experiences.length);
const beforeReturn = writes;
await result(await profile('/import/commit', { revision: current.revision, format: 'markdown', text: markdown, token: plan.token }));
assert.equal(writes, beforeReturn);
const contents = await result(await profile('/export'));
const changed = structuredClone(contents);
changed.experiences[0].title += ' different';
const input = { revision: current.revision, format: 'json', text: JSON.stringify(changed) };
const conflicts = await result(await profile('/import/preview', input));
assert.equal(conflicts.conflicts.length, 1);
assert.equal((await profile('/import/commit', { ...input, token: conflicts.token })).status, 409);

const second = { owner: 'other' };
const secondPlan = await result(await profile('/migration/preview', {}, second));
let secondState = await result(await profile('/migration/commit', { revision: secondPlan.revision, token: secondPlan.token }, second));
assert.equal(secondState.profile.experiences.length, 0);
const incoming = { revision: secondState.revision, format: 'json', text: JSON.stringify(contents) };
const secondImport = await result(await profile('/import/preview', incoming, second));
secondState = await result(await profile('/import/commit', { ...incoming, token: secondImport.token }, second));
assert(secondState.profile.experiences.every(item => item.facts.every(item => item.verification.status === 'pending')));
const repeated = await result(await profile('/import/preview', { ...incoming, revision: secondState.revision }, second));
assert.equal(repeated.conflicts.length, 0);

const mcp = await result(await send('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }));
assert.deepEqual(mcp.result.tools.map(tool => tool.name), ['read_career_feed', 'update_career_feed']);
console.log('PASS migration, compatibility, user isolation, extraction, references and Word, import/export, old MCP contract.');
