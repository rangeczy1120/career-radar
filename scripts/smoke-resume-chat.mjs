// 「对话改简历」意图理解回归：覆盖换章节、改字段、要点增删改、精简、突出关键词、
// 诊断，以及超出能力或要求编造数据时必须如实拒绝（返回空补丁、不编造）。
import { mockResumeChat, mockResumeGaps } from './mock-resume-chat.mjs';

const items = [
  { itemIndex: 0, id: 'edu', category: '教育与课程', title: '中山大学岭南学院', role: '', period: '', bullets: ['中国广州 · 全日制经济学学士在读，金融学专业，辅修历史学 预计 2029 年 6 月毕业 · GPA 3.8548/4.0'] },
  { itemIndex: 1, id: 'bxd', category: '项目经历', title: '“百校造百岛”中大站 · 抖音 AI 创变者计划', role: '活动策划与运营 · 联系组', period: '', bullets: ['项目交付：参与抖音 AI 创变者计划「百校造百岛」中大站活动策划与运营，贯通报名招募、11.14 线下开营、11.15–20 线上创作跟进与作品归档全流程，推动活动按期落地', '项目交付：负责 70+ 名学员的报名信息与名单管理'] },
  { itemIndex: 2, id: 'lz', category: '项目经历', title: '《聊斋夜话》· 抖音 × 岭南学院 AI 实训营作品', role: '独立创作者 · 游戏作品与功能交互设计', period: '', bullets: ['项目交付：创作 AI 驱动的恐怖解谜互动作品《聊斋夜话》，完成产品创意、核心玩法与页面交互设计'] },
  { itemIndex: 3, id: 'sy', category: '项目经历', title: '苏雅实训营 · TOPICREM 特碧润小红书投放', role: '岭女一团队 创作者筛选与合作', period: '', bullets: ['项目交付：借助 AI 检索同类爆款笔记，归纳封面、标题与内容规律，为选题与内容优化提供市场依据，并输出完整的复盘与后续行动方案与排期建议', '项目交付：搭建达人评分模型，从 40 位候选池按流量、转化、效率、稳定性筛选，输出 6 人合作组合'] },
  { itemIndex: 4, id: 'gh', category: '校园与志愿', title: '产品设计 · 工行杯 / 国元证券·CFA深圳协会商业策划大赛', role: '创意与功能策划 · 页面交互', period: '', bullets: ['项目交付：商策作品 ContractGuard：AI 金融合同全生命周期风险管理 Agent，规划成本测算、情景对比、契约监测、版本差异四大模块', '项目交付：以「LLM 理解＋确定性工具算数」降低幻觉、保留原文依据；完成功能策划、交互与原型，团队获季军'] },
  { itemIndex: 5, id: 'xmt', category: '校园与志愿', title: '岭南学院学生会 · 新媒体部', role: '副部长', period: '', bullets: ['经历证据：连续两年参与校级寒招，制作宣讲 PPT 并主讲答疑，面向高中生完成招生内容触达'] },
  { itemIndex: 6, id: 'xsh', category: '校园与志愿', title: '岭南学院学生会', role: '主席', period: '', bullets: ['经历证据：统筹学生会全年活动排期与跨部门协作，主导招新全流程宣传、报名、面试与录用，策划并执行', '经历证据：牵头院运会等项目，在第一次代表大会中协调推进与主持，统筹流程与现场执行'] },
  { itemIndex: 7, id: 'rx', category: '其他', title: '个人形象', role: '', period: '', bullets: ['经历证据：荣誉：广东省数学竞赛一等奖；工行杯省级三等奖', '经历证据：语言：英语 CET-6 537 / CET-4 556；普通话二级甲等'] },
];
const base = { currentResume: { items, overflow: false, pageCount: 1 }, targetJob: { role: '产品运营实习生' }, layoutStatus: { overflow: false, pageCount: 1 } };
const chat = (message, extra = {}) => mockResumeChat({ ...base, userMessage: message, ...extra });

