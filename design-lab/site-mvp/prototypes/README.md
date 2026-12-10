# MOOWORK 动态原型（独立验证，不接入首页）

预览入口：

```text
http://127.0.0.1:4173/design-lab/site-mvp/prototypes/
```

## 参考限制

用户实际保存到桌面的最高参考录屏为 **`录屏2026-12-10 00.59.55.mov`**（34.2s），已保存到：

`~/Desktop/MOOWORK_开发交接/reference-audit/leo-2026-12-10-recording.mov`

实际观察到的段落：0–2s 3D 花朵首屏；4–12s 巨型排版与大量留白、文字状态变化；14–22s 大幅项目图片与产品界面；24–26s 全幅书架摄影 + 巨型文字；28–30s 产品画廊；32–34s 档案列表。本轮原型 A/B 按“正常滚动、巨型排版、大幅作品、相邻露出、克制运动”调整，但仍未逐帧复刻该录屏。

## 原型 A：连续镜头推进

`a-camera.html`

- 仅验证首屏 MOO / WORK 连续放大、辅助文字提前退出、摄影差速、下一场景承接。
- 180vh sticky stage；标题 1→3.25×；文案在 0–22% 退出；下一场景在 54–100% 通过 clip-path 从下方承接，并复用同一张金融摄影。
- 不包含行业转盘、作品集、流体光标。
- 0/25/50/75/100% 截图：`~/Desktop/MOOWORK_开发交接/prototypes-evidence/a-*.png`
- 录屏：`~/Desktop/MOOWORK_开发交接/recordings/prototype-a.webm`

## 原型 B：可拖拽作品集

`b-portfolio.html`

- 三件 16:10、最大 1040px 的完整产品画面横向排列，页数固定 01/03，第一件完整显示、下一件在右侧露出；没有第四页或额外尾部空白。
- 按住鼠标拖动横向浏览，松手带轻量惯性；支持 `← →` 键盘和触屏横向拖动。
- 鼠标进入时显示跟随光标的“按住拖拽”提示（米白底/深绿字，拖动时反色），不使用右上角固定提示；图片相对拖拽位移做轻微内部视差。
- 不使用隐藏到离开视口的 clip 揭示，不叠加资料/AI 建议浮层。
- 截图：`prototypes-evidence/b-drag-0/1/2.png`
- 录屏：`recordings/prototype-b.webm`

## 原型 C：Career Island（静帧 + 图层版）

`c-career-island.html`

- 360vh 滚动故事：浮空植物岛 + 标题 → 图层推镜进入苔藓内部 → 五项能力热点 → 白色能力概览面板。
- 使用真实摄影静帧（苔藓岩石、蕨类、雾林）与前景图层，不冒充实时三维或连续飞入视频。
- 五个热点（经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录）可点击打开玻璃卡片，含真实产品预览与功能入口；支持 Esc 关闭。
- 面板列出全部五项能力，保证任意功能都有直接访问路径。
- 素材：`assets/career-island/island.jpg`、`moss.jpg`、`fern.jpg`、`small-rock.jpg`（Unsplash，Robert Mertl / Divyanshu Thapa）；`preview-versions.jpg` / `preview-applications.jpg` 为本项目演示页截图。许可见 `assets/asset-manifest.json`。
- **素材缺口**：连续飞入视频、透明前景蕨类、完整岛屿底片尚未生成；需要通过高质量图像/视频生成补充后，才能达到原参考的连续镜头质感。本原型不替换原型 B，待用户视觉验收。
- 验证：1440×900 与 390×844 无横向溢出；热点、弹窗、面板可用；`prefers-reduced-motion` 下隐藏内部图层、保留标题与面板。

## 2026-12-10 Career Island 专项复核（资产阻塞）

- 用户复核确认：当前森林羽化静帧不满足“完整浮空岛”要求；本轮停止在该素材上继续叠加 UI/装饰。
- 已在私有目录 `~/Desktop/MOOWORK_开发交接/reference-mossline/` 用原 Mossline 素材复现参考构图/视频帧缓存，并制作 MOOWORK 私有构图研究（标题、前景遮挡、热点、方案 A/B）；**参考素材不提交仓库、不作为最终资产**。
- 缺失资产与生成规格：`~/Desktop/MOOWORK_开发交接/CAREER_ISLAND_ASSET_BRIEF.md`（完整岛屿静帧、透明 cut-out、透明前景蕨类、连续飞入视频、岛内静帧）。
- 在 A–E 资产交付前，`c-career-island.html` 仅为占位机制版，不接入首页、不替换原型 B。

## 2026-12-10 实机复验

- 预览 `http://127.0.0.1:4173/design-lab/site-mvp/prototypes/`（`python3 -m http.server 4173`），1440×900，0 console 错误。
- A：0→720px 正向放大与下一场景推入完成，回滚到 0 完整复原（标题 scale 2.6→1、下一场景回到视口下方）；页面末尾 `outro` 90vh 为原型结束标记，非空白事故。
- B：首屏第一件完整、下一件右侧露出，01/03 正确；鼠标拖拽、惯性、`← →` 键盘均可切页，末页钳制无第四页。
- 修复：作品计数器此前只在 pointermove 时刷新，键盘切页与惯性滑动后仍显示旧页码；已在 `momentum()` 与 `keydown` 中同步调用 `updateCount()`。
- 复验：键盘 01→02→03、末页钳制、回退 02、惯性滑到 03，计数均随页面更新。

## 2026-12-10 参考观察后的调整

- B 的作品框改为 1040px 最大宽度、6vh 行距，使下一件作品在视口底部露出；图片保持完整 16:10，不从完全隐藏开始。
- A 的 eyebrow 与辅助文案一起在前 22% 退出，避免与放大标题重叠。

## 性能测量（绑定当前代码）

- 设备：Mac（Apple Silicon），Chrome 158 headless，DPR 1，视口 1440×900。
- 原型 A（滚动放大）：60.0fps，p95 16.7ms，0 个 >50ms 帧；0.35s 轻量 scrub，标题放大 1.4 时间单位，下一场景 1.0 时间单位 power2.inOut 上推，hero 同步上移，形成更慢、更带阻力的推页。
- 原型 B（鼠标拖拽）：60.3fps，p95 16.7ms，0 个 >50ms 帧。
- 真实 Safari 尚未验证；不能以 headless Chrome 数据代替实际观感验收。
