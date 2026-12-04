# 个人求职雷达 V1.0

V1.1 开发分支新增经历事实库。参考项目的代码核对、预览方法和验收范围见 [Career Profile 开发说明](docs/career-profile.md)。

私人五城岗位工作台，覆盖广州、深圳、上海、北京、武汉。V1.0 工程归档取自已发布的 ChatGPT Sites 第 21 版，原始源提交为 `303deb3f9c10ed315f15a822d30337194fc9dc42`。当前仓库包含同一应用代码、构建配置和合成示例。原样源码、原始 Git 历史和业务快照单独保存在本地私有归档。

## 已实现

- 城市、赛道、关键词、收藏和状态筛选，支持按截止日期、核验日期、匹配度排序。
- 岗位详情展示站点已收录的 JD、资格、投递地址、来源、匹配分、修改与学习建议。来源明确的薪资按原口径显示。
- 个人 PDF 简历保存、匹配资料文字维护、简历素材分类和岗位素材组合。
- 上传 Word 模板，DeepSeek 读取已收录的 JD，提炼岗位重点，再基于选中素材撰写关键词前置的经历。页面支持核对和编辑，导出 DOCX。
- 私有账号资料与密钥设置，岗位数据读取和增量更新 MCP。每日检索由 Sites 关联的云任务执行。

部分 JD 来源仅提供摘要。岗位公开状态与资格由核验记录呈现，以来源实际情况为准。PDF 上传和匹配文字维护是两个独立操作。

## 构建和验证

已用 Node.js 24 与 npm 核验。在仓库根目录运行以下命令。

```powershell
npm ci
node build.mjs dist/offline.html
node scripts/smoke-local.mjs
```

双击 `dist/offline.html` 可以查看首页和合成岗位。该模式使用构建内嵌的样例与浏览器本地收藏。Worker 模块在 `dist/server/index.js`。冒烟脚本在本机 Node 中以模拟存储、身份和 DeepSeek 响应运行，不读生产凭据。

直接双击源码 `index.html` 无法装配构建占位符。工程目前没有独立生产 HTTP 监听器、持久化适配器或登录服务。独立托管的工作见 [MIGRATION.md](MIGRATION.md)。

## 文档

- [架构与功能边界](ARCHITECTURE.md)
- [数据结构](DATA_SCHEMA.md)
- [MCP 契约](MCP_CONTRACTS.md)
- [每日任务](AUTOMATION.md)
- [阶段变更](CHANGELOG.md)
- [V2、V3 路线图](ROADMAP.md)
- [独立迁移](MIGRATION.md)

仓库使用合成岗位与素材。GitHub 历史保留原有提交顺序、时间和拓扑，涉及个人资料和业务数据的对象、提交者信息和 Sites 项目标识已替换。各 GitHub 提交哈希据此重新计算。原始提交身份与历史可在本地私有 Git bundle 中核对。
