# 业务修复记录（B 维护）

> 每轮修复追加一条；记录实际改动、测试证据、协调事项与未完成项。mock 与真实测试严格区分。

## 2026-12-11 第一轮：初始化审计 + P0 修复 + P1 专项测试 + 认证方案

### 审计结论摘要（详细清单见会话报告）

- 基线：main `a4d2c8b`（PR #8 已合并，新版 UI 已接真实接口，旧审计文档 BUSINESS_BINDINGS.md / BUSINESS_HANDOFF.md 落后于代码）。
- 本机实测真实通过：经历库 CRUD 与持久化、事实核验、岗位目录、多渠道搜岗（真实网络渠道 8 个真实岗位入库，AI 分析为演示模式）、PDF 上传下载逐字节一致、Word 导出、设备级数据隔离。
- 未验证：真实 DeepSeek（无 Key）；未实现：申请记录与简历版本后端（`/api/applications`、`/api/resume-versions` 404）。

### 已提交修复（commit `03cb468`，远端 `feat/business-enhancement`）

1. **P0-1 `/api/reset-device` 生产路由**：`src/server/worker.mjs` 新增路由与导出 `wipeIdentityData`（Origin/登录/confirm 校验；非设备身份不触碰公共岗位库）；本地预览脚本删除重复实现，只保留 Cookie 轮换并委托正式路由。
2. **P0-3 导出占位符拦截**：`src/resume/resume-builder.mjs` `/export` 拒绝含"点击填写/待填写/请填写"的姓名与联系方式，返回明确中文提示。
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

- `POST /mcp` 的 `read_career_feed` / `update_career_feed` **保持公共岗位库语义**：其调用者是 Sites 云任务，读写 `career-feed.json` 是生产数据流（`docs/engineering/AUTOMATION.md`），不是缺陷；本地预览下与设备 feed 的观感差异源于本地无云任务。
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

## 2026-12-11 第二轮：认证后端核心功能开发（分支 `feat/auth-account-backend`，待审）

### 已实现（真实后端，无 Mock）

- `POST /api/auth/register`：用户名（3-32，大小写不敏感唯一，NFKC 归一化）+ 密码（12-128）+ 可选邮箱；PBKDF2-SHA256（310,000 次迭代，本机实测 ≈35ms）哈希 + 16 字节随机盐；R2 条件写防并发重复注册；成功自动登录并下发会话 Cookie。
- `POST /api/auth/login`：常数时间比较；用户不存在时用固定哑参数执行完整哈希防时序枚举；成功轮换全新会话令牌（防会话固定）；失败按"用户名+IP"桶限流（15 分钟窗口 5 次失败 → 锁定 15 分钟）。
- `POST /api/auth/logout`：删除当前会话并清 Cookie。
- `GET /api/auth/session`：返回登录态与公开用户信息（不含任何哈希/盐/口令字段）。
- 会话：32 字节随机令牌，R2 只存 SHA-256 哈希；7 天有效期，过期视为未登录；注销立即失效。
- 用户级隔离：Worker 入口解析 `cr_session` → 覆盖身份为 `user:<userId>`；`feedKeyFor` 支持 `user:` 前缀（每账号独立岗位目录副本）；简历/模板/密钥/事实库沿用 `sha256(身份)` 键天然隔离。
- `change-password` / `import-device`：明确返回 501 NOT_IMPLEMENTED（待团队确认/安全方案评审后开放），不伪装成功。

### 安全边界（实现说明）

- 密码与令牌均不存明文；任何响应不回传哈希、盐、令牌。
- Cookie：`HttpOnly; SameSite=Lax; Path=/`，HTTPS 自动加 `Secure`；7 天 Max-Age。
- 写接口统一 Origin 同源校验；登录错误文案不区分"用户不存在/密码错"。
- 账号对象按用户名哈希存储、索引按 userId 存储，与数据键前缀无交集——"初始化数据"（reset）不会触碰账号与会话；账号删除功能本轮未实现，不与重置混淆。
- 身份解析失败（存储故障）回退原身份，不阻断现有网关/设备模式。
- 诚实边界：`oai-authenticated-user-id` 注入头本身是部署网关的信任边界（本地预览直接注入）；带有效会话时覆盖注入值已由测试验证，独立部署需按 MIGRATION.md 补齐网关剔除客户端身份头。

