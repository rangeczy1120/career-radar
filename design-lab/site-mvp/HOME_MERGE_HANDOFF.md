# HOME_MERGE_HANDOFF — MOOWORK 首页最终视觉冻结与集成交接

> 面向：第三位统一集成负责人。
> 状态：首页视觉已由用户确认并冻结，**不再进行视觉探索**。
> 本文件随冻结提交入库；Tag 为 `home-final-visual-20261210`，实际 SHA 以 `git rev-parse home-final-visual-20261210` 为准。

## 0. 版本与位置

| 项 | 值 |
|---|---|
| 工作树 | `<home-worktree>` |
| 分支 | `feat/moowork-visual-mvp` |
| 视觉代码最后变更 | `2d2fa1b`（第二页→第三页交接放慢） |
| 冻结提交 | 本文件所在提交（`git log -1` 查看） |
| 恢复 Tag | `home-final-visual-20261210` |
| 父级基线 | `3ea942d`（与功能页分支的共同分叉点，tag 无） |
| 上一恢复点 | `savepoint-moowork-slow-handoff-v17-2026-12-10`（`2d2fa1b`） |
| 预览 | `http://127.0.0.1:4173/design-lab/site-mvp/` |
| 预览服务 | `python3 scripts/preview-server.py --port 4173`（线程化 + no-store，仅开发预览，不是生产服务） |

首页工作树未推送、未合并、未部署。功能页工作树 `<workspace-worktree>` 未改动（冻结于 `ed8ae53` / `workspace-final-visual-20261210`）。

## 1. 页面结构（自上而下）

| 顺序 | 选择器 | 内容 | 滚动机制 |
|---|---|---|---|
| 1 | `.hero` (`#hero`) | MOOWORK 巨型字 + 摄影拼贴 | 桌面 180vh sticky，字号 1→2.6×，主画面 `yPercent -24` 上推 |
| 2 | `.hero-next`（hero 内） | 墨绿职业探索序章，中庭摄影 | 由首屏时间线以 `power2.inOut` 阻力上推 |
| 3 | `#industries` | 五项精选行业 + 石墨金属转盘 | 桌面 260vh sticky；交接 0–24%，旋转 24–88%（-288°） |
| 4 | `#photo-bridge` | 图书馆长幅摄影 + 文字逐行浮现 | 260vh sticky；scrub 背景 + 可重播时间线 |
| 5 | `#works` | 五项功能横向拖拽画廊 | 原生拖拽/惯性/按钮/键盘/圆点 |
| 6 | `#final-cta` | 公路摄影 + 结尾文字 | 矩形驱动的可重播时间线 |

## 2. 导航与功能入口映射

导航顺序固定：首页 / 经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录；当前页使用 `aria-current="page"`。

| 位置 | 文案 | 目标 |
|---|---|---|
| 品牌 | MOOWORK 哞工 | `index.html` |
| 主导航 ×6 | 首页/经历库/岗位探索/AI 简历/简历管理/申请记录 | 对应六个页面 |
| 首屏 | 开始整理经历 / 探索岗位 | `experience.html` / `jobs.html` |
| 行业区 ×5 | 查看金融/科技/互联网/消费/咨询岗位 | 均为 `jobs.html`（示例入口，未带行业参数） |
| 能力索引 ×5 | 经历库/岗位探索/AI 简历/简历管理/申请记录 | 五个功能页 |
| 画廊卡片 ×5 | 打开经历库/查看岗位/打开 AI 简历/管理版本/查看申请 | `experience/jobs/resume/versions/applications.html` |
| 结尾 ×3 | 建立经历库/探索岗位/生成简历 | `experience/jobs/resume.html` |
| 页脚 ×5 | 五个功能页 | 同上 |

全部 30 个锚点目标均存在；五页目前是视觉原型，尚未连接正式业务（见功能页 `BUSINESS_BINDINGS.md`）。

## 3. 文件与依赖

### 3.1 首页专用（本分支主责）

- `index.html` — 首页全部 DOM
- `shared/home.css` — 首页样式与本地别名（`--paper/--deep/--green`，不覆盖全局 Token）
- `shared/home.js` — 首屏、行业转盘、桥段、画廊、结尾
- `shared/fluid.js` — 仅首屏 WebGL2 流体光标（触屏/reduced-motion/无 WebGL2 不启用）
- `assets/industry/*`、`assets/home/*`、`assets/work/*`（产品截图，其他分支只读）
- `assets/asset-manifest.json` — 素材来源与许可
- 交付树仅保留 `preview/final-20261210/` 与 `preview/final-animation-verified.png`；旧 `preview/` 关键帧、`industry-preview/`、`palette-preview/`、`prototypes/` 已从交付树移除，仅保留在 Git 历史
- `scripts/preview-server.py` — 本地预览（开发用）
- `README.md`、本文件

### 3.2 共享文件（功能页分支主责，首页只读）

- `shared/site.css` — 全站 Token、header/footer/导航/按钮基础类
- `shared/site.js` — 全站基础脚本

