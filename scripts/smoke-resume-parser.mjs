// 简历解析回归：用一份真实格式的脱敏简历（日期后带地点、学生会主席+新媒体部、
// 招聘启事附在文末、其他信息要点）验证识别完整性与覆盖率审计。
import { readFile } from 'node:fs/promises';
import { cleanPdfLine, parseResumeText } from '../src/resume/resume-pdf-sync.mjs';

const fixture = await readFile(new URL('./fixtures/resume-product-ops.txt', import.meta.url), 'utf8');
const snap = parseResumeText(fixture, { mergeWrapped: false });
let failed = 0;
const check = (condition, label) => {
  if (condition) console.log('ok   ' + label);
  else { console.error('FAIL ' + label); failed++; }
};

const byTitle = title => snap.projects.find(item => item.title === title);

check(snap.projects.length === 8, `识别 7 段经历（工行杯与商策已拆分）+ 个人形象（实际 ${snap.projects.length}）`);

const union = byTitle('示例学院学生会');
check(Boolean(union), '存在「示例大学学生会」（带日期后地点）');
check(union?.period === '2026.10 – 今', `日期识别为 2026.10 – 今（实际 ${union?.period}）`);
check(Array.isArray(union?.tags) && union.tags[0] === '主席', '角色行「主席」提升为标签，未占用事实');
check((union?.notes || '').split('\n').length === 4, `学生会主席保留 4 条要点（实际 ${(union?.notes || '').split('\n').length}）`);
check(!/^主席/m.test(union?.notes || ''), '要点中不再混入裸角色行');

const newMedia = byTitle('示例学院学生会 · 新媒体部');
check(Boolean(newMedia), '存在「示例学院学生会 · 新媒体部」');
check(newMedia?.tags?.[0] === '副部长' && newMedia?.period === '2025.9 – 2026.9', '新媒体部角色/日期正确');

const cup = byTitle('产品设计 · 工行杯');
const bizPlan = byTitle('国元证券·CFA深圳协会商业策划大赛');
check(Boolean(cup) && Boolean(bizPlan), '工行杯与商策大赛拆分为两个独立比赛经历');
check(!byTitle('产品设计 · 工行杯 / 国元证券·CFA深圳协会商业策划大赛'), '不再合并为单条「工行杯 / 商策」经历');
check(cup?.type === 'competition' && bizPlan?.type === 'competition', `两个比赛均归类为比赛经历（实际 ${cup?.type}/${bizPlan?.type}）`);
check((cup?.notes || '').includes('工银颐付') && !(cup?.notes || '').includes('ContractGuard'), '工行杯条目只包含工银颐付相关要点');
check((bizPlan?.notes || '').includes('ContractGuard') && !(bizPlan?.notes || '').includes('工银颐付'), '商策条目只包含 ContractGuard 相关要点');
check(!(cup?.notes || '').includes('主席') && !(bizPlan?.notes || '').includes('主席'), '两条比赛经历都不吞入学生会主席内容');
check(JSON.stringify(cup?.outcomes || []) === JSON.stringify(['团队获省级三等奖、全国优秀入围奖']), `工行杯成果自动提取（实际 ${JSON.stringify(cup?.outcomes)}）`);
check(JSON.stringify(bizPlan?.outcomes || []) === JSON.stringify(['团队获季军']), `商策成果自动提取含季军（实际 ${JSON.stringify(bizPlan?.outcomes)}）`);
const liao = byTitle('《聊斋夜话》· 示例平台 × 示例学院 AI 实训营作品');
check((liao?.outcomes || []).some(x => x.includes('最佳体验奖')), '聊斋夜话自动提取获奖成果');
const personaOutcome = (byTitle('个人形象')?.outcomes || []).some(x => x.startsWith('荣誉：'));
check(personaOutcome, '个人形象荣誉行自动提取为成果');

const suya = byTitle('示例实训营 · 示例品牌小红书投放');
check(suya?.period === '2026.10 – 2026.11', '苏雅实训营日期范围正确');

const persona = byTitle('个人形象');
check(Boolean(persona) && persona.type === 'other', '「其他信息」识别为「个人形象」（type=other）');
check((persona?.notes || '').split('\n').length === 5, `个人形象保留 5 条（荣誉/技能/语言/特质/兴趣），实际 ${(persona?.notes || '').split('\n').length}`);
check(/荣誉/.test(persona?.notes || '') && /技能/.test(persona?.notes || '') && /语言/.test(persona?.notes || '') && /特质/.test(persona?.notes || '') && /兴趣/.test(persona?.notes || ''), '个人形象包含荣誉/技能/语言/特质/兴趣');

const cov = snap.coverage;
check(Boolean(cov), '返回覆盖率审计 coverage');
check(cov.linesMapped + cov.ignoredLines + cov.unassignedLines === cov.linesTotal,
  `行数守恒 ${cov.linesMapped} + ${cov.ignoredLines} + ${cov.unassignedLines} = ${cov.linesTotal}`);
check(cov.ignoredSections.includes('招聘岗位信息') && cov.ignoredSections.includes('任职要求'), '招聘启事小节归入 ignored');
check(cov.unassignedLines === 0 && cov.unassigned.length === 0, `未归类行为 0（实际 ${cov.unassignedLines}）`);
check(cov.linesMapped === 56 && cov.ignoredLines === 16, `已归类 56 行 / 忽略 16 行（实际 ${cov.linesMapped}/${cov.ignoredLines}）`);

