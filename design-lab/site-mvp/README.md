# MOOWORK 全站视觉预览 · 编辑式自然档案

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

### 首页

- 保留巨型 `MOO / WORK` 标题与米白纸面方向。
- 首屏为纯文字构图，不使用低质量插画/线稿。
- 三张能力作品封面：经历库、岗位探索、AI 简历。
- 编辑式自然档案说明区：种子/生长/果园解释，不作为功能名称。
- 个人档案列表：简历版本与经历事实，直接链接到功能页。
- GSAP 3.12.5 + ScrollTrigger（CDN，仅预览）：
  - 首屏标题滚动缩放/位移；
  - 作品区局部 sticky + 横向滚动；
  - 封面 clip-path 揭示与内部差速位移；
  - 故事/档案内容揭示；
  - 正向/反向 scrub。
- 移动端、`prefers-reduced-motion`、GSAP 未加载时自动回退为纵向静态布局，内容完整可用。

### 六个页面

统一纯文字 `MOOWORK` 字标和导航：**首页 / 经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录**。

- 经历库：列表 + 详情/证据，合并旧“标本/解剖/编辑”分区。
- 岗位探索：筛选 + 岗位列表 + 详情；城市只作为筛选，不使用建筑插画占位。
- AI 简历：双栏编辑桌（左配置/经历/AI 建议，右持续预览）。
- 简历管理：版本列表 + 选中版本预览/比较/导出。
- 申请记录：专业看板 + 申请详情 + 下一步；删除重复状态卡与自然阶段术语。

## 参考与借鉴

- Léo Parpeix：全幅艺术场景、巨型字、文字压画面、编辑式项目行。
- Awwwards：作品集构图/滚动/微交互观察。
- Walton / Where Opportunity Takes Root：米白纸面、巨型衬线、散落小图、档案式留白。
- Cuberto：大标题 + 大幅作品封面。
- Pangram Pangram：目录卡片/列表节奏。
- Linear：侧栏/列表/详情分工；保留米白+深绿。

不复制参考站图片、模型、代码、专有字体或整套页面。动画参数为本项目实现值，不声称来自参考站源码。

## 截图

- [首屏](preview/home-hero.png)
- [作品区 · 起点](preview/home-works-start.png)
- [作品区 · 中段](preview/home-works-mid.png)
- [作品区 · 结束](preview/home-works-end.png)
- [自然档案说明](preview/home-story.png)
- [个人档案](preview/home-archive.png)
- [移动端](preview/home-mobile.png)

## 文件

| 文件 | 作用 |
|---|---|
| `index.html` | 首页；GSAP CDN 引用 |
| `experience.html` | 经历库列表+详情 |
| `jobs.html` | 岗位探索 |
| `resume.html` | AI 简历双栏编辑桌 |
| `versions.html` | 简历管理 |
| `applications.html` | 申请看板+详情 |
| `shared/site.css` | 六页公共导航/组件/工作台样式 |
| `shared/site.js` | 导航 active、选中、toast、占位加载 |
| `shared/home.css` | 首页专用布局与 GSAP fallback |
| `shared/home.js` | GSAP ScrollTrigger 与 reveal |
| `assets/asset-manifest.json` | 当前无外部图片资产 |
| `ASSET_REQUIREMENTS.md` | 素材来源与可选首屏图要求 |

## 素材与边界

- 当前不依赖外部图片；不使用低质量线稿/几何植物。
- 可选 1 张高质量首屏插画，规格见 `ASSET_REQUIREMENTS.md`；未提供前保持文字构图。
- 字体为系统候选，未使用商业字体。
- 果园/档案数字、状态、岗位与简历内容均为演示数据，未接真实账号或 API。
- 正式 `index.html`、`style.css`、`app.js`、`build.mjs`、Worker、接口、自动化均未改；正式集成需 A 确认。

## 已知限制

- GSAP 通过 CDN 加载；离线时动画不运行，但内容仍完整可读（纵向 fallback）。
- 正式插画与字体授权未确认。
- 功能页当前为视觉与信息架构预览，真实业务交互仍需 A/B 接入。
- PR #7 为 draft，stacked on #6；未合并、未部署，未触碰 PR #1。
