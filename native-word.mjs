import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { strFromU8, strToU8, zipSync } from './fflate.mjs';
import { readWordArchive, TemplateError } from './word-template.mjs';
import { splitResumePoint } from './resume-point.mjs';

const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const xmlNs = 'http://www.w3.org/XML/1998/namespace';
const mainPart = 'word/document.xml';
const sections = /^(?:个人简历|求职简历|教育(?:背景|经历|情况|与课程)?|工作(?:经历|经验)|实习(?:经历|经验)|学工[／/与及]校园活动|学生工作|(?:科研|项目|培训|社会实践|实践|志愿服务|志愿者|校园|比赛|竞赛|活动|课外活动|研究|社团|任职)(?:经历|经验)?|(?:专业|个人|相关|技术|语言|职业|其他|核心)?技能(?:(?:与|及)证书)?|(?:荣誉|所获荣誉|荣誉奖项|奖项|获奖情况|证书|技能证书|资质|自我评价|个人总结|个人简介|职业概述|个人优势|其他(?:信息)?)|education|(?:internship|work|project|research|competition) (?:experience|projects)|experience|projects|activities|skills|awards|certifications|summary|profile)[:：]?$/i;
const checkedContent = text => String(text ?? '')
  .normalize('NFKC')
  .replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, '')
  .replace(/\u00A0/g, ' ')
  .replace(/[\uE000-\uF8FF]/gu, '')
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
  .replace(/\r\n?/g, '\n');
const list = (element, name) => Array.from(element.getElementsByTagNameNS(ns, name));
const contactLabel = /邮箱|电话|手机|联系方式|e-?mail|phone|contact|[\w.+-]+@[\w.-]+\./i;
const contactParts = /^((?:电话|手机|Phone|Tel)[:：]\s*)(.*?)(\s*[|｜]\s*(?:邮箱|Email|E-mail)[:：]\s*)(.*)$/i;

function owned(element, paragraph) {
  let current = element.parentNode;
  while (current && !(current.namespaceURI === ns && current.localName === 'p')) current = current.parentNode;
  return current === paragraph;
}

function parseWord(archive) {
  const reports = [];
  const docs = new Map();
  const rows = [];
  let id = 0;
  let position = 0;
  let section = '';
  for (const part of [mainPart, ...archive.parts.filter(path => path !== mainPart)]) {
    const doc = new DOMParser({ onError() { throw new Error('invalid XML'); } })
      .parseFromString(strFromU8(archive.files[part]), 'application/xml');
    if (doc.documentElement?.namespaceURI !== ns) throw new Error('invalid Word namespace');
    docs.set(part, doc);
    for (const p of list(doc, 'p')) {
      const flow = list(p, '*').filter(node => owned(node, p) && (
        node.localName === 't' || (node.localName === 'tab' && node.parentNode.localName === 'r')));
      let raw = '';
      const runs = flow.map(node => {
        const start = raw.length;
        raw += node.localName === 'tab' ? '\t' : node.textContent || '';
        return { node, start, end: raw.length, value: node.textContent || '' };
      }).filter(run => run.node.localName === 't');
      const text = raw.trim().replace(/\s+/g, ' ');
      if (!text || flow.length === 0) continue;
      const columns = [...raw.matchAll(/(?:[^\t ]| {1,2}(?! ))+/g)]
        .map(match => ({ start: match.index + match[0].search(/\S/), end: match.index + match[0].trimEnd().length }))
        .filter(({ start, end }) => start >= 0 && end > start && raw.slice(start, end).trim());
      if (!columns.length) continue;
      const inMain = part === mainPart;
      const rowNumber = inMain ? ++position : 0;
      const style = list(p, 'pStyle').find(node => owned(node, p))?.getAttributeNS(ns, 'val') || '';
      let kind = 'content';
      if ((rowNumber < 6 || !inMain) && contactLabel.test(text)) kind = 'contact';
      else if (list(p, 'instrText').some(node => owned(node, p)) || list(p, 'fldSimple').some(node => owned(node, p))) kind = 'fixed';
      else if (text.length < 48 && (sections.test(text) || /^heading[1-9]$|^标题[1-9]$/i.test(style))) kind = 'heading';
      else if (rowNumber > 0 && rowNumber < 6 && /^(?:求职意向|目标岗位|应聘岗位)/.test(text)) kind = 'target';
      else if (rowNumber === 1 && text.length <= 28 && !/[:：\d]/.test(text)) kind = 'name';
      const row = { id: 'p' + ++id, p, part, kind, text, raw, columns, runs };
      if (kind === 'contact') {
        const match = raw.match(contactParts);
        if (match) {
          const [, phoneLabel, phone, emailLabel, email] = match;
          const emailStart = phoneLabel.length + phone.length + emailLabel.length;
          row.contactColumns = [
            { start: phoneLabel.length, end: phoneLabel.length + phone.length },
            { start: emailStart, end: emailStart + email.length },
          ];
        }
      }
      if (kind === 'heading' && inMain) section = text;
      row.section = inMain ? section : part.includes('header') ? '页眉' : '页脚';
      rows.push(row);
      if (kind === 'content') {
        reports.push({
          id: row.id, section: row.section, style, sample: text.slice(0, 220),
          columns: columns.map(({ start, end }) => raw.slice(start, end).trim().slice(0, 90)),
        });
      }
    }
  }
  if (!reports.length) throw new TemplateError('这份模板没有可填入正文的文字段落。');
  if (reports.length > 220) throw new TemplateError('模板段落过多，请使用一份简历模板。');
  return { rows, docs, reports };
}

