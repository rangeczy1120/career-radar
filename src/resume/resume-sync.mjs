import { CareerProfileError, migrateProfile, profileForRecord, replaceProfile } from '../profile/career-profile-core.mjs';

const syncVersion = 4;
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';
const nameKey = value => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const matchableTypes = new Set(['project', 'competition', 'internship', 'employment', 'research', 'organization', 'other']);
const activeProjects = profile => profile.experiences.filter(item => matchableTypes.has(item.type) && item.state === 'active');
const fail = (message, status) => { throw new CareerProfileError(message, status); };

export function resumeBasics(record) {
  return { name: '', contact: '', education: [], campus: [], skills: [], ...record.basics };
}

export function needsResumeSync(record) {
  return Boolean(record.file && (record.resumeSync?.version !== syncVersion || record.resumeSync.fileUpdated !== record.file.updated));
}

export function editResumeBasics(record, form) {
  const old = resumeBasics(record);
  const manual = new Set(old.manual || []);
  const next = { ...old };
  for (const [field, limit] of [['name', 100], ['contact', 300]]) {
    if (typeof form.get(field) !== 'string') continue;
    const value = text(form.get(field), limit);
    if (value === old[field]) continue;
    next[field] = value;
    manual.add(field);
  }
  if (next.name !== old.name || next.contact !== old.contact) record.basics = { ...next, manual: [...manual], revision: crypto.randomUUID() };
}

function syncBasics(record, data) {
  const old = resumeBasics(record);
  const education = (Array.isArray(data?.education) ? data.education : []).slice(0, 5).flatMap(item => {
    const school = text(item?.school, 120);
    return school ? [{ school, period: text(item.period, 50), details: text(item.details, 400) }] : [];
  });
  const list = field => Array.isArray(data?.[field])
    ? [...new Set(data[field].slice(0, 6).map(item => text(item, 450)).filter(Boolean))] : [];
  const campus = list('campus');
  const skills = list('skills');
  const next = { ...old,
    name: old.manual?.includes('name') ? old.name : text(data?.name, 100) || old.name,
    contact: old.manual?.includes('contact') ? old.contact : text(data?.contact, 300) || old.contact,
    education: education.length ? education : old.education,
    campus: campus.length ? campus : old.campus,
    skills: skills.length ? skills : old.skills,
  };
  if (JSON.stringify(next) !== JSON.stringify(old)) record.basics = { ...next, revision: crypto.randomUUID() };
}

function similarity(left, right) {
  const a = nameKey(left);
  const b = nameKey(right);
  if (a.length >= 5 && b.length >= 5 && (a.includes(b) || b.includes(a))) return 1;
  const commonWords = new Set(['project', 'system', 'design', 'research', 'python', 'agent', 'demo', 'analysis']);
  const words = value => (value.toLowerCase().match(/[a-z][a-z0-9]{4,}/g) || []).filter(word => !commonWords.has(word));
  if (words(left).some(word => words(right).includes(word))) return .9;
  const generic = new Set(['项目', '研究', '分析', '系统', '设计', '开发', '应用', '平台', '智能']);
  const grams = value => new Set((value.match(/\p{Script=Han}{2,}/gu) || []).flatMap(run =>
    [...run].slice(1).map((part, index) => run[index] + part)).filter(part => !generic.has(part)));
  const ag = grams(a), bg = grams(b);
  const common = [...ag].filter(part => bg.has(part)).length;
  return common >= 3 ? common / Math.min(ag.size, bg.size) : 0;
}

// 截断到句末，避免把最后一句切成两半
function sentenceClip(value, limit) {
  const text = String(value || '').trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const lastEnd = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf('！'), cut.lastIndexOf('？'), cut.lastIndexOf('\n'));
  return (lastEnd > limit * 0.5 ? cut.slice(0, lastEnd + 1) : cut.trimEnd()) + '…';
}

