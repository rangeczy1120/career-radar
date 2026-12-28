const educationHeading = /^(?:教育(?:背景|经历|与课程|情况)?|学业背景|education(?:albackground)?)[：:]?$/i;
const projectHeading = /^(?:(?:项目|科研项目|课程项目|技术项目)(?:经历|经验)?|项目(?:与|及|和|[／/])?(?:竞赛|比赛|实习|实践|校园|科研)(?:经历|经验)?|(?:研究|实践|科研)(?:与|及|和|[／/])(?:实习|实践|研究|科研)(?:经历|经验)|(?:研究|实践|实训)(?:经历|经验)|科研经历|(?:主要|个人|重要|相关)经历|projects?(?:&competitions?)?|projectexperiences?|researchprojects?)[：:]?$/i;
const competitionHeading = /^(?:(?:比赛|竞赛|参赛)(?:经历|经验)?|competitions?|competitionexperience)[：:]?$/i;
const internshipHeading = /^(?:(?:实习|工作|社会实践|实践)(?:经历|经验)?|experiences?|internships?|internship(?:experience)?|workexperience|professionalexperience)[：:]?$/i;
const campusHeading = /^(?:(?:校园|组织|社团|学工|学生工作|志愿服务)(?:经历|活动|经验)?|学工[／/与及]校园活动|课外活动|activities|extracurricular(?:activities)?|leadership|volunteer(?:ing|experience)?)[：:]?$/i;
const skillsHeading = /^(?:(?:专业|技术|个人)?技[能巧](?:(?:与|及|和|[、／/])?证书)?|资格证书|skills|certifications)[：:]?$/i;
const otherHeading = /^(?:(?:比赛|竞赛|实习|工作|校园|组织|社会实践|志愿服务|活动|培训|游戏|兴趣|爱好|特长)(?:经历|经验|爱好)?|(?:专业|技术|个人)?技能(?:与证书|及证书|证书)?|其他(?:信息)?|资格证书|个人(?:简介|总结|兴趣|爱好)|所获荣誉|获奖情况|获奖(?:经历|奖项)?|荣誉(?:奖项)?|奖项|语言能力|(?:work|professional|internship)experience|gamingexperience|gameexperience|hobbies|interests|activities|skills|awards|certifications)[：:]?$/i;
// 简历里常被粘上来的招聘启事小节（岗位信息、职位描述、任职要求等），不属于个人经历，单独计入「已忽略」
const ignoredHeading = /^(?:招聘岗位信息|岗位信息|职位信息|招聘信息|目标岗位信息|目标岗位|职位描述|岗位职责|工作职责|岗位责任|任职要求|任职资格|岗位要求|岗位条件|团队介绍|公司介绍|企业介绍|关于我们|投递方式|内推信息|招聘流程|招聘说明|备注|来源|数据来源)[：:]?$/i;
const monthNum = '20\\d{2}\\s*[.年/\\-]\\s*(?:1[0-2]|0?[1-9])(?:月)?';
const enMonths = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const monthEn = '(?:' + enMonths + ')\\.?\\s+20\\d{2}';
const monthEnLoose = '(?:' + enMonths + ')\\.?(?:\\s+20\\d{2})?';
const month = monthNum;
const dateRange = '\\s*(?:[-—–~～]|至)\\s*';
const dateUnitStart = '(?:' + monthNum + '|' + monthEn + ')';
const dateUnitLoose = '(?:' + monthNum + '|' + monthEnLoose + ')';
const dateUnitEnd = '(?:' + monthNum + '|' + monthEn + '|至今|今|Present)';
const datePrefix = new RegExp('^(' + dateUnitStart + '(?:' + dateRange + dateUnitEnd + ')?)\\s*', 'i');
const dateEnd = new RegExp('(?:\\s+|[（(])(' + dateUnitLoose + '(?:' + dateRange + dateUnitEnd + ')?)(?:\\s*[（(](?:expected|预计)[）)])?(?:\\s*[（(][^）)]{1,24}[）)])?(?:\\s*[·•｜|]\\s*[^·•｜|,，。;；]{1,32})?[）)]?$', 'i');
const puaBullet = /^[\uE000-\uF8FF\u25A0-\u25FF\u2022\u2023\u25E6\u2043\u2219]+\s*/u;
const strayPua = /[\uE000-\uF8FF]/gu;
const bullet = /^(?:[•●▪▸◆·]|[-–—*]\s)/;
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig;
const mobilePattern = /(?<!\d)(?:(?:\+?86)[\s-]*)?1[3-9](?:[\s-]*\d){9}(?!\d)/g;
const halfToFull = { ',': '，', ';': '；', ':': '：', '?': '？', '!': '！' };

