import validate from './career-profile-validator.mjs';

export class CareerProfileError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export const typeLabels = {
  education: '教育与课程', project: '项目经历', internship: '实习与工作', employment: '实习与工作',
  research: '科研与竞赛', competition: '比赛经历', organization: '校园与志愿', skill: '技能与证书', other: '其他',
};
const legacyTypes = {
  '教育与课程': 'education', '项目经历': 'project', '比赛经历': 'competition', '校园与志愿': 'organization', '技能与证书': 'skill',
};
export const isProjectExperience = item => item.type === 'project' || item.type === 'competition';
export const approved = fact => ['user_confirmed', 'evidence_checked'].includes(fact.verification.status);
export const projectBriefFields = { overview: '项目背景', contribution: '我的工作', methods: '技术与方法', outcomes: '成果与交付' };
export const hasProjectBrief = brief => Boolean(brief && [...Object.keys(projectBriefFields), 'notes'].some(key => brief[key]?.trim()));
export const emptyProfile = () => ({ schemaVersion: 1, experiences: [], evidence: [] });
const pending = () => ({ status: 'pending' });
const at = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const fingerprint = text => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
const same = (a, b) => {
  const sort = value => Array.isArray(value) ? value.map(sort) :
    value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sort(value[key])])) : value;
  return JSON.stringify(sort(a)) === JSON.stringify(sort(b));
};

export function portableProfile(profile, excerpts = false) {
  return {
    format: 'career-profile', schemaVersion: profile.schemaVersion,
    exportMode: excerpts ? 'with_excerpts' : 'metadata_only', exportedAt: at(),
    experiences: profile.experiences,
    evidence: excerpts ? profile.evidence : profile.evidence.map(({ excerpt, url, ...source }) => source),
  };
}

export function checkProfile(value) {
  if (!validate(value)) {
    const issues = (validate.errors || []).slice(0, 3).map(error =>
      (error.instancePath || '/') + (error.params.missingProperty ? ' 缺少 ' + error.params.missingProperty : ' ' + error.keyword));
    throw new CareerProfileError('资料格式不符合交换规范。' + issues.join('、'));
  }
  const experienceIds = new Set(value.experiences.map(item => item.id));
  const sources = new Map(value.evidence.map(source => [source.id, source]));
  const factIds = new Set();
  if (experienceIds.size !== value.experiences.length || sources.size !== value.evidence.length) {
    throw new CareerProfileError('经历或证据 ID 重复。');
  }
  for (const item of value.experiences) {
    if (!item.title.trim()) throw new CareerProfileError('经历标题不能为空。');
    const ownFacts = new Set(item.facts.map(fact => fact.id));
    for (const id of [...item.period?.factIds || [], ...item.organizationFactIds || []]) {
      if (!ownFacts.has(id)) throw new CareerProfileError('时间或单位引用了其他经历或缺失的事实。');
    }
    if (item.period?.start && item.period?.end) {
      const after = item.period.start.value.padEnd(10, '-01');
      const before = item.period.end.value + ({ year: '-12-31', month: '-31', day: '' }[item.period.end.precision]);
      if (after > before) throw new CareerProfileError('经历结束时间早于开始时间。');
    }
    if (item.relatedExperienceIds?.some(id => id === item.id || !experienceIds.has(id))) {
      throw new CareerProfileError('关联经历缺失或引用了自身。');
    }
    for (const fact of item.facts) {
      if (factIds.has(fact.id)) throw new CareerProfileError('事实 ID 重复。');
      factIds.add(fact.id);
      if (!fact.text.trim() || fact.evidenceIds.some(id => !sources.has(id)) ||
          fact.verification.evidenceIds?.some(id => !fact.evidenceIds.includes(id) || sources.get(id).missing)) {
        throw new CareerProfileError('事实或核验引用了缺失的证据。');
      }
    }
  }
  for (const source of value.evidence) {
    const { start, end } = source.location || {};
    if (start !== undefined && end !== undefined && end < start) throw new CareerProfileError('证据片段位置无效。');
  }
  return value;
}

export function profileForRecord(record) {
  if (record.recordSchemaVersion !== undefined && record.recordSchemaVersion !== 2) {
    throw new CareerProfileError('此账号的经历库版本需要新版客户端。', 409);
  }
  if (record.careerProfile && record.careerProfile.schemaVersion !== 1) {
    throw new CareerProfileError('此账号的经历库版本需要新版客户端。', 409);
  }
  return record.careerProfile || emptyProfile();
}