function native(bytes) {
  try {
    const archive = readWordArchive(bytes);
    return { archive, ...parseWord(archive) };
  } catch (error) {
    if (error instanceof TemplateError) throw error;
    throw new TemplateError('Word 正文无法读取，请在 Word 中另存为标准 .docx。');
  }
}

export function outlineNativeWord(bytes) {
  const { reports, rows } = native(bytes);
  return {
    slots: reports,
    fields: [...new Set(rows.filter(row => ['name', 'contact', 'target'].includes(row.kind)).map(row => row.kind))],
  };
}

function replaceSpans(row, values) {
  const runs = row.runs.map(run => ({ ...run }));
  for (let i = row.columns.length - 1; i >= 0; i--) {
    const { start, end } = row.columns[i];
    let inserted = false;
    for (const run of runs) {
      if (run.end <= start || run.start >= end) continue;
      const from = Math.max(0, start - run.start);
      const until = Math.min(run.end - run.start, end - run.start);
      run.value = run.value.slice(0, from) + (inserted ? '' : checkedContent(values[i] || '')) + run.value.slice(until);
      inserted = true;
    }
  }
  for (const { node, value } of runs) {
    const [first, ...rest] = value.split(/([\n\t])/);
    node.textContent = first;
    node.setAttributeNS(xmlNs, 'xml:space', 'preserve');
    let reference = node;
    const doc = node.ownerDocument;
    for (let i = 0; i < rest.length; i += 2) {
      const separator = doc.createElementNS(ns, rest[i] === '\t' ? 'w:tab' : 'w:br');
      const next = doc.createElementNS(ns, 'w:t');
      next.setAttributeNS(xmlNs, 'xml:space', 'preserve');
      next.textContent = rest[i + 1];
      node.parentNode.insertBefore(separator, reference.nextSibling);
      node.parentNode.insertBefore(next, separator.nextSibling);
      reference = next;
    }
  }
}

function clearUnused(row, omittedBookmarks) {
  const p = row.p;
  const protectedContent = ['sectPr', 'drawing', 'pict', 'object', 'commentRangeStart', 'commentRangeEnd']
    .some(tag => list(p, tag).length > 0);
  if (p.parentNode?.localName === 'body' && !protectedContent) {
    for (const tag of ['bookmarkStart', 'bookmarkEnd']) {
      for (const bookmark of list(p, tag)) omittedBookmarks.add(bookmark.getAttributeNS(ns, 'id'));
    }
    p.parentNode.removeChild(p);
    return;
  }
  for (const run of row.runs) run.node.textContent = '';
  for (const prop of list(p, 'numPr').filter(node => owned(node, p))) prop.parentNode.removeChild(prop);
}