export function cleanPdfLine(raw) {
  let line = String(raw || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, '')
    .replace(/\u00A0/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  // PDF 逐字符排版会在括号、书名号与中文标点周围留下空格，统一收紧
  line = line
    .replace(/([《「『【（(])\s+/g, '$1')
    .replace(/\s+([》」』】）)])/g, '$1')
    .replace(/\s+([，。、；：？！])/g, '$1')
    .replace(/([，。、；：？！])\s+/g, '$1')
    .replace(/([㐀-鿿])\s*([,;:?!])\s*/g, (match, prev, punct) => prev + (halfToFull[punct] || punct))
    .replace(/([0-9])\s*([,;:?!])\s*(?=[㐀-鿿])/g, (match, prev, punct) => prev + (halfToFull[punct] || punct))
    .replace(/([，。、；：？！])\s+(?=[A-Za-z0-9])/g, '$1')
    .replace(/([A-Za-z0-9%)\]])\s*([,;])\s*(?=[㐀-鿿])/g, (match, prev, punct) => prev + (halfToFull[punct] || punct))
    .replace(/([A-Za-z0-9])\s+-\s+([A-Za-z0-9])/g, '$1-$2')
    .replace(/(\d)\s+([A-Z]{1,2})(?![A-Za-z])/g, '$1$2')
    .replace(/([A-Za-z]{4,}) s(?=[,.;:)\]\s]|$)/g, '$1s');
  // PDF 文本提取常把标题里的竖线分隔符抽成字母 I / l / 丨（如「产品设计 · 工行杯 I 商业策划大赛」）；
  // 中文语境下（至少一侧紧邻汉字）的孤立 I / l / 丨 还原为竖线，英文里的代词 I（前后无汉字）不受影响
  line = line
    .replace(/(?<=[㐀-鿿])\s*[I|l丨]\s*(?=[㐀-鿿])(?![和与及或等的])/g, ' | ')
    .replace(/(?<=[㐀-鿿])\s+[I|l丨]\s+(?=[A-Za-z])/g, ' | ')
    .replace(/(?<=[A-Za-z0-9)\]])\s+[I|l丨]\s+(?=[㐀-鿿])/g, ' | ')
    .replace(/([㐀-鿿])\s*\|\s*(?=[㐀-鿿])/g, '$1 | ');
  if (puaBullet.test(line)) line = '• ' + line.replace(puaBullet, '').trim();
  return line.replace(strayPua, '').replace(/\s+/g, ' ').trim();
}

function isIgnoredHeading(line) {
  if (line.length > 24) return false;
  const compact = line.replace(/\s+/g, '');
  const label = compact.replace(/[A-Za-z&＆·|｜].*$/, '');
  return ignoredHeading.test(label) || ignoredHeading.test(compact);
}

function sectionType(line) {
  // 兼容「教育背景 EDUCATION」「项目与竞赛经历 PROJECTS & COMPETITIONS」等中英混排标题，以及纯英文标题
  const compact = line.replace(/\s+/g, '').toLowerCase();
  const label = line.replace(/\s+/g, '').replace(/[A-Za-z&＆·|｜].*$/, '');
  const matches = heading => heading.test(label) || heading.test(compact);
  if (matches(educationHeading)) return 'education';
  if (matches(projectHeading)) return 'projects';
  if (matches(competitionHeading)) return 'competitions';
  if (matches(internshipHeading)) return 'internships';
  if (matches(campusHeading)) return 'campus';
  if (matches(skillsHeading)) return 'skills';
  if (matches(otherHeading)) return 'other';
  return null;
}

function datedLine(line) {
  const leading = line.match(datePrefix);
  if (leading) return { period: leading[1], title: line.slice(leading[0].length).trim() };
  const trailing = line.match(dateEnd);
  return trailing ? { period: trailing[1], title: line.slice(0, trailing.index).trim() } : null;
}

