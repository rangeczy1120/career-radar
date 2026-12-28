import { strFromU8, strToU8, unzipSync, zipSync } from './fflate.mjs';

export const wordType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const templateLimit = 2 * 1024 * 1024;
export const templateFields = ['姓名', '联系方式', '目标岗位', '简历内容'];
export const defaultTemplate = { id: 'standard', name: '内置 · 墨蓝单栏', fields: templateFields };
export const classicFinanceTemplate = { id: 'finance-classic', name: '内置 · 金融商科经典单栏（推荐）', fields: [] };
export const modernMinimalTemplate = { id: 'modern-minimal', name: '内置 · 现代极简单栏', fields: [] };
export const mossBusinessTemplate = { id: 'moss-business', name: '内置 · 墨绿商务单栏', fields: [] };
export const academicSerifTemplate = { id: 'academic-serif', name: '内置 · 学术科研单栏', fields: [] };
export const builtinTemplates = [classicFinanceTemplate, modernMinimalTemplate, mossBusinessTemplate, academicSerifTemplate, defaultTemplate];
export class TemplateError extends Error {}

const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const paragraph = /<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g;
const textRun = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
const marker = /\{\{\s*([^{}]+?)\s*\}\}/g;
const wordPart = /^word\/(?:document|header\d+|footer\d+)\.xml$/;
const escapeXml = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\uE000-\uF8FF\ufffe\uffff]/gu, '')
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

