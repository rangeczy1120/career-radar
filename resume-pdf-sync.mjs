const educationHeading = /^(?:教育(?:背景|经历|与课程|情况)?|学业背景|education(?:albackground)?)[：:]?$/i;
const projectHeading = /^(?:(?:项目|科研项目|课程项目|技术项目)(?:经历|经验)?|项目(?:与|及|和|[／/])?(?:竞赛|比赛|实习|实践|校园|科研)(?:经历|经验)?|(?:研究|实践|科研)(?:与|及|和|[／/])(?:实习|实践|研究|科研)(?:经历|经验)|(?:研究|实践|实训)(?:经历|经验)|科研经历|projects?|projectexperience|researchprojects)[：:]?$/i;
const competitionHeading = /^(?:(?:比赛|竞赛|参赛)(?:经历|经验)?|competitions?|competitionexperience)[：:]?$/i;
const internshipHeading = /^(?:(?:实习|工作|社会实践)(?:经历|经验)?|internships?|internship(?:experience)?|workexperience)[：:]?$/i;
const campusHeading = /^(?:(?:校园|组织|社团|学工|学生工作|志愿服务)(?:经历|活动|经验)?|学工[／/与及]校园活动|课外活动|activities)[：:]?$/i;
const skillsHeading = /^(?:(?:专业|技术|个人)?技[能巧](?:(?:与|及|和|[、／/])?证书)?|资格证书|skills|certifications)[：:]?$/i;
const otherHeading = /^(?:(?:比赛|竞赛|实习|工作|校园|组织|社会实践|志愿服务|活动|培训|游戏|兴趣|爱好|特长)(?:经历|经验|爱好)?|(?:专业|技术|个人)?技能(?:与证书|及证书|证书)?|其他(?:信息)?|资格证书|个人(?:简介|总结|兴趣|爱好)|所获荣誉|获奖情况|(?:work|professional|internship)experience|activities|skills|awards|certifications)[：:]?$/i;
const month = '20\\d{2}\\s*[.年/\\-]\\s*(?:1[0-2]|0?[1-9])(?:月)?';
const datePrefix = new RegExp('^(' + month + '(?:\\s*(?:[-—–~～]|至)\\s*(?:' + month + '|至今|今|Present))?)\\s*', 'i');
const dateEnd = new RegExp('(?:\\s+|[（(])(' + month + '(?:\\s*(?:[-—–~～]|至)\\s*(?:' + month + '|至今|今|Present))?)[）)]?$', 'i');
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
    .replace(/([A-Za-z])\s+-\s+(\d)/g, '$1-$2');
  if (puaBullet.test(line)) line = '• ' + line.replace(puaBullet, '').trim();
  return line.replace(strayPua, '').replace(/\s+/g, ' ').trim();
}