export function migrationPreview(record, stored, includeDefaults, display) {
  const materials = stored || includeDefaults ? record.materials : [];
  return { stored, alreadyMigrated: Boolean(record.careerProfile), materials,
    selections: record.selections,
    enriched: Object.fromEntries(materials.map(material => [material.id, display(material).text])
      .filter(([id, text], index) => text !== materials[index].text)),
    ambiguous: materials.filter(item => ['科研与竞赛', '实习与工作'].includes(item.category)).map(item => item.id),
  };
}

export function migrateProfile(record, preview, sourceRevision) {
  const profile = emptyProfile();
  for (const material of preview.materials) {
    const sourceId = uuid();
    profile.evidence.push({ id: sourceId, kind: 'legacy_material', label: '原素材 · ' + material.title, visibility: 'private' });
    const effective = preview.enriched[material.id];
    const facts = [['legacy_note', material.text], ['outcome', material.result], ['legacy_note', effective]]
      .filter(([, text]) => text?.trim())
      .map(([kind, text]) => ({ id: uuid(), revision: 1, kind, text, scope: 'unknown', provenance: 'legacy_record',
        evidenceIds: [sourceId], verification: pending() }));
    profile.experiences.push({
      id: material.id, type: legacyTypes[material.category] || 'other', title: material.title,
      tags: [...new Set(material.tags.split(/[、,，；;\n]/).map(word => word.trim()).filter(Boolean))].slice(0, 32).map(word => word.slice(0, 80)),
      state: 'active', facts, legacy: { original: { ...material }, origin: preview.stored ? 'persisted' : 'runtime_default',
        ...(effective && { effectiveText: effective, mappingNote: '该段为旧版页面补充展示的文字。' }) },
    });
  }
  record.recordSchemaVersion = 2;
  record.profileMigration = { sourceRevision: sourceRevision ?? 'new', migratedAt: at() };
  replaceProfile(record, profile);
}

export function replaceProfile(record, profile) {
  checkProfile(portableProfile(profile, true));
  if (profile.experiences.length > 150 || new TextEncoder().encode(JSON.stringify(profile)).length > 1048576) {
    throw new CareerProfileError('经历事实库超过 150 条经历或 1 MiB 的账号容量。', 413);
  }
  record.careerProfile = profile;
  record.profileRevision = (record.profileRevision || 0) + 1;
  record.materials = profile.experiences.filter(item => item.state === 'active').map(item => {
    const original = item.legacy?.original;
    return {
      id: item.id,
      category: item.type === 'other' ? original?.category || '其他' : typeLabels[item.type],
      title: item.title.slice(0, 100), tags: (item.tags?.join('、') || '').slice(0, 150),
      text: item.brief?.overview || item.brief?.notes || item.facts.filter(fact => fact.kind !== 'outcome' && fact.verification.status !== 'rejected').map(fact => fact.text).join('\n').slice(0, 2000) || original?.text || item.title,
      result: item.brief?.outcomes || item.facts.filter(fact => fact.kind === 'outcome' && fact.verification.status !== 'rejected').map(fact => fact.text).join('\n').slice(0, 700),
    };
  });
}

export function syncLegacyMaterial(record, incoming) {
  const profile = profileForRecord(record);
  const old = profile.experiences.find(item => item.id === incoming.id);
  const origin = old?.legacy?.original;
  const item = { ...old, id: incoming.id, title: incoming.title,
    type: old?.type || legacyTypes[incoming.category] || 'other', state: 'active',
    tags: [...new Set(incoming.tags.split(/[、,，；;\n]/).map(tag => tag.trim().slice(0, 80)).filter(Boolean))].slice(0, 32),
    facts: [...old?.facts || []],
  };
  if (!old) item.legacy = { origin: 'persisted', original: incoming };
  if (origin && incoming.category !== origin.category) item.type = legacyTypes[incoming.category] || 'other';
  for (const [kind, text] of [['legacy_note', incoming.text], ['outcome', incoming.result]]) {
    if (!text || item.facts.some(fact => fact.kind === kind && fact.text === text)) continue;
    item.facts.push({ id: uuid(), revision: 1, kind, text, scope: 'unknown', provenance: 'legacy_record',
      evidenceIds: [], verification: pending() });
  }
  profile.experiences = old ? profile.experiences.map(row => row.id === item.id ? item : row) : [item, ...profile.experiences];
  replaceProfile(record, profile);
}

