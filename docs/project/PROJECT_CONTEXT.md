# MOOWORK 项目背景与当前状态

> 更新：2026-12-27　|　维护人：练睿洁（艺术设计负责人）　|　对应代码：`main` @ `cf37ea1`（PR #32 合并后）+ 本轮分支 `feat/moowork-ai-resume-ux-20261227`
>
> 本文是项目知识库入口。配套文档：[PRODUCT_VISION](../product/PRODUCT_VISION.md) · [PRODUCT_REQUIREMENTS](../product/PRODUCT_REQUIREMENTS.md) · [DESIGN_GUIDELINES](../product/DESIGN_GUIDELINES.md) · [ARCHITECTURE](../engineering/ARCHITECTURE.md) · [DEVELOPMENT_LOG](../history/DEVELOPMENT_LOG.md) · [DECISION_LOG](../history/DECISION_LOG.md) · [TODO](TODO.md)

## 1. 项目是什么

- 对外产品名：**MOOWORK（哞工）**。内部仓库名 `career-radar` 只用于 Git / 代码路径，对外文案不写 “Career Radar”。
- 定位：面向大学生与求职者的个人求职与职业发展平台——把真实经历整理成可核验的事实库，再生成贴合目标岗位的简历与版本，并跟踪投递。
- 品牌主张：**把真实经历，变成下一次机会** / “A LITTLE MOO. A BIG FUTURE. 小牛马，大未来。”
- 课程背景：中山大学岭南学院《经济金融 AI 智能体设计与开源》2026 秋 W11 小组作业（5 人组），需提交场景说明、中期进度、随堂汇报（12/29）、期末项目与个人 AI 交互日志。

## 2. 角色与协作

- 本人练睿洁（GitHub `yuedou455-afk`；Fork `github.com/yuedou455-afk/career-radar` 为 ADMIN）为**艺术设计负责人**：产品定位与信息架构、品牌与设计规范、首页与五个功能页视觉、视觉代码合并与回归、设计文档/Design Kit 交付；本轮起也直接在本地对接 AI 简历相关前后端修复。
- 权威仓库 `github.com/rangeczy1120/career-radar` 对本人账号是 READ 权限，贡献走 **Fork 分支 → Pull Request**（PR #5/#6/#7 均由本人 Fork 发起并已合并）。
- 其他成员负责正式业务底座（认证、事实库后端、搜岗任务、简历生成/版本/申请后端、Word 导出等），对应 PR #8–#32 已合入 `main`。

## 3. 当前代码与运行环境（2026-12-27 核实）

| 项 | 位置 / 说明 |
|---|---|
| 权威仓库主分支 | `origin/main` @ `cf37ea1`（Merge PR #32，2026-12-26 UTC） |
| 长期工作副本（本轮起） | `~/Desktop/career-radar-moowork`，分支 `feat/moowork-ai-resume-ux-20261227`，由 `origin/main` 新建 Git worktree |
| 旧临时副本 | `/tmp/career-radar-pr32`（`cf37ea1` 快照 + 12-27 本地修改，**无 .git，重启会丢失**）；内容已转运到上述 worktree 并移除了未经验证的猜测改动 |
| 其他旧工作树 | `~/Desktop/career-radar`（首页视觉分支，已合并）、`career-radar-workspace`（功能页视觉分支，已合并）、`career-radar-integration`（交付分支，已合并）、`career-radar-main`（旧的 ZIP 副本，仅供对照）、`career-radar-original`（`36dc6db` 原始版本，仅供汇报对比） |
| 本地预览 | `node scripts/preview-career-profile.mjs 18777 .preview-data`（在 worktree 根目录运行），打开 `http://127.0.0.1:18777/app/`；预览账号 `moowork / 123456`；`.env` 与 `.preview-data/` 已在 `.gitignore` 中，**不要提交** |
| 真实 AI | `.env` 内 `DEEPSEEK_API_KEY`（不入库）；预览服务检测到 Key 即走真实 DeepSeek，无 Key 时回落本地规则引擎 `scripts/mock-resume-chat.mjs` |
| 构建 | `node build.mjs dist/offline.html`（生成 `dist/offline.html` 与 `dist/server/*`，`dist/` 被 gitignore） |
| 线上体验 | https://moowork-career-radar-workbench.netlify.app/app/ |
| 回归测试 | `scripts/smoke-*.mjs`，2026-12-27 在 worktree 全部通过（详见 [DEVELOPMENT_LOG](../history/DEVELOPMENT_LOG.md)） |

