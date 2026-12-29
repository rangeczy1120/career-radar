<div align="center">

<img src="design-lab/site-mvp/assets/mascot/moo-wave.png" alt="哞工 · 求职雷达小牛" width="168">

# MOOWORK 哞工 · 个人求职雷达

**把真实经历，变成下一次机会。**

经历有据 · 岗位有源 · 简历有版本

[![在线体验](https://img.shields.io/badge/在线体验-moowork--career--radar--workbench.netlify.app-14352A?style=for-the-badge&logo=netlify&logoColor=C9F24A)](https://moowork-career-radar-workbench.netlify.app/app/)

</div>

---

## 1. 项目简介与适用场景

- **目标用户**：需要按不同岗位反复定制简历的大学生与应届求职者；也适用于想系统整理项目 / 实习经历的求职者。
- **解决的问题**：旧简历与项目原件散落、通用 AI 不了解个人材料容易写套话或编数字、不同 JD 需要反复改稿排版、投递版本难以追溯。
- **核心功能**：经历库（原件 → 事实库 → 本人确认）、岗位探索（全网搜岗 + 可投递核验）、AI 简历（按 JD 原句抽取、Word 实景预览、AI 对话修改）、简历管理（不可变版本）、申请记录（投递 / 笔面试日历）。
- **任务边界**：不自动投递、不编造经历或数字；只有本人确认过的事实才进入简历；扫描件不做 OCR（可保留原件），部分 JD 仅提供摘要。

## 认识哞工

哞工是 MOOWORK 的求职雷达小牛，会在每个工作台的右下角陪着你：初次进入新页面时主动讲解功能，之后定期冒出打气的小话，点一下就能再看一遍本页的引导。

<table align="center">
  <tr>
    <td align="center"><img src="design-lab/site-mvp/assets/mascot/moo-wave.png" width="132" alt="挥手引导"><br><sub><b>挥手引导</b><br>带你认清本页功能</sub></td>
    <td align="center"><img src="design-lab/site-mvp/assets/mascot/moo-thinking.png" width="132" alt="思考中"><br><sub><b>思考中</b><br>对照 JD 琢磨修改方案</sub></td>
    <td align="center"><img src="design-lab/site-mvp/assets/mascot/moo-resume.png" width="132" alt="递简历"><br><sub><b>递简历</b><br>排版和改写交给我</sub></td>
    <td align="center"><img src="design-lab/site-mvp/assets/mascot/moo-cheer.png" width="132" alt="开心点赞"><br><sub><b>开心点赞</b><br>应用修改后为你喝彩</sub></td>
  </tr>
</table>

## 在线体验（免配置 API Key）

- **在线体验地址**：https://moowork-career-radar-workbench.netlify.app/app/
- 线上版本已内置完整 AI 服务与独立数据隔离，打开即可体验（站点访问密码请联系项目维护者获取）。
- 如需下载到本地运行，双击根目录 `start-preview.bat` 即可启动（详见 [组员本地启动说明](docs/local-startup.md)；本地启用真实 DeepSeek 需自行复制 `.env.example` 为 `.env` 并填入自己的 `DEEPSEEK_API_KEY`）。

## 五大工作台

| 工作台 | 做什么 |
| :-- | :-- |
| **经历库** | 导入旧简历、上传最大 500 MiB 的项目原件或 ZIP，AI 自动整理成可核对的事实，确认后才会用于求职。 |
| **岗位探索** | 按关键词与城市全网搜岗，自动核验岗位是否仍可投递，剔除已下线或 404 的岗位。 |
| **AI 简历** | 按目标 JD 生成并压进一页 A4，中间直接渲染导出级 Word 实景预览，右侧与 AI 对话修改简历。 |
| **简历管理** | 每次保存都是不可变版本，可回看、对比、复制与导出。 |
| **申请记录** | 投递档案、笔面试日历、待办与关键节点。 |

## 亮点能力

### Word 实景预览

- 新增 `POST /api/resume-builder/preview-docx`，与最终导出走完全相同的模板填充流程，随时可预览，无需先勾选核对框。
- 前端自带 OOXML 渲染器 [`docx-viewer.js`](design-lab/site-mvp/shared/docx-viewer.js)，按 A4 真实页边距、字体、段落边框、制表位和分页渲染 `.docx`，含用户上传的自定义模板；兼容「下划线加长空格」画通栏横线、长空格对齐日期等常见 Word 写法。
- 预览中可在「Word 实景预览」与「直接编辑文字」之间切换，切回时自动重新渲染并检测是否超出一页。

### AI 对话改简历

- 新增 `POST /api/resume-builder/chat`，把目标岗位 JD、当前简历全文、是否超出 A4 和已确认事实一并交给 DeepSeek。
- 严格基于已确认事实：回复中出现的新数字会在卡片上提示用户核实，不编造数据。
- 每条建议以修改前后对比卡片呈现，支持「应用到简历」「全部应用」与「撤销」。

### 哞工向导

- 五个工作台各有一套聚光灯式功能讲解，由哞工站在气泡外讲解，随步骤切换表情。
- 首次进入新页面时有明显的欢迎提示；之后在角落定期做小动作并说一句鼓励的话。
- 首页是产品全景展示，只保留轻量的「向下划动探索」提示和鼓励语，不打断浏览。

### 其他

- 经历事实库支持迁移旧素材、管理事实及证据、AI 提取和访谈、冲突提示、导入导出和清空前备份。可导入[合成示例](examples/career-profile.synthetic.json)。
- DeepSeek 读取 JD，结合选中项目的简介与切题原文撰写经历，项目和比赛分别排序，沿用上传的 Word 模板导出 DOCX。
- 私有账号资料与密钥设置，岗位数据读取和增量更新 MCP。每日检索由 Sites 关联的云任务执行。

部分 JD 来源仅提供摘要。岗位公开状态和资格以来源核验为准。扫描件需要先做 OCR，当前资料库支持保留原件。

## 2. 目录结构

```text
.
├── README.md             # 本说明
├── .env.example          # 环境变量模板（不含真实密钥）
├── .gitignore
├── AGENTS.md / CLAUDE.md # 项目协作规则与 AI 阅读入口
├── src/                  # 业务源码（server / jobs / profile / resume / applications）
├── design-lab/site-mvp/  # 正式站前端（首页 + 五大工作台 + shared 样式脚本）
├── scripts/              # 本地预览、构建辅助与 smoke 回归脚本
├── examples/             # 合成测试数据（career-profile.synthetic.json）
├── moowork-kit/          # 设计规范、协作规范与接口契约
├── docs/                 # 产品 / 工程 / 业务 / 项目 / 历史文档
├── build.mjs             # 构建入口（生成 dist/server/index.js 与 dist/offline.html）
├── start-preview.bat     # Windows 一键启动本地预览
└── package.json
```

## 3. 环境准备与依赖安装

- **环境要求**：Node.js 24 及以上、npm；现代浏览器（Chrome / Edge / Safari / Firefox）。Windows 可双击 `start-preview.bat`，macOS / Linux 用下列命令。
- **依赖安装**（可选国内镜像）：

```bash
npm config set registry https://registry.npmmirror.com
npm ci
node build.mjs dist/offline.html   # 必须构建，dist/ 不入库
```

## 4. API Key 配置与切换说明（供教师与测试者）

- **模型接口协议**：项目运行时调用 **DeepSeek 官方 API**（Chat Completions，OpenAI 兼容格式，默认 `https://api.deepseek.com`；当前代码固定该 Base URL，不读取自定义 `BASE_URL` 环境变量）。模型可用 `DEEPSEEK_MODEL` 切换（默认 `deepseek-flash`，可改 `deepseek-chat`）。
- **方式一（本地 .env）**：复制 `.env.example` 为 `.env`，填入自己的 `DEEPSEEK_API_KEY`（换成自己的 Key 即完成切换）；未配置时自动进入演示模式，仍可走通核心流程。
- **方式二（账号级设置）**：本地打开旧版工作台 `http://127.0.0.1:18777/`，展开页面中的「DeepSeek 设置」可验证并加密保存账号级 Key（新前端 `/app/` 与生成接口读取同一账号级 Key；保存后不回显，不写入仓库）；部署到线上时也可直接配置站点环境变量 `DEEPSEEK_API_KEY`。在线体验站已内置服务，免配置。
- **可选搜索 Key**：`BOCHA_API_KEY` / `TAVILY_API_KEY` / `SERPER_API_KEY`，不填则使用内置公开搜索通道。切勿把真实 Key 写进代码或提交到仓库。

## 5. 启动方式与最小测试样例

**启动**（Windows 直接双击 `start-preview.bat`，或手动执行）：

```bash
npm ci
node build.mjs dist/offline.html
node scripts/preview-career-profile.mjs 18777 .preview-data
```

浏览器打开 `http://127.0.0.1:18777/app/`（本地预览默认使用模拟身份 / 演示模式；在线体验地址见上方，需访问密码）。

**最小可复现样例（约 2–3 分钟）**：

1. 打开 `http://127.0.0.1:18777/app/experience.html` → 点「新建经历」录入一条示例经历（如标题「示例项目」、一条贡献要点），保存后点「确认」使其成为已确认事实。也可参考 `examples/career-profile.synthetic.json`（字段：`format: career-profile`、`schemaVersion: 1`、`experiences`、`evidence`）。
2. 打开「AI 简历」→ 选择目标岗位（如内置示例岗位）→ 左侧勾选刚确认的经历素材 → 点「生成简历」。
   **预期输出**：中间出现 A4 Word 实景预览（含该经历）；无 Key 的演示模式生成示例草稿，有 Key 时由 DeepSeek 生成并通过引用 / 数字校验。
3. 右侧「AI 对话改简历」输入「把这段经历再精简一点」→ **预期**：出现修改前后对比补丁卡，点「应用到简历」后预览即时更新，可「撤销」。
4. 点顶部「导出 Word」→ 勾选「我已核对内容无误」（未勾选时会自动定位并弹确认框）→ **预期**：下载文件名形如 `姓名 - 岗位 - 投递简历.docx`，内容与左侧实景预览一致。
5. 自动化自检（预期全部输出 `PASS`）：

```bash
node scripts/smoke-local.mjs
node scripts/smoke-career-profile.mjs
node scripts/smoke-resume-chat.mjs
```

## 构建和验证

已用 Node.js 24 与 npm 核验。在仓库根目录运行以下命令。

```powershell
npm ci
node build.mjs dist/offline.html
node scripts/smoke-local.mjs
node scripts/smoke-career-profile.mjs
```

双击 `dist/offline.html` 可以查看首页、合成岗位和浏览器本地收藏。Worker 模块在 `dist/server/index.js`。运行 `node scripts/preview-career-profile.mjs` 可在本机预览需要后端的功能，默认在 `127.0.0.1:18777` 使用模拟身份、存储和 DeepSeek。

旧版工作台源码 `src/legacy/index.html` 需要构建才能装配占位符。本地预览的可选目录存储只用于开发。正式独立托管需要补齐可信身份、生产存储及调度，详见 [MIGRATION.md](docs/engineering/MIGRATION.md)。

## 仓库导航

正式站前端在 [design-lab/site-mvp/](design-lab/site-mvp/)，从 [首页](design-lab/site-mvp/index.html) 和 [共享组件](design-lab/site-mvp/shared/) 开始。旧版工作台单独放在 [src/legacy/](src/legacy/)，可在构建后打开 `dist/offline.html` 查看。

| 要做什么 | 文件位置 |
| --- | --- |
| 查看产品需求 | [产品愿景](docs/product/PRODUCT_VISION.md) · [需求与状态](docs/product/PRODUCT_REQUIREMENTS.md) · [路线图](docs/product/ROADMAP.md) · [设计规范](docs/product/DESIGN_GUIDELINES.md) |
| 理解业务流程 | [功能清单](docs/business/BUSINESS_FUNCTION_INVENTORY.md) · [界面与业务映射](docs/business/UI_BUSINESS_MAP.md) · [回归报告](docs/business/BUSINESS_REGRESSION_REPORT.md) |
| 了解系统设计 | [架构](docs/engineering/ARCHITECTURE.md) · [数据结构](docs/engineering/DATA_SCHEMA.md) · [MCP 契约](docs/engineering/MCP_CONTRACTS.md) · [自动化](docs/engineering/AUTOMATION.md) · [迁移指南](docs/engineering/MIGRATION.md) |
| 参与协作 | [项目背景](docs/project/PROJECT_CONTEXT.md) · [交接说明](docs/project/INTEGRATION_HANDOFF.md) · [待办](docs/project/TODO.md) · [团队规范](moowork-kit/README.md) |
| 追溯变更 | [更新日志](docs/history/CHANGELOG.md) · [开发日志](docs/history/DEVELOPMENT_LOG.md) · [决策记录](docs/history/DECISION_LOG.md) |

### 源码入口

| 模块 | 目录 | 主要内容 |
| --- | --- | --- |
| 服务入口 | [src/server/](src/server/) | 请求路由、账号与会话 |
| 岗位探索 | [src/jobs/](src/jobs/) | 岗位数据、搜岗和后台任务 |
| 经历库 | [src/profile/](src/profile/) | [经历事实库](docs/career-profile.md)、项目资料、来源与校验规则 |
| AI 简历 | [src/resume/](src/resume/) | 简历生成、版本、PDF 解析与 Word 导出 |
| 申请记录 | [src/applications/](src/applications/) | 申请状态与追踪 |

构建和预览命令仍在仓库根目录运行。[构建入口](build.mjs) 生成 `dist/server/index.js` 和配套模块。[脚本目录](scripts/) 包含本地预览与回归测试，[示例目录](examples/) 提供合成数据。

仓库使用合成岗位与素材。GitHub 历史保留原有提交顺序、时间和拓扑，涉及个人资料和业务数据的对象、提交者信息和 Sites 项目标识已替换。各 GitHub 提交哈希据此重新计算。原始提交身份与历史可在本地私有 Git bundle 中核对。

<div align="center">
<img src="design-lab/site-mvp/assets/mascot/moo-cheer.png" alt="哞工为你加油" width="96">
<br>
<sub>哞～每一段认真走过的经历，都会发光的。</sub>
</div>