### MCP 与公共岗位库检查（本轮结论）

- `POST /mcp` 保持公共岗位库语义不变（云任务写 `career-feed.json`）；带会话的 MCP 读请求会附加该账号自己的简历摘要，不涉及跨用户泄露；update 仍写公共库。
- 本地预览"未登录=设备身份"为设计行为（游客/设备数据），生产无身份请求由网关兜底。

### 测试结果

| 测试 | 结果 | 性质 |
| --- | --- | --- |
| `node scripts/smoke-auth.mjs`（新增 12 组场景） | PASS | 真实 Worker + 内存/文件存储，认证无 Mock |
| 三个既有 smoke | 全部 PASS | mock fetch（原有口径） |
| 端到端 HTTP 实测（注册→会话→隔离→登出→重登→501→重启持久化） | 11 项通过 + 重启后账号与素材完好 | 真实接口 + 磁盘存储 |

### 发现并修复的缺陷（本轮）

- 本地预览服务器用设备 Cookie 的 `set-cookie` **覆盖** Worker 返回的会话 Cookie，导致首次访问登录态丢失；已改为合并多个 Set-Cookie 头（认证分支提交 `7a5ee2e`）。

## 2026-12-11 第三轮：交付前安全复查与专项补强（认证分支）

### 变更

1. **PBKDF2 参数升至 OWASP 推荐 600,000**（本机 ≈65ms）：不为降低 CPU 而降安全标准；生产 Workers 免费计划无法承载，部署配额列为上线前必办事项（提交 `42fcd0b`）。旧参数账号登录成功后自动重哈希升级。
2. **注册限流**：同一来源 IP 每 60 分钟最多注册 30 个账号（NAT 共享出口可能共享额度；生产另有平台层防护）（提交 `1afee30`）。
3. **身份回退专项测试**：smoke-auth 新增断言——注销后旧 Cookie + 设备注入头不得读到账号素材；过期会话不得回退到任何账号数据；有效会话覆盖伪造注入头。全部通过。
4. localStorage 隔离方案调整为**完整用户 ID** 作 scope，并明确"只是本地数据隔离，不是服务端权限控制"（docs/frontend/localstorage-account-scoping.md）。
5. 新增前后端联调测试清单（docs/frontend/auth-integration-checklist.md，22 项）。

### MCP 权限边界检查（本轮结论，未改行为）

- `POST /mcp` `update_career_feed` 写公共岗位库：当前仅 Origin 同源校验，**无应用层鉴权**，依赖 Sites 网关授权（云任务专用）。本地预览下任何本地请求可写公共 feed——与云任务模拟共用，生产部署前需在网关层限制 MCP 调用方（列入上线前必办）。
- `read_career_feed` 附加的 `resumeProfile` 取自当前解析身份（带会话即该账号自己），不构成跨用户泄露；无会话时为网关身份，与现状一致。
- 登录用户 HTTP 接口均按 `user:` 身份隔离，与公共岗位库无交叉。

### 上线前必须解决的事项（更新）

1. **部署 CPU 配额**：600k PBKDF2 需 Workers 付费计划；免费计划无法运行认证。
2. **网关注入头信任边界**：独立部署须在网关剔除客户端伪造的 `oai-authenticated-user-id`（MIGRATION.md）。
3. **MCP 写接口鉴权**：生产网关需限制 `/mcp` 调用方（仅云任务），防止任意登录用户写公共岗位库。
4. **产品决策未落地**：游客政策、修改密码、设备导入安全方案、账号删除策略（docs/product/auth-decisions.md）。
5. **localStorage 隔离**待前端按协调文档实施；跨设备同步待后端接口（暂缓）。
6. 注册限流为近似计数（R2 条件写，极端并发下略偏），生产可叠加平台层 WAF 限流。


