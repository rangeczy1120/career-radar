# INTEGRATION_HANDOFF — MOOWORK 统一集成 STEP 03（视觉合并完成）

> 日期：2026-12-10
> 状态：**首页 + 五个功能页视觉已合并、验证并提交。正式业务代码未改动。**
> 下一阶段：五个设计页连接正式业务（本阶段未开始）。

## 0. 集成分支状态

| 项 | 值 |
|---|---|
| 集成工作树 | `/Users/sansy/Desktop/career-radar-integration` |
| 分支 | `feat/moowork-integrated-ui` |
| 视觉合并 Commit | `f246239`（merge，父提交 `40fec71` + `ed8ae53`） |
| 画廊截图刷新 Commit | `92212be` |
| 本交接文档 Commit | 见 `git log --oneline -1`（`integrated-visual-20261210` 指向它） |
| 恢复 Tag | `integrated-visual-20261210` |
| 父仓库 | `/Users/sansy/Desktop/career-radar`（linked worktree） |
| 未 push、未合并 main、未部署 | 是 |

原有分支与冻结 Tag 均保留，未删除、未改写：`feat/moowork-visual-mvp` / `home-final-visual-20261210`（`40fec71`）、`feat/moowork-workspace-ui` / `workspace-final-visual-20261210`（`ed8ae53`）。

## 1. 合并结果与版本来源

- 在 `feat/moowork-integrated-ui`（基线 `40fec71`，首页冻结）上执行
  `git merge --no-ff ed8ae531c85b4b2c42e94f576f0e5e6a16f287db`。
- 使用**冻结 Commit 哈希**而非分支名，确保被合并内容不随分支漂移。
- 合并提交 `f246239`：父 1 `40fec71`（首页最终视觉），父 2 `ed8ae53`（功能页最终视觉）。
- 共同分叉点 `3ea942d`；两侧自该点起改动文件集合**交集为空**，实际合并无冲突。
- 原首页工作树 22 个未跟踪历史 Design Lab 文件未被触碰，也未进入本次集成。

## 2. 修改文件清单

### 合并带入（33 文件，全部在 `design-lab/site-mvp/`）

- 五页 HTML：`applications.html`、`experience.html`、`jobs.html`、`resume.html`、`versions.html`
- 共享样式/脚本：`shared/workspace.css`、`shared/workspace.js`、`shared/workspace-v2.css`、`shared/workspace-v2.js`、`shared/layout-guard.css`、`shared/LUCIDE_LICENSE.txt`
- 文档与证据：`BUSINESS_BINDINGS.md`、`MERGE_HANDOFF.md`、`preview-workspace/**`（截图 + `recordings/window-scroll-1024x600.mp4`）

### 合并后修复（`92212be`，6 文件）

- `design-lab/site-mvp/index.html`：5 处画廊预览图 `src` 改为新截图（构图、拖拽、文字未改）
- 新增 `assets/work/latest-{experience,jobs,resume,versions,applications}-20261210.jpg`（1600×1000，由最终功能页实际渲染截取；旧 `latest-*.jpg` 原样保留）

### 本阶段交付证据（随交接文档提交）

- `design-lab/site-mvp/preview-integration/`
  - `integrated-walkthrough-1280x800.mp4`：真实 Playwright Chromium 录屏（25fps，37.8s；首页全滚动 → 五功能页 → 390×844 缩放）
  - `home-*.png`：首页首屏、行业段、转盘 01/03/05、图书馆段、画廊（含拖拽后）、移动端
  - `fresh-*-1600.png`：五功能页最终桌面截图（画廊截图来源）
  - `responsive-*-{1024x600,390x844}-bottom.png`：功能页底部可达性证据（10 张）
  - `webkit-*.png`：Playwright WebKit 渲染截图（非 Safari.app）
- 注意：`dist/`、`node_modules/` 均被 `.gitignore` 忽略，未提交。

## 3. 冲突与处理

