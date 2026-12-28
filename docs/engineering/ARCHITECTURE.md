# 系统架构

> 更新：2026-12-27（按 `main` @ `cf37ea1` + 本轮分支实际代码重写）。相关：[PROJECT_CONTEXT](../project/PROJECT_CONTEXT.md) · [PRODUCT_REQUIREMENTS](../product/PRODUCT_REQUIREMENTS.md) · [DATA_SCHEMA.md](DATA_SCHEMA.md) · [MCP_CONTRACTS.md](MCP_CONTRACTS.md) · [AUTOMATION.md](AUTOMATION.md) · [MIGRATION.md](MIGRATION.md)

## 1. 总体结构

```
浏览器（MOOWORK UI，design-lab/site-mvp/*.html + shared/*）
   │  fetch /api/*（同源）
   ▼
Cloudflare Worker（src/server/worker.mjs，构建成 dist/server/index.js）
   ├─ auth.mjs            账号/会话/资料
   ├─ resume.mjs          简历基础资料、附件、素材
   ├─ career-profile.mjs  经历事实库 + project-sources.mjs 项目原件
   ├─ resume-builder.mjs  DeepSeek 草稿 / 对话改简历 / Word 预览与导出
   ├─ resume-sync.mjs / resume-pdf-sync.mjs   旧简历解析与同步
   ├─ resume-versions.mjs 不可变简历版本
   ├─ applications.mjs    申请记录与事件
   ├─ job-discovery.mjs / job-discovery-task.mjs  全网搜岗与异步任务
   ├─ native-word.mjs / word-template.mjs  DOCX 原生模板填充
   └─ project-context.mjs / seed.mjs / details.mjs / additions.mjs
   │
   ├─ R2 兼容对象存储 env.BUCKET（JSON 文档 + 条件写，无 SQL）
   └─ DeepSeek HTTP API（chat/completions）
```

- 无前端框架：原生 HTML/CSS/JS（ES Modules/IIFE）+ Canvas + Fetch。无 D1/SQL ORM。
- 旧入口仍保留：`src/legacy/index.html`/`src/legacy/style.css`/`src/legacy/app.js` 由 `build.mjs` 内联为 `dist/offline.html`；`src/server/worker.mjs` 的 `GET /` 返回同一内联页面（`page.mjs`）。**当前主产品界面在 `design-lab/site-mvp/`**（六页：`index.html`、`experience.html`、`jobs.html`、`resume.html`、`versions.html`、`applications.html`），本地预览服务把它挂到 `/app/`。

## 2. 前端（design-lab/site-mvp）

| 文件 | 职责 |
|---|---|
| `index.html` | 首页六段：首屏字标/推页、职业探索、行业转盘、图书馆、五项能力画廊、公路结尾 |
| `shared/home.css` / `home.js` / `fluid.js` | 首页样式、GSAP ScrollTrigger 与原生滚动逻辑、WebGL2 流体光标（仅首屏） |
| `experience.html`、`jobs.html` | 经历库 / 岗位探索（V2 内容优先布局） |
| `resume.html` | AI 简历三栏工作台（素材/目标岗位、A4 文档、AI 助手/模板导出） |
| `versions.html`、`applications.html` | 简历管理、申请记录 |
| `shared/site.css` / `site.js` | 六页共享导航、页脚、按钮、Toast、字体与 Token |
| `shared/workspace.js` | 当前 AI 简历 / 简历管理 / 申请记录的主要逻辑（生成、预览、对话补丁、撤销、拖拽缩放、版本、申请） |
| `shared/workspace-v2.js` | 经历库 / 岗位探索逻辑（导入、解析审计、一键确认、事实编辑、搜岗任务、收藏） |
| `shared/workspace.css`、`workspace-v2.css`、`layout-guard.css` | 功能页样式与短视口/滚动守卫 |
| `shared/api-client.js` | 所有 `/api/*` 调用的统一封装（超时、错误、账号范围） |
| `shared/docx-viewer.js` | 浏览器端 OOXML 渲染器：按 A4 页边距/字体/制表位/分页渲染 `.docx` |
| `shared/pdf-readers.js`、`resume-drafts.js`、`citation-view.js`、`page-guide.js` | 浏览器解析 PDF/DOCX、草稿本地存储、引用展示、哞工向导 |
| `shared/auth-guard.js`、`auth-nav.js`、`login.js`、`account.js` | 登录守卫、导航账号态、登录/注册、账号页 |
| `shared/LUCIDE_LICENSE.txt` | 图标许可（Lucide ISC） |

页面脚本通过 `?v=YYYYMMDDx` 递增参数避免缓存（修改共享文件后所有引用页同步更新）。本地预览模式下，`scripts/preview-career-profile.mjs` 从 `design-lab/site-mvp/` 静态服务 `/app/`，并把 `/api/*` 转发给 worker 模块。

## 3. 后端模块

源码按业务分在 `src/` 下。构建时 `worker.mjs` 输出为 `dist/server/index.js`，其余运行模块仍使用原文件名。页面、校验器和项目资源模块在构建时生成。

