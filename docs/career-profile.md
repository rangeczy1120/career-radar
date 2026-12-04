# V1.1 经历事实库

## CareerWiki 源码核对

参考提交为 `9de878af4e4811e38a5fd13ff8437b1f55911c10`。仓库未发现许可证文件或许可声明，本分支独立实现相应工作流。

| CareerWiki 实现 | 在 Career Radar 的应用 |
| --- | --- |
| `src/ingest.py` 分类后分多次提取档案、岗位、技能、教育、成果或项目，并实际写入 Markdown 页 | 两次有界 DeepSeek 调用先识别经历，再提取带可逐字核对引句的候选事实。用户保存后仍逐条确认 |
| `src/wiki.py` 本机文件目录、索引和写入日志 | R2 沿用账号隔离和 ETag 条件写。经历、事实和证据有独立 ID，JSON 与 Markdown 共享交换格式 |
| `src/lint.py` 由模型提出缺页、矛盾和关联问题 | 检查相同经历名、日期差异、数字或归属冲突，人工决定是否合并或标为争议 |
| `src/generate.py` 按 JD 关键词优先放入相关角色和项目，模型生成后渲染 HTML | 沿用本项目的 JD 分析、关键词和 DOCX 模板。仅送出所选经历中的已确认事实，生成要点附事实引用 |

源文件可对照 [多轮提取](https://github.com/researchsite/careerwiki/blob/9de878af4e4811e38a5fd13ff8437b1f55911c10/src/ingest.py)、[Wiki 存储](https://github.com/researchsite/careerwiki/blob/9de878af4e4811e38a5fd13ff8437b1f55911c10/src/wiki.py)、[审查](https://github.com/researchsite/careerwiki/blob/9de878af4e4811e38a5fd13ff8437b1f55911c10/src/lint.py) 与 [生成](https://github.com/researchsite/careerwiki/blob/9de878af4e4811e38a5fd13ff8437b1f55911c10/src/generate.py)。

## 开发预览

在开发分支根目录执行以下命令。

```powershell
npm ci
node build.mjs
node scripts/preview-career-profile.mjs
```

在本机打开 [开发预览](http://127.0.0.1:18777/#workbench)，进入「我的简历 → 经历事实库」。预览只监听本机地址，使用合成岗位、进程内数据和模拟 AI，重启清空。正式环境的已存 API Key 机制在 Worker 中继续可用。

## 操作路径

1. 预览旧素材迁移，再确认。保留旧素材原文、稳定 ID、岗位组合和原 PDF。
2. 手动新增经历，或读取 TXT／Markdown、粘贴资料并同意送给 DeepSeek。选中候选经历核对原文引句，再保存。
3. 为事实补充责任归属、证据和量化结果。确认后的事实才可以用于已迁移账号的定制简历。
4. 可对一段经历发起 AI 追问，或查看词面去重及冲突提醒。修改事实会重新进入待确认。
5. 从旧生成器选岗位、经历和模板。核对要点引用后继续导出 DOCX。新接口生成岗位推荐之外的私人内容，原 MCP 工具、岗位分数和定时任务契约沿用旧版本。

默认导出含结构化事实与证据元数据。Markdown 的唯一 `career-profile-json` 区块是可导入的载荷。导入先预览，同 ID 冲突会拦下提交，已有条目和核验状态保持原样。个人证据文件与密钥不随文件导出。

## 验证与待扩展

```powershell
node build.mjs
node scripts/smoke-local.mjs
node scripts/smoke-career-profile.mjs
```

冒烟覆盖旧接口、迁移一次写入、账号隔离、事实改变后失效、原文提取、导入去重、同 ID 冲突以及带引用的 Word 导出。AI 调用在这些测试中使用受控返回。浏览器验证使用上面的本机预览。

这一分支的资料提取入口支持粘贴文字和文本笔记。PDF／DOCX 直接抽取、OCR、同 ID 冲突的逐字段合并和多人岗位匹配层留待后续。生成的引文通过结构、账号、数字、单位和常见角色表述检查，语义仍需用户在预览中核对。

该分支使用归档仓库中的合成数据和 Sites 项目标识占位符。生产切换前需把代码增量移入真实私有 Sites 源码，并在隔离 R2 完成回滚测试，再由账号主人确认迁移。
