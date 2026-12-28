# 原始正式业务能力清单（STEP 04 审计）

> 基线：`e13bac278c009f79a2cc466c9d605e561246a7aa`（当前分支业务文件与之逐字节一致）
> 审计日期：2026-12-10
> 范围：`src/` 业务（Worker + 前端 + 模块），不含 `design-lab/` 视觉页。
> 原则：以下“实际结果”均为本机实跑记录；AI/联网检索因无密钥单独标记，不把 Mock 当真实。

## 1. 运行架构

- 正式页面由 Worker 在 `GET /` 返回**构建期内联**的 HTML（`build.mjs:21-25`），不是独立静态文件。
- 后端为 Cloudflare Worker ES Module（`worker.mjs:161-198`），持久化用 R2 JSON 单对象 + ETag 条件写，无 D1/SQL。
- 身份由 Sites 网关注入 `oai-authenticated-user-id`；本地预览由 `scripts/preview-career-profile.mjs:265` 强制注入 `synthetic-loopback-preview`。
- 本地真实业务入口：`node scripts/preview-career-profile.mjs <port> <data-dir>`。初始密码钥自动生成；有 `DEEPSEEK_API_KEY` 时用真实 AI，否则注入演示 Key 并 Mock DeepSeek。

### 本次实测环境

| 项 | 值 |
|---|---|
| 构建 | `node build.mjs dist/offline.html`，exit 0 |
| 基线实例 | 端口 **18778**，数据目录 `/tmp/moowork-step04-data`，`CAREER_RADAR_PREVIEW_LIVE_AI=0` |
| 干净实例 | 端口 **18779**，数据目录 `/tmp/moowork-export-data`（验证无事实库时的导出） |
| API Key | `DEEPSEEK_API_KEY` / 搜索 Key 均**未配置**（环境与 `.env` 均无） |
| 结论 | 本地读/写/持久化/上传/Word 导出可真实验证；**AI 与实时联网搜岗只能标记未验证** |

## 2. 功能清单

状态：**真实通过** / **Mock 通过** / **未验证** / **原始不存在**。

### 2.1 岗位目录

| 功能 | 页面入口 | 源码 | 数据来源 | 接口 | 环境依赖 | 实际结果 |
|---|---|---|---|---|---|---|
| 读取岗位目录 | 工作台 `#jobs` / `#shortlist` / `#detail` | `app.js:437-458,111-176,183-256` | R2 `career-feed.json`，无对象回退 `src/jobs/seed.mjs` | `GET /api/jobs` | R2（本地为文件 bucket） | **真实通过**：返回 3 条种子岗位，`revision=seed`，`updated=2000-01-01`（种子为合成样例，不是最新岗位） |
| 搜索/城市/方向/状态/排序 | `#query/#cities/#track/#scope/#sort` | `app.js:130-176,258-323` | 已读取的 feed | 前端本地过滤 | 无 | **真实通过**（基于已读取数据） |
| TOP3 / 详情 4 个 tab | `#shortlist`、`#detail` | `app.js:53-65,190-255` | feed 预置 `scores/detail` | 无网络 | 无 | **真实通过** |
| 收藏 | 详情“收藏岗位” | `app.js:358-365` | 浏览器 `localStorage['career-radar-saved']` | 无 | 无 | **真实通过**（仅本机，不跨设备/账号） |
| 移除岗位 | 详情“移除岗位” | `app.js:228-231,366-383` | 全局 feed | `POST /api/jobs/remove` | R2 | **未执行**（会改写隔离 bucket 的全局目录，无必要不产生破坏性测试） |
| AI 全网实时搜岗 | `#discover-dialog` | `app.js:513-645` | 实时网络 + DeepSeek | `POST /api/jobs/discover` | DeepSeek Key + 外网（可选 Bocha/Tavily/Serper） | **未验证**（无 Key；预览器会 Mock DeepSeek，不能证明真实检索） |
| 重算匹配分 | 搜岗面板 | `app.js:620-644` | 既有 feed + DeepSeek | `POST /api/jobs/rematch` | DeepSeek Key | **未验证**（同上） |
| MCP 读岗位 | 外部 MCP 客户端 | `worker.mjs:142-159` | feed + 当前用户简历摘要 | `POST /mcp` `read_career_feed` | 无（读） | **真实通过**：3 条岗位 + revision + resumeProfile |
| MCP 增量写岗位 | 外部 MCP 客户端 | `worker.mjs:77-107` | R2 条件写 | `POST /mcp` `update_career_feed` | R2 + revision | **未执行**（会写全局目录；契约由 `docs/engineering/MCP_CONTRACTS.md` 固定） |