function replaceParagraph(source, data, bodyEntries) {
  if (bodyEntries) {
    const fullText = [...source.matchAll(textRun)].map(match => unescapeXml(match[1])).join('');
    if (/^\s*\{\{简历内容\}\}\s*$/.test(fullText)) return structuredBodyParagraphs(source, bodyEntries);
  }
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

// 结构化正文（【章节】/条目行/要点行）：按占位符段落的字体字号克隆为多段，
// 章节与条目行加粗、要点行悬挂缩进，还原网页预览的标题层级（不再整段同一样式）。
function structuredBodyParagraphs(source, entries) {
  const pPrMatch = source.match(/<w:pPr>[\s\S]*?<\/w:pPr>/);
  let pPr = (pPrMatch ? pPrMatch[0] : '<w:pPr></w:pPr>').replace('<w:pPr/>', '<w:pPr></w:pPr>');
  pPr = pPr.replace(/<w:numPr>[\s\S]*?<\/w:numPr>/, '');
  const runMatch = source.match(/<w:r>[\s\S]*?<\/w:r>/);
  const rPrMatch = runMatch?.[0].match(/<w:rPr>[\s\S]*?<\/w:rPr>/);
  const rPr = (rPrMatch ? rPrMatch[0] : '<w:rPr/>').replace('<w:rPr/>', '<w:rPr></w:rPr>');
  const boldRPr = /<w:b[^>]*\/>|<w:b[^>]*>[\s\S]*?<\/w:b>/.test(rPr)
    ? rPr.replace(/<w:b[^>]*\/>|<w:b[^>]*>[\s\S]*?<\/w:b>/, '<w:b/>')
    : rPr.replace('</w:rPr>', '<w:b/></w:rPr>');
  const paragraphs = [];
  for (const entry of entries) {
    if (!entry || !['heading', 'title', 'bullet'].includes(entry.kind)) continue;
    const text = String(entry.text ?? '').trim();
    if (!text || text.length > 1800) continue;
    const bold = entry.kind !== 'bullet';
    const ind = entry.kind === 'bullet' ? '<w:ind w:left="240" w:hanging="180"/>' : '';
    let paragraphPr = pPr;
    if (entry.kind === 'title') {
      // 每个项目/经历条目标题单独成段：加粗（boldRPr）+ 段前距 + keepNext，与上方要点清晰隔开
      paragraphPr = paragraphPr
        .replace(/<w:spacing\b[^>]*\/>|<w:spacing\b[^>]*>[\s\S]*?<\/w:spacing>/g, '')
        .replace('<w:pPr>', '<w:pPr><w:keepNext/>')
        .replace('</w:pPr>', '<w:spacing w:before="140" w:after="40"/></w:pPr>');
    } else {
      paragraphPr = paragraphPr.replace('</w:pPr>', ind + '</w:pPr>');
    }
    paragraphs.push('<w:p>' + paragraphPr + '<w:r>' +
      (bold ? boldRPr : rPr) + '<w:t xml:space="preserve">' + escapeXml(text) + '</w:t></w:r></w:p>');
  }
  return paragraphs.join('');
}

export function fillTemplate(bytes, values) {
  const { files, parts } = readTemplate(bytes);
  const bodyEntries = Array.isArray(values['简历内容']) ? values['简历内容'] : null;
  for (const part of parts) {
    const xml = strFromU8(files[part]).replace(paragraph, p => replaceParagraph(p, values, bodyEntries));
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

export function classicFinanceWord() {
  const font = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Microsoft YaHei" w:cs="Times New Roman"/>';
  const rPr = ({ size = 20, bold = false, color = '111827' } = {}) =>
    '<w:rPr>' + font + (bold ? '<w:b/>' : '') + '<w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/></w:rPr>';
  const run = (text, opts) => '<w:r>' + rPr(opts) + '<w:t xml:space="preserve">' + escapeXml(text) + '</w:t></w:r>';
  const centerLine = (text, opts, after = 60) =>
    '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="' + after + '" w:line="260" w:lineRule="auto"/></w:pPr>' + run(text, opts) + '</w:p>';
  const sectionHeading = title =>
    '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="2" w:color="1F2937"/></w:pBdr>' +
    '<w:spacing w:before="140" w:after="70" w:line="260" w:lineRule="auto"/></w:pPr>' +
    run(title, { size: 22, bold: true, color: '111827' }) + '</w:p>';
  const entryRow = (left, mid, right) =>
    '<w:p><w:pPr><w:tabs><w:tab w:val="center" w:pos="4800"/><w:tab w:val="right" w:pos="10186"/></w:tabs>' +
    '<w:spacing w:before="70" w:after="30" w:line="260" w:lineRule="auto"/></w:pPr>' +
    run(left, { size: 20, bold: true }) +
    '<w:r>' + rPr({ size: 20, bold: true }) + '<w:tab/></w:r>' +
    run(mid, { size: 20, bold: true }) +
    '<w:r>' + rPr({ size: 20, bold: true }) + '<w:tab/></w:r>' +
    run(right, { size: 20, bold: true }) + '</w:p>';
  const bulletLine = text =>
    '<w:p><w:pPr><w:ind w:left="240" w:hanging="180"/><w:spacing w:after="35" w:line="255" w:lineRule="auto"/></w:pPr>' +
    run('•', { size: 19, color: '1F2937' }) + '<w:r>' + rPr({ size: 19, color: '1F2937' }) + '<w:tab/></w:r>' +
    run(text, { size: 19, color: '1F2937' }) + '</w:p>';
  const plainLine = text =>
    '<w:p><w:pPr><w:spacing w:after="35" w:line="255" w:lineRule="auto"/></w:pPr>' +
    run(text, { size: 19, color: '1F2937' }) + '</w:p>';

  const paper = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="720" w:right="860" w:bottom="720" w:left="860" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>';
  const body = [
    centerLine('林xxx', { size: 34, bold: true, color: '111827' }, 40),
    centerLine('电话：(86) xxxx | 邮箱：xxxxx', { size: 19, color: '374151' }, 100),

    sectionHeading('教育背景'),
    entryRow('xx大学', '金融专业', '2016.08-2020.06'),
    plainLine('学习成绩：GPA：3.8/4.0；综绩排名：4/158；'),
    plainLine('主要荣誉：2016-2018年国家奖学金、2016-2018年xx大学一等奖学金、2017年全国大学生英语竞赛一等奖等'),
    entryRow('华威大学', '金融专业', '2018.10-2018.12'),
    plainLine('学习成绩：GPA：3.8/4.0'),
    plainLine('主要课程：金融学、投资学、项目评估等'),

    sectionHeading('实习经历'),
    entryRow('华夏基金', '国际投资部，研究助理', '2019.08-至今'),
    bulletLine('潍柴动力：复盘潍柴动力发动机成长史，分析公司在不同阶段成功的原因，从而判断未来的市场格局和公司地位，认为在产品同质化的趋势下，公司过去成功所依赖的优势被削弱，市场高估了市占率提升的速度'),
    bulletLine('华润啤酒：通过大量草根调研，分别总结现饮和非现饮渠道以及高中低三个价格带的行业竞争要素，复盘华润啤酒的成长史，判断公司竞争优势'),
    entryRow('中泰证券', '行业研究部，研究助理', '2018.06-2018.09'),
    bulletLine('协助基金经理研究洋河股份、山西汾酒、古井贡酒等个股'),
    bulletLine('访谈公司经销商，与公司董秘定期交流，草根调研济南、泰安等地的终端零售网点获取第一手信息'),
    bulletLine('拆分主营收入，结合市场规模及公司竞争力变化，进行盈利预测，搭建估值模型，形成投资建议'),
    entryRow('安永', '审计部，审计助理', '2018.01-2018.02'),
    bulletLine('参与某上市公司的年审项目，xxx'),
    bulletLine('编写应收账款、银行存款等科目的工作底稿，xxxx'),

    sectionHeading('科研经历'),
    entryRow('《xxxx》', '独立作者', '2019.08-至今'),
    bulletLine('Xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'),
    bulletLine('XXXXXXX'),
    entryRow('《xxxx》', '独立作者', '2019.08-至今'),
    bulletLine('Xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'),
    bulletLine('XXXXXXX'),

    sectionHeading('课外活动'),
    entryRow('xx大学学生会', '策划部部长', '2017.09-2018.06'),
    bulletLine('策划xx大学案例分析大赛，负责预算、前期宣传等，吸引200+支队伍参赛'),
    bulletLine('制定商业计划书，累计获得赞助商30000+元赞助'),
    bulletLine('比赛跨度两个月，全程跟进比赛进度，负责项目催办、后勤管理等工作'),
    entryRow('xx大学学生会', '策划部部长', '2017.09-2018.06'),
    bulletLine('策划xx大学案例分析大赛，负责预算、前期宣传等，吸引200+支队伍参赛'),
    bulletLine('制定商业计划书，累计获得赞助商30000+元赞助'),
    bulletLine('比赛跨度两个月，全程跟进比赛进度，负责项目催办、后勤管理等工作'),
    entryRow('xx大学辩论队', '队员＆教练', '2014.09-2016.06'),
    bulletLine('作为主力队员，参加2017年xx大学院系辩论赛，获得校级冠军'),

    sectionHeading('其他信息'),
    plainLine('英语水平：四级：625；六级：588；雅思7.0；英语可作为工作语言'),
    plainLine('计算机能力：熟练掌握Microsoft Office办公软件、Wind、Choice等'),
    plainLine('兴趣爱好：羽毛球；吉他；钢琴；xxxx'),
    paper,
  ].join('');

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

/* ---------- 系统内置模板：现代极简 / 墨绿商务 / 学术科研 ---------- */
const sampleHeadingSections = [
  { title: '教育背景', rows: [
    ['entry', '示例大学', '金融科技 · 本科', '2023.09 – 2027.06'],
    ['plain', '主修课程：数据分析、金融科技导论、产品设计基础；GPA 3.8/4.0。'],
  ] },
  { title: '实习经历', rows: [
    ['entry', '示例科技', '产品运营实习生', '2026.06 – 2026.09'],
    ['bullet', '负责校园产品的用户增长与活动运营，跟进数据复盘与策略迭代。'],
    ['bullet', '策划 3 场拉新活动，累计参与 600+ 人次，转化率提升 12%。'],
  ] },
  { title: '项目经历', rows: [
    ['entry', 'AI Agent 求职分析项目', '项目组长', '2026.03 – 2026.06'],
    ['bullet', '整理岗位 JD 与真实经历，设计岗位匹配与简历草稿流程。'],
    ['bullet', '核对 20 条岗位信息的来源与核验时间，输出可复核的交付。'],
  ] },
  { title: '比赛经历', rows: [
    ['entry', '案例分析大赛', '团队队长', '2025.10'],
    ['bullet', '以消费品牌为案例完成市场与渠道分析，输出汇报方案。'],
  ] },
  { title: '校园经历', rows: [
    ['entry', '学生会职业发展部', '活动负责人', '2025.09 – 2026.06'],
    ['bullet', '策划并主持 2 场行业分享会，组织简历工作坊并联系校友嘉宾。'],
  ] },
  { title: '技能与证书', rows: [
    ['entry', '专业能力与资质', '', ''],
    ['bullet', '英语 CET-6 607，可流畅阅读英文行业报告。'],
    ['bullet', 'Excel（透视表、函数、预算模型）、Python 与 SQL 基础。'],
  ] },
  { title: '其他信息', rows: [
    ['entry', '补充说明', '', ''],
    ['bullet', '每周可到岗 5 天，持续 3 个月以上。'],
    ['plain', '可提供项目作品集与证明材料。'],
  ] },
];

function packDocument(body) {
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

function themedResumeWord(theme) {
  const font = '<w:rFonts w:ascii="' + theme.ascii + '" w:hAnsi="' + theme.ascii + '" w:eastAsia="' + theme.eastAsia + '" w:cs="' + theme.ascii + '"/>';
  const rPr = ({ size = theme.size, bold = false, color = theme.body } = {}) =>
    '<w:rPr>' + font + (bold ? '<w:b/>' : '') + '<w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/></w:rPr>';
  const run = (text, opts) => '<w:r>' + rPr(opts) + '<w:t xml:space="preserve">' + escapeXml(text) + '</w:t></w:r>';
  const pageWidth = 11906 - theme.margin.left - theme.margin.right;
  const align = theme.nameCenter ? '<w:jc w:val="center"/>' : '';
  const paragraphs = [];

  paragraphs.push(
    '<w:p><w:pPr>' + align + '<w:spacing w:after="40" w:line="240" w:lineRule="auto"/></w:pPr>' +
    run('林一', { size: theme.nameSize, bold: true, color: theme.nameColor }) + '</w:p>'
  );
  paragraphs.push(
    '<w:p><w:pPr>' + align +
    (theme.contactRule ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="6" w:color="' + theme.contactRule + '"/></w:pBdr>' : '') +
    '<w:spacing w:after="' + (theme.contactRule ? 140 : 90) + '" w:line="240" w:lineRule="auto"/></w:pPr>' +
    run('电话：138-0000-0000 | 邮箱：linyi@example.edu', { size: theme.contactSize, color: theme.contactColor }) + '</w:p>'
  );

  for (const section of sampleHeadingSections) {
    paragraphs.push(
      '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="' + theme.headingRuleSz + '" w:space="3" w:color="' + theme.headingRuleColor + '"/></w:pBdr>' +
      '<w:spacing w:before="' + theme.headingBefore + '" w:after="' + theme.headingAfter + '" w:line="240" w:lineRule="auto"/></w:pPr>' +
      run(section.title, { size: theme.headingSize, bold: true, color: theme.headingColor }) + '</w:p>'
    );
    for (const [kind, ...value] of section.rows) {
      if (kind === 'entry') {
        const [left, mid, right] = value;
        paragraphs.push(
          '<w:p><w:pPr><w:tabs><w:tab w:val="' + theme.midTab + '" w:pos="' + theme.midPos + '"/>' +
          '<w:tab w:val="right" w:pos="' + pageWidth + '"/></w:tabs>' +
          '<w:spacing w:before="70" w:after="30" w:line="260" w:lineRule="auto"/></w:pPr>' +
          run(left, { size: theme.entrySize, bold: true, color: theme.entryLeftColor }) +
          '<w:r>' + rPr({ size: theme.entrySize, color: theme.entryMidColor }) + '<w:tab/></w:r>' +
          run(mid, { size: theme.entrySize, color: theme.entryMidColor }) +
          '<w:r>' + rPr({ size: theme.entrySize, color: theme.entryRightColor }) + '<w:tab/></w:r>' +
          run(right, { size: theme.entrySize, color: theme.entryRightColor }) + '</w:p>'
        );
      } else if (kind === 'bullet') {
        paragraphs.push(
          '<w:p><w:pPr><w:ind w:left="240" w:hanging="180"/><w:spacing w:after="35" w:line="' + theme.line + '" w:lineRule="auto"/></w:pPr>' +
          run('•', { size: theme.size, color: theme.bulletColor }) + '<w:r>' + rPr({ size: theme.size, color: theme.bulletColor }) + '<w:tab/></w:r>' +
          run(value[0], { size: theme.size, color: theme.bulletColor }) + '</w:p>'
        );
      } else {
        paragraphs.push(
          '<w:p><w:pPr><w:spacing w:after="35" w:line="' + theme.line + '" w:lineRule="auto"/></w:pPr>' +
          run(value[0], { size: theme.size, color: theme.plainColor }) + '</w:p>'
        );
      }
    }
  }
  const paper = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + theme.margin.top + '" w:right="' + theme.margin.right +
    '" w:bottom="' + theme.margin.bottom + '" w:left="' + theme.margin.left + '" w:header="400" w:footer="400" w:gutter="0"/></w:sectPr>';
  return packDocument(paragraphs.join('') + paper);
}

export function modernMinimalWord() {
  return themedResumeWord({
    ascii: 'Aptos', eastAsia: 'Microsoft YaHei',
    margin: { top: 800, right: 900, bottom: 800, left: 900 },
    nameCenter: false, nameSize: 36, nameColor: '1F3029',
    contactSize: 19, contactColor: '5D6B60', contactRule: 'B7C99C',
    headingSize: 21, headingColor: '3F5834', headingRuleSz: 8, headingRuleColor: 'B7C99C',
    headingBefore: 210, headingAfter: 70,
    size: 19, line: 260, body: '1F3029', plainColor: '5D6B60', bulletColor: '2F3A33',
    entrySize: 20, entryLeftColor: '1F3029', entryMidColor: '5D6B60', entryRightColor: '8B978D',
    midTab: 'left', midPos: 4300,
  });
}

export function mossBusinessWord() {
  return themedResumeWord({
    ascii: 'Calibri', eastAsia: 'Microsoft YaHei',
    margin: { top: 720, right: 860, bottom: 720, left: 860 },
    nameCenter: true, nameSize: 34, nameColor: '14352A',
    contactSize: 19, contactColor: '506B42', contactRule: '',
    headingSize: 22, headingColor: '14352A', headingRuleSz: 12, headingRuleColor: '14352A',
    headingBefore: 190, headingAfter: 70,
    size: 19, line: 260, body: '1F3029', plainColor: '3E4C44', bulletColor: '2F3A33',
    entrySize: 20, entryLeftColor: '14352A', entryMidColor: '14352A', entryRightColor: '506B42',
    midTab: 'center', midPos: 4700,
  });
}

export function academicSerifWord() {
  return themedResumeWord({
    ascii: 'Times New Roman', eastAsia: 'SimSun',
    margin: { top: 900, right: 1000, bottom: 900, left: 1000 },
    nameCenter: true, nameSize: 32, nameColor: '111111',
    contactSize: 19, contactColor: '444444', contactRule: '',
    headingSize: 22, headingColor: '111111', headingRuleSz: 6, headingRuleColor: '222222',
    headingBefore: 200, headingAfter: 70,
    size: 20, line: 270, body: '111111', plainColor: '333333', bulletColor: '1F1F1F',
    entrySize: 20, entryLeftColor: '111111', entryMidColor: '333333', entryRightColor: '333333',
    midTab: 'center', midPos: 4700,
  });
}

export const builtinSampleWords = {
  [classicFinanceTemplate.id]: { bytes: classicFinanceWord, fields: classicFinanceTemplate.fields, title: '金融商科经典单栏简历模板' },
  [modernMinimalTemplate.id]: { bytes: modernMinimalWord, fields: modernMinimalTemplate.fields, title: '现代极简单栏简历模板' },
  [mossBusinessTemplate.id]: { bytes: mossBusinessWord, fields: mossBusinessTemplate.fields, title: '墨绿商务单栏简历模板' },
  [academicSerifTemplate.id]: { bytes: academicSerifWord, fields: academicSerifTemplate.fields, title: '学术科研单栏简历模板' },
  [defaultTemplate.id]: { bytes: standardWord, fields: defaultTemplate.fields, title: '墨蓝单栏简历模板' },
};