- 文本冲突：**无**。`git merge --no-ff` 由 `ort` 策略一次成功。
- CSS 跨页污染：未发现。首页仅加载 `site.css + home.css + home.js + fluid.js`；五个功能页仅加载 `site.css + workspace(.v2).css/js + layout-guard.css`，两套互不加载。`shared/site.css` / `site.js` 未被任一分支修改。
- 实际运行时复核：六页控制台 0 error / 0 warning，0 失败资源请求。

## 4. 正式业务源码完整性（对照 `e13bac2`）

逐字节一致（`git diff` 为空）：

| 文件 | 结果 |
|---|---|
| `app.js` | 一致 |
| `index.html`（根目录正式页） | 一致 |
| `style.css` | 一致 |
| `build.mjs` | 一致 |
| `worker.mjs` | 一致 |
| `package.json` / `package-lock.json` | 一致 |

- 本次合并及修复的改动全部位于 `design-lab/**`。
- 构建产物 `dist/` 为生成物，不进入版本库。
- 五个设计页仍是演示原型（Mock 示例数据），**未连接正式业务**，本阶段未做业务接入。

## 5. 页面预览地址

预览服务按任务要求使用 `scripts/preview-server.py`。**端口偏差说明：**

- 4176 已被无关项目占用（PID 43319，`python3 -m http.server 4176`，cwd `/Users/sansy/Desktop/MOOWORK_开发交接/reference-mossline`）。经用户确认不改动该进程，改用 **4177**。
- 4175 仍被无关进程占用（PID 81360），按指示未终止。

当前地址（服务运行中）：

- 首页：http://127.0.0.1:4177/design-lab/site-mvp/
- 经历库：http://127.0.0.1:4177/design-lab/site-mvp/experience.html
- 岗位探索：http://127.0.0.1:4177/design-lab/site-mvp/jobs.html
- AI 简历：http://127.0.0.1:4177/design-lab/site-mvp/resume.html
- 简历管理：http://127.0.0.1:4177/design-lab/site-mvp/versions.html
- 申请记录：http://127.0.0.1:4177/design-lab/site-mvp/applications.html

启动命令：

```bash
cd /Users/sansy/Desktop/career-radar-integration
python3 scripts/preview-server.py --port 4177 --root /Users/sansy/Desktop/career-radar-integration
```

## 6. 构建与 Smoke 测试（真实结果）

| 命令 | 结果 |
|---|---|
| `node build.mjs dist/offline.html` | **通过**，exit 0；产出 `dist/offline.html`（689 KB）与 `dist/server/**` |
| `node scripts/smoke-local.mjs` | **PASS**，exit 0 |
| `node scripts/smoke-career-profile.mjs` | **PASS**，exit 0 |
| `node scripts/smoke-job-discovery.mjs` | **PASS**，exit 0 |

说明：

- 集成工作树本身无 `node_modules`，构建时临时符号链接了同仓库主工作树的 `node_modules`（lock 一致），验证后已删除。
- 三个 smoke 脚本均使用内存 Mock Bucket，DeepSeek 为 Mock/合成凭据，未调用生产写入接口，未产生外部副作用。
- **不将构建通过或 Smoke 通过等同于真实 AI 业务已验证。**

## 7. 视觉与响应式回归（实际结果）

### 首页（Playwright Chromium，1440×900 为主）

- 首屏巨型 MOOWORK 字标完整、无裁切；推页动画正常。
- 五个行业转盘完整（5 张卡片），箭头切换 03→05→01 正常，摄影底图与动态环境色正常。
- 图书馆段文字浮现正常；结尾公路段文字动画**可重复播放**（实测：进入显示 → 离开复位 opacity 0 / translateY 130px → 再次进入重播）。
- 五项功能拖拽画廊：实测拖动后轨道位移 `-1590px`、进度点切到 03/05，交互正常。
- 5 种视口（1440×900 / 1280×720 / 1024×600 / 768×1024 / 390×844）均无横向溢出，均可滚动到结尾 CTA 与页脚。