**三种岗位机制必须区分：**

1. **实时联网搜索**：`POST /api/jobs/discover`，用户请求触发，DeepSeek 规划 + 多渠道路由 + 网页抓取 + AI 打分；**未验证**。
2. **定时/增量更新**：Worker 无 `scheduled()`；生产每日 09:00 由 Sites 云任务触发，经 MCP `update_career_feed` 增量写入（`docs/engineering/AUTOMATION.md`）。代码只提供读取/校验/合并/持久化。
3. **读取既有数据库**：`GET /api/jobs` 与 MCP `read_career_feed`，只读 R2 feed / 种子；**真实通过**。

### 2.2 简历上传与个人资料

| 功能 | 页面入口 | 源码 | 数据来源 | 接口 | 环境依赖 | 实际结果 |
|---|---|---|---|---|---|---|
| 读取简历记录 | 我的简历 | `resume-ui.js:100-169` | R2 `private-resumes/<hash>.json` | `GET /api/resume` | 身份 | **真实通过** |
| 上传/替换 PDF | `#resume-form` | `resume-ui.js:285-300` | 用户文件 | `PUT /api/resume` `action=resume` | 身份+Origin | **真实通过**：上传 18,873 字节合成 PDF，`GET /api/resume/file` 下载逐字节一致 |
| 编辑姓名/联系方式/匹配文字 | 同上 | `resume-ui.js:121-169` | R2 | 同上 | 同上 | **真实通过** |
| 浏览器端 PDF 文本识别 | 上传后 | `project-material-readers.mjs:157-160`、`resume-pdf-sync.mjs:97-122` | 浏览器 PDF.js | 无网络（服务端不解析） | PDF.js 资源 | 未单独测试（需在浏览器内驱动上传；原件存取已通过） |
| 素材库增删改 | `#materials-panel` | `resume-ui.js:341-371` | R2 | `PUT /api/resume` `action=material/remove-material` | 身份+Origin | **真实通过**：新增“合成素材”并持久化 |
| 岗位素材组合 | 素材库 | `resume-ui.js:385-391` | R2 `selections` | `action=selection` | 同上 | 未执行（无必要） |
| 待复核项目关联 | 简历同步后 | `career-profile-ui.js:345-361` | R2 | `action=resolve-resume-project` | 同上 | 未执行 |

### 2.3 Career Profile 事实库 / 项目资料

| 功能 | 页面入口 | 源码 | 数据来源 | 接口 | 环境依赖 | 实际结果 |
|---|---|---|---|---|---|---|
| 迁移建库 | 项目资料库 | `career-profile-ui.js:230-247` | R2 | `POST /api/career-profile/migration/*` | 身份+Origin+revision | **真实通过**：`revision new → active`，`profileRevision 1` |
| 新增/编辑经历与事实 | 项目资料库表单 | `career-profile-ui.js:255-261` | R2 | `POST /edit` | Schema 校验 | **真实通过**：写入 1 段经历 + 1 条事实；新事实按规则回到 `pending` |
| 事实核验 | 状态下拉 | `career-profile-ui.js:263-269` | R2 | `POST /review` | 证据规则 | **真实通过**：`user_confirmed` 成功，`profileRevision 4` |
| 归档/恢复 | 项目库 | `career-profile-ui.js:279-286` | R2 | `POST /archive`、`/edit(state)` | revision | 未执行 |
| 导入/导出 | 项目库 | `career-profile-ui.js:301-342,365-397` | R2 / 文件 | `/export`、`/import/*`、`/backup/*` | revision | 导出 **真实通过**（JSON 2 段经历/1 证据；Markdown 2,797 字节）；导入/备份未执行 |
| 项目原件上传/下载 | 项目资料库 | `project-materials-ui.js:236-273` | 用户文件 + R2 | `/project-sources*` | 8 MiB 限制 | 未执行 |
| AI 提取/追问/项目简介 | 项目库 | `career-profile-ui.js:287-319`、`project-materials-ui.js:267-323` | DeepSeek | `/suggest`、`/interview`、`/organize-from-resume`、`brief/auto` | **DeepSeek Key** | **未验证**（无 Key） |

