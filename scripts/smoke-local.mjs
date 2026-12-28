import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const project = resolve(process.argv[2] || fileURLToPath(new URL('..', import.meta.url)));
const moduleUrl = name => pathToFileURL(resolve(project, 'dist/server', name));
const { default: worker, validateJob } = await import(moduleUrl('index.js'));
const { standardWord } = await import(moduleUrl('word-template.mjs'));
const { unzipSync, zipSync, strFromU8, strToU8 } = await import(moduleUrl('fflate.mjs'));

const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', dateStyle: 'short' }).format(new Date());
const row = {
  id: 'sample-audit-role', company: '虚构测试公司', title: '报告质检实习', cities: ['武汉'],
  tracks: ['AI Agent'], type: '测试岗位', source: '合成样例', url: 'https://example.invalid/post',
  apply: 'https://example.invalid/apply', deadline: null, eligibility: '待确认',
  requirement: '了解报告质量控制', evidence: '测试证据', scores: [22, 18, 12],
  jd: ['验证报告的引用及关键数字'], gaps: '无真实分析', resume: '展示测试记录',
  study: '核对合成输入', checked: today, status: 'listed',
};
assert(validateJob(row));

const objects = new Map();
function save(key, value) {
  const etag = crypto.randomUUID();
  objects.set(key, { etag, value });
  return { etag };
}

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
save('career-feed.json', JSON.stringify({ schema: 2, updated: today, note: '合成测试', jobs: [row] }));
const env = {
  BUCKET, RESUME_CREDENTIALS_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'),
};
const origin = 'https://local-audit.invalid';
function send(path, { method = 'GET', json, body, user = 'synthetic-owner' } = {}) {
  const headers = new Headers({ origin });
  if (user) headers.set('oai-authenticated-user-id', user);
  if (json) headers.set('content-type', 'application/json');
  return worker.fetch(new Request(origin + path, { method, headers, body: json ? JSON.stringify(json) : body }), env);
}
const post = (path, json) => send(path, { method: 'POST', json });
const mcp = async (method, params) => (await (await post('/mcp', { jsonrpc: '2.0', id: 1, method, params })).json()).result;
const call = (name, args = {}) => mcp('tools/call', { name, arguments: args });
assert.match(await (await send('/')).text(), /window\.OFFLINE=false/);
const feed = await (await send('/api/jobs')).json();
assert.equal(feed.jobs[0].id, row.id);
assert.equal((await send('/api/resume', { user: null })).status, 401);
assert.deepEqual((await mcp('server/discover')).supportedVersions, ['2026-07-28']);
assert.deepEqual((await mcp('tools/list')).tools.map(tool => tool.name), ['read_career_feed', 'update_career_feed']);
const read = JSON.parse((await call('read_career_feed')).content[0].text);
assert.equal(read.revision, feed.revision);
const payload = { revision: read.revision, date: today, note: '合成更新', upserts: [{ ...row, scores: [23, 18, 12] }] };
assert.equal((await call('update_career_feed', payload)).isError, false);
assert.equal((await call('update_career_feed', payload)).isError, true);
assert.equal((await (await send('/api/jobs')).json()).jobs[0].scores[0], 23);

const record = await (await send('/api/resume')).json();
const form = new FormData();
for (const [key, value] of Object.entries({
  revision: record.revision, action: 'material', category: '项目经历',
  title: '合成报告验证项目', tags: 'AI Agent', text: '校验合成报告引用与数字，记录问题。',
  result: '完成演示审核记录。',
})) form.set(key, value);
const updated = await send('/api/resume', { method: 'PUT', body: form });
assert.equal(updated.status, 200);
const material = (await updated.json()).materials.find(x => x.title === '合成报告验证项目');
assert(material?.id);
assert(!(await (await send('/api/resume', { user: 'another-synthetic-account' })).json()).materials.some(x => x.id === material.id));

const templateFiles = unzipSync(standardWord());
const documentName = 'word/document.xml';
const originalXml = strFromU8(templateFiles[documentName]);
templateFiles[documentName] = strToU8(originalXml
  .replace('{{姓名}}', '示例姓名')
  .replace('{{联系方式}}', '邮箱：sample@example.invalid')
  .replace('{{目标岗位}}', '项目经历')
  .replace('{{简历内容}}', '示例经历说明'));
const uploaded = await send('/api/resume-builder/upload?name=audit.docx', { method: 'POST', body: zipSync(templateFiles) });
assert.equal(uploaded.status, 201);
const template = (await uploaded.json()).selected;

