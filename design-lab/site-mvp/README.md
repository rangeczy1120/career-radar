# MOOWORK 正式站前端 · 编辑摄影 × 职业平台

**当前位置（2026-12-29 更新）。** 本目录是 MOOWORK 的**正式前端**：首页六段场景 + 经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录（五大工作台）。
自 PR #8 起已接入真实业务接口与账号体系，PR #32 起包含 Word 实景预览、AI 对话改简历、哞工向导等；当前由 `scripts/preview-career-profile.mjs` 通过 `/app/` 提供服务，在线体验地址与完整启动/API Key 说明以仓库根目录 [README.md](../../README.md) 为准。

- 视觉合并基准：Commit `f96f508` / Tag `integrated-visual-20261210`；最终交付 Tag：`visual-delivery-20261210-final`（后续功能迭代见根目录 `docs/history/DEVELOPMENT_LOG.md`）
- 设计规范：[DESIGN_SPEC_20261210.md](DESIGN_SPEC_20261210.md)（汇总见根目录 `docs/product/DESIGN_GUIDELINES.md`）
- 业务绑定清单：[BUSINESS_BINDINGS.md](BUSINESS_BINDINGS.md)（团队接入映射见 `docs/business/UI_BUSINESS_MAP.md`）
- Design Kit：`design-kit/MOOWORK-Design-Kit-20261210.zip`（含页面、共享资产、规范与核对文件）

> **说明：** 本目录现为正式站前端源码（非静态原型），页面依赖后端 `/api/*`；请通过 `node scripts/preview-career-profile.mjs` 启动后访问 `http://127.0.0.1:18777/app/`，不要直接双击 HTML 使用。

## 预览

```bash
cd <repo-root>
npm ci
node build.mjs dist/offline.html
node scripts/preview-career-profile.mjs 18777 .preview-data
```

```text
http://127.0.0.1:18777/app/
```

## 首页结构

1. **首屏（原型 A 接入）**：180vh sticky stage；`MOO / WORK` 连续放大 1→2.6×，辅助文案在前段退场，主画面向上推；55% 后第二页深色面板以 `power2.inOut` 带阻力上推覆盖，再交给文档流中的行业转盘。
2. **第二页 · 职业探索序章**：保留墨绿色；CAREER EXPLORATION；开放不对称编辑构图，左侧「职业的可能性，不止一种。」，右侧人流中庭摄影向下错位；不再使用金融建筑图，也不再介绍五个行业。
3. **第三页 · 精选行业（A+C 石墨金属）**：FEATURED INDUSTRIES / 精选行业方向；标题「从热门方向出发，探索更多可能。」；石墨黑环境、拉丝金属转盘、暖白文字与少量青柠；五个行业环境色随旋转连续插值；最后一项完整展示。第二页职业摄影通过共享容器移动/缩小进入转盘区，绿色环境淡出为石墨。
4. **第四页 · 长幅摄影桥段**：260vh sticky 摄影段，现代图书馆纵向书架；文字逐行遮罩自动浮出并停留；结尾用雾化层 + 作品区上叠渐变退出，不突然切纯色。
5. **第五页 · 五项能力（原型 B 拖拽画廊）**：五项大幅横向编辑式卡片，最大 1040px；职业摄影背景 + 当前功能页最新界面小预览、编号、标题、价值说明与入口；按住拖拽/惯性、`← →`、触屏、上一项/下一项、动态 01–05 进度条共享状态；第五项完整展示。
6. **结尾**：道路摄影 + 慢速缩放推进 + 主标题逐行遮罩 + 辅助文案/CTA 错峰；最终画面稳定停留。

## 动效

