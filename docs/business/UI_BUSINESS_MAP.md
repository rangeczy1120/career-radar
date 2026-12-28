# 新 UI ↔ 原始正式业务映射与接入方案（STEP 04）

> 依据：`BUSINESS_BINDINGS.md`、`docs/business/BUSINESS_FUNCTION_INVENTORY.md`、前后端源码审计。
> 原则：保留已冻结视觉；不覆盖旧版工作台页面；不改现有 API/数据结构；新增能力必须真实或明确标注未实现。

## 1. 结论与边界

- 五个设计页当前 **0 个真实接口调用**，数据全部来自 `workspace-v2.js` 的 `EXPERIENCES/JOBS`、`workspace.js` 的 `VERSIONS/CAL_EVENTS`、`resume.html` 内联示例与 `data-toast`。
- 原始业务**确实存在的**能力：岗位目录读取、MCP 增量更新、实时搜岗/重匹配（需 AI Key）、简历上传/下载、素材库、事实库 CRUD/核验/导入导出/备份、项目原件、AI 草稿、Word 导出、简历模板。
- 原始业务**不存在的**能力：申请记录、独立简历版本历史、自动投递、Worker 定时任务、OCR。
- 因此：经历库、岗位探索、AI 简历可以真实接入；简历管理只能接入“当前简历/素材”并标注版本历史待开发；申请记录必须保持演示/待开发状态。

## 2. 逐组件映射

### 2.1 经历库 `experience.html`（V2）

| 视觉组件 | 现有数据/行为 | 对应真实业务 | API / 函数 | 接入难度 | 冲突与处理 |
|---|---|---|---|---|---|
| 顶部统计（N 段经历 / 已确认事实 / 材料） | `EXPERIENCES` 常量计数 | 事实库经历、核验事实、证据 | `GET /api/career-profile` | 低 | 字段需聚合：`fact.verification.status` → 已确认 |
| 分组列表 / 类型筛选 / 搜索 | `EXPERIENCES` | 真实经历 | 同上 + 前端过滤 | 低 | `type` 需映射（project/internship/competition/campus…）；年份来自 `period.start` |
| 详情：摘要/贡献/成果 | 常量 `summary/contributions/outcomes` | `experience.brief.*` + 已核验事实 | 同上 | 中 | 无 brief 时由事实文本生成，不编造 |
| 事实表（F-xxx/状态/来源） | 常量 `facts` | `experience.facts` + `evidenceIds` → `evidence` | 同上 | 中 | 证据 label/url/excerpt 映射来源；“待确认”真实呈现 |
| 材料预览 | 常量 `materials[].preview` | `GET /api/career-profile/project-sources?project=` / `export?excerpts=1` | 项目原件 API | 中高 | 原件摘录来自真实 sections；无原件时不显示假预览 |
| 新建/编辑表单保存 | `saveForm()` 只改内存 | `POST /edit`（含 evidence） | 事实库写入 | 中高 | 需 `revision` 乐观并发；事实内容变化会重置为 pending（真实规则） |
| 核验按钮（如果呈现） | 无真实入口 | `POST /review` | 核验 | 中 | 证据不足时后端拒绝，需展示错误 |
| 上传材料 | 演示 | `POST /project-sources/upload`（multipart） | 原件上传 | 中高 | 需浏览器端分节解析（可复用 `src/profile/project-material-readers.mjs`） |

### 2.2 岗位探索 `jobs.html`（V2）

