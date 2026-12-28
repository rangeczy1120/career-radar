import { DOMParser, XMLSerializer } from '@xmldom/xmldom';
import { strFromU8, strToU8, zipSync } from './fflate.mjs';
import { readWordArchive, TemplateError } from './word-template.mjs';
import { splitResumePoint } from './resume-point.mjs';

const ns = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const xmlNs = 'http://www.w3.org/XML/1998/namespace';
const mainPart = 'word/document.xml';
const sections = /^(?:个人简历|求职简历|教育(?:背景|经历|情况|与课程)?|工作(?:经历|经验)|实习(?:经历|经验)|学工[／/与及]校园活动|学生工作|(?:科研|项目|培训|社会实践|实践|志愿服务|志愿者|校园|比赛|竞赛|活动|课外活动|研究|社团|任职)(?:经历|经验)?|(?:专业|个人|相关|技术|语言|职业|其他|核心)?技能(?:(?:与|及)证书)?|(?:荣誉|所获荣誉|荣誉奖项|奖项|获奖情况|证书|技能证书|资质|自我评价|个人总结|个人简介|职业概述|个人优势|其他(?:信息)?)|education|(?:internship|work|project|research|competition) (?:experience|projects)|experience|projects|activities|skills|awards|certifications|summary|profile)(?:\s+[A-Za-z][A-Za-z&/· ]{0,24})?[:：.。]?$/i;
// 章节标题识别归一化：剥离「一、」「（二）」等编号前缀与空格/冒号/句点，
// 并去掉中英双语标题的英文尾巴（如「教育背景 Education」→「教育背景」），
// 兼容中文 Word 内置标题样式（styleId 为数字 1-9）与多 run 拆分标题。
const headingPrefix = /^(?:[一二三四五六七八九十百\d]{1,3}[、.．]\s*|[（(][一二三四五六七八九十百\d]{1,3}[)）]\s*)/u;
const headingClean = text => text.replace(headingPrefix, '')
  .replace(/[\s:：.。]/g, '')
  .replace(/^([一-鿿].*?)[A-Za-z][A-Za-z&/·]*$/u, '$1')
  .trim();