- **首屏**：hero 自身 ScrollTrigger，字体 1→2.6×、拼贴差速、文案退出、主画面 yPercent −24 上推；无 openingTl、无全屏覆盖、无圆形遮罩。
- **滚动调度**：原生滚动 + ScrollTrigger 直接 `scrub:true`；不引入 Lenis，不使用数值型 scrub 二次缓动，不拦截滚轮/snap。实测 700px 滚轮达到 95%：原生约 31ms，Lenis 约 484ms。
- **行业转盘**：独立 ScrollTrigger，旋转 `-288×progress` 连续映射；仅在索引变化时更新文字；照片卡片通过唯一 `--wheel-rot` 反向旋转。A+C 材质：石墨黑 + 拉丝金属；环境色由旋转进度连续插值（金融冷炭绿/科技岩石蓝灰/互联网石墨/消费暖炭棕/咨询深中性灰绿），与文字同帧更新。
- **五项能力画廊**：拖拽优先，不使用滚动 scrub；指针拖拽 + 惯性 + 按钮 + 键盘/触屏共享同一状态；页数、进度指示、边界与按钮全部按卡片数量动态计算；`prefers-reduced-motion` 下关闭惯性与 nudge，但保留拖拽、按钮与键盘。拖拽启动后才设置 pointer capture，保证功能入口可正常点击。
- **第二→三页衔接**：`.ind-env` 绿色层淡出，`.ind-carry` 延续第二页摄影并向转盘位置移动/缩小，`.ind-prelude` 短暂承接；转盘自右侧轻推进入，文字与转盘在 2%–12% 进度内进入，随后才开始旋转。
- **摄影桥段**：260vh sticky；背景 `yPercent -7→7`、`scale 1.10→1.02` scrub；文字用 `overflow:hidden` + `translateY` 的可重播时间线自动入场（每行约 1.05s，错峰 0.16s），进入播放、停留完成、完全离开重置、再次进入重播；末段 fog/文字淡出，作品区以 -14vh 上叠渐变进入。
- **结尾**：背景慢速 `scale 1.03→1.10`；主标题逐行遮罩、辅助文案与 CTA 依次浮现；无持续晃动或大幅跟随。
- 移动端、`prefers-reduced-motion`、GSAP 未加载：开场不 pin，行业恢复为纵向双栏/单栏列表，内容完整。

## 流体光标

- `shared/fluid.js`：轻量 WebGL2 二维流体（velocity/dye advection、压力求解、dissipation）；白色小范围拖尾。
- 只在本轮首屏启用；离开 `.hero` 后通过 IntersectionObserver 立即停止并清空，避免行业/作品/桥段同时运行。
- 鼠标停止约 1.4 秒后停止渲染并清空；触屏、`prefers-reduced-motion`、无 WebGL2 不启用；Canvas2D 降级。
- Canvas `pointer-events:none`，不拦截点击、文字选择或原生光标。

## 六个页面

统一纯文字 `MOOWORK` 字标和导航：**首页 / 经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录**。

- 经历库：列表 + 详情/证据；事实信息为 2×2 数据网格。
- 岗位探索：筛选 + 岗位列表 + 详情。
- AI 简历：三栏工作台——左素材/岗位、中简历文档、右 AI 建议/事实依据/输出。
- 简历管理：版本列表 + 选中版本预览/比较/导出。
- 申请记录：专业看板 + 申请详情 + 下一步。

## 排版与组件

- 正文 16px；导航 13.5px；功能页标题 34–44px；章节标题 44–76px；辅助标签 10–11px。
- 功能页面板/列表/按钮圆角统一为 4–8px，阴影减弱；减少卡片嵌套。
- 移动端导航 12.5px、8px 间距，六项可在一行显示。

## 素材与来源

- 行业摄影与结尾道路：StockSnap.io，CC0；具体 ID 与许可见 `assets/asset-manifest.json`。
- 第二页探索摄影 `assets/industry/exploration.jpg`：Unsplash（Sebastian Schuster，Unsplash License）；第四页图书馆 `assets/home/library.jpg`：Pexels（Yunus Tuğ，Pexels License）。
- `assets/home/grain.png`、`assets/home/leaf-shadow.png`：本项目生成。
- 产品界面截图与局部裁切：本项目 demo 页面截图，姓名/学校/岗位均为示例数据。
- 不使用企业 Logo、参考站素材、商业字体或低质量 SVG 占位。

## 2026-12-10 最终交付证据