本分支自 `3ea942d` 起**未修改** `site.css` / `site.js`、五个功能页、根目录正式文件或 `package.json`。

### 3.3 运行时第三方依赖

- **仅有两项外部依赖**：`gsap@3.12.5` 与 `ScrollTrigger`，来自 `cdn.jsdelivr.net`。
- 无 Google Fonts、无图标库、无其他 CDN。
- 字体为系统字体栈：`Bricolage Grotesque` / `Space Grotesk` / `Source Han Sans SC` / `Noto Sans SC` / `PingFang SC` / `IBM Plex Mono`，**未随包分发**；本机验收使用的是系统回退渲染。正式上线前需确认字体授权与是否需要自托管。
- GSAP CDN 不可用时：`home.js` 在 `!gsap` 分支直接返回，文案与图片静态可见，画廊仍可操作，页面不白屏（无动画）。

### 3.4 摄影与授权（详见 `assets/asset-manifest.json`）

| 文件 | 内容 | 来源 | 许可 |
|---|---|---|---|
| `industry/finance/technology/internet/office/consumer/consulting/nature.webp` | 行业/首屏摄影 | StockSnap.io | CC0 |
| `industry/exploration.jpg` | 第二页中庭人流 | Unsplash / Sebastian Schuster | Unsplash License |
| `industry/backdrop.jpg` | 第三页混凝土+玻璃底图 | Unsplash / Carter Bilawchuk | Unsplash License |
| `home/library.jpg` | 图书馆长幅 | Pexels / Yunus Tuğ | Pexels License |
| `home/final-road.webp` | 结尾公路 | StockSnap.io | CC0 |
| `home/grain.png`、`home/leaf-shadow.png` | 颗粒/叶影纹理 | 本项目生成 | 项目自有 |
| `work/latest-*.jpg` | 五项功能最新界面截图 | 功能页工作树截图 | 项目自有（示例数据） |
| `career-island/*` | 岛屿/苔藓/蕨类 | Unsplash / Robert Mertl、Divyanshu Thapa | Unsplash License（仅原型 C，首页不加载） |

私人参考素材（`~/Desktop/MOOWORK_开发交接/reference-mossline/`、用户录屏、受限商业模板）**从未进入仓库**，不要上传。

## 4. 动画生命周期与控制逻辑

所有 GSAP 逻辑位于 `home.js` 的 `gsap.matchMedia('(min-width: 901px) and (prefers-reduced-motion: no-preference)')` 中；匹配失败时移除 `body.gsap-ready`，内容静态完整。

1. **首屏**：ScrollTrigger `scrub`，`hero` 180vh；字 1→2.6×、主画面上推、`.hero-next` 阻力上推。
2. **第二→三页交接**（`syncWheel`，由行业区 scrub 驱动）：
   - 预置文案淡出 0–8%；第二页摄影淡出 0–14%、位移/缩放 0–20%；
   - 墨绿环境色淡出 0–22%；左栏与转盘进入 6–24%；
   - 旋转 24–88%；`--ind-tint` 在旋转进度内对五个行业色连续插值（无五套时间线）。
   - 上一项/下一项/键盘：`progress = 24% + 64% × 目标比例`。
3. **图书馆桥段**：背景 `yPercent -7→7`、`scale 1.10→1.02` scrub；文字为 paused 时间线，`onEnter/onEnterBack` 重播、整段离开 `pause(0)`；退出雾化按滚动方向恢复。
4. **五项画廊**：拖拽阈值 5px、惯性、相邻露出、鼠标跟随提示、拖拽反色；卡片数动态计算（圆点/边界/计数不硬编码 3）；第五项完整展示；首次进入 nudge 一次。
5. **结尾**：**不使用 ScrollTrigger**。以 `.final-title` 实时矩形判断：`scroll`（passive）进入即 `restart()`、完全离开才 `pause(0)`；`resize` 防抖 180ms 强制同步；`pageshow` 后强制同步。用来规避两件事：整段触发导致文字在屏外播完；视口变化后 ScrollTrigger 缓存位置失效导致永久卡住。
6. **重播**：桥段与结尾均支持同页不刷新重复播放；画廊/行业状态由滚动与交互共同维护。

## 5. 实际测试结果（冻结提交前）

### 桌面 1440×900

- 页高 8409px；0 console 错误；无横向溢出。
- 首屏：wordmark 右边界 750 / 拼贴左边界 776（26px 安全距），全字母完整；推页后 scale 2.6、第二页可见。
- 第二页：标题与摄影加载正常。
- 交接：p≈0.12 时 carry opacity 0.14、env 0.46（放慢后的自然叠化）。
- 行业：5 项；p=0.9 时 05/05、当前转盘卡完整在视口内、环境色 `rgb(32 38 34)`、底图已加载。
- 桥段：进入播放 y=0 → 完全离开重置 y=121.9，连续两轮一致。
- 画廊：5 卡 / 5 点；末页 05/05、next 禁用、第五卡完整在视口内。
- 结尾连续 5 轮（instant 跳转）：每轮 隐藏 y=130 → 进入 150ms y≈65 → 1.5s 后 y=0 / 辅助文案 opacity=1 → 离开重置 y=130。
- 网络：25 个资源；每个脚本/CSS 仅加载一次；**0 个 career-island / mp4 / webm 请求**；唯一外部请求为 GSAP CDN。

