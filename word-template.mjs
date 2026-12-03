import { strFromU8, strToU8, unzipSync, zipSync } from './fflate.mjs';

export const wordType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const templateLimit = 2 * 1024 * 1024;
export const templateFields = ['姓名', '联系方式', '目标岗位', '简历内容'];
export const defaultTemplate = { id: 'standard', name: '内置 · 墨蓝单栏', fields: templateFields };
export class TemplateError extends Error {}

const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const paragraph = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
const textRun = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
const marker = /\{\{\s*([^{}]+?)\s*\}\}/g;
const wordPart = /^word\/(?:document|header\d+|footer\d+)\.xml$/;
const escapeXml = value => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/gu, '')
  .replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const unescapeXml = value => value.replace(/&(?:#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, entity => {
  const named = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
  if (Object.hasOwn(named, entity)) return named[entity];
  const char = entity[2]?.toLowerCase() === 'x' ? parseInt(entity.slice(3), 16) : parseInt(entity.slice(2), 10);
  return Number.isInteger(char) && char <= 0x10ffff ? String.fromCodePoint(char) : entity;
});

function markersIn(xml) {
  return [...xml.matchAll(paragraph)].flatMap(([p]) => {
    const full = [...p.matchAll(textRun)].map(match => unescapeXml(match[1])).join('');
    return [...full.matchAll(marker)].map(found => found[1]);
  });
}

export function readWordArchive(bytes) {
  if (bytes.length > templateLimit) throw new TemplateError('Word 模板不能超过 2 MB。');
  let files;
  let volume = 0;
  let count = 0;
  const paths = new Set();
  try {
    files = unzipSync(bytes, {
      filter(entry) {
        volume += entry.originalSize;
        if (++count > 250 || volume > 12 * 1024 * 1024) throw new TemplateError('模板解压后的内容过多，请精简模板。');
        if (!entry.name || entry.name.startsWith('/') || /\\|(?:^|\/)\.\.(?:\/|$)/.test(entry.name) || paths.has(entry.name)) {
          throw new TemplateError('模板里的文件结构异常。');
        }
        paths.add(entry.name);
        if (/(?:vbaproject|activex|\/embeddings\/|\/afchunk)/i.test(entry.name)) {
          throw new TemplateError('请上传没有宏或嵌入对象的 Word 模板。');
        }
        return true;
      },
    });
  } catch (error) {
    if (error instanceof TemplateError) throw error;
    throw new TemplateError('无法打开模板，请上传普通的 .docx 文件。');
  }
  if (!files['[Content_Types].xml'] || !files['word/document.xml'] ||
      !strFromU8(files['[Content_Types].xml']).includes(wordType + '.main+xml')) {
    throw new TemplateError('请选择 Word .docx 文件。');
  }
  const parts = Object.keys(files).filter(path => wordPart.test(path));
  for (const path of parts) {
    const xml = strFromU8(files[path]);
    if (/<!DOCTYPE|<!ENTITY|<w:altChunk\b|\bDDE(?:AUTO)?\b/i.test(xml)) {
      throw new TemplateError('模板含有不支持的外部内容或动态字段。');
    }
  }
  return { files, parts };
}

function readTemplate(bytes) {
  const { files, parts } = readWordArchive(bytes);
  const fields = parts.flatMap(path => markersIn(strFromU8(files[path])));
  const unknown = fields.find(field => !templateFields.includes(field));
  if (unknown) throw new TemplateError('模板含有不支持的占位符「' + unknown.slice(0, 70) + '」。');
  const bodyCount = markersIn(strFromU8(files['word/document.xml'])).filter(field => field === '简历内容').length;
  if (bodyCount !== 1 || fields.filter(field => field === '简历内容').length !== 1) {
    throw new TemplateError('请在 Word 正文中添加一个 {{简历内容}} 占位符。');
  }
  return { files, parts, fields: [...new Set(fields)] };
}

export function inspectTemplate(bytes) {
  const { files, parts } = readWordArchive(bytes);
  const fields = parts.flatMap(path => markersIn(strFromU8(files[path])));
  const main = markersIn(strFromU8(files['word/document.xml']));
  const usesLegacyBody = main.filter(field => field === '简历内容').length === 1 &&
    fields.filter(field => field === '简历内容').length === 1 && fields.every(field => templateFields.includes(field));
  return usesLegacyBody ? [...new Set(fields)] : [];
}

function replaceParagraph(source, data) {
  let offset = 0;
  const runs = [...source.matchAll(textRun)].map(match => {
    const text = unescapeXml(match[1]);
    const start = offset;
    offset += text.length;
    return { start, end: offset, offset: match.index, length: match[0].length, text, changed: false };
  });
  const full = runs.map(run => run.text).join('');
  for (const token of [...full.matchAll(marker)].reverse()) {
    const start = token.index;
    const end = start + token[0].length;
    const affected = runs.filter(run => run.end > start && run.start < end);
    affected.forEach((run, index) => {
      const begin = Math.max(0, start - run.start);
      const finish = Math.min(run.end - run.start, end - run.start);
      run.text = run.text.slice(0, begin) + (index === 0 ? data[token[1]] : '') + run.text.slice(finish);
      run.changed = true;
    });
  }
  for (const run of runs.filter(run => run.changed).reverse()) {
    const formatted = '<w:t xml:space="preserve">' +
      escapeXml(run.text).replace(/\n/g, '</w:t><w:br/><w:t xml:space="preserve">') + '</w:t>';
    source = source.slice(0, run.offset) + formatted + source.slice(run.offset + run.length);
  }
  return source;
}

export function fillTemplate(bytes, values) {
  const { files, parts } = readTemplate(bytes);
  for (const part of parts) {
    const xml = strFromU8(files[part]).replace(paragraph, p => replaceParagraph(p, values));
    files[part] = strToU8(xml);
  }
  return zipSync(files, { level: 3 });
}

export function standardWord() {
  const line = (marker, { size, weight = '', space = 80, color = '203B5D' }) =>
    '<w:p><w:pPr><w:spacing w:after="' + space + '" w:line="280" w:lineRule="auto"/></w:pPr>' +
    '<w:r><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft YaHei"/>' +
    weight + '<w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size +
    '"/></w:rPr><w:t>{{' + marker + '}}</w:t></w:r></w:p>';
  const paper = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="950" w:right="1080" w:bottom="950" w:left="1080" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr>';
  const body =
    line('姓名', { size: 40, weight: '<w:b/>' }) +
    line('联系方式', { size: 21, color: '4C6077' }) +
    line('目标岗位', { size: 22, weight: '<w:b/>', space: 280 }) +
    line('简历内容', { size: 22, color: '1A2E42' }) + paper;
  const entries = {
    '[Content_Types].xml': xmlHeader + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="' + wordType + '.main+xml"/></Types>',
    '_rels/.rels': xmlHeader + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
    'word/document.xml': xmlHeader + '<w:document xmlns:w="' + wordNamespace + '"><w:body>' + body + '</w:body></w:document>',
  };
  return zipSync(Object.fromEntries(Object.entries(entries).map(([key, xml]) => [key, strToU8(xml)])), { level: 3 });
}
