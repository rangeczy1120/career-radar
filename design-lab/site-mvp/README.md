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

1. **连续开场**：一个 GSAP ScrollTrigger pin 时间线。巨型 `MOO / WORK` 连续放大突破视口；随后从首屏第一张行业摄影位置展开圆形遮罩，提前把行业场景带入，完成后再开始转盘旋转。
2. **实体行业转盘**：左侧行业名称、说明、岗位方向、示例企业与入口；右侧 150vh 实体摄影转盘，5 张横向 16:10 真实摄影沿圆周排列，当前照片约 64×40vh 并保持直立。圆盘有同心环、拉丝/深色陶瓷表面、中心轴承、螺丝与 MOOWORK 铭牌；滚动驱动旋转，`← →` 可切换行业。
3. **全幅摄影桥段**：办公空间摄影 + 巨型白色文字「你的下一份简历，从真实经历开始。」；背景与文字差速。
4. **作品集式核心功能**：三件作品采用不同背景与动画——经历库暖灰纸面 + 文档展开；岗位探索深蓝绿 + 分层进入；AI 简历浅苔绿 + 文档组装/前后对比。全部普通纵向滚动，真实截图 + 局部细节。
5. **结尾**：道路摄影 + 渐变遮罩 + 巨型标题「把经历，变成下一次机会。」，并用纸色渐变与作品集衔接。

## 动效

- **单一开场时间线**：`openingTl` 负责字体放大（0–25%）、摄影差速与圆形遮罩提前进入（约 20–40%）、转盘四段旋转；反向完整回放。
- **滚动调度**：原生滚动 + ScrollTrigger 直接 `scrub:true`；不引入 Lenis，不使用数值型 scrub 二次缓动，不拦截滚轮/snap。实测 700px 滚轮达到 95%：原生约 31ms，Lenis 约 484ms。
- **行业转盘**：旋转由 GSAP 时间线进度驱动；左侧文字与转盘索引通过同一 `onUpdate` 同步；照片卡片反向旋转保持直立。
- **作品集**：普通纵向滚动；仅图片遮罩揭示、局部视差；没有三个连续全屏 pin。
- **摄影桥段 / 结尾**：背景差速 + 文字揭示。
- 移动端、`prefers-reduced-motion`、GSAP 未加载：开场不 pin，行业恢复为纵向双栏/单栏列表，内容完整。

## 流体光标

- `shared/fluid.js`：轻量 WebGL2 二维流体（velocity/dye advection、压力求解、dissipation）；白色小范围拖尾。
- 只在首页启用；进入 `.works` 后关闭；鼠标经过 `.industry-left` 时不注入，避免遮挡行业文字。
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

- [首屏](preview/home-hero.png)
- [圆形摄影揭示](preview/opening-reveal.png)
- [行业转盘](preview/industry-wheel.png)
- [全幅摄影桥段](preview/photo-bridge.png)
- [作品集](preview/works-projects.png)
- [结尾](preview/final-cta.png)
- [流体拖尾](preview/fluid-trail.png)
- [移动端](preview/home-mobile.png)

录屏位于桌面交接目录：`opening-transition.webm`、`home-continuous.webm`、`industry-wheel.webm`、`projects-showcase.webm`。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 首页连续开场、行业转盘、摄影桥段、作品集、结尾 |
| `experience.html` | 经历库列表+详情 |
| `jobs.html` | 岗位探索 |
| `resume.html` | AI 简历三栏工作台 |
| `versions.html` | 简历管理 |
| `applications.html` | 申请看板+详情 |
| `shared/site.css` | 六页公共导航/组件/工作台样式 |
| `shared/site.js` | 导航 active、选中、toast |
| `shared/home.css` | 首页开场、行业转盘、桥段、作品集、结尾 |
| `shared/home.js` | 单一开场时间线、转盘同步、作品集/桥段/结尾揭示 |
| `shared/fluid.js` | WebGL2 流体光标（首页、区域关闭、Canvas2D 降级） |
| `assets/industry/*.webp` | 行业摄影与转盘照片 |
| `assets/work/*.webp` | 产品界面 demo 截图与局部细节 |
| `assets/home/*` | 结尾道路图、纸张颗粒、植物投影 |
| `assets/asset-manifest.json` | 素材来源、许可与说明 |
| `preview/*.png` | 首页关键帧 |

## 边界与限制

- GSAP 通过 CDN 加载；离线时动效不运行，但内容完整可读。
- 行业/道路图为 CC0；正式上线前确认团队第三方素材政策。
- 产品截图为演示数据，不含真实简历；不伪造已实现业务能力。
- 正式 `index.html`、`style.css`、`app.js`、`build.mjs`、Worker、接口、自动化均未改；正式集成需 A 确认。
- PR #7 为 draft，stacked on #6；未合并、未部署，未触碰 PR #1。
