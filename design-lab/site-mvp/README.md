# MOOWORK 首页艺术叙事 + 全站视觉框架

本轮重点：把首页从“卡片式 SaaS 介绍页”改为三段滚动叙事，并只保留 4 张关键插画需求。其他五个功能页暂时保留，不做大规模改版。

## 预览

```bash
python3 -m http.server 4173
```

```text
http://127.0.0.1:4173/design-lab/site-mvp/
```

调试标签（路径/尺寸/裁切）：

```text
http://127.0.0.1:4173/design-lab/site-mvp/?debug=1
```

正常页面不显示路径、尺寸、技术标签或验收说明。

## 参考网站实际观察

已用浏览器实际访问 Léo Parpeix 并截取首屏 + 4 个滚动节点：

- 首屏：全屏黏土/雕塑艺术场景，极简文字覆盖，没有卡片容器。
- 约 15% 滚动：奶油白底、巨型无衬线标题、少量悬浮物件、大量留白。
- 约 35%：全幅项目画面 + 白色编辑式页边 + 表格化项目信息。
- 约 55%：全幅室内场景，巨型白色文字直接压在画面上。
- 约 78%：全幅插画项目，中央品牌块，下方编辑式项目行。

借鉴的是**全幅画面、巨型字、文字压画面、非对称留白、滚动推进与编辑式信息行**；不复制其图片、模型、代码或专有资产。

## 首页三段

1. **品牌开场**：全屏主插画 + 巨型 `MOOWORK`；文字与画面重叠，左侧留出安静区；无圆角图片框、无左右两栏 SaaS 结构。
2. **自然世界探索**：全幅自然全景，滚动时图片缓慢缩放/位移；巨型标题淡出，真实经历/岗位/简历以场景标注出现，链接到功能页；不使用三张功能介绍卡片。
3. **个人果园**：悬浮生态切片 + 编辑式文字入口；简历版本、岗位、申请、经历以细线列表直达；示例数据明确写“示例数据”。

滚动由原生 `scroll` + `requestAnimationFrame` 驱动 CSS 变量 `--p` / `--hero-p`，不劫持滚轮；导航始终可用。移动端和减少动态模式自动切换为静态堆叠布局。

## 实际截图

本轮实际页面截图（未接入正式插画，保留艺术构图）：

- [首屏](preview/home-hero.png)
- [自然世界滚动节点](preview/home-nature.png)
- [个人果园](preview/home-orchard.png)
- [移动端首屏](preview/home-mobile.png)

正式四图接入后需要重新截图验收；当前截图不作为最终视觉定稿。

## 四张关键插画

见 [ASSET_REQUIREMENTS.md](ASSET_REQUIREMENTS.md)：

1. `assets/homepage/hero-calf.webp` 3200×1800（16:9）
2. `assets/homepage/nature-panorama.webp` 3840×2160（16:9）
3. `assets/homepage/orchard-slice.webp` 1800×1800（1:1，透明）
4. `assets/plant-specimen/plant-specimen.webp` 1600×2000（4:5，透明/奶油底）

图片放到路径后，在 `assets/asset-manifest.json` 将对应 `status` 改为 `ready`，刷新即接入。未接入前保持艺术构图，不显示图片路径/尺寸标签；正式图片未接入前不宣称视觉完成。

## 其他五个页面

`experience.html`、`jobs.html`、`resume.html`、`versions.html`、`applications.html` 保留已有框架与组件；本轮只做首页重构。它们的旧占位资产不在新的四图清单内，后续再按功能需要补。

## 文件权限

| 范围 | 归属 | 本分支 |
|---|---|---|
| `design-lab/site-mvp/**` | 艺术负责人 | 预览分支，可评审 |
| `index.html` / `style.css` / `app.js` / `build.mjs` | A | 未改；正式集成前需 A 确认 |
| Worker / 事实库 / 搜岗 / AI 生成 / API | B | 未改 |
| PR #1 / PR #6 | 其他人/文档 | 未触碰/未合并 |

## 验证

- 首页与其他五页 0 控制台错误、0 破损图片。
- 390px 下无页面级横向溢出；移动端静态布局可读。
- 标签切换、岗位选中、热点提示正常。
- `node build.mjs` 与三组 smoke 通过；design-lab 不进入 dist。