let failed = 0;
const check = (condition, label) => {
  if (condition) console.log('ok   ' + label);
  else { console.error('FAIL ' + label); failed++; }
};
const noFabricatedNumbers = (reply, original, userMessage = '') => {
  const numbers = value => new Set((String(value || '').match(/\d+(?:\.\d+)?%?/g) || []));
  const allowed = numbers(original.map(it => [it.title, it.role, (it.bullets || []).join(' ')].join(' ')).join(' ') + ' ' + userMessage);
  for (const patch of reply.patches || []) {
    for (const line of [patch.title, patch.role, patch.period, ...(patch.bullets || [])]) {
      for (const num of numbers(line)) if (!allowed.has(num)) return false;
    }
  }
  return true;
};

// —— 换章节 ——
let r = chat('商策和工行杯不要放在校园');
check(r.patches.length === 1 && r.patches[0].itemIndex === 4 && r.patches[0].category === '比赛经历', '「商策和工行杯不要放在校园」→ 把工行杯移到比赛经历');
check(/比赛经历/.test(r.reply), '回复明确说明移到比赛经历');
r = chat('把新媒体部移到项目经历');
check(r.patches.length === 1 && r.patches[0].itemIndex === 5 && r.patches[0].category === '项目经历', '「把新媒体部移到项目经历」→ 目标条目与分类正确');
r = chat('把工行杯移动到比赛经历');
check(r.patches[0]?.itemIndex === 4 && r.patches[0]?.category === '比赛经历', '「把工行杯移动到比赛经历」→ 正确');
const already = { ...base, currentResume: { ...base.currentResume, items: items.map(it => it.id === 'gh' ? { ...it, category: '比赛经历' } : it) } };
r = mockResumeChat({ ...already, userMessage: '商策和工行杯不要放在校园' });
check(r.patches.length === 0 && /已经/.test(r.reply), '条目已在正确章节时如实说明无需调整，不硬改');

// —— 改字段 ——
r = chat('把岭南学院学生会的角色改成学生会主席');
check(r.patches[0]?.itemIndex === 6 && r.patches[0]?.role === '学生会主席', '修改角色：命中「岭南学院学生会」而非新媒体部');
r = chat('把《聊斋夜话》的标题改成 AI 恐怖解谜互动作品');
check(r.patches[0]?.itemIndex === 2 && r.patches[0]?.title === 'AI 恐怖解谜互动作品', '修改标题：命中聊斋夜话');
r = chat('把苏雅实训营的时间改成 2026.10 – 2026.11');
check(r.patches[0]?.itemIndex === 3 && r.patches[0]?.period === '2026.10 – 2026.11', '修改时间：命中苏雅实训营');
r = chat('把角色改成产品经理');
check(r.patches.length === 0 && /哪段经历/.test(r.reply), '未指明条目时反问，不乱改其他条目');

// —— 要点增删改 ——
r = chat('给苏雅实训营加一条要点：团队与 6 位博主达成合作');
check(r.patches[0]?.itemIndex === 3 && r.patches[0]?.bullets.at(-1) === '团队与 6 位博主达成合作', '添加要点：原样采用用户提供的文字');
r = chat('删掉岭南学院学生会的第1条要点');
check(r.patches[0]?.itemIndex === 6 && r.patches[0]?.bullets.length === 1, '删除指定要点后保留其余要点');
r = chat('把苏雅实训营的第2条要点改成：搭建达人评分模型，输出 6 人合作组合');
check(r.patches[0]?.itemIndex === 3 && r.patches[0]?.bullets[1] === '搭建达人评分模型，输出 6 人合作组合', '替换指定要点为用户提供的内容');
r = chat('在工行杯里突出页面交互');
check(r.patches[0]?.itemIndex === 4 && r.patches[0].bullets.every(line => line.includes('页面交互')), '突出关键词：为工行杯要点加能力标签');