## 2026-12-21 第五轮：F-01 经历库项目原件上传修复（分支 fix/project-source-upload）

### 根因（线上实测 + 本地复现，证据链）

- 旧站 对 multipart 请求体约 **4.4 MiB** 以上：curl 实测 4352KiB 正常到达应用网关（401 密码门禁），4480KiB 起不稳定，4608KiB 起被 Netlify 网关 **413（空响应体）** 或上传中途 **连接重置**（curl 56）。与 Netlify Functions「缓冲请求 6 MB 上限（二进制有效约 4.5 MB）、不可配置」一致。 [访问当前正式站](https://moowork-career-radar-workbench.netlify.app/app/)
- 浏览器 fetch 收到连接重置 → TypeError → 前端统一文案「网络连接失败」，掩盖真实原因；旧版工作台走同一接口（project-materials-ui.js），故同样失败。
- 应用自身上限 8 MiB 与网关 4.4 MiB 不匹配，是问题的本质。

### 已提交修复

1. **前端分片上传**（`design-lab/site-mvp/shared/api-client.js`）：文件 ≤3 MiB 走原单包路径；3–8 MiB 切 3 MiB 分片逐片上传后 `upload-complete` 组装；>8 MiB 上传前即明确提示。单包超时 30s、分片/组装 60s。
2. **后端分片接口**（`src/profile/project-sources.mjs` + `src/profile/career-profile.mjs` 路由）：`POST /project-sources/upload-chunk`（multipart，单片 ≤4 MiB）与 `POST /project-sources/upload-complete`（JSON：name/parts/sections，校验齐全后组装入库）。分片存于项目前缀下 `uploadId.part-N`，组装无论成败均在 finally 清理；uploadId 用 idPattern 校验；组装后走原有 `saveSource`（摘要、去重、8 MiB 上限、格式白名单全部复用）。
3. **健壮性**：`storeUploaded`/`storeUploadedChunk` 对无 content-length 的 chunked 请求不再直接 413，改由字节级校验兜底。
4. **提取文本上限对齐**：前端 `extractSimpleSections` 总字数限 300,000（服务端 320,000），大文本文件不再因提取文本超限而整次失败；原件始终完整保存。
5. **回归测试**：新增 `scripts/smoke-project-sources.mjs`（11 组：单包/分片组装逐字节一致、缺片 409、超限 413、格式 400、非法 uploadId/分片号 400、单片超限 413、分片清理、跨账号隔离、列表元数据）。

### 验证证据

- 全部 7 个 smoke PASS（新增 + 既有 6 个无回归）。
- 本地浏览器实测：TXT/PDF/DOCX/中文名/含空格名小文件 200；7.5 MiB 走 3 片分片 200 且下载 SHA-256 与原文件一致；8.5 MiB 上传前提示「文件超过 8 MiB」且零网络请求；.xyz 明确格式提示；刷新后材料仍在；分片零残留。
- 线上未登录实测：>4.4 MiB 请求体被网关 413/重置（未绕过门禁，仅观察响应）。

### 未完成与协调事项

1. **线上部署验证未做**：站点密码门禁，需部署负责人提供访问密码或临时测试入口，验证小文件上传与分片路径在线上网关下通过。
2. **部署层配置**：Netlify 函数缓冲上限不可配置；若仍需单包直传大文件，需部署负责人改走直传存储或流式网关（另见 MIGRATION.md）。本修复通过分片绕开该限制，无需部署侧改动。
3. **旧版工作台**（project-materials-ui.js）未改前端：线上仍只能传 ≤4.4 MiB 单包；如需对齐需另行立项把分片逻辑移植过去（A 侧文件）。
4. 失败上传若从未调用 upload-complete（如浏览器中途关闭），分片可能残留（无 TTL）；量级为单次 ≤8 MiB、按账号隔离，列为低风险待办。

### 线上验证补充（2026-12-21 晚，站点密码解锁后，虚构数据）

- 注册账号 hopefuleternity 成功；新建虚构项目后实测：小文件（436B TXT）上传 **200 成功**，材料列表/预览/下载正常；7.5 MiB 单包上传被 Netlify 边缘层 **400 空响应**拦截（`server: Netlify`、无 JSON 错误体），页面提示「请求失败（HTTP 400）」（网关另一失败模式为连接重置→「网络连接失败」）。
- 结论：线上小文件路径一直正常，失败仅限大请求体，与根因判断一致；分片修复需部署后在线上复验大文件。
- 测试项目已删除；发现既有问题（非本轮）：删除经历后 project-sources 原件对象未同步清理（436B 虚构孤儿对象残留于账号存储，无删除接口）。

### 交付前复查补充（2026-12-21 深夜）

1. **中断上传的分片清扫**：`upload-chunk` 分片写入带 `uploadedAt` 元数据；每次新上传的 part 0 触发清扫（>24h 的分片删除，最多 3 页 300 个键，失败静默不阻塞上传）；组装成功/失败均清理本次分片。
2. **删除经历与原件关系更正**：前端「删除」调用 `/archive`，仅置 `state='archived'`，经历与 facts/evidenceIds/brief.sourceIds 均保留且可恢复，原件仍被有效引用——**归档时不应清理原件**（清理会破坏恢复与证据追溯）。上轮记录的「孤儿对象」判断有误，已更正：线上验证时留下的 436B 原件属于归档项目，非孤儿。真正的全量清理只在「初始化网站」（`wipeIdentityData` 已含 `project-sources/<id>/` 前缀）。
3. **回归测试扩展**（`scripts/smoke-project-sources.mjs`，11 组）：新增 1MiB/5MiB/7.5MiB/8MiB 各档 SHA-256 逐字节校验、>8MiB 明确 413、重复上传去重（existing=true 且单一对象）、中断分片清扫（陈旧删除/新近保留）、跨账号分片隔离、归档后原件列表仍可读且禁止继续上传。
4. **浏览器实测**：1MiB 单包、5/7.5/8MiB 分片（fetch 路径）与 3.5MiB PDF、4.2MiB DOCX、7.5MiB TXT（UI 文件选择器路径，中文名）全部 200，下载 SHA-256 与磁盘原文件一致；8.5MiB 前端预检拦截（零请求）；既有项目事实与证据无变化。

## 2026-12-22 第六轮：F-02 搜岗异步任务化（分支 fix/job-discovery-timeout）

### 变更

1. **异步搜岗任务**（`src/jobs/job-discovery-task.mjs` 新增 + `src/jobs/job-discovery.mjs`/`src/server/worker.mjs` 路由）：
   - `POST /api/jobs/discover` 带 `async:true` 且 `DISCOVERY_ASYNC_ENABLED=1` 时：预检（简历内容/Key，无 AI 调用）→ 立即返回 taskId；执行体与平台解耦（本地进程内 kick；部署后台函数可用 `/api/jobs/discover-run` 触发同一执行体）
   - `GET /api/jobs/discover-status?task=`：状态/阶段/计时/渠道错误/结果；running 超 3 分钟未心跳 → INTERRUPTED
   - 幂等：taskId = SHA256(账号+参数)，重复提交复用同一任务；queued→running 用 etag 条件写抢锁，杜绝重复执行/重复计费
   - 过期任务（24h）机会式清扫；任务整体 deadline（默认 300s，env 可调）→ TASK_TIMEOUT
   - 严格按账号前缀隔离
2. **同步接口保留**：不带 async 标志行为不变（兼容未切换的部署），响应新增 timings/channelErrors；未启用异步时 async 请求返回 501 ASYNC_DISABLED（部署负责人配 env 后生效）
3. **错误分类**（消除统一 502）：BuilderError/DiscoveryError 带 code——NO_API_KEY、AI_UNAUTHORIZED(401)、AI_INSUFFICIENT_BALANCE(402)、AI_RATE_LIMITED(429)、AI_TIMEOUT(504)、AI_NETWORK、AI_UPSTREAM、NO_SEARCH_RESULTS、NO_VALID_JOBS、NO_CANDIDATE_CONTENT、CONCURRENT_CONFLICT、TASK_TIMEOUT、INTERRUPTED、ASYNC_DISABLED
4. **渠道容错**：runWebSearch 单渠道失败记录 channelErrors 并保留其他渠道结果（原逻辑已部分存在，现补齐记录与透传）
5. **计费保护**：`requestDeepSeek` chat/completions 网络失败仅重试 1 次（原 2 次）；前端 discover/rematch 不再盲目网络重试
6. **前端**（api-client.js + workspace-v2.js，逻辑改动不触视觉）：
   - 异步创建 → 1.5s 轮询 → 完成应用结果/失败展示分类文案；阶段文案：正在分析求职需求/正在检索招聘渠道/正在获取岗位详情/正在进行AI匹配与评分/搜索完成
   - 移除虚假进度条（原定时假进度），进度元素保持隐藏
   - 任务 ID 存按账号作用域的 localStorage，刷新后自动恢复轮询；轮询网络异常 5 次后提示并可刷新恢复；任务 404 → 提示过期并清理
   - 部署未启用异步时 501 自动回退同步路径
   - F-01 分片上传代码完整保留
7. **预览环境**：`DISCOVERY_ASYNC_ENABLED` 默认 1（仅本地预览）；`CAREER_RADAR_PREVIEW_LIVE_AI=0` 强制 Mock AI

### 测试

- 新增 `scripts/smoke-job-discovery-task.mjs` 13 组：快速返回/阶段顺序/逐阶段计时、幂等单次执行、10s/30s 级任务、deadline 超时、402/429/401/无 Key/渠道全挂错误分类、单渠道失败保留结果、INTERRUPTED 恢复、过期清扫、双账号隔离、并发启动保护、同步路径兼容、501 降级
- 全部 8 个 smoke PASS（含 F-01 无回归）
- 浏览器实测（Mock 模式）：异步创建+轮询完成并应用结果；刷新恢复轮询（注入键→刷新→自动轮询→完成→清键）；连点 5 次仅 1 次请求；断网轮询显示「连接中断」并保留任务

### 待部署负责人确认

1. 是否启用 `DISCOVERY_ASYNC_ENABLED=1` 及后台执行体（Background Function 触发 `/api/jobs/discover-run`，或同进程长驻服务）
2. 站点同步函数实际时限（10s/26s/60s）；账号是否为 legacy（Background Functions 需 2025-09-04 后账号）
3. 免费档 credits 消耗评估（背景任务按 GB-hour 计费）

### 未完成/风险

- 真实 AI 测试未执行（遵守费用控制，等待授权；Mock 全程零费用）
- 线上 502/504 一线复现待部署后验证；「10 秒限制」未作为已证实根因写入代码假设（异步开关由部署侧控制）
- 任务结果与岗位 feed 的最终写入仍在执行体内（feed etag 冲突 → CONCURRENT_CONFLICT 任务失败，可重提）

### 第七轮补充（2026-12-22）：真实 AI 测试与缺陷修复

1. **真实 DeepSeek + 真实渠道测试**（3 个虚构求职者场景，本地预览 + 真实 Key）：
   - 金融·证券研究：总 25.96s（analyzing 557ms / searching 5517ms / fetching 0ms / matching 19150ms），7 个岗位（腾讯/美团/牛客/实习僧/BOSS/Moka/飞书/猎聘 渠道）
   - 计算机·后端开发：总 16.79s（595/1053/0/14695ms），8 个岗位（渠道同上 + Lark）
   - 商科·快消市场：总 21.35s（761/972/0/18187ms），7 个岗位（美团市场/沐瞳/乐元素/Garena/Ipsos/泰普尔/丹纳赫等，与「快消/市场营销」关键词基本相关）
   - 岗位均为真实渠道真实链接，AI 匹配分 25-30/22-25/18-20；创建接口 8-17ms 返回 taskId
   - **费用：DeepSeek 余额 5.93 → 4.67，累计 ¥1.26，超过 ¥1 预算上限**——其中第一轮 3 场景后余额显示 5.38（计费结算延迟，读数偏小）；发现超支后立即停止一切真实 AI 调用并恢复 Mock 模式。预算管控失当记录在案：单次真实搜岗实际成本约 ¥0.18-0.24（flash 模型，此前估算偏低），下次测试需按此口径预估。
2. **修复缺陷：阶段上报时机错误**——原实现在阶段「结束时」才上报 phase，导致匹配阶段（最长 19s）期间 UI 显示上一阶段「获取岗位详情」。改为阶段开始时上报 phase（onPhase），结束时记录耗时（onPhaseEnd）；新增 smoke 用例 15（运行中可观测 analyzing→searching→fetching→matching→done）。
3. **内部执行接口加固**：`/api/jobs/discover-run` 支持 `DISCOVERY_RUN_TOKEN` 令牌保护（生产必须配置），无令牌时仅允许本人任务（本地/测试）；新增 smoke 用例 14。
4. **部署交接文档**：`docs/deployment/job-discovery-async.md`（环境变量、后台执行体接线方案 A/B、权限、验收、回滚）。
5. 冲突检查：与 origin/main 无冲突；与 `fix/ui-typesetting-round2` 在 `workspace-v2.js`（搜岗区域）与 `preview-career-profile.mjs` 有重叠，建议排版分支先合并，本分支后 rebase。
6. F-03 关键词/行业准确性问题（本轮观察到部分结果与关键词相关性弱）**仅记录不处理**，下一阶段单独立项。

## 2026-12-22 第八轮：F-03 搜岗数量与准确性（分支 fix/job-search-quality，基于 F-02 分支）

### 变更

1. **检索量放宽**：候选 24→50（`interleaveByChannel(50, 8)`），检索词 3→5（runWebSearch）
2. **用户词优先**：用户关键词经 `expandUserKeywords` 行业同义词展开（金融/证券/咨询/快消/互联网/后端/数据分析 7 类词表）后合并 AI 词置前；`keywordRelevance` 相关性排序（精确 2/同义词 1/泛化 0.5），供给 ≥12 时过滤 0 相关条目
3. **检索与评分分离**：相关性排序后前 10 进 AI 评分池（maxJobs 默认 10），其余以「待评估」真实岗位入库（`buildPendingJob`：scores=null、真实来源/链接/核验日期、不虚构评分与分析；validateJob 放行 scores=null）
4. **批次区分**：每次搜索生成 `batchId` 写入新岗位与响应；历史岗位保留原批次；前端搜索列表分批展示（20/批 + 「加载更多」，复用现有按钮样式）且待评估岗位显示「待评估」
5. 前端完成文案：搜索完成（评分 N · 待评估 M，来源…）；rematch（重新匹配）即按需评分入口，可批量给待评估岗位评分
6. 保留：F-01 分片、F-02 异步任务与阶段上报、前端搜岗记忆逻辑；未改视觉设计

### 测试

- 新增 `scripts/smoke-job-search-quality.mjs` 5 组：金融行研/快消市场/咨询/后端开发四方向（20–50 岗、评分前 10、待评估无虚构分、batchId、用户词优先于 AI 推断、无关岗位过滤、快消场景游戏营销不进评分池）、历史批次并存、rematch 按需评分
- 全部 9 套 smoke PASS（含既有 8 套无回归）
- 浏览器实测（Mock+真实渠道）：金融行研搜索新增 14 岗（评分 8·待评估 6）；「加载更多」20→40 生效；列表含待评估标注

### 未完成/风险

- 真实 AI 复测未做（禁止付费，等待授权）
- 泛化同义词（市场/营销/运营）弱相关岗位仍会进入待评估区（不虚构、可过滤参数后续细化）
- 待评估岗位的城市信息渠道不全时取搜索城市（不伪造）；部分渠道招聘时间信息有限（保持现状）

### 第八轮补充（F-03 二轮优化，同分支）

1. 单渠道上限 8→12（真实渠道数据更充足时减少截断；金融行研实测仅 14 岗主因是当时仅 2 个渠道有返回+8 上限）
2. 词库重构：区分「行业」（金融/证券/咨询/快消/互联网）与「岗位职能」（投行/基金/私募/商业分析/市场研究/品牌营销/管培生/数据分析/后端/产品经理），各自强同义词展开；市场/营销/运营等跨行业泛化词降为 0.5 弱相关
3. 待评估岗位门槛：强相关（≥1）供给 ≥3 条时坚持 ≥1 门槛，仅泛化词命中的岗位（如快消场景的游戏营销）不再混入待评估区
4. 类型组合检索：关键词中的 实习/全职/校招/日常实习 自动转为类型条件（标题/摘要命中过滤），无 UI 改动
5. 去重核查：URL 级去重 + slugifyId 含 URL 哈希，同公司不同岗位不误删（新增 smoke 断言）
6. 加载更多排序：本次批次优先展示（state.lastBatch），计数文案「本次 N · 历史 M」；历史岗位不凑本次
7. 待评估岗位详情/收藏/生成简历/记录申请浏览器实测全部可用（详情显示待评估说明）
8. smoke 扩至 6 组；全部 9 套 PASS；浏览器实测：金融行研+实习条件搜索 10 岗（评分 8·待评估 2），待评估区无无关岗位

### 第八轮三轮补充（F-03 供给与分层，同分支）

1. **供给诊断**（真实渠道 + Mock AI，零费用）：四方向 raw 4–9 条——Mock 模式下网页搜索渠道（tools/search）被 mock 置空是主因；真实 AI 二轮实测 searched 24 条、10 个引擎，供给充足。渠道失败零记录（无 channelErrors）
2. **召回扩展**：复合词展开（词包含行业/职能键时也展开，如 证券研究→证券系同义词）；腾讯/美团检索词 2→3；网页查询 4→6（新增 51job/拉勾）；金融词库补 投研/研究员/固收/权益，新增 行研 职能组
3. **三层分级**：高度匹配（AI 评分）→ 相关岗位（待评估，强相关≥阈值）→ 拓展推荐（仅泛化词弱相关 0.5，最多 20 条，排最后、明确标注、不混入核心）；修复泛化词精确命中计 2 分的缺陷（弱词精确命中改计 0.5）
4. **评分池门槛**：相关供给 ≥5 时，0 相关条目不进 AI 评分池（不允许无关岗位混入核心）；供给不足时允许少量结果、不凑数
5. **阶段计数**：响应新增 stageCounts（raw/typed/candidates/scored/pending），供供给诊断
6. smoke 扩至 7 组（三层分级断言）；全部 9 套 PASS；浏览器实测后端开发方向 5 岗全部评分（Mock 供给少，无待评估/拓展属预期，未凑数）

### 第八轮四轮补充（F-03 终检，同分支）

1. 修复 12 候选→13 展示：真实 AI 对同一岗位页（东财公募 mokahr URL）输出两个标题导致重复，已按 URL 去重（保留首个）
2. 类型强制：搜实习时明确全职/校招岗位剔除；类型不明的标注「类型待核岗位」（不虚构）
3. 检索阶段注入类型词与城市条件（渠道查询追加 实习 等），减少无效候选占用 50 上限
4. 账单复核：4 次真实验收最终费用 ¥1.50（含延迟扣费，初读 ¥0.09 为未结算值），预算内
5. 与 origin/main 无冲突（F-02 PR#19 已合并；前端排版分支未合并但无文件重叠于本分支新增区）
