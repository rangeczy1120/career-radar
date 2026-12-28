// 简历版本管理：不可变快照。保存时服务端校验事实引用、渲染并冻结 DOCX（含 SHA-256 校验值）；
// 历史版本不随经历库、模板或最新简历变化；导出永远返回冻结字节。
import { readResume, resumeHeaders, resumeKey } from './resume.mjs';
import { profileForRecord } from '../profile/career-profile-core.mjs';
import { resumeBasics } from './resume-sync.mjs';
import { checkExportFacts, composeParagraphs, editedSections, readTemplates, templateSource } from './resume-builder.mjs';
import { builtinTemplates, fillTemplate, wordType } from './word-template.mjs';
import { fillNativeResume } from './native-word.mjs';

const maxVersions = 50;
const requestLimit = 256 * 1024;
const json = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { ...resumeHeaders, ...extra } });

export class VersionsError extends Error {
  constructor(message, status = 400, code = 'VALIDATION') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const validText = (value, limit) => typeof value === 'string' && value.length <= limit;
const looksPlaceholder = value => /点击填写|待填写|请填写/.test(value);

const hashPart = resumePath => resumePath.split('/').at(-1).replace(/\.json$/, '');
const indexKey = hash => `resume-versions/${hash}.json`;
const versionKey = (hash, versionId) => `resume-versions/${hash}/${versionId}.json`;

async function readIndex(bucket, key) {
  const object = await bucket.get(key);
  if (!object) return { versions: [], recentRequestIds: [], etag: null };
  try {
    const data = await object.json();
    return {
      versions: Array.isArray(data.versions) ? data.versions : [],
      recentRequestIds: Array.isArray(data.recentRequestIds) ? data.recentRequestIds : [],
      etag: object.etag,
    };
  } catch { return { versions: [], recentRequestIds: [], etag: null }; }
}

async function writeIndex(bucket, key, versions, recentRequestIds, etag) {
  return bucket.put(key, JSON.stringify({ versions, recentRequestIds }), {
    onlyIf: etag ? { etagMatches: etag } : { etagDoesNotMatch: '*' },
    httpMetadata: { contentType: 'application/json' },
  });
}

async function sha256Hex(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

const binaryText = bytes => {
  const chunks = [];
  for (let offset = 0; offset < bytes.length; offset += 0x4000) {
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x4000)));
  }
  return btoa(chunks.join(''));
};

async function readJsonBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new VersionsError('请求须为 JSON。', 415);
  if (!request.body || Number(request.headers.get('content-length')) > requestLimit) throw new VersionsError('请求内容超过限制。', 413);
  const text = await request.text();
  if (!text.trim()) throw new VersionsError('请求内容为空。', 400);
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch { throw new VersionsError('请求 JSON 格式无效。', 400); }
}

// 提取保存时正文引用的全部事实快照（去重，上限 200 条）
function collectFactSnapshot(items) {
  const facts = new Map();
  for (const item of items) {
    for (const group of (item.citations || [])) {
      if (!Array.isArray(group)) continue;
      for (const ref of group) {
        if (!ref || typeof ref.id !== 'string' || typeof ref.text !== 'string') continue;
        const key = ref.id + '@' + (ref.revision || '');
        if (!facts.has(key)) {
          facts.set(key, { id: ref.id, revision: ref.revision, text: ref.text, ...(ref.label && { label: ref.label }) });
        }
      }
    }
  }
  return [...facts.values()].slice(0, 200);
}

// 对照当前经历库计算每条快照事实的状态：valid（仍一致）/ changed（已修订）/ missing（已删除或失效）
function factStatusFor(record, snapshot) {
  const current = new Map();
  for (const experience of profileForRecord(record).experiences) {
    for (const fact of experience.facts) {
      current.set(fact.id, { revision: fact.revision, text: fact.text });
    }
  }
  const briefSources = new Set(profileForRecord(record).experiences
    .filter(item => item.brief?.sourceIds).flatMap(item => item.brief.sourceIds));
  return snapshot.map(fact => {
    const sourceRef = fact.id.match(/^source-([a-f0-9]{64})-\d+-\d+$/);
    if (sourceRef) return { ...fact, status: briefSources.has(sourceRef[1]) ? 'valid' : 'missing' };
    const latest = current.get(fact.id);
    if (!latest) return { ...fact, status: 'missing' };
    if (latest.revision !== fact.revision || latest.text !== fact.text) return { ...fact, status: 'changed' };
    return { ...fact, status: 'valid' };
  });
}

