# 业务回归报告（STEP 04 · 原始业务基线）

> 日期：2026-12-10
> 业务基线：`e13bac2`（当前分支业务文件逐字节一致）
> 视觉基线：`integrated-visual-20261210`（`f96f508`）
> 测试环境：本机隔离预览 `scripts/preview-career-profile.mjs`，端口 18778 / 18779，数据目录均在 `/tmp`。
> AI Key：**未配置**。真实 AI/联网搜岗标记为“因环境限制未验证”，不以 Mock 冒充。

状态图例：**真实通过** / **Mock 通过** / **部分通过** / **失败** / **因环境限制未验证** / **原始版本不存在该功能**。

## 1. 原始功能回归矩阵

| # | 原始功能 | 原始源码 / 调用路径 | 新版对应入口 | 真实业务接入状态 | 测试方法 | 实际结果 | 证据 | 退化？ |
|---|---|---|---|---|---|---|---|---|
| 1 | 岗位目录读取 | `app.js:437-458` → `GET /api/jobs` | jobs.html（待接入） | 未接入（页面仍 Mock） | curl 读取 | **真实通过**：3 条种子，revision=seed | `docs/business/BUSINESS_FUNCTION_INVENTORY.md` §2.1 | 否 |
| 2 | 岗位详情/筛选/排序/收藏 | `app.js:111-256,358-365` | jobs.html（待接入） | 未接入 | 代码审计 + 页面回归 | **部分通过**：原站逻辑存在；新版未接 | — | 原站无退化 |
| 3 | 实时联网搜岗 | `app.js:513-645` → `/api/jobs/discover` | jobs.html（待接入） | 未接入 | 未执行 | **因环境限制未验证**（缺 DeepSeek Key；预览器会 Mock AI） | — | 未知 |
| 4 | 岗位重匹配 | `app.js:620-644` → `/api/jobs/rematch` | jobs.html（待接入） | 未接入 | 未执行 | **因环境限制未验证** | — | 未知 |
| 5 | 移除岗位 | `app.js:366-383` → `/api/jobs/remove` | jobs.html（待接入） | 未接入 | 未执行 | **未执行**（避免写入全局目录） | — | 未知 |
| 6 | MCP 读岗位 | `/mcp` `read_career_feed` | 无 | 无（非 UI） | curl JSON-RPC | **真实通过**：3 条 + resumeProfile | 本报告 §2 | 否 |
| 7 | 简历读取 | `resume-ui.js:100-169` → `GET /api/resume` | resume.html（待接入） | 未接入 | curl | **真实通过** | §2 | 否 |
| 8 | PDF 上传/下载 | `resume-ui.js:285-300` → `PUT/GET /api/resume*` | resume.html（待接入） | 未接入 | curl 上传合成 PDF + 下载 cmp | **真实通过**：18,873 字节逐字节一致 | §2 | 否 |
| 9 | 素材库增删改 | `resume-ui.js:341-371` | resume.html（待接入） | 未接入 | curl multipart | **真实通过**：素材持久化 | §2 | 否 |
| 10 | 事实库迁移/编辑 | `career-profile-ui.js:230-261` | experience.html（待接入） | 未接入 | curl JSON | **真实通过**：建库 + 经历/事实写入 | §2 | 否 |
| 11 | 事实核验 | `/api/career-profile/review` | experience.html（待接入） | 未接入 | curl JSON | **真实通过**：`user_confirmed`，profileRevision 4 | §2 | 否 |
| 12 | 事实库导出 | `/api/career-profile/export` | experience.html（待接入） | 未接入 | curl JSON/Markdown | **真实通过** | §2 | 否 |
| 13 | 事实库导入/备份 | `/import/*`、`/backup/*` | 无 | 未接入 | 未执行 | **未执行** | — | 未知 |
| 14 | 项目原件上传/GitHub | `src/profile/project-materials-ui.js` | experience.html（待接入） | 未接入 | 未执行 | **因环境限制未验证**（需真实文件/外网） | — | 未知 |
| 15 | AI 事实提取/访谈/简介 | `/suggest`、`/interview`、`/organize-from-resume`、`brief/auto` | experience.html（待接入） | 未接入 | 未执行 | **因环境限制未验证**（缺 Key） | — | 未知 |
| 16 | 模板列表/上传/移除 | `resume-builder-ui.js:162-265` | resume.html（待接入） | 未接入 | curl GET + 上传样例 DOCX | **真实通过**：模板上传后出现在列表 | §2 | 否 |
| 17 | AI 草稿生成 | `/api/resume-builder/draft` | resume.html（待接入） | 未接入 | 预览器演示 Key | **Mock 通过**：返回引用事实的合成草稿；**不是真实模型** | §2 | 未知 |
| 18 | Word 导出 | `/api/resume-builder/export` | resume.html（待接入） | 未接入 | 干净实例 + 事实库账户各导出一次 | **真实通过**：合法 DOCX，内容校验通过 | §2 | 否 |
| 19 | 当前 PDF 下载 | `GET /api/resume/file` | resume.html（待接入） | 未接入 | curl + cmp | **真实通过** | §2 | 否 |
| 20 | 申请记录 | **无** | applications.html | 保持演示 | 源码审计 | **原始版本不存在该功能** | `worker.mjs:161-198`；`ARCHITECTURE.md:62` | — |
| 21 | 独立简历版本历史 | **无** | versions.html | 保持待开发 | 源码审计 | **原始版本不存在该功能** | `docs/product/ROADMAP.md`；`ARCHITECTURE.md:62` | — |
| 22 | 自动投递/门户同步/OCR | **无** | — | — | 源码审计 | **原始版本不存在该功能** | `ARCHITECTURE.md:58,64` | — |

