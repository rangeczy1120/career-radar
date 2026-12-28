import { unzipSync, strFromU8, zipSync, strToU8 } from 'fflate';
import { parseResumeText } from '../resume/resume-pdf-sync.mjs';
export { readPublicGithub } from './github-project-source.mjs';

const maxPart = 7500;
const maxFile = 500 * 1024 * 1024;
const maxFileLabel = '500 MiB';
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

/* ---------- ZIP 压缩包：从整个项目包里提取有用的可读文字 ----------
 * 只解压挑选出的文字/文档条目（README → 文档 → 配置 → txt → 内嵌 Office/PDF → 源码），
 * 跳过依赖、构建产物、隐藏目录与图片/二进制；总字数与段数控制在服务端上限内。 */
const zipSkipDir = /(^|\/)(?:node_modules|__MACOSX|\.git|\.svn|\.hg|__pycache__|\.venv|venv|env|virtualenv|\.idea|\.vscode|\.pytest_cache|\.mypy_cache|\.ruff_cache|\.tox|dist|build|target|out|coverage|\.next|\.nuxt|\.cache|\.gradle|\.mvn)(\/|$)/i;
const zipSkipFile = /(^|\/)(?:\.DS_Store|Thumbs\.db|desktop\.ini|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock)$/i;
const zipDocExt = new Set(['docx', 'pptx', 'pdf']);
const zipTextExt = new Set(['md', 'markdown', 'rst', 'txt', 'json', 'csv', 'tsv', 'ipynb', 'yml', 'yaml', 'toml', 'ini', 'cfg', 'conf', 'xml', 'html', 'htm', 'css', 'scss', 'less', 'js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'vue', 'svelte', 'py', 'java', 'kt', 'kts', 'scala', 'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'cs', 'go', 'rs', 'rb', 'php', 'swift', 'sql', 'sh', 'bash', 'zsh', 'bat', 'ps1', 'lua', 'r', 'dart', 'm', 'gradle']);
const zipNoExt = new Set(['readme', 'makefile', 'dockerfile', 'procfile', 'gemfile', 'rakefile', 'cmakelists']);
const zipManifest = /^(?:package\.json|pyproject\.toml|requirements\.txt|setup\.py|setup\.cfg|pom\.xml|build\.gradle(?:\.kts)?|settings\.gradle(?:\.kts)?|cargo\.toml|go\.mod|cmakelists\.txt|makefile|dockerfile|docker-compose\.ya?ml|tsconfig\.json|vite\.config\.[cm]?[jt]s|next\.config\.[cm]?[jt]s|webpack\.config\.[cm]?[jt]s|composer\.json|pubspec\.yaml|\.env\.example)$/i;
const zipMaxDecoded = 150 * 1024 * 1024; // 选中条目解压后的总量上限（防压缩炸弹）
const zipMaxTextFile = 4 * 1024 * 1024;   // 单个文本条目上限
const zipMaxDocFile = 32 * 1024 * 1024;   // 单个内嵌 Office/PDF 条目上限
const zipMaxDocs = 8;
const zipMaxTexts = 160;
const zipSectionLimit = 280;
const zipCharLimit = 280000;

function zipLabel(path) {
  const clean = String(path || '').replace(/\s+/g, ' ').trim();
  return '压缩包 · ' + (clean.length > 200 ? '…' + clean.slice(-199) : clean);
}

