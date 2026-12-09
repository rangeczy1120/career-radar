# Muted Natural Palette · 三组配色对照（第二、三页）

预览入口：

```text
http://127.0.0.1:4173/design-lab/site-mvp/palette-preview/
```

第二页已确认保留墨绿；本目录只用于第三页环境色确认。三套页面使用相同的摄影、文案与构图，只替换第三页环境色。A 已接入首页；B/C 待确认。

## 三套配色

| 版本 | 第二页 | 第三页环境色 | 说明 |
|---|---|---|---|
| A | 固定墨绿 `#0E241C` | `#B1B9AD` 灰调鼠尾草绿 | 设计主方案，已接入首页 |
| B | 固定墨绿 `#0E241C` | `#9AA9AA` 石板蓝灰 | 更冷静、偏城市感 |
| C | 固定墨绿 `#0E241C` | `#C3BBAA` 暖岩石灰 | 更暖、更纸面 |

## 构图与素材

- 第二页：固定墨绿；开放、不对称编辑式构图；左侧文案，右侧大图向下错位，图注与竖排编号。
- 第三页：左侧精选行业文案，右侧金属实体圆盘 + 五张大幅行业摄影（静态展示，旋转到“互联网与数字商业”）。
- 摄影：
  - 第二页 `assets/industry/exploration.jpg`（Unsplash / Sebastian Schuster / Unsplash License）
  - 第三页五张 `assets/industry/*.webp`（StockSnap.io / CC0）
- 第二页照片使用固定苔藓绿叠色；第三页环境色只影响背景、文字与转盘金属，不再改动第二页。

## 截图

`shots/` 下含 A/B/C 各第二页、第三页截图及索引页：

- `palette-a-p2.png`、`palette-a-p3.png`
- `palette-b-p2.png`、`palette-b-p3.png`
- `palette-c-p2.png`、`palette-c-p3.png`
- `palette-index.png`

## 边界

- 仅静态预览，不含 GSAP 推页、转盘旋转、拖拽画廊或流体光标。
- 不修改正式业务文件；确认配色后只把 Token 接入首页，不复制本目录的静态结构。
- 当前首页：第二页墨绿、第三页 A 鼠尾草绿已接入；B/C 仅在本目录对照，待确认后再切换第三页。
