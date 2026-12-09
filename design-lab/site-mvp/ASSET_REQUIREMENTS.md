# MOOWORK 首页 · 四张关键插画需求

第一轮只做 4 张，暂停此前 30 项批量资产计划。目标是把首页做成艺术叙事页，而不是等待填图的线框。

## 通用

- 风格：当代二维插画/预渲染图，可带黏土、陶瓷、纸艺或树脂雕塑感；统一左上前方柔光、柔和接触阴影、干净背景。
- 色彩：奶油白 `#F2EFE6`、深苔绿 `#506B42`、嫩叶绿 `#B7C99C`、天空蓝 `#8CB6D0`、果实橙 `#E89B50`；低饱和。
- 禁止：图片中出现文字；三维模型/三视图/骨骼要求；衣物、背包、工装、领带、职业道具、拟人直立、写实毛发、身体长植物；城市地标主导；虚构薪资/分数/数量。
- 格式：WebP 优先（quality 82–90），sRGB；透明图用 WebP/PNG alpha。单张建议 < 1.2 MB。
- 文件名固定；替换同名文件并在 `assets/asset-manifest.json` 把 `status` 改为 `ready`。

## 1. 品牌首屏主插画

- 路径：`assets/homepage/hero-calf.webp`
- 尺寸：3200×1800（16:9），@2x
- 用途：首页场景一，全屏铺满（`object-fit: cover`）
- 构图：小牛/自然场景在画面右侧 45–60%；左侧 45% 保持安静，给巨型 `MOOWORK` 字留空间；顶部 12% 不要放关键内容。
- 裁切：桌面 `object-position: 68% 52%`；移动端取同一张图的中右裁切。
- 提示词方向：`2D editorial illustration, calm ordinary calf in a natural orchard world, clay/ceramic sculptural feel, cream and moss palette, soft daylight, character on right, quiet negative space on left, no text, no clothes, no props`

## 2. 自然世界全景

- 路径：`assets/homepage/nature-panorama.webp`
- 尺寸：3840×2160（16:9），@2x
- 用途：首页场景二，全屏铺满；滚动时缓慢缩放
- 构图：天空/远山→土地/根系→植物/果园的连续自然世界；关键细节在画面中右；左侧可被深绿色蒙层压暗。
- 提示词方向：`surreal natural orchard landscape, layered sky, soil, roots, botanical specimens, cream and green palette, soft daylight, cinematic depth, centred-right focal point, no text, no landmarks`

## 3. 悬浮果园生态切片

- 路径：`assets/homepage/orchard-slice.webp`
- 尺寸：1800×1800（1:1），@2x
- 用途：首页场景三，右侧悬浮切片；滚动时轻微旋转/缩放
- 构图：完整悬浮岛/土层切片，苔藓、根系、植物、少量果实；透明背景，四周留白 10%。
- 提示词方向：`floating botanical island slice, moss soil, visible roots, orchard plants and a few fruits, clay/ceramic sculptural feel, transparent background, soft daylight, no text`

## 4. 完整植物标本

- 路径：`assets/plant-specimen/plant-specimen.webp`
- 尺寸：1600×2000（4:5），@2x
- 用途：简历生成页植物总览；可点击花朵/枝叶/主茎/根系热点
- 构图：完整植物，花朵、叶片、主茎、根系清楚分离；透明或奶油底；四周留 8% 安全边距。
- 提示词方向：`complete botanical specimen illustration, flower, leaves, stem, roots clearly separated, scientific observation composition, cream background, soft shadows, no text`

## 接入

1. 文件放到对应路径；
2. `assets/asset-manifest.json` 把该条 `status` 改为 `ready`；
3. 刷新首页/植物页；只有 `ready` 的条目会替换画面，缺失时保持艺术构图而不显示技术占位标签；
4. 用 `?debug=1` 可查看 debug 标签；正常页面不显示路径/尺寸/技术说明。

正式图片未接入前，不得宣称首页视觉已完成。
