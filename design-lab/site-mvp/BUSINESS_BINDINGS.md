# 功能页业务绑定清单（2026-12-10）

> **交付定位：** 本文件随 2026-12-10 视觉交付提交，供业务团队接入使用。五页均为视觉原型；
> 真实接口、AI、申请与版本历史不在本次交付范围。团队交接见 [BUSINESS_HANDOFF.md](BUSINESS_HANDOFF.md)，
> 组件级映射见 `docs/business/UI_BUSINESS_MAP.md`。
>
> 范围：`design-lab/site-mvp/` 下的五个功能页。
> 方法：逐文件检查数据常量、事件监听、网络请求、存储调用与接口引用；不是根据按钮或截图推断。
> 结论先行：**五个设计页均未连接正式业务。** 所有数据为文件内示例数据；所有保存/上传/导出/申请均为本地演示或 toast。正式业务代码（Worker、R2、AI、根目录 app.js/modules）没有被这些页面引用。

## 1. 审计方法

执行并核对：

```bash
grep -RInE "fetch\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|new WebSocket|EventSource|navigator\.sendBeacon" \
  design-lab/site-mvp --include='*.js' --include='*.html'
```

结果：**无匹配**。五个设计页没有网络请求，也没有 localStorage/sessionStorage/IndexedDB/WebSocket/EventSource 调用。

同时核对：

- 五个页面只加载 `shared/site.css`、`shared/workspace*.css`、`shared/layout-guard.css` 与 `shared/site.js`、`shared/workspace*.js`。
- 没有加载`src/legacy/app.js`、`src/profile/career-profile-ui.js`、`src/jobs/job-discovery.mjs`、`src/resume/resume-ui.js`、`src/resume/resume-builder-ui.js` 或 Worker。
- 所有业务数据来自 HTML 内联文本或 JS 常量；所有写操作只修改页面内存。

## 2. 逐页绑定状态

状态说明：

- **真实接口已连接**：实际调用正式 API 并读写业务数据。
- **仅模拟数据**：数据硬编码在页面/JS 中。
- **仅视觉**：只呈现样式，无实际逻辑。
- **前端交互未接接口**：有真实前端状态变化，但不持久化、不调用 API。
- **尚未实现**：业务能力不存在。

| 页面 | 当前实际状态 | 数据来源 | 网络 / 存储 | 前端交互 | 正式接口绑定 |
|---|---|---|---|---|---|
| 经历库 | 仅模拟数据 + 前端交互未接接口 | `workspace-v2.js` 的 `EXPERIENCES` 常量；材料预览文本 | 无请求；无存储；新建/编辑只写入内存数组 | 列表选择、搜索/类型筛选、列表/画廊、详情、材料预览、新建/编辑（保存后刷新即丢失） | **未连接** |
| 岗位探索 | 仅模拟数据 + 前端交互未接接口 | `workspace-v2.js` 的 `JOBS` 常量；匹配行数组 | 无请求；收藏保存在内存 `Set`；刷新丢失 | 发现/搜索、筛选、JD 详情、收藏、匹配计数、演示 toast | **未连接** |
| AI 简历 | 仅视觉 + 前端交互未接接口 | `resume.html` 硬编码示例简历 + `workspace.js` 的本地建议状态 | 无请求；无存储 | 接受/拒绝/撤销建议、行内插入、模板切换、素材勾选、侧栏折叠；保存/导出均为 toast | **未连接** |
| 简历管理 | 仅模拟数据 + 前端交互未接接口 | `workspace.js` 的 `VERSIONS` + `versions.html` 内联文档模板 | 无请求；无存储 | 搜索/筛选、展台查看、选择两版、比较弹窗；复制/导出/投递 toast | **未连接** |
| 申请记录 | 仅模拟数据 + 前端交互未接接口 | `workspace.js` 的 `CAL_EVENTS` + `applications.html` 内联档案 | 无请求；无存储 | 日期选择、待办勾选、档案展开、演示 toast | **未连接** |

## 3. 代码证据

### 经历库 / 岗位探索（V2）

- 数据常量：`shared/workspace-v2.js` 中 `EXPERIENCES`、`JOBS`。
- 事件：筛选按钮、搜索输入、列表选择、材料查看、编辑/保存、岗位模式、岗位选择、收藏、返回。
- 写操作：`saveForm()` 只修改 `EXPERIENCES` 数组；`saved` 是内存 `Set`；没有调用 API、没有 localStorage。
- 材料“打开原文”和岗位“查看来源”是 `data-toast`，只显示演示提示。
- 岗位“记录申请”是 toast；没有写申请记录。
- 岗位“生成简历”只是链接到 `resume.html`，不携带真实 JD 数据。

### AI 简历 / 简历管理 / 申请记录（上一轮页面）

- `shared/workspace.js`：
  - `initResume()`：建议接受/拒绝/撤销、行内插入、模板、素材勾选、侧栏折叠；只修改 DOM/内存。
  - `initVersions()`：`VERSIONS` 常量、筛选、比较弹窗；不保存、不下载。
  - `initApplications()`：`CAL_EVENTS` 常量、日历、待办、档案展开；不写申请。
