# MOOWORK 全站视觉预览 · 编辑摄影 × 职业平台

独立预览目录，用于验证全站视觉、导航、术语与动效。**不进入正式构建**，不修改业务代码。

## 预览

```bash
cd /Users/sansy/Desktop/career-radar
python3 -m http.server 4173
```

```text
http://127.0.0.1:4173/design-lab/site-mvp/
```

## 首页结构

1. **首屏（原型 A 接入）**：180vh sticky stage；`MOO / WORK` 连续放大 1→2.6×，辅助文案在前段退场，主画面向上推；55% 后第二页深色面板以 `power2.inOut` 带阻力上推覆盖，再交给文档流中的行业转盘。
2. **独立行业转盘**：单独的 240vh 短 sticky 行业区；左侧 32vw/460px 安全区显示行业信息，右侧 150vh 实体转盘，5 张横向 16:10 摄影。旋转使用 `rotation=-288×progress` 连续映射，无分段加速/停顿；照片反向旋转保持直立。
3. **全幅摄影桥段**：110vh 普通文档流，办公空间摄影在 overscan 内做 ±4% 内部视差，巨型白色文字随页面滚动穿越画面。
4. **作品集（原型 B 接入）**：三件 16:10、最大 1040px 的产品画面横向排列；第一件完整、下一件右侧露出；鼠标按住拖拽 + 惯性、`← →` 键盘、触屏拖动；末页钳制，页码随拖拽/键盘/惯性同步。
5. **结尾**：道路摄影 + 渐变遮罩 + 巨型标题「把经历，变成下一次机会。」，并用纸色渐变与作品集衔接。

## 动效

- **首屏**：hero 自身 ScrollTrigger，字体 1→2.6×、拼贴差速、文案退出、主画面 yPercent −24 上推；无 openingTl、无全屏覆盖、无圆形遮罩。
- **滚动调度**：原生滚动 + ScrollTrigger 直接 `scrub:true`；不引入 Lenis，不使用数值型 scrub 二次缓动，不拦截滚轮/snap。实测 700px 滚轮达到 95%：原生约 31ms，Lenis 约 484ms。
- **行业转盘**：独立 ScrollTrigger，旋转 `-288×progress` 连续映射；仅在索引变化时更新文字；照片卡片通过唯一 `--wheel-rot` 反向旋转。
- **作品集**：拖拽优先，不使用滚动 scrub；指针拖拽 + 惯性 + 键盘/触屏，`prefers-reduced-motion` 下关闭惯性但保留拖拽与键盘。
- **摄影桥段 / 结尾**：背景差速 + 文字揭示。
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
- `assets/home/grain.png`、`assets/home/leaf-shadow.png`：本项目生成。
- 产品界面截图与局部裁切：本项目 demo 页面截图，姓名/学校/岗位均为示例数据。
- 不使用企业 Logo、参考站素材、商业字体或低质量 SVG 占位。

## 截图

- [首屏开始（A 接入）](preview/hero-a-start.png)
- [首屏第二页上推（A 接入）](preview/hero-a-next.png)
- [首屏推进结束（A 接入）](preview/hero-a-end.png)
- [行业转盘](preview/industry-wheel.png)
- [全幅摄影桥段](preview/photo-bridge.png)
- [作品集 01（B 接入）](preview/works-gallery-01.png)
- [作品集拖拽中（B 接入）](preview/works-gallery-drag.png)
- [作品集 02（B 接入）](preview/works-gallery-02.png)
- [作品集 03（B 接入）](preview/works-gallery-03.png)
- [作品集移动端](preview/works-mobile.png)
- [结尾](preview/final-cta.png)
- [流体拖尾](preview/fluid-trail.png)

录屏位于桌面交接目录：`hero-flow.webm`、`industry-wheel.webm`、`projects-showcase.webm`、`home-continuous.webm`；`comparison-old-sticky.webm` / `comparison-new-flow.webm` 为重构前后对照。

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
| `assets/work/*.webp` | 产品界面 demo 截图与局部细节 |
| `assets/home/*` | 结尾道路图、纸张颗粒、植物投影 |
| `assets/asset-manifest.json` | 素材来源、许可与说明 |
| `preview/*.png` | 首页关键帧 |

## 边界与限制

- GSAP 通过 CDN 加载；离线时动效不运行，但内容完整可读。
- `index.html` 对 `home.css`/`home.js` 使用 `?v=` 版本查询串；静态预览改动后如遇旧样式/旧拖拽，先确认版本串已更新或硬刷新。
- 行业/道路图为 CC0；正式上线前确认团队第三方素材政策。
- 产品截图为演示数据，不含真实简历；不伪造已实现业务能力。
- 正式 `index.html`、`style.css`、`app.js`、`build.mjs`、Worker、接口、自动化均未改；正式集成需 A 确认。
- PR #7 为 draft，stacked on #6；未合并、未部署，未触碰 PR #1。
