// F-01 项目原件上传回归（单包 + 分片 + 校验 + 隔离 + 清理）
// 运行前先 node build.mjs 生成 dist/server。
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

/* ---------- 内存 BUCKET 桩（支持字节对象） ---------- */
const values = new Map();
const BUCKET = {
  async list({ prefix }) {
    return { truncated: false, objects: [...values.keys()].filter(key => key.startsWith(prefix)).map(key => ({ key, customMetadata: values.get(key).customMetadata })) };
  },
  async get(key) {
    const value = values.get(key);
    if (!value) return null;
    return {
      etag: value.etag,
      body: value.body,
      json: async () => JSON.parse(new TextDecoder().decode(value.body)),
      arrayBuffer: async () => value.body.slice().buffer,
    };
  },
  async put(key, body, { onlyIf, customMetadata } = {}) {
    const previous = values.get(key);
    if ((onlyIf?.etagMatches && onlyIf.etagMatches !== previous?.etag) || (onlyIf?.etagDoesNotMatch && previous)) return null;
    const etag = crypto.randomUUID();
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body);
    values.set(key, { etag, body: bytes, customMetadata });
    return { etag };
  },
  async delete(key) { values.delete(key); },
};
const env = { BUCKET, DEEPSEEK_API_KEY: 'synthetic-preview-credential' };
const origin = 'https://profile.test.invalid';
const root = '/api/career-profile';
const owner = 'f01-smoke-owner';

const json = async response => {
  const text = await response.text();
  assert(response.ok, `${response.status}: ${text}`);
  return text ? JSON.parse(text) : null;
};
const jsonError = async response => ({ status: response.status, body: JSON.parse(await response.text()) });

function send(path, { ownerId = owner, data, form, method } = {}) {
  const headers = new Headers({ origin });
  if (ownerId) headers.set('oai-authenticated-user-id', ownerId);
  let body;
  if (form) { body = form; }
  else if (data) { headers.set('content-type', 'application/json'); body = JSON.stringify(data); }
  return worker.fetch(new Request(origin + path, { headers, method: method || (data || form ? 'POST' : 'GET'), body }), env);
}
const profile = (path, opts) => send(root + path, opts);

/* ---------- 建库与建项目（与前端同序列） ---------- */
const preview = await json(await profile('/migration/preview', { data: { includeDefaults: false } }));
const committed = await json(await profile('/migration/commit', { data: { revision: preview.revision, token: preview.token, includeDefaults: false } }));
let revision = committed.revision;
const projectId = 'smoke-upload-project';
const createProject = async () => {
  const res = await json(await profile('/edit', { data: { revision, experience: {
    id: projectId, type: 'project', title: '分片上传虚构项目', state: 'active',
    period: { start: { value: '2026-01', precision: 'month' }, end: { value: '2026-03', precision: 'month' }, status: 'ended' },
    facts: [], organization: 'Smoke 小组',
    brief: { overview: '', contribution: '', methods: '', outcomes: '', notes: '', sourceIds: [], manualFields: [], updatedAt: '2026-12-21T00:00:00Z' },
  }, evidence: [] } }));
  revision = res.revision;
};

