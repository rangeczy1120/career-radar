import { unzipSync, strFromU8, zipSync, strToU8 } from 'fflate';
import { parseResumeText } from './resume-pdf-sync.mjs';
export { readPublicGithub } from './github-project-source.mjs';

const maxPart = 7500;
const maxFile = 8 * 1024 * 1024;
const maxDecoded = 24 * 1024 * 1024;
const xmlParts = /^(word\/document\.xml|ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml))$/;

function append(parts, label, text, page) {
  const value = text.trim();
  for (let start = 0; start < value.length;) {
    let end = Math.min(start + maxPart, value.length);
    if (end < value.length) {
      const boundary = value.lastIndexOf('\n', end);
      if (boundary > start + maxPart / 2) end = boundary + 1;
      if (/[\uD800-\uDBFF]/.test(value[end - 1])) end--;
    }
    const part = value.slice(start, end).trim();
    if (part) parts.push({ label: value.length > maxPart ? label + ' · 字符 ' + (start + 1) + '–' + end : label,
      text: part, ...(page && { page }) });
    start = end;
  }
}

function unpack(buffer) {
  let total = 0;
  return unzipSync(new Uint8Array(buffer), { filter(file) {
    if (!xmlParts.test(file.name)) return false;
    total += file.originalSize;
    if (total > maxDecoded) throw new Error('文档解压后过大，请拆分为较小的文件。');
    return true;
  } });
}

function parseXml(files, name) {
  const bytes = files[name];
  if (!bytes) throw new Error('文件结构不完整，找不到 ' + name + '。');
  const doc = new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
  if (doc.doctype || doc.getElementsByTagName('parsererror').length) throw new Error('文档 XML 无法读取。');
  return doc;
}

const nodes = (node, name) => [...node.getElementsByTagNameNS('*', name)];
const paragraph = node => {
  const parts = [];
  for (const el of nodes(node, '*')) {
    if (el.localName === 't') parts.push(el.textContent || '');
    else if (el.localName === 'tab' || el.localName === 'br') parts.push(' ');
  }
  return parts.join('');
};

function sanitizePlainText(text) {
  return String(text || '')
    .normalize('NFKC')
    .replace(/[\u200B-\u200D\uFEFF\u00AD]/gu, '')
    .replace(/\u00A0/g, ' ')
    .split(/\r?\n/)
    .map(line => line
      .replace(/^[\s]*[\uE000-\uF8FF\u25A0-\u25FF\u2022\u2023\u25E6\u2043\u2219]+\s*/u, '• ')
      .replace(/[\uE000-\uF8FF]/gu, '')
      .replace(/[ \t]+/g, ' ')
      .trim())
    .filter(Boolean)
    .join('\n');
}

function word(files) {
  const parts = [];
  const paragraphs = nodes(parseXml(files, 'word/document.xml'), 'p');
  for (let index = 0; index < paragraphs.length; index += 12) {
    const group = paragraphs.slice(index, index + 12);
    append(parts, '段落 ' + (index + 1) + '–' + (index + group.length), group.map(paragraph).join('\n'));
  }
  return parts;
}

function slides(files) {
  const list = parseXml(files, 'ppt/presentation.xml');
  const rels = parseXml(files, 'ppt/_rels/presentation.xml.rels');
  const targets = new Map(nodes(rels, 'Relationship').map(node => [node.getAttribute('Id'), node.getAttribute('Target')]));
  const slideTargets = nodes(list, 'sldId').map(node => {
    const rel = [...node.attributes].find(attr => attr.localName === 'id' && attr.prefix);
    return (targets.get(rel?.value) || '').replace(/^\/ppt\//, '');
  });
  const parts = [];
  for (const [index, target] of slideTargets.entries()) {
    if (!/^slides\/slide\d+\.xml$/.test(target)) throw new Error('无法确定幻灯片顺序。');
    const slide = parseXml(files, 'ppt/' + target);
    append(parts, '第 ' + (index + 1) + ' 张幻灯片', nodes(slide, 'p').map(paragraph).join('\n'), index + 1);
  }
  return parts;
}

function pdfVisualLines(items) {
  const text = items.filter(item => typeof item.str === 'string' && item.str.trim() && Array.isArray(item.transform));
  text.sort((left, right) => right.transform[5] - left.transform[5] || left.transform[4] - right.transform[4]);
  const rows = [];
  for (const item of text) {
    const baseline = item.transform[5];
    const last = rows.at(-1);
    if (last && Math.abs(last.baseline - baseline) <= 2.5) last.items.push(item);
    else rows.push({ baseline, items: [item] });
  }
  return rows.map(row => row.items.sort((left, right) => left.transform[4] - right.transform[4])
    .map(item => item.str.trim()).join(' ')).join('\n');
}

async function pdf(buffer, visualOrder = false) {
  const pdfjs = await import('/project-assets/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/project-assets/pdf.worker.mjs';
  const task = pdfjs.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, disableFontFace: true, useWasm: false,
    cMapUrl: '/project-assets/cmaps/', cMapPacked: true, standardFontDataUrl: '/project-assets/standard_fonts/',
    iccUrl: '/project-assets/iccs/' });
  const parts = [];
  try {
    const doc = await task.promise;
    if (doc.numPages > 300) throw new Error('请将超过 300 页的 PDF 拆分后上传。');
    for (let number = 1; number <= doc.numPages; number++) {
      const page = await doc.getPage(number);
      const content = await page.getTextContent();
      const rawText = visualOrder ? pdfVisualLines(content.items) :
        content.items.map(item => 'str' in item ? item.str + (item.hasEOL ? '\n' : ' ') : '').join('');
      const text = sanitizePlainText(rawText);
      append(parts, '第 ' + number + ' 页', text, number);
      page.cleanup();
    }
    return parts;
  } finally { await task.destroy(); }
}