### 五个功能页（Chromium + Playwright WebKit）

- Chromium：5 页 × 5 视口 = 25 组全部通过（`hOverflow=0`、可到底、页脚/最后内容可见）。
- Playwright WebKit：5 页 × 5 视口 + 首页 = **30 组全部通过**（0 控制台错误、无横向溢出、底部可达）。
- 动态缩放（同页内 1440→1280→1024→768→390）后页面底部内容与操作仍完整可访问；`layout-guard.css` 生效。
- 导航实测：首页可进入全部五页；五页可互切；可返回首页；`history.back/forward` 与刷新后标题、导航（6 项）均正确；无失效入口、无旧原型链接、无错误资源路径。
- 页脚导航在各页均指向有效页面。

### 画廊截图一致性（任务第六节）

- 对照最终功能页确认：旧 `latest-*.jpg` 与 `ed8ae53` 的实际渲染存在可见差异（内容边距、页面宽度、简历页细节），判定为过时。
- 已用最终页实际截图替换，采用**新文件名**，旧文件保留；未改画廊构图、拖拽与摄影。

## 8. 尚未验证 / 已知限制

1. **真实 Safari.app 未验证。** 以上 WebKit 结论来自 Playwright WebKit（WebKit 引擎），不等同于 macOS Safari.app 实机测试。
2. 外部依赖 GSAP 走 CDN；离线环境动画不可用（设计页原有行为）。
3. 字体未打包，依赖系统字体回退（不同机器字形可能略有差异）。
4. 五个设计页未接正式业务；所有界面数据均为示例/Mock，不代表真实业务结果。
5. 端口 4176 仍被无关项目占用、4175 仍被旧预览占用；集成预览暂用 4177。

## 9. 下一阶段建议

1. 将首页与五个功能页接入正式业务（`worker.mjs` / `app.js` 的既有接口），保持 `BUSINESS_BINDINGS.md` 的绑定契约。
2. 业务接入前在真实 Safari.app 与移动端真机补充一轮验收。
3. 若功能页视觉再变更，同步重拍 `assets/work/latest-*-20261210.jpg` 并更新缓存参数。

---

# STEP 04（2026-12-10）：真实业务审计与原始能力基线

> 状态：**审计、映射与原始业务基线实跑完成；新版 UI 尚未开始接口接入。**
> 业务文件仍与 `e13bac2` 逐字节一致；视觉恢复点 `integrated-visual-20261210` 未移动。

## 10. 本轮新增文档

| 文档 | 内容 |
|---|---|
| `BUSINESS_FUNCTION_INVENTORY.md` | 原始功能清单：入口、源码、数据、接口、环境依赖、实际结果 |
| `UI_BUSINESS_MAP.md` | 五页每个视觉组件 → 真实 API/数据/难度/冲突；接入架构方案与分阶段计划 |
| `BUSINESS_REGRESSION_REPORT.md` | 真实/Mock/未验证/不存在的逐项回归矩阵与证据 |

## 11. 基线运行与实测结果

- 本地真实业务入口：`node scripts/preview-career-profile.mjs 18778 /tmp/moowork-step04-data`（端口 18778；18777 属于其他工作树，未触碰）。
- 干净实例：18779（`/tmp/moowork-export-data`）。
- **真实通过**：岗位目录读取（3 条种子）、事实库建库/编辑/核验/导出、素材写入、PDF 上传/下载（逐字节一致）、重启后持久化、MCP 读岗位、模板上传、Word 导出（合法 DOCX）。
- **Mock 通过**：三个既有 smoke；AI 草稿（预览器演示 Key）。
- **因环境限制未验证**：真实 DeepSeek 生成、实时联网搜岗、重匹配（`DEEPSEEK_API_KEY` 与搜索 Key 均未配置）。
- **原始不存在**：申请记录、独立简历版本历史、自动投递、Worker 定时任务。

## 12. 待确认事项（未擅自实施）