const headingStyle = style => /^heading[1-9]$|^标题[1-9]$|^[1-9]$/i.test(style);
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
    // 无法可靠还原的模板结构提前明确拒绝，禁止静默导出错误版式
    if (part === mainPart) {
      const sectPrs = list(doc, 'sectPr');
      if (sectPrs.length > 1) {
        throw new TemplateError('这份模板包含多个分节，目前无法可靠还原。请在 Word 中合并为单节模板后重试。');
      }
      const cols = sectPrs[0] && list(sectPrs[0], 'cols')[0];
      if (cols && Number(cols.getAttributeNS(ns, 'num') || 1) > 1) {
        throw new TemplateError('这份模板是多栏排版，目前无法可靠还原。请改用单栏简历模板。');
      }
    }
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
      else if (text.length < 48 && (sections.test(text) || sections.test(headingClean(text)) || headingStyle(style))) kind = 'heading';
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
      if (kind === 'heading' && inMain) section = headingClean(text);
      row.section = inMain ? section : part.includes('header') ? '页眉' : '页脚';
      row.cleanText = kind === 'heading' ? headingClean(text) : text;
      rows.push(row);
      if (kind === 'content') {
        reports.push({
          id: row.id, section: row.section, style, sample: text.slice(0, 220),
          columns: columns.map(({ start, end }) => raw.slice(start, end).trim().slice(0, 90)),
        });
      }
    }
  }
  // 正文段落落在表格单元格内的模板无法可靠重建，明确拒绝；表头/联系方式行在表格中不受影响
  const insideTable = element => {
    let current = element.parentNode;
    while (current && current.localName !== 'body') {
      if (current.localName === 'tc') return true;
      current = current.parentNode;
    }
    return false;
  };
  if (rows.some(row => row.kind === 'content' && insideTable(row.p))) {
    throw new TemplateError('这份模板的正文使用了表格布局，目前无法可靠还原。请改用段落排版的单栏模板（顶部表头或照片不受影响）。');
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
  // 按该行 run 的字号估算标题宽度（CJK 全角 ≈ 字号，半角 ≈ 0.5 字号），避免长标题与中部列重叠
  const sizeOf = row.runs.reduce((size, run) => {
    if (size) return size;
    const props = Array.from(run.node.childNodes).find(node => node.localName === 'rPr');
    return props ? Number(list(props, 'sz')[0]?.getAttributeNS(ns, 'val') || 0) : 0;
  }, 0);
  const charWidth = char => char.charCodeAt(0) > 255 ? (sizeOf || 22) * 10 : (sizeOf || 22) * 5;
  const firstTextWidth = Array.from(values[0] || '').reduce((width, char) => width + charWidth(char), 0);
  const existingTabs = properties && list(properties, 'tabs')[0];
  const existingLeft = existingTabs ? Number([...list(existingTabs, 'tab')]
    .find(tab => tab.getAttributeNS(ns, 'val') !== 'right')?.getAttributeNS(ns, 'pos') || 0) : 0;
  const stripTabs = row => {
    for (const r of list(row.p, 'r')) {
      if (!owned(r, row.p)) continue;
      for (const tab of list(r, 'tab')) tab.parentNode.removeChild(tab);
      if (!list(r, 't').some(t => (t.textContent || '').length > 0)) r.parentNode?.removeChild(r);
    }
  };
  const wideLayout = (rightStop) => {
    // 标题过长：只保留右对齐制表位，角色并入标题行，保证不与日期列重叠
    const tabs = doc.createElementNS(ns, 'w:tabs');
    const tab = doc.createElementNS(ns, 'w:tab');
    tab.setAttributeNS(ns, 'w:val', 'right');
    tab.setAttributeNS(ns, 'w:pos', String(rightStop));
    tabs.appendChild(tab);
    const afterTabs = Array.from(properties.childNodes).find(node => /^(?:suppressAutoHyphens|kinsoku|wordWrap|overflowPunct|topLinePunct|autoSpaceDE|autoSpaceDN|bidi|adjustRightInd|snapToGrid|spacing|ind|contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)$/.test(node.localName));
    if (existingTabs && existingTabs.parentNode) existingTabs.parentNode.removeChild(existingTabs);
    properties.insertBefore(tabs, afterTabs || null);
    if (existingTabs) {
      // 模板自带制表符行：先移除原有 tab 节点，再按三列映射重建（分隔符并入列值）
      stripTabs(row);
      replaceSpans({ ...row, columns: [columns[0], columns[1], columns[2],
        { start: columns[2].end, end: raw.length }] },
      [values[0], values[1] ? ' · ' + values[1] : '', values[2] ? '\t' + values[2] : values[2]]);
    } else {
      replaceSpans({ ...row, columns: [columns[0], gaps[0], columns[1], gaps[1], columns[2],
        { start: columns[2].end, end: raw.length }] },
      [values[0], values[1] ? ' · ' : '', values[1], '', values[2] ? '\t' : '', values[2]]);
    }
  };
  // 模板自带左侧制表位：标题放得下则原样替换；过长则改为单右制表位防重叠
  if (columns.length === 3 && existingLeft > 0 && p.parentNode.localName === 'body') {
    if (firstTextWidth + 120 > existingLeft) {
      if (Number.isFinite(pageWidth) && pageWidth >= 3000) wideLayout(pageWidth);
      else replaceSpans(row, values);
    } else replaceSpans(row, values);
    return;
  }
  // Replace space-padded date rows with tab stops so longer content stays aligned.
  if (columns.length !== 3 || p.parentNode.localName !== 'body' || !properties || list(properties, 'tabs').length ||
      !pageSize || !margins || extraSection || !Number.isFinite(pageWidth) || pageWidth < 3000 ||
      !/(?:[12]\d{3}|至今|present)/i.test(raw.slice(columns[2].start, columns[2].end)) ||
      !gaps.every(gap => /^ {3,}$/.test(raw.slice(gap.start, gap.end)))) {
    replaceSpans(row, values);
    return;
  }
  const tabs = doc.createElementNS(ns, 'w:tabs');
  const leftStop = Math.round(Math.min(pageWidth * .62, Math.max(pageWidth * .22, firstTextWidth + 120)));
  if (firstTextWidth + 120 > pageWidth * .62) {
    wideLayout(pageWidth);
    return;
  }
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

function stripFields(paragraph) {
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
}

function stripNumbering(paragraph) {
  for (const prop of list(paragraph, 'numPr').filter(node => owned(node, paragraph))) prop.parentNode.removeChild(prop);
}

function replaceHeadingText(row, title) {
  // 章节标题整行替换：清除自动编号字段与列表编号，覆盖所有列，避免残留模板编号或页码
  stripFields(row.p);
  stripNumbering(row.p);
  replaceSpans(row, row.columns.map((column, index) => (index === 0 ? title : '')));
}

function replaceContact(row, value) {
  const paragraph = row.p;
  stripFields(paragraph);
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
  ['项目经历', /项目|科研|研究|实践|project|research/i],
  ['比赛经历', /比赛|竞赛|参赛|competition|contest/i],
  ['校园经历', /校园|学工|学生工作|社团|志愿|活动|activities/i],
  ['技能与证书', /技能|证书|其他信息|skills|certifications/i],
  ['其他信息', /其他|简介|总结|summary|profile/i],
]);