### 移动 390×844

- 页高 4619px；无横向溢出；`gsap-ready` 关闭。
- 导航 6 项、首页 `aria-current="page"`；5 个行业项全部可见、转盘隐藏；桥段文字可见；画廊 5 卡/5 点；结尾文字直接可见。

### 真实 Chrome

- `http://127.0.0.1:4173/design-lab/site-mvp/?v=123` 标题正确加载；服务日志 200。
- 关键截图：`preview/final-20261210/`（桌面 01–09、移动 10–12）。

## 6. 已知问题 / 未验证事项

1. **视口变化下 ScrollTrigger 缓存位置会错位**（仅在 Playwright 视口仿真中实测：触发 start/end 变为“真实位置 − scrollY − vh”，行业/桥段 scrub 受影响）。结尾动画已与 ScrollTrigger 解耦，不受影响；真实 Chrome 窗口拉伸未单独复现。若集成后要求“调整窗口后行业区仍正确”，需在 resize 后重建全部 ScrollTrigger 或改为矩形驱动。
2. **GSAP 依赖 CDN**，离线时无动画（但内容完整）。正式站可考虑自托管。
3. **字体未打包**；验收基于本机系统回退。字体授权/自托管未确认。
4. **真实 Safari.app 未人工验收**；此前仅有 Playwright WebKit 26.6 自动检查。
5. 消费品行业仍用咖啡豆摄影，与“品牌”语义对应偏弱。
6. 画廊产品小预览是**截图**（`assets/work/latest-*`），不是实时页面；功能页视觉若再变更需重新截图。
7. 预览服务 `scripts/preview-server.py` 仅本地开发用，生产集成不要依赖它。
8. 五个功能页为视觉原型，**未连接正式业务**；首页所有入口只做跳转。
9. 正式字体、Logo 矢量、首屏原创插画仍未定稿。

## 7. 已废弃设计（禁止重新引入）

- Career Island 首页化：视频飞入、渲染循环、岛内热点、悬浮功能面板。
  - Career Island 原型与 `assets/career-island/*` 已从交付树移除，仅保留在 Git 历史；**首页不引用、不加载**。
- 旧“三个作品”拖拽画廊（已扩展为五项）。
- 单一鼠尾草绿行业背景（已替换为石墨黑 A+C + 随行业环境色 + 摄影底图）。
- 首屏 K 被裁切的旧 wordmark 方案。
- 私有 `reference-mossline` 参考素材/商业模板（仅本地研究，不入库）。
- 页面中的植物/苔藓/环保设备作为功能主视觉。

## 8. 与功能页分支的合并

功能页冻结点：

- 分支 `feat/moowork-workspace-ui`，Commit `ed8ae531c85b4b2c42e94f576f0e5e6a16f287db`，Tag `workspace-final-visual-20261210`。
- 已有 `design-lab/site-mvp/BUSINESS_BINDINGS.md`、`MERGE_HANDOFF.md`。

冲突面分析（`git diff 3ea942d..ed8ae53`）：

- 功能页分支改动：五个功能页 HTML、`shared/workspace*.css/js`、`shared/layout-guard.css`、`shared/LUCIDE_LICENSE.txt`、`preview-workspace/`、上述两份文档。
- **未修改** `shared/site.css`、`shared/site.js`、`index.html`、`shared/home.*`、`shared/fluid.js`。
- 因此预计**无文本冲突**；合并以“功能页分支新增文件 + 修改五个功能页”为主。
- 注意：
  1. 首页 header/footer 依赖 `site.css` 的公共类；合并后先预览首页，确认导航、页脚与按钮未受影响。
  2. `assets/work/*` 是首页画廊的产品截图，功能页分支不得覆盖；若功能页视觉更新，由集成负责人重新截图（新文件名，不覆盖旧文件）。
  3. 五个功能页合并后，首页画廊入口仍指向同名文件，无需改路由。
  4. 合并后运行：`node build.mjs dist/offline.html`、`node scripts/smoke-local.mjs`、`node scripts/smoke-career-profile.mjs`、`node scripts/smoke-job-discovery.mjs`，并双端预览。
- 禁止：推 main、合并 main、部署、直接修改正式业务源码；未经确认不合并两个功能分支。

## 9. 快速复现

```bash
cd <home-worktree>
git checkout feat/moowork-visual-mvp
git rev-parse HEAD          # 或 git rev-parse home-final-visual-20261210
python3 scripts/preview-server.py --port 4173
# 打开 http://127.0.0.1:4173/design-lab/site-mvp/
```