// 版本陈列卡片的缩略预览：用真实简历内容渲染缩略图（章节 → 条目：标题/角色/时间/要点片段）
function previewOf(version) {
  const sections = Array.isArray(version.sections) ? version.sections : [];
  const clip = (value, limit) => String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit);
  return sections.slice(0, 5).map(section => ({
    title: clip(section.title, 30),
    items: (Array.isArray(section.items) ? section.items : []).slice(0, 6).map(item => ({
      title: clip(item?.title, 70),
      role: clip(item?.role, 24),
      period: clip(item?.period, 24),
      bullets: (Array.isArray(item?.bullets) ? item.bullets : []).slice(0, 3).map(text => clip(text, 76)).filter(Boolean),
    })).filter(item => item.title),
  })).filter(section => section.items.length);
}
// 旧索引里的 preview 只有标题字符串：判断是否需要按新结构回填
function previewIsCurrent(entry) {
  if (typeof entry?.contact !== 'string' || !Array.isArray(entry?.preview) || !entry.preview.length) return false;
  return entry.preview.every(section => Array.isArray(section?.items) &&
    section.items.every(item => item && typeof item === 'object' && Array.isArray(item.bullets)));
}

function summaryOf(version) {
  return {
    versionId: version.versionId, createdAt: version.createdAt, name: version.name,
    contact: version.contact || '',
    target: version.target, jobId: version.jobId, jobCompany: version.jobCompany, jobTitle: version.jobTitle,
    templateId: version.templateId, templateName: version.templateName,
    profileRevision: version.profileRevision, derivedFrom: version.derivedFrom,
    docxChecksum: version.docxChecksum,
    preview: previewOf(version),
  };
}