| 模块 | 职责与关键实现 |
|---|---|
| `src/server/worker.mjs` | Worker 入口：路由分发、从会话 Cookie 解析身份（`identityFromSession`）覆盖 `oai-authenticated-user-id`；岗位 feed 按身份哈希隔离（`career-feed-<hash>.json`）；`POST /api/reset-device` 清空业务数据（不删账号/会话）；`/mcp` JSON-RPC；`/project-assets/*` 提供 PDF.js 静态资源 |
| `src/server/auth.mjs` | 注册/登录/登出/会话/限流/密码哈希升级/资料与头像/设备导入；对象键 `accounts/<hash>`、`accounts-by-id/<userId>`、`sessions/<hash>`、`auth-rate/*`、`auth-avatars/<userId>` |
| `src/resume/resume.mjs` | 简历概要、附件（PDF 上传/下载）、素材、已选岗位组合；按身份隔离 |
| `src/profile/career-profile-core.mjs` / `src/profile/career-profile.mjs` | 经历事实库：事实核验、编辑、冲突、导入导出、备份/恢复、AI `suggest`/`interview`、`organize-from-resume`、`review-all`、`resolve-resume-unassigned`；项目原件元数据在 `src/profile/project-sources.mjs`，浏览器解析在 `src/profile/project-material-readers.mjs`，切题片段在 `src/profile/project-context.mjs` |
| `src/resume/resume-sync.mjs` / `src/resume/resume-pdf-sync.mjs` | 旧简历文本解析为经历（段落/日期/角色/要点）、覆盖率审计（每行归属：assigned/ignored/unassigned）、分类修正（比赛优先于校园）、自动登记「简历原版」Word 模板、与经历库同步/去重待复核 |
| `src/resume/resume-builder.mjs` | `GET` 模板与 DeepSeek 状态；`/upload` `/remove` 模板；`/settings/deepseek` 加密保存 Key；`/draft` 生成草稿（JD 重点 → 分批判写 → 引用/数字/角色核验 → 项目/比赛排序 → 一页约束与 trim）；`/chat` 对话改简历（结构化 patches）；`/gaps` 岗位要求 vs 简历差距分析（结构化 gaps + 可选补丁）；`/preview-docx` 与 `/export` 共用模板填充；`validResumeItem` 允许「其他」条目空标题；章节表 `教育背景/实习经历/项目经历/比赛经历/校园经历/技能与证书/其他信息` |
| `src/resume/word-template.mjs` | 内置模板与占位符模板填充、DOCX 读写（`fflate` + `@xmldom/xmldom`） |
| `src/resume/native-word.mjs` | 原生 Word 模板填充：克隆原段落样式、章节匹配（`sectionAliases` 含「实践」）、去除模板分页符、隐藏章节标题（`hideSectionHeading`）、空标题不渲染标题行、表格式条目标题/角色/时间 |
| `src/resume/resume-versions.mjs` | 不可变简历版本：`resume-versions/<hash>.json` 索引 + `<hash>/<versionId>.json` 快照；保存（幂等、上限 50）、列表、详情、删除、历史导出、绑定申请、校验和 |
| `src/applications/applications.mjs` | 申请记录：`applications/<hash>.json`；创建（准备/投递，不伪造事件）、事件追加驱动状态、撤回重算、归档、版本绑定、expectedRevision 冲突、幂等、跨账号隔离 |
| `src/jobs/job-discovery.mjs` / `src/jobs/job-discovery-task.mjs` | 全网搜岗（多渠道/DeepSeek 搜索、可投递性核验、来源记录）；异步任务：`/api/jobs/discover`（async）创建 queued 任务、`/api/jobs/discover-status` 查询、`/api/jobs/discover-run` 内部执行（`x-discovery-run-token` 比对 `DISCOVERY_RUN_TOKEN`，未配置即拒绝） |
| `src/jobs/seed.mjs` / `src/jobs/details.mjs` / `src/jobs/additions.mjs` / `src/profile/github-project-source.mjs` | 合成种子岗位、详情数据、补充数据、GitHub 项目源 |
| `build.mjs` | 内联旧版工作台页面、AJV 编译校验器、打包 `dist/server/*` |

## 4. API 一览