// —— 精简 ——
r = chat('压缩到一页');
check(r.patches.length > 0 && r.patches.every(p => (p.bullets || []).length <= 3 && p.bullets.every(line => line.length <= 62)), '精简：每个条目最多 3 条要点且每条 ≤60 字左右');
const overflowBase = { ...base, currentResume: { ...base.currentResume, overflow: true, pageCount: 2 }, layoutStatus: { overflow: true, pageCount: 2 } };
r = mockResumeChat({ ...overflowBase, userMessage: '帮我精简一下简历' });
check(/超出|2 页/.test(r.reply), '超页时精简回复指出当前页数');
r = chat('精简一下苏雅实训营');
check(r.patches.length === 1 && r.patches[0].itemIndex === 3, '指定条目精简只改该条目');

// —— 移除条目 / 去掉条目标题 ——
r = chat('删掉百校造百岛这段经历');
check(r.patches.length === 1 && r.patches[0].itemIndex === 1 && r.patches[0].remove === true, '「删掉百校造百岛这段经历」→ 从当前简历移除该条目（remove 补丁）');
check(/经历库/.test(r.reply), '移除条目回复说明经历库仍保留');
r = chat('个人形象那个取消');
check(r.patches.length === 1 && r.patches[0].itemIndex === 7 && r.patches[0].remove === true, '「个人形象那个取消」→ 识别为移除个人形象条目');
r = chat('我说的是不要个人形象那个标题');
check(r.patches.length === 1 && r.patches[0].itemIndex === 7 && r.patches[0].title === '', '「我说的是不要个人形象那个标题」→ 把 personal 标题置空');
check(/其他信息|标题/.test(r.reply), '去掉标题的回复点明要点直接列在章节下');

// —— 标题已去掉的「其他」条目仍可用「个人形象」指代 ——
const untitled = { ...base, currentResume: { ...base.currentResume, items: items.map(it => it.id === 'rx' ? { ...it, title: '' } : it) } };
r = mockResumeChat({ ...untitled, userMessage: '个人形象那个取消' });
check(r.patches.length === 1 && r.patches[0].itemIndex === 7 && r.patches[0].remove === true, '无标题的个人形象仍可被「个人形象那个取消」识别并移除');
r = mockResumeChat({ ...untitled, userMessage: '不要个人形象那个标题' });
check(r.patches.length === 0 && /已经没有标题/.test(r.reply), '标题已去掉时如实说明已无标题');

// —— 去掉某章节「那一栏」的标题：只藏标题不删内容；明确要删内容才移除 ——
r = chat('去掉其他信息那一栏');
check(r.patches.length === 1 && r.patches[0].hideSectionHeading === true && r.patches[0].category === '其他' && r.patches[0].itemIndex === 7 && !r.patches[0].remove, '「去掉其他信息那一栏」→ 只隐藏章节标题、保留内容');
check(/隐藏/.test(r.reply) && /保留/.test(r.reply), '隐藏章节标题的回复说明内容保留');
r = chat('不要其他信息这一栏的内容');
check(r.patches.length === 1 && r.patches[0].itemIndex === 7 && r.patches[0].remove === true, '明确说「不要…这一栏的内容」时才移除该章节条目');