function fillRow(row, values) {
  const { p, columns, raw } = row;
  const properties = list(p, 'pPr').find(node => node.parentNode === p);
  const doc = p.ownerDocument;
  const [section, extraSection] = list(doc, 'sectPr');
  const pageSize = section && list(section, 'pgSz')[0];
  const margins = section && list(section, 'pgMar')[0];
  const pageWidth = Number(pageSize?.getAttributeNS(ns, 'w')) -
    Number(margins?.getAttributeNS(ns, 'left')) - Number(margins?.getAttributeNS(ns, 'right'));
  const gaps = columns.slice(1).map((column, i) => ({ start: columns[i].end, end: column.start }));
  // Replace space-padded date rows with tab stops so longer content stays aligned.
  if (columns.length !== 3 || p.parentNode.localName !== 'body' || !properties || list(properties, 'tabs').length ||
      !pageSize || !margins || extraSection || !Number.isFinite(pageWidth) || pageWidth < 3000 ||
      !/(?:[12]\d{3}|至今|present)/i.test(raw.slice(columns[2].start, columns[2].end)) ||
      !gaps.every(gap => /^ {3,}$/.test(raw.slice(gap.start, gap.end)))) {
    replaceSpans(row, values);
    return;
  }
  const tabs = doc.createElementNS(ns, 'w:tabs');
  const firstTextWidth = Array.from(values[0] || '').reduce((width, char) => width + (char.charCodeAt(0) > 255 ? 235 : 125), 0);
  const leftStop = Math.round(Math.min(pageWidth * .58, Math.max(pageWidth * .22, firstTextWidth + 120)));
  for (const [alignment, position] of [['left', leftStop], ['right', pageWidth]]) {
    const tab = doc.createElementNS(ns, 'w:tab');
    tab.setAttributeNS(ns, 'w:val', alignment);
    tab.setAttributeNS(ns, 'w:pos', String(position));
    tabs.appendChild(tab);
  }
  const afterTabs = Array.from(properties.childNodes).find(node => /^(?:suppressAutoHyphens|kinsoku|wordWrap|overflowPunct|topLinePunct|autoSpaceDE|autoSpaceDN|bidi|adjustRightInd|snapToGrid|spacing|ind|contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)$/.test(node.localName));
  properties.insertBefore(tabs, afterTabs || null);
  replaceSpans({ ...row, columns: [columns[0], gaps[0], columns[1], gaps[1], columns[2],
    { start: columns[2].end, end: raw.length }] },
  [values[0], values[1] || values[2] ? '\t' : '', values[1], values[2] ? '\t' : '', values[2], '']);
}

function replaceContact(row, value) {
  const paragraph = row.p;
  for (const name of ['instrText', 'fldChar']) {
    for (const node of list(paragraph, name).filter(node => owned(node, paragraph))) node.parentNode.removeChild(node);
  }
  for (const name of ['fldSimple', 'hyperlink']) {
    for (const node of list(paragraph, name).filter(node => owned(node, paragraph))) {
      const parent = node.parentNode;
      while (node.firstChild) parent.insertBefore(node.firstChild, node);
      parent.removeChild(node);
    }
  }
  if (row.contactColumns && value) {
    const email = value.match(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/)?.[0] || '';
    const phone = value.replace(email, '').replace(/(?:电话|手机|邮箱|Phone|Tel|E-?mail)\s*[:：]/gi, '').replace(/[|｜]/g, '').trim();
    if (phone && email) {
      replaceSpans({ ...row, columns: row.contactColumns }, [phone, email]);
      return;
    }
  }
  replaceSpans(row, [value]);
}

export function fillNativeWord(bytes, entries, identity) {
  const { archive, rows, docs, reports } = native(bytes);
  const input = new Map();
  const available = new Map(reports.map(row => [row.id, row]));
  if (!Array.isArray(entries) || !entries.length) throw new TemplateError('请先生成并核对简历内容。');
  for (const entry of entries) {
    const slot = available.get(entry?.id);
    if (!slot || input.has(entry.id) || !Array.isArray(entry.values) ||
        entry.values.length > slot.columns.length || entry.values.some(value => typeof value !== 'string' || value.length > 1800)) {
      throw new TemplateError('简历草稿和模板段落不匹配，请重新生成。');
    }
    if (entry.values.some(value => value.trim())) input.set(entry.id, entry.values.map(value => value.trim()));
  }
  if (!input.size) throw new TemplateError('请保留至少一条需要导出的正文。');
  const used = new Set(rows.filter(row => input.has(row.id)).map(row => row.section));
  return finishWord(archive, docs, rows, identity, row => {
    if (row.kind === 'heading') return used.has(row.section);
    const values = input.get(row.id);
    if (!values) return false;
    fillRow(row, values);
    return true;
  });
}

