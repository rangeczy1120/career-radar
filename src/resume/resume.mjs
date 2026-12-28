import { CareerProfileError, approved, archiveExperience, hasProjectBrief, isProjectExperience, syncLegacyMaterial } from '../profile/career-profile-core.mjs';
import { editResumeBasics, needsResumeSync, resolveResumeProject, resolveResumeUnassigned, resumeBasics, syncUploadedResume } from './resume-sync.mjs';

const pdfLimit = 5 * 1024 * 1024;
const requestLimit = pdfLimit + 64 * 1024;
const categories = ['教育与课程', '实习与工作', '项目经历', '比赛经历', '科研与竞赛', '技能与证书', '校园与志愿', '其他'];
const starterMaterials = [
  {
    "id": "sample-project",
    "category": "项目经历",
    "title": "模拟报告核验项目",
    "tags": "AI Agent、质量验证",
    "text": "使用合成样本核对报告引用与字段，记录异常。",
    "result": "完成合成测试记录。"
  }
];

const projectDetails = {"sample-project":"使用合成文件检查报告证据追溯，记录演示异常并复核。"};

function enrichStarter(material) {
  const detail = projectDetails[material.id];
  if (!detail) return material;
  const original = starterMaterials.find(item => item.id === material.id);
  return ['title', 'text', 'result'].every(field => original[field] === material[field])
    ? { ...material, text: detail } : material;
}

export const resumeHeaders = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' };
const json = (value, status = 200) => Response.json(value, { headers: resumeHeaders, status });
// 新账号默认空白素材库，不预置示例素材；starterMaterials 仅用于兼容旧记录中的示例展示。
const blank = () => ({ summary: '', summaryUpdated: null, file: null, materials: [], selections: {} });
// 未编辑的示例素材：text 可能是原始文案，也可能是读取时 enrichStarter 替换后的演示详情。
export const isUneditedStarter = material => material?.id === 'sample-project' &&
  ['title', 'result'].every(field => starterMaterials[0][field] === material[field]) &&
  [starterMaterials[0].text, projectDetails['sample-project']].includes(material.text);
const bounded = (value, max) => typeof value === 'string' && value.length <= max;
const validId = value => bounded(value, 80) && /^[a-z0-9-]+$/.test(value);

export async function resumeKey(request) {
  // Sites supplies this identity after checking access, including on authenticated MCP requests.
  const userId = request.headers.get('oai-authenticated-user-id');
  if (!userId) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(userId));
  const id = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return 'private-resumes/' + id + '.json';
}

export async function readResume(bucket, key, { raw = false } = {}) {
  if (!bucket) throw new Error('简历存储未连接');
  const object = await bucket.get(key);
  if (!object) return { record: blank(), revision: null };
  const record = await object.json();
  if (!raw && !record.careerProfile) record.materials = record.materials.map(enrichStarter);
  return { record, revision: object.etag };
}

export function writeResume(bucket, key, record, revision) {
  return bucket.put(key, JSON.stringify(record), {
    onlyIf: revision ? { etagMatches: revision } : { etagDoesNotMatch: '*' },
    httpMetadata: { contentType: 'application/json' },
  });
}

export const legacyMaterialDisplay = enrichStarter;

function publicRecord(record, revision) {
  const basics = resumeBasics(record);
  const sync = record.resumeSync;
  return {
    revision: revision ?? 'new', summary: record.summary, summaryUpdated: record.summaryUpdated,
    file: record.file && { name: record.file.name, size: record.file.size, updated: record.file.updated },
    categories, materials: record.materials, selections: record.selections,
    basics: { name: basics.name, contact: basics.contact, education: basics.education, campus: basics.campus, skills: basics.skills },
    needsResumeSync: needsResumeSync(record),
    resumeSync: sync && { fileUpdated: sync.fileUpdated, created: sync.created, linked: sync.linked,
      detected: sync.detected, competitions: sync.competitions, pending: sync.pending },
    ...(record.careerProfile && { confirmedFactCounts: Object.fromEntries(record.careerProfile.experiences.map(item =>
      [item.id, item.facts.filter(approved).length])) }),
    ...(record.careerProfile && { projectBriefIds: record.careerProfile.experiences.filter(item =>
      item.state === 'active' && isProjectExperience(item) && hasProjectBrief(item.brief)).map(item => item.id) }),
  };
}