/* ---------- 工具 ---------- */
const uploadUrl = (extra = '') => `${root}/project-sources/upload${extra}?project=${projectId}`;
const bytes = size => new Uint8Array(size).map((value, index) => (index * 31 + 7) % 251);
const singleUpload = (fileBytes, name, sections = [{ label: '第 1 段', text: '分片上传冒烟测试（虚构内容）' }]) => {
  const form = new FormData();
  form.append('file', new Blob([fileBytes]), name);
  form.append('sections', JSON.stringify(sections));
  return profile(`/project-sources/upload?project=${projectId}`, { form });
};
const chunkUpload = async (fileBytes, name, { chunkBytes = 3 * 1024 * 1024, parts: givenParts, omitPart } = {}) => {
  const uploadId = crypto.randomUUID();
  const partCount = givenParts || Math.ceil(fileBytes.byteLength / chunkBytes);
  for (let part = 0; part < partCount; part++) {
    if (omitPart === part) continue;
    const form = new FormData();
    form.append('file', new Blob([fileBytes.slice(part * chunkBytes, Math.min(fileBytes.byteLength, (part + 1) * chunkBytes))]));
    const res = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=${uploadId}&part=${part}`, { form });
    assert(res.ok, `chunk ${part}: ${res.status}`);
  }
  return profile(`/project-sources/upload-complete?project=${projectId}&upload=${uploadId}`, {
    data: { name, parts: Array.from({ length: partCount }, (value, index) => index), sections: [{ label: '第 1 段', text: '分片上传冒烟测试（虚构内容）' }] },
  });
};
const downloadBytes = async sourceId => {
  const res = await send(`${root}/project-sources?project=${projectId}&source=${sourceId}&download=1`);
  assert.equal(res.status, 200);
  return new Uint8Array(await res.arrayBuffer());
};

/* ---------- 用例 ---------- */
await createProject();

// 1. 小文件单包上传（中文文件名）
const small = bytes(4096);
const up1 = await json(await singleUpload(small, '冒烟测试文件.txt'));
assert(up1.source, '单包上传应返回 source');
assert.equal(up1.source.name, '冒烟测试文件.txt');
assert.deepEqual(await downloadBytes(up1.source.id), small, '下载内容应与上传一致');

// 2. 分片上传 5 MiB（2 片）
const mid = bytes(5 * 1024 * 1024);
const up2 = await json(await chunkUpload(mid, '五兆分片文件.txt'));
assert(up2.source, '分片上传应返回 source');
assert.deepEqual(await downloadBytes(up2.source.id), mid, '分片组装后内容一致');

// 3. 分片上传 7.9 MiB（3 片）
const nearMax = bytes(Math.floor(7.9 * 1024 * 1024));
const up3 = await json(await chunkUpload(nearMax, '接近八兆分片文件.txt'));
assert.deepEqual(await downloadBytes(up3.source.id), nearMax, '接近上限分片组装一致');

// 4. 缺失分片 → 409 明确错误
const missing = await chunkUpload(bytes(5 * 1024 * 1024), '缺片文件.txt', { omitPart: 1 });
assert.equal(missing.status, 409);

// 5. 总大小超过 8 MiB → 413 明确提示（3 片 × 3 MiB）
const tooBig = await jsonError(await chunkUpload(bytes(9 * 1024 * 1024), '超限文件.txt', { parts: 3 }));
assert.equal(tooBig.status, 413);
assert((tooBig.body?.error || '').includes('8 MiB'));

// 6. 不支持的格式：单包与分片均给出明确提示
const badSingle = await jsonError(await singleUpload(bytes(100), '冒烟文件.xyz'));
assert.equal(badSingle.status, 400);
assert((badSingle.body?.error || '').includes('DOCX'));
const badChunk = await jsonError(await chunkUpload(bytes(3.5 * 1024 * 1024), '分片文件.xyz'));
assert.equal(badChunk.status, 400);
assert((badChunk.body?.error || '').includes('DOCX'));

// 7. 非法 uploadId / 非法分片序号
const badId = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=BAD_ID!&part=0`, { form: (() => { const f = new FormData(); f.append('file', new Blob([bytes(10)])); return f; })() });
assert.equal(badId.status, 400);
const badPart = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=${crypto.randomUUID()}&part=99`, { form: (() => { const f = new FormData(); f.append('file', new Blob([bytes(10)])); return f; })() });
assert.equal(badPart.status, 400);

// 8. 单片超过 4 MiB → 413
const bigChunk = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=${crypto.randomUUID()}&part=0`, { form: (() => { const f = new FormData(); f.append('file', new Blob([bytes(4 * 1024 * 1024 + 1)])); return f; })() });
assert.equal(bigChunk.status, 413);

// 9. 组装完成后分片已清理
const clean = bytes(4 * 1024 * 1024);
const up4 = await json(await chunkUpload(clean, '清理验证文件.txt', { parts: 2 }));
assert(up4.source);
const partKeys = [...values.keys()].filter(key => key.includes('.part-'));
assert.equal(partKeys.length, 0, '组装完成后不应残留分片');

// 10. 跨账号隔离：他人无法完成/读取本账号分片
const up5 = await json(await chunkUpload(bytes(4 * 1024 * 1024), '隔离验证文件.txt', { parts: 2 }));
const otherOwner = await send(`${root}/project-sources?project=${projectId}&source=${up5.source.id}`, { ownerId: 'f01-smoke-other' });
assert.equal(otherOwner.status, 404, '其他账号不能读取本账号原件');

// 11. 材料列表包含新上传原件且中文名正确
const listing = await json(await send(`${root}/project-sources?project=${projectId}`));
assert(listing.sources.some(source => source.name === '冒烟测试文件.txt'));
assert(listing.sources.some(source => source.name === '五兆分片文件.txt'));

console.log('smoke-project-sources: 11 组用例全部通过');