- [首页首屏 1440](preview-integration/home-hero-1440.png)
- [首页职业探索序章](preview-integration/home-industries-1440.png)
- [行业转盘 03 / 05](preview-integration/home-wheel-1440.png)
- [行业转盘 05 / 05](preview-integration/home-wheel-05-1440.png)
- [图书馆长幅](preview-integration/home-bridge-1440.png)
- [五项能力画廊（最终截图）](preview-integration/home-gallery-updated-1440.png)
- [画廊拖拽后](preview-integration/home-gallery-dragged-1440.png)
- [首页移动端](preview-integration/home-hero-390x844.png) / [结尾移动端](preview-integration/home-bottom-390x844.png)
- 五功能页最终桌面截图：`preview-integration/fresh-{experience,jobs,resume,versions,applications}-1600.png`
- 短视口底部证据：`preview-integration/responsive-*-{1024x600,390x844}-bottom.png`
- Playwright WebKit 渲染：`preview-integration/webkit-*.png`（非 Safari.app 实机）
- 真实录屏：[integrated-walkthrough-1280x800.mp4](preview-integration/integrated-walkthrough-1280x800.mp4)（Chromium，25fps，首页全滚动 + 五功能页 + 移动端缩放）

> 历史探索档案（旧 preview 关键帧、`palette-preview/`、`industry-preview/`、`prototypes/`、`assets/career-island/`）已从最终交付树移除，完整保留在 Git 历史中，不再作为开发依据。交付树仅保留 `preview/final-20261210/` 与 `preview/final-animation-verified.png`。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 首页 A 式首屏推进、行业转盘、摄影桥段、B 式拖拽作品集、结尾 |
| `experience.html` | 经历库列表+详情 |
| `jobs.html` | 岗位探索 |
| `resume.html` | AI 简历三栏工作台 |
| `versions.html` | 简历管理 |
| `applications.html` | 申请看板+详情 |
| `shared/site.css` | 六页公共导航/组件/工作台样式 |
| `shared/site.js` | 导航 active、选中、toast |
| `shared/home.css` | 首页开场、行业转盘、桥段、作品集、结尾 |
| `shared/home.js` | 首屏 A 式推进、独立转盘连续旋转、拖拽作品集、桥段/结尾 scrub |
| `shared/fluid.js` | WebGL2 流体光标（首页、区域关闭、Canvas2D 降级） |
| `assets/industry/*.webp` | 行业摄影与转盘照片 |
| `assets/industry/exploration.jpg` | 第二页职业探索摄影 |
| `assets/work/*.webp` | 产品界面 demo 截图与局部细节 |
| `assets/work/latest-*.jpg` | 功能页工作树最新界面截图（卡片小预览） |
| `assets/home/*` | 结尾道路图、图书馆长幅摄影、纸张颗粒、植物投影 |
| `assets/asset-manifest.json` | 素材来源、许可与说明 |
| `preview/final-20261210/` | 首页最终桌面/移动关键帧（代表性证据） |
| `preview/final-animation-verified.png` | 首页动画最终验证截图 |
| `preview-workspace/` | 五功能页最终视觉、窗口适配与录屏证据 |

## 边界与限制

- GSAP 通过 CDN 加载；离线时动效不运行，但内容完整可读。
- `index.html` 对 `home.css`/`home.js` 使用 `?v=` 版本查询串；静态预览改动后如遇旧样式/旧拖拽，先确认版本串已更新或硬刷新。
- 行业/道路图为 CC0；正式上线前确认团队第三方素材政策。
- 产品截图为演示数据，不含真实简历；不伪造已实现业务能力。
- 正式 `index.html`、`style.css`、`src/legacy/app.js`、`build.mjs`、Worker、接口、自动化均未改；正式集成需 A 确认。
- PR #7 用于本次统一视觉交付；是否合并与部署由团队决定，未触碰 PR #1。
- 第二页保留墨绿；第三页最终采用 A+C 石墨金属。B/C 色板对照已从交付树移除，保留在 Git 历史。
- Career Island 原型、复杂 3D 与植物岛方向已废弃，不再作为开发依据；相关文件仅保留在 Git 历史中。
- 首页五项卡片的产品小预览来自最终功能页截图（2026-12-10，示例数据）；正式接入后随功能页版本更新。
- 首屏 K 已修复：行包装从 `overflow:hidden` 改为 `max-content + clip-path`，网格调整为 1.08/0.92；1440/1280/390/1920 初始字母完整。
- 行业材质 A/B/C 探索已归档；**最终采用 A+C**。第二页→第三页通过共享摄影容器/金属转盘进入/环境色淡出衔接。
- 已减少图书馆顶部/底部、结尾顶部与五→结尾的厚重渐变；图书馆顶部由鼠尾草改为石墨色衔接；保留文字对比与 260vh 图书馆长度。
