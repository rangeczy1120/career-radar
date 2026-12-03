# 数据结构

以下定义对应 V1.0 模块中可验证的限制。真实数据存于生产 R2，仓库种子为合成样例。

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

素材分类为教育与课程、实习与工作、项目经历、科研与竞赛、技能与证书、校园与志愿和其他。未修改的早期默认素材可能在读取时套用新版示例扩展。单次 AI 草稿选择 1–12 条素材。PDF 与模板 Base64 不是加密格式。DeepSeek 密钥通过 Sites secret `RESUME_CREDENTIALS_KEY` 解封，密钥不会回显给浏览器。

收藏和动画偏好存在本地浏览器。岗位快照与个人资料分别备份。生产 R2 数据、实际简历和实际模板不随源代码归档发布。