class ResumeError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

async function limitedForm(request) {
  const contentType = request.headers.get('content-type');
  if (!contentType?.startsWith('multipart/form-data;')) throw new ResumeError('需要表单数据', 415);
  if (!request.body || Number(request.headers.get('content-length')) > requestLimit) {
    throw new ResumeError('文件超过 5 MB', 413);
  }
  const reader = request.body.getReader();
  const parts = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > requestLimit) {
      await reader.cancel();
      throw new ResumeError('文件超过 5 MB', 413);
    }
    parts.push(value);
  }
  try {
    return await new Response(new Blob(parts), { headers: { 'content-type': contentType } }).formData();
  } catch {
    throw new ResumeError('无法读取上传的表单');
  }
}

const docxType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function resumeUploadFile(file, now) {
  if (!(file instanceof File) || !/\.(?:pdf|docx)$/i.test(file.name) || file.size < 12) {
    throw new ResumeError('请选择有效的 PDF 或 Word（.docx）简历文件');
  }
  if (file.size > pdfLimit) throw new ResumeError('简历文件超过 5 MB', 413);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isDocx = /\.docx$/i.test(file.name);
  if (isDocx) {
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
      throw new ResumeError('文件内容不是可识别的 Word（.docx）文件');
    }
  } else {
    if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-' ||
        !String.fromCharCode(...bytes.subarray(Math.max(0, bytes.length - 1024))).includes('%%EOF')) {
      throw new ResumeError('文件内容不是可识别的 PDF');
    }
  }
  const chunks = [];
  for (let start = 0; start < bytes.length; start += 0x8000) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + 0x8000)));
  }
  const safeName = file.name.replace(/[\x00-\x1f\x7f/\\]/g, '_');
  const ext = isDocx ? '.docx' : '.pdf';
  const name = [...safeName.slice(0, -ext.length)].slice(0, 110).join('') + ext;
  return { name, size: bytes.length, updated: now, contentType: isDocx ? docxType : 'application/pdf', data: btoa(chunks.join('')) };
}

function saveMaterial(record, form) {
  const id = form.get('id');
  const index = record.materials.findIndex(item => item.id === id);
  if (id && index < 0) throw new ResumeError('这条素材已经变更，请重新打开', 409);
  if (!id && record.materials.length >= 150) throw new ResumeError('素材库已达到 150 条');
  const fields = ['category', 'title', 'tags', 'text', 'result'];
  const limits = [30, 100, 150, 2000, 700];
  const values = fields.map((field, index) => {
    const value = form.get(field);
    if (!bounded(value, limits[index])) throw new ResumeError('素材内容超过长度限制');
    return value.trim();
  });
  if (!categories.includes(values[0]) || !values[1] || !values[3]) {
    throw new ResumeError('请填写分类、名称和经历描述');
  }
  const item = { id: id || crypto.randomUUID(), ...Object.fromEntries(fields.map((field, index) => [field, values[index]])) };
  record.materials = [...record.materials];
  if (index < 0) record.materials.unshift(item);
  else record.materials[index] = item;
  return item;
}

function removeMaterial(record, id) {
  if (!record.materials.some(item => item.id === id)) throw new ResumeError('这条素材已经删除', 409);
  record.materials = record.materials.filter(item => item.id !== id);
  for (const [job, ids] of Object.entries(record.selections)) {
    const next = ids.filter(value => value !== id);
    if (next.length) record.selections[job] = next;
    else delete record.selections[job];
  }
}

function saveSelection(record, form) {
  const job = form.get('job');
  const ids = [...new Set(form.getAll('material'))];
  if (!validId(job) || ids.length > 30 || ids.some(id => !record.materials.some(item => item.id === id))) {
    throw new ResumeError('请选择有效的岗位素材，每岗最多 30 条');
  }
  if (!ids.length) delete record.selections[job];
  else {
    if (!Object.hasOwn(record.selections, job) && Object.keys(record.selections).length >= 600) {
      throw new ResumeError('已达到岗位素材组合上限');
    }
    record.selections[job] = ids;
  }
}

