# PR：MOOWORK 首页 + 五功能页视觉交付（2026-12-10 冻结）

> 本文件是 PR 描述草稿。**尚未 push、未创建远程 PR、未合并 main、未部署。**

| 项 | 值 |
|---|---|
| 建议标题 | `feat(moowork): visual delivery — home + five workspace pages (2026-12-10 freeze)` |
| base | `main` |
| head | `deliver/moowork-visual-delivery-20261210` |
| 视觉基准 | `f96f508` / Tag `integrated-visual-20261210` |
| 业务实验分支（不合并） | `experiment/moowork-business-integration` |

## 变更内容

- 首页最终视觉：巨型字标、推页动画、职业探索序章、金属行业转盘、图书馆长幅、五项能力拖拽画廊、结尾公路 CTA。
- 五个功能页最终视觉：经历库 V2、岗位探索 V2、AI 简历三栏工作台、简历管理、申请记录。
- 共享导航/页脚、响应式与短视口守卫、图标许可、视觉回归证据与录屏。
- 画廊产品预览更新为最终功能页实际截图（新文件名，旧文件保留）。
- 设计规范、业务绑定清单、业务交接说明与 Design Kit 压缩包。

## 不包含（明确边界）

- 不接入真实业务 API/AI/数据库；五页仍为视觉原型，数据为示例。
- 不包含申请记录、简历版本历史等原始业务不存在的能力。
- 不修改根目录 `app.js` / `index.html` / `style.css` / `worker.mjs` / `build.mjs` / `package*.json`（与 `e13bac2` 逐字节一致）。
- 业务实验代码已隔离到 `experiment/moowork-business-integration`，不进入本 PR。

## 验证

- 六页 × 五视口（1440×900 / 1280×720 / 1024×600 / 768×1024 / 390×844）：无横向溢出、可滚动到底、0 控制台错误。
- Playwright WebKit 30 组通过（非 Safari.app 实机）。
- 导航：首页 ↔ 五页、页脚、刷新/前进/后退正常。
- 动画：转盘切换、画廊拖拽、结尾文字可重复播放。
- 构建 `node build.mjs dist/offline.html` 通过；三个 smoke 测试通过（Mock，仅证明既有业务未退化）。
- 证据：`preview-integration/`（截图 + `integrated-walkthrough-1280x800.mp4`）。

## 审阅入口

1. 预览：`python3 scripts/preview-server.py --port 4177` → `http://127.0.0.1:4177/design-lab/site-mvp/`
2. 规范：`design-lab/site-mvp/DESIGN_SPEC_20261210.md`
3. 业务绑定：`design-lab/site-mvp/BUSINESS_BINDINGS.md` + 根目录 `UI_BUSINESS_MAP.md`
4. 团队交接：`design-lab/site-mvp/BUSINESS_HANDOFF.md`
5. Design Kit：`design-lab/site-mvp/design-kit/MOOWORK-Design-Kit-20261210.zip`（SHA-256 同目录）
6. 合并说明：`INTEGRATION_HANDOFF.md`