// PDF 排版会把一句话在行尾折断；上一行没有句末标点时，把下一行接回来
const closedSentence = /[。！？!?…]\s*[」』"'）)]?$/;
const cjkChar = /[㐀-鿿豈-﫿]/;
function joinWrapped(prev, next) {
  const last = prev.slice(-1);
  const first = next.slice(0, 1);
  const needsSpace = (!cjkChar.test(last) && /[A-Za-z0-9%)\]]/.test(last)) || (!cjkChar.test(first) && /[A-Za-z0-9(\[]/.test(first));
  return needsSpace ? prev + ' ' + next : prev + next;
}
// 超长时尽量在句末截断，避免把最后一句切成两半
function clipText(value, limit) {
  const text = String(value || '').trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const lastEnd = Math.max(cut.lastIndexOf('。'), cut.lastIndexOf('；'), cut.lastIndexOf('！'), cut.lastIndexOf('？'), cut.lastIndexOf('\n'));
  return (lastEnd > limit * 0.6 ? cut.slice(0, lastEnd + 1) : cut.trimEnd()) + '…';
}

function pushNote(group, line, merge = true) {
  const last = group.notes[group.notes.length - 1];
  if (merge && last !== undefined && !closedSentence.test(last)) group.notes[group.notes.length - 1] = joinWrapped(last, line);
  else group.notes.push(line);
}

const awardHint = /(?:奖|杯|竞赛|大赛|挑战赛|cup|award|prize|honorable|mention|contest|finalist|冠军|亚军|季军|优秀|入围)/i;
const roleTail = /(?:^|[\s·｜|—–、,，]+)(项目组长|项目负责人|组长|负责人|队长|主席|部长|助理)\s*$/;
// 标题行后第一行常见「角色 · 团队/方向」（如 主席、副部长、独立创作者 · 游戏作品与功能交互设计）
const roleKeyword = /(?:主席|部长|副部长|干事|负责人|组长|队长|成员|助理|实习|运营|策划|设计|交互|开发|工程|研究|分析|创作|主讲|团长|社长|会长|委员|主管|经理|专员|顾问|教练|leader|lead|intern|assistant|manager|engineer|designer|director|coordinator|member|head)/i;
const notRoleStart = /^(?:负责|参与|完成|搭建|实现|协助|主导|组织|策划并|制作|撰写|维护|设计并|通过|针对|为|在)/;
function splitAwardTitle(title) {
  const parts = String(title || '').split(/[|｜]/).map(part => part.trim()).filter(Boolean);
  return parts.length > 1 && parts.every(part => part.length >= 2 && awardHint.test(part)) ? parts : null;
}
// 成就/获奖抽取：成果摘要自动提取用（保留原句，不改写；覆盖常见奖项、名次、称号与成果类表述）
const achievementPrefix = /^(?:(?:作品|项目|团队|小组|本人|个人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得)|获奖|荣誉[：:])/;
const achievementCore = /(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围(?:奖|名单)?|提名奖?|最佳[^，。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^，。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|(?:优秀|先进)(?:个人|团队|学生|干部|志愿者|毕业生|作品)?|标兵|荣誉称号|立项|结项|专利|软著|著作权)/i;
const achievementClauseRe = /((?:团队|作品|项目|小组|个人|本人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得|取得|入选)[^。；;\n]{0,48}?(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围奖|入围|提名奖?|最佳[^。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|标兵|荣誉称号|立项|结项|专利|软著|著作权)(?:[、，,][^。；;\n]{0,18}?(?:入围奖|奖|入围|第[一二三四五六七八九十\d]{1,3}名|等奖))?)/gi;
function extractResumeOutcomes(notes) {
  const lines = String(notes || '').split(/\r?\n/).map(line => line.replace(/^[•●▪▸◆·]\s*/, '').trim()).filter(Boolean);
  const out = [];
  for (const line of lines) {
    if (achievementPrefix.test(line) && achievementCore.test(line)) { out.push(line); continue; }
    for (const match of line.matchAll(achievementClauseRe)) {
      const clause = match[1].replace(/^[，,、；;\s]+|[，,、；;\s]+$/g, '').trim();
      if (clause && achievementCore.test(clause)) out.push(clause);
    }
  }
  return [...new Set(out)];
}
// 通用拆分逻辑：同一行写了多个独立比赛/经历（用 / ｜ 、 & + 等分隔）时，按要点与各标题的相似度为每个要点归属，拆成独立条目
function competitionTitleParts(title) {
  for (const sep of [/\s*[/／|｜]\s*/, /\s*[、,，＆&+＋]\s*/]) {
    const parts = String(title || '').split(sep).map(part => part.trim()).filter(Boolean);
    if (parts.length > 1) return parts;
  }
  return [title];
}
function competitionTokens(part) {
  const raw = new Set();
  const abbr = new Set();
  const segments = String(part || '').split(/[\s·・|｜/／,，、＆&+＋()（）—–\-]+/).map(s => s.trim()).filter(s => s.length >= 2);
  for (const seg of segments) raw.add(seg.toLowerCase());
  // 中文缩写：按双字切分取首字（如「商业策划大赛」→ 商策大 → 商策），并生成连续组合，用于匹配要点里的简称
  for (const run of String(part || '').match(/[一-龥]{4,}/g) || []) {
    for (const offset of [0, 1]) {
      const initials = [];
      for (let i = offset; i + 1 < run.length; i += 2) initials.push(run[i]);
      const joined = initials.join('');
      for (let i = 0; i < joined.length; i++) {
        for (let len = 2; len <= 3 && i + len <= joined.length; len++) abbr.add(joined.slice(i, i + len));
      }
    }
  }
  const generic = new Set(['项目', '比赛', '竞赛', '大赛', '活动', '计划', '设计', '策划', '产品', '创意', '功能', '实践', '团队', '工作']);
  return { raw: [...raw].filter(t => !generic.has(t)), abbr: [...abbr].filter(t => !generic.has(t)) };
}
function normalizedForSimilarity(text) {
  return String(text || '').toLowerCase().replace(/[^一-龥a-z0-9]/g, '');
}
function bigramDice(a, b) {
  if (a.length < 2 || b.length < 2) return 0;
  const grams = s => { const map = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); map.set(g, (map.get(g) || 0) + 1); } return map; };
  const ga = grams(a); const gb = grams(b);
  let overlap = 0; let totalA = 0; let totalB = 0;
  for (const count of ga.values()) totalA += count;
  for (const count of gb.values()) totalB += count;
  for (const [g, count] of ga) overlap += Math.min(count, gb.get(g) || 0);
  return totalA + totalB ? (2 * overlap) / (totalA + totalB) : 0;
}
function scoreLineForPart(line, part) {
  const low = String(line || '').toLowerCase();
  const { raw, abbr } = competitionTokens(part);
  let score = 0;
  for (const token of raw) if (token.length >= 2 && low.includes(token)) score = Math.max(score, 20 + Math.min(10, token.length));
  for (const token of abbr) if (token.length >= 2 && low.includes(token)) score = Math.max(score, 6 + Math.min(6, token.length));
  score += bigramDice(normalizedForSimilarity(line), normalizedForSimilarity(part)) * 6;
  return score;
}
function splitCombinedCompetition(item) {
  if (item.type !== 'competition') return [item];
  const parts = competitionTitleParts(item.title);
  if (parts.length < 2 || parts.length > 4 || parts.some(part => part.length < 2 || !awardHint.test(part))) return [item];
  const lines = String(item.notes || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length < parts.length) return [item];
  const assign = lines.map(line => {
    let best = -1;
    let bestScore = 1.2;
    parts.forEach((part, idx) => {
      const score = scoreLineForPart(line, part);
      if (score > bestScore) { bestScore = score; best = idx; }
    });
    return best;
  });
  for (let i = 0; i < assign.length; i++) if (assign[i] < 0 && i > 0) assign[i] = assign[i - 1];
  for (let i = assign.length - 1; i >= 0; i--) if (assign[i] < 0 && i + 1 < assign.length) assign[i] = assign[i + 1];
  if (assign.some(idx => idx < 0)) return [item];
  const buckets = parts.map((_, idx) => lines.filter((_, j) => assign[j] === idx));
  if (buckets.some(bucket => !bucket.length)) return [item];
  return parts.map((part, idx) => ({
    ...item,
    title: part,
    notes: clipText(buckets[idx].join('\n'), 4000),
  }));
}

function enrichResumeItem(item) {
  const title = String(item.title || '').trim();
  const result = { ...item, title };
  // 英文简历常见「Organization — Role」，统一拆出组织与角色
  const dash = title.match(/^(.{2,80}?)\s+[—–]\s+(.{2,40})$/);
  if (dash && (item.type === 'internship' || item.type === 'employment')) {
    result.organization = dash[1].trim();
    result.tags = [dash[2].trim()];
    return result;
  }
  // 比赛条目里的「… — 项目组长 / Project Lead」把角色拆出来，标题更干净
  if (dash && item.type === 'competition' && /(lead|intern|assistant|manager|engineer|designer|director|coordinator|head|member|组长|负责人|队长|主席|部长|助理)$/i.test(dash[2])) {
    result.tags = [dash[2].trim()];
    result.title = dash[1].trim();
    return result;
  }
  if (!result.organization && (item.type === 'internship' || item.type === 'employment')) {
    const orgMatch = title.match(/^([^·｜|—–]{2,30}?)\s*[·｜|—–]\s*(.+)$/);
    if (orgMatch && !/(?:第\s*\d|届|杯|大赛|竞赛|项目|实训|训练营|学校|学院)/.test(orgMatch[1])) {
      result.organization = orgMatch[1].trim();
    }
  }
  const role = title.match(roleTail);
  if (role) {
    result.tags = [role[1]];
    const cut = title.slice(0, role.index).replace(/[\s·｜|]+$/, '').trim();
    if (cut.length >= 2) result.title = cut;
  }
  // 要点首行若是角色/团队行，提升为标签（界面显示为角色），不再占用一条事实
  const noteLines = String(result.notes || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (noteLines.length && !result.tags?.length) {
    const first = noteLines[0];
    const roleLike = first.length <= 32 && !/[，,。；;．.!?！？]/.test(first) && !bullet.test(first) && !/^\d/.test(first)
      && !notRoleStart.test(first) && roleKeyword.test(first);
    if (roleLike) {
      result.tags = [first];
      result.notes = noteLines.slice(1).join('\n');
    }
  }
  return result;
}

function groupedProjects(lines, merge = true, consumed = null) {
  const groups = [];
  let current = null;
  let pendingTitle = '';
  let pendingIndex = -1;
  const pushGroup = (title, period) => {
    let clean = String(title || '').trim().slice(0, 120);
    let groupPeriod = period;
    // 标题末尾的单个年份（如「AI Agent Practice 2026」）视为时间
    if (!groupPeriod) {
      const year = clean.match(/\s(20\d{2})$/);
      if (year && clean.length > year[0].length + 2) { groupPeriod = year[1]; clean = clean.slice(0, year.index).trim(); }
    }
    if (clean.length < 2) { pendingTitle = ''; pendingIndex = -1; return false; }
    current = { title: clean, notes: [], ...(groupPeriod ? { period: groupPeriod } : {}) };
    groups.push(current);
    pendingTitle = '';
    pendingIndex = -1;
    return true;
  };
  const flushPending = period => {
    if (!pendingTitle) return;
    const ok = pushGroup(pendingTitle, period);
    if (ok && pendingIndex >= 0) consumed?.add(pendingIndex);
  };
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (bullet.test(line)) {
      // 前面已有「无日期标题」时，先把它单独成组，避免要点挂到上一条经历
      if (pendingTitle) flushPending();
      if (current) { current.notes.push(line); consumed?.add(index); }
      continue;
    }
    const date = datedLine(line);
    if (date && date.title) {
      const before = groups.length;
      const awards = splitAwardTitle(date.title);
      if (awards) { for (const part of awards) pushGroup(part, date.period); }
      else pushGroup(date.title, date.period);
      if (groups.length > before) consumed?.add(index);
      continue;
    }
    if (date && !date.title) {
      // 纯日期行：简历常见「标题一行、日期下一行」，优先作为上一行标题的日期
      if (pendingTitle) flushPending(date.period);
      else if (current && !current.period) current.period = date.period;
      consumed?.add(index);
      continue;
    }
    if (/^20\d{2}$/.test(line.trim())) {
      // 单独年份行（如「2026」）
      if (pendingTitle) flushPending(line.trim());
      else if (current && !current.period) current.period = line.trim();
      consumed?.add(index);
      continue;
    }
    const labelled = line.match(/^(?:项目|比赛|竞赛)(?:名称)?\s*[：:]\s*(.+)$/)?.[1];
    if (labelled && (!current || pendingTitle)) { pushGroup(labelled); consumed?.add(index); continue; }
    // 短句且无句读时：带年份、下一行是纯日期行、或尚无当前条目才视为标题候选；
    // 否则更可能是 Word 段落式的要点（无项目符号），归入当前条目
    if (line.length <= 80 && !/[，,。；;．.!?！？]/.test(line)) {
      const nextDate = index + 1 < lines.length ? datedLine(lines[index + 1]) : null;
      if (!current || /\b20\d{2}\b/.test(line) || (nextDate && !nextDate.title)) { pendingTitle = line; pendingIndex = index; }
      else { pushNote(current, line, merge); consumed?.add(index); }
      continue;
    }
    if (pendingTitle) flushPending();
    if (current) { pushNote(current, line, merge); consumed?.add(index); }
    else { pendingTitle = line; pendingIndex = index; }
  }
  if (pendingTitle) flushPending();
  return groups.map(item => ({ title: item.title, ...(item.period ? { period: item.period } : {}), notes: clipText(item.notes.join('\n'), 4000) })).slice(0, 60);
}

function groupedEducation(lines, merge = true, consumed = null) {
  const entries = [];
  let date = '';
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const item = datedLine(line);
    if (item && !item.title) {
      date = item.period;
      consumed?.add(index);
      continue;
    }
    const text = item?.title || line.replace(bullet, '').trim();
    const school = /^(.{2,48}?(?:大学|学院|学校|University|College|Institute|School))(?=\s|[，,、｜|（(]|$)\s*/i.exec(text);
    if (school) {
      entries.push({ school: school[1], period: item?.period || date,
        details: clipText(text.slice(school[0].length).replace(/^[，,、｜|·]\s*/, ''), 800), firstDetail: true });
      date = '';
      consumed?.add(index);
    } else if (entries.length && entries.at(-1).details.length + text.length < 800) {
      const entry = entries.at(-1);
      if (!entry.details) entry.details = text;
      // 换行折断的句子直接接回上一段；新的字段行（如「核心课程:」）才用分隔符
      else if (merge && !entry.firstDetail && !closedSentence.test(entry.details) && !/^[^:：]{1,24}[:：]/.test(text)) entry.details = joinWrapped(entry.details, text);
      else entry.details += ' · ' + text;
      entry.firstDetail = false;
      consumed?.add(index);
    }
  }
  return entries.slice(0, 12).map(({ firstDetail, ...entry }) => entry);
}

function groupedBullets(lines, merge = true, consumed = null) {
  const entries = [];
  let bulleted = false;
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    if (bullet.test(line)) {
      bulleted = true;
      entries.push(line.replace(bullet, '').trim());
      consumed?.add(index);
    } else if (merge && bulleted && entries.length) {
      entries[entries.length - 1] = joinWrapped(entries[entries.length - 1], line);
      consumed?.add(index);
    } else {
      entries.push(line);
      consumed?.add(index);
    }
  }
  return entries.filter(Boolean).slice(0, 12).map(item => clipText(item, 1200));
}

