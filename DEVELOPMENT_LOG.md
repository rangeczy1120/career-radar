# MOOWORK 开发日志与验证记录

> 更新：2026-12-27　|　时间均为北京时间（UTC+8）。证据来源：Claude Code 本地会话记录、Git 提交、GitHub PR 状态、项目文档与本地实机验证。相关：[PROJECT_CONTEXT](PROJECT_CONTEXT.md) · [DECISION_LOG](DECISION_LOG.md) · [TODO](TODO.md)

## 2026-12-06 — 启动与需求核对

- 读取 `career-radar-main`（原始 Career Radar 业务底座，`36dc6db`，12-02），确认可本地运行、符合课程 W11 作业方向；核对功能正常性（下载简历问题排查）。
- 产品构想：参考 landing.love / Léo Parpeix，从“蜜蜂 3D 花园”转成“打工人牛马找 Offer 果实”，把功能按钮做成可互动图形。

## 2026-12-08 — 设计与协作包（PR #5）

- 角色：艺术设计负责人；读取 `moowork-kit/` 共享规范，建立模块化 Design Lab 预览。
- 明确品牌：MOOWORK / 哞工；世界观（种子/根系/花朵/果实映射）；**角色从“原创牛马 IP”改为普通小牛**；尝试陶瓷摆件风格角色美术（后于 12-09 归档）。
- 产出 `moowork-kit/` V2.0（62 文件，PR #5 合并 12-08 20:25）。

## 2026-12-09 — 方向调整（PR #6）与首页/功能页视觉迭代

- **方向调整**：停止 3D 建模/三视图/材质调参/复杂动作/实时三维世界/大型 Design Lab，改为**轻量二维艺术 + 专业功能体验 + 核心 AI 能力优先**（资源建议 15/25/60）。PR #6 合并（12-10 17:14）。
- 首页多轮精修：全站设计审计；滚动动画重构；流体光标范围缩小/更隐蔽；连续滚动 + 实体摄影转盘；原型 A（推页）与原型 B（拖拽画廊）独立验证；用户逐条反馈（阻力感、不要手动拖拽、拖拽提示跟随鼠标、3 页而非 4 页等）；保存点与恢复 Tag 全程保留。
- 并行工作树：首页 `feat/moowork-visual-mvp`（4173）、功能页 `feat/moowork-workspace-ui`（4174）；共享基线/交接文档。
- 功能页独立设计：五页内容优先 V2 重构（经历库/岗位探索/AI 简历/简历管理/申请记录），窗口适配修复（`layout-guard.css`），业务绑定审计。

## 2026-12-10 — 视觉冻结、合并与交付（PR #7）

- 首页最终：恢复原型 B 拖拽画廊并扩展为五项功能；**石墨黑 + 拉丝金属行业转盘 + 行业环境色 + 摄影底图**；修复首屏 K 字裁切；图书馆/结尾动画可重复播放；修复 Chrome 预览、行业摄影底图与结尾动画（提交 `4d4db62`，后接 `2d2fa1b`、`40fec71`，tag `home-final-visual-20261210`）。**该任务已于当日完成并合并，不是 12-27 的遗留项。**
- 功能页冻结：`ed8ae53`（tag `workspace-final-visual-20261210`）。
- 集成：以 `40fec71` 为基线合并 `ed8ae53` → `f246239` → `92212be`（刷新首页画廊截图）→ `f96f508`（tag `integrated-visual-20261210`）；正式业务文件与基线逐字节一致。
- 交付：`deliver/moowork-visual-delivery-20261210` @ `3497dcb`（tag `visual-delivery-20261210-final`），PR #7 合并；Design Kit 重新打包并记录 SHA-256；旧探索档案清理（保留 Git 历史）。
- 恢复原始版本用于课程对比：`~/Desktop/career-radar-original` @ `36dc6db`（detached HEAD）。
- 业务审计文档：`BUSINESS_FUNCTION_INVENTORY.md`、`BUSINESS_REGRESSION_REPORT.md`、`UI_BUSINESS_MAP.md`、`INTEGRATION_HANDOFF.md` 等。

## 2026-12-11 – 2026-12-16 — 团队业务接入与课程材料

- 队友合并 PR #8–#16：MOOWORK UI 接入真实 API、认证/账号、事实库增强、简历版本、申请记录、功能页业务接入与三套内置模板。
- 12-14：跨会话检索与中期个人贡献审计（`~/Desktop/MOOWORK_中期个人贡献/`）。
- 12-16：导出个人 AI 交互日志归档（9 主会话 + 2 子代理，未修改原始 JSONL；`~/Desktop/MOOWORK_期末个人交互日志_提交版/`）。

## 2026-12-17 – 2026-12-26 — 团队持续修复（PR #17–#32）

- PR #17 排版修复（P-01～P-14）；#18 项目原件上传；#19/#20/#21 搜岗超时、数量/准确性与渠道；#22 引用去重；#23 Word 导出排版；#24/#25 简历编辑体验与草稿身份；#26 P0 静默失败治理；#27 搜岗进度条；#28 项目 ZIP 500 MiB 与 AI 整理；#29 可投递性核验；#30 在线体验链接；#31 搜岗相关性分层、改写建议、解析分类与漏项等。
- **PR #32 合并进 `main`（12-27 05:34 本地时间；GitHub 2026-12-26T21:34Z）**：Word 实景预览（`preview-docx` + `docx-viewer.js`）、预览/编辑切换、AI 对话改简历（对比卡/应用/撤销/防编造数字）、哞工萌宠向导、全站 UI 升级。合并提交 `cf37ea1`。
- 12-21–23 路演展示 v2.3 优化（首页真实截图、过渡场景、产品演示等，桌面文件）。

## 2026-12-27 — 本轮：实机验证 + 体验修复 + AI 简历交互