function cloneRow(row, parent, before) {
  const p = row.p.cloneNode(true);
  for (const name of ['bookmarkStart', 'bookmarkEnd', 'commentRangeStart', 'commentRangeEnd', 'commentReference']) {
    for (const tag of list(p, name)) tag.parentNode.removeChild(tag);
  }
  // 模板里的手动分页符（常出现在附带的招聘启事/附录之前）不应被复制到生成的简历里
  for (const br of list(p, 'br')) {
    if (br.getAttributeNS(ns, 'type') === 'page') br.parentNode?.removeChild(br);
  }
  for (const pb of list(p, 'pageBreakBefore')) pb.parentNode?.removeChild(pb);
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

function runIsBold(run) {
  const props = Array.from(run.childNodes).find(node => node.localName === 'rPr');
  const bold = props && Array.from(props.childNodes).find(node => node.localName === 'b');
  if (!bold) return false;
  const val = bold.getAttributeNS(ns, 'val') ?? bold.getAttribute('w:val');
  return val !== '0' && val !== 'false';
}

function paragraphHanging(p) {
  const properties = list(p, 'pPr').find(node => node.parentNode === p);
  if (!properties) return 0;
  const ind = list(properties, 'ind').find(node => node.parentNode === properties);
  const hanging = Number(ind?.getAttributeNS(ns, 'hanging') || 0);
  return hanging > 0 ? hanging : 0;
}

const bulletGlyphOnly = /^[•●▪▸◆]$/;
// 要点行的项目符号被单独放在第一列（如内置模板「• 制表符 正文」拆成两列）：返回符号列文本，否则返回空串
function bulletGlyphColumn(row) {
  if (row.columns.length !== 2) return '';
  const first = row.raw.slice(row.columns[0].start, row.columns[0].end).trim();
  return bulletGlyphOnly.test(first) ? first : '';
}

function fillPoint(row, point) {
  const cleaned = checkedContent(point).replace(/^[•●▪▸◆·]\s*/, '').trim();
  const glyph = bulletGlyphColumn(row);
  // 符号列与正文列分开时保留模板自带的符号列，只替换正文列（不再往符号列里塞整条要点）
  const hasBulletPrefix = !glyph && /^[•●▪▸◆]\s/.test(row.text);
  const hanging = paragraphHanging(row.p);
  const bulletLead = hanging ? '•\t' : '• ';
  const { keyword, text } = splitResumePoint(cleaned);
  // 正文 run 的加粗状态取模板该要点最后一个有文字 run 的格式：
  // 模板把项目符号单独写成加粗 run（如「▪ 」加粗 + 正文常规）时，replaceSpans 会把新文本全部并入首个 run，
  // 若直接沿用首个 run 的格式会把整条要点染成粗体；取末尾正文 run 才能保留模板正文样式。
  const templateTextRuns = row.runs.filter(run => run.node?.parentNode?.parentNode === row.p && String(run.node.textContent || '').trim());
  const bodyBold = templateTextRuns.length ? runIsBold(templateTextRuns[templateTextRuns.length - 1].node.parentNode) : false;
  const bodyText = keyword || glyph ? text : (hasBulletPrefix ? bulletLead + text : text);
  if (glyph) replaceSpans(row, [glyph, bodyText]);
  else replaceSpans(row, [bodyText]);
  // 统一剥离该段落中残留的空 run，确保整行严格沿用模板规范字体与字号
  for (const r of list(row.p, 'r')) {
    if (!owned(r, row.p)) continue;
    const hasText = list(r, 't').some(t => (t.textContent || '').length > 0);
    const hasTabOrBr = list(r, 'tab').length > 0 || list(r, 'br').length > 0;
    if (!hasText && !hasTabOrBr) r.parentNode?.removeChild(r);
  }
  if (!keyword) {
    for (const run of row.runs) {
      if (run.node?.parentNode?.parentNode === row.p && String(run.node.textContent || '').trim()) setBold(run.node.parentNode, bodyBold);
    }
    return;
  }
  const { start, end } = glyph ? row.columns[1] : row.columns[0];
  const targetRun = row.runs.find(run => run.end > start && run.start < end && run.node.parentNode?.parentNode === row.p);
  if (!targetRun) return;
  const original = targetRun.node.parentNode;
  const doc = original.ownerDocument;
  const prefix = original.cloneNode(false);
  const properties = Array.from(original.childNodes).find(node => node.localName === 'rPr');
  if (properties) prefix.appendChild(properties.cloneNode(true));
  // 能力标签前缀加粗；正文沿用模板正文 run 的加粗状态（模板正文本身加粗则保留，常规则不变粗）
  setBold(prefix, true);
  setBold(original, bodyBold);
  if (hasBulletPrefix) {
    const bullet = doc.createElementNS(ns, 'w:t');
    bullet.setAttributeNS(xmlNs, 'xml:space', 'preserve');
    bullet.textContent = hanging ? '•' : '• ';
    prefix.appendChild(bullet);
    if (hanging) prefix.appendChild(doc.createElementNS(ns, 'w:tab'));
  }
  const lead = doc.createElementNS(ns, 'w:t');
  lead.textContent = keyword + '：';
  prefix.appendChild(lead);
  original.parentNode.insertBefore(prefix, original);
}

// 条目标题行强调：加粗 + 段前距 + keepNext，让 HR 一眼分辨每个经历/项目条目
function emphasizeItemTitle(row, before = 140) {
  const p = row.p;
  for (const run of list(p, 'r')) {
    if (list(run, 't').some(t => (t.textContent || '').length > 0)) setBold(run, true);
  }
  const properties = list(p, 'pPr').find(node => node.parentNode === p);
  if (!properties) return;
  const doc = p.ownerDocument;
  if (!list(properties, 'keepNext').some(node => node.parentNode === properties)) {
    const keep = doc.createElementNS(ns, 'w:keepNext');
    const beforeNode = Array.from(properties.childNodes).find(node => node.nodeType === 1 && !['pStyle', 'keepLines'].includes(node.localName));
    properties.insertBefore(keep, beforeNode || null);
  }
  let spacing = list(properties, 'spacing').find(node => node.parentNode === properties);
  if (!spacing) {
    spacing = doc.createElementNS(ns, 'w:spacing');
    const afterNode = Array.from(properties.childNodes).find(node => node.nodeType === 1 &&
      /^(?:ind|contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)$/.test(node.localName));
    properties.insertBefore(spacing, afterNode || null);
  }
  spacing.setAttributeNS(ns, 'w:before', String(before));
  spacing.setAttributeNS(ns, 'w:after', '40');
}

export function fillNativeResume(bytes, sections, identity) {
  const { archive, rows, docs } = native(bytes);
  const main = rows.filter(row => row.part === mainPart);
  const headings = main.filter(row => row.kind === 'heading' && !/^(个人简历|求职简历)$/.test(row.cleanText || row.text));
  const content = main.filter(row => row.kind === 'content');
  if (!content.length) throw new TemplateError('这份模板的正文没有可填写的文字段落。');
  const isBullet = row => list(row.p, 'numPr').some(node => owned(node, row.p)) || /^[•●▪▸◆]\s/.test(row.text) || Boolean(bulletGlyphColumn(row));
  const chapters = headings.map(heading => ({
    heading, lines: content.filter(row => row.section === heading.section),
  })).filter(chapter => chapter.lines.length);
  const available = new Set(chapters);
  const matchChapter = title => {
    const exact = [...available].find(candidate => candidate.heading.cleanText === title);
    if (exact) { available.delete(exact); return exact; }
    const alias = sectionAliases.get(title);
    const matched = [...available].find(candidate => alias?.test(candidate.heading.cleanText));
    if (matched) available.delete(matched);
    return matched;
  };
  const fallback = chapters.find(chapter => sectionAliases.get('项目经历').test(chapter.heading.cleanText)) || chapters[0] || null;

  // 兜底样式从整份模板取：标题样式绝不用项目符号行（修复教育背景等章节误变项目符号）
  const globalTitle = content.find(row => row.columns.length > 1 && !isBullet(row)) ||
    content.find(row => !isBullet(row));

  // 按网页预览的章节顺序重建正文：全部内容依次插入首个章节段落之前，
  // 原模板正文（章节+内容）随后整体清除，导出顺序与预览一致（修复顺序异常）。
  const anchor = headings[0]?.p || content[0].p;
  const parent = anchor.parentNode;
  const cloneBeforeAnchor = row => cloneRow(row, parent, anchor);

  for (const section of sections) {
    const chapter = matchChapter(section.title);
    const layout = chapter || fallback;
    const styles = layout?.lines || content;
    const hideHeading = Array.isArray(section.items) && section.items.length > 0
      && section.items.every(item => item.hideSectionHeading === true);
    if (!hideHeading) {
      const headingRow = chapter ? cloneBeforeAnchor(chapter.heading) :
        layout?.heading ? cloneBeforeAnchor(layout.heading) : null;
      if (headingRow) replaceHeadingText(headingRow, section.title);
      else {
        // 模板没有可用章节标题：用正文标题样式加粗合成，保证仍按模板字体字号
        const synthesized = cloneBeforeAnchor(globalTitle || content[0]);
        for (const run of list(synthesized.p, 'r').filter(node => owned(node, synthesized.p))) setBold(run, true);
        replaceSpans(synthesized, [section.title, '', '']);
      }
    }
    const chapterTitle = styles.find(row => row.columns.length > 1 && !isBullet(row)) ||
      styles.find(row => !isBullet(row));
    const titleStyle = chapterTitle || globalTitle || content[0];
    // 要点样式优先取该章节的要点行（含「符号列 + 正文列」两列的模板要点行），其次单列正文行，最后才退回标题行
    const chapterBullet = styles.find(row => row !== chapterTitle && isBullet(row)) ||
      styles.find(row => row !== chapterTitle && row.columns.length === 1) || chapterTitle;
    const bulletStyle = chapterBullet;
    for (const [itemIndex, item] of section.items.entries()) {
      const heading = [item.title, item.role, item.period].filter(Boolean).join(' · ').trim();
      if (heading) {
        const title = cloneBeforeAnchor(titleStyle);
        if (title.columns.length >= 3) fillRow(title, [item.title, item.role, item.period]);
        else if (title.columns.length === 2) fillRow(title, [item.title, [item.role, item.period].filter(Boolean).join(' · ')]);
        else replaceSpans(title, [heading]);
        emphasizeItemTitle(title, itemIndex === 0 ? 70 : 140);
      }
      for (const point of item.bullets) {
        const bullet = cloneBeforeAnchor(bulletStyle);
        fillPoint(bullet, point);
      }
    }
  }
  return finishWord(archive, docs, rows, identity, () => false);
}

function finishWord(archive, docs, rows, identity, keepRow) {
  const omittedBookmarks = new Set();
  for (const row of rows) {
    if (row.kind === 'fixed') continue;
    if (row.kind === 'heading' || row.kind === 'content') {
      if (!/^(个人简历|求职简历)$/.test(row.cleanText || row.text) && !keepRow(row)) clearUnused(row, omittedBookmarks);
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
      // 清理正文尾部无文字段落（空段、分页符段等），避免导出结尾出现异常空白页；
      // 末尾节属性载体段改为正文级 sectPr（Word 对段落内空载体段会额外分页）
      const body = list(doc, 'body')[0];
      const paragraphs = Array.from(body.childNodes).filter(node => node.nodeType === 1 && node.localName === 'p');
      let carrier = null;
      for (let index = paragraphs.length - 1; index >= 0; index--) {
        const p = paragraphs[index];
        if (list(p, 't').some(node => owned(node, p) && (node.textContent || '').trim())) {
          if (carrier && !list(p, 'sectPr').some(node => owned(node, p))) {
            const sect = list(carrier, 'sectPr')[0];
            if (sect) {
              body.appendChild(sect.cloneNode(true));
              carrier.parentNode.removeChild(carrier);
            }
          }
          break;
        }
        if (list(p, 'sectPr').some(node => owned(node, p))) { carrier = p; continue; }
        if (['drawing', 'pict', 'object'].some(tag => list(p, tag).length)) break;
        p.parentNode.removeChild(p);
      }
    }
    archive.files[part] = strToU8(new XMLSerializer().serializeToString(doc));
  }
  return zipSync(archive.files, { level: 3 });
}