| 方法与路径 | 实现 |
|---|---|
| `GET /` | 旧工作台内联页面 |
| `GET /api/jobs` | 当前身份的岗位 feed 与 revision |
| `POST /api/jobs/discover` / `remove` / `discover-status` / `discover-run` | 搜岗、移除岗位、任务状态、内部执行 |
| `POST /api/reset-device` | 清空当前身份业务数据（保留账号） |
| `GET/PUT /api/resume`、`GET /api/resume/file` | 简历资料、素材、上传/下载 PDF |
| `GET /api/auth/session`、`POST /api/auth/register|login|logout|profile|change-password|import-device|avatar` | 账号体系 |
| `GET/POST /api/career-profile` 及子路由 | `review`、`review-all`、`edit`、`archive`、`suggest`、`interview`、`organize-from-resume`、`resolve-resume-unassigned`、`export`、`import/preview|commit`、`migration/preview`、`backup/reset|restore`、`project-sources*` |
| `/api/resume-builder` | `GET`（模板列表/DeepSeek 状态）、`GET /sample`、`POST /upload`、`/remove`、`/settings/deepseek`、`/draft`、`/chat`、`/gaps`（岗位要求 vs 简历差距分析）、`/preview-docx`、`/export` |
| `/api/resume-versions` | `GET` 列表、`POST` 保存、`GET /:id`、`DELETE /:id`、`GET /:id/export` |
| `/api/applications` | `GET` 列表、`POST` 创建、`GET /:id`、`POST /:id` 更新、`POST /:id/events` |
| `POST /mcp` | JSON-RPC：`server/discover`、`tools/list`、`tools/call`（`read_career_feed` / `update_career_feed`） |
| `GET /project-assets/*` | PDF.js 模块与 worker 资源 |

请求约束：修改类接口校验 Origin 与 revision；多账号通过身份哈希隔离所有私有对象；错误统一 JSON `{error, code?}`。

## 5. AI 与真实性校验

- DeepSeek Key 解析顺序：账号加密保存的 Key → 站点 secret `env.DEEPSEEK_API_KEY`；预览服务支持 `.env`；无真实 Key 时由 `scripts/preview-career-profile.mjs` 拦截并交给 `scripts/mock-resume-chat.mjs` / 其它 mock 分支（仅本地演示）。
- 草稿 `/draft`：`modelInputs` 注入目标岗位（JD、改写建议）与已确认素材（projectBrief 原文或 approvedFacts）；`callDeepSeek` 要求 JSON；`acceptDraft` 校验引用 id、数字、角色、身份；失败重试一次；超页自动 trim；最终 `groupResume` 按类别排序。
- 对话 `/chat`：严格 JSON `{reply, patches}`；服务端二次清洗补丁（限制条目范围、去重、校验分类别名、剥离要点前缀、计算 `unverifiedMetrics`、支持 `remove`/`hideSectionHeading`/`category`/空标题）；前端应用时支持逐条勾选、撤销栈、失效检测。
- 脱敏：`scrubContacts` 在发送前替换手机号/邮箱等联系方式；原始简历内容仍会发送给 DeepSeek（用户已知情并接受）。

## 6. Word 管道

1. 模板来源：内置 5 套（`src/resume/word-template.mjs`）+ 账号上传 `.docx`（≤5 个）+ 旧简历导入时自动生成的原生模板（`src/resume/native-word.mjs`）。
2. 生成/对话修改后的 `items[]`（`{id, category, title, role, period, bullets, hideSectionHeading?}`）。
3. `preview-docx`：`previewSections(items)` → 校验 → 按模板生成 DOCX 二进制 → 前端 `docx-viewer.js` 渲染为 A4 实景（分页、超页检测）。
4. `export`：相同流程 + 核对勾选校验 → 下载 `.docx`。
5. 历史版本导出：`resume-versions/:id/export` 用保存的快照重新生成。
6. 已知边界：复杂文本框/嵌入对象/宏/跨页细节需逐模板验证；扫描件不做 OCR；单条要点约 440 字上限。

## 7. 本地开发与部署

- 本地预览：`node scripts/preview-career-profile.mjs [port] [dataDir]`（默认 18777；`preview-storage.mjs` 目录桶存储；`/app/` 静态服务 `design-lab/site-mvp`；模拟身份/登录；支持 `.env` 真实 DeepSeek 与内存异步搜岗执行体）。
- 构建：`node build.mjs dist/offline.html`（生成 `dist/offline.html`、`dist/server/*`）。
- 测试：`scripts/smoke-*.mjs`（本地 Worker 级测试，含 `smoke-resume-parser`、`smoke-resume-chat`、`smoke-word-export-layout`、`smoke-career-profile`、`smoke-versions`、`smoke-applications`、`smoke-auth` 等）。
- 线上：README 记载在线体验 https://moowork-career-radar-workbench.netlify.app/app/ ；`.openai/hosting.json` 保留早期 Sites 托管配置；部署/环境变量由站点负责人维护（仓库内无 Netlify 配置文件）。本地无 `DEEPSEEK_API_KEY` 时自动退回演示模式。
- 生产注意：通过可信网关/Sites 注入身份；若直接开放 Worker 需补应用层鉴权；密钥只放环境变量或账号加密存储。

## 8. 已知边界（来自代码与审计）

- 岗位来源部分仅摘要；自动投递、通用爬虫、门户账号同步未实现。
- 匹配分来自入库记录/本地规则；前端不展示无依据的精确匹配百分比。
- 认证接口有速率限制、会话过期、跨账号隔离；重置数据与删除账号语义分开。
- 浏览器端 PDF/DOCX 解析受字体/版式影响，复杂简历需覆盖率审计与人工复核；解析失败/截断会标注。
- GSAP 通过 CDN；离线无动效但内容可读。