### 上午（04:43–06:40 UTC / 本地 12:43–14:40）
- 打开实机核对 PR #32：**发现线上 Netlify 仍是 12-24 旧构建**（无 `docx-viewer.js`/`page-guide.js`/mascot）；改用合并后 `main` 的本地预览（18777）验证通过。
- 品牌字体粗细（用户喜欢粗版）：根因是新版 `@import` Manrope 只到 700/800，而旧版回落到 SF Pro Black。修复：`site.css` 展示字体栈将 `system-ui` 提到 `Manrope` 前；`site.css?v=20261227e`。
- 首屏 `O` 底部被切平：`.hero-wordmark span` `clip-path` 底部裁切为 0 + `line-height:.76`；改为 `inset(-.12em -20vw -.12em 0)`；`home.css?v=20261227c`。
- “无法上传简历”：定位为 Playwright 自动化窗口拦截系统文件选择框，功能本身正常；建议用正常 Chrome 窗口。
- 简历识别漏「学生会主席」：根因日期行尾部带地点（`2026.10 – 今 · 中国广州`）导致段落切分失败并并入上一条；修复正则；新增覆盖率审计（逐行归属）、未归类兜底 `/resolve-resume-unassigned`、角色行提升、招聘启事忽略、放宽截断上限；新增夹具 `scripts/fixtures/resume-product-ops.txt` 与 `scripts/smoke-resume-parser.mjs`（18→19 项断言）。
- 经历库：新增「一键确认全部（N 条待确认）」（`/api/career-profile/review-all`）与「事实有误」行内编辑（保存重置为待确认）。
- 「其他信息/个人形象」识别为经历素材并进入「其他信息」小节；生成提示词改为尽量填满一页（1200–1600 字）；默认素材全选（最多 8 条含个人形象）。
- 从旧简历导入 DOCX 自动登记「简历原版 · 文件名」原生 Word 模板并默认选中；剔除模板分页符；增加「实践」章节别名。

### 下午（本地 20:47–22:23 / UTC 12:47–14:23）
- 「学工／校园活动」→「**校园经历**」（前后端、预览、导出、原生模板别名统一）；解析分类「比赛/竞赛/杯/大赛」优先于校园关键词（工行杯不再归校园）。
- AI 助手升级：`/chat` 支持 `category` 章节调整（别名映射，可只改分类）、`remove` 移除整条（不改经历库）、`hideSectionHeading` 隐藏章节标题保留内容、`title:""` 去掉条目标题（「其他」类条目允许空标题）；提示词加入先理解意图、能力边界、信息不足先澄清、现状一致如实说明、去开发者话术。
- 本地规则引擎 `scripts/mock-resume-chat.mjs`：意图覆盖换章节/改字段/增删改要点/精简/突出关键词/诊断/问候，11 类拒绝场景，不引入素材外数字；`scripts/smoke-resume-chat.mjs` 扩到 47 项。
- 接入真实 DeepSeek：`.env` 写入 Key（600 权限、gitignore），重启预览后 `/api/resume-builder` 返回 `deepseek {source:site}, deepseekReady:true`；真实 API 实测「工行杯改写」「取消个人形象」「不要标题」「编造实习」「去掉其他信息那一栏」等。
- AI 助手面板可拖拽缩放（初始 332px，260–760px 自适应，本机记忆，双击恢复）；后续修复拖拽手柄未覆盖面板边框问题（热区 24px + 常显拖拽条 ⇔ + 窗口级指针跟踪）。
- 岗位建议：徽标只统计改写建议（修复 1→5 跳动），面板区分「改写建议」与「岗位重点归纳 · AI 参考」。
- 逐条采纳：要点改写补丁每条前加复选框，可只应用部分（按钮「应用所选 n/m」）；「一键全部应用（N）」跨消息批量应用，一次撤销全部回退；对比卡显式展示 `旧 → 新` 与 `− 旧 / + 新`。
- 兜底回复去掉开发者元话术。
- 用户 14:13（UTC）指出“我说的是改项目经历格式哪里有问题”；模型猜测为“章节标题改名”并在 14:18（UTC）向 `resume-builder.mjs`/`native-word.mjs` 加入 `sectionTitle`/`baseTitle` 支持（未完成前端与导出接线，未重建 dist），随后会话因上下文超限中断。

### 本轮收尾与核实（22:24 之后）
- 核实 `/tmp/career-radar-pr32`（`cf37ea1` 快照 + 当日改动，无 Git，易失）；在 `~/Desktop/career-radar-moowork` 基于 `origin/main` 新建 Git 分支 `feat/moowork-ai-resume-ux-20261227` 并迁入全部当日改动。
- **撤回猜测性的 `sectionTitle`（章节标题改名）改动**：移除 `applySectionTitles`、`preview-docx` 的 `sectionTitles` 入参、提示词 6.2 条、`/chat` 的 `sectionTitle` 分支、`native-word` 的 `baseTitle` 匹配；保留其余已验证改动。
- 构建与测试（worktree，2026-12-27）：
  - `node build.mjs dist/offline.html` ✅
  - `node scripts/smoke-resume-parser.mjs` ✅ 全部通过
  - `node scripts/smoke-resume-chat.mjs` ✅ 全部通过
  - `node scripts/smoke-career-profile.mjs` ✅ PASS
  - `node scripts/smoke-word-export-layout.mjs` ✅ PASS
  - `node scripts/smoke-local.mjs` / `smoke-auth.mjs` / `smoke-versions.mjs` / `smoke-resume-citations.mjs` / `smoke-applications.mjs` / `smoke-resume-drafts.mjs` ✅ PASS
  - 六个页面 `shared/*`/`assets/*` 引用 200；`/api/resume-builder` `deepseekReady:true`
  - 预览服务已从 worktree 重启（18777，数据目录 `.preview-data`，由 `/tmp` 的 `.local-data` 迁移）。
  - 未做的验证：真实浏览器实机点击本轮（因 Playwright 浏览器实例正被占用，用户可在正常 Chrome 刷新确认）；真实 DeepSeek 在本轮撤回后未再发请求。
