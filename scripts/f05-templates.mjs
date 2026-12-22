// F-05 Word 导出排版测试模板生成器：金融投研 / 咨询 / 互联网技术 三份中文求职简历 DOCX。
// 覆盖：编号标题、多 run 标题、制表符（tab/空格填充）、左右对齐、项目符号（字面 + numPr）、
// 跨页长内容、尾部空段与分页符段、中文 Word 数字 styleId 标题、长标题防重叠。
// 用法：node build.mjs && node scripts/f05-templates.mjs  → 写出 scripts/fixtures/f05/*.docx
import { strToU8, zipSync } from '../dist/server/fflate.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const xmlHeader = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const RELS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const escapeXml = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[ch]);

const rPr = ({ font = 'Times New Roman', east = 'SimSun', size = 21, bold = false, italic = false, color = '111111' } = {}) =>
  '<w:rPr><w:rFonts w:ascii="' + font + '" w:hAnsi="' + font + '" w:eastAsia="' + east + '"/>' +
  (bold ? '<w:b/>' : '') + (italic ? '<w:i/>' : '') +
  '<w:color w:val="' + color + '"/><w:sz w:val="' + size + '"/><w:szCs w:val="' + size + '"/></w:rPr>';
const run = (text, opts) => '<w:r>' + rPr(opts) + '<w:t xml:space="preserve">' + escapeXml(text) + '</w:t></w:r>';
const runNode = (node, opts) => '<w:r>' + rPr(opts) + node + '</w:r>';
const tabNode = '<w:tab/>';

// 段落：content 为 run 片段字符串的拼接；pPr 追加段落属性
const para = (content, { style = '', tabs = '', ind = '', keepNext = false, spacing = '<w:spacing w:after="60" w:line="260" w:lineRule="auto"/>' } = {}) =>
  '<w:p><w:pPr>' + (style ? '<w:pStyle w:val="' + style + '"/>' : '') + (keepNext ? '<w:keepNext/>' : '') +
  (tabs ? '<w:tabs>' + tabs + '</w:tabs>' : '') + ind + spacing + '</w:pPr>' + content + '</w:p>';

const headingPara = (runs, { style = '' } = {}) => para(runs, { style, spacing: '<w:spacing w:before="160" w:after="80" w:line="260" w:lineRule="auto"/>', keepNext: true });
const entryPara = (left, mid, right, opts = {}) => para(
  run(left, { bold: true, size: 21 }) + runNode(tabNode, { size: 21 }) +
  run(mid, opts.midItalic ? { italic: true, size: 21, color: '333333' } : { size: 21, color: '333333' }) +
  runNode(tabNode, { size: 21 }) + run(right, { size: 21, color: '444444' }),
  { tabs: '<w:tab w:val="left" w:pos="2800"/><w:tab w:val="right" w:pos="9346"/>', spacing: '<w:spacing w:before="60" w:after="30" w:line="260" w:lineRule="300"/>' });
const bulletPara = (text, { numbered = false } = {}) => para(
  run((numbered ? '' : '• ') + text, { size: 20, color: '1F1F1F' }),
  { ind: '<w:ind w:left="420" w:hanging="220"/>', spacing: '<w:spacing w:after="30" w:line="255" w:lineRule="auto"/>' });
const plainPara = (text) => para(run(text, { size: 20, color: '333333' }), { spacing: '<w:spacing w:after="30" w:line="255" w:lineRule="auto"/>' });

const sectPr = '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="850" w:right="1000" w:bottom="850" w:left="1000" w:header="450" w:footer="450" w:gutter="0"/></w:sectPr>';

function packDocx(body, { styles = '', numbering = '' } = {}) {
  const entries = {
    '[Content_Types].xml': xmlHeader + '<Types xmlns="' + CT + '">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      (styles ? '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' : '') +
      (numbering ? '<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>' : '') +
      '</Types>',
    '_rels/.rels': xmlHeader + '<Relationships xmlns="' + RELS + '">' +
      '<Relationship Id="rId1" Type="' + R + '/officeDocument" Target="word/document.xml"/>' +
      '</Relationships>',
    'word/_rels/document.xml.rels': xmlHeader + '<Relationships xmlns="' + RELS + '">' +
      (styles ? '<Relationship Id="rId2" Type="' + R + '/styles" Target="styles.xml"/>' : '') +
      (numbering ? '<Relationship Id="rId3" Type="' + R + '/numbering" Target="numbering.xml"/>' : '') +
      '</Relationships>',
    'word/document.xml': xmlHeader + '<w:document xmlns:w="' + W + '"><w:body>' + body + '</w:body></w:document>',
  };
  if (styles) entries['word/styles.xml'] = styles;
  if (numbering) entries['word/numbering.xml'] = numbering;
  return zipSync(Object.fromEntries(Object.entries(entries).map(([key, xml]) => [key, strToU8(xml)])), { level: 3 });
}