export function archiveExperience(record, id) {
  const profile = profileForRecord(record);
  const item = profile.experiences.find(entry => entry.id === id);
  if (!item) throw new CareerProfileError('这条经历已不存在。', 404);
  item.state = 'archived';
  replaceProfile(record, profile);
}

export function editExperience(record, incoming, sources) {
  if (!incoming || typeof incoming !== 'object' || !Array.isArray(incoming.facts) ||
      !incoming.facts.every(fact => fact && typeof fact === 'object') || !Array.isArray(sources) ||
      !sources.every(source => source && typeof source === 'object')) throw new CareerProfileError('请检查经历和证据字段。');
  const profile = profileForRecord(record);
  const old = profile.experiences.find(item => item.id === incoming.id);
  const oldFacts = new Map((old?.facts || []).map(fact => [fact.id, fact]));
  const changes = fact => ({ kind: fact.kind, text: fact.text, scope: fact.scope, evidenceIds: fact.evidenceIds, metrics: fact.metrics });
  const facts = incoming.facts.map(fact => {
    const saved = oldFacts.get(fact.id);
    const unchanged = saved && same(changes(saved), changes(fact));
    const provenance = saved?.provenance ?? (fact.provenance === 'document_extraction' ? 'document_extraction' : 'manual');
    return { ...fact, provenance, verification: unchanged ? saved.verification : pending(),
      revision: unchanged ? saved.revision : (saved?.revision || 0) + 1, updatedAt: unchanged ? saved.updatedAt : at() };
  });
  const item = { ...incoming, facts, legacy: old?.legacy, updatedAt: at() };
  const existingSources = new Set(profile.evidence.map(source => source.id));
  if (sources.some(source => existingSources.has(source.id))) {
    throw new CareerProfileError('来源内容已存在。请使用新的证据 ID 保留历史记录。', 409);
  }
  profile.evidence = [...profile.evidence, ...sources.map(source => ({ ...source, visibility: 'private' }))];
  profile.experiences = old ? profile.experiences.map(entry => entry.id === item.id ? item : entry) : [item, ...profile.experiences];
  replaceProfile(record, profile);
}

export function reviewFact(record, { experience, fact, status }) {
  const profile = profileForRecord(record);
  const target = profile.experiences.find(item => item.id === experience)?.facts.find(item => item.id === fact);
  if (!target) throw new CareerProfileError('找不到该事实。', 404);
  if (!['pending', 'user_confirmed', 'evidence_checked', 'disputed', 'rejected'].includes(status)) {
    throw new CareerProfileError('核验状态无效。');
  }
  const sources = profile.evidence.filter(source => target.evidenceIds.includes(source.id) &&
    !source.missing && (source.excerpt || source.url || source.location) &&
    ['document_excerpt', 'external_reference', 'resume_excerpt'].includes(source.kind));
  if (status === 'evidence_checked' && !sources.length) throw new CareerProfileError('请先关联可对照的文档或外部证据。');
  target.revision++;
  target.updatedAt = at();
  target.verification = { status, reviewedAt: at(), ...(status === 'evidence_checked' && { evidenceIds: sources.map(source => source.id) }) };
  replaceProfile(record, profile);
}

export function reviewAllFacts(record, { experience } = {}) {
  const profile = profileForRecord(record);
  const target = profile.experiences.find(item => item.id === experience);
  if (!target) throw new CareerProfileError('找不到该经历。', 404);
  const pendingFacts = target.facts.filter(fact => fact.verification?.status === 'pending');
  if (!pendingFacts.length) return 0;
  for (const fact of pendingFacts) {
    fact.revision++;
    fact.updatedAt = at();
    fact.verification = { status: 'user_confirmed', reviewedAt: at() };
  }
  replaceProfile(record, profile);
  return pendingFacts.length;
}

