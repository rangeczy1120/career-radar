// 求职申请记录：事件驱动状态 + 独立归档 + 岗位/版本快照 + expectedRevision 乐观锁 + 内容绑定幂等。
// 状态：preparing（待投递，创建时未投递不生成虚假事件）/ applied / screening / written_test /
// interview / offer / rejected / withdrawn；archived 为独立的组织性归档标记，与求职状态并存。
import { resumeHeaders, resumeKey } from '../resume/resume.mjs';

const maxApplications = 200;
const maxEvents = 200;
const requestLimit = 64 * 1024;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const eventTypes = new Set([
  'submitted', 'screening_passed', 'written_test', 'interview', 'offer',
  'rejected', 'withdrawn', 'retract_event', 'version_bound',
]);
const statusByEvent = {
  submitted: 'applied', screening_passed: 'screening', written_test: 'written_test',
  interview: 'interview', offer: 'offer', rejected: 'rejected', withdrawn: 'withdrawn',
};
const json = (body, status = 200) => Response.json(body, { status, headers: resumeHeaders });
const encoder = new TextEncoder();

export class ApplicationsError extends Error {
  constructor(message, status = 400, code = 'VALIDATION') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const validText = (value, limit) => typeof value === 'string' && value.length <= limit;
const dateValid = value => typeof value === 'string' && datePattern.test(value)
  && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);

const hashPart = resumePath => resumePath.split('/').at(-1).replace(/\.json$/, '');
const appKey = hash => `applications/${hash}.json`;
const versionKey = (hash, versionId) => `resume-versions/${hash}/${versionId}.json`;

async function digestHex(value) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readStore(bucket, key) {
  const object = await bucket.get(key);
  if (!object) return { applications: [], recentRequestIds: [], revision: 0, etag: null };
  try {
    const data = await object.json();
    return {
      applications: Array.isArray(data.applications) ? data.applications : [],
      recentRequestIds: Array.isArray(data.recentRequestIds) ? data.recentRequestIds : [],
      revision: Number.isInteger(data.revision) ? data.revision : 0,
      etag: object.etag,
    };
  } catch { return { applications: [], recentRequestIds: [], revision: 0, etag: null }; }
}

async function writeStore(bucket, key, store, etag) {
  const saved = await bucket.put(key, JSON.stringify({
    applications: store.applications,
    recentRequestIds: store.recentRequestIds,
    revision: store.revision + 1,
  }), {
    onlyIf: etag ? { etagMatches: etag } : { etagDoesNotMatch: '*' },
    httpMetadata: { contentType: 'application/json' },
  });
  if (!saved) throw new ApplicationsError('记录刚被其他页面更新，请刷新后重试。', 409, 'REVISION_CONFLICT');
  return saved.etag;
}

async function readJsonBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new ApplicationsError('请求须为 JSON。', 415);
  if (!request.body || Number(request.headers.get('content-length')) > requestLimit) throw new ApplicationsError('请求内容超过限制。', 413);
  const text = await request.text();
  if (!text.trim()) throw new ApplicationsError('请求内容为空。', 400);
  try {
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch { throw new ApplicationsError('请求 JSON 格式无效。', 400); }
}

function checkRequestId(store, requestId, payloadHash) {
  const hit = store.recentRequestIds.find(entry => entry.requestId === requestId);
  if (!hit) return null;
  if (hit.payloadHash !== payloadHash) {
    throw new ApplicationsError('同一请求编号已用于不同内容，请刷新后重试。', 409, 'IDEMPOTENCY_CONFLICT');
  }
  return hit;
}

const jobSnapshotOf = (job, clientSnapshot) => {
  if (job) {
    return { company: job.company, title: job.title, cities: job.cities, url: job.url };
  }
  const s = clientSnapshot || {};
  if (!validText(s.company, 120) || !s.company?.trim() || !validText(s.title, 140) || !s.title?.trim()) {
    throw new ApplicationsError('请提供岗位名称与公司（或选择目录内岗位）。');
  }
  const cities = Array.isArray(s.cities) ? s.cities.filter(c => validText(c, 40)).slice(0, 5) : [];
  const url = validText(s.url, 2048) && /^https:\/\//.test(s.url) ? s.url : '';
  return { company: s.company.trim(), title: s.title.trim(), cities, url };
};

const versionSnapshotOf = async (bucket, hash, versionId) => {
  if (!versionId) return null;
  const object = await bucket.get(versionKey(hash, versionId));
  if (!object) throw new ApplicationsError('所选简历版本不存在或不属于当前账号。', 404, 'NOT_FOUND');
  const version = await object.json();
  return { versionId, name: version.name, target: version.target, createdAt: version.createdAt, docxChecksum: version.docxChecksum };
};