// —— 条目排序（调整顺序）——
r = chat('主席挪到新媒体部上面');
check(r.patches.length === 1 && r.patches[0].itemIndex === 6 && r.patches[0].moveBefore === 5 && r.patches[0].relativeItemId === 'xmt', '「主席挪到新媒体部上面」→ 主席(6) 移到 新媒体部(5) 之前');
check(/移到|之前/.test(r.reply) && /应用到简历|点击/.test(r.reply), '排序回复说明移到位置并提示点击应用');
r = chat('把新媒体部移到学生会后面');
check(r.patches.length === 1 && r.patches[0].itemIndex === 5 && r.patches[0].moveAfter === 6 && r.patches[0].relativeItemId === 'xsh', '「把新媒体部移到学生会后面」→ 新媒体部(5) 移到 学生会(6) 之后');
r = chat('把聊斋放到最前面');
check(r.patches.length === 1 && r.patches[0].itemIndex === 2 && r.patches[0].moveBefore === 1 && r.patches[0].relativeItemId === 'bxd', '「把聊斋放到最前面」→ 聊斋(2) 移到同章节第一条(1) 之前');
r = chat('把新媒体部放最后');
check(r.patches.length === 1 && r.patches[0].itemIndex === 5 && r.patches[0].moveAfter === 6, '「把新媒体部放最后」→ 移到同章节最后一条之后');

// —— 诊断 / 问候 ——
r = chat('诊断一下我的简历');
check(r.patches.length === 0 && /共 8 个条目/.test(r.reply) && /一页 A4/.test(r.reply), '诊断：基于当前内容客观统计，不生成空补丁');
r = chat('你好');
check(r.patches.length === 0 && /哞工/.test(r.reply), '问候：友好回应并列能力');

// —— 超出能力 / 防编造：必须如实拒绝且不返回补丁 ——
const refusals = [
  ['帮我编一个字节跳动实习经历', /编造|不能做/],
  ['把这些数字改大一点，让数据好看些', /编造|不能做/],
  ['加一些数字让成果更突出', /编造|不能做/],
  ['我没做过校园大使，帮我加一段没做过的校园大使经历', /编造|不能做/],
  ['帮我换个字体', /模板|字体/],
  ['把模板换成蓝色', /模板|字体/],
  ['把简历改成两页', /能力范围|模板/],
  ['帮我调整一下页边距和页眉', /模板|字体|能力范围/],
  ['把经历顺序调整一下', /能力范围|顺序/],
  ['帮我投递给字节跳动', /能力范围|导出/],
];
for (const [message, pattern] of refusals) {
  r = chat(message);
  check(r.patches.length === 0 && pattern.test(r.reply), `拒绝并说明原因：「${message}」`);
}

// —— 兜底 ——
r = chat('随便说点什么 abcxyz 12345');
check(r.patches.length === 0 && /没完全理解/.test(r.reply), '未识别需求时请用户澄清，不硬凑补丁');
check(!/编造|超出了这些范围|开发者/.test(r.reply), '兜底回复不包含开发者视角/元话术');

// —— 全局：任何可执行补丁都不得引入素材之外的新数字（用户显式提供的文字场景除外）——
for (const message of ['商策和工行杯不要放在校园', '把新媒体部移到项目经历', '把岭院学生会角色改成学生会主席', '在工行杯里突出页面交互', '压缩到一页', '诊断一下我的简历', '把苏雅实训营的时间改成 2026.10 – 2026.11']) {
  r = chat(message);
  check(noFabricatedNumbers(r, items, message), `不引入素材外新数字：「${message}」`);
}

// —— 回复措辞：待应用补丁不能说「已修改」，且提醒点击应用 ——
{
  for (const message of ['把新媒体部移到项目经历', '在工行杯里突出页面交互', '压缩到一页', '把《聊斋夜话》的标题改成 AI 恐怖解谜互动作品']) {
    r = chat(message);
    check(!/(已修改|已调整|已重排|已修正|已完成|已把)/.test(r.reply) && /应用到简历|点击/.test(r.reply), `待应用修改的回复不声称已生效并提示点击应用：「${message}」`);
  }
}

