# 功能页合并交接与冻结说明（2026-12-10）

> 工作树：`<workspace-worktree>`
> 分支：`feat/moowork-workspace-ui`
> 基线 Commit：`3ea942d`
> 冻结恢复点：**tag `workspace-final-visual-20261210`**
> 业务绑定现状：见 [BUSINESS_BINDINGS.md](BUSINESS_BINDINGS.md)
> 预览证据：`preview-workspace/`（含录屏与适配截图）

## 1. 冻结范围

- 五个功能页整体视觉已确认；本轮停止视觉探索，不再改布局、摄影、字体或组件。
- 经历库、岗位探索为内容优先 V2；AI 简历、简历管理、申请记录保留已确认的上一版视觉。
- 本轮只增加窗口适配守卫、缓存版本参数、业务审计与交接文件。
- 冻结后如无新指令，不再修改视觉；后续只做 bugfix 或正式业务绑定。

## 2. 入口文件与依赖

| 页面 | 入口 | CSS | JS |
|---|---|---|---|
| 经历库 | `experience.html` | `site.css`、`workspace-v2.css`、`layout-guard.css` | `workspace-v2.js` |
| 岗位探索 | `jobs.html` | 同上 | `workspace-v2.js` |
| AI 简历 | `resume.html` | `site.css`、`workspace.css`、`layout-guard.css` | `site.js`、`workspace.js` |
| 简历管理 | `versions.html` | 同上 | `site.js`、`workspace.js` |
| 申请记录 | `applications.html` | 同上 | `site.js`、`workspace.js` |

- 共享导航、品牌头、页脚基础来自 `shared/site.css`；V2 两页不加载 `site.js`，使用 `workspace-v2.js` 自带 toast/导航激活；旧三页使用 `site.js`。
- 所有五页在共享 CSS/JS URL 后带 `?v=20261210f`，用于避免旧缓存布局/脚本。合并或再次修改时请同步更新版本参数。
- 无新增 npm 依赖、无构建脚本变更、无外部字体；Lucide 图标以 inline SVG path 使用，许可见 `shared/LUCIDE_LICENSE.txt`。
- 图片仅引用既有 `assets/industry/technology.webp`（CC0，岗位发现行业示意）；未新增图片文件。

## 3. 首页与共享文件边界

**未修改**：

- `design-lab/site-mvp/index.html`
- `shared/home.css`、`shared/home.js`、`shared/fluid.js`
- `prototypes/`、旧 `preview/` 探索档案（已从交付树移除，仅保留 Git 历史；最终首页证据保留在 `preview/final-20261210/`）
- `src/legacy/app.js`、`src/legacy/style.css`、`index.html`、Worker、API、数据库、`package*.json`

**共享文件风险**：

| 文件 | 状态 | 合并注意 |
|---|---|---|
| `shared/site.css` | 本轮未修改，但首页与五页共用 | 若首页分支改 Token/导航/基础样式，需 rebase 后复核五页 |
| `shared/site.js` | 本轮未修改；旧三页使用 | 若首页分支改导航/tab/toast，需复核旧三页 |
| 五个功能页 HTML 的内联 header/nav/footer | 功能页自有 | 若首页统一修改导航链接/文案，需同步五页，避免各页导航不一致 |
| `shared/workspace.css` / `workspace.js` | 功能页自有（旧三页） | 不与首页冲突；合并时确认旧三页仍加载 |
| `shared/workspace-v2.css` / `workspace-v2.js` / `layout-guard.css` / `LUCIDE_LICENSE.txt` | 新增，功能页自有 | 首页分支通常不涉及 |
| `assets/industry/technology.webp` | 仅只读引用 | 不覆盖原文件 |
| `preview-workspace/` | 新增，功能页证据 | 首页分支不涉及 |

## 4. 本轮窗口适配变更

- 新增 `shared/layout-guard.css`，五页加载：
  - 根滚动 `overflow-y:auto`、`scroll-behavior:auto`；不建立 body 第二滚动容器。
  - 短视口（≤760px 高）移除旧 resume/versions 的装饰性 `min-height`，减少底部不可达风险。
  - 版本比较固定栏出现时，`body.compare-active` 预留 96px；不再遮盖页脚。