- **22:30 后「项目经历格式」澄清与修复**：用户明确问题为“分点太多、不明晰 → HR 一眼看不到有三个项目，应适当加粗或分段隔开”（不是减条数、不是章节改名）。修改 `native-word.mjs`（新增 `emphasizeItemTitle`：条目标题 run 加粗、段前 70/140 dxa、keepNext）、`word-template.mjs`（占位符模板 title 段落 `keepNext` + `spacing before=140 after=40`）、`workspace.css`（`.work-head` 上边距 11px，`v=20261227c`）；`smoke-word-export-layout.mjs` 增加 5 项断言；重建 dist、重启预览、全部 smoke 通过。
- **22:50 后「完成修改后的交互」实现**：用户补充完整原文（完成整份简历修改后不再持续展示已完成建议、清晰呈现最终结果、保留查看与管理功能）。在 `workspace.js` 新增完成态判定与结果卡（已应用摘要 + 保存版本/导出 Word/简历管理），已应用建议卡与对话记录折叠进默认收起的 details，撤销/继续对话行为保持；`workspace-v2.css` 增加样式（`workspace.js?v=20261227o`、`workspace-v2.css?v=20261227t`）。用独立 18778 演示服务（`CAREER_RADAR_PREVIEW_LIVE_AI=0`）+ Playwright 跑通 6 项 E2E 断言（生成补丁→应用→结果卡→建议卡收起→管理入口保留→展开撤销→预览正常、0 控制台错误）。
- **23:20 后 P0 两项实现（一键重置 + 岗位建议差距分析）**：
  - 一键重置：`workspace.js` 增加 `state.baseline`（生成/恢复草稿/版本/首次直接编辑时记录）、`hasBaselineChanges`、`syncResetButton`、`handleResetEdits`（确认弹窗写明范围；重置进入撤销栈；已应用建议回待应用）；`resume.html` 助手栏加「一键重置」按钮、完成卡加「重置修改」；`handleUndoPatch` 支持 `gapRefs` 与重置撤销。
  - 岗位建议：`resume-builder.mjs` 新增 `gapCoachPrompt`、`analyzeResumeGaps` 与路由 `POST /api/resume-builder/gaps`；`mock-resume-chat.mjs` 新增 `mockResumeGaps`，`preview-career-profile.mjs` 分发 `resume_gap`；`api-client.js` 新增 `analyzeResumeGaps`；`workspace.js` 渲染「岗位要求 vs 简历差距」组、`handleAnalyzeGaps`、`handleApplySelectedGaps`、差距勾选；`workspace-v2.css` 添加差距卡/重置按钮样式。版本号：`workspace.js?v=20261227p`、`workspace-v2.css?v=20261227u`、`api-client.js?v=20261227d`。
  - 验证：`smoke-resume-chat` 新增 10 项差距断言全过；全部 smoke 通过；真实 DeepSeek `/gaps` 实测返回 5 条差距（3 可采纳 + 2 需补充）；Playwright E2E（独立 18778 模拟服务）覆盖重置/撤销重置/差距分析/逐项勾选/应用所选/撤销/管理入口，全部通过、0 控制台错误。