| 视觉组件 | 现有数据/行为 | 对应真实业务 | API / 函数 | 接入难度 | 冲突与处理 |
|---|---|---|---|---|---|
| 岗位列表/搜索/城市/方向/状态 | `JOBS` 常量 | 真实 feed | `GET /api/jobs` + 前端过滤 | 低 | 真实字段 `cities[]/tracks[]/status/eligibility` → 视觉字段映射 |
| 岗位详情：JD/要求/条件 | 常量 `work/requirements/conditions` | `job.jd`、`job.detail.duties/requirements/extras/conditions` | 同上 | 中 | 保留原文；缺失字段不编造 |
| 匹配列表（met/partial/gap） | 常量 `match[]` | `job.detail.match`（字符串数组）、`scores`、`evidence/gaps/resume` | 同上 | 中高 | 无法还原逐项状态时，展示真实匹配分与证据/差距文案，不伪造逐项结论 |
| 来源/核验/时间/链接 | 常量 `sourceNote/verified` | `job.source/url/apply/checked/status/eligibility` | 同上 | 低 | 链接直接使用真实 `url/apply`（HTTPS/mailto 已校验） |
| 收藏 | 内存 `Set` | 原站 fav | `localStorage['career-radar-saved']` | 低 | 与正式站共用同一 key，不跨账号 |
| 记录申请 | toast | **原始不存在** | — | — | 保持“演示/待开发”，不写假数据 |
| 生成简历 | 跳转 `resume.html` | 原站生成器 | `/api/resume-builder/draft` | 高 | 需携带 `job.id` 与会话态；AI Key 门控 |
| 发现/搜索（实时） | 常量/演示 | `POST /api/jobs/discover` | 搜岗 | 高 | **依赖 AI Key 与外网**；未配置时禁用并说明 |
| 重匹配 | 演示 | `POST /api/jobs/rematch` | 重匹配 | 高 | 同上；写全局 feed，需明确确认 |

### 2.3 AI 简历 `resume.html`

| 视觉组件 | 现有数据/行为 | 对应真实业务 | API / 函数 | 接入难度 | 冲突与处理 |
|---|---|---|---|---|---|
| 左栏目标岗位/匹配 | 内联示例 | feed 岗位 | `GET /api/jobs` | 中 | 岗位选择器使用真实数据 |
| 左栏经历素材勾选 | 内联示例 | 素材库 + 已核验事实 | `GET /api/resume` | 中 | 只列出可用素材（有简介或已核验事实） |
| 中央 A4 文档 | 硬编码示例简历 | 姓名/联系方式/目标/草稿 sections | `/api/resume-builder/draft` | 高 | 无 Key 时不可生成；需空态与错误提示 |
| 右侧 AI 建议 | 本地建议状态 | 草稿 citations / focus | `/draft` 返回 | 高 | 真实引用渲染；不再展示固定建议 |
| 接受/拒绝/撤销 | 仅 DOM | 原站无“建议”持久化 | — | — | 改为“编辑草稿文本”（原站支持本地编辑） |
| 保存草稿 | toast | 原站草稿仅内存；素材/组合可保存 | `/api/resume` `selection` | 中 | 不伪称服务端草稿；导出前确认 |
| 保存版本 | toast | **原始不存在** | — | — | 标注待开发 |
| 导出 Word | toast | `/api/resume-builder/export` | 真实导出 | 中 | 需事实核对勾选与 revision |
| 上传/替换 PDF | 无 | `/api/resume` `action=resume` | 真实 | 低 | 可直接复用 |

### 2.4 简历管理 `versions.html`

| 视觉组件 | 现有数据/行为 | 对应真实业务 | 接入方案 | 状态 |
|---|---|---|---|---|
| 文档库/版本卡片 | `VERSIONS` 常量 | 仅“当前简历 + 素材组合”；无版本快照 | 可展示当前 PDF/最近导出记录（若前端本地记录） | **部分可接** |
| 版本对比 | 常量差异 | 无接口 | 必须新增后端版本快照契约 | **原始不存在 → 待开发** |
| 导出/复制/投递 | toast | 导出存在；投递绑定不存在 | 导出可接；投递标注待开发 | **部分** |

### 2.5 申请记录 `applications.html`

