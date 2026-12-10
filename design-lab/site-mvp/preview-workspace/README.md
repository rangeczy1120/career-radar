# 功能页最终冻结预览（2026-12-10）

> 预览地址：`http://127.0.0.1:4174/design-lab/site-mvp/`
> 数据：全部为示例数据（林一 / 示例大学 / 示例公司），非真实账号内容。
> 业务绑定清单：`../BUSINESS_BINDINGS.md`；合并交接：`../MERGE_HANDOFF.md`。

## 本轮状态

- 五个功能页整体视觉已确认；**停止视觉探索**，本轮只做窗口适配、业务审计与交接冻结。
- **经历库 / 岗位探索**为 V2 内容优先版本；**AI 简历 / 简历管理 / 申请记录**保留已确认的上一版视觉。
- 五页统一加载 `shared/layout-guard.css`，并完成共享 CSS/JS 的版本化缓存参数。
- 所有功能的真实业务绑定状态见 `../BUSINESS_BINDINGS.md`；五个设计页目前均为示例数据/本地交互，未连接正式 Worker/API。

## 窗口适配修复

本轮修复：

- 根滚动明确为垂直自动，功能页取消 `scroll-behavior:smooth` 的程序化滚动；正文使用自然文档流与整页滚动。
- 短视口（`max-height:760px`）下移除旧简历/版本工作台的装饰性 `min-height`（740/660/640/620 等），避免无效空白把底部推远。
- 版本比较的固定操作栏改为出现时给 `body` 预留 96px 底部空间，不再覆盖最后一行/页脚。
- 共享 CSS/JS 增加 `?v=20261210f`，避免浏览器继续使用旧版布局逻辑。
- 不取消全部 overflow，不缩小网页，不要求最大化窗口；移动端允许栏位折叠与整页滚动。

验收尺寸（实际 CSS viewport）：

| 尺寸 | 结果 |
|---|---|
| 1440×900 | 五页可滚至完整底部，页脚与最后操作可见；无横向溢出 |
| 1280×720 | 同上 |
| 1024×600 | 同上；AI 简历/简历管理/申请记录底部可达 |
| 768×1024 | 同上 |
| 390×844 | 同上；导航六项可用 |
| 1024×500 / 1280×600（补充短窗） | 同上，最后操作与页脚可通过滚动到达 |

- 实时拖动窗口切换上述尺寸（不刷新）后，滚动高度、页脚和横向布局均更新。
- `body` 不形成第二滚动容器；页脚、最后一行、最后一个操作按钮均可达。
- 版本比较双选时：页脚在 compare dock 上方完整可见；1024×600 与 390×844 均验证。

### 实际录屏

- `recordings/window-scroll-1024x600.mp4`（14.7 秒，1024×600）
  - 顺序：AI 简历 → 简历管理（已选两版，比较栏显示）→ 申请记录（最后一条档案展开）。
  - 每页从顶部滚动到完整底部，页脚和最后操作可见；比较栏不覆盖页脚。
  - 由实际页面逐帧截屏编码，不是剪辑的营销动画。

### 底部适配截图

`adaptation/`：

- `adapt-resume-1024x600-bottom.png`
- `adapt-versions-1024x600-bottom.png`（双版本比较栏 + 页脚）
- `adapt-applications-1024x600-bottom.png`（最后一条申请展开 + 页脚）
- `adapt-resume-390x844-bottom.png`
- `adapt-versions-390x844-bottom.png`
- `adapt-applications-390x844-bottom.png`
- `adapt-experience-1024x600-bottom.png`
- `adapt-jobs-1024x600-bottom.png`

## 视觉截图

| 文件 | 页面 | 内容 |
|---|---|---|
| `experience-v2-1440.png` | 经历库 | 按时间分组的档案列表 + 文档式详情 |
| `experience-v2-gallery-1440.png` | 经历库 | 可选画廊视图；材料摘录 |
| `experience-v2-edit-1440.png` | 经历库 | 就地编辑 |
| `experience-v2-evidence-1440.png` | 经历库 | 材料预览与事实定位 |
| `experience-v2-390.png` / `experience-v2-detail-390.png` | 经历库 | 移动端列表 / 详情 |
| `jobs-v2-discover-1440.png` | 岗位探索 | 发现模式 |
| `jobs-v2-search-1440.png` | 岗位探索 | 搜索模式 + JD/匹配 |
| `jobs-v2-discover-390.png` / `jobs-v2-detail-390.png` | 岗位探索 | 移动端发现 / JD |

## 参考对应（已确认版本）

| 参考 | 具体对应 |
|---|---|
| Linear 2026 design refresh | 工具栏/次要控件降权、减少图标与分隔线、动作位置可预测 |
| Notion 视图与 `Side peek` 官方文档 | 经历库列表/画廊双视图；列表 + 右侧详情 |
| Reactive Resume 开源 dashboard/builder 截图 | 文档缩略图与文档库结构；后续简历页中央 A4 方向 |
| Teal Knowledge Base | 岗位状态、日期、跟进字段；后续申请页 |
| Welcome to the Jungle 公开帮助文档 | 发现/搜索模式与筛选；其登录后结果页未查看 |
| One Page Love / Resurf / Web Field Manual 目录条目 | 宋体/无衬线对比、细分隔、宽留白；实际字体以首页 CSS 为准 |

## 字体、颜色与授权

- 字体全部沿用首页：`Songti SC / Noto Serif SC` 标题；`Source Han Sans / Noto Sans / PingFang` 正文；`Bricolage Grotesque / Space Grotesk` 少量数字；`IBM Plex Mono` 仅事实 ID/文件名。没有新字体文件。
- 颜色沿用 `site.css` 品牌 Token；青柠只用于“已收藏”本地状态。
- 图标：Lucide inline SVG（ISC），见 `shared/LUCIDE_LICENSE.txt`。
- 未复制 Linear、Notion、WTTJ、Reactive Resume、Teal、One Page Love 的源码、图片、字体或受限制内容；摄影只使用项目既有 CC0 `assets/industry/technology.webp` 且标注为行业示意。

## 业务与合并

- 逐页数据来源、网络/存储、接口状态、Mock/未实现能力：`../BUSINESS_BINDINGS.md`。
- 分支、提交、恢复点、共享文件冲突、迁移组件：`../MERGE_HANDOFF.md`。
- 五页当前冻结；后续仅按新请求做 bugfix 或正式业务绑定，不再自行调整视觉。