- **23:50 后 AI 简历展示优先级修复**：用户指出 AI 简历应突出项目名称、成就、本人身份且前置。更新 `resume-builder.mjs` 的 `writingPrompt`/`chatCoachPrompt`/`gapCoachPrompt`（title 完整原名、role 真实身份、第一条要点优先成就/结果、禁用「项目交付/经历证据/素材核验/个人贡献/项目成果」泛化前缀）；`scripts/mock-resume-chat.mjs` 的「突出关键词」与差距补丁把成就型要点前置，`ACHIEVEMENT_LIKE` 支持 `70+`；`scripts/preview-career-profile.mjs` mock 草稿改为具体关键词、成就优先、纳入 `result` 成就文本、role 取自素材 tags。`smoke-resume-chat.mjs` 新增 3 项成就优先断言通过；独立 18778 mock 服务实测草稿：title=校园活动运营项目、role=活动策划与运营、首条=关键成果：70+ 名学员…。
- **00:05 修复 AI 助手输入法 Enter 误发送**：`workspace.js` 聊天输入框增加 compositionstart/compositionend 状态跟踪 + `keyCode 229` 判断 + compositionend 后 120ms 拦截窗口，中文输入法确认候选词的 Enter 不再触发发送，Shift+Enter 换行、正常 Enter 发送保持不变（`workspace.js?v=20261227q`）；Playwright E2E 5 项通过。
- **00:20 修复“AI 说已修正但预览没变”**：排查确认应用补丁后 Word 预览会即时刷新（Playwright 复现通过：对话修改与岗位差距应用后预览均变化）；真正原因是真实 DeepSeek 用“已按…重排”等过去时措辞，而补丁需点击「应用到简历」才写入，且回复可能提到未返回补丁的条目。修复：`chatCoachPrompt` 新增 6.4 规则（待应用措辞、明确提示点击应用、reply 提及的条目必须有补丁）；`mock-resume-chat.mjs` 回复同步改为“建议/将…点击后生效”；对话区存在 1 处待应用补丁时也显示提示条“点击卡片上的「应用到简历」后才会更新左侧预览”；`workspace.js?v=20261227r`。真实 DeepSeek 复测回复已改为“以上为待应用修改，请点击下方「应用到简历」或「一键全部应用」后才会同步到左侧预览”；smoke 新增回复措辞断言全部通过。
- **00:30 单条待应用补丁也提供一键应用**：用户反馈“没有一键应用”——原逻辑仅在待应用补丁 >1 时显示提示条与「一键全部应用」；改为 ≥1 即显示「共 N 处待应用修改 · 点击应用后才会更新左侧预览」+「一键全部应用（N）」按钮（`workspace.js?v=20261227s`）；E2E 验证单条补丁显示「一键全部应用（1）」、点击后出现完成卡且 Word 预览出现新标题。
- **00:45 生成简历改为严格提取式，不再改写用户内容**：用户反馈“生成简历时把我的内容改了”（实际生成会把原句改写/合并、role 被截断、偶发新增“独立/负责”等身份词）。修复：`writingPrompt` 改为逐条照搬素材原句（只去句首符号+加关键词标签，禁止改写/合并/拆分/增删词语与身份），`title` 取素材原名、`role` 取素材完整角色标签原文；`acceptDraft` 新增 `isFaithfulToSource` 严格校验（规范化后子串匹配），失败按 `verbatim` 纠错重试；mock 草稿去掉删词截断、原样取材；新增 `scripts/smoke-resume-faithful.mjs`（8 项）；更新 `smoke-local`/`smoke-resume-citations` 的模拟草稿为原句；真实 DeepSeek 用用户素材复测：7 段经历均为原句照搬（如“团队进店 UV 由 58 升至 527、加购由 12 升至 485、周度互动第 1，并输出复盘与后续行动方案”）、role 保留完整“独立创作者 · 游戏作品与功能交互设计”，无新增词；全部 `smoke-*.mjs` 通过。
- **01:05 生成结果最终定为“原句原样、无新增标签、不删句”**：用户反馈「还是会改」后进一步定位：除改写/合并外，原逻辑还给每句加了 AI 前缀标签、`slice(0,4)` 会丢掉第 5 条原句、超页会自动 trim 删内容。修复：`writingPrompt` 取消加标签要求、要求保留全部原句（其他信息也全部保留）、成就原句前置且其余保持原素材顺序；`normalizePoint` 支持无标签原句并对原句自带「xx：」标签去重；`acceptDraft` 上限 8 条、体验类成就原句稳定前置并同步重排 citations（修复非引用路径 citations 重排导致的 503）；`workspace.js` 取消超页自动精简（只提示）；mock 草稿同步。真实 DeepSeek 用用户 7 段素材复测：所有条目 ✓ 均为素材原句逐字一致（苏雅 5/5、百校 4/4、聊斋 5/5、比赛 3/3、学生会 4/4、新媒体部 3/3、其他 5/5），role 完整，无新增前缀。
- **01:10 新增「最近草稿版本 + 回退」**：`api-client` 增加 `readDraftHistory/writeDraftHistory`（`moowork-resume-draft-history-v1`，按账号+岗位隔离，重置设备时清理）；`workspace.js` 实现快照记录（生成/改写/精简/对话应用/一键全部应用/差距应用/直接编辑 2.5s 防抖/切模板/重置/撤销/首次打开/载入版本）、顶部「草稿版本」按钮 + 数量徽标、版本面板（时间、标签、条目/要点数、展开查看条目、当前标记）、回退逻辑（确认弹窗写明范围、回退前自动备份、回退进入撤销栈、补丁/差距状态同步回归未应用）；`resume.html` 加按钮、`workspace-v2.css` 加面板样式；版本 `workspace.js?v=20261227u`、`workspace-v2.css?v=20261227v`、`api-client.js?v=20261227e`。Playwright E2E：初始记录→应用后新增版本→面板查看→回退恢复旧内容→撤销回退→版本列表保留记录→关闭，全部通过、0 控制台错误。
- **01:20 更新 AI 简历页功能引导**：`shared/page-guide.js` 的 resume 引导由 6 步增至 7 步——「草稿版本：查看最近版本 & 一键回退」并入第 2 步（生成简历 / 草稿版本 / 保存版本 / 导出 Word，聚光灯高亮整组顶部操作按钮），新增「岗位建议：差距分析 + 逐项采纳」步骤；更新生成与 AI 助手步骤文案（原句照搬不改写、超页不自动删内容、一键全部应用、修改完成卡、一键重置）；`page-guide.js?v=20261228b`（按用户要求草稿版本不再单独成步）。
- **01:35 优化功能引导流畅度**：用户反馈引导卡顿。原因与修复：①聚光灯移动时 `box-shadow: 0 0 0 9999px` 全屏重绘 → 改为 4 块暗化面板（孔洞）随聚光灯同步过渡，聚光灯只保留细环与光晕；②每步固定 140ms 延迟 + 平滑滚动后固定 380ms 才更新聚光灯（滚动途中冻结、到点跳变）→ 去掉延迟、点击立即切文案；自研 rAF 平滑滚动（最长 360ms）逐帧同步聚光灯与卡片位置，滚动/缩放期间加 `.is-tracking` 关闭过渡瞬时跟随；③过渡时长 .56s→.34s。`page-guide.js?v=20261228c`、`site.css?v=20261228a`、`workspace-v2.css?v=20261228a`。Playwright 验证 7 步立即切换、暗化孔洞与聚光灯对齐、滚动切步逐帧跟随、0 报错。
- **01:50 修复引导第 7 步（切换 Word 模板）卡顿/突兀**：该步目标在右侧栏下方、需要滚动；跟踪滚动时每帧同时移动气泡卡片，卡片在「目标上方/下方」判定边界来回翻转（57→494 闪跳）且切步瞬间聚光灯从 894 跳到 423。改为：滚动跟踪期间只让聚光灯+暗化孔洞逐帧跟随目标，气泡卡片保持在视口内不动，滚动停止后再用 CSS 过渡（.54s）滑到新落点。Playwright 复测：滚动期间卡片稳定（436–487），最终停在 493；帧间隔最大 17ms（60fps）、0 报错。`page-guide.js?v=20261228e`。
- **02:10 清理元字段/冗杂文案并实现 AI 回复逐字生成**：①经历库移除「简历识别检查」覆盖面板（行数统计/原文全部已归类），仅在未归类时显示「未归入的经历」可操作卡片；导入 toast 去掉识别检查计数与「事实以待确认入库」等元信息。②AI 简历状态/提示精简（「已恢复草稿」「已生成并保存」「可切换「直接编辑文字」手改…」等），修掉截图中的「已恢复最近草稿 · 正在显示导出 Word 实景版式」；删掉「超出 A4 时自动删减次要内容」旧提示。③AI 聊天回复改为逐字生成：响应到达后用 `state.chatStreaming` 按 20ms/批显示（约 0.7–1.4s，带光标），锚定回复顶部开始、逐字跟随滚动，结束后再出现修改建议卡；`renderChatMessages` 支持 scrollMode（bottom 发送贴底 / anchor 回复顶部 / preserve 保持位置），应用修改等不再强制跳到底部。版本 `workspace.js?v=20261227v`、`workspace-v2.js?v=20261227q`、`workspace-v2.css?v=20261228c`。Playwright 验证逐字长度递增、回复从起点可见、结束后卡片出现、发送贴底、无报错。
- **02:40 经历识别逻辑修复：拆比赛、自动提取成果、列表去分年**：①解析 `resume-pdf-sync.mjs` 新增 `extractResumeOutcomes`（从要点中原句抽取获奖/成就：纯获奖行 → outcome 事实；混合句中抽取「团队获季军」「团队获省级三等奖、全国优秀入围奖」等 → brief.outcomes）与 `splitCombinedCompetition`（标题中 `/` 连接的两个比赛按要点关键词分组拆分，未命中行按相邻归属，如「产品设计 · 工行杯 / 国元证券·CFA深圳协会商业策划大赛」→ 两条独立比赛经历）；②`resume-sync.mjs` 把 outcomes 透传到 `brief.outcomes`，纯获奖行事实 kind=outcome；③前端 `workspace-v2.js`：经历列表移除按年分组（扁平），旧数据无 brief.outcomes 时从事实文本自动兜底提取成果；④重新生成 `shared/pdf-readers.js`（浏览器端解析同步新逻辑，`?v=20261228a`）、`workspace-v2.js?v=20261227r`。验证：`smoke-resume-parser` 更新并全过（8 条、工行杯/商策拆分、成果提取）；sync 层实测 brief.outcomes 正确；Playwright 验证列表无 `.v2-year`、旧数据「成果摘要」自动显示「团队获季军」、0 报错。
- **02:55 把拆分/识别逻辑通用化（非针对单一简历硬编码）**：`resume-pdf-sync.mjs` 用通用 `splitCombinedCompetition` 替换按关键词硬编码的拆分——标题支持 `/ ／ | ｜ 、 ， & +` 分隔 2–4 个比赛；`competitionTokens` 同时生成标题关键词与中文双字缩写（「商业策划大赛」→ 商策），`scoreLineForPart` 用关键词命中 + 缩写命中 + 字符二元组相似度给每个要点打分归组，未命中行按相邻归属，任一比赛没有要点则不拆（防误拆）；`extractResumeOutcomes` 扩展为通用成果词表与动词（金银铜奖/优胜奖/前X名/第X名/最佳XX奖/优秀个人/标兵/荣誉称号/立项/结项/专利/软著/著作权 等）。`resume-sync.mjs` 与前端旧数据兜底同步扩展同一套正则。新增通用回归：蓝桥杯 / 全国大学生数学建模竞赛、互联网+ 创新创业大赛 / 挑战杯 均可拆分并提取各自成果。重新生成 `pdf-readers.js?v=20261228b`、`workspace-v2.js?v=20261227s`；全部 smoke 通过。
- **03:15 「其他经历」不再显示组织与时间**：经历库列表卡片、详情头部、画廊卡片与编辑表单对 `type=other/skill`（如「个人形象」）隐藏「未填写时间」「未填写组织 · 其他经历」等占位字段，只保留类型、标题、摘要与状态；普通项目/实习/比赛/校园经历仍正常显示时间与组织角色。`workspace-v2.js?v=20261227t`。Playwright 验证「个人形象」列表/详情/编辑表单均无组织时间字段，普通项目不受影响，0 报错。
- **03:30 「其他经历 / 个人形象」改用自动生成的概述**：前端 `buildOtherOverview` 根据内容（荣誉/技能/语言/证书/特质/兴趣）生成概述性文字（如「获广东省数学竞赛一等奖、工行杯省级三等奖等 5 项荣誉；技能：…；语言：…；特质：…；兴趣：…」），用于列表卡片摘要与详情「概述」小节；详情不再显示「职责与贡献」「成果摘要」两节；编辑表单改为「一句话概述 / 内容要点 / 荣誉成果」，隐藏技术栈字段；普通项目/实习/比赛/校园经历保持不变。`workspace-v2.js?v=20261227u`；Playwright 验证通过。
- **03:45 个人形象概述改回分层展示**：按用户要求取消自动合并成长段，概述小节改为逐条分层（荣誉 / 技能 / 语言 / 特质 / 兴趣各自一行，`ul.v2-bullets`）；列表卡片摘要恢复为原来的首行内容；仍不显示组织与时间、不使用「职责与贡献/成果摘要」表述；普通经历不变。`workspace-v2.js?v=20261227v`；Playwright 验证通过。
- **04:00 新增独立「填写个人形象」入口（新用户无简历可用）**：经历库工具栏新增「填写个人形象」按钮，打开专用表单，按概述小标题分层填写：荣誉/奖项、技能、语言、特质、兴趣、其他补充（每行一条；无简历的新用户也能直接填写）；保存生成 `type=other`、标题「个人形象」的经历，事实按「荣誉：…」等前缀入库（荣誉为 outcome），默认标记本人确认；再次点击或编辑「个人形象」会预填并更新同一条，不产生重复；详情以分层「概述」展示。`experience.html`、`workspace-v2.js?v=20261227w`。Playwright 验证（空白新用户创建→分层展示 5 条→再次编辑预填更新不重复→普通新建经历仍可用）全部通过。
- **04:15 教育背景进入经历库并可生成到简历**：①经历库工具栏新增「填写教育背景」专用表单（学校、专业/学历、起止时间、城市、绩点/排名、荣誉/奖学金、主要科目、其他补充），保存 type=education、tags=专业学历、事实按前缀分层（荣誉/奖学金为 outcome）；详情显示「教育信息」分层列表、不显示未填写组织；再次点击/编辑预填更新同一条；普通「新建经历」类型选择新增「教育背景」，TYPE_TO_UI 映射改为「教育背景」。②`resume-sync.mjs` 新增 `syncEducationExperiences`：上传/导入简历时把 `basics.education` 自动同步为「教育背景」经历（拆分为多个事实/分层，奖学金为 outcome）。③`resume-builder.mjs` `defaultResumeBasics` 优先读取 profile 中教育背景经历（已确认事实或 notes），否则把 `basics.education.details` 拆分为 role（专业学历）与多条 bullets（城市/GPA排名/奖学金/主要科目），教育背景章节不再是一整行。`resume-builder.mjs`、`resume-sync.mjs`、`workspace-v2.js?v=20261227x`、`experience.html`。验证：同步测试输出教育经历 5 条分层事实；Playwright 验证表单字段、列表/详情渲染与无组织占位；API 验证生成的草稿教育背景包含 学校/专业/时间/GPA/奖学金/主要科目；全部相关 smoke 通过。
- **04:25 更新经历库功能引导**：`page-guide.js` 经历库引导由 4 步扩到 6 步——导入步骤文案补充教育信息自动同步、无简历可用新入口；新增「填写教育背景：学校/专业/奖学金/主要科目」「填写个人形象：荣誉/技能/语言/特质/兴趣」两个聚光灯步骤；`page-guide.js?v=20261228f`。Playwright 验证 6 步标题与两个按钮聚光灯命中（偏差 0,0），无报错。
- **04:40 修复清空数据后仍残留版本与 AI 对话记录**：根因：①账号页 `account.js` 的「清空本机数据」直接调用 `/api/reset-device`，只清服务端，未清 localStorage 里的版本缓存/草稿/草稿版本/申请/待办/搜索记忆；②本机 AI 对话记录存于 sessionStorage（`moowork-resume-chat-v1-<scope>`），两条重置路径都未清理。修复：account.js 增加 `clearLocalAccountData()`，api-client `resetDevice()` 改为遍历清理所有作用域下数据类键（含旧无前缀键、搜索记忆）并清 `sessionStorage` 中所有 `moowork-resume-chat-v1-*`；同步更新确认弹窗文案（含草稿版本与 AI 对话记录）。`api-client.js?v=20261228a`、`account.js?v=20261228a`、`workspace.js?v=20261227w`。Playwright 验证：清空后服务端版本 0、本机缓存/对话记录全空、重新打开 AI 简历无旧对话且草稿版本计数 0；workspace 内 resetDevice 路径同样生效。
- **04:55 修复 AI 助手指令执行不彻底（精简到一页失败）**：复现：用户简历 8 条目约 30 条要点，首轮 chat 只给出 4 条精简补丁、遗漏多个条目，应用后仍 2 页；根因是提示词只说“保留 2–3 条”、补丁上限 5、无遗漏补全机制。修复：①`chatCoachPrompt` 规则 4 改为严格一页精简（**每个条目**都要 patch、每个经历最多 2 条要点且每条 ≤45 字、其他信息 ≤3 条、教育 ≤2 条，必要时可 remove 1–2 个次要条目并说明）并新增规则 6.5「指令完整性」（全部/所有/整体/统一/都、精简到一页等全局指令必须覆盖全部受影响条目）；②补丁上限 5→14，`maxTokens` 2800→3600；③服务端新增**自动补全第二遍**：检测到“精简到一页”且首轮遗漏了需压缩条目时自动补跑（只列遗漏条目），通用全局指令首轮只改部分条目时也自动核对剩余条目，合并补丁并在 reply 注明已补全；④快捷指令「精简到一页 A4」话术改为明确要求覆盖每个条目；⑤mock 压缩改为覆盖全部非教育条目（含其他信息，≤2 条、≤45 字）。验证：真实 DeepSeek 用用户简历复测——首轮 7 条 + 自动补全 1 条 = 8 处修改覆盖全部 8 个条目（含移除 1 个次要条目），全部应用后渲染 `pageCount=1, overflow=false`（原 8 条目 30 条要点 → 7 条目 14 条要点）；双条目小样本两处均压缩为 2 条；`smoke-resume-chat` 等全部通过。
- **05:05 支持 AI 对话调整条目顺序（如「主席挪到新媒体部上面」）**：此前聊天补丁无排序能力，模型只能错误地建议改 category（同分类调整不改顺序），导致“没法满足”。修复：①`chatCoachPrompt` 新增 6.6 条目排序规则：moveBefore/moveAfter 指向参照条目 itemIndex，禁止用改 category 假装排序；规则 6/7 同步更新；②服务端 `/chat` 清洗补丁支持 `moveBefore`/`moveAfter`，输出 `relativeItemId`/`relativeItemTitle`，纯排序补丁不再因字段未变被丢弃；③前端补丁卡显示「排序：移到「X」之前/之后」、按钮「调整顺序」、完成卡摘要与撤销联动；应用时在 `state.items` 中把目标插到参照条目前/后（跨章节配合 category）；④mock 规则引擎支持「把 A 挪到 B 上面/下面」「把 A 放到最前面/最后面」并匹配 role/tags（如「主席」），冒烟测试新增 4 项；真实 DeepSeek 复测「主席挪到新媒体部上面」正确返回 moveBefore 补丁；Playwright 验证应用后 Word 预览顺序变化、撤销恢复、移到最前/最后均生效。`resume-builder.mjs`、`workspace.js?v=20261227x`、`scripts/mock-resume-chat.mjs`。
- **05:10 修复上传模板加粗样式被抹掉**：`native-word.mjs` 的 `fillPoint` 之前对带能力标签前缀的要点执行 `setBold(original,false)`，会把上传模板中原本加粗的要点正文 run 强制变回非加粗；改为只给能力标签前缀加粗，正文 run 保持模板原格式（加粗/不加粗均沿用模板）。重建 dist 并重启预览；`smoke-word-export-layout` 等全部通过。
- **05:20 去掉生成成功提示中的过程性表述**：生成简历成功 toast 改为「简历已生成，可直接编辑正文、导出 Word 或保存版本。」；超页提示改为「简历已生成，但当前超出 A4 一页（共 N 页）。可点击「精简到一页 A4」或直接编辑删减。」；AI 简历引导第 2 步去掉「（原句照搬、不改写你的内容）」。`workspace.js?v=20261227y`、`page-guide.js?v=20261228g`。
- 知识库文档建立：`PROJECT_CONTEXT.md`、`PRODUCT_VISION.md`、`PRODUCT_REQUIREMENTS.md`、`DESIGN_GUIDELINES.md`、重写 `ARCHITECTURE.md`、`DEVELOPMENT_LOG.md`、`DECISION_LOG.md`、`TODO.md`。

