# MOOWORK 全站视觉 MVP

独立视觉预览分支成果：用轻量 HTML/CSS/JS 把 MOOWORK 的主要页面做成统一的二维视觉框架。

- **不是正式站点**：不修改 `index.html`、`style.css`、`app.js`、`build.mjs`，不接业务 API，不写生产数据。
- **不是最终插画**：图片为可替换占位；正式 2D 插画由外部图像工具生成。
- **不改业务**：Worker、事实库、岗位搜集、AI 简历生成、接口与自动化任务均未改动。

## 预览

在仓库根目录运行：

```bash
python3 -m http.server 4173
```

打开：

```text
http://127.0.0.1:4173/design-lab/site-mvp/
```

## 页面

| 页面 | 文件 | 内容 |
|---|---|---|
| 首页 | `index.html` | 品牌首屏、核心能力、个人果园、五城、入口 |
| 我的经历 | `experience.html` | 种子标本、种子解剖、编辑工作台 |
| 探索岗位 | `jobs.html` | 城市切片、筛选、岗位列表与详情 |
| 生成简历 | `resume.html` | 植物总览、逐项配置、AI 三栏工作台 |
| 简历版本 | `versions.html` | 版本卡片、比较与快照边界 |
| 申请记录 | `applications.html` | 求职看板、观测档案、成长状态 |

## 资产接入

1. 按 [ASSET_REQUIREMENTS.md](ASSET_REQUIREMENTS.md) 生成图片。
2. 放到 `assets/` 对应路径，保持文件名一致。
3. 在 `assets/asset-manifest.json` 把对应条目的 `status` 从 `placeholder` 改为 `ready`。
4. 刷新页面；只有 `ready` 的条目会替换占位，缺失时保留占位且不产生 404 噪音。
5. 不把占位图称为最终资产；不在图片里写文字；不把城市地标当主构图。

## 文件权限与集成

| 文件/范围 | 当前处理 |
|---|---|
| `design-lab/site-mvp/**` | 本分支新增，可评审 |
| `assets/moowork/**` | 后续图片资产，艺术负责人交付 |
| `index.html` / `style.css` / `app.js` / `build.mjs` | **A 主责**；本分支未改；正式集成前必须 A 确认 |
| Worker / 事实库 / 搜岗 / AI 生成 / 业务 API | **B 主责**；本分支未改 |
| 开放 PR #1（Career Profile facts） | 未触碰 |
| 生产配置 / 定时任务 / 部署 | 未触碰 |

集成顺序建议：视觉评审 → A 确认文件范围 → A 将 CSS/页面结构接入正式站 → 保留已有 hash/dialog/事件与旧入口 → 三组 smoke 回归 → 非组员试用。

## 验证

- 全站页面在 1440/390 下无页面级横向滚动；导航移动端可横向滚动。
- 占位加载失败不产生破损图标；控制台无业务脚本错误。
- 正式构建 `node build.mjs dist/offline.html` 仍通过；`design-lab` 不进入 `dist`。
- 现有业务代码未修改，已有 smoke 测试未受影响。
