# 业务修复记录（B 维护）

> 每轮修复追加一条；记录实际改动、测试证据、协调事项与未完成项。mock 与真实测试严格区分。

## 2026-12-11 第一轮：初始化审计 + P0 修复 + P1 专项测试 + 认证方案

### 审计结论摘要（详细清单见会话报告）

- 基线：main `a4d2c8b`（PR #8 已合并，新版 UI 已接真实接口，旧审计文档 BUSINESS_BINDINGS.md / BUSINESS_HANDOFF.md 落后于代码）。
- 本机实测真实通过：经历库 CRUD 与持久化、事实核验、岗位目录、多渠道搜岗（真实网络渠道 8 个真实岗位入库，AI 分析为演示模式）、PDF 上传下载逐字节一致、Word 导出、设备级数据隔离。
- 未验证：真实 DeepSeek（无 Key）；未实现：申请记录与简历版本后端（`/api/applications`、`/api/resume-versions` 404）。

### 已提交修复（commit `03cb468`，远端 `feat/business-enhancement`）

1. **P0-1 `/api/reset-device` 生产路由**：`worker.mjs` 新增路由与导出 `wipeIdentityData`（Origin/登录/confirm 校验；非设备身份不触碰公共岗位库）；本地预览脚本删除重复实现，只保留 Cookie 轮换并委托正式路由。
2. **P0-3 导出占位符拦截**：`resume-builder.mjs` `/export` 拒绝含"点击填写/待填写/请填写"的姓名与联系方式，返回明确中文提示。
3. **测试**：`scripts/smoke-local.mjs` 新增占位符导出 400、reset-device 四态（400/403/401/200）、重置后私有对象清空且公共 feed 不受影响的断言。

验证：三个 smoke 全部 PASS；curl 与浏览器端到端复测通过（占位符导出 400 且页面提示、填写后导出 DOCX 无占位符残留、reset 后旧设备数据清空）。

### P1-7 证据关联保护：专项测试结论（本轮）

**后端逻辑验证正确，无需修改**：`/api/career-profile/edit` 对未变事实（kind/text/scope/evidenceIds/metrics 相同）保留核验状态；创建时强制 pending、review 到 user_confirmed、再编辑保留 user_confirmed——实测通过（临时脚本 `audit-verification-keep.mjs`）。

**问题在前端 `design-lab/site-mvp/shared/workspace-v2.js` 的 `saveForm`（约 632-655 行），实测确认两个数据丢失路径**（临时脚本 `audit-evidence-retention.mjs`）：

1. **非表单事实被静默删除**：表单只重建 contribution / outcome / background 三类事实，经历的 skill / credential / method / responsibility 等 kind 的事实（AI 提取或迁移产生）在保存时全部消失。
2. **事实文本微调即失配新建**：`oldByText` 按文本全文匹配，改一个字 → 生成新事实（新 ID、evidenceIds 清空、verification 回 pending），证据关联与核验状态静默丢失；autoConfirm 随后把新事实确认，用户无感知。

### 前端协调事项（待 A 实施；B 不直接修改 A 文件）

`design-lab/site-mvp/shared/workspace-v2.js` `saveForm` 建议修改：

1. 构造 `facts` 时，先保留 `existing.facts` 中 kind 不属于 contribution/outcome/background 的全部事实（原样携带 id/evidenceIds/verification 等），表单只更新属于这三类的行。
2. 表单行携带原 fact ID（隐藏字段），文本变化时更新**同一 ID** 的 text（后端会自动 revision+1、verification 回 pending——内容变更需重新核验是预期语义），而不是新建 ID。
3. 建议补充 UI 上"本经历还有 N 条其他事实（技能/证书等）未在此表单显示"的提示，避免用户误解。

验收：编辑经历标题/贡献文本后，其他 kind 事实与未变事实的证据引用、核验状态均不丢失；可参考本文件测试脚本复现。

### MCP 数据隔离分析结论（本轮，暂不修改代码）

- `POST /mcp` 的 `read_career_feed` / `update_career_feed` **保持公共岗位库语义**：其调用者是 Sites 云任务，读写 `career-feed.json` 是生产数据流（`AUTOMATION.md`），不是缺陷；本地预览下与设备 feed 的观感差异源于本地无云任务。
- 不单独做设备级修补；身份解析统一、用户级隔离与 MCP 语义收紧一并纳入账号体系实现（见下）。

### 认证系统技术方案与接口契约（本轮新增，提案未实现）

- 新增 `moowork-kit/docs/development/07-认证与账号体系.md`：身份三态（`user:` / `device:` / 网关注入）、账号与会话 R2 存储（PBKDF2 密码哈希、token 只存哈希）、`/api/auth/{register,login,logout,session,import-device}` 契约与样例、用户级隔离矩阵、显式设备导入（不自动合并）、限流与安全、验收标准、待产品确认项。
- 主契约 `moowork-kit/docs/development/02-接口契约.md` 已登记指针；批准前不视为已实现接口。
- 简历版本与申请记录后端开发暂缓，待账号体系落地后实施。

### 测试记录（本轮）

| 命令 | 结果 | 性质 |
| --- | --- | --- |
| `node build.mjs dist/offline.html` | PASS | 真实构建 |
| `node scripts/smoke-local.mjs` | PASS（含新增断言） | mock fetch |
| `node scripts/smoke-career-profile.mjs` | PASS | mock fetch |
| `node scripts/smoke-job-discovery.mjs` | PASS | mock fetch |
| 证据保留专项脚本 ×2 | 定位结论见上 | 真实 API + 合成数据 |
| 浏览器端到端（经历库/搜岗/导出/reset） | 通过 | 真实链路（AI 为演示模式） |

### 未完成项

- P1 其余项（申请去重、api-client 超时重试、版本快照冻结等）——涉及 A 文件，待协调。
- 真实 DeepSeek 验证——等待提供 API Key。
- 认证体系实现——待契约评审与产品确认。