## 2026-12-28 — 体验与稳定性优化（AI 简历核心链路）

**当日产品整体优化概览**
- **结果确定性（AI 只听该听的）**：纯排序指令不再附带改写用户要点（服务端强制剥离）；已在一页 A4 内时「精简到一页」不再空转压缩或删内容；界面与引导去掉过程性/开发者措辞，不让用户误解 AI 在偷偷改内容。
- **修改可收尾、可回退**：逐项实机复验「修改完成 · 最终简历已更新」结果卡、已完成建议折叠、一键重置、撤销与草稿版本回退，确保用户完成整份简历修改后界面干净、最终结果清晰、继续查看与管理的路径完整。
- **排版与导出一致性**：预览（docx-viewer）与导出 Word（原生模板/内置模板）统一要点悬挂缩进——项目符号后制表符对齐，首行与折行同起于同一左缩进；导出文件名规范为「姓名 - 岗位 - 投递简历.docx」（清理岗位名中的 `/ \ | ｜`）。
- **导出流程可用性**：消除「点导出没反应」——未勾选「我已核对内容无误」时自动展开右栏、定位并高亮，同时弹确认框一键确认并继续导出；勾选状态按简历内容签名记忆（刷新不丢、内容变化自动失效）；自动化测试浏览器补充下载文件命名说明。
- **界面细节与可读性**：助手栏顶部按钮在窄面板下自动换行右对齐（不再裁切「撤销」）；引导文案清理。
- **数据准确性核对**：确认工行杯/商策拆分与成果提取在本地新版数据（经历库/素材/草稿/全新登录默认预览）全部生效；线上 Netlify 仍为 12-24 旧构建（无拆分逻辑），需 PR #33 合并后重新部署。

