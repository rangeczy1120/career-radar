# PR：MOOWORK 首页 + 五功能页完整视觉设计交付（2026-12-10 冻结）

| 项 | 值 |
|---|---|
| 标题 | `feat(moowork): 完整视觉设计交付 — 首页 + 五个功能页（2026-12-10 冻结）` |
| base | `rangeczy1120/career-radar` → `main` |
| head | `yuedou455-afk/career-radar:feat/moowork-visual-mvp`（更新原 PR #7） |
| 视觉合并基准 | `f96f508` / Tag `integrated-visual-20261210` |
| 最终交付 Tag | `visual-delivery-20261210-final` |
| 业务实验分支（不合并） | `experiment/moowork-business-integration` @ `0162980` |

## 变更内容

- 首页最终视觉：巨型字标、推页动画、职业探索序章、金属行业转盘、图书馆长幅、五项能力拖拽画廊、结尾公路 CTA。
- 五个功能页最终视觉：经历库 V2、岗位探索 V2、AI 简历三栏工作台、简历管理、申请记录。
- 共享导航/页脚、响应式与短视口守卫、图标许可、视觉回归证据与录屏。
- 画廊产品预览更新为最终功能页实际截图（新文件名，旧文件保留）。
- 新版设计规范、逐页业务绑定清单、业务团队交接说明、Design Kit。
- 清理已废弃的历史探索档案（仅从交付树移除，Git 历史完整保留）。

## 不包含（明确边界）

- 不接入真实业务 API/AI/数据库；五页仍为视觉原型，数据为示例。
- 不包含申请记录、简历版本历史等原始业务不存在的能力。
- 不修改`src/legacy/app.js` / `index.html` / `src/legacy/style.css` / `src/server/worker.mjs` / `build.mjs` / `package*.json`（与 `e13bac2` 逐字节一致）。
- 业务实验代码已隔离到 `experiment/moowork-business-integration`，不进入本 PR。

## 验证

- 六页 × 五视口（1440×900 / 1280×720 / 1024×600 / 768×1024 / 390×844）：无横向溢出、可滚动到底、0 控制台错误。
- Playwright WebKit 30 组通过（非 Safari.app 实机）。
- 导航：首页 ↔ 五页、页脚、刷新/前进/后退正常。
- 动画：转盘切换、画廊拖拽、结尾文字可重复播放。
- 构建 `node build.mjs dist/offline.html` 通过；三个 smoke 测试通过（Mock，仅证明既有业务未退化）。
- 证据：`design-lab/site-mvp/preview-integration/`（截图 + `integrated-walkthrough-1280x800.mp4`）。

## 设计交付物

- 设计规范：`design-lab/site-mvp/DESIGN_SPEC_20261210.md`
- 业务绑定：`design-lab/site-mvp/BUSINESS_BINDINGS.md` + `docs/business/UI_BUSINESS_MAP.md`
- 团队交接：`design-lab/site-mvp/BUSINESS_HANDOFF.md`
- Design Kit：`design-lab/site-mvp/design-kit/MOOWORK-Design-Kit-20261210.zip`
- SHA-256：见 `design-kit/MOOWORK-Design-Kit-20261210.zip.sha256`（打包后随附，避免自引用）

## 与现有 PR 的关系

- **更新 #7**（同一 head 分支 `feat/moowork-visual-mvp`，快进；不新建重复 PR）。
- **#6** 的设计方向提交已包含在本分支；按用户要求暂不关闭，待本 PR 审核/合并后再处理。
- **#5** 已合并，本分支沿用。
- **#1** 属其他成员，不在本次范围。

## 审阅入口

1. 预览：`python3 scripts/preview-server.py --port 4177` → `http://127.0.0.1:4177/design-lab/site-mvp/`
2. 规范：`design-lab/site-mvp/DESIGN_SPEC_20261210.md`
3. 业务绑定：`design-lab/site-mvp/BUSINESS_BINDINGS.md` + `docs/business/UI_BUSINESS_MAP.md`
4. 团队交接：`design-lab/site-mvp/BUSINESS_HANDOFF.md`
5. Design Kit：`design-lab/site-mvp/design-kit/MOOWORK-Design-Kit-20261210.zip`
6. 合并说明：`docs/project/INTEGRATION_HANDOFF.md`