function sectionType(line) {
  // 兼容「教育背景 EDUCATION」「项目与竞赛经历 PROJECTS & COMPETITIONS」等中英混排标题
  const label = line.replace(/\s+/g, '').replace(/[A-Za-z&＆·|｜].*$/, '');
  if (educationHeading.test(label)) return 'education';
  if (projectHeading.test(label)) return 'projects';
  if (competitionHeading.test(label)) return 'competitions';
  if (internshipHeading.test(label)) return 'internships';
  if (campusHeading.test(label)) return 'campus';
  if (skillsHeading.test(label)) return 'skills';
  if (otherHeading.test(label)) return 'other';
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
const cjkChar = /[\u3400-\u9FFF\uF900-\uFAFF]/;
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

function groupedProjects(lines, merge = true) {
  const groups = [];
  let current = null;
  let pendingTitle = '';
  const pushGroup = (title, period) => {
    const clean = String(title || '').trim().slice(0, 120);
    if (clean.length < 2) { pendingTitle = ''; return; }
    current = { title: clean, notes: [], ...(period ? { period } : {}) };
    groups.push(current);
    pendingTitle = '';
  };
  for (const line of lines) {
    if (bullet.test(line)) {
      if (!current && pendingTitle) pushGroup(pendingTitle);
      if (current) current.notes.push(line);
      continue;
    }
    const date = datedLine(line);
    if (date && date.title) { pushGroup(date.title, date.period); continue; }
    if (date && !date.title) {
      // 纯日期行：简历常见「标题一行、日期下一行」，优先作为上一行标题的日期
      if (pendingTitle) pushGroup(pendingTitle, date.period);
      else if (current && !current.period) current.period = date.period;
      continue;
    }
    if (/^20\d{2}$/.test(line.trim())) {
      // 单独年份行（如「2026」）
      if (pendingTitle) pushGroup(pendingTitle, line.trim());
      else if (current && !current.period) current.period = line.trim();
      continue;
    }
    const labelled = line.match(/^(?:项目|比赛|竞赛)(?:名称)?\s*[：:]\s*(.+)$/)?.[1];
    if (labelled && (!current || pendingTitle)) { pushGroup(labelled); continue; }
    // 短句且无句读的行视为标题候选（等待下一行日期或 bullet）；其余进入当前条目备注
    if (line.length <= 80 && !/[，,。；;]/.test(line)) { pendingTitle = line; continue; }
    if (!current && pendingTitle) pushGroup(pendingTitle);
    if (current) pushNote(current, line, merge);
    else pendingTitle = line;
  }
  if (!current && pendingTitle) pushGroup(pendingTitle);
  return groups.map(item => ({ title: item.title, ...(item.period ? { period: item.period } : {}), notes: clipText(item.notes.join('\n'), 1200) })).slice(0, 24);
}

function groupedEducation(lines, merge = true) {
  const entries = [];
  let date = '';
  for (const line of lines) {
    const item = datedLine(line);
    if (item && !item.title) {
      date = item.period;
      continue;
    }
    const text = item?.title || line.replace(bullet, '').trim();
    const school = /^(.{2,48}?(?:大学|学院|学校|University|College|Institute|School))(?=\s|[，,、｜|（(]|$)\s*/i.exec(text);
    if (school) {
      entries.push({ school: school[1], period: item?.period || date,
        details: clipText(text.slice(school[0].length).replace(/^[，,、｜|·]\s*/, ''), 220), firstDetail: true });
      date = '';
    } else if (entries.length && entries.at(-1).details.length + text.length < 220) {
      const entry = entries.at(-1);
      if (!entry.details) entry.details = text;
      // 换行折断的句子直接接回上一段；新的字段行（如「核心课程:」）才用分隔符
      else if (merge && !entry.firstDetail && !closedSentence.test(entry.details) && !/^[^:：]{1,10}[:：]/.test(text)) entry.details = joinWrapped(entry.details, text);
      else entry.details += ' · ' + text;
      entry.firstDetail = false;
    }
  }
  return entries.slice(0, 5).map(({ firstDetail, ...entry }) => entry);
}

function groupedBullets(lines, merge = true) {
  const entries = [];
  let bulleted = false;
  for (const line of lines) {
    if (bullet.test(line)) {
      bulleted = true;
      entries.push(line.replace(bullet, '').trim());
    } else if (merge && bulleted && entries.length) {
      entries[entries.length - 1] = joinWrapped(entries[entries.length - 1], line);
    } else {
      entries.push(line);
    }
  }
  return entries.filter(Boolean).slice(0, 6).map(item => clipText(item, 450));
}

export function parseResumeText(text, { mergeWrapped = true } = {}) {
  const lines = String(text || '').split(/\r?\n/).map(cleanPdfLine).filter(Boolean);
  const blocks = { header: [], education: [], projects: [], competitions: [], internships: [], campus: [], skills: [], other: [] };
  let current = 'header';
  for (const line of lines) {
    const heading = sectionType(line);
    if (heading) current = heading;
    else blocks[current].push(line);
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
  const competitionHint = /(?:竞赛|大赛|挑战赛|数模|建模|APMCM|杯)/i;
  return {
    readable: lines.length > 0,
    rawText: lines.join('\n').slice(0, 7800),
    basics: { name,
      contact: [...new Set([...phones.slice(0, 1), ...mail.slice(0, 1)])].join(' · '), education: groupedEducation(blocks.education, mergeWrapped),
      campus: groupedBullets(blocks.campus, mergeWrapped), skills: groupedBullets(blocks.skills, mergeWrapped) },
    projects: [
      ...groupedProjects(blocks.projects, mergeWrapped).map(item => competitionHint.test(item.title) ? { ...item, type: 'competition' } : item),
      ...groupedProjects(blocks.internships, mergeWrapped).map(item => ({ ...item, type: 'internship' })),
      ...groupedProjects(blocks.competitions, mergeWrapped).map(item => ({ ...item, type: 'competition' })),
    ],
  };
}