function deriveStatus(events) {
  const retracted = new Set(events.filter(e => e.type === 'retract_event' && e.retractsEventId).map(e => e.retractsEventId));
  const effective = events.filter(e => !retracted.has(e.eventId) && statusByEvent[e.type]);
  const status = effective.length ? statusByEvent[effective.at(-1).type] : 'preparing';
  const hasOffer = events.some(e => e.type === 'offer' && !retracted.has(e.eventId));
  return { status, hasOffer };
}

function summaryOf(app) {
  return {
    applicationId: app.applicationId, createdAt: app.createdAt, updatedAt: app.updatedAt,
    status: app.status, hasOffer: app.hasOffer, archived: app.archived,
    jobId: app.jobId, jobSnapshot: app.jobSnapshot,
    resumeVersionId: app.resumeVersionId, versionSnapshot: app.versionSnapshot,
    nextAction: app.nextAction, nextDate: app.nextDate,
    eventCount: app.events.length,
  };
}

async function createApplication(env, resumePath, request, data, findJob) {
  const bucket = env.BUCKET;
  const hash = hashPart(resumePath);
  if (!validText(data.note ?? '', 2000)) throw new ApplicationsError('备注最多 2000 字。');
  if (!validText(data.nextAction ?? '', 240)) throw new ApplicationsError('下一步待办最多 240 字。');
  if (data.nextDate !== null && data.nextDate !== undefined && !dateValid(data.nextDate)) {
    throw new ApplicationsError('待办日期格式应为 YYYY-MM-DD。');
  }
  const initialStatus = data.initialStatus === 'applied' ? 'applied' : 'preparing';
  const jobId = typeof data.jobId === 'string' && data.jobId.trim() ? data.jobId.trim() : '';
  const resumeVersionId = typeof data.resumeVersionId === 'string' && data.resumeVersionId.trim() ? data.resumeVersionId.trim() : '';
  const requestId = typeof data.requestId === 'string' && data.requestId.length <= 80 ? data.requestId : null;
  if (jobId && !validText(jobId, 80)) throw new ApplicationsError('岗位信息无效。');

  const store = await readStore(bucket, appKey(hash));
  if (store.applications.length >= maxApplications) {
    throw new ApplicationsError(`最多记录 ${maxApplications} 条申请。`, 409);
  }
  const payloadHash = requestId
    ? await digestHex(JSON.stringify({ jobId, resumeVersionId, initialStatus, note: data.note || '', nextAction: data.nextAction || '', nextDate: data.nextDate ?? null }))
    : null;
  if (requestId) {
    const hit = checkRequestId(store, requestId, payloadHash);
    if (hit?.applicationId) {
      const existing = store.applications.find(a => a.applicationId === hit.applicationId);
      if (existing) return json({ application: summaryOf(existing), duplicated: true }, 200);
    }
  }

  const job = jobId ? await findJob(jobId) : null;
  if (jobId && !job) throw new ApplicationsError('找不到所选岗位，请刷新目录。', 404);
  const jobSnapshot = jobSnapshotOf(job, data.jobSnapshot);
  const versionSnapshot = await versionSnapshotOf(bucket, hash, resumeVersionId);
  const now = new Date().toISOString();
  const events = initialStatus === 'applied' ? [{
    eventId: crypto.randomUUID(), type: 'submitted', occurredAt: now, recordedAt: now,
    retractsEventId: null, note: '',
  }] : [];
  const application = {
    applicationId: crypto.randomUUID(),
    createdAt: now, updatedAt: now,
    jobId, jobSnapshot,
    resumeVersionId: versionSnapshot ? resumeVersionId : '', versionSnapshot,
    status: initialStatus, hasOffer: false,
    archived: false,
    note: (data.note || '').trim(), nextAction: (data.nextAction || '').trim(), nextDate: data.nextDate ?? null,
    events,
  };
  const nextStore = {
    applications: [application, ...store.applications],
    recentRequestIds: requestId
      ? [{ requestId, payloadHash, applicationId: application.applicationId, eventId: null }, ...store.recentRequestIds].slice(0, 50)
      : store.recentRequestIds,
    revision: store.revision,
  };
  await writeStore(bucket, appKey(hash), nextStore, store.etag);
  return json({ application: summaryOf(application) }, 201);
}