const longBullets = (n, prefix) => Array.from({ length: n }, (_, i) =>
  bulletPara(prefix + '第 ' + (i + 1) + ' 项：基于虚构口径完成数据抽取与核对，输出可用于复核的过程记录，并与团队同步结论。'));

/* 1. 金融投研：编号标题（一、二、…）+ 数字 styleId + 多 run 标题 + 字面项目符号 + 跨页 + 尾部空白页陷阱 */
export function financeResearchWord() {
  const body = [
    para(run('林研', { size: 40, bold: true, color: '1A2E42' }), { spacing: '<w:spacing w:after="40" w:line="260" w:lineRule="auto"/>' }),
    para(run('电话：138-0000-0000 | 邮箱：linyan@example.invalid', { size: 19, color: '4C6077' }), { spacing: '<w:spacing w:after="80" w:line="260" w:lineRule="auto"/>' }),
    para(run('求职意向：行研实习', { size: 20, bold: true, color: '1A2E42' }), { spacing: '<w:spacing w:after="100" w:line="260" w:lineRule="auto"/>' }),
    headingPara(run('一、教育背景', { size: 24, bold: true }), { style: '1' }),
    entryPara('xx大学', '金融学 · 本科', '2023.09-至今'),
    plainPara('主修课程：投资学、公司金融、计量经济学；GPA 3.8/4.0。'),
    headingPara(run('二、', { size: 24, bold: true }) + run('实习经历', { size: 24, bold: true, color: '1F2937' })),
    entryPara('xx证券', '研究所 · 行研助理', '2026.07-2026.09'),
    ...longBullets(4, '行研支持：'),
    headingPara(run('三、项目经历', { size: 24, bold: true })),
    entryPara('行业数据库搭建项目', '数据负责人', '2026.03-2026.06'),
    ...longBullets(5, '数据处理：'),
    headingPara(run('四、比赛经历', { size: 24, bold: true })),
    entryPara('案例分析大赛', '团队队长', '2025.10'),
    bulletPara('完成虚构行业公司分析并输出报告。'),
    headingPara(run('五、技能与证书', { size: 24, bold: true })),
    plainPara('英语 CET-6 607；Wind、Excel 熟练。'),
    // 尾部空白页陷阱：空段 + 分页符段 + 节属性载体段
    para('', { spacing: '<w:spacing w:after="0"/>' }),
    para(runNode('<w:br w:type="page"/>', { size: 21 })),
    '<w:p><w:pPr>' + sectPr + '</w:pPr></w:p>',
  ].join('');
  return packDocx(body);
}