## 2. 本轮真实 API 实测记录

环境：`CAREER_RADAR_PREVIEW_LIVE_AI=0 node scripts/preview-career-profile.mjs 18778 /tmp/moowork-step04-data`

| 操作 | 请求 | 结果 |
|---|---|---|
| 岗位读取 | `GET /api/jobs` | 200，3 条种子岗位，`revision=seed` |
| 事实库建库 | `POST /api/career-profile/migration/preview` + `commit` | 200，`profileRevision=1` |
| 写入经历/事实 | `POST /api/career-profile/edit` | 200，`profileRevision=2`；新事实按规则 `pending` |
| 核验事实 | `POST /api/career-profile/review` | 200，`user_confirmed`，`profileRevision=4` |
| 事实库导出 | `GET /api/career-profile/export?format=json/markdown` | 200，JSON 2 经历/1 证据；Markdown 2,797 字节 |
| 素材写入 | `PUT /api/resume` `action=material` | 200，素材持久化；同时同步到事实库 |
| PDF 上传 | `PUT /api/resume` `action=resume` | 200，文件 18,873 字节 |
| PDF 下载 | `GET /api/resume/file` | 200，`cmp` 与上传逐字节一致 |
| **重启后读取** | 停止并重启预览进程 | 事实库、素材、PDF 全部保留 → **持久化真实通过** |
| MCP 读 | `POST /mcp` `read_career_feed` | 200，3 条 + revision + resumeProfile |
| 模板上传 | `POST /api/resume-builder/upload` | 201，模板进入列表 |
| 模板列表 | `GET /api/resume-builder` | 200，2 内置 + 1 自定义 |
| 草稿生成 | `POST /api/resume-builder/draft` | 200，**演示 Key Mock**，草稿引用 `fact-smoke-1` |
| Word 导出（干净账户） | `POST /api/resume-builder/export` | 200，1,408 字节 DOCX，zip/XML 校验通过 |
| Word 导出（事实库账户） | 同上 + `profileRevision`/`factReviewAccepted` | 200，1,349 字节 DOCX，含姓名/事实文本 |
| 未核验事实门控 | 用未核验事实生成草稿 | 409“请先整理项目简介…” → **事实约束真实生效** |
| 浏览器加载原站 | Playwright 打开 `http://127.0.0.1:18778/#workbench` | 200，工作台正常渲染 3 条合成岗位；唯一控制台错误为 `/favicon.ico` 404（原站既有、无业务影响）。截图：`design-lab/site-mvp/preview-integration/original-business-18778.png` |