function requireExpectedRevision(store, expectedRevision) {
  if (!Number.isInteger(expectedRevision) || expectedRevision !== store.revision) {
    throw new ApplicationsError('记录刚被其他页面更新，请刷新后重试。', 409, 'REVISION_CONFLICT');
  }
}

async function patchApplication(env, resumePath, request, data, findJob) {
  const bucket = env.BUCKET;
  const hash = hashPart(resumePath);
  const store = await readStore(bucket, appKey(hash));
  const index = store.applications.findIndex(a => a.applicationId === data.applicationId);
  if (index < 0) throw new ApplicationsError('找不到该申请记录。', 404);
  requireExpectedRevision(store, data.expectedRevision);
  if (data.note !== undefined && !validText(data.note, 2000)) throw new ApplicationsError('备注最多 2000 字。');
  if (data.nextAction !== undefined && !validText(data.nextAction, 240)) throw new ApplicationsError('下一步待办最多 240 字。');
  if (data.nextDate !== undefined && data.nextDate !== null && !dateValid(data.nextDate)) {
    throw new ApplicationsError('待办日期格式应为 YYYY-MM-DD。');
  }
  const requestId = typeof data.requestId === 'string' && data.requestId.length <= 80 ? data.requestId : null;
  const payloadHash = requestId
    ? await digestHex(JSON.stringify({ expectedRevision: store.revision, applicationId: data.applicationId, note: data.note, nextAction: data.nextAction, nextDate: data.nextDate, resumeVersionId: data.resumeVersionId, archived: data.archived }))
    : null;
  if (requestId) {
    const hit = checkRequestId(store, requestId, payloadHash);
    if (hit?.applicationId) {
      const existing = store.applications.find(a => a.applicationId === hit.applicationId);
      if (existing) return json({ application: summaryOf(existing), duplicated: true }, 200);
    }
  }

  const application = store.applications[index];
  const next = { ...application, updatedAt: new Date().toISOString() };
  if (data.note !== undefined) next.note = data.note.trim();
  if (data.nextAction !== undefined) next.nextAction = data.nextAction.trim();
  if (data.nextDate !== undefined) next.nextDate = data.nextDate;
  if (data.archived === true || data.archived === false) next.archived = data.archived;
  if (data.resumeVersionId !== undefined) {
    const versionId = typeof data.resumeVersionId === 'string' && data.resumeVersionId.trim() ? data.resumeVersionId.trim() : '';
    if (versionId !== application.resumeVersionId) {
      const versionSnapshot = await versionSnapshotOf(bucket, hash, versionId);
      const oldLabel = application.versionSnapshot ? application.versionSnapshot.target : '未绑定';
      const newLabel = versionSnapshot ? versionSnapshot.target : '取消绑定';
      next.resumeVersionId = versionSnapshot ? versionId : '';
      next.versionSnapshot = versionSnapshot;
      if (next.events.length >= maxEvents) throw new ApplicationsError('事件数量达到上限。', 409);
      next.events = [...application.events, {
        eventId: crypto.randomUUID(), type: 'version_bound',
        occurredAt: new Date().toISOString(), recordedAt: new Date().toISOString(),
        retractsEventId: null, note: `${oldLabel} → ${newLabel}`,
      }];
    }
  }
  const nextApplications = [...store.applications];
  nextApplications[index] = next;
  await writeStore(bucket, appKey(hash), {
    applications: nextApplications,
    recentRequestIds: requestId
      ? [{ requestId, payloadHash, applicationId: application.applicationId, eventId: null }, ...store.recentRequestIds].slice(0, 50)
      : store.recentRequestIds,
    revision: store.revision,
  }, store.etag);
  return json({ application: summaryOf(next) });
}

