// F-05 Word 导出排版回归：三份行业测试模板（编号标题/多run标题/制表符/项目符号/跨页）经
// outlineNativeWord + fillNativeResume + fillTemplate 全流程断言，覆盖六项修复。
// 运行前先 node build.mjs。全程本地合成数据，无网络与付费 AI。
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import worker from '../dist/server/index.js';
import { f05Templates, f05StressTemplates } from './f05-templates.mjs';
import { outlineNativeWord, fillNativeResume } from '../dist/server/native-word.mjs';
import { fillTemplate, standardWord, TemplateError } from '../dist/server/word-template.mjs';
import { composeParagraphs } from '../dist/server/resume-builder.mjs';
import { strFromU8, strToU8, unzipSync, zipSync } from '../dist/server/fflate.mjs';

const fixtureDir = resolve(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'f05');
const xml = docx => strFromU8(unzipSync(docx)['word/document.xml']);
const paragraphs = source => [...source.matchAll(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g)].map(match => match[0]);
const pText = p => [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(match => match[1]).join('');
const pPr = p => p.match(/<w:pPr>[\s\S]*?<\/w:pPr>/)?.[0] || '';
const tabsIn = p => (pPr(p).match(/<w:tab /g) || []).length;
const hasNumPr = p => /<w:numPr>/.test(pPr(p));
const headingLines = source => paragraphs(source).map(pText).filter(text => /^(教育背景|实习经历|项目经历|比赛经历|校园经历|技能与证书|其他信息)$/.test(text));

// 与网页预览一致的简历正文（groupResume 顺序）
const sectionsFixture = [
  { title: '教育背景', items: [{ id: 'edu-1', category: '教育与课程', title: 'xx大学', role: '金融学 · 本科', period: '2023.09-至今',
    bullets: ['学习成绩：GPA 3.8/4.0。', '主修课程：投资学、公司金融、计量经济学。'] }] },
  { title: '实习经历', items: [{ id: 'exp-1', category: '实习与工作', title: 'xx证券', role: '行研助理', period: '2026.07-2026.09',
    bullets: ['行研支持：完成虚构行业数据整理与口径核对。', '纪要整理：输出访谈纪要并同步结论。'] }] },
  { title: '项目经历', items: [{ id: 'proj-1', category: '项目经历', title: '基于大语言模型的智能求职分析与简历生成平台建设项目', role: '核心开发', period: '2026.03-至今',
    bullets: ['工程实现：完成简历草稿、事实引用与导出流程。', '数据核对：核对岗位信息并输出复核记录。'] }] },
  { title: '比赛经历', items: [{ id: 'comp-1', category: '比赛经历', title: '案例分析大赛', role: '团队队长', period: '2025.10',
    bullets: ['完成虚构行业公司分析与报告输出。'] }] },
  { title: '技能与证书', items: [{ id: 'skill-1', category: '技能与证书', title: '专业能力与资质', role: '', period: '',
    bullets: ['英语 CET-6 607，可流畅阅读英文报告。'] }] },
];
const previewOrder = sectionsFixture.map(section => section.title);

const identity = { name: '演示用户', contact: '电话：138-0000-0000 | 邮箱：demo@example.invalid', target: '测试岗位' };
const byId = id => f05Templates.find(template => template.id === id);

// *.docx 被 .gitignore 排除：缺失时按生成器现场重建（fixtures 不入库）
for (const template of f05Templates) {
  const path = resolve(fixtureDir, template.id + '.docx');
  if (!existsSync(path)) {
    mkdirSync(fixtureDir, { recursive: true });
    writeFileSync(path, template.bytes());
  }
  assert(existsSync(path), template.id + ' fixture missing');
}

// ---- 模板 1 · 金融投研：编号标题 + 数字 styleId + 多 run 标题 + 字面项目符号 + 空白页陷阱 ----
{
  const bytes = byId('f05-finance-research').bytes();
  const { slots: reports } = outlineNativeWord(bytes);
  for (const title of ['教育背景', '实习经历', '项目经历', '比赛经历', '技能与证书']) {
    assert(reports.some(row => row.section === title), '编号章节应被识别：' + title);
  }
  const filled = xml(fillNativeResume(bytes, sectionsFixture, identity));
  assert.deepEqual(headingLines(filled), previewOrder, '导出章节顺序必须与网页预览一致');
  assert(!filled.includes('一、教育背景') && !filled.includes('二、实习经历') && !filled.includes('三、项目经历'), '编号前缀应被清除');
  const educationBullet = paragraphs(filled).find(p => pText(p).startsWith('学习成绩：'));
  assert(educationBullet && !hasNumPr(educationBullet) && !pText(educationBullet).startsWith('• '), '教育背景不得变成项目符号');
  const projectBullet = paragraphs(filled).find(p => pText(p).startsWith('•') && pText(p).includes('工程实现'));
  assert(projectBullet && /<w:tab\/>/.test(projectBullet), '项目要点保留项目符号并用制表符对齐折行');
  const heading = paragraphs(filled).find(p => pText(p) === '教育背景');
  assert(/w:sz w:val="24"/.test(heading), '章节标题保留模板字号');
  const eduTitle = paragraphs(filled).find(p => pText(p).startsWith('xx大学'));
  assert.equal(tabsIn(eduTitle), 2, '教育条目行保留三列制表符');
  assert(/<w:b w:val="1"\/>/.test(eduTitle), '条目标题行加粗，便于一眼分辨多个项目');
  assert(/<w:spacing [^>]*w:before="70"/.test(pPr(eduTitle)) && /<w:keepNext\/>/.test(pPr(eduTitle)), '条目首行保持与章节标题的间距并防止孤行');
  const longTitle = paragraphs(filled).find(p => pText(p).includes('基于大语言模型的智能求职分析'));
  assert(longTitle && tabsIn(longTitle) === 1, '自带制表位的长标题行应改为单右制表位防重叠');
  assert(/w:val="right"/.test(pPr(longTitle)), '长标题行日期右对齐');
  assert(!filled.includes('w:type="page"'), '尾部空白页/分页符段应被清理');
  const lastP = paragraphs(filled).at(-1);
  assert(pText(lastP).trim(), '正文末尾不应有空白段落');
  assert(/<w:sectPr>[\s\S]*?<\/w:sectPr>\s*<\/w:body>/.test(filled), '节属性移至正文末尾，避免空白尾页');
  assert(filled.includes('w:ascii="Times New Roman"'), '导出保留模板字体声明');
}

// ---- 模板 2 · 咨询：numPr 编号项目符号 + 教育章节仅单列正文行 + 标题带全角冒号/句点 ----
{
  const bytes = byId('f05-consulting').bytes();
  const { slots: reports } = outlineNativeWord(bytes);
  assert(reports.some(row => row.section === '教育背景'), '「教育背景：」应被识别');
  assert(reports.some(row => row.section === '实习经历'), '「实习经历.」应被识别');
  const filled = xml(fillNativeResume(bytes, sectionsFixture, identity));
  assert.deepEqual(headingLines(filled), previewOrder, '导出章节顺序必须与网页预览一致');
  assert(!filled.includes('教育背景：'), '标题全角冒号残留应被清除');
  const eduLine = paragraphs(filled).find(p => pText(p).startsWith('学习成绩：'));
  assert(eduLine && !hasNumPr(eduLine) && !pText(eduLine).startsWith('• '), '教育章节仅单列正文行时也不得变成项目符号');
  const projBullet = paragraphs(filled).find(p => pText(p).startsWith('工程实现：'));
  assert(projBullet && hasNumPr(projBullet), '咨询模板项目要点保留 numPr 编号项目符号');
  const eduPlain = paragraphs(filled).find(p => pText(p).startsWith('主修课程：'));
  assert(eduPlain && !hasNumPr(eduPlain), '教育正文行不带项目符号');
  const skillsBullet = paragraphs(filled).find(p => pText(p).startsWith('英语 CET-6'));
  assert(skillsBullet && !hasNumPr(skillsBullet) && !pText(skillsBullet).startsWith('• '), '无匹配章节的要点用正文样式兜底，不得误用项目符号');
}

// ---- 模板 3 · 互联网技术：模板章节顺序与预览不同 + Heading 样式 id + 空格填充日期行 + 长标题 ----
{
  const bytes = byId('f05-tech').bytes();
  const { slots: reports } = outlineNativeWord(bytes);
  assert(reports.some(row => row.section === '项目经历'), 'Heading1 样式章节应被识别');
  assert(reports.some(row => row.section === '比赛经历'), '数字样式 id「2」章节应被识别');
  const filled = xml(fillNativeResume(bytes, sectionsFixture, identity));
  assert.deepEqual(headingLines(filled), previewOrder, '模板章节顺序不同时，导出仍按网页预览顺序');
  const longTitle = paragraphs(filled).find(p => pText(p).includes('基于大语言模型的智能求职分析'));
  assert(longTitle, '长标题条目行存在');
  assert.equal(tabsIn(longTitle), 2, '普通长标题换算左右制表位');
  const leftPos = Number(pPr(longTitle).match(/<w:tab w:val="left" w:pos="(\d+)"/)?.[1]);
  assert(leftPos >= 5200, '左侧制表位位于标题宽度之后，不与中部列重叠（pos=' + leftPos + '）');
  // 超长标题（约 40 字）：触发防重叠保护，只保留右对齐制表位
  const oversized = JSON.parse(JSON.stringify(sectionsFixture));
  oversized[2].items[0].title = '基于多模态大语言模型的智能求职分析、简历生成、岗位匹配与投递管理一体化平台建设项目';
  const filledWide = xml(fillNativeResume(bytes, oversized, identity));
  const wideTitle = paragraphs(filledWide).find(p => pText(p).includes('基于多模态大语言模型'));
  assert(wideTitle, '超长标题条目行存在');
  assert.equal(tabsIn(wideTitle), 1, '超长标题行只保留右对齐制表位，避免与中部列重叠');
  assert(/w:val="right"/.test(pPr(wideTitle)), '超长标题行日期右对齐');
  const eduTitle = paragraphs(filled).find(p => pText(p).startsWith('xx大学'));
  assert.equal(tabsIn(eduTitle), 2, '空格填充日期行应换算为三列制表位');
}

// ---- 占位符模板（标准模板）：结构化正文分级，标题加粗、要点缩进 ----
{
  const entries = composeParagraphs(sectionsFixture);
  const filled = xml(fillTemplate(standardWord(), { 姓名: '演示用户', 联系方式: 'x', 目标岗位: 'y', 简历内容: entries }));
  const lines = paragraphs(filled).filter(p => pText(p).trim());
  const bodyLines = lines.slice(3); // 姓名/联系方式/目标岗位在前
  assert.equal(bodyLines.length, entries.length, '结构化正文按行生成独立段落');
  const heading = bodyLines.find(p => pText(p) === '【教育背景】');
  assert(heading && /<w:b\/>/.test(heading), '章节行加粗');
  const title = bodyLines.find(p => pText(p).includes('xx大学 · 金融学 · 本科 · 2023.09-至今'));
  assert(title && /<w:b\/>/.test(title), '条目行加粗');
  assert(/<w:keepNext\/>/.test(pPr(title)) && /<w:spacing [^>]*w:before="140"/.test(pPr(title)), '占位符模板条目标题段前隔开');
  const bullet = bodyLines.find(p => pText(p).startsWith('学习成绩：'));
  assert(bullet && /<w:ind w:left="240" w:hanging="180"\/>/.test(bullet), '要点行悬挂缩进');
}

// ---- 复杂结构压力测试：中英文混排+照片+多字体多页（受支持） / 表格·双栏·多分节（明确拒绝） ----
{
  const stress = f05StressTemplates.find(t => t.id === 'f05-stress-mixed');
  const mixed = stress.bytes();
  // 照片部件随导出保留
  const out = fillNativeResume(mixed, sectionsFixture, identity);
  assert(unzipSync(out)['word/media/photo.png'], '导出应保留模板照片部件');
  const outXml = xml(out);
  assert(outXml.includes('<w:pict>') || outXml.includes('<v:imagedata'), '导出应保留照片占位');
  assert.deepEqual(headingLines(outXml), previewOrder, '混排模板导出顺序与预览一致');
  // 不同字号字体保留（模板含 36/24/21/20/19/18 等多档）
  for (const size of ['36', '24', '20', '18']) assert(outXml.includes('w:sz w:val="' + size + '"'), '模板字号 ' + size + ' 保留');

  for (const unsupported of f05StressTemplates.filter(t => !t.supported)) {
    assert.throws(() => outlineNativeWord(unsupported.bytes()), TemplateError,
      unsupported.id + ' 应在上传解析时明确拒绝');
    assert.throws(() => fillNativeResume(unsupported.bytes(), sectionsFixture, identity), TemplateError,
      unsupported.id + ' 应在导出时明确拒绝，禁止静默导出');
  }
}

// ---- 长/短经历与增删项目：不得删除内容或缩小字体压页 ----
{
  const bytes = byId('f05-tech').bytes();
  const short = fillNativeResume(bytes, [{ title: '教育背景', items: [{ id: 'edu-1', category: '教育与课程', title: 'xx大学', role: '', period: '2023.09-至今', bullets: ['学习成绩：GPA 3.8/4.0。'] }] }], identity);
  assert.equal(xml(short).match(/w:sz w:val="20"/g).length >= 1, true, '短经历保留模板字号');
  // 长经历：12 个项目条目 + 每项多条要点，全部保留且顺序不变
  const longSections = [
    { title: '项目经历', items: Array.from({ length: 6 }, (_, i) => ({
      id: 'p' + i, category: '项目经历', title: '虚构项目名称第' + (i + 1) + '号', role: '成员', period: '2026.0' + (i % 9 + 1) + '-至今',
      bullets: ['要点甲：完成第' + (i + 1) + '项数据核对。', '要点乙：输出过程记录并同步团队。', '要点丙：复核口径与来源。'] })) },
  ];
  const longOut = xml(fillNativeResume(bytes, longSections, identity));
  for (let i = 1; i <= 6; i++) {
    assert(longOut.includes('虚构项目名称第' + i + '号'), '长经历条目 ' + i + ' 不得丢失');
    assert(longOut.includes('要点丙：') && longOut.includes('复核口径与来源。'), '要点内容不得被删除');
  }
  const firstIdx = longOut.indexOf('虚构项目名称第1号');
  const lastIdx = longOut.indexOf('虚构项目名称第6号');
  assert(firstIdx > 0 && lastIdx > firstIdx, '经历顺序保持不变');
  const secondTitle = paragraphs(longOut).find(p => pText(p).startsWith('虚构项目名称第2号'));
  assert(secondTitle && /<w:b w:val="1"\/>/.test(secondTitle) && /<w:spacing [^>]*w:before="140"/.test(pPr(secondTitle)) && /<w:keepNext\/>/.test(pPr(secondTitle)), '同章节后续条目标题加粗并段前隔开');
  assert(!/<w:sz w:val="(?:[1-9]|1[0-5])"/.test(longOut), '不得通过缩小字体压缩页面');
  // 增删项目：移除中间一条后其余顺序稳定
  const reduced = JSON.parse(JSON.stringify(longSections));
  reduced[0].items.splice(2, 1);
  const reducedOut = xml(fillNativeResume(bytes, reduced, identity));
  assert(!reducedOut.includes('虚构项目名称第3号') && reducedOut.includes('虚构项目名称第4号'), '删除条目只影响该条目本身');
}

// ---- Worker 全流程：上传模板 → 直接导出 Word ----
{
  const values = new Map();
  const BUCKET = {
    async get(key) { const v = values.get(key); return v && { etag: v.etag, json: async () => JSON.parse(v.body) }; },
    async put(key, body) { const etag = String(values.size + 1); values.set(key, { etag, body: typeof body === 'string' ? body : body }); return { etag }; },
    async delete(key) { values.delete(key); },
    async list() { return { truncated: false, objects: [] }; },
  };
  const env = { BUCKET };
  const origin = 'https://layout.test.invalid';
  const send = (path, { method = 'GET', json, body } = {}) => {
    const headers = new Headers({ origin });
    headers.set('oai-authenticated-user-id', 'layout-owner');
    if (json) headers.set('content-type', 'application/json');
    return worker.fetch(new Request(origin + path, { method, headers, body: json ? JSON.stringify(json) : body }), env);
  };
  const uploaded = await send('/api/resume-builder/upload?name=f05-tech.docx', { method: 'POST', body: byId('f05-tech').bytes() });
  assert.equal(uploaded.status, 201);
  const { selected } = await uploaded.json();
  const exported = await send('/api/resume-builder/export', { method: 'POST', json: {
    template: selected, name: '演示用户', contact: 'sample@example.invalid', target: '测试岗位',
    directExport: true, items: sectionsFixture.flatMap(section => section.items),
  } });
  assert.equal(exported.status, 200, await exported.clone().text());
  const out = xml(new Uint8Array(await exported.arrayBuffer()));
  assert.deepEqual(headingLines(out), previewOrder, 'worker 导出顺序与预览一致');
  assert(out.includes('基于大语言模型的智能求职分析'), '长标题完整保留');
}

// ---- 模板 1b · 项目符号 run 单独加粗、正文常规：导出要点正文不得被染成粗体 ----
{
  const files = unzipSync(byId('f05-finance-research').bytes());
  let source = strFromU8(files['word/document.xml']);
  source = source.replace(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g, p => {
    const txt = [...p.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(m => m[1]).join('');
    if (!txt.startsWith('• ')) return p;
    const m = p.match(/<w:r>([\s\S]*?)<w:t([^>]*)>([\s\S]*?)<\/w:t><\/w:r>/);
    if (!m || !m[3].startsWith('• ')) return p;
    const boldRpr = m[1].replace('</w:rPr>', '<w:b/></w:rPr>');
    const bulletRun = '<w:r>' + boldRpr + '<w:t xml:space="preserve">• </w:t></w:r>';
    const bodyRun = '<w:r>' + m[1] + '<w:t' + m[2] + '>' + m[3].slice(2) + '</w:t></w:r>';
    return p.replace(m[0], bulletRun + bodyRun);
  });
  files['word/document.xml'] = strToU8(source);
  const crafted = zipSync(files, { level: 3 });
  const filled = xml(fillNativeResume(crafted, sectionsFixture, identity));
  const runsOf = p => [...p.matchAll(/<w:r>[\s\S]*?<\/w:r>/g)].map(match => match[0]);
  const runText = r => [...r.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)].map(match => match[1]).join('');
  const isBold = r => /<w:b\/>|<w:b w:val="1"\/>/.test(r);
  const keywordBullet = paragraphs(filled).find(p => pText(p).includes('工程实现'));
  assert(keywordBullet, '应生成带能力标签的要点');
  const kRuns = runsOf(keywordBullet).filter(r => runText(r).trim());
  assert(kRuns.length >= 2 && isBold(kRuns[0]), '能力标签前缀保持加粗');
  assert(kRuns.slice(1).every(r => !isBold(r)), '要点正文不得因模板首个 run 加粗而被染成粗体');
  const plainBullet = paragraphs(filled).find(p => pText(p).includes('完成虚构行业公司分析与报告输出'));
  assert(plainBullet, '应生成无标签要点');
  assert(runsOf(plainBullet).filter(r => runText(r).trim()).every(r => !isBold(r)), '无标签要点正文不得被染成粗体');
}

console.log('PASS F-05 Word 导出排版：三份行业模板全流程（标题识别/顺序/样式/项目符号/防重叠/空白页清理/结构化正文/加粗不串行）。');