未输出任何 Key/令牌；测试数据均为合成。

## 3. Mock 测试与真实测试的区分

| 测试 | 类型 | 说明 |
|---|---|---|
| `scripts/smoke-local.mjs` | **Mock** | 内存 Bucket + 模拟 DeepSeek；STEP 03 已通过 |
| `scripts/smoke-career-profile.mjs` | **Mock** | 内存 Bucket + 模拟 AI |
| `scripts/smoke-job-discovery.mjs` | **Mock** | 内存 Bucket + 模拟 DeepSeek 搜索 |
| 本轮 API 实测（§2，除草稿） | **真实** | 真实 Worker 路由、真实文件持久化、真实 OOXML 生成 |
| 草稿生成 | **Mock AI** | 预览器注入演示 Key，`api.deepseek.com` 被本地模拟 |
| 实时搜岗/重匹配 | **未验证** | 缺真实 DeepSeek Key；未执行 |

## 4. 重点问题回答

1. **原来的真实 AI 简历生成是否保留？** 代码与接口保留，事实约束与引用校验生效；**真实模型调用未验证**（缺 Key）。当前只有 Mock 草稿证据。
2. **真实简历导出是否保留？** **是**。两种账户路径均实测生成合法 DOCX。
3. **原来的最新岗位获取机制是否保留？** 机制代码完整：`GET /api/jobs`（真实通过）、MCP 增量写入、`/discover` 实时搜索、`/rematch`。后两者**未验证**。当前岗位目录只有 3 条种子，不能称为“最新岗位”。
4. **个人经历及数据持久化是否保留？** **是**。事实库/素材/PDF 跨进程重启保留；使用 R2 单对象 + ETag（本地为文件 bucket）。
5. **其他团队成员已完成的功能是否完整？** 前端/API/构建与 `e13bac2` 逐字节一致；本轮未修改任何正式业务文件。
6. **新版哪些页面仍包含模拟数据？** **全部五个设计页**：经历库、岗位探索、AI 简历、简历管理、申请记录。
7. **哪些新增功能需要后续团队开发？** 申请记录（无后端）、独立简历版本历史/对比（无后端）、自动投递/门户同步/OCR（原规划外）、真实 AI 搜岗与重匹配的可用性验证（需 Key/外网）。

## 5. 新版 UI 回归（视觉层，已在前序验证）

- 首页与五功能页视觉、响应式、导航、动画均通过（见 `docs/project/INTEGRATION_HANDOFF.md` / `preview-integration/`）。
- 但业务层仍是 Mock；**视觉通过不等于业务通过**。

## 6. 尚未完成 / 待确认

1. **接入架构**：建议方案 A（Worker 增量 `/app/*` + 构建期资源打包），尚未实施，待确认。
2. **真实 AI 验证**：需要 `DEEPSEEK_API_KEY`（可写入被 git 忽略的 `.env`，或网页端保存个人 Key）；还建议配置一个搜索 Key 以验证发现链路。
3. **真实岗位数据**：当前 R2/本地 bucket 只有 3 条合成种子；需运行真实的 MCP/云任务或 `discover` 才能得到最新岗位。
4. **申请记录/版本历史**：需产品确认新契约后再开发。
5. **真实 Safari.app / 移动真机**：仍未验证（Playwright WebKit 不等同）。

## 7. 安全声明

- 未写入生产 R2/数据库；未向招聘方投递；未暴露任何密钥。
- 本地数据目录可在验收后删除：`/tmp/moowork-step04-data`、`/tmp/moowork-export-data`。
- 预览进程：18778（带持久化测试数据）、18779（干净导出测试）；18777 属于其他工作树，未触碰。