export function auditProfile(profile) {
  const experiences = new Map();
  const issues = [];
  for (const item of profile.experiences.filter(item => item.state === 'active')) {
    const key = fingerprint(item.title) + '/' + fingerprint(item.organization || '');
    const previous = experiences.get(key);
    if (previous) {
      issues.push({ kind: !same(previous.period, item.period) ? '时间待核对' : '可能重复', experiences: [previous.id, item.id],
        label: previous.title + ' / ' + item.title });
    } else experiences.set(key, item);
    const claims = new Map();
    for (const fact of item.facts) {
      if (fact.verification.status === 'disputed') issues.push({ kind: '事实有争议', label: item.title + ' · ' + fact.text });
      if (fact.verification.status === 'rejected') continue;
      const signature = fact.kind + '/' + fingerprint(fact.text).replace(/\d+(?:\.\d+)?/g, '#');
      const prior = claims.get(signature);
      if (prior && (prior.text !== fact.text || prior.scope !== fact.scope || !same(prior.metrics, fact.metrics))) {
        issues.push({ kind: '数字或归属待核对', label: item.title + ' · ' + prior.text + ' / ' + fact.text });
      } else claims.set(signature, fact);
    }
  }
  return issues.slice(0, 100);
}

export function readPortable(text, format) {
  if (typeof text !== 'string' || text.length > 1048576) throw new CareerProfileError('请选择不超过 1 MiB 的事实库文件。');
  const input = text.replace(/^\uFEFF/, '');
  let body = input;
  if (format === 'markdown') {
    const fence = String.fromCharCode(96).repeat(3);
    const lines = input.split(/\r?\n/);
    const start = lines.indexOf(fence + 'career-profile-json');
    const end = lines.indexOf(fence, start + 1);
    if (start < 0 || end < 0 || lines.lastIndexOf(fence + 'career-profile-json') !== start) {
      throw new CareerProfileError('Markdown 需要且只能包含一个 career-profile-json 区块。');
    }
    body = lines.slice(start + 1, end).join('\n');
  } else if (format !== 'json') throw new CareerProfileError('仅支持 JSON 或 Markdown 格式。');
  let parsed;
  try { parsed = JSON.parse(body); } catch { throw new CareerProfileError('无法解析事实库 JSON。'); }
  return checkProfile(parsed);
}

export function planImport(profile, incoming) {
  const visible = portableProfile(profile, incoming.exportMode === 'with_excerpts');
  const conflicts = [];
  const created = [];
  const sources = [];
  let unchanged = 0;
  const content = ({ updatedAt, facts, ...item }) => ({
    ...item, facts: facts.map(({ verification, provenance, updatedAt: updated, revision, ...fact }) => fact),
  });
  const sourceContent = ({ visibility, ...source }) => source;
  for (const item of incoming.experiences) {
    const existing = visible.experiences.find(row => row.id === item.id);
    if (!existing) created.push(item);
    else if (same(content(existing), content(item))) unchanged++;
    else conflicts.push('经历 · ' + item.title);
  }
  for (const source of incoming.evidence) {
    const existing = visible.evidence.find(row => row.id === source.id);
    if (!existing) sources.push(source);
    else if (!same(sourceContent(existing), sourceContent(source))) conflicts.push('证据 · ' + source.label);
  }
  const combined = { ...profile,
    experiences: [...profile.experiences, ...created.map(item => ({ ...item, facts: item.facts.map(fact => ({
      ...fact, provenance: 'import', verification: pending(),
    })) }))],
    evidence: [...profile.evidence, ...sources.map(source => ({ ...source, visibility: 'private' }))],
  };
  if (!conflicts.length) checkProfile(portableProfile(combined, true));
  return { combined, conflicts, created: created.map(item => item.title), unchanged, newEvidence: sources.length };
}

export function confirmedMaterials(record, selected) {
  if (!record.careerProfile) return selected;
  const entries = new Map(profileForRecord(record).experiences.map(item => [item.id, item]));
  return selected.map(material => {
    const item = entries.get(material.id);
    const facts = item?.state === 'active' ? item.facts.filter(approved) : [];
    return { ...material, ...(item?.type === 'competition' && { category: typeLabels.competition }),
      ...(item?.state === 'active' && isProjectExperience(item) && hasProjectBrief(item.brief) && { projectBrief: item.brief }),
      approvedFacts: facts.map(({ id, revision, text, scope, kind, metrics }) =>
      ({ id, revision, text, scope, kind, ...(metrics?.length && { metrics }) })) };
  });
}