async function updateResume(bucket, key, request) {
  const form = await limitedForm(request);
  const { record, revision } = await readResume(bucket, key);
  if (form.get('revision') !== (revision ?? 'new')) {
    throw new ResumeError('另一个页面更新了简历或素材，请重新打开后再保存', 409);
  }
  switch (form.get('action')) {
    case 'resume': {
      const summary = form.get('summary');
      if (!bounded(summary, 8000)) throw new ResumeError('匹配资料最多 8000 字符');
      const now = new Date().toISOString();
      const file = form.get('file');
      if (file !== null) record.file = await resumeUploadFile(file, now);
      if (record.summary !== summary.trim()) {
        record.summary = summary.trim();
        record.summaryUpdated = now;
      }
      editResumeBasics(record, form);
      break;
    }
    case 'delete-file': {
      record.file = null;
      record.resumeSync = null;
      if (form.get('clearSummary') === 'true') {
        record.summary = '';
        record.summaryUpdated = null;
        record.resumeBasics = null;
      }
      break;
    }
    case 'sync-resume': {
      const raw = form.get('snapshot');
      if (!bounded(raw, 250000)) throw new ResumeError('简历同步内容格式不正确。');
      let snapshot;
      try { snapshot = JSON.parse(raw); } catch { throw new ResumeError('简历同步内容无法读取。'); }
      if (!syncUploadedResume(record, snapshot, form.get('fileUpdated'), revision, form.get('force') === 'true')) {
        return publicRecord(record, revision);
      }
      break;
    }
    case 'resolve-resume-project':
      resolveResumeProject(record, form.get('projectKey'), form.get('decision'), form.get('target'));
      break;
    case 'resolve-resume-unassigned':
      resolveResumeUnassigned(record, form.get('index'), form.get('decision'));
      break;
    case 'material': {
      const item = saveMaterial(record, form);
      if (record.careerProfile) syncLegacyMaterial(record, item);
      break;
    }
    case 'remove-material':
      removeMaterial(record, form.get('id'));
      if (record.careerProfile) archiveExperience(record, form.get('id'));
      break;
    case 'selection':
      saveSelection(record, form);
      break;
    default:
      throw new ResumeError('未知的简历操作');
  }
  const updated = await writeResume(bucket, key, record, revision);
  if (!updated) throw new ResumeError('检测到同时更新，请重新打开后再保存', 409);
  return publicRecord(record, updated.etag);
}

export async function resumeEndpoint(bucket, request, url) {
  const key = await resumeKey(request);
  if (!key) return json({ error: '请用 ChatGPT 登录后打开个人网站' }, 401);
  try {
    if (url.pathname === '/api/resume' && request.method === 'PUT') {
      if (request.headers.get('origin') !== url.origin) return json({ error: '请求必须来自本站' }, 403);
      return json(await updateResume(bucket, key, request));
    }
    if (request.method !== 'GET') return json({ error: '操作不支持' }, 405);
    const { record, revision } = await readResume(bucket, key);
    if (url.pathname === '/api/resume') return json(publicRecord(record, revision));
    if (!record.file) return json({ error: '尚未上传简历文件' }, 404);
    const file = record.file;
    const isDocx = file.contentType === docxType || /\.docx$/i.test(file.name || '');
    return new Response(Uint8Array.from(atob(file.data), byte => byte.charCodeAt(0)), {
      headers: {
        ...resumeHeaders, 'content-type': isDocx ? docxType : 'application/pdf', 'content-length': String(file.size),
        'content-disposition': `attachment; filename="resume.${isDocx ? 'docx' : 'pdf'}"; filename*=UTF-8''` +
          encodeURIComponent(file.name).replace(/['()*]/g, char => '%' + char.charCodeAt(0).toString(16)),
      },
    });
  } catch (error) {
    if (error instanceof ResumeError || error instanceof CareerProfileError) return json({ error: error.message }, error.status);
    return json({ error: '简历存储暂不可用，请稍后重试' }, 503);
  }
}

export async function resumeForMatching(bucket, request) {
  const key = await resumeKey(request);
  if (!key) return null;
  const { record } = await readResume(bucket, key);
  if (!record.summary) return null;
  return { summary: record.summary, updated: record.summaryUpdated };
}