async function addEvent(env, resumePath, request, data) {
  const bucket = env.BUCKET;
  const hash = hashPart(resumePath);
  const store = await readStore(bucket, appKey(hash));
  const index = store.applications.findIndex(a => a.applicationId === data.applicationId);
  if (index < 0) throw new ApplicationsError('找不到该申请记录。', 404);
  requireExpectedRevision(store, data.expectedRevision);
  const type = data.type;
  if (!eventTypes.has(type)) throw new ApplicationsError('事件类型无效。');
  if (!validText(data.note ?? '', 500)) throw new ApplicationsError('事件备注最多 500 字。');
  const occurredAt = typeof data.occurredAt === 'string' && data.occurredAt.trim()
    ? data.occurredAt.trim() : new Date().toISOString();
  if (Number.isNaN(Date.parse(occurredAt))) throw new ApplicationsError('事件时间格式无效。');
  if (type === 'retract_event' && !validText(data.retractsEventId, 80)) {
    throw new ApplicationsError('撤回操作必须指定被撤回的事件。');
  }
  const requestId = typeof data.requestId === 'string' && data.requestId.length <= 80 ? data.requestId : null;
  const payloadHash = requestId
    ? await digestHex(JSON.stringify({ expectedRevision: store.revision, applicationId: data.applicationId, type, occurredAt, note: data.note || '', retractsEventId: data.retractsEventId || null }))
    : null;
  if (requestId) {
    const hit = checkRequestId(store, requestId, payloadHash);
    if (hit?.eventId) {
      const existing = store.applications.find(a => a.applicationId === hit.applicationId);
      if (existing) return json({ application: summaryOf(existing), duplicated: true }, 200);
    }
  }

  const application = store.applications[index];
  if (application.events.length >= maxEvents) throw new ApplicationsError('事件数量达到上限。', 409);
  if (type === 'retract_event') {
    const target = application.events.find(e => e.eventId === data.retractsEventId);
    if (!target) throw new ApplicationsError('找不到被撤回的事件。', 404);
    if (application.events.some(e => e.type === 'retract_event' && e.retractsEventId === data.retractsEventId)) {
      throw new ApplicationsError('该事件已被撤回。', 409);
    }
  }
  const event = {
    eventId: crypto.randomUUID(), type, occurredAt, recordedAt: new Date().toISOString(),
    retractsEventId: type === 'retract_event' ? data.retractsEventId : null,
    note: (data.note || '').trim(),
  };
  const next = { ...application, events: [...application.events, event], updatedAt: new Date().toISOString() };
  const derived = deriveStatus(next.events);
  next.status = derived.status;
  next.hasOffer = derived.hasOffer;
  const nextApplications = [...store.applications];
  nextApplications[index] = next;
  await writeStore(bucket, appKey(hash), {
    applications: nextApplications,
    recentRequestIds: requestId
      ? [{ requestId, payloadHash, applicationId: application.applicationId, eventId: event.eventId }, ...store.recentRequestIds].slice(0, 50)
      : store.recentRequestIds,
    revision: store.revision,
  }, store.etag);
  return json({ application: summaryOf(next), event });
}

export async function applicationsEndpoint(env, request, url, findJob) {
  const resumePath = await resumeKey(request);
  if (!resumePath) return json({ error: '请先登录个人网站。' }, 401);
  const bucket = env.BUCKET;
  const hash = hashPart(resumePath);
  const path = url.pathname.slice('/api/applications'.length);
  try {
    if (path === '' || path === '/') {
      if (request.method === 'GET') {
        const store = await readStore(bucket, appKey(hash));
        return json({
          applications: store.applications.map(summaryOf),
          count: store.applications.length,
          revision: store.revision,
        });
      }
      if (request.method === 'POST') {
        if (request.headers.get('origin') !== url.origin) throw new ApplicationsError('请求必须来自本站。', 403, 'FORBIDDEN');
        return await createApplication(env, resumePath, request, await readJsonBody(request), findJob);
      }
      return json({ error: '操作不支持。' }, 405);
    }
    const match = path.match(/^\/([a-f0-9-]{1,80})(\/events)?$/);
    if (!match) return json({ error: '找不到该操作。' }, 404);
    const applicationId = match[1];
    if (request.method === 'GET') {
      const store = await readStore(bucket, appKey(hash));
      const application = store.applications.find(a => a.applicationId === applicationId);
      if (!application) throw new ApplicationsError('找不到该申请记录。', 404);
      return json({ application, revision: store.revision });
    }
    if (request.method !== 'POST') return json({ error: '操作不支持。' }, 405);
    if (request.headers.get('origin') !== url.origin) throw new ApplicationsError('请求必须来自本站。', 403, 'FORBIDDEN');
    const data = await readJsonBody(request);
    data.applicationId = applicationId;
    if (match[2]) return await addEvent(env, resumePath, request, data);
    return await patchApplication(env, resumePath, request, data, findJob);
  } catch (error) {
    if (error instanceof ApplicationsError) return json({ error: error.message, code: error.code }, error.status);
    if (Number.isInteger(error.status)) return json({ error: error.message, code: 'VALIDATION' }, error.status);
    console.warn('applications endpoint unexpected error:', error?.message || error, error?.stack?.split('\n')[1] || '');
    return json({ error: '申请记录服务暂不可用，请稍后重试。' }, 503);
  }
}
