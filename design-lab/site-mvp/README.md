# MOOWORK 全站视觉预览 · 编辑设计 × 职业行业视觉

独立预览目录，用于验证全站视觉、导航、术语与动效。**不进入正式构建**，不修改业务代码。

## 预览

```bash
cd /Users/sansy/Desktop/career-radar
python3 -m http.server 4173
```

```text
http://127.0.0.1:4173/design-lab/site-mvp/
```

## 当前实现

### 首页：五个章节

1. **品牌首屏**：巨型 `MOO / WORK` 标题 + 六张错落行业照片矩阵；滚动缩放/位移，图片错峰揭示。
2. **行业探索**：金融、科技、互联网、消费品、咨询五张大幅行业海报，可拖动、滚轮横滑、`← →` 键盘浏览；不使用企业 Logo，不暗示合作或招聘关系。
3. **核心能力**：经历库、岗位探索、AI 简历三张作品封面，局部 sticky + 横向滚动，封面 clip-path 揭示。
4. **品牌理念**：种子 / 生长 / 果园的深绿背景章节，背景视差与分步揭示；自然只作品牌比喻。
5. **开始使用**：巨型文案 + 建立经历库、探索岗位、生成简历三个入口。

### 动效

- GSAP 3.12.5 + ScrollTrigger（CDN，仅预览）：
  - 首屏图片矩阵错峰揭示；标题与图片矩阵随滚动缩放/位移；
  - 行业海报遮罩揭示与横向拖拽；
  - 作品区局部 pin + 横向 scrub，封面 clip-path 揭示；
  - 品牌理念背景视差与分步揭示；
  - 结尾文案逐行进入；正向/反向 scrub。
- 移动端、`prefers-reduced-motion`、GSAP 未加载时回退为纵向静态布局，内容完整可用。
- 行业区拖拽、键盘浏览不依赖 GSAP。

### 六个页面

统一纯文字 `MOOWORK` 字标和导航：**首页 / 经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录**。

- 经历库：列表 + 详情/证据，合并旧“标本/解剖/编辑”分区。
- 岗位探索：筛选 + 岗位列表 + 详情；城市只作为筛选，不使用建筑插画占位。
- AI 简历：双栏编辑桌（左配置/经历/AI 建议，右持续预览）。
- 简历管理：版本列表 + 选中版本预览/比较/导出。
- 申请记录：专业看板 + 申请详情 + 下一步；删除重复状态卡与自然阶段术语。

## 素材与来源

- 行业摄影：StockSnap.io，CC0；具体 ID 与许可见 `assets/asset-manifest.json`。
- 产品界面截图：本项目 demo 页面截图，姓名/学校/岗位均为示例数据。
- 不使用企业 Logo、参考站素材、商业字体或低质量 SVG 占位。

## 参考与借鉴

- Chande Bootcamp：错落照片矩阵、色块遮罩、全幅摄影与巨型字交替。
- Léo Parpeix：巨型字与作品画面的空间推进、作品集式展示。
- Awwwards：作品集构图/滚动/微交互观察。
- Walton / Where Opportunity Takes Root：米白纸面、巨型衬线、散落小图、档案式留白。
- Cuberto：大标题 + 大幅作品封面。
- Pangram Pangram：目录卡片/列表节奏。
- Linear：侧栏/列表/详情分工；保留米白+深绿。

不复制参考站图片、模型、代码、专有字体或整套页面。动画参数为本项目实现值，不声称来自参考站源码。

## 截图

- [首屏](preview/home-hero.png)
- [行业探索](preview/home-industries.png)
- [作品区 · 起点](preview/home-works-start.png)
- [作品区 · 中段](preview/home-works-mid.png)
- [作品区 · 结束](preview/home-works-end.png)
- [品牌理念](preview/home-story.png)
- [结尾行动区](preview/home-final.png)
- [移动端](preview/home-mobile.png)

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 首页五章；GSAP CDN 引用 |
| `experience.html` | 经历库列表+详情 |
| `jobs.html` | 岗位探索 |
| `resume.html` | AI 简历双栏编辑桌 |
| `versions.html` | 简历管理 |
| `applications.html` | 申请看板+详情 |
| `shared/site.css` | 六页公共导航/组件/工作台样式 |
| `shared/site.js` | 导航 active、选中、toast、占位加载 |
| `shared/home.css` | 首页五章布局与 fallback |
| `shared/home.js` | GSAP ScrollTrigger、行业拖拽/键盘、reveal |
| `assets/asset-manifest.json` | 素材来源、许可与说明 |
| `ASSET_REQUIREMENTS.md` | 素材来源、可选首屏图与边界 |

## 素材与边界

- 行业图片为 CC0；产品截图为演示数据，不含真实简历。
- 字体为系统候选，未使用商业字体。
- 岗位、简历、申请内容均为演示数据，未接真实账号或 API。
- 正式 `index.html`、`style.css`、`app.js`、`build.mjs`、Worker、接口、自动化均未改；正式集成需 A 确认。

## 已知限制

- GSAP 通过 CDN 加载；离线时动画不运行，但内容仍完整可读（纵向 fallback）。
- 正式插画与字体授权未确认。
- 功能页当前为视觉与信息架构预览，真实业务交互仍需 A/B 接入。
- PR #7 为 draft，stacked on #6；未合并、未部署，未触碰 PR #1。
