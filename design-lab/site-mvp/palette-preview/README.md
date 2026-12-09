# Muted Natural Palette · 三组配色对照（第二、三页）

预览入口：

```text
http://127.0.0.1:4173/design-lab/site-mvp/palette-preview/
```

本目录只用于配色确认，**不覆盖当前首页**。三套页面使用相同的摄影、文案与构图，只替换环境色；确认后再接入 `index.html` / `home.css`。

## 三套配色

| 版本 | 第二页环境色 | 第三页环境色 | 说明 |
|---|---|---|---|
| A | `#8FA4AC` 灰调蓝 | `#65765B` 苔藓绿 | 冷静、编辑感，接近建筑摄影与独立杂志 |
| B | `#BAA58D` 暖砂岩 | `#858D70` 灰橄榄绿 | 更暖、更纸面，适合档案与真实经历叙事 |
| C | `#B58E7C` 陶土棕 | `#74858A` 岩石灰蓝 | 泥土感与城市感并置，层次更强 |

## 构图与素材

- 第二页：开放、不对称编辑式构图；左侧文案，右侧大图向下错位，图注与竖排编号。
- 第三页：左侧精选行业文案，右侧金属实体圆盘 + 五张大幅行业摄影（静态展示，旋转到“互联网与数字商业”）。
- 摄影：
  - 第二页 `assets/industry/exploration.jpg`（Unsplash / Sebastian Schuster / Unsplash License）
  - 第三页五张 `assets/industry/*.webp`（StockSnap.io / CC0）
- 照片叠加 `mix-blend-mode: color` 环境色，使三套配色的摄影气质也发生变化，但保留原始明暗与人物。

## 截图

`shots/` 下含 A/B/C 各第二页、第三页截图及索引页：

- `palette-a-p2.png`、`palette-a-p3.png`
- `palette-b-p2.png`、`palette-b-p3.png`
- `palette-c-p2.png`、`palette-c-p3.png`
- `palette-index.png`

## 边界

- 仅静态预览，不含 GSAP 推页、转盘旋转、拖拽画廊或流体光标。
- 不修改正式业务文件；确认配色后只把 Token 接入首页，不复制本目录的静态结构。
- 注意：当前首页第二、三页仍使用原有深绿色系，待用户选定 A/B/C 后再切换。