// 「2024.09 — 2029.06」「2025.9 - 至今」「Sep 2024 – Jun 2029」等 → 经历库里可用的结构化时间
const monthIndex = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };
function periodFromResume(value) {
  const src = String(value || '');
  const tokens = [];
  const pattern = /(20\d{2})\s*[.年/\-]\s*(1[0-2]|0?[1-9])(?!\d)|(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(20\d{2})?/gi;
  let match;
  while ((match = pattern.exec(src)) !== null) {
    if (match[1]) tokens.push({ year: match[1], month: String(match[2]).padStart(2, '0') });
    else tokens.push({ year: match[4] || '', month: String(monthIndex[match[3].toLowerCase()] || 0).padStart(2, '0') });
  }
  const valid = tokens.filter(token => Number(token.month) >= 1 && Number(token.month) <= 12);
  // 省略年份的一端用另一端补齐（如「Oct – Nov 2024」）
  if (valid.length && !valid[0].year) valid[0].year = valid[1]?.year || (src.match(/20\d{2}/)?.[0] || '');
  if (valid.length > 1 && !valid[1].year) valid[1].year = valid[0].year;
  const ongoing = /至今|今|present/i.test(src);
  const stamp = token => token.year ? { precision: 'month', value: `${token.year}-${token.month}` } : null;
  let start = valid[0] ? stamp(valid[0]) : null;
  if (!start) {
    const year = src.match(/20\d{2}/)?.[0];
    if (year) start = { precision: 'year', value: year };
  }
  if (!start) return null;
  let end = null;
  if (!ongoing) {
    if (valid[1] && stamp(valid[1])) end = stamp(valid[1]);
    else {
      const years = [...src.matchAll(/20\d{2}/g)].map(item => item[0]);
      if (years.length > 1 && years[1] !== start.value.slice(0, 4)) end = { precision: 'year', value: years[1] };
    }
  }
  return { start, end, status: ongoing ? 'ongoing' : (end ? 'ended' : 'unknown') };
}

const isBulletLine = line => /^[•●▪▸◆·]\s*/.test(line);
const stripBullet = line => line.replace(/^[•●▪▸◆·]\s*/, '');

const achievementPrefix = /^(?:(?:作品|项目|团队|小组|本人|个人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得|取得|入选)|获奖|荣誉[：:])/;
const achievementCore = /(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围(?:奖|名单)?|提名奖?|最佳[^，。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^，。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|(?:优秀|先进)(?:个人|团队|学生|干部|志愿者|毕业生|作品)?|标兵|荣誉称号|立项|结项|专利|软著|著作权)/i;
const isOutcomeLine = value => achievementPrefix.test(value) && achievementCore.test(value);

function briefFromResume(candidate) {
  // 原文完整保留；成果摘要自动提取（parser 已从要点中抽取获奖/成就语句）
  const notes = String(candidate?.notes || '');
  const outcomes = Array.isArray(candidate?.outcomes) ? candidate.outcomes.filter(Boolean).join('\n') : '';
  return { overview: '', contribution: '', methods: '', outcomes, notes, sourceIds: [], manualFields: [], updatedAt: new Date().toISOString() };
}

// 简历里的每条要点先作为「待确认」事实入库，供用户在经历库逐条核对
function factsFromResume(notes) {
  return String(notes || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 40).flatMap(line => {
    const textValue = stripBullet(line).slice(0, 4000);
    if (!textValue) return [];
    return [{
      id: crypto.randomUUID(), revision: 1,
      kind: isOutcomeLine(textValue) ? 'outcome' : (isBulletLine(line) ? 'contribution' : 'background'),
      text: textValue, scope: 'unknown', provenance: 'document_extraction',
      evidenceIds: [], verification: { status: 'pending' },
    }];
  });
}

function linkProject(profile, candidate, target) {
  const period = candidate.period ? periodFromResume(candidate.period) : null;
  if (!target) {
    target = {
      id: crypto.randomUUID(), type: candidate.type || 'project', state: 'active', title: candidate.title,
      ...(candidate.organization && { organization: candidate.organization }),
      ...(candidate.tags?.length && { tags: candidate.tags }),
      ...(period && { period }),
      facts: candidate.notes ? factsFromResume(candidate.notes) : [],
    };
    if (candidate.notes) target.brief = briefFromResume(candidate);
    return { id: target.id, experiences: [target, ...profile.experiences], created: true };
  }
  const changes = {};
  if (candidate.type === 'competition' && ['project', 'organization'].includes(target.type)) changes.type = 'competition';
  if (candidate.type === 'internship' && target.type === 'project') changes.type = 'internship';
  if (candidate.type === 'organization' && target.type === 'project') changes.type = 'organization';
  if (candidate.type === 'other' && target.type === 'project') changes.type = 'other';
  if (candidate.notes && !target.brief && !target.facts.length) {
    changes.brief = briefFromResume(candidate);
    changes.facts = factsFromResume(candidate.notes);
  }
  if (period && !target.period) changes.period = period;
  if (candidate.organization && !target.organization) changes.organization = candidate.organization;
  if (candidate.tags?.length && !target.tags?.length) changes.tags = candidate.tags;
  return { id: target.id, experiences: Object.keys(changes).length
    ? profile.experiences.map(entry => entry.id === target.id ? { ...entry, ...changes } : entry) : profile.experiences };
}

// 教育背景：解析结果中的 basics.education 同步为经历库里的「教育背景」记录（可编辑、可用于简历）
function splitEducationDetails(details) {
  const raw = String(details || '').trim();
  if (!raw) return [];
  return raw.split(/\s*[·•▪]\s*|\r?\n/)
    .flatMap(part => part.split(/\s+(?=(?:GPA\b|奖学金[：:]|主要科目[：:]|主修课程[：:]|核心课程[：:]|荣誉[：:]|奖项[：:]))/i))
    .map(part => part.replace(/^[\s·•▪\-|｜]+/, '').replace(/[\s·•▪\-|｜]+$/, '').trim())
    .filter(Boolean);
}
function syncEducationExperiences(record, profile) {
  const education = resumeBasics(record).education || [];
  if (!education.length) return profile.experiences;
  const experiences = [...profile.experiences];
  let changed = false;
  for (const item of education.slice(0, 5)) {
    const school = text(item.school, 120);
    if (!school) continue;
    const parts = splitEducationDetails(item.details).map(line => text(line, 2000)).filter(Boolean);
    const cleanPipe = line => line.replace(/\s*[|｜]\s*/g, ' · ');
    const degree = (parts.find(line => /(?:本科|学士|硕士|博士|研究生|在读|专业|学位)/.test(line) && line.length <= 60) || '').replace(/\s*[|｜]\s*/g, ' · ');
    // 学位/专业标签单独显示在条目标签里，不再重复成为一条要点事实
    const factParts = degree ? parts.filter(line => cleanPipe(line) !== degree) : parts;
    const period = item.period ? periodFromResume(item.period) : null;
    const index = experiences.findIndex(entry => entry.type === 'education' && entry.title === school);
    const existing = index >= 0 ? experiences[index] : null;
    const oldFacts = existing?.facts || [];
    const byText = new Map(oldFacts.map(fact => [String(fact.text || '').trim(), fact]));
    const facts = factParts.map(line => byText.get(line) ? { ...byText.get(line) } : {
      id: crypto.randomUUID(), revision: 1,
      kind: /奖学金|获奖|荣誉/.test(line) ? 'outcome' : 'background',
      text: line, scope: 'unknown', provenance: 'document_extraction', evidenceIds: [], verification: { status: 'pending' },
    });
    const oldBrief = existing?.brief || {};
    const brief = {
      ...oldBrief,
      overview: oldBrief.overview || '', contribution: '', methods: '',
      outcomes: factParts.filter(line => /奖学金|获奖|荣誉/.test(line)).join('\n'),
      notes: factParts.map(line => '• ' + line).join('\n'),
      sourceIds: oldBrief.sourceIds || [], manualFields: oldBrief.manualFields || [],
      updatedAt: oldBrief.updatedAt || new Date().toISOString(),
    };
    const next = {
      ...(existing || {}),
      id: existing?.id || crypto.randomUUID(), type: 'education', title: school, state: 'active',
      ...(degree ? { tags: [degree.slice(0, 80)] } : existing?.tags ? { tags: existing.tags } : {}),
      ...(period ? { period } : existing?.period ? { period: existing.period } : {}),
      facts, brief,
    };
    if (!existing) { experiences.push(next); changed = true; continue; }
    const same = JSON.stringify([existing.facts, existing.brief, existing.tags, existing.period]) ===
      JSON.stringify([next.facts, next.brief, next.tags, next.period]);
    if (!same) { experiences[index] = next; changed = true; }
  }
  return changed ? experiences : profile.experiences;
}

export function syncUploadedResume(record, snapshot, fileUpdated, revision, force = false) {
  if (!record.file || record.file.updated !== fileUpdated) fail('已上传的简历发生变化，请重新同步。', 409);
  if (!snapshot || snapshot.readable !== true || !Array.isArray(snapshot.projects)) fail('这份 PDF 暂无可读取文字。可上传带文本层的版本。', 422);
  const previous = record.resumeSync || { links: [], pending: [] };
  if (!force && !needsResumeSync(record)) return false;
  syncBasics(record, snapshot.basics);
  const extractedText = text(snapshot.rawText, 8000);
  if (extractedText && (!record.summary || snapshot.updateSummary === true)) {
    record.summary = extractedText;
    record.summaryUpdated = new Date().toISOString();
  }
  if (!record.careerProfile) migrateProfile(record, { materials: record.materials, stored: true, enriched: {} }, revision);
  const before = profileForRecord(record);
  const profile = { ...before };
  const links = new Map(previous.links.map(item => [item.key, item.id]));
  const received = new Set();
  let competitions = 0;
  const pending = [];
  let created = 0;
  let linked = 0;
  for (const item of snapshot.projects.slice(0, 80)) {
    const title = text(item?.title, 120);
    const resumeType = item?.type;
    const type = resumeType === 'competition' ? 'competition' : resumeType === 'internship' ? 'internship'
      : resumeType === 'campus' ? 'organization' : resumeType === 'other' ? 'other' : 'project';
    const normalized = nameKey(title);
    const key = type === 'competition' ? 'competition:' + normalized : normalized;
    if (normalized.length < 2 || received.has(key)) continue;
    received.add(key);
    if (type === 'competition') competitions++;
    if (links.get(key) === null) continue;
    const all = activeProjects(profile);
    const projects = all.filter(item => item.type === type);
    const savedProjects = profile.experiences.filter(item => item.type === type);
    const alias = profile.experiences.find(project => matchableTypes.has(project.type) && project.id === links.get(key));
    const exact = projects.filter(project => nameKey(project.title) === normalized);
    const archived = exact.length ? null : savedProjects.find(project => project.state === 'archived' && nameKey(project.title) === normalized);
    const candidate = {
      key, title, type, notes: sentenceClip(item.notes, 4000),
      ...(item.period && { period: text(item.period, 60) }),
      ...(item.organization && { organization: text(item.organization, 160) }),
      ...(Array.isArray(item.tags) && item.tags.length && { tags: item.tags.slice(0, 8).map(tag => text(tag, 80)).filter(Boolean) }),
      ...(Array.isArray(item.outcomes) && item.outcomes.length && { outcomes: item.outcomes.slice(0, 8).map(out => text(out, 200)).filter(Boolean) }),
    };
    const target = alias || (exact.length === 1 ? exact[0] : archived);
    // 同名经历若上次被归到了别的类型（例如比赛曾被误判成校园活动），重同步时按新分类合并并纠正类型
    const sameName = !target ? all.filter(project => nameKey(project.title) === normalized) : [];
    const resolvedTarget = target || (sameName.length === 1 ? sameName[0] : null);
    const possible = type === 'competition' ? all : projects;
    const similar = exact.length > 1 ? exact : possible.map(project => ({ project, score: similarity(title, project.title) }))
      .filter(item => item.score >= .72).sort((a, b) => b.score - a.score).map(item => item.project);
    if (!resolvedTarget && similar.length) {
      pending.push({ ...candidate, matches: similar.slice(0, 5).map(project => ({ id: project.id, title: project.title, type: project.type })) });
      continue;
    }
    const result = linkProject(profile, candidate, resolvedTarget);
    profile.experiences = result.experiences;
    links.set(key, result.id);
    if (result.created) created++;
    else linked++;
  }
  profile.experiences = syncEducationExperiences(record, profile);
  if (profile.experiences !== before.experiences) replaceProfile(record, profile);
  const rawCoverage = snapshot.coverage && typeof snapshot.coverage === 'object' ? snapshot.coverage : null;
  const unassigned = rawCoverage && Array.isArray(rawCoverage.unassigned)
    ? rawCoverage.unassigned.slice(0, 40).map(item => ({ text: text(item?.text, 400), section: text(item?.section, 40) })).filter(item => item.text)
    : [];
  const coverage = rawCoverage ? {
    linesTotal: Number(rawCoverage.linesTotal) || 0,
    linesMapped: Number(rawCoverage.linesMapped) || 0,
    ignoredLines: Number(rawCoverage.ignoredLines) || 0,
    unassignedLines: Number(rawCoverage.unassignedLines) || unassigned.length,
    ignoredSections: Array.isArray(rawCoverage.ignoredSections) ? rawCoverage.ignoredSections.slice(0, 8).map(section => text(section, 30)) : [],
    truncated: Boolean(rawCoverage.truncated),
  } : null;
  record.resumeSync = { version: syncVersion, fileUpdated, created, linked, detected: received.size, competitions, pending,
    unassigned, coverage,
    links: [...links].map(([key, id]) => ({ key, id })), at: new Date().toISOString() };
  return true;
}

export function resolveResumeUnassigned(record, rawIndex, decision) {
  const sync = record.resumeSync;
  if (!sync || !Array.isArray(sync.unassigned)) fail('当前没有待处理的未归类原文。', 409);
  const index = Number(rawIndex);
  if (!Number.isInteger(index) || index < 0 || index >= sync.unassigned.length) fail('这条未归类内容已经变更，请刷新后重试。', 409);
  const entry = sync.unassigned[index];
  if (decision === 'create') {
    const profile = profileForRecord(record);
    const line = stripBullet(String(entry.text || '').replace(/^•\s*/, '').trim());
    const title = line.replace(/\s+/g, ' ').slice(0, 32) || '补充经历';
    const target = { id: crypto.randomUUID(), type: 'project', state: 'active', title, facts: factsFromResume('• ' + line) };
    replaceProfile(record, { ...profile, experiences: [target, ...profile.experiences] });
  } else if (decision !== 'ignore') {
    fail('请选择新建经历或忽略。');
  }
  sync.unassigned.splice(index, 1);
  if (sync.coverage && typeof sync.coverage === 'object') {
    sync.coverage.unassignedLines = Math.max(0, (sync.coverage.unassignedLines || 0) - 1);
  }
}

export function resolveResumeProject(record, key, action, targetId) {
  const sync = record.resumeSync;
  const candidate = sync?.pending.find(item => item.key === key);
  if (!candidate) fail('这条待复核记录已经变更，请刷新项目资料库。', 409);
  const profile = profileForRecord(record);
  const projects = activeProjects(profile);
  const matching = projects.find(project => project.type === (candidate.type || 'project') && nameKey(project.title) === nameKey(candidate.title));
  let id = null;
  if (action === 'link' || action === 'create') {
    const target = action === 'link' ? projects.find(project => project.id === targetId &&
      candidate.matches.some(match => match.id === project.id)) : matching;
    if (action === 'link' && !target) fail('选中的项目不存在或已归档。', 409);
    const result = linkProject(profile, candidate, target);
    if (result.experiences !== profile.experiences) replaceProfile(record, { ...profile, experiences: result.experiences });
    id = result.id;
    if (result.created) sync.created++;
    else sync.linked++;
  } else if (action !== 'ignore') fail('请选择已有项目、另建或忽略。');
  sync.links = [...sync.links.filter(item => item.key !== key), { key, id }];
  sync.pending = sync.pending.filter(item => item.key !== key);
}