const sectionAliases = new Map([
  ['教育背景', /教育|education/i],
  ['实习经历', /实习|工作|internship|work/i],
  ['项目经历', /项目|科研|研究|project|research/i],
  ['比赛经历', /比赛|竞赛|参赛|competition|contest/i],
  ['学工／校园活动', /校园|学工|学生工作|社团|志愿|活动|activities/i],
  ['技能与证书', /技能|证书|其他信息|skills|certifications/i],
  ['其他信息', /其他|简介|总结|summary|profile/i],
]);

function cloneRow(row, parent, before) {
  const p = row.p.cloneNode(true);
  for (const name of ['bookmarkStart', 'bookmarkEnd', 'commentRangeStart', 'commentRangeEnd', 'commentReference']) {
    for (const tag of list(p, name)) tag.parentNode.removeChild(tag);
  }
  for (const attribute of Array.from(p.attributes)) {
    if (/^(paraId|textId)$/.test(attribute.localName)) p.removeAttributeNode(attribute);
  }
  const words = list(p, 't').filter(node => owned(node, p));
  parent.insertBefore(p, before);
  return { ...row, p, runs: row.runs.map((run, index) => ({ ...run, node: words[index] })) };
}

function setBold(run, enabled) {
  const doc = run.ownerDocument;
  let props = Array.from(run.childNodes).find(node => node.localName === 'rPr');
  if (!props) {
    props = doc.createElementNS(ns, 'w:rPr');
    run.insertBefore(props, run.firstChild);
  }
  let bold = Array.from(props.childNodes).find(node => node.localName === 'b');
  if (!bold) {
    bold = doc.createElementNS(ns, 'w:b');
    const afterBold = Array.from(props.childNodes).find(node => node.nodeType === 1 &&
      !['rStyle', 'rFonts'].includes(node.localName));
    props.insertBefore(bold, afterBold || null);
  }
  bold.setAttributeNS(ns, 'w:val', enabled ? '1' : '0');
}

function fillPoint(row, point) {
  const cleaned = checkedContent(point).replace(/^[•●▪▸◆·]\s*/, '').trim();
  const hasBulletPrefix = /^[•●▪▸◆]\s/.test(row.text);
  const { keyword, text } = splitResumePoint(cleaned);
  replaceSpans(row, [hasBulletPrefix && !keyword ? '• ' + text : text]);
  // 统一剥离该段落中残留的空 run，确保整行严格沿用模板规范字体与字号
  for (const r of list(row.p, 'r')) {
    if (!owned(r, row.p)) continue;
    const hasText = list(r, 't').some(t => (t.textContent || '').length > 0);
    const hasTabOrBr = list(r, 'tab').length > 0 || list(r, 'br').length > 0;
    if (!hasText && !hasTabOrBr) r.parentNode?.removeChild(r);
  }
  if (!keyword) return;
  const { start, end } = row.columns[0];
  const targetRun = row.runs.find(run => run.end > start && run.start < end && run.node.parentNode?.parentNode === row.p);
  if (!targetRun) return;
  const original = targetRun.node.parentNode;
  const doc = original.ownerDocument;
  const prefix = original.cloneNode(false);
  const properties = Array.from(original.childNodes).find(node => node.localName === 'rPr');
  if (properties) prefix.appendChild(properties.cloneNode(true));
  setBold(prefix, true);
  setBold(original, false);
  const lead = doc.createElementNS(ns, 'w:t');
  lead.textContent = (hasBulletPrefix ? '• ' : '') + keyword + '：';
  prefix.appendChild(lead);
  original.parentNode.insertBefore(prefix, original);
}