### 详细记录

- **12-28 续接审计与修复（新会话）**：
  - 恢复上一会话记录：用户最后一条消息仅「需求还是无法满足啊」（无具体指明）；上一会话最后正在复测「精简到一页」与「排序」。逐项实机复验四项需求：完成修改后结果卡（已应用建议折叠进默认收起 details，保留保存版本/导出 Word/简历管理）✅；项目经历格式（加粗+段前距，`smoke-word-export-layout` 通过）✅；一键重置（确认弹窗写明范围→恢复基线→建议回待应用→撤销可用）✅；岗位差距分析（真实 DeepSeek 返回 8 条差距/4 条可采纳→应用所选→重置后恢复）✅；精简到一页（2 页→7 条补丁→一键全部应用→1/1 页）✅；排序（「调整顺序」补丁→主席移至新媒体部前→完成卡→预览更新）✅。
  - **修复：纯排序指令不再改动内容**：真实 DeepSeek 在「把主席挪到新媒体上面」时曾顺手返回改写/截断后的 bullets，应用会改掉用户原文。`chatCoachPrompt` 规则 6.6 明确纯排序只返回 moveBefore/moveAfter（跨章节可带 category）；服务端 `orderOnlyRequest` 检测到纯排序指令时忽略补丁里的 bullets/title/role/period 与 remove/hideSectionHeading，只保留排序（与可选 category）。
  - **修复：已在一页时「精简到一页」空转压缩**：此前对一页简历仍会生成大幅压缩/删除补丁。服务端 `wantsOnePage && !layoutStatus.overflow && pageCount<=1` 直接返回「当前简历已在一页 A4 内，无需再精简」；前端快捷指令（`data-quick-action="trim"`）同样先判断并 toast 提示，不请求 AI。
  - **清理引导残留措辞**：`page-guide.js` AI 简历第 2 步 tip 去掉「系统不会自动删你的内容」。
  - 版本：`workspace.js?v=20261228a`、`page-guide.js?v=20261228h`（六个页面同步）、重建 dist 并重启 18777 预览。验证：`smoke-resume-chat/local/resume-faithful/resume-parser/word-export-layout/career-profile` 全部 PASS；Playwright 实测 18778 独立实例（真实 DeepSeek）通过。

