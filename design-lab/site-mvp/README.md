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

1. **品牌首屏**：巨型 `MOO / WORK` + 单主角职业摄影海报。向下滚动时以字体为主体连续放大并突破视口，背景摄影仅做轻微差速；向上滚动完整反向播放。
2. **行业探索**：桌面端由纵向滚动驱动横向展陈，GSAP ScrollTrigger pin + 进度 translateX；最后一张完整展示后平滑释放。移动端保留自然横向滑动；`← →` 可切换，行业入口可点击。
3. **核心能力**：Sticky Product Showcase。左侧功能标题、说明、要点与入口，右侧统一比例（1.955:1）的大幅产品截图，并叠加局部细节放大；滚动依次展示经历库、岗位探索、AI 简历，每个阶段有稳定阅读区间，切换使用透明度、轻量位移与 clip-path 遮罩。
4. **产品价值**：替换原种子/果园独立章节。深绿 + 暖白编辑排版，展示真实积累、精准匹配、持续成长三项价值，并用“整理前素材 → AI 整理 → 简历正文”的脱敏示例对比说明。
5. **开始使用**：巨型标题 + 远方道路摄影背景、渐变遮罩与轻微滚动缩放；标题逐行揭示，随后出现三个入口。

## 动效

- GSAP 3.12.5 + ScrollTrigger（CDN，仅预览）：
  - 首屏照片错峰揭示；首屏 pin 后以巨型字为主体连续放大，稳定 `transform-origin`，摄影轻微差速；
  - 行业区滚动驱动横向展陈，支持反向播放与末尾停留；
  - 产品区 sticky 三阶段展示与遮罩切换；
  - 产品价值逐项揭示；结尾背景轻微缩放与标题逐行揭示。
- 移动端、`prefers-reduced-motion`、GSAP 未加载时：行业恢复自然横滑，产品区改为纵向全部展示，内容完整可访问。
- 动画优先使用 `transform` / `opacity` / `clip-path`，避免滚动中动画化 width/height/top/left。

## 流体光标

- `shared/fluid.js`：轻量 WebGL2 二维流体（velocity/dye advection、压力求解、dissipation）；白色半透明拖尾，随鼠标速度扩散、融合并自然衰减。
- 分辨率低于视口；鼠标停止约 1.4 秒后停止渲染并清空；拖尾半径与不透明度已进一步收小，尽量不遮挡文字，页面隐藏时暂停。
- 仅在首页启用；触屏、`prefers-reduced-motion`、无 WebGL2 时不启用（WebGL2 不可用时降级 Canvas2D）。
- 产品展示区与价值区自动关闭；Canvas `pointer-events:none`，不影响点击、文字选择与原生光标。

## 六个页面

统一纯文字 `MOOWORK` 字标和导航：**首页 / 经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录**。

- 经历库：列表 + 详情/证据；事实信息改为 2×2 数据网格，不再卡中卡。
- 岗位探索：筛选 + 岗位列表 + 详情；城市只作为筛选，不使用建筑插画占位。
- AI 简历：三栏工作台——左素材/岗位、中简历文档、右 AI 建议/事实依据/输出。
- 简历管理：版本列表 + 选中版本预览/比较/导出。
- 申请记录：专业看板 + 申请详情 + 下一步。

## 排版与组件

- 正文 16px；导航 13.5px；功能页主标题 34–44px；章节标题 44–76px；辅助标签 10–11px。
- 功能页面板/列表/按钮圆角统一为 4–8px，阴影减弱；减少卡片嵌套。
- 移动端导航 12.5px、8px 间距，六项可在一行显示。

## 素材与来源

- 行业摄影与结尾道路：StockSnap.io，CC0；统一调色后使用。具体 ID 与许可见 `assets/asset-manifest.json`。
- `assets/home/grain.png`、`assets/home/leaf-shadow.png`：本项目生成。
- 产品界面截图与局部裁切：本项目 demo 页面截图，姓名/学校/岗位均为示例数据。
- 不使用企业 Logo、参考站素材、商业字体或低质量 SVG 占位。

## 参考与借鉴

- Chande Bootcamp：错落照片矩阵、色块遮罩、全幅摄影与巨型字交替。
- Léo Parpeix：巨型字与作品画面的空间推进、作品集式展示。
- Awwwards：作品集构图/滚动/微交互观察。
- Walton / Where Opportunity Takes Root：米白纸面、巨型衬线、散落小图、档案式留白。
- Cuberto：大标题 + 大幅作品封面。
- Pangram Pangram：目录卡片/列表节奏。
- Linear：侧栏/列表/详情分工；保留米白+深绿。

不复制参考站图片、模型、代码、专有字体或整套页面。

## 截图

- [首屏](preview/home-hero.png)
- [行业 · 01](preview/home-industries-1.png) · [行业 · 中段](preview/home-industries-2.png) · [行业 · 05](preview/home-industries-3.png)
- [产品 · 经历](preview/home-works-1.png) · [产品 · 岗位](preview/home-works-2.png) · [产品 · 简历](preview/home-works-3.png)
- [产品价值](preview/home-value.png) · [整理前后对比](preview/home-value-compare.png)
- [结尾](preview/home-final.png)
- [首屏放大 · 50%](preview/hero-zoom-50.png) · [首屏放大 · 100%](preview/hero-zoom-100.png) · [流体拖尾](preview/fluid-trail.png)
- [移动端](preview/home-mobile.png)

更完整的静态前后对比与参考站审计见桌面 `MOOWORK_开发交接/audit/`、`reference-audit/`、`DESIGN_AUDIT_2026-12-09.md`。

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 首页五章；GSAP CDN 引用 |
| `experience.html` | 经历库列表+详情 |
| `jobs.html` | 岗位探索 |
| `resume.html` | AI 简历三栏工作台 |
| `versions.html` | 简历管理 |
| `applications.html` | 申请看板+详情 |
| `shared/site.css` | 六页公共导航/组件/工作台样式 |
| `shared/site.js` | 导航 active、选中、toast、占位加载 |
| `shared/home.css` | 首页布局、行业展陈、Sticky 产品展示、价值区、结尾 |
| `shared/home.js` | GSAP ScrollTrigger、首屏字体放大、行业滚动/键盘、产品阶段切换 |
| `shared/fluid.js` | WebGL2 流体光标（仅首页，含 Canvas2D 降级） |
| `assets/industry/*.webp` | 行业摄影与首屏办公图 |
| `assets/work/*.webp` | 三张产品界面 demo 截图 + 局部细节裁切 |
| `assets/home/*` | 结尾道路图、纸张颗粒、植物投影 |
| `assets/asset-manifest.json` | 素材来源、许可与说明 |
| `ASSET_REQUIREMENTS.md` | 素材来源、可选首屏图与边界 |
| `preview/*.png` | 首页关键帧截图 |

## 边界与限制

- GSAP 通过 CDN 加载；离线时动效不运行，但内容完整可读。
- 行业图与结尾道路图为 CC0；正式上线前确认团队第三方素材政策。
- 产品截图为演示数据，不含真实简历；不伪造已实现业务能力。
- 正式 `index.html`、`style.css`、`app.js`、`build.mjs`、Worker、接口、自动化均未改；正式集成需 A 确认。
- PR #7 为 draft，stacked on #6；未合并、未部署，未触碰 PR #1。
