# 项目资料与经历事实库

## 两种维护方式

- **项目资料库**在同一列表管理项目和比赛。支持新建、重命名、归档复用、上传原件、查看或收起原文，以及编辑简介。浏览器从 DOCX、PPTX、文本 PDF、Markdown、TXT 和 JSON 提取文字。每份上限 8 MiB。公开 GitHub 入口每次导入一个文件，路径留空时读取 README。扫描 PDF 可保存，文字识别需另行处理。
- **经历事实库**管理教育、实习、科研、组织、技能及其他经历，同时支持为项目和比赛维护事实。可手动添加、预览旧素材迁移、用粘贴文字或文本笔记提取有原文引句的候选事实、发起 AI 访谈、保留证据以及核对命名、数字和归属冲突。

上传简历 PDF 可同步姓名、联系方式、教育、校园活动、技能证书、项目与比赛。项目同名时复用条目，疑似重复留给用户关联、另建或忽略。岗位匹配摘要仍单独维护。

## AI 与 Word

「保存并整理」「读取并整理」先保存来源，再使用可读片段更新简介。「用 DeepSeek 更新」处理已保存资料，优先使用还未纳入简介的文件。失败后仍可下载原件，手动编辑的简介字段会保留。

简历生成可引用项目简介、相关原文与已核验事实。所选经历的关键词、数字、证据编号和部分职责措辞经代码检查，草稿中的事实最终由用户在预览中核对。Word 导出沿用上传的模板。项目和比赛分栏，各栏按 JD 匹配和证据质量排序。

## 交换与恢复

- [合成示例](../examples/career-profile.synthetic.json) 可以通过事实库的「导入预览」验证。
- JSON 或含唯一 `career-profile-json` 区块的 Markdown 共用版本 1 Schema。默认导出证据元数据，可额外选择文本摘录。同 ID 不同内容会阻止导入，新事实需重新确认。
- 项目资料包提供 Markdown 和 JSON，按项目保存可读资料及证据摘录。生产原件留在授权私有对象存储。重置资料库先备份结构化记录，恢复通过已有项目 ID 重新关联原件。

## 本地开发

```powershell
npm ci
node build.mjs dist/offline.html
node scripts/smoke-local.mjs
node scripts/smoke-career-profile.mjs
node scripts/preview-career-profile.mjs
```

打开 [本机预览](http://127.0.0.1:18777/#workbench)，进入「我的简历 → 项目资料库」。默认使用合成数据、模拟 AI 与内存存储。第二个可选参数可指定本地私有数据目录，例如 `node scripts/preview-career-profile.mjs 18986 .preview-data`。预览只监听回环地址，供开发测试。真实 AI 需显式启用 `CAREER_RADAR_PREVIEW_LIVE_AI=1` 并配置凭据。冒烟测试直接注入模拟响应。

项目的分阶段提取设计参考 CareerWiki 的公开思路，模块在本项目中独立实现。