// 校园 / 学生组织类关键词：即使简历把学生会经历写在「项目经历」等板块下，也归到校园活动
const campusHint = /(?:学生会|研究生会|学生社团|社团联合会|社联|社团|协会|团委|团总支|团支部|党支部|党总支|班委|班委会|班长|团支书|学习委员|宣传委员|组织委员|生活委员|体育委员|文艺委员|学生助理|辅导员助理|助管|导生|迎新|支教|志愿服务|青年志愿者|志愿者|红十字会|艺术团|礼仪队|主持队|广播站|辩论队|记者团|校友会|校园大使|学生代表|学代会|自管会|朋辈|学生工作)/;

export function parseResumeText(text, { mergeWrapped = true } = {}) {
  const lines = String(text || '').split(/\r?\n/).map(cleanPdfLine).filter(Boolean);
  const blocks = { header: [], education: [], projects: [], competitions: [], internships: [], campus: [], skills: [], other: [], ignored: [] };
  // 「其他」类板块按标题分段保留（如 游戏经历 / 获奖情况），避免整块内容被丢弃
  const otherBlocks = [];
  const ignoredHeadings = [];
  let current = 'header';
  let currentOther = null;
  for (const line of lines) {
    if (isIgnoredHeading(line)) {
      current = 'ignored';
      currentOther = null;
      ignoredHeadings.push(line.replace(/\s+/g, ' ').trim());
      continue;
    }
    const heading = sectionType(line);
    if (heading) {
      current = heading;
      currentOther = heading === 'other' ? { heading: line.replace(/\s+/g, ' ').trim(), lines: [] } : null;
      if (currentOther) otherBlocks.push(currentOther);
      continue;
    }
    if (current === 'ignored') {
      blocks.ignored.push(line);
      continue;
    }
    if (current === 'other' && currentOther) {
      currentOther.lines.push(line);
      blocks.other.push(line);
    } else {
      blocks[current].push(line);
    }
  }
  const heading = blocks.header.slice(0, 12);
  const identity = heading.find(line => /^姓名\s*[：:]/.test(line))?.match(/^姓名\s*[：:]\s*([^\s|｜]+)/)?.[1] ||
    heading.slice(0, 3).find(line => !/^(?:个人简历|求职简历|简历|curriculum vitae)$/i.test(line) &&
      (/^[\p{Script=Han}·\s]{2,6}$/u.test(line) ||
        /^\p{Script=Han}{2,4}\s*[A-Za-z·.\s]{2,40}$/u.test(line) ||
        /^[A-Za-z][A-Za-z.'-]+(?:\s+[A-Za-z][A-Za-z.'-]+){1,4}$/.test(line))) || '';
  // 中英混排姓名（如「郭芷萱GUO ZHIXUAN」）取中文部分；纯中文姓名最长保留 6 字
  const name = identity.match(/^(\p{Script=Han}{2,6})(?=$|[^\p{Script=Han}])/u)?.[1]
    || (/^\p{Script=Han}(?:\s*\p{Script=Han})+$/u.test(identity) ? identity.replace(/\s+/g, '') : identity);
  const header = heading.join('\n');
  const phones = (header.match(mobilePattern) || []).map(phone => phone.replace(/[\s-]/g, ''));
  const mail = header.match(emailPattern) || [];
  const competitionHint = /(?:竞赛|大赛|挑战赛|数模|建模|APMCM|杯|cup|competition|award|prize|honorable|finalist|contest)/i;
  const strongCompetitionHint = /(?:竞赛|大赛|挑战赛|数模|APMCM|competition|contest)/i;
  // 岗位类关键词：实习/实践板块里「数据建模实习生」「建模助理」这类标题虽含「建模」「杯」等词，
  // 但显然是岗位而非比赛（内测反馈：实习被误分到竞赛）；只有「竞赛 / 大赛」等强信号才改判比赛
  const internshipRoleHint = /(?:实习生|实习|兼职|\bintern(?:ship)?\b|助理|专员|工程师|分析师|研究员|顾问|经理|总监|主管|干事|部员|助教|讲师|助管|trainee|assistant|analyst|engineer|developer|designer|manager|specialist|coordinator|officer|consultant)/i;
  // 逐条判定类型：标题像比赛/竞赛（杯、大赛、竞赛等）优先归为比赛经历——
  // 例如「工行杯 / 国元证券·CFA深圳协会商业策划大赛」虽含「协会」也不能算校园活动；
  // 岗位类标题（含实习/助理/工程师等，且非强比赛信号）保持实习，不因「建模」「杯」等词被改判成比赛；
  // 其余带校园/学生组织关键词的归为 campus（校园经历）；再其余保持所在板块的默认类型
  const classify = (item, fallback) => {
    const title = String(item?.title || '');
    const strongCompetition = strongCompetitionHint.test(title);
    const jobLike = !strongCompetition && internshipRoleHint.test(title);
    if (fallback !== 'competition' && !jobLike && competitionHint.test(title)) return 'competition';
    if (fallback === 'project' && jobLike && /(?:实习|兼职|\bintern)/i.test(title)) return 'internship';
    if (fallback !== 'competition' && campusHint.test(title)) return 'campus';
    if (fallback === 'other' && campusHint.test(String(item?.notes || ''))) return 'campus';
    return fallback;
  };
  // 覆盖率审计：记录每个板块中被哪些行真正用掉，没用到的行放进 unassigned 交给用户处理
  const unassigned = [];
  const addUnassigned = (blockLines, consumed, section) => {
    for (let i = 0; i < blockLines.length; i++) {
      if (!consumed.has(i) && blockLines[i].trim()) unassigned.push({ text: blockLines[i], section });
    }
  };
  const mapped = (blockLines, fallback, consumed, section) => {
    const items = groupedProjects(blockLines, mergeWrapped, consumed)
      .map(item => enrichResumeItem({ ...item, type: classify(item, fallback) }));
    addUnassigned(blockLines, consumed, section);
    return items;
  };
  const otherItems = [];
  for (const block of otherBlocks) {
    const label = block.heading.replace(/\s*[A-Za-z&＆|｜·].*$/, '').replace(/[：:]$/, '').trim() || block.heading;
    // 首行是要点符号（PDF 换行会让后续续行看起来像标题）时整段按要点列表处理，不拆条目
    const bulletList = block.lines.length > 0 && bullet.test(block.lines[0]);
    const consumed = new Set();
    // 「其他信息 / 个人信息」类要点（荣誉、证书、语言等级、兴趣、特质）作为「个人形象」进入经历库
    if (bulletList && /(?:其他信息|个人信息|个人概况|个人总结|个人简介|自我评价|附加信息|其他)$/.test(label)) {
      const notes = clipText(block.lines.map(line => line.replace(bullet, '').trim()).filter(Boolean).join('\n'), 4000);
      if (notes) {
        otherItems.push({ title: '个人形象', notes, type: 'other' });
        block.lines.forEach((_, i) => consumed.add(i));
        addUnassigned(block.lines, consumed, label);
        continue;
      }
    }
    if (!bulletList) {
      const groups = groupedProjects(block.lines, mergeWrapped, consumed);
      if (groups.length) {
        for (const item of groups) {
          const fallback = /奖|荣誉|冠军|亚军|季军/.test(item.title || '') ? 'competition' : 'other';
          otherItems.push(enrichResumeItem({ ...item, type: classify(item, fallback) }));
        }
        addUnassigned(block.lines, consumed, label);
        continue;
      }
    }
    // 纯要点式段落（如「游戏经历」）：整段作为一条经历保留，不再丢弃
    if (block.lines.length && /(?:经历|经验|活动|爱好)$/.test(label)) {
      const notes = clipText(block.lines.map(line => line.replace(bullet, '').trim()).filter(Boolean).join('\n'), 4000);
      if (notes) {
        otherItems.push({ title: label.slice(0, 60), notes, type: classify({ title: label, notes }, 'other') });
        block.lines.forEach((_, i) => consumed.add(i));
      }
    }
    addUnassigned(block.lines, consumed, label);
  }
  const eduConsumed = new Set();
  const education = groupedEducation(blocks.education, mergeWrapped, eduConsumed);
  addUnassigned(blocks.education, eduConsumed, '教育背景');
  const skillsConsumed = new Set();
  const skills = groupedBullets(blocks.skills, mergeWrapped, skillsConsumed);
  addUnassigned(blocks.skills, skillsConsumed, '技能');
  const campusBulletsConsumed = new Set();
  const campus = groupedBullets(blocks.campus, mergeWrapped, campusBulletsConsumed);
  const projConsumed = new Set();
  const internConsumed = new Set();
  const compConsumed = new Set();
  const campusProjectConsumed = new Set();
  const projects = [
    ...mapped(blocks.projects, 'project', projConsumed, '项目经历'),
    ...mapped(blocks.internships, 'internship', internConsumed, '实习/实践经历'),
    ...mapped(blocks.competitions, 'competition', compConsumed, '比赛经历'),
  ];
  const campusMapped = mapped(blocks.campus, 'campus', campusProjectConsumed, '校园活动');
  // campus 板块同时被「校园活动列表」与「经历条目」使用，两边用掉的行都算已归类
  const campusAllConsumed = new Set([...campusBulletsConsumed, ...campusProjectConsumed]);
  const campusRows = unassigned.filter(item => item.section === '校园活动');
  const campusUnassigned = [];
  for (let i = 0; i < blocks.campus.length; i++) {
    if (!campusAllConsumed.has(i) && blocks.campus[i].trim()) campusUnassigned.push({ text: blocks.campus[i], section: '校园活动' });
  }
  // 去掉「校园活动」提前写入的重复项，换成按并集计算的版本
  for (const row of campusRows) {
    const idx = unassigned.indexOf(row);
    if (idx >= 0) unassigned.splice(idx, 1);
  }
  unassigned.push(...campusUnassigned);
  const rawTextFull = lines.join('\n');
  const ignoredLines = blocks.ignored.length;
  const coverage = {
    linesTotal: lines.length,
    linesMapped: Math.max(0, lines.length - unassigned.length - ignoredLines),
    ignoredLines,
    ignoredSections: [...new Set(ignoredHeadings)].slice(0, 8),
    unassignedLines: unassigned.length,
    unassigned: unassigned.slice(0, 80),
    truncated: rawTextFull.length > 20000 || unassigned.length > 80 || lines.length > 400,
  };
  return {
    readable: lines.length > 0,
    rawText: rawTextFull.slice(0, 20000),
    basics: { name,
      contact: [...new Set([...phones.slice(0, 1), ...mail.slice(0, 1)])].join(' · '), education,
      campus, skills },
    projects: [
      ...projects.flatMap(splitCombinedCompetition),
      ...campusMapped.flatMap(splitCombinedCompetition),
      ...otherItems,
    ].map(item => {
      const outcomes = extractResumeOutcomes(item.notes);
      return { ...item, ...(outcomes.length ? { outcomes } : {}) };
    }),
    coverage,
  };
}