- **12-28 修复助手栏顶部按钮显示不全**：AI 辅助模式标签栏（AI 对话改简历 / 岗位建议 / 一键重置 / 撤销）在窄面板下横向溢出导致「撤销」被裁切。将「一键重置 / 撤销」包入 `.assist-tab-actions` 并允许标签栏换行（`flex-wrap:wrap`），操作按钮组右对齐自动换到第二行；`workspace-v2.css?v=20261228d`（8 个页面同步）。Playwright 验证：默认 330px 与 260px 面板下按钮完整可见、无横向溢出。

- **12-28 修复简历要点换行对齐**：上传/内置模板的要点段使用悬挂缩进（如 `w:ind left=283 hanging=283`），但正文首行在项目符号「• 」之后直接开始（~8px），折行却按悬挂缩进到 18.9px，视觉上折行缩进多出近一字。修复：①`native-word.mjs` `fillPoint` 在带悬挂缩进的要点段改为「• + `<w:tab/>` + 正文/加粗标签」，与 Word 项目符号制表位对齐；②`word-template.mjs` 内置模板要点同样改为「• + 制表符」；③`docx-viewer.js` 识别「项目符号 + 制表符 + 悬挂缩进」段落，将项目符号按悬挂缩进宽度占位（`.docx-bullet-marker`，重置继承的 text-indent），使首行正文与折行同起于 18.9px。`docx-viewer.js?v=20261228b`（resume.html），重建 dist 并重启 18777。验证：Playwright 实测「数据复盘迭代：…高转化 / 达人,团队进店…」折行与首行标签左缘同为 344px、项目符号在 325px；全部 smoke（含更新后的 `smoke-word-export-layout`）通过。

- **12-28 修复「无法导出 Word」与导出命名**：①无法导出根因是导出前必须勾选右侧「我已核对内容无误」，该勾选项在右侧栏底部不显眼/栏收起时看不到，用户点导出只收到 toast 未注意。现在：未勾选时点击导出会先自动展开右侧栏、平滑滚动到勾选项并高亮闪烁 2 次，toast 改为「导出前请先勾选右侧「我已核对内容无误」（已定位到该选项）」；标签补充「导出 Word 前需勾选」提示（`resume.html`、`workspace.js?v=20261228b`、`workspace-v2.css?v=20261228e`）。②命名修复：岗位名中的 `/ \ | ｜` 统一清理为空格（原先把「腾讯 / 产品运营实习生」变成「腾讯 _ 产品运营实习生」），导出文件名为「姓名 - 岗位 - 投递简历.docx」；`resume-builder.mjs` 与 `resume-versions.mjs`（版本导出）同步处理；`smoke-local` 增加文件名断言。验证：Playwright 实测收起右栏→点导出会展开并高亮；勾选后下载 `练睿洁 - 腾讯 产品运营实习生 - 投递简历.docx`；全部相关 smoke 通过。