// —— 通用拆分/成果提取：换成完全不同的比赛名称也必须生效（非针对某一份简历硬编码）——
const other = parseResumeText([
  '李四', '教育背景', '2023.9 - 至今 示例大学 金融学', '比赛经历',
  '蓝桥杯 / 全国大学生数学建模竞赛 2025.4 - 2025.11', '算法与建模',
  '• 蓝桥杯 Python 组：设计动态规划算法并完成赛题复现，获省赛二等奖',
  '• 数学建模竞赛：负责需求拆解与论文撰写，团队获全国三等奖',
  '互联网+ 创新创业大赛 / 挑战杯 2025.3 - 2025.6', '项目负责人',
  '• 互联网+ 项目：搭建校园二手交易原型，获校赛金奖',
  '• 挑战杯作品：完成社会调研报告，获省级特等奖',
].join('\n'), { mergeWrapped: false });
const titles2 = other.projects.map(item => item.title);
check(titles2.includes('蓝桥杯') && titles2.includes('全国大学生数学建模竞赛'), `通用拆分：蓝桥杯 / 数学建模拆成两条（实际 ${JSON.stringify(titles2)}）`);
check(other.projects.find(p => p.title === '蓝桥杯')?.outcomes?.includes('获省赛二等奖'), '通用成果提取：蓝桥杯省赛二等奖');
check(other.projects.find(p => p.title === '全国大学生数学建模竞赛')?.outcomes?.includes('团队获全国三等奖'), '通用成果提取：数学建模全国三等奖');
check(titles2.includes('互联网+ 创新创业大赛') && titles2.includes('挑战杯'), '通用拆分：互联网+ / 挑战杯拆成两条');
check(other.projects.find(p => p.title === '互联网+ 创新创业大赛')?.outcomes?.includes('获校赛金奖'), '通用成果提取：互联网+ 校赛金奖');
check(other.projects.find(p => p.title === '挑战杯')?.outcomes?.includes('获省级特等奖'), '通用成果提取：挑战杯省级特等奖');
check(other.coverage.unassignedLines === 0, `通用简历未归类行为 0（实际 ${other.coverage.unassignedLines}）`);

// —— 内测反馈修复：实习/实践板块里的岗位标题（「建模」「杯」等词）不能误判成竞赛 ——
const internFix = parseResumeText([
  '王五', '教育背景', '2023.9 - 至今 示例大学 统计学', '实习经历',
  '某科技有限公司 · 数据建模实习生 2025.7 - 2025.9',
  '• 负责用户流失预警模型的特征工程与训练',
  '• 输出周度建模报告，支撑业务决策',
  '产品设计 · 工行杯 2025.9 - 2025.11',
  '• 负责页面与交互设计，团队获省级三等奖',
  '全国大学生数学建模竞赛 2025.4 - 2025.5',
  '• 负责论文撰写，团队获省二等奖',
  '建模助理 2025.3 - 2025.6',
  '• 协助搭建客户标签体系并维护评分卡',
].join('\n'), { mergeWrapped: false });
const internJob = internFix.projects.find(p => (p.title || '').includes('数据建模实习生'));
const internJob2 = internFix.projects.find(p => p.title === '建模助理');
const cupOnly = internFix.projects.find(p => p.title === '产品设计 · 工行杯');
const mathModel = internFix.projects.find(p => p.title === '全国大学生数学建模竞赛');
check(internJob?.type === 'internship', `「数据建模实习生」保持实习，不被「建模」误判成竞赛（实际 ${internJob?.type}）`);
check(internJob2?.type === 'internship', `「建模助理」保持实习（实际 ${internJob2?.type}）`);
check(cupOnly?.type === 'competition', `「产品设计 · 工行杯」（无「实习」类岗位词）仍识别为竞赛（实际 ${cupOnly?.type}）`);
check(mathModel?.type === 'competition', `「全国大学生数学建模竞赛」仍识别为竞赛（实际 ${mathModel?.type}）`);

// —— 内测反馈修复：PDF 标题里的竖线被抽成字母 I / l / 丨 时还原为 | ——
check(cleanPdfLine('产品设计 · 工行杯 I 商业策划大赛 2026.9') === '产品设计 · 工行杯 | 商业策划大赛 2026.9', `大写 I 竖线还原（实际 ${cleanPdfLine('产品设计 · 工行杯 I 商业策划大赛 2026.9')}）`);
check(cleanPdfLine('产品设计 · 工行杯 l 商业策划大赛') === '产品设计 · 工行杯 | 商业策划大赛', '小写 l 竖线还原');
check(cleanPdfLine('工行杯丨商业策划大赛') === '工行杯 | 商业策划大赛', '中文竖字「丨」还原');
check(cleanPdfLine('工行杯 I ICBC 金融科技创新大赛') === '工行杯 | ICBC 金融科技创新大赛', '中英混排标题竖线还原');
check(cleanPdfLine('Research I led: I built a model of data') === 'Research I led: I built a model of data', '英文句子里的代词 I 不受影响');
const pipeSnap = parseResumeText([
  '赵六', '教育背景', '2023.9 - 至今 示例大学 金融学', '比赛经历',
  '产品设计 · 工行杯 I 商业策划大赛 2026.9 - 2026.11',
  '• 商策作品：AI 合同风险管理 Agent，团队获季军',
  '• 工行杯作品：养老预收费存管平台，团队获省级三等奖',
].join('\n'), { mergeWrapped: false });
const pipeTitles = pipeSnap.projects.map(item => item.title);
check(pipeTitles.includes('产品设计 · 工行杯') && pipeTitles.includes('商业策划大赛'), `竖线被误抽成 I 的多比赛标题仍能拆分（实际 ${JSON.stringify(pipeTitles)}）`);

if (failed) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log('\n全部通过');
