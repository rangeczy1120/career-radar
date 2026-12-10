const educationHeading = /^(?:教育(?:背景|经历|与课程|情况)?|学业背景|education(?:albackground)?)[：:]?$/i;
const projectHeading = /^(?:(?:项目|科研项目|课程项目|技术项目)(?:经历|经验)?|科研经历|projects?|projectexperience|researchprojects)[：:]?$/i;
const competitionHeading = /^(?:(?:比赛|竞赛|参赛)(?:经历|经验)?|competitions?|competitionexperience)[：:]?$/i;
const campusHeading = /^(?:(?:校园|组织|社团|学工|学生工作|志愿服务)(?:经历|活动|经验)?|学工[／/与及]校园活动|课外活动|activities)[：:]?$/i;
const skillsHeading = /^(?:(?:专业|技术|个人)?技[能巧](?:(?:与|及|和|[、／/])?证书)?|资格证书|skills|certifications)[：:]?$/i;
const otherHeading = /^(?:(?:比赛|竞赛|实习|工作|校园|组织|社会实践|志愿服务|活动|培训)(?:经历|经验)?|(?:专业|技术|个人)?技能(?:与证书|及证书|证书)?|其他(?:信息)?|资格证书|个人(?:简介|总结)|所获荣誉|获奖情况|(?:work|professional|internship)experience|activities|skills|awards|certifications)[：:]?$/i;
const month = '20\\d{2}\\s*[.年/\\-]\\s*(?:1[0-2]|0?[1-9])(?:月)?';
const datePrefix = new RegExp('^(' + month + '(?:\\s*(?:[-—–~～]|至)\\s*(?:' + month + '|至今|今|Present))?)\\s*', 'i');
const dateEnd = new RegExp('(?:\\s+|[（(])(' + month + '(?:\\s*(?:[-—–~～]|至)\\s*(?:' + month + '|至今|今|Present))?)[）)]?$', 'i');
const puaBullet = /^[\uE000-\uF8FF\u25A0-\u25FF\u2022\u2023\u25E6\u2043\u2219]+\s*/u;
const strayPua = /[\uE000-\uF8FF]/gu;
const bullet = /^(?:[•●▪▸◆·]|[-–—*]\s)/;
const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig;
const mobilePattern = /(?<!\d)(?:(?:\+?86)[\s-]*)?1[3-9](?:[\s-]*\d){9}(?!\d)/g;

export function cleanPdfLine(raw) {
  let line = String(raw || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, '')
    .replace(/\u00A0/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  if (puaBullet.test(line)) line = '• ' + line.replace(puaBullet, '').trim();
  return line.replace(strayPua, '').replace(/\s+/g, ' ').trim();
}

function sectionType(line) {
  const label = line.replace(/\s+/g, '');
  if (educationHeading.test(label)) return 'education';
  if (projectHeading.test(label)) return 'projects';
  if (competitionHeading.test(label)) return 'competitions';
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

function groupedProjects(lines) {
  const groups = [];
  let current;
  let unassignedDate = '';
  for (const line of lines) {
    if (bullet.test(line)) {
      if (current) current.notes.push(line);
      continue;
    }
    const date = datedLine(line);
    if (date && !date.title) {
      unassignedDate = date.period;
      continue;
    }
    const labelled = line.match(/^(?:项目|比赛|竞赛)(?:名称)?\s*[：:]\s*(.+)$/)?.[1];
    const title = date?.title || labelled || ((!current || unassignedDate) && line.length <= 105 ? line : '');
    if (title) {
      unassignedDate = '';
      if (title.length > 120) continue;
      current = { title, notes: [] };
      groups.push(current);
    } else if (current) current.notes.push(line);
  }
  return groups.map(item => ({ title: item.title, notes: item.notes.join('\n').slice(0, 1200) })).slice(0, 24);
}

function groupedEducation(lines) {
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
        details: text.slice(school[0].length).replace(/^[，,、｜|]\s*/, '').slice(0, 220) });
      date = '';
    } else if (entries.length && entries.at(-1).details.length + text.length < 220) {
      const entry = entries.at(-1);
      entry.details = [entry.details, text].filter(Boolean).join(' · ');
    }
  }
  return entries.slice(0, 5);
}

function groupedBullets(lines) {
  const entries = [];
  let bulleted = false;
  for (const line of lines) {
    if (bullet.test(line)) {
      bulleted = true;
      entries.push(line.replace(bullet, '').trim());
    } else if (bulleted && entries.length) {
      entries[entries.length - 1] += ' ' + line;
    } else {
      entries.push(line);
    }
  }
  return entries.filter(Boolean).slice(0, 6).map(item => item.slice(0, 450));
}

export function parseResumeText(text) {
  const lines = String(text || '').split(/\r?\n/).map(cleanPdfLine).filter(Boolean);
  const blocks = { header: [], education: [], projects: [], competitions: [], campus: [], skills: [], other: [] };
  let current = 'header';
  for (const line of lines) {
    const heading = sectionType(line);
    if (heading) current = heading;
    else blocks[current].push(line);
  }
  const heading = blocks.header.slice(0, 12);
  const identity = heading.find(line => /^姓名\s*[：:]/.test(line))?.match(/^姓名\s*[：:]\s*([^\s|｜]+)/)?.[1] ||
    heading.slice(0, 3).find(line => !/^(?:个人简历|求职简历|简历|curriculum vitae)$/i.test(line) &&
      (/^[\p{Script=Han}·\s]{2,6}$/u.test(line) || /^[A-Za-z][A-Za-z.'-]+(?:\s+[A-Za-z][A-Za-z.'-]+){1,4}$/.test(line))) || '';
  const header = heading.join('\n');
  const phones = (header.match(mobilePattern) || []).map(phone => phone.replace(/[\s-]/g, ''));
  const mail = header.match(emailPattern) || [];
  return {
    readable: lines.length > 0,
    rawText: lines.join('\n').slice(0, 7800),
    basics: { name: /^\p{Script=Han}(?:\s*\p{Script=Han})+$/u.test(identity) ? identity.replace(/\s+/g, '') : identity,
      contact: [...new Set([...phones.slice(0, 1), ...mail.slice(0, 1)])].join(' · '), education: groupedEducation(blocks.education),
      campus: groupedBullets(blocks.campus), skills: groupedBullets(blocks.skills) },
    projects: [...groupedProjects(blocks.projects),
      ...groupedProjects(blocks.competitions).map(item => ({ ...item, type: 'competition' }))],
  };
}
