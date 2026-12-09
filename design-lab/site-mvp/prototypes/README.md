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

- 三件 16:10、最大 1040px 的完整产品画面横向排列，第一件完整显示、下一件在右侧露出。
- 按住鼠标拖动横向浏览，松手带轻量惯性；支持 `← →` 键盘和触屏横向拖动。
- 鼠标进入时显示 DRAG 光标；图片相对拖拽位移做轻微内部视差。
- 不使用隐藏到离开视口的 clip 揭示，不叠加资料/AI 建议浮层。
- 截图：`prototypes-evidence/b-drag-0/1/2.png`
- 录屏：`recordings/prototype-b.webm`

## 2026-12-10 参考观察后的调整

- B 的作品框改为 1040px 最大宽度、6vh 行距，使下一件作品在视口底部露出；图片保持完整 16:10，不从完全隐藏开始。
- A 的 eyebrow 与辅助文案一起在前 22% 退出，避免与放大标题重叠。

## 性能测量（绑定当前代码）

- 设备：Mac（Apple Silicon），Chrome 158 headless，DPR 1，视口 1440×900。
- 原型 A（滚动放大）：60.0fps，p95 16.7ms，0 个 >50ms 帧；使用约 0.2s 的轻量 scrub 追赶，并用 hero 上移 + 下一场景上推完成衔接。
- 原型 B（鼠标拖拽）：60.3fps，p95 16.7ms，0 个 >50ms 帧。
- 真实 Safari 尚未验证；不能以 headless Chrome 数据代替实际观感验收。