## 4. 当前产品阶段（一句话）

**视觉与五大工作台业务闭环已实现并合并到 `main`；当前处于“AI 简历交互打磨 + 体验修复”阶段**：Word 实景预览、直接编辑、AI 对话改简历（补丁卡/逐条勾选/一键全部应用/撤销/完成结果卡）、岗位建议（差距分析 + 修改建议 + 理由 + 逐项采纳）、一键重置、经历库导入审计与一键确认等均已落地（2026-12-27 用户提出的四项需求已全部实现，见 [DEVELOPMENT_LOG](../history/DEVELOPMENT_LOG.md)）；下一阶段待办见 [TODO](TODO.md)（线上部署、解析 AI 兜底、E2E 回归等）。

## 5. 历史资料与恢复范围

本轮恢复已检索：

- Claude Code 本地会话 `~/.claude/projects/`（`-Users-sansy`、`-Users-sansy-Desktop-career-radar*`）：9 个 MOOWORK 主会话 + 2 个 Explore 子代理 + 本轮及上一轮会话（12-10 至 12-27）；`~/.claude/history.jsonl` 交叉核对。
- 本仓库全部 Markdown 文档（`README.md`、`docs/engineering/ARCHITECTURE.md`、`docs/**`、`moowork-kit/**`、`design-lab/site-mvp/*.md`、`BUSINESS_*` 等）。
- 桌面交接与审计材料：`~/Desktop/MOOWORK_开发交接/`（`HANDOFF_HOME.md`、`HANDOFF_WORKSPACE.md`、`SHARED_BASELINE.md`、审计报告）、`~/Desktop/MOOWORK_中期个人贡献/`、`~/Desktop/MOOWORK_期末个人交互日志_提交版/`、路演展示 v2.3 及说明。
- GitHub：全部 PR #1–#32（`gh pr list`），含各分支合并状态与标题；`origin/main` 与 Fork refs。

**无法访问 / 未纳入**：微信群与 ChatGPT 中的需求讨论；录屏 `.mov` 内容只以会话内的文字描述为准；`~/.codex` 未发现 MOOWORK 记录；用户本机真实简历原件不含在仓库；线上 Netlify 部署日志。凡无法核实的均在各文档标注“待核实/待补充”，不推测补写。

## 6. 文档地图

| 文档 | 内容 |
|---|---|
| [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) | 本文：项目是什么、当前位置、环境、恢复范围 |
| [PRODUCT_VISION.md](../product/PRODUCT_VISION.md) | 产品理念、目标用户、核心价值、长期规划 |
| [PRODUCT_REQUIREMENTS.md](../product/PRODUCT_REQUIREMENTS.md) | 分模块功能需求、实现状态与验收 |
| [DESIGN_GUIDELINES.md](../product/DESIGN_GUIDELINES.md) | 视觉与交互规范索引、已确认/已否决设计决定 |
| [ARCHITECTURE.md](../engineering/ARCHITECTURE.md) | 技术架构、模块、API、数据流（已按当前代码重写） |
| [DEVELOPMENT_LOG.md](../history/DEVELOPMENT_LOG.md) | 2026-12-06 至 12-27 的开发过程、提交与验证 |
| [DECISION_LOG.md](../history/DECISION_LOG.md) | 决策记录：原始问题、候选方案、否决项、最终结论 |
| [TODO.md](TODO.md) | 当前待办、Bug、优先级与验收条件 |
| [moowork-kit/DESIGN_BASELINE.md](../../moowork-kit/DESIGN_BASELINE.md) | 2026-12-08 设计的原始唯一基线（历史） |
| [design-lab/site-mvp/DESIGN_SPEC_20261210.md](../../design-lab/site-mvp/DESIGN_SPEC_20261210.md) | 2026-12-10 视觉冻结版规范 |
| [README.md](../../README.md) | 产品介绍、功能亮点、本地启动与构建 |
| `docs/product/ROADMAP.md` / `docs/history/CHANGELOG.md` | 业务侧 V2/V3 路线图与阶段变更（早期） |