- **12-28 修复「导出 Word 点了没反应」**：根因仍是导出前的「我已核对内容无误」勾选门槛：换浏览器/重新登录后勾选状态丢失，点导出只弹短暂 toast，用户感受为没反应；且右侧栏在下方不显眼。改为：未勾选时点「导出 Word」→ 自动展开右栏、滚动并高亮勾选项，同时弹出明确确认框「导出 Word 前请确认已核对简历内容无误。点击确定即视为已核对并立即导出」；确定后自动勾选并继续导出，取消则 toast 说明。勾选状态按简历内容签名记忆（`moowork-fact-reviewed-v1`），刷新后内容未变仍保留，内容变化自动失效需重新核对。`workspace.js?v=20261228c`（各页同步）。验证：全新浏览器（Chromium 与 WebKit/Safari 内核）模拟「登录→生成→点导出」：弹确认框→取消有提示；确定→下载 `练睿洁 - 腾讯 产品运营实习生 - 投递简历.docx`；刷新后勾选保留、再次导出无需确认。另核实：工行杯/商策在本地最新版（经历库、素材、草稿、全新登录默认预览）均为独立两条；线上 Netlify 仍为 12-24 旧构建（`workspace.js?v=20261223a`，无拆分逻辑），误看线上会出现「仍合并」印象。
- **12-28 录屏核实与测试浏览器下载说明**：逐帧核对用户录屏（02:05:11）：点击导出后确认框流程生效、toast 显示正确文件名、每次点击均生成新的 47.2 KB 文件（即导出的 .docx，已验证为 Microsoft OOXML），但录屏窗口是 Playwright 驱动的自动化测试浏览器，下载栏会把所有下载显示为 GUID 字母数字文件名且无 `.docx` 后缀，造成「没反应」错觉。①导出成功 toast 在 `navigator.webdriver` 时追加说明「自动化测试浏览器下载栏会显示为字母数字文件名，该文件即导出的 Word」（`workspace.js?v=20261228d`，提交 `0fb245f`）；②将最新导出文件以正确名字放到 `~/Downloads/练睿洁 - 腾讯 产品运营实习生 - 投递简历.docx`。全部改动已推送 `fork/feat/moowork-ai-resume-ux-20261227`（PR #33 OPEN，最后提交 `0fb245f`）。
- **12-28 修复公网导出「整份简历全粗体」回归**：根因是提交 `e4cfff6` 为保留模板加粗删除了 `fillPoint` 的 `setBold(original,false)`；当上传模板把项目符号单独写成加粗 run（如加粗「▪ 」+ 常规正文）时，`replaceSpans` 会把填充文本全部并入首个 run（加粗），导致所有带「标签：」的要点整条变粗；用户自己的模板首个 run 不加粗所以本地未复现。修复：`native-word.mjs` 新增 `runIsBold`，`fillPoint` 取模板该要点**最后一个有文字 run** 的加粗状态作为正文 `bodyBold`，仅能力标签前缀强制加粗，正文 run 按 `bodyBold` 设置（模板正文本身加粗仍保留，常规不被染粗；无标签要点同样处理）。新增回归 `smoke-word-export-layout.mjs` 模板 1b（合成加粗项目符号 run 模板）：标签前缀加粗、正文不加粗、无标签要点不加粗，全部通过；用户自有模板导出验证仍为「前缀加粗 + 正文常规」。公网 tcloudbase 部署当前已是 `workspace.js?v=20261228d` 构建，此修复推送后需重新部署公网。

- **12-28 内测反馈修复（分支 `fix/feedback-20261228`，基于 `668c281`）**：按两位内测同学的建议修复五类问题——①**实习被误分到竞赛**：`resume-pdf-sync.mjs` 的 `classify` 原先标题含「建模/杯/大赛…」就改判 competition，导致「数据建模实习生」「建模助理」等岗位被归进竞赛；现区分岗位类关键词（实习/助理/工程师/分析师/顾问/经理…）与强比赛信号（竞赛/大赛/挑战赛/数模/APMCM/competition/contest）：岗位类标题不再改判比赛，项目板块里的「…实习生」归回实习；②**PDF 标题竖线被抽成字母 I**：`cleanPdfLine` 把中文语境下（至少一侧紧邻汉字）的孤立 `I / l / 丨` 还原为 ` | `（英文句中的代词 I 不受影响），修复「工行杯 I 商业策划大赛」的拆分与组织名识别；③**生成简历排版**：内置模板要点行是「• + 制表符 + 正文」两列（`columns.length === 2`），`fillNativeResume` 选要点样式时只认单列要点行而退回标题行，导致 AI 生成简历的全部要点按条目标题行渲染（整条加粗 10pt、无项目符号、尾部多出制表符）；现 `bulletGlyphColumn` 识别符号列，`isBullet`/`chapterBullet` 优先选要点行，`fillPoint` 保留符号列只替换正文列（标签前缀加粗、正文常规、悬挂缩进不变）；另修复教育背景「本科 |」残留（`resume-sync.mjs`/`resume-builder.mjs` 的 `splitEducationDetails` 去首尾 `|｜` 分隔符，学位标签不再重复作为要点）。重建 `shared/pdf-readers.js` 与 dist；④**Netlify 徽标遮挡**：`.guide-fab` 上移至 `bottom:78px`（≤700px 为 72px）、`.guide-nudge` 150/132px（site.css 与 workspace-v2.css 同步），`.v2-footer` / `.home-footer` 底部留白 34→88px，滚到底时页脚导航不再被徽标（右下 197×64px）遮住；⑤**宽屏三栏掉到预览下方**：`workspace-v2.css` 三栏断点由 1081px 下探到 901px（901–1080px 列宽 204/1fr/276，并覆盖 workspace.css ≤1080 的 `.studio-assist{grid-column:1/-1}` 与内部双列规则），`workspace.js` 助手栏拖动上限按「左栏 + 间距 + 预览 ≥340px」动态计算、默认宽度 332/304/276。版本号：`site.css?v=20261228c`、`workspace-v2.css?v=20261228f`、`home.css?v=20261228a`、`workspace.js?v=20261228e`、`pdf-readers.js?v=20261228c`（全部页面同步）。验证：`smoke-resume-parser` 新增回归（实习不被误判/竖线还原/英文 I 不受影响）全部通过；`smoke-word-export-layout`、`smoke-resume-faithful`、`smoke-resume-drafts`、`smoke-resume-chat`、`smoke-career-profile` 全部 PASS；本机 18777 实测 resume 在 960–1080px 均为三栏且收起/展开素材栏、AI 助手正常；各页无报错、向导按钮不落入徽标区、页脚留白 88px；preview-docx（5 个内置模板）要点行恢复「• + 悬挂缩进 + 常规正文」。另：**首页作品集 5 张产品截图**（`design-lab/site-mvp/assets/work/latest-{experience,jobs,resume,versions,applications}-20261228.jpg`）已用演示账号 moowork1（合成数据，1600×1000，隐藏向导浮层）在最新版界面重拍并更新 `index.html` 引用（旧 20261221 文件保留）。

## 口径说明（避免误读）

- 12-27 之前“视觉原型未接业务”的描述属于 12-10 视觉交付期；PR #8–#32 已把五大工作台接入真实接口，当前以实现为准。
- 交接消息中的“最近一次开发任务：修复首页预览、转盘底图与结尾动画”对应 12-10 的 `4d4db62`（已合并进 `main`）；12-27 实际最后开发内容是 AI 简历与经历库体验修复。
- 所有“已实现”均指代码与本地测试/实机证据；线上 Netlify 尚未部署 PR #32 及本轮分支。