- `shared/site.js`：导航 active、tabs、选择、toast、reveal；无网络与存储。
- 所有“保存/导出/上传/投递/记录”均为 `data-toast` 演示；没有对应的请求。

## 4. 正式业务侧现状（仅记录，未修改）

正式业务在 `src/`，不在设计页内。设计页没有引用以下文件。

### 已存在的接口/模块

- `src/server/worker.mjs` 路由：
  - `GET /api/jobs`
  - `POST /api/jobs/discover`、`/api/jobs/rematch`、`/api/jobs/remove`
  - `GET/PUT /api/resume`、`GET /api/resume/file`
  - `GET/POST /api/career-profile` 及子路由（事实、导出、项目原文、上传等）
  - `GET/POST /api/resume-builder`、`/sample`、`/upload`、`/remove`、`/settings/deepseek`、`/draft`、`/export`
  - `GET /project-assets/*`、`POST /mcp`
- 旧版前端确实调用这些接口：`src/legacy/app.js`（`/api/jobs`、`/api/jobs/discover`、`/api/jobs/rematch`、`/api/career-profile`）、`src/profile/career-profile-ui.js`、`src/profile/project-materials-ui.js`（项目资料上传）、`src/resume/resume-ui.js`（`/api/resume`、`/api/resume/file`）、`src/resume/resume-builder-ui.js`。
- `src/legacy/app.js` 使用 `localStorage` 保存岗位收藏（`career-radar-saved`）；设计页的收藏没有使用它。
- 后端持久化：Sites Worker + R2 JSON 对象；无 D1/SQL；AI 使用账号/站点 DeepSeek 设置；Word 导出；MCP 读写岗位。

### 未找到的正式接口

- **申请记录**：`src/server/worker.mjs` 未发现 `/api/applications` 或等价申请跟踪路由。`src/legacy/app.js` 中的 “apply/application” 是投递链接文案，不是申请跟踪数据。因此申请记录页没有可绑定的现成接口。
- **独立简历版本历史**：未发现 `/api/versions` 或独立快照历史路由；`resume-builder` 有模板/组合保存，`resume-sync` 处理上传简历快照，但不等同于设计页的“版本库 + 对比 + 投递绑定”。需 B 确认或新增契约。
- **岗位申请/投递写入**：设计页“记录申请”没有后端；正式侧也未见申请事件写接口。
- **真实来源抓取**：设计页的来源与核验字段为示例文案；正式岗位来源由 Worker/服务端提供。

### 不得改动

本轮没有修改 Worker、R2、数据库、岗位数据、AI 接口、根目录 app.js/modules 或其他成员代码。

## 5. 后续绑定建议（不改代码，仅交接）

| 页面/视觉组件 | 目标业务能力 | 可能的现有接口 | 仍需补齐 |
|---|---|---|---|
| 经历库：列表/详情/事实表/材料预览/编辑表单 | 事实库读取、项目材料上传与原文、事实核验 | `/api/career-profile*`、`/api/career-profile/project-sources/upload` | 身份鉴权、稳定事实/材料 ID、上传解析、核验事件、编辑冲突/revision、审计历史 |
| 岗位探索：发现/搜索/JD/匹配 | 岗位集合、来源、搜索、匹配、收藏 | `GET /api/jobs`、`/api/jobs/discover`、`/api/jobs/rematch`、`/api/jobs/remove`、MCP | 真实来源 URL/核验字段映射、真实匹配计算依据、收藏账号同步、申请入口 |
| AI 简历：中央文档/建议/素材 | 生成草稿、局部编辑、导出、AI 审阅 | `/api/resume`、`/api/resume/file`、`/api/resume-builder/draft`、`/export`、`/settings/deepseek` | 事实/素材输入契约、AI 建议与引用关联、保存/撤销的后端状态、版本生成 |
| 简历管理：文档库/比较 | 独立版本快照、快照对比、导出 | `resume-builder` 组合/模板（部分） | 独立版本历史接口、快照字段、投递绑定、真实差异 |
| 申请记录：日历/档案 | 申请与事件 CRUD、提醒、简历版本绑定 | 未找到 | 新建申请/事件接口、状态机、日历同步、沟通记录、权限 |
| 共享导航/页脚 | 路由与身份 | 根目录页面路由 | 接入正式路由时保持视觉组件不变 |

## 6. 明确区分

- **已经连接真实业务的组件**：这五个设计页中 **没有**。
- **仅使用模拟数据的组件**：五页全部内容。
- **仅有视觉效果的组件**：装饰性状态、演示 toast。
- **已实现前端交互但尚未连接真实接口**：经历新增/编辑、岗位筛选/收藏、简历建议/模板、版本比较、申请日历/待办。
- **尚未实现的业务能力**：持久化、鉴权、文件上传与解析、事实核验审计、真实岗位来源/匹配、AI 调用、Word 导出、独立版本快照、申请事件跟踪、日历同步。

> 本清单是现状审计，不是“已完成”声明；正式绑定需由业务负责人确认接口与数据契约后再做。