export function fillNativeResume(bytes, sections, identity) {
  const { archive, rows, docs } = native(bytes);
  const main = rows.filter(row => row.part === mainPart);
  const headings = main.filter(row => row.kind === 'heading' && !/^(个人简历|求职简历)$/.test(row.text));
  const content = main.filter(row => row.kind === 'content');
  if (!content.length) throw new TemplateError('这份模板的正文没有可填写的文字段落。');
  const chapters = headings.map(heading => ({
    heading, lines: content.filter(row => row.section === heading.text),
  })).filter(chapter => chapter.lines.length);
  const available = new Set(chapters);
  const assignments = sections.map(section => {
    const chapter = [...available].find(candidate => candidate.heading.text === section.title);
    if (chapter) available.delete(chapter);
    return { section, chapter };
  });
  for (const assignment of assignments) {
    if (assignment.chapter) continue;
    const alias = sectionAliases.get(assignment.section.title);
    const chapter = [...available].find(candidate => alias?.test(candidate.heading.text));
    if (chapter) {
      assignment.chapter = chapter;
      available.delete(chapter);
    }
  }

  const retained = new Set();
  const fallback = chapters.find(chapter => sectionAliases.get('项目经历').test(chapter.heading.text)) || chapters[0];
  const lastParagraph = content.at(-1).p;
  const appendBefore = lastParagraph.nextSibling;
  const competition = assignments.find(assignment => assignment.section.title === '比赛经历')?.chapter;
  for (const { section, chapter } of assignments) {
    const placeBeforeCompetition = section.title === '项目经历' && competition &&
      (!chapter || main.indexOf(chapter.heading) > main.indexOf(competition.heading));
    const anchor = placeBeforeCompetition ? competition.heading.p : chapter?.lines[0].p;
    const parent = anchor?.parentNode || lastParagraph.parentNode;
    const before = anchor || appendBefore;
    const layout = chapter || fallback;
    if (chapter && !placeBeforeCompetition) {
      replaceSpans(chapter.heading, [section.title]);
      retained.add(chapter.heading.id);
    } else {
      const heading = cloneRow(layout?.heading || content[0], parent, before);
      replaceSpans(heading, [section.title]);
    }
    const styles = layout?.lines || content;
    const isBullet = row => list(row.p, 'numPr').some(node => owned(node, row.p)) || /^[•●▪▸◆]\s/.test(row.text);
    const titleStyle = styles.find(row => row.columns.length > 1 && !isBullet(row)) ||
      styles.find(row => !isBullet(row)) || styles[0];
    const bulletStyle = styles.find(row => row.columns.length === 1 && isBullet(row)) ||
      styles.find(row => row !== titleStyle && row.columns.length === 1) || titleStyle;
    for (const item of section.items) {
      const title = cloneRow(titleStyle, parent, before);
      if (title.columns.length >= 3) fillRow(title, [item.title, item.role, item.period]);
      else if (title.columns.length === 2) fillRow(title, [item.title, [item.role, item.period].filter(Boolean).join(' · ')]);
      else replaceSpans(title, [[item.title, item.role, item.period].filter(Boolean).join(' · ')]);
      for (const point of item.bullets) {
        const bullet = cloneRow(bulletStyle, parent, before);
        fillPoint(bullet, point);
      }
    }
  }
  return finishWord(archive, docs, rows, identity, row => retained.has(row.id));
}

function finishWord(archive, docs, rows, identity, keepRow) {
  const omittedBookmarks = new Set();
  for (const row of rows) {
    if (row.kind === 'fixed') continue;
    if (row.kind === 'heading' || row.kind === 'content') {
      if (!/^(个人简历|求职简历)$/.test(row.text) && !keepRow(row)) clearUnused(row, omittedBookmarks);
      continue;
    }
    if (row.kind === 'contact') replaceContact(row, identity.contact || '');
    else replaceSpans(row, [identity[row.kind] || '']);
  }
  for (const [part, doc] of docs) {
    if (part === mainPart) {
      for (const tag of ['bookmarkStart', 'bookmarkEnd']) {
        for (const bookmark of list(doc, tag)) {
          if (omittedBookmarks.has(bookmark.getAttributeNS(ns, 'id'))) bookmark.parentNode.removeChild(bookmark);
        }
      }
    }
    archive.files[part] = strToU8(new XMLSerializer().serializeToString(doc));
  }
  return zipSync(archive.files, { level: 3 });
}
