# 个人求职雷达 V1.1

五城岗位工作台，覆盖广州、深圳、上海、北京、武汉。V1.1 是已发布 ChatGPT Sites 第 32 版的脱敏增量归档。当前仓库包含可复用代码、构建配置和合成示例。源码版本映射见 [变更记录](CHANGELOG.md)。

## 已实现

- 城市、赛道、关键词、收藏和状态筛选，支持按截止日期、核验日期、匹配度排序。
- 岗位详情展示站点已收录的 JD、资格、投递地址、来源、匹配分、修改与学习建议。来源明确的薪资按原口径显示。
- 保存个人 PDF 简历，提取姓名、联系方式、教育、校园活动、技能证书，以及项目和比赛。疑似重复项目进入复核。用于岗位匹配的摘要可独立编辑。
- 项目和比赛共用资料库，支持重命名、原件、公开 GitHub 文件、原文预览及按项目导出。DeepSeek 可整理可读原文，保留人工编辑的简介字段。
- 经历事实库支持迁移旧素材、管理事实及证据、AI 提取和访谈、冲突提示、导入导出和清空前备份。可导入[合成示例](examples/career-profile.synthetic.json)。
- DeepSeek 读取 JD，结合选中项目的简介与切题原文撰写经历。草稿可查看参考资料并编辑，项目和比赛分别排序，沿用上传的 Word 模板导出 DOCX。
- 私有账号资料与密钥设置，岗位数据读取和增量更新 MCP。每日检索由 Sites 关联的云任务执行。

部分 JD 来源仅提供摘要。岗位公开状态和资格以来源核验为准。扫描件需要先做 OCR，当前资料库支持保留原件。

## 构建和验证

已用 Node.js 24 与 npm 核验。在仓库根目录运行以下命令。

```powershell
npm ci
node build.mjs dist/offline.html
node scripts/smoke-local.mjs
node scripts/smoke-career-profile.mjs
```

双击 `dist/offline.html` 可以查看首页、合成岗位和浏览器本地收藏。Worker 模块在 `dist/server/index.js`。运行 `node scripts/preview-career-profile.mjs` 可在本机预览需要后端的功能，默认在 `127.0.0.1:18777` 使用模拟身份、存储和 DeepSeek。

源码 `index.html` 需要构建才能装配占位符。本地预览的可选目录存储只用于开发。正式独立托管需要补齐可信身份、生产存储及调度，详见 [MIGRATION.md](MIGRATION.md)。

## 文档

- [架构与功能边界](ARCHITECTURE.md)
- [数据结构](DATA_SCHEMA.md)
- [项目资料与经历事实库](docs/career-profile.md)
- [MCP 契约](MCP_CONTRACTS.md)
- [每日任务](AUTOMATION.md)
- [阶段变更](CHANGELOG.md)
- [V2、V3 路线图](ROADMAP.md)
- [独立迁移](MIGRATION.md)

仓库使用合成岗位与素材。GitHub 历史保留原有提交顺序、时间和拓扑，涉及个人资料和业务数据的对象、提交者信息和 Sites 项目标识已替换。各 GitHub 提交哈希据此重新计算。原始提交身份与历史可在本地私有 Git bundle 中核对。