async function saveVersion(env, resumePath, request, data, findJob) {
  const bucket = env.BUCKET;
  const hash = hashPart(resumePath);
  if (!validText(data.name, 100) || !data.name.trim() || looksPlaceholder(data.name)) {
    throw new VersionsError('请先在简历中填写姓名，再保存版本。');
  }
  if (!validText(data.contact, 300) || looksPlaceholder(data.contact)) {
    throw new VersionsError('请填写联系方式（电话或邮箱），再保存版本。');
  }
  if (!validText(data.target, 220) || !data.target.trim()) {
    throw new VersionsError('请填写目标岗位。');
  }
  if (typeof data.template !== 'string' || !/^[a-z0-9-]{1,80}$/.test(data.template)) {
    throw new VersionsError('请选择一个 Word 模板。');
  }
  if (data.jobId != null && !validText(data.jobId, 80)) throw new VersionsError('岗位信息无效。');
  if (data.derivedFrom != null && !validText(data.derivedFrom, 80)) throw new VersionsError('来源版本无效。');
  const requestId = typeof data.requestId === 'string' && data.requestId.length <= 80 ? data.requestId : null;

  const index = await readIndex(bucket, indexKey(hash));
  if (requestId) {
    const existing = index.recentRequestIds.find(entry => entry.requestId === requestId);
    if (existing) {
      const object = await bucket.get(versionKey(hash, existing.versionId));
      if (object) {
        try { return json({ version: summaryOf(await object.json()), duplicated: true }, 200); } catch {}
      }
    }
  }
  if (index.versions.length >= maxVersions) {
    throw new VersionsError(`最多保存 ${maxVersions} 个简历版本，请先清理不需要的版本。`, 409);
  }
  if (data.derivedFrom) {
    const base = await bucket.get(versionKey(hash, data.derivedFrom));
    if (!base) throw new VersionsError('来源版本不存在或不属于当前账号。', 404, 'NOT_FOUND');
  }

  const { record } = await readResume(bucket, resumePath);
  // 事实引用与修订一致性：服务端取真实 profileRevision / basicsRevision，不信任客户端
  const profileRevision = record.profileRevision ?? 0;
  const basicsRevision = resumeBasics(record).revision;
  const items = editedSections(data.items);
  await checkExportFacts(bucket, resumePath, {
    items: data.items, profileRevision, basicsRevision, factReviewAccepted: true,
  });

  const storageKey = 'resume-templates/' + resumePath.split('/').at(-1);
  const { source, fields } = await templateSource(bucket, storageKey, data.template);
  const templateName = builtinTemplates.find(t => t.id === data.template)?.name ||
    (await readTemplates(bucket, storageKey)).items.find(t => t.id === data.template)?.name || data.template;

  let jobCompany = '';
  let jobTitle = '';
  if (data.jobId) {
    const job = await findJob(data.jobId);
    if (!job) throw new VersionsError('找不到所选岗位，请刷新目录。', 404);
    jobCompany = job.company;
    jobTitle = job.title;
  }

  const identity = { name: data.name.trim(), contact: data.contact.trim(), target: data.target.trim() };
  const sections = items;
  const body = fields.includes('简历内容')
    ? fillTemplate(source, { 姓名: identity.name, 联系方式: identity.contact, 目标岗位: identity.target, 简历内容: composeParagraphs(sections) })
    : fillNativeResume(source, sections, identity);
  const checksum = await sha256Hex(body);
  const factsSnapshot = collectFactSnapshot(data.items);

  const version = {
    versionId: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    name: identity.name, contact: identity.contact, target: identity.target,
    jobId: data.jobId || '', jobCompany, jobTitle,
    templateId: data.template, templateName,
    profileRevision, basicsRevision,
    sections,
    factsSnapshot,
    docxBase64: binaryText(body),
    docxChecksum: checksum,
    derivedFrom: data.derivedFrom || null,
  };
  const saved = await bucket.put(versionKey(hash, version.versionId), JSON.stringify(version), {
    onlyIf: { etagDoesNotMatch: '*' }, httpMetadata: { contentType: 'application/json' },
  });
  if (!saved) throw new VersionsError('版本保存暂时失败，请重试。', 503);

  // 更新索引（条件写）；失败则回滚刚写入的版本对象
  const latest = await readIndex(bucket, indexKey(hash));
  if (latest.versions.length >= maxVersions) {
    await bucket.delete(versionKey(hash, version.versionId));
    throw new VersionsError(`最多保存 ${maxVersions} 个简历版本，请先清理不需要的版本。`, 409);
  }
  const nextVersions = [summaryOf(version), ...latest.versions].slice(0, maxVersions);
  const nextRequests = requestId
    ? [{ requestId, versionId: version.versionId }, ...latest.recentRequestIds].slice(0, 50)
    : latest.recentRequestIds;
  const updated = await writeIndex(bucket, indexKey(hash), nextVersions, nextRequests, latest.etag);
  if (!updated) {
    await bucket.delete(versionKey(hash, version.versionId));
    throw new VersionsError('检测到并发保存，请重试。', 409);
  }
  return json({ version: summaryOf(version) }, 201);
}

async function listVersions(bucket, resumePath) {
  const hash = hashPart(resumePath);
  const index = await readIndex(bucket, indexKey(hash));
  let changed = false;
  const versions = [];
  for (const entry of index.versions) {
    if (previewIsCurrent(entry)) { versions.push(entry); continue; }
    try {
      const object = await bucket.get(versionKey(hash, entry.versionId));
      if (!object) { versions.push(entry); continue; }
      const version = await object.json();
      versions.push({ ...entry, contact: version.contact || '', preview: previewOf(version) });
      changed = true;
    } catch { versions.push(entry); }
  }
  // 旧索引条目缺预览：顺手回填，下次列表直接可用（失败不影响读取）
  if (changed) {
    try { await writeIndex(bucket, indexKey(hash), versions, index.recentRequestIds, index.etag); } catch {}
  }
  return json({ versions, count: versions.length });
}