const originalFetch = globalThis.fetch;
let providerCalls = 0;
const fakeKey = 'synthetic-audit-value';
globalThis.fetch = async (url, options) => {
  assert.equal(options.headers.authorization, 'Bearer ' + fakeKey);
  if (url === 'https://api.deepseek.com/user/balance') return Response.json({ is_available: true });
  assert.equal(url, 'https://api.deepseek.com/chat/completions');
  providerCalls++;
  const request = JSON.parse(JSON.parse(options.body).messages[1].content);
  const content = request.jd ? { priorities: [{ jdId: request.jd[0].id, keyword: '引用核验', task: '核对合成引用' }] }
    : { items: [{ id: request.facts[0].id, title: '合成报告验证项目', role: '', period: '',
      bullets: [{ keyword: '引用核验', text: '校验合成报告引用与数字，记录问题。' }] }] };
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] });
};
try {
  const settings = await post('/api/resume-builder/settings/deepseek', { key: fakeKey });
  assert.equal(settings.status, 200);
  assert(![...objects.values()].some(entry => entry.value.includes(fakeKey)));
  const draftResponse = await post('/api/resume-builder/draft', { mode: 'deepseek', template, job: row.id, materials: [material.id] });
  assert.equal(draftResponse.status, 200, await draftResponse.clone().text());
  const { sections, focus, missing } = await draftResponse.json();
  assert.equal(providerCalls, 2);
  assert.equal(focus[0].keyword, '引用核验');
  assert.deepEqual(missing, []);
  const exported = await post('/api/resume-builder/export', {
    template, name: '演示用户', contact: 'sample@example.invalid', target: '腾讯 / 产品运营实习生',
    items: sections.flatMap(section => section.items),
  });
  assert.equal(exported.status, 200, await exported.clone().text());
  {
    const match = (exported.headers.get('content-disposition') || '').match(/filename\*=UTF-8''([^;]+)/i);
    const fileName = match ? decodeURIComponent(match[1]) : '';
    assert.equal(fileName, '演示用户 - 腾讯 产品运营实习生 - 投递简历.docx', '导出文件名清理岗位名中的斜杠，按「姓名 - 岗位 - 投递简历」命名');
  }
  const xml = strFromU8(unzipSync(new Uint8Array(await exported.arrayBuffer()))[documentName]);
  assert.match(xml, /<w:t>引用核验：<\/w:t>/);
  assert.match(xml, /<w:b w:val="1"\/>/);
  const exportItems = () => sections.flatMap(section => section.items);
  const placeholderExport = await post('/api/resume-builder/export', {
    template, name: '点击填写姓名', contact: '电话：待填写 | 邮箱：待填写', target: '演示岗位',
    items: exportItems(),
  });
  assert.equal(placeholderExport.status, 400);
  assert.match((await placeholderExport.json()).error, /填写姓名/);
} finally {
  globalThis.fetch = originalFetch;
}

// Reset-device route: production parity (delegates cookie rotation to the preview server).
const resetBody = body => send('/api/reset-device', { method: 'POST', json: body });
assert.equal((await resetBody({ confirm: false })).status, 400);
assert.equal((await resetBody({})).status, 400);
const foreignOrigin = new Headers({ origin: 'https://evil.invalid', 'content-type': 'application/json' });
foreignOrigin.set('oai-authenticated-user-id', 'synthetic-owner');
assert.equal((await worker.fetch(new Request(origin + '/api/reset-device', {
  method: 'POST', headers: foreignOrigin, body: JSON.stringify({ confirm: true }),
}), env)).status, 403);
assert.equal((await send('/api/reset-device', { method: 'POST', json: { confirm: true }, user: null })).status, 401);
const reset = await resetBody({ confirm: true });
assert.equal(reset.status, 200);
assert.deepEqual(await reset.json(), { ok: true, reset: true });
assert(![...objects.keys()].some(key => key.startsWith('private-resumes/')), 'reset must clear private objects');
assert(objects.has('career-feed.json'), 'reset must not touch the shared public feed');
// reset 同时清理简历版本索引与版本对象（不遗留无法管理的私人文件）
const ownerHash = createHash('sha256').update('synthetic-owner').digest('hex');
save(`resume-versions/${ownerHash}.json`, JSON.stringify({ versions: [], recentRequestIds: [] }));
save(`resume-versions/${ownerHash}/v-check.json`, JSON.stringify({ versionId: 'v-check' }));
const reset2 = await resetBody({ confirm: true });
assert.equal(reset2.status, 200);
assert(![...objects.keys()].some(key => key.startsWith(`resume-versions/${ownerHash}`)), 'reset must clear resume versions');

// Starter material policy: fresh accounts start empty; unedited samples never feed AI.
const freshBlank = await (await send('/api/resume', { user: 'fresh-starter-account' })).json();
assert.equal(freshBlank.materials.length, 0, '新账号素材库应为空，不预置示例素材');
const { isUneditedStarter } = await import(moduleUrl('resume.mjs'));
const sampleStarter = {
  id: 'sample-project', category: '项目经历', title: '模拟报告核验项目',
  tags: 'AI Agent、质量验证', text: '使用合成样本核对报告引用与字段，记录异常。', result: '完成合成测试记录。',
};
assert.equal(isUneditedStarter(sampleStarter), true);
assert.equal(isUneditedStarter({ ...sampleStarter, text: '用户自己的经历内容' }), false, '编辑过的示例应视为普通素材');
const starterKey = 'private-resumes/' + createHash('sha256').update('synthetic-owner').digest('hex') + '.json';
save(starterKey, JSON.stringify({ summary: '', summaryUpdated: null, file: null, materials: [sampleStarter], selections: {} }));
const starterBlocked = await post('/api/resume-builder/draft', { mode: 'deepseek', template: 'standard', job: row.id, materials: ['sample-project'] });
const starterBlockedBody = await starterBlocked.json();
assert.equal(starterBlocked.status, 409, '仅选示例素材生成简历应被拒绝');
assert.match(starterBlockedBody.error, /示例素材/);

console.log('PASS Worker HTML, feed read/write and stale revision, user isolation, template, mocked DeepSeek, native DOCX, placeholder export guard, and reset-device route.');
