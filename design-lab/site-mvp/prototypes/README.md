# MOOWORK 动态原型（独立验证，不接入首页）

预览入口：

```text
http://127.0.0.1:4173/design-lab/site-mvp/prototypes/
```

## 参考限制

用户指定的最高参考录屏 **`录屏2026-12-10 00.10.00.mov`** 未在桌面、下载或临时目录中找到，因此本轮原型**没有**与这段录屏逐帧对照，也没有用它替代历史设计文档。

此前已观看并保存的 Léo Parpeix 录屏仍可作为次级参考：

`~/Desktop/MOOWORK_开发交接/reference-audit/leo-2026-12-09-recording.mov`

如需按最高参考完成最后校准，请将 `录屏2026-12-10 00.10.00.mov` 放到该目录或提供可访问路径。

## 原型 A：连续镜头推进

`a-camera.html`

- 仅验证首屏 MOO / WORK 连续放大、辅助文字提前退出、摄影差速、下一场景承接。
- 180vh sticky stage；标题 1→3.25×；文案在 0–22% 退出；下一场景在 54–100% 通过 clip-path 从下方承接，并复用同一张金融摄影。
- 不包含行业转盘、作品集、流体光标。
- 0/25/50/75/100% 截图：`~/Desktop/MOOWORK_开发交接/prototypes-evidence/a-*.png`
- 录屏：`~/Desktop/MOOWORK_开发交接/recordings/prototype-a.webm`

## 原型 B：连续作品集

`b-portfolio.html`

- 仅验证三件大幅产品作品的统一比例、相邻作品露出、图片内部视差和下方信息栏。
- 每件作品为 16:10、最大 1080px 的完整产品画面；不使用隐藏到离开视口的 clip 揭示，不叠加资料/AI 建议浮层。
- 图片只做内部 ±4% 视差；信息栏一次轻量入场。
- 0/25/50/75/100% 截图：`~/Desktop/MOOWORK_开发交接/prototypes-evidence/b-*.png`
- 录屏：`~/Desktop/MOOWORK_开发交接/recordings/prototype-b.webm`

## 性能测量（绑定当前代码）

- 设备：Mac（Apple Silicon），Chrome 158 headless，DPR 1，视口 1440×900。
- 原型 A：约 60.1fps，p95 16.8ms，0 个 >50ms 帧。
- 原型 B：约 60.0fps，p95 16.7ms，0 个 >50ms 帧。
- 真实 Safari 尚未验证；不能以 headless Chrome 数据代替实际观感验收。