1. **接入架构**：建议在 `build.mjs` 打包新 UI 运行资源、`worker.mjs` 增加只读 `/app/*` 路由，保留 `/` 与全部现有 API；影响面仅新增分支。方案对比见 `UI_BUSINESS_MAP.md` §3。
2. **真实 AI 验证**：需提供 `DEEPSEEK_API_KEY`（可放被忽略的 `.env` 或网页端保存个人 Key）；建议同时提供搜索 Key。
3. **申请记录/版本历史**：原始业务无接口，需产品确认新契约后再开发，不在本轮伪造。

## 13. 安全声明

- 未修改 main、未 push、未部署、未写入生产数据；测试仅使用 `/tmp` 隔离目录与合成数据。
- 未发送真实岗位申请，未输出任何 Key/令牌。

---

# STEP 04 调整（2026-12-10）：停止业务接入，完成视觉交付

> 任务定位变更：艺术负责人只负责视觉设计、视觉代码合并与设计资产交付；业务接入由其他团队负责。
> 视觉交付基准保持 `f96f508` / `integrated-visual-20261210`，业务文件保持 `e13bac2`。

## 14. 分支与隔离

| 分支 | 用途 | 状态 |
|---|---|---|
| `deliver/moowork-visual-delivery-20261210` | **最终视觉交付分支** | 基于 `f96f508` + 业务审计文档；仅视觉与交付资料 |
| `feat/moowork-integrated-ui` | 集成过程分支 | 停在 `f81f7f7`（视觉 + 审计文档） |
| `experiment/moowork-business-integration` | 业务接入实验（`0162980`） | **未完成、未验收、不合并**；含 `/app` 路由、`business-adapter.js`、经历/岗位读取实验 |
| Tag `integrated-visual-20261210` | 视觉恢复点 | `f96f508`，未移动 |

- 未使用 `git reset --hard`/`git clean`；实验代码通过独立分支保留。
- 已停止业务预览进程（18778/18779）；视觉预览使用 4177。
- 根目录正式业务文件与 `e13bac2` 逐字节一致；未覆盖正式页面。

## 15. 本轮交付物

| 交付物 | 路径 |
|---|---|
| 设计规范（世界观/Token/动效/边界） | `design-lab/site-mvp/DESIGN_SPEC_20261210.md` |
| 视觉交付包 README | `design-lab/site-mvp/README.md` |
| 业务绑定清单 | `design-lab/site-mvp/BUSINESS_BINDINGS.md` + `UI_BUSINESS_MAP.md` |
| 业务团队交接说明 | `design-lab/site-mvp/BUSINESS_HANDOFF.md` |
| PR 描述草稿 | `design-lab/site-mvp/PULL_REQUEST_VISUAL_DELIVERY.md` |
| Design Kit | `design-lab/site-mvp/design-kit/MOOWORK-Design-Kit-20261210.zip` + `.sha256` |
| 回归证据 | `design-lab/site-mvp/preview-integration/` |

## 16. 最终视觉回归结果

- 六页 × 五视口（1440×900 / 1280×720 / 1024×600 / 768×1024 / 390×844）：无横向溢出、可到底、0 控制台错误。
- 导航六页互链、刷新/前进/后退正常；首页转盘/画廊/结尾动画正常。
- Playwright WebKit 30 组通过（非 Safari.app 实机）。
- 基线构建 `node build.mjs dist/offline.html` 通过；三个 smoke 通过（Mock）。
- 业务实验产物未进入交付分支；`dist/server/moowork-app.mjs` 已随重建清理。

## 17. 明确未完成（由业务团队接手）

- 五个功能页仍为视觉原型；全部数据为示例，无真实 API 调用。
- 申请记录、简历版本历史在原始业务中不存在，需新契约。
- 真实 AI 生成/实时搜岗未验证（缺 Key/外网配置）；真实 Safari.app 未验证。
- 未 push、未创建远程 PR、未合并 main、未部署。