function textGroups(text, isMarkdown) {
  const parts = [];
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  let start = 0;
  let heading = '';
  let fenced = false;
  const flush = end => {
    if (end > start) append(parts, (heading ? heading + ' · ' : '') + '第 ' + (start + 1) + '–' + end + ' 行', lines.slice(start, end).join('\n'));
    start = end;
  };
  for (const [index, line] of lines.entries()) {
    if (isMarkdown && /^\s*(?:`{3,}|~{3,})/.test(line)) fenced = !fenced;
    const title = isMarkdown && !fenced ? line.match(/^#{1,6}\s+(.{1,180})$/)?.[1] : null;
    if (title || index - start >= 30) flush(index);
    if (title) heading = title;
  }
  flush(lines.length);
  return parts;
}

function jsonGroups(text) {
  const parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
  const parts = [];
  const entries = parsed && typeof parsed === 'object' ? Object.entries(parsed) : [];
  if (entries.length && entries.length <= 180) {
    for (const [key, value] of entries) append(parts, '字段 /' + key.replace(/~/g, '~0').replace(/\//g, '~1').slice(0, 220),
      JSON.stringify({ [key]: value }, null, 2));
  } else return textGroups(JSON.stringify(parsed, null, 2), false);
  return parts;
}

export async function readMaterials(file) {
  if (!file.size || file.size > maxFile) throw new Error('单个文件须大于 0 B 且不超过 8 MiB。');
  const format = file.name.split('.').at(-1).toLowerCase();
  let parts;
  if (format === 'docx') parts = word(unpack(await file.arrayBuffer()));
  else if (format === 'pptx') parts = slides(unpack(await file.arrayBuffer()));
  else if (format === 'pdf') parts = await pdf(await file.arrayBuffer());
  else if (format === 'json') parts = jsonGroups(await file.text());
  else if (format === 'md' || format === 'txt') parts = textGroups(await file.text(), format === 'md');
  else throw new Error('支持 DOCX、PPTX、PDF、Markdown、TXT 和 JSON。旧版 Word 或 PowerPoint 可以另存为 DOCX 或 PPTX。');
  if (parts.length > 300 || parts.reduce((total, part) => total + part.text.length, 0) > 320000) {
    throw new Error('文字内容过长，请将文件拆分成较小的文件。');
  }
  return parts;
}

export async function readResumeSnapshot(file) {
  const name = String(file?.name || '').toLowerCase();
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const isDocx = name.endsWith('.docx') || (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04);
  if (isDocx) {
    const files = unpack(buffer);
    const paragraphs = nodes(parseXml(files, 'word/document.xml'), 'p').map(paragraph);
    return parseResumeText(sanitizePlainText(paragraphs.join('\n')), { mergeWrapped: false });
  }
  const pages = await pdf(buffer, true);
  return parseResumeText(sanitizePlainText(pages.map(part => part.text).join('\n')));
}

const md = value => String(value ?? '').replace(/[\r\n]+/g, ' ').replace(/[\\`*_{}\[\]<>#|]/g, match => '\\' + match);

export function exportProject(project, evidence, sources) {
  const evidenceIds = [...new Set(project.facts.flatMap(fact => fact.evidenceIds))];
  const used = evidence.filter(item => evidenceIds.includes(item.id));
  const labels = { pending: '待确认', user_confirmed: '本人已确认', evidence_checked: '已核对证据', disputed: '有争议', rejected: '已否决' };
  const scopes = { individual: '个人', team: '团队', organization: '机构', unknown: '待确认' };
  const details = project.facts.flatMap(fact => [
    '- ' + md(fact.text), '  - 归属 ' + (scopes[fact.scope] || fact.scope) + ' · 核验 ' + (labels[fact.verification.status] || ''),
    ...fact.evidenceIds.filter(id => used.some(item => item.id === id)).map(id => '  - [查看证据](证据/' + encodeURIComponent(id) + '.md)'),
  ]);
  const notes = {
    '项目.md': ['# ' + md(project.title), '', ...(project.brief ? ['## 项目简介', '',
      ...Object.entries({ overview: '项目背景', contribution: '我的工作', methods: '技术与方法', outcomes: '成果与交付', notes: '我的补充' })
        .filter(([key]) => project.brief[key]).flatMap(([key, label]) => ['### ' + label, '', md(project.brief[key]), ''])] : []),
      ...(details.length ? ['## 历史经历事实', '', ...details, ''] : []), '## 资料清单', '',
      ...sources.map(source => '- ' + md(source.name)), ''].join('\n'),
    'career-profile.json': JSON.stringify({ format: 'career-profile', schemaVersion: 1, exportMode: 'with_excerpts', exportedAt: new Date().toISOString(),
      experiences: [project], evidence: used }, null, 2),
  };
  for (const item of used) notes['证据/' + item.id + '.md'] = [
    '# ' + md(item.label), '', item.location?.section ? '位置 ' + md(item.location.section) : '',
    item.url?.startsWith('https://') ? '<' + item.url.replace(/>/g, '%3E') + '>' : '', '',
    ...String(item.excerpt || '').split(/\r?\n/).map(line => '> ' + md(line)), '',
  ].join('\n');
  return zipSync(Object.fromEntries(Object.entries(notes).map(([path, text]) => [path, strToU8(text)])));
}