### 2.4 简历生成器

| 功能 | 页面入口 | 源码 | 数据来源 | 接口 | 环境依赖 | 实际结果 |
|---|---|---|---|---|---|---|
| 模板列表 / 内置样例 | `#resume-builder` | `resume-builder-ui.js:162-191,93-104` | R2 + 内置 | `GET /api/resume-builder`、`/sample` | 身份 | **真实通过**：2 个内置模板，样例 DOCX 1,230 字节 |
| 上传/移除自定义模板 | 生成器 | `resume-builder-ui.js:242-265` | 用户 DOCX + R2 | `POST /upload`、`/remove` | 2 MiB/5 个 | **真实通过**：上传 `synthetic-template.docx`，出现在模板列表 |
| 保存/移除个人 DeepSeek Key | 生成器设置 | `resume-builder-ui.js:207-231` | R2 加密 | `POST /settings/deepseek` | `RESUME_CREDENTIALS_KEY` | 未验证（无真实 Key 可校验） |
| AI 生成草稿 | 生成器 | `resume-builder-ui.js:334-353` | 岗位 + 已核验素材 + DeepSeek | `POST /draft` | **DeepSeek Key** | **Mock 通过**：预览器用演示 Key 返回合成草稿（引用事实 `fact-smoke-1`，`thin:true`）；**不是真实模型结果** |
| 草稿本地编辑 | 生成器 | `resume-builder-ui.js:320-332` | 浏览器内存 | 无 | 无 | **真实通过**（前端逻辑） |
| 导出 Word | 生成器 | `resume-builder-ui.js:355-381` | 模板 + 草稿 | `POST /export` | 无（纯本地 OOXML） | **真实通过**：返回合法 DOCX（zip/XML 校验通过，含姓名/目标岗位/合成事实）；事实库账户需引用与 revision 校验 |
| 下载当前 PDF | 我的简历 | `index.html:146` | R2 | `GET /api/resume/file` | 身份 | **真实通过**（见 2.2） |

### 2.5 明确不存在的原始能力

| 能力 | 结论 | 证据 |
|---|---|---|
| 申请记录 / 投递跟踪 | **原始不存在** | `worker.mjs:161-198` 无 `/api/applications`；`src/legacy/app.js` 的 apply 仅为跳转链接 |
| 独立简历版本历史 / 对比 / 回滚 | **原始不存在** | 无 `/api/versions`；`ARCHITECTURE.md:62` 明确“暂无独立审计事件表和可查询历史版本”；`docs/product/ROADMAP.md` 列为后续 |
| Worker 内定时任务 | **原始不存在** | 无 `scheduled()`；由 Sites 云任务外部触发 |
| OCR / 扫描件识别 | **原始不存在** | 仅浏览器 PDF 文本层 |
| 自动投递 / 门户账号同步 / 通用爬虫 | **原始不存在** | `ARCHITECTURE.md:58` |

## 3. 环境与安全边界

- 必需：`DEEPSEEK_API_KEY`（真实 AI）；可选 `BOCHA_API_KEY` / `TAVILY_API_KEY` / `SERPER_API_KEY`；`RESUME_CREDENTIALS_KEY`（个人 Key 加密；本地可自动生成）。
- 缺 Key 时的行为：预览器注入演示 Key 并 Mock `api.deepseek.com`；其他 HTTPS（GitHub、招聘站点、搜索）仍走真实网络。
- 本次未触发真实搜岗/重匹配，未发送任何真实申请，未写入生产 R2；所有写入仅落在 `/tmp/moowork-step04-data` 与 `/tmp/moowork-export-data`。
- 未输出任何 Key、令牌或个人隐私内容；测试数据为合成。

## 4. 已知风险（仅记录，未修改）

1. 岗位目录为全局单对象，任何鉴权用户可替换/删除（`job-discovery.mjs:913,932`）。
2. `GET /api/jobs`、`/`、MCP 读接口无应用层鉴权，依赖 Sites 网关。
3. `/api/resume-builder/draft` 接受请求体内的临时 Key；联系信息过滤仅覆盖邮箱/手机号。
4. 搜岗正文抓取重定向未二次校验（SSRF 面）。
5. 打开搜岗前会自动调用 AI 整理项目简介（`app.js:531-539`）。