async function versionDetail(bucket, resumePath, versionId) {
  const object = await bucket.get(versionKey(hashPart(resumePath), versionId));
  if (!object) throw new VersionsError('找不到该简历版本。', 404);
  const version = await object.json();
  const { record } = await readResume(bucket, resumePath);
  const factStatus = factStatusFor(record, version.factsSnapshot || []);
  const { docxBase64, ...detail } = version;
  return json({
    version: detail,
    factStatus,
    factsMissing: factStatus.filter(f => f.status === 'missing').length,
    factsChanged: factStatus.filter(f => f.status === 'changed').length,
    checksum: version.docxChecksum,
  });
}

async function deleteVersion(bucket, resumePath, versionId) {
  const hash = hashPart(resumePath);
  const index = await readIndex(bucket, indexKey(hash));
  if (!index.versions.some(entry => entry.versionId === versionId)) throw new VersionsError('找不到该简历版本。', 404);
  await bucket.delete(versionKey(hash, versionId));
  const nextVersions = index.versions.filter(entry => entry.versionId !== versionId);
  const nextRequests = index.recentRequestIds.filter(entry => entry.versionId !== versionId);
  const updated = await writeIndex(bucket, indexKey(hash), nextVersions, nextRequests, index.etag);
  if (!updated) throw new VersionsError('检测到并发操作，请重试。', 409);
  return json({ versions: nextVersions, count: nextVersions.length, deleted: versionId });
}

async function exportVersion(bucket, resumePath, versionId) {
  const object = await bucket.get(versionKey(hashPart(resumePath), versionId));
  if (!object) throw new VersionsError('找不到该简历版本。', 404);
  const version = await object.json();
  const bytes = Uint8Array.from(atob(version.docxBase64), char => char.charCodeAt(0));
  const cleanPart = value => String(value || '').replace(/[/\\|｜]+/g, ' ').replace(/\s+/g, ' ').trim();
  const fileName = encodeURIComponent([cleanPart(version.name), cleanPart(version.target), '投递简历'].filter(Boolean).join(' - '))
    .replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16));
  return new Response(bytes, {
    headers: {
      ...resumeHeaders, 'content-type': wordType,
      'content-disposition': `attachment; filename="resume.docx"; filename*=UTF-8''${fileName}.docx`,
      'x-checksum-sha256': version.docxChecksum,
      'content-length': String(bytes.length),
    },
  });
}

export async function resumeVersionsEndpoint(env, request, url, findJob) {
  const resumePath = await resumeKey(request);
  if (!resumePath) return json({ error: '请先登录个人网站。' }, 401);
  const path = url.pathname.slice('/api/resume-versions'.length);
  try {
    if (path === '' || path === '/') {
      if (request.method === 'GET') return await listVersions(env.BUCKET, resumePath);
      if (request.method === 'POST') {
        if (request.headers.get('origin') !== url.origin) throw new VersionsError('请求必须来自本站。', 403);
        return await saveVersion(env, resumePath, request, await readJsonBody(request), findJob);
      }
      return json({ error: '操作不支持。' }, 405);
    }
    const match = path.match(/^\/([a-f0-9-]{1,80})(?:\/export)?$/);
    if (!match) return json({ error: '找不到该操作。' }, 404);
    const versionId = match[1];
    if (request.method === 'DELETE' && !path.endsWith('/export')) {
      if (request.headers.get('origin') !== url.origin) throw new VersionsError('请求必须来自本站。', 403);
      return await deleteVersion(env.BUCKET, resumePath, versionId);
    }
    if (request.method !== 'GET') return json({ error: '操作不支持。' }, 405);
    if (path.endsWith('/export')) return await exportVersion(env.BUCKET, resumePath, versionId);
    return await versionDetail(env.BUCKET, resumePath, versionId);
  } catch (error) {
    if (error instanceof VersionsError) return json({ error: error.message, code: error.code }, error.status);
    if (Number.isInteger(error.status)) return json({ error: error.message, code: 'VALIDATION' }, error.status);
    return json({ error: '简历版本服务暂不可用，请稍后重试。' }, 503);
  }
}
