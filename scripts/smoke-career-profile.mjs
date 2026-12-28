import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import { seed } from '../dist/server/seed.mjs';
import { unzipSync, zipSync, strFromU8, strToU8 } from '../dist/server/fflate.mjs';
import { fillNativeResume } from '../dist/server/native-word.mjs';
import { standardWord } from '../dist/server/word-template.mjs';

const values = new Map();
let writes = 0;
let rejectBackup = false;
const BUCKET = {
  async list({ prefix }) {
    return { truncated: false, objects: [...values.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key })) };
  },
  async get(key) {
    const value = values.get(key);
    return value && { etag: value.etag, json: async () => JSON.parse(value.body) };
  },
  async put(key, body, { onlyIf } = {}) {
    if (rejectBackup && key.startsWith('career-profile-backups/')) return null;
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
async function legacyResponse(fields, owner = user) {
  const current = await result(await send('/api/resume', null, { owner }));
  const form = new FormData();
  form.set('revision', current.revision);
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  if (fields.action === 'selection') for (const id of fields.materials) form.append('material', id);
  return send('/api/resume', null, { form, owner });
}
const legacyForm = (...args) => legacyResponse(...args).then(result);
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
    assert.deepEqual(payload.facts[0].approvedFacts.map(x => x.id), ['R1']);
    assert.equal(payload.facts[0].id, 'E1');
    assert(!JSON.stringify(payload).includes('字段字典'));
    content = { items: [{ id: 'E1', bullets: [{
      keyword: '验收核对', text: wrongDraft ? '本人主导核对了 8 份合同。' : fact.text, factIds: ['R1'],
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

const backupProject = crypto.randomUUID();
current = await result(await profile('/edit', { revision: current.revision,
  experience: { id: backupProject, type: 'project', title: '合成备份项目', state: 'active', facts: [] } }));
const ownerHash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user))).toString('hex');
const itemId = 'a'.repeat(64);
const sourceKey = `project-sources/${ownerHash}/${backupProject}/${itemId}.json`;
const fixture = { id: itemId, name: '合成原件.md', sections: [{ label: '第 1 行', text: job.title + '。团队留存 8 份交付记录。' }] };
await BUCKET.put(sourceKey, JSON.stringify(fixture));
const sourceRoute = `/project-sources?project=${backupProject}&source=${itemId}`;
const briefAuto = () => profile('/project-sources/brief/auto', { project: backupProject, sourceIds: [itemId], revision: current.revision, authorized: true });
let projectDraftMode = 'mixed';
let projectDraftCalls = 0;
globalThis.fetch = async (endpoint, options) => {
  assert.equal(endpoint, 'https://api.deepseek.com/chat/completions');
  const data = JSON.parse(JSON.parse(options.body).messages[1].content);
  let content;
  if (data.mode === 'project_brief') {
    assert.equal(data.passages[0].text, fixture.sections[0].text);
    content = { overview: '整理项目交付物。', methods: '核对原件的时间和版本。', contribution: '', outcomes: '团队留存 8 份交付记录。' };
  } else if (data.jd) content = { priorities: [] };
  else {
    const item = data.facts[0];
    projectDraftCalls++;
    assert.equal(item.id, 'E1');
    assert.equal(item.approvedFacts, undefined);
    assert.ok(item.projectReferences.some(ref => ref.text === '用户亲自补充的背景。'));
    const source = item.projectReferences.find(ref => ref.label.includes('合成原件.md'));
    assert.match(source.id, /^R\d+$/);
    assert.equal(source.text, fixture.sections[0].text);
    const valid = { keyword: '交付归档：', text: '团队留存 8 份交付记录。', factIds: [source.id] };
    const wrongLink = { ...valid, factIds: ['R999'] };
    const wrongQuantity = { ...valid, text: '团队留存 800 份交付记录。' };
    const wrongRole = { ...valid, text: '独立完成交付记录归档。' };
    if (projectDraftMode === 'repair' && projectDraftCalls === 2) {
      const instructions = JSON.parse(options.body).messages[0].content;
      assert.match(instructions, /上次未通过校验/);
      assert.match(instructions, /每条要点的 factIds 使用同一条目中实际提供的 R 编号/);
    }
    if (projectDraftMode === 'blank' && projectDraftCalls === 1) {
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: '   ' } }] });
    }
    if (projectDraftMode === 'blank') assert.match(JSON.parse(options.body).messages[0].content, /严格按示例返回 JSON 对象/);
    const bullets = projectDraftMode === 'mixed' ? [valid, wrongLink, wrongQuantity, wrongRole] :
      projectDraftMode === 'unusable' || (projectDraftMode === 'repair' && projectDraftCalls === 1) ? [wrongLink] : [valid];
    content = { items: [{ id: item.id, bullets }] };
  }
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] });
};
try {
  assert.equal((await profile('/project-sources/brief/auto', { project: backupProject, sourceIds: [itemId], revision: current.revision })).status, 400);
  current = await result(await briefAuto());
  let entry = current.profile.experiences.find(item => item.id === backupProject);
  assert.equal(entry.facts.length, 0);
  assert.equal(entry.brief.overview, '整理项目交付物。');
  current = await result(await profile('/project-sources/brief/edit', { project: backupProject, revision: current.revision,
    brief: { ...entry.brief, overview: '用户亲自补充的背景。' } }));
  current = await result(await briefAuto());
  entry = current.profile.experiences.find(item => item.id === backupProject);
  assert.equal(entry.brief.overview, '用户亲自补充的背景。');
  assert.ok((await result(await send('/api/resume'))).projectBriefIds.includes(backupProject));
  const draftProject = () => send('/api/resume-builder/draft', { job: job.id, template: 'standard', materials: [backupProject], mode: 'deepseek' });
  const generated = await result(await draftProject());
  const items = generated.sections.flatMap(section => section.items);
  assert.equal(projectDraftCalls, 1);
  assert.equal(generated.omittedPoints, 3);
  assert.deepEqual(items[0].bullets, ['交付归档：团队留存 8 份交付记录。']);
  assert.match(items[0].citations[0][0].id, /^source-/);
  assert.match(items[0].citations[0][0].label, /合成原件\.md/);
  const output = await send('/api/resume-builder/export', { template: 'standard', name: '演示用户', target: '合成岗位',
    contact: '', items, profileRevision: generated.profileRevision, factReviewAccepted: true });
  assert.equal(output.status, 200, await output.clone().text());
  assert.match(strFromU8(unzipSync(new Uint8Array(await output.arrayBuffer()))['word/document.xml']), /交付归档/);
  projectDraftMode = 'repair';
  projectDraftCalls = 0;
  const repaired = await result(await draftProject());
  assert.equal(projectDraftCalls, 2);
  assert.equal(repaired.sections[0].items[0].bullets.length, 1);
  projectDraftMode = 'blank';
  projectDraftCalls = 0;
  assert.equal((await result(await draftProject())).sections[0].items.length, 1);
  assert.equal(projectDraftCalls, 2);
  projectDraftMode = 'unusable';
  projectDraftCalls = 0;
  const unusable = await draftProject();
  assert.equal(unusable.status, 502);
  assert.match((await unusable.json()).error, /没有正确对应项目原文/);
} finally {
  globalThis.fetch = original;
}
rejectBackup = true;
assert.equal((await profile('/backup/reset', { revision: current.revision, confirm: true })).status, 503);
assert.equal((await result(await profile())).revision, current.revision);
rejectBackup = false;
assert.equal((await profile('/backup/reset', { revision: current.revision })).status, 400);
assert.equal((await profile('/backup/reset', { revision: 'stale', confirm: true })).status, 409);
const cleared = await result(await profile('/backup/reset', { revision: current.revision, confirm: true }));
assert.deepEqual(cleared.profile.experiences, []);
assert.deepEqual(cleared.profile.evidence, []);
assert.equal(cleared.backups.length, 1);
assert.ok(cleared.profileRevision > current.profileRevision);
assert.equal((await profile(sourceRoute)).status, 404);
assert.equal((await result(await profile('', null, second))).backups.length, 0);
assert.equal((await result(await send('/api/resume'))).summary, '合成候选人摘要');
assert.equal(await (await send('/api/resume/file')).text(), '%PDF-1.4\nsynthetic\n%%EOF');
const reloaded = await result(await profile('/backup/restore', { revision: cleared.revision, id: cleared.backups[0].id }));
assert.deepEqual(reloaded.profile.experiences, current.profile.experiences);
assert.deepEqual(reloaded.profile.evidence, current.profile.evidence);
assert.deepEqual((await result(await profile(sourceRoute))).source, fixture);
assert.equal((await profile('/backup/restore', { revision: reloaded.revision, id: reloaded.backups[0].id })).status, 409);

