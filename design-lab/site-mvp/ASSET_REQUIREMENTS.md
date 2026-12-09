# MOOWORK 全站视觉 MVP · 插画资产需求

本清单用于外部图像生成工具。目标不是单个资产极致，而是**全站风格统一、可替换、可直接接入**。

## 通用规则

- 色彩：奶油白 `#F2EFE6`、嫩叶绿 `#B7C99C`、深苔绿 `#506B42`、天空蓝 `#8CB6D0`、果实橙 `#E89B50`；低饱和、自然、柔和。
- 风格：当代二维插画/预渲染图，可带磨砂陶瓷、纸艺或树脂雕塑感；统一光源（左上前方柔光）、柔和接触阴影、干净背景。
- 禁止：三维模型/三视图/骨骼要求；衣物、背包、工装、领带、职业道具、拟人直立、写实毛发、身体长植物；城市地标主导；虚构薪资/分数/岗位数量；图片中出现文字。
- 格式：WebP 优先（quality 82–90），透明区域用 WebP/PNG alpha；SVG 仅用于图标/Logo；sRGB。
- 尺寸：按 @2x 制作；文件名稳定，不带版本后缀；替换同名文件即可更新。单张 WebP 建议 < 500 KB。
- 交付：图片 + alt 文本 + 来源/工具/提示词 + 授权范围；不得把占位图称为最终资产。

## 最小必要清单

| assetKey | 文件路径 | 尺寸 / 比例 | 透明 | 用途 / 接入位置 |
|---|---|---|---|---|
| brand.hero-calf | `assets/brand-character/hero-calf.webp` | 1600×2000 / 4:5 | 是 | 首页品牌首屏角色主插画 |
| brand.avatar | `assets/brand-character/avatar.webp` | 512×512 / 1:1 | 是 | 导航/空状态小头像 |
| home.hero-background | `assets/homepage/hero-background.webp` | 2400×1400 / 12:7 | 否 | 首页首屏远景（天空/远山/土地） |
| home.hero-midground | `assets/homepage/hero-midground.webp` | 2400×1200 / 2:1 | 是 | 首页中景（果园/植物） |
| home.hero-foreground | `assets/homepage/hero-foreground.webp` | 2400×600 / 4:1 | 是 | 首页前景（草叶/石头），用于遮挡 |
| home.orchard-overview | `assets/homepage/orchard-overview.webp` | 1920×1080 / 16:9 | 否 | 个人果园总览插画 |
| city.guangzhou | `assets/cities/guangzhou.webp` | 1440×1080 / 4:3 | 否 | 广州生态切片 |
| city.shenzhen | `assets/cities/shenzhen.webp` | 1440×1080 / 4:3 | 否 | 深圳生态切片 |
| city.shanghai | `assets/cities/shanghai.webp` | 1440×1080 / 4:3 | 否 | 上海生态切片 |
| city.beijing | `assets/cities/beijing.webp` | 1440×1080 / 4:3 | 否 | 北京生态切片 |
| city.wuhan | `assets/cities/wuhan.webp` | 1440×1080 / 4:3 | 否 | 武汉生态切片 |
| plant.resume-tree | `assets/plant-specimen/resume-tree.webp` | 1600×2000 / 4:5 | 是 | 简历生命树，配 4 个热点（花朵/枝叶/主茎/根系） |
| plant.seed-cluster | `assets/plant-specimen/seed-cluster.webp` | 1440×1080 / 4:3 | 是 | 首页“真实经历”能力卡 |
| plant.seed-anatomy | `assets/plant-specimen/seed-anatomy.webp` | 1440×1080 / 4:3 | 是 | 种子解剖详情 |
| plant.seed-project | `assets/plant-specimen/seed-project.webp` | 800×800 / 1:1 | 是 | 项目经历种子 |
| plant.seed-intern | `assets/plant-specimen/seed-intern.webp` | 800×800 / 1:1 | 是 | 实习经历种子 |
| plant.seed-campus | `assets/plant-specimen/seed-campus.webp` | 800×800 / 1:1 | 是 | 校园活动种子 |
| plant.seed-award | `assets/plant-specimen/seed-award.webp` | 800×800 / 1:1 | 是 | 获奖经历种子 |
| plant.seed-skill | `assets/plant-specimen/seed-skill.webp` | 800×800 / 1:1 | 是 | 技能证书种子 |
| plant.seed-other | `assets/plant-specimen/seed-other.webp` | 800×800 / 1:1 | 是 | 其他经历种子 |
| fruit.resume-plant | `assets/resume-fruit/resume-plant.webp` | 1440×1080 / 4:3 | 是 | 首页“AI 简历生成”能力卡 |
| fruit.version-product | `assets/resume-fruit/version-product.webp` | 1200×900 / 4:3 | 是 | 产品方向简历版本缩略 |
| fruit.version-data | `assets/resume-fruit/version-data.webp` | 1200×900 / 4:3 | 是 | 数据方向简历版本缩略 |
| fruit.version-intern | `assets/resume-fruit/version-intern.webp` | 1200×900 / 4:3 | 是 | 通用实习版本缩略 |
| icon.submitted | `assets/application-icons/submitted.svg` | 256×256 | 是 | 已投递/播种 |
| icon.screening | `assets/application-icons/screening.svg` | 256×256 | 是 | 筛选/萌芽 |
| icon.written | `assets/application-icons/written.svg` | 256×256 | 是 | 笔试/生长开花 |
| icon.interview | `assets/application-icons/interview.svg` | 256×256 | 是 | 面试/开始结果 |
| icon.offer | `assets/application-icons/offer.svg` | 256×256 | 是 | 真实 Offer/成熟 |
| icon.dormant | `assets/application-icons/dormant.svg` | 256×256 | 是 | 拒绝/结束/休眠 |

## 生图提示词方向（可逐张改写）

- 角色：`minimalist 2D illustration of a calm ordinary calf, four legs, bread-shaped body, wide blunt muzzle, small round horns, long pony-like ears, matte ivory ceramic sculpture, soft daylight, cream background, no clothes, no props, no text`
- 五城：`2D editorial illustration of [city] natural terrain, [soil/rock/water/plants], low saturation botanical palette, scientific observation style, no landmarks, no buildings, no text`
- 植物标本：`2D botanical specimen illustration, complete plant with flower/leaves/stem/roots, scientific annotation composition, cream background, soft shadows, no text`
- 种子/果实：`small 2D botanical specimen/fruit illustration, matte ceramic texture, cream background, soft daylight, no text`
- 图标：`minimal 2D line-and-shape icon, moss green and cream, growth stage [x], transparent background, no text`

## 接入方式

页面使用 `data-src` 占位：

```html
<div class="asset-slot" data-src="assets/cities/guangzhou.webp"
     data-alt="广州生态切片" data-label="广州">
  ...
</div>
```

把同名文件放到对应路径，并在 `assets/asset-manifest.json` 将该条目的 `status` 改为 `ready`，刷新即显示；缺失时保留明确占位，不出现破损图标或 404 噪音。不得用简单几何图冒充最终资产。