async function zipArchive(buffer) {
  const bytes = new Uint8Array(buffer);
  const entries = [];
  let totalFiles = 0;
  let skipped = 0;
  try {
    unzipSync(bytes, { filter(file) {
      if (file.name.endsWith('/')) return false;
      totalFiles++;
      const segments = file.name.split('/');
      const base = segments.at(-1) || '';
      const hiddenDir = segments.slice(0, -1).some(seg => seg.startsWith('.'));
      if (!base || hiddenDir || zipSkipDir.test(file.name) || zipSkipFile.test(file.name)) { skipped++; return false; }
      const dot = base.lastIndexOf('.');
      const ext = dot > 0 ? base.slice(dot + 1).toLowerCase() : '';
      entries.push({ name: file.name, base, lower: base.toLowerCase(), ext, size: file.originalSize || 0, depth: segments.length - 1 });
      return false;
    } });
  } catch {
    throw new Error('无法读取压缩包，请确认是标准 ZIP 格式（可重新压缩后再上传）。');
  }
  const rankOf = e => {
    if (/^readme(?:\.[a-z0-9]+)?$/i.test(e.lower)) return 0;
    if (e.ext === 'md' || e.ext === 'markdown' || e.ext === 'rst') return 1;
    if (zipManifest.test(e.lower)) return 2;
    if (e.ext === 'txt') return /(^|\/)(docs?|documents?|文档)\//i.test(e.name) ? 1.5 : 3;
    if (zipDocExt.has(e.ext)) return 4;
    if (zipTextExt.has(e.ext) || (e.ext === '' && zipNoExt.has(e.lower))) return 5;
    return -1;
  };
  const candidates = entries
    .map(e => ({ ...e, rank: rankOf(e) }))
    .filter(e => e.rank >= 0 && (zipDocExt.has(e.ext) ? e.size <= zipMaxDocFile : e.size <= zipMaxTextFile))
    .sort((a, b) => a.rank - b.rank || a.depth - b.depth || a.name.length - b.name.length || (a.name < b.name ? -1 : 1));
  const textPicks = candidates.filter(e => !zipDocExt.has(e.ext)).slice(0, zipMaxTexts);
  const docPicks = candidates.filter(e => zipDocExt.has(e.ext)).slice(0, zipMaxDocs);
  const picked = new Map([...textPicks, ...docPicks].map(e => [e.name, e]));

  let files = {};
  if (picked.size) {
    let decodedTotal = 0;
    try {
      files = unzipSync(bytes, { filter(file) {
        if (!picked.has(file.name)) return false;
        const size = file.originalSize || 0;
        if (decodedTotal + size > zipMaxDecoded) return false;
        decodedTotal += size;
        return true;
      } });
    } catch { files = {}; }
  }

  const parts = [];
  let chars = 0;
  const push = (label, text) => {
    const value = String(text || '').trim();
    if (!value || parts.length >= zipSectionLimit || chars >= zipCharLimit) return;
    const room = zipCharLimit - chars;
    const holder = [];
    append(holder, label.slice(0, 240), value.length > room ? value.slice(0, room) : value);
    for (const part of holder) {
      if (parts.length >= zipSectionLimit || chars >= zipCharLimit) break;
      const left = zipCharLimit - chars;
      const piece = part.text.length > left ? { ...part, text: part.text.slice(0, left) } : part;
      parts.push(piece);
      chars += piece.text.length;
    }
  };

  // 1) 目录总览：文件数 + 主要文件清单，供预览与 AI 整理先看懂项目结构
  const readable = textPicks.length + docPicks.length;
  const listed = [...textPicks, ...docPicks].slice(0, 100);
  const overview = [
    `压缩包共 ${totalFiles} 个文件（已跳过依赖、构建产物、隐藏目录等 ${skipped} 个）；可读取文字或文档 ${candidates.length} 个${candidates.length > readable ? `，本次读取前 ${readable} 个` : ''}。`,
    ...(listed.length ? ['主要文件：', ...listed.map(e => `- ${e.name}${e.size ? `（${Math.max(1, Math.round(e.size / 1024))} KB）` : ''}`)] : []),
    ...(listed.length < candidates.length ? [`… 其余 ${candidates.length - listed.length} 个文件未列出。`] : []),
  ].join('\n');
  push('压缩包 · 目录总览', overview);

  // 2) 按优先级读取：README → 文档 → 配置 → txt → 内嵌 Office/PDF → 源码
  const perFileCap = { 0: 20000, 1: 20000, 1.5: 12000, 2: 6000, 3: 12000, 4: 20000, 5: 6000 };
  for (const e of candidates) {
    if (parts.length >= zipSectionLimit || chars >= zipCharLimit) break;
    if (!picked.has(e.name)) continue;
    const data = files[e.name];
    if (!data || !data.length) continue;
    if (zipDocExt.has(e.ext)) {
      let sub = null;
      try {
        if (e.ext === 'docx') sub = word(unpack(data));
        else if (e.ext === 'pptx') sub = slides(unpack(data));
        else if (e.ext === 'pdf') sub = await pdf(data);
      } catch { sub = null; }
      if (!sub || !sub.length) continue;
      let used = 0;
      for (const part of sub) {
        if (parts.length >= zipSectionLimit || chars >= zipCharLimit || used >= 20000) break;
        const left = 20000 - used;
        const text = part.text.length > left ? part.text.slice(0, left) : part.text;
        used += text.length;
        push(zipLabel(e.name) + ' · ' + part.label, text);
      }
      continue;
    }
    let text;
    try { text = new TextDecoder('utf-8').decode(data); } catch { continue; }
    if (!text.trim() || text.includes('\u0000')) continue;
    const bad = (text.match(/\uFFFD/g) || []).length;
    if (bad > text.length * 0.05 + 8) continue;
    const cap = perFileCap[e.rank] || 6000;
    push(zipLabel(e.name), text.length > cap ? text.slice(0, cap) + '\n…（已截取前 ' + cap + ' 字，其余内容未读取）' : text);
  }
  return parts;
}

export async function readMaterials(file) {
  if (!file.size || file.size > maxFile) throw new Error(`单个文件须大于 0 B 且不超过 ${maxFileLabel}。`);
  const format = file.name.split('.').at(-1).toLowerCase();
  let parts;
  if (format === 'docx') parts = word(unpack(await file.arrayBuffer()));
  else if (format === 'pptx') parts = slides(unpack(await file.arrayBuffer()));
  else if (format === 'pdf') {
    if (file.size > 60 * 1024 * 1024) throw new Error('PDF 超过 60 MiB，暂不解析页内文字，将仅保留原件。');
    parts = await pdf(await file.arrayBuffer());
  }
  else if (format === 'zip') parts = await zipArchive(await file.arrayBuffer());
  else if (format === 'json') parts = jsonGroups(await file.text());
  else if (format === 'md' || format === 'txt') parts = textGroups(await file.text(), format === 'md');
  else throw new Error('支持 DOCX、PPTX、PDF、Markdown、TXT、JSON 和 ZIP 压缩包。旧版 Word 或 PowerPoint 可以另存为 DOCX 或 PPTX。');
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