/* 2. 咨询：样式驱动字体 + numPr 编号项目符号 + 教育章节仅单列正文行 + 标题带全角冒号/句点 + 跨页 */
export function consultingWord() {
  const numbering = xmlHeader + '<w:numbering xmlns:w="' + W + '">' +
    '<w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="hybridMultilevel"/>' +
    '<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/>' +
    '<w:pPr><w:ind w:left="420" w:hanging="220"/></w:pPr></w:lvl></w:abstractNum>' +
    '<w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>';
  const numberedBullet = text => para(
    run(text, { size: 20, color: '2B2B2B' }),
    { ind: '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>', spacing: '<w:spacing w:after="30" w:line="255" w:lineRule="auto"/>' });
  const body = [
    para(run('陈询', { size: 38, bold: true, color: '102A43' }), { spacing: '<w:spacing w:after="40" w:line="260" w:lineRule="auto"/>' }),
    para(run('电话：139-0000-0000 | 邮箱：chenxun@example.invalid', { size: 19, color: '486581' }), { spacing: '<w:spacing w:after="100" w:line="260" w:lineRule="260"/>' }),
    headingPara(run('教育背景', { size: 23, bold: true }) + run('：', { size: 23 })),
    // 教育章节仅单列正文行（无条目行）：验证标题/正文样式兜底不取项目符号
    plainPara('xx大学 · 工商管理 · 本科（2023.09-至今）'),
    plainPara('主修：战略管理、市场研究；GPA 3.7/4.0。'),
    headingPara(run('实习经历', { size: 23, bold: true }) + run('.', { size: 23 })),
    entryPara('xx咨询', '战略咨询 PTA', '2026.05-2026.08', { midItalic: true }),
    numberedBullet('桌面研究：整理虚构行业数据并输出市场概览。'),
    numberedBullet('访谈纪要：跟进客户访谈并整理关键结论。'),
    headingPara(run('项目经历', { size: 23, bold: true })),
    entryPara('市场进入研究项目', '分析支持', '2026.02-2026.04'),
    numberedBullet('构建市场规模测算模型并校验口径。'),
    ...longBullets(4, '案例分析：'),
    headingPara(run('其他信息', { size: 23, bold: true })),
    plainPara('英语可作为工作语言；每周可到岗 5 天。'),
    '<w:p><w:pPr>' + sectPr + '</w:pPr></w:p>',
  ].join('');
  return packDocx(body, { numbering });
}

/* 3. 互联网技术：章节顺序与简历顺序不同 + Heading 样式 id + 空格填充日期行 + 长标题 + 跨页 */
export function techWord() {
  // 空格填充的三列条目行：触发制表位换算路径（日期右对齐）
  const spaceEntry = (left, mid, right) => para(
    run(left, { size: 20, bold: true }) + run('   ' + mid + '      ' + right, { size: 20, color: '3F3F3F' }),
    { spacing: '<w:spacing w:before="60" w:after="30" w:line="260" w:lineRule="auto"/>' });
  const body = [
    para(run('周码', { size: 36, bold: true, color: '0F172A' }), { spacing: '<w:spacing w:after="40" w:line="260" w:lineRule="auto"/>' }),
    para(run('电话：137-0000-0000 | 邮箱：zhouma@example.invalid', { size: 19, color: '475569' }), { spacing: '<w:spacing w:after="100" w:line="260" w:lineRule="auto"/>' }),
    headingPara(run('项目经历', { size: 22, bold: true, color: '0F172A' }), { style: 'Heading1' }),
    // 超长标题：验证制表位防重叠
    spaceEntry('基于大语言模型的智能求职分析与简历生成平台建设项目（负责人）', '核心开发', '2026.03-至今'),
    ...longBullets(4, '工程实现：'),
    headingPara(run('实习经历', { size: 22, bold: true, color: '0F172A' }), { style: 'Heading2' }),
    spaceEntry('xx科技', '后端开发实习生', '2026.06-2026.09'),
    ...longBullets(3, '后端开发：'),
    headingPara(run('教育背景', { size: 22, bold: true, color: '0F172A' })),
    spaceEntry('xx大学', '计算机科学与技术 · 本科', '2023.09-2027.06'),
    plainPara('数据结构、操作系统、计算机网络；GPA 3.6/4.0。'),
    headingPara(run('比赛经历', { size: 22, bold: true, color: '0F172A' }), { style: '2' }),
    spaceEntry('黑客松大赛', '开发成员', '2025.11'),
    bulletPara('实现虚构服务并完成线上演示。'),
    headingPara(run('技能与证书', { size: 22, bold: true, color: '0F172A' })),
    plainPara('Python、SQL、Git；CET-6 590。'),
    '<w:p><w:pPr>' + sectPr + '</w:pPr></w:p>',
  ].join('');
  return packDocx(body);
}

export const f05Templates = [
  { id: 'f05-finance-research', name: '金融投研测试模板', bytes: financeResearchWord },
  { id: 'f05-consulting', name: '咨询测试模板', bytes: consultingWord },
  { id: 'f05-tech', name: '互联网技术测试模板', bytes: techWord },
];

// 直接运行：写出 fixtures
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'f05');
  mkdirSync(dir, { recursive: true });
  for (const template of f05Templates) {
    const path = resolve(dir, template.id + '.docx');
    writeFileSync(path, template.bytes());
    console.log('written', path);
  }
}
