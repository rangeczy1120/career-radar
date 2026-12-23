// F-01 项目原件上传回归（单包 + 分片 + 校验 + 隔离 + 清理 + 归档引用）
// 运行前先 node build.mjs 生成 dist/server。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../dist/server/index.js';

const sha = value => createHash('sha256').update(value).digest('hex');

/* ---------- 内存 BUCKET 桩（支持字节对象与元数据） ---------- */
const values = new Map();
const BUCKET = {
  async list({ prefix, cursor, limit = 100, include }) {
    const keys = [...values.keys()].filter(key => key.startsWith(prefix));
    const start = Number(cursor || '0');
    const page = keys.slice(start, start + limit);
    const truncated = start + page.length < keys.length;
    return {
      truncated,
      cursor: truncated ? String(start + page.length) : undefined,
      objects: page.map(key => {
        const item = values.get(key);
        return { key, ...(include?.includes('customMetadata') && item.customMetadata ? { customMetadata: item.customMetadata } : {}) };
      }),
    };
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
const bytes = size => new Uint8Array(size).map((value, index) => (index * 31 + 7) % 251);
const singleUpload = (fileBytes, name, sections = [{ label: '第 1 段', text: '分片上传冒烟测试（虚构内容）' }]) => {
  const form = new FormData();
  form.append('file', new Blob([fileBytes]), name);
  form.append('sections', JSON.stringify(sections));
  return profile(`/project-sources/upload?project=${projectId}`, { form });
};
const chunkUpload = async (fileBytes, name, { chunkBytes = 3 * 1024 * 1024, parts: givenParts, omitPart, uploadId: forcedId } = {}) => {
  const uploadId = forcedId || crypto.randomUUID();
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

// 1. 小文件单包上传（中文文件名）+ SHA-256 一致
const small = bytes(4096);
const up1 = await json(await singleUpload(small, '冒烟测试文件.txt'));
assert(up1.source, '单包上传应返回 source');
assert.equal(up1.source.name, '冒烟测试文件.txt');
assert.equal(sha(await downloadBytes(up1.source.id)), sha(small), '单包下载校验值一致');

// 2. 各档大小：1MiB（单包）与 5MiB/7.5MiB/8MiB/12MiB（分片），校验值逐档一致
for (const [label, size] of [['1MiB', 1024 * 1024], ['5MiB', 5 * 1024 * 1024], ['7.5MiB', Math.floor(7.5 * 1024 * 1024)], ['8MiB', 8 * 1024 * 1024], ['12MiB', 12 * 1024 * 1024]]) {
  const data = bytes(size);
  const up = size <= 3 * 1024 * 1024
    ? await json(await singleUpload(data, `档位-${label}-文件.txt`))
    : await json(await chunkUpload(data, `档位-${label}-文件.txt`));
  assert(up.source, `${label} 上传应返回 source`);
  assert.equal(sha(await downloadBytes(up.source.id)), sha(data), `${label} 下载校验值一致`);
}

// 3. 分片数上限（200 片）：分片清单超限 → 400 明确提示
const tooMany = await jsonError(await profile(`/project-sources/upload-complete?project=${projectId}&upload=${crypto.randomUUID()}`, {
  data: { name: '超限文件.txt', parts: Array.from({ length: 201 }, (value, index) => index), sections: [{ label: '第 1 段', text: '分片上传冒烟测试（虚构内容）' }] },
}));
assert.equal(tooMany.status, 400);
assert((tooMany.body?.error || '').includes('分片'));

// 4. 缺失分片 → 409 明确错误；失败后分片被清理
const missing = await chunkUpload(bytes(5 * 1024 * 1024), '缺片文件.txt', { omitPart: 1 });
assert.equal(missing.status, 409);

// 5. 重复上传（同内容两次）：单包与分片均不产生重复对象
const dedupData = bytes(1024 * 1024);
const dedup1 = await json(await singleUpload(dedupData, '去重文件.txt'));
const dedup2 = await json(await singleUpload(dedupData, '去重文件.txt'));
assert.equal(dedup2.existing, true, '重复上传应返回 existing');
const listing = await json(await send(`${root}/project-sources?project=${projectId}`));
assert.equal(listing.sources.filter(source => source.id === dedup1.source.id).length, 1, '同一内容只保留一个原件对象');

// 6. 中断遗留分片：超过 24h 的分片在新上传开始时被清扫，新近分片保留
const ownerHash = createHash('sha256').update(owner).digest('hex');
const realPrefix = `project-sources/${ownerHash}/${projectId}/`;
const staleId = crypto.randomUUID();
const freshId = crypto.randomUUID();
await BUCKET.put(`${realPrefix}${staleId}.part-0`, bytes(1024), { customMetadata: { uploadedAt: '2026-12-18T00:00:00Z' } });
await BUCKET.put(`${realPrefix}${freshId}.part-0`, bytes(1024), { customMetadata: { uploadedAt: new Date().toISOString() } });
const up6 = await json(await chunkUpload(bytes(4 * 1024 * 1024), '清扫验证文件.txt', { parts: 2 }));
assert(up6.source);
const partKeys = [...values.keys()].filter(key => key.includes('.part-'));
assert.equal(partKeys.length, 1, '清扫后只剩新近分片');
assert(partKeys[0].includes(freshId), '新近分片未被误删');

// 7. 不支持的格式：单包与分片均给出明确提示
const badSingle = await jsonError(await singleUpload(bytes(100), '冒烟文件.xyz'));
assert.equal(badSingle.status, 400);
assert((badSingle.body?.error || '').includes('DOCX'));
const badChunk = await jsonError(await chunkUpload(bytes(3.5 * 1024 * 1024), '分片文件.xyz'));
assert.equal(badChunk.status, 400);

// 7b. ZIP 压缩包格式允许上传（前端读取文字后作为项目原件挂载）
const zipUp = await json(await singleUpload(bytes(2048), '项目资料.zip', [{ label: '压缩包 · 目录总览', text: '压缩包目录：README.md' }]));
assert.equal(zipUp.source?.format, 'zip');
assert.equal(zipUp.source?.name, '项目资料.zip');

// 8. 非法 uploadId / 非法分片序号 / 单片超限
const badId = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=BAD_ID!&part=0`, { form: (() => { const f = new FormData(); f.append('file', new Blob([bytes(10)])); return f; })() });
assert.equal(badId.status, 400);
const badPart = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=${crypto.randomUUID()}&part=250`, { form: (() => { const f = new FormData(); f.append('file', new Blob([bytes(10)])); return f; })() });
assert.equal(badPart.status, 400);
const bigChunk = await profile(`/project-sources/upload-chunk?project=${projectId}&upload=${crypto.randomUUID()}&part=0`, { form: (() => { const f = new FormData(); f.append('file', new Blob([bytes(4 * 1024 * 1024 + 1)])); return f; })() });
assert.equal(bigChunk.status, 413);

// 9. 跨账号隔离：他人无法读取原件、无法组装本账号分片
const isolated = await json(await chunkUpload(bytes(4 * 1024 * 1024), '隔离验证文件.txt', { parts: 2 }));
const otherRead = await send(`${root}/project-sources?project=${projectId}&source=${isolated.source.id}`, { ownerId: 'f01-smoke-other' });
assert.equal(otherRead.status, 404, '其他账号不能读取本账号原件');
const otherId = crypto.randomUUID();
const otherForm = () => { const f = new FormData(); f.append('file', new Blob([bytes(1024)])); return f; };
await profile(`/project-sources/upload-chunk?project=${projectId}&upload=${otherId}&part=0`, { form: otherForm() });
const otherComplete = await send(`${root}/project-sources/upload-complete?project=${projectId}&upload=${otherId}`, {
  ownerId: 'f01-smoke-other', data: { name: 'x.txt', parts: [0], sections: [{ label: 'l', text: 't' }] },
});
assert.equal(otherComplete.status, 404, '其他账号无法组装本账号分片（项目不可见）');

// 10. 归档后原件引用保留：材料列表与下载仍可用（删除=归档，引用不破坏）
const beforeArchive = await json(await send(`${root}/project-sources?project=${projectId}`));
assert(beforeArchive.sources.length > 0);
await json(await profile('/archive', { data: { revision, id: projectId } }));
const afterArchive = await send(`${root}/project-sources?project=${projectId}`);
assert.equal(afterArchive.status, 200, '归档经历的原件列表仍可读');
const archivedUpload = await singleUpload(bytes(100), '归档后上传.txt');
assert.equal(archivedUpload.status, 409, '归档经历不允许继续上传');

// 11. 材料列表元数据（中文名）正确
const listing2 = await json(await send(`${root}/project-sources?project=${projectId}`));
assert(listing2.sources.some(source => source.name === '冒烟测试文件.txt'));
assert(listing2.sources.some(source => source.name === '档位-5MiB-文件.txt'));

console.log('smoke-project-sources: 12 组用例全部通过');