- 共享 CSS/JS 加 `?v=20261210f`，避免旧缓存。
- 实测 1440×900、1280×720、1024×600、768×1024、390×844，以及 1024×500 / 1280×600 补充短窗：五页均可滚动至完整底部，页脚/最后操作可见，无横向溢出，无双重滚动。
- 实时拖动窗口在以上尺寸间切换，无需刷新，布局与滚动高度更新。
- 录屏：`preview-workspace/recordings/window-scroll-1024x600.mp4`；适配截图：`preview-workspace/adaptation/`。

## 5. 业务绑定摘要

- 五个设计页 **均未连接正式业务**；所有数据为硬编码示例，所有保存/上传/导出/申请为本地内存或 toast。
- 正式业务侧存在 Worker/R2/AI 接口（岗位、事实库、简历、简历生成）；但设计页没有加载`src/legacy/app.js`/modules，也没有发起 fetch。
- 未找到 `/api/applications` 与独立版本历史接口；申请记录、版本库需 B 确认或新增契约。
- 完整逐页清单、Mock/未实现能力、可迁移组件：见 [BUSINESS_BINDINGS.md](BUSINESS_BINDINGS.md)。

## 6. 后续迁移到正式业务页面的视觉组件

- 经历库：V2 分组列表、文档式详情、事实表、材料预览、编辑表单；映射到事实库/项目材料接口。
- 岗位探索：发现/搜索双模式、紧凑列表、完整 JD、逐项匹配；映射到 `/api/jobs*` 与来源核验。
- AI 简历：三栏工作台、中央 A4、AI 建议/事实依据；映射到 `/api/resume*`、`resume-builder` 与 AI 配置。
- 简历管理：文档库、版本比较、导出入口；需独立版本快照接口。
- 申请记录：日历、近期行动、申请档案；需申请事件/跟踪接口。
- 共享：导航/页脚、布局守卫、Lucide 图标 sprite、字体层级、状态标签。

## 7. 恢复与合并

### 恢复冻结版本

```bash
cd <workspace-worktree>
git fetch --tags
git show-ref --tags | grep workspace-final-visual-20261210
# 只查看：
git switch --detach workspace-final-visual-20261210
# 或基于冻结点开恢复分支（不破坏当前分支）：
git switch -c restore-workspace-final workspace-final-visual-20261210
```

- 不使用 `git reset --hard`、`git clean -fd` 或强制推送来“恢复”。
- 冻结点包含五页、共享功能页模块、布局守卫、许可证、预览/录屏/审计/交接文件。

### 合并顺序（需两位负责人确认）

1. 在功能页分支 `git fetch fork`；rebase 到最新 `feat/moowork-visual-mvp`。
2. 解决共享文件（重点 `shared/site.css`、`shared/site.js`、五页内联导航）冲突；保留首页现有设计与五页功能视觉。
3. 双端预览：首页 4173、功能页 4174；复核首页五段与五页。
4. 运行构建与 smoke：
   ```bash
   node build.mjs dist/offline.html
   node scripts/smoke-local.mjs
   node scripts/smoke-career-profile.mjs
   node scripts/smoke-job-discovery.mjs
   ```
5. 更新 draft PR #7；**不直接推 main、不合并 PR、不部署生产**。
6. 推送 fork（如已获授权）：`git push -u fork feat/moowork-workspace-ui`；本轮不自动执行。

## 8. 验收证据索引

- 视觉：`preview-workspace/experience-v2-*.png`、`jobs-v2-*.png`
- 窗口适配：`preview-workspace/adaptation/*.png`
- 录屏：`preview-workspace/recordings/window-scroll-1024x600.mp4`
- 业务审计：`BUSINESS_BINDINGS.md`
- 预览说明：`preview-workspace/README.md`
- 交接：`~/Desktop/MOOWORK_开发交接/HANDOFF_WORKSPACE.md`