const mcp = await result(await send('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }));
assert.deepEqual(mcp.result.tools.map(tool => tool.name), ['read_career_feed', 'update_career_feed']);

const { parseResumeText } = await import('../src/resume/resume-pdf-sync.mjs');
const importedResume = parseResumeText([
  '示例候选人', '邮箱：demo@example.invalid', '教育背景', '2025.9 - 至今 示例大学 数据科学',
  '项目经历', '2025.11 合成备份项目', '• 按原始记录核对了资料。', '2026.3 合成备份项目扩展版', '• 汇总交付文档。',
  '2026.4 合成城市研究项目', '• 编写了字段核对清单。', '2026.5 合成城市研究项目', '• 重复项目。',
  '2026.6 合成文本检索项目', '• 编写了模型核对清单。', '校园经历',
  '• 参与组织学生交流会。', '技能及证书', '• 示例数据工具', '及图表整理。', '• 示例资格证书。',
  '比赛经历', '2025.12 合成数据比赛', '• 整理了样本核对清单。', '2026.1 合成数据比赛', '• 重复比赛。',
  '2026.7 合成筛选比赛', '• 核对清单已用于赛后复验。',
].join('\n'));
assert.equal(importedResume.basics.name, '示例候选人');
assert.equal(importedResume.basics.contact, 'demo@example.invalid');
assert.equal(importedResume.basics.education[0].school, '示例大学');
assert.deepEqual(importedResume.basics.campus, ['参与组织学生交流会。']);
assert.deepEqual(importedResume.basics.skills, ['示例数据工具及图表整理。', '示例资格证书。']);
const prior = await result(await send('/api/resume'));
assert.equal((await legacyResponse({ action: 'sync-resume', fileUpdated: 'stale', snapshot: JSON.stringify(importedResume) })).status, 409);
const snapshotFields = { action: 'sync-resume', fileUpdated: prior.file.updated, snapshot: JSON.stringify(importedResume) };
let synced = await legacyForm(snapshotFields);
assert.equal(synced.resumeSync.created, 4);
assert.equal(synced.resumeSync.competitions, 2);
assert.equal(synced.needsResumeSync, false);
assert.equal(synced.resumeSync.linked, 1);
assert.equal(synced.resumeSync.pending.length, 1);
const duplicate = synced.resumeSync.pending[0];
assert.ok(duplicate.matches.some(item => item.id === backupProject));
const experiences = (await result(await profile())).profile.experiences;
const newProject = experiences.find(item => item.title === '合成城市研究项目');
const matchingProject = experiences.find(item => item.title === '合成文本检索项目');
const competition = experiences.find(item => item.title === '合成数据比赛');
const evidenceCompetition = experiences.find(item => item.title === '合成筛选比赛');
assert.equal(competition.type, 'competition');
assert.deepEqual((await result(await profile('/project-sources?project=' + competition.id))).sources, []);
assert.equal(newProject.brief.notes, '• 编写了字段核对清单。');
assert.ok(synced.projectBriefIds.includes(newProject.id));
assert.ok(synced.projectBriefIds.includes(competition.id));
assert.equal((await legacyResponse({ action: 'resolve-resume-project', projectKey: duplicate.key, decision: 'link', target: 'missing' })).status, 409);
synced = await legacyForm({ action: 'resolve-resume-project', projectKey: duplicate.key, decision: 'link', target: backupProject });
assert.equal(synced.resumeSync.pending.length, 0);
const recheck = await legacyForm({ ...snapshotFields, force: 'true' });
assert.equal(recheck.resumeSync.created, 0);
assert.equal(recheck.resumeSync.pending.length, 0);
assert.deepEqual(recheck.basics, synced.basics);
assert.equal((await result(await profile())).profile.experiences.find(item => item.id === backupProject).brief.overview, '用户亲自补充的背景。');
assert.ok(!(await result(await send('/api/resume', null, second))).basics.name);
assert.equal(await (await send('/api/resume/file')).text(), '%PDF-1.4\nsynthetic\n%%EOF');

globalThis.fetch = async (_endpoint, options) => {
  const data = JSON.parse(JSON.parse(options.body).messages[1].content);
  assert.ok(!JSON.stringify(data).includes('demo@example.invalid'));
  assert.ok(!JSON.stringify(data).includes('参与组织学生交流会。'));
  const message = data.jd ? { priorities: [] } : { items: data.facts.map(item => {
    const ref = item.projectReferences.find(ref => ref.text.includes('核对清单'));
    const scores = {
      [newProject.title]: { relevance: 2, evidence: 4 },
      [matchingProject.title]: { relevance: 4, evidence: 1 },
      [competition.title]: { relevance: 3, evidence: 1 },
      [evidenceCompetition.title]: { relevance: 3, evidence: 4 },
    };
    return { id: item.id, bullets: [{ keyword: '资料核对', text: ref.text.replace(/^•\s*/, ''), factIds: [ref.id] }],
      priority: { ...scores[item.title], jdIds: [data.job.jd[0].id], factIds: [ref.id] } };
  }) };
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(message) } }] });
};
try {
  const drafted = await result(await send('/api/resume-builder/draft', {
    job: job.id, template: 'standard', materials: [competition.id, newProject.id, evidenceCompetition.id, matchingProject.id], mode: 'deepseek',
  }));
  assert.equal(drafted.sections[0].title, '教育背景');
  assert.equal(drafted.sections[0].items[0].title, '示例大学');
  assert.deepEqual(drafted.sections.map(section => section.title), ['教育背景', '项目经历', '比赛经历', '校园经历', '技能与证书']);
  assert.deepEqual(drafted.sections[1].items.map(item => item.id), [matchingProject.id, newProject.id]);
  assert.deepEqual(drafted.sections[2].items.map(item => item.id), [evidenceCompetition.id, competition.id]);
  const output = await send('/api/resume-builder/export', { template: 'standard', name: synced.basics.name, contact: synced.basics.contact,
    target: '模拟职位', items: drafted.sections.flatMap(section => section.items), profileRevision: drafted.profileRevision,
    basicsRevision: drafted.basicsRevision, factReviewAccepted: true });
  assert.equal(output.status, 200, await output.clone().text());
  const document = strFromU8(unzipSync(new Uint8Array(await output.arrayBuffer()))['word/document.xml']);
  for (const value of ['示例大学', '项目经历', '比赛经历', '合成数据比赛', '参与组织学生交流会。', '示例资格证书。']) {
    assert.ok(document.includes(value), value);
  }
  const assertWordOrder = xml => {
    const labels = ['项目经历', matchingProject.title, newProject.title, '比赛经历', evidenceCompetition.title, competition.title];
    const positions = labels.map(label => xml.indexOf(label));
    assert.ok(positions.every((position, index) => position > (positions[index - 1] ?? -1)), 'Word kept the ranked section order');
  };
  assertWordOrder(document);

  const nativeFiles = unzipSync(standardWord());
  const nativeRow = text => '<w:p><w:r><w:t>' + text + '</w:t></w:r></w:p>';
  const nativeDocument = (projectSlot = true) => strToU8(
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    ['简历示例姓名', '竞赛经历', '原竞赛资料', ...(projectSlot ? ['项目经历', '原项目资料'] : [])].map(nativeRow).join('') +
    '</w:body></w:document>'
  );
  for (const hasProjectSlot of [true, false]) {
    nativeFiles['word/document.xml'] = nativeDocument(hasProjectSlot);
    const filled = fillNativeResume(zipSync(nativeFiles), drafted.sections.slice(1, 3), { name: '演示用户', contact: '', target: '' });
    assertWordOrder(strFromU8(unzipSync(filled)['word/document.xml']));
  }
} finally { globalThis.fetch = original; }
console.log('PASS resume sync, saved basics, education and Word, duplicate review, legacy compatibility, isolation, reset/restore and MCP.');