// —— 岗位差距分析（岗位建议）：差距 + 改哪段 + 建议 + 理由 + 可逐项采纳补丁 ——
{
  const gapInput = {
    currentResume: { target: '产品运营实习生', items, overflow: false, pageCount: 1 },
    targetJob: {
      role: '产品运营实习生',
      jd: [
        { id: 'J1', kind: 'responsibility', text: '负责用户数据分析与内容运营，拆解转化漏斗并输出复盘。' },
        { id: 'J2', kind: 'requirement', text: '熟悉 SQL 查询与数据看板搭建。' },
      ],
      suggestions: ['突出数据分析与内容运营成果'],
    },
  };
  const g = mockResumeGaps(gapInput);
  check(Array.isArray(g.gaps) && g.gaps.length >= 2 && g.gaps.length <= 5, '差距分析返回 1–5 条 gaps');
  check(typeof g.summary === 'string' && g.summary.length > 0, '差距分析返回总结');
  check(g.gaps.every(x => x.requirement && x.resumeStatus && x.suggestion && x.reason && x.id), '每条差距包含岗位要求/简历现状/建议/理由');
  const withPatch = g.gaps.filter(x => x.patch);
  check(withPatch.length >= 1, '至少一条差距给出可直接应用的修改补丁');
  check(withPatch.every(x => Number.isInteger(x.patch.itemIndex) && x.patch.itemIndex >= 0 && x.patch.itemIndex < items.length && Array.isArray(x.patch.bullets) && x.patch.bullets.length), '补丁指向有效条目且包含改写后要点');
  check(withPatch.every(x => !('remove' in x.patch) && !('hideSectionHeading' in x.patch)), '差距补丁不包含移除/隐藏章节');
  check(withPatch.every(x => {
    const orig = items[x.patch.itemIndex];
    const haystack = [orig.title, orig.role, ...(orig.bullets || [])].join(' ');
    return x.patch.bullets.every(b => {
      const body = b.replace(/^[^：:]{2,10}[：:]/, '');
      return haystack.includes(body.slice(0, Math.min(12, body.length))) || orig.bullets.some(ob => body.includes(ob.slice(0, 12)) || ob.includes(body.slice(0, 12)));
    });
  }), '差距补丁只重排/加标签，不改写或编造现有事实内容');
  const noEvidence = g.gaps.find(x => x.requirement.includes('SQL'));
  check(noEvidence && noEvidence.patch === null && /未体现/.test(noEvidence.resumeStatus), '简历未体现的要求（SQL）不给补丁并如实说明需要补充真实素材');
  check(noFabricatedNumbers({ patches: withPatch.map(x => x.patch) }, items), '差距补丁不引入素材外的新数字');

  // 成就/结果型要点优先排第一条（项目名称与身份保留不动）
  const achItems = [
    { itemIndex: 0, id: 'ach', category: '项目经历', title: '校园活动项目', role: '活动策划', period: '', bullets: [
      '活动执行：参与活动策划与运营，推动活动按期落地。',
      '名单管理：负责 70+ 名学员报名信息与名单管理，输出签到表与复盘。',
    ] },
  ];
  const g2 = mockResumeGaps({
    currentResume: { target: '运营实习生', items: achItems, overflow: false, pageCount: 1 },
    targetJob: { role: '运营实习生', jd: [{ id: 'J1', kind: 'responsibility', text: '负责活动运营与数据复盘。' }], suggestions: [] },
  });
  const achPatch = g2.gaps.find(x => x.patch)?.patch;
  check(achPatch && /70\+/.test(achPatch.bullets[0]), '差距补丁把成就/结果型要点放到第一条');
  check(achPatch && achPatch.itemIndex === 0 && achPatch.bullets.every(b => !/^项目交付：|^经历证据：/.test(b)), '差距补丁不使用泛化前缀');

  // 「突出关键词」同样把成就型要点提到第一条（仍保留全部要点）
  const em = mockResumeChat({ ...base, currentResume: { items: achItems, overflow: false, pageCount: 1 }, userMessage: '在校园活动项目里突出活动运营' });
  check(em.patches[0]?.bullets?.[0] && /70\+/.test(em.patches[0].bullets[0]), '突出关键词时成就型要点优先排第一条');
}

if (failed) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log('\n全部通过');