| 视觉组件 | 现有数据/行为 | 对应真实业务 | 结论 |
|---|---|---|---|
| 日历/待办/申请档案 | `CAL_EVENTS` + 内联 | 无 `/api/applications`、无存储 | **原始不存在**：保持演示并显著标注；提供建议契约（见 §5） |
| “记录申请” | toast | 无 | 不得伪装真实 |

### 2.6 首页 `index.html`（视觉页）与共享

| 组件 | 现状 | 接入方式 |
|---|---|---|
| 六页导航/页脚 | 纯链接 | 部署到新入口后保持相对路径 |
| 五项能力画廊 | 静态截图 | 已更新为最终功能页截图，无需业务接口 |
| 首页 CTA | 链接到功能页 | 新入口下改为真实功能页 |
| 共享 `site.css/site.js` | 无业务 | 保持 |

## 3. 接入架构方案（需确认）

### 方案 A（推荐）：Worker 增量路由 `/app/*`

- 保留 `GET /` 原正式页面与全部现有 API/数据契约不变。
- `build.mjs` 增加一步：把 `design-lab/site-mvp` 的**运行所需文件**（六页 HTML、shared CSS/JS、首页/行业/岗位图片）打包成 `dist/server/moowork-app.mjs` 资源表（文本/base64）。
- `src/server/worker.mjs` 增加只读路由：`GET /app`、`GET /app/*` → 从资源表返回对应文件；同源，现有 API 无需 CORS/身份改动。
- 本地真实业务入口：`preview-career-profile.mjs 18778` → `http://127.0.0.1:18778/app/`。
- 最终部署入口：同一 Worker 的 `/app/`；原 `/` 保留为回退。
- 影响面：`build.mjs`、`src/server/worker.mjs` 仅新增分支；不改 API、不改 R2 结构、不改现有前端。风险：Worker 包体增大（需只打包运行所需资源，排除 preview/归档）。
- **未执行，等待确认。**

### 方案 B（不推荐）：独立静态服务器 + API 代理

- 只能作为本地演示；生产无法获得 Sites 注入身份，CORS/鉴权需另建，偏离正式入口。

### 方案 C（不推荐）：直接用设计页替换旧版工作台页面

- 违反“不得覆盖正式业务页面”，且会丢失现有工作台，风险最高。

## 4. 分阶段实施计划

| 阶段 | 范围 | 验收 | 状态 |
|---|---|---|---|
| P0（本轮已完成） | 业务审计、基线实跑、映射 | 清单/映射/回归报告 + 本地真实读写证据 | **完成** |
| P1 | 方案 A 路由与资源打包；共享 API 客户端；经历库真实读取 + 编辑/核验；岗位真实读取/筛选/详情/收藏 | 真实 API 驱动、刷新后保留、明确空态/错误 | 待确认 |
| P2 | 岗位 discover/rematch（AI Key 门控与确认）；AI 简历真实素材/草稿/编辑/Word 导出；PDF 上传 | 真实 AI 两组输入验证 + 导出可打开 | 依赖 Key |
| P3 | 版本管理/申请记录契约开发 | 新 API + 存储 + 测试 | 原始不存在，需产品确认 |

## 5. 待开发能力的建议契约（不实现）

- `GET/POST /api/applications`：`{id, jobId, company, title, status, appliedAt, events[], resumeVersionId}`，用户级隔离，ETag。
- `GET/POST /api/resume-versions`：快照 `{id, jobId, profileRevision, sections, docxKey, createdAt}`，只读历史、不可变。
- 投递绑定：申请记录引用版本快照 ID；导出时生成不可变快照。
- 上述均需产品与业务负责人确认后再开发，不在本轮伪造。

## 6. 接入时不得改变

- 首页六段视觉、功能页五套视觉、`layout-guard.css`、摄影资产与画廊构图。
- 现有 Worker API 契约、R2 key、事实库 schema、权限与 revision 规则。
- 旧版工作台页面与 main 分支。
