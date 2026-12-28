# 数据结构

以下定义对应 V1.1 脱敏源码。仓库种子和导入示例均为合成数据。

## 岗位目录

R2 对象名 `career-feed.json`，正文为 `{schema: 2, updated, note, jobs}`。读取时追加 `revision`，值是 R2 ETag，无对象时为 `seed`。写入上限 600 个岗位，每批最多 35 条。日期用 `YYYY-MM-DD`，写入日期按 Asia/Shanghai。

| 字段 | 类型与约束 |
| --- | --- |
| `id` | 稳定字符串，仅小写 ASCII 字母、数字和连字符，最多 80 |
| `company`、`title`、`type`、`source` | 非空字符串，每项最多 700 |
| `cities` | 1–5 项，限广州、深圳、上海、北京、武汉 |
| `tracks` | 1–6 项，每项最多 35 |
| `url`、`apply` | 公开来源与投递地址，HTTPS，投递另允许合法 mailto |
| `deadline`、`checked` | 截止时间可空，已核验日必填。更新的条目和批次日期一致 |
| `status` | `listed`、`closed`、`unknown` |
| `eligibility` | `待确认`、`届别待核`、`门槛不符`、`可考虑` |
| `jd` | 1–8 条岗位摘要或职责片段，单项最多 700 |
| `requirement`、`evidence`、`gaps`、`resume`、`study` | 资格、证据、缺口、建议和训练内容，每项最多 700 |
| `scores` | 依次是 JD 技能 0–40、简历证据 0–35、可迁移性 0–25，三个整数 |
| `salary` | 可省略或为 `null`，对象为 `{label,note?}`，最多 60 / 240 |
| `detail` | 可选，包含 `duties, requirements, extras, conditions, match, rewrite, plan` 数组及 `deliverable, interview` 文本。各数组最多 12 条 |

岗位总分是三项相加。资格与发布日期/截止状态单独展示。省略 `detail` 与 `salary` 会沿用已有记录，明确 `salary:null` 会清除薪资。读取的结构可能由 Worker 在运行时补齐，因此 MCP 导出是应用可读快照。

## 私有资料和附件

认证标识由可信 Sites 握手注入。服务端用 UTF-8 用户 ID 的 SHA-256 十六进制作为对象键的一部分。

| 对象前缀 | 内容与限制 |
| --- | --- |
| `private-resumes/<hash>.json` | `summary` 最多 8,000 字符，`summaryUpdated` 为 ISO 时间。 `file` 可空或为 `{name,size,updated,data}`，PDF 上限 5 MiB，`data` 为 Base64 |
| 同一资料对象的 `materials` | 最多 150 条，每条含 `id,category,title,tags,text,result`，长度上限依次是分类 30、标题 100、标签 150、经历 2,000、结果 700 |
| 同一资料对象的 `selections` | 岗位 ID → 素材 ID 数组。每岗最多 30 条，最多 600 个已保存组合。删除素材时清理引用 |
| `resume-templates/<hash>.json` | 每账号最多 5 个自定义模板，单个 DOCX 最大 2 MiB。每条为 `{id,name,fields,bytes}`，`bytes` 为 Base64 |
| `deepseek-settings/<hash>.json` | `{iv,ciphertext}`，均为 Base64。AES-GCM，随机 12 字节 IV，完整对象路径作为附加认证数据 |

素材分类增加「比赛经历」，保留旧的「科研与竞赛」分类。单次 AI 草稿选择 1–12 条素材。PDF 与模板以 Base64 存储。DeepSeek 密钥另用 AES-GCM 加密，由运行时的 `RESUME_CREDENTIALS_KEY` 解封。

## 经历事实与项目资料

| 对象或字段 | 内容 |
| --- | --- |
| `private-resumes/<hash>.json` 的 `basics` | 姓名、联系方式、教育、校园活动和技能证书。新版可读取缺少新增字段的旧记录 |
| `resumeSync` | PDF 更新时间、同步结构版本、识别/新建/关联计数、待复核项与关联关系。相同版本与原件组合默认跳过再次同步 |
| `careerProfile` 与 `profileRevision` | 账号的长期经历、事实、证据和本地单调修订号。与 R2 ETag 分别用于草稿核对和条件写 |
| `project-sources/<hash>/<experienceId>/` | 文档原件与提取文本分对象保存。每份上限 8 MiB，内容哈希用于重复上传检测 |
| `career-profile-backups/<hash>/<id>.json` | 清空前保存事实库和素材。恢复沿用原经历 ID，重新关联仍保留的项目原件 |

[交换格式 Schema](../../src/profile/career-profile.schema.json) 为 `format: career-profile`、`schemaVersion: 1`。经历支持教育、项目、实习、任职、科研、比赛、组织、技能及其他。事实含方法、职责、结果、量化口径、责任范围、证据 ID、修订号和核验状态。项目及比赛还可包含简介、手动字段及关联原件 ID。

JSON 可直接导入。Markdown 内嵌一个 `career-profile-json` 区块供导入。证据元数据默认可导出，正文摘录是可选项。导入预览拦截同 ID 内容冲突，新事实以待确认导入。旧素材迁移保留经历 ID 和岗位组合，旧原文作为证据来源。项目资料 ZIP 作为便携资料包单独导出。

收藏和动画偏好存在本地浏览器。岗位快照与个人资料分别备份。生产 R2 数据、实际简历和实际模板不随源代码归档发布。
