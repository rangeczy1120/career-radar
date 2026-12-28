// 生成简历「内容不被改写」回归：要点正文必须逐条照搬素材原句，禁止改写/合并/增删身份词。
// 运行前先 node build.mjs。只测纯函数，无网络与付费 AI。
import { isFaithfulToSource } from '../dist/server/resume-builder.mjs';

let failed = 0;
const check = (condition, label) => {
  if (condition) console.log('ok   ' + label);
  else { console.error('FAIL ' + label); failed++; }
};
const sources = [
  '独立创作 AI 驱动的恐怖解谜互动作品《聊斋夜话》,完成产品创意、核心玩法与页面交互设计',
  '作品获抖音 × 岭南学院 AI 实训营“最佳体验奖”',
  '熟练使用 Excel 做内容/用户数据分析；可独立完成功能策划与页面交互',
  '团队进店 UV 由 58 升至 527、加购由 12 升至 485、周度互动第 1，并输出复盘与后续行动方案',
];

check(isFaithfulToSource('独立创作 AI 驱动的恐怖解谜互动作品《聊斋夜话》,完成产品创意、核心玩法与页面交互设计', sources), '原句照搬：通过');
check(isFaithfulToSource('作品获抖音 × 岭南学院 AI 实训营“最佳体验奖”', sources), '原句照搬（带引号）：通过');
check(isFaithfulToSource('团队进店 UV 由 58 升至 527、加购由 12 升至 485、周度互动第 1，并输出复盘与后续行动方案。', sources), '仅补充句末句号：通过');
check(!isFaithfulToSource('独立创作 AI 驱动的恐怖解谜互动作品《聊斋夜话》，作品获抖音 × 岭南学院 AI 实训营“最佳体验奖”。', sources), '合并两条原句：拒绝');
check(!isFaithfulToSource('完成产品创意、核心玩法与页面交互设计，用 GPT 搭建 AI 创作流程。', sources), '改写原句措辞：拒绝');
check(!isFaithfulToSource('熟练使用 Excel 做内容/用户数据分析；可独立主导功能策划与页面交互', sources), '擅自升级身份（主导）：拒绝');
check(!isFaithfulToSource('负责团队进店 UV 由 58 升至 527、加购由 12 升至 485、周度互动第 1，并输出复盘与后续行动方案', sources), '给团队成果加“负责”：拒绝');
check(!isFaithfulToSource('熟练使用 Excel 做内容/用户数据分析；可独立完成功能策划、交互设计与原型制作', sources), '在原句后追加内容：拒绝');

if (failed) {
  console.error(`\n${failed} 项失败`);
  process.exit(1);
}
console.log('\n全部通过');
