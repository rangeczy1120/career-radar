# 前端协调任务：api-client 请求加固（超时与重试）

> 提交给前端组员（A）。由业务侧（B）在真实 AI 联调中发现并确认：DeepSeek 相关接口耗时 2-40 秒，前端无超时控制，网络抖动即失败且用户无法区分原因。
> 文件位置：`design-lab/site-mvp/shared/api-client.js`（A 维护；B 不直接修改）。
> 相关既有任务：经历编辑证据保留修复见 `docs/frontend/fix-evidence-retention.md`（仍在待办，请一并排期）。

## 一、问题确认（真实联调实测）

| 接口 | 实测耗时 | 当前前端行为 | 风险 |
| --- | --- | --- | --- |
| `POST /api/jobs/discover` | 20-40s | 无超时，Promise 无限等待 | 页面一直转圈；用户重复点击并发请求 |
| `POST /api/jobs/rematch` | 7-13s | 同上 | 同上 |
| `POST /api/resume-builder/draft` | 2-4s | 同上 | 同上 |
| `POST /api/career-profile/organize-from-resume` | 1-2s | 同上 | 同上 |
| 其余接口 | <500ms | 正常 | — |

`requestJson`（api-client.js 约 14-25 行）无 `AbortSignal.timeout`、无重试；`exportResume`（约 136-151 行）同样无超时。

## 二、建议修复

1. **超时**：`requestJson` 增加超时参数，默认 15s；DeepSeek 相关调用按上表传入更长超时（discover 60s、rematch 45s、draft 45s、organize 40s）。超时错误提示"请求超时，请稍后重试"。
2. **防重复提交**：上述四个慢接口调用期间禁用触发按钮（各页面已有 `state.busy` 的请复用），busy 期间再次点击直接忽略。
3. **错误区分**：`requestJson` 已携带 `err.status` 与后端 `error` 文案——超时/断网（TypeError）单独提示"网络连接失败，请检查网络"，与业务错误（400/409/429 等）区分展示。
4. **重试**：仅对**超时与断网**（非 4xx）自动重试 1 次（间隔 1s），业务错误不自动重试。
5. **导出接口**：`exportResume` 同样加 30s 超时；下载失败提示保留当前编辑内容。

## 三、验收标准

1. 断网状态下点击"AI 全网搜岗"→ 15s 内出现"网络连接失败"提示，页面不再无限转圈。
2. 搜岗进行中再次点击按钮 → 不发起第二个请求。
3. 后端返回 429/409/400 等业务错误 → 直接展示后端文案，不自动重试。
4. 网速慢但请求正常 → 不误报超时（discover 完整跑完仍成功）。
5. 各页面状态徽标（"生成中…"等）在超时/失败后正确复位。

## 四、不涉及的事项（B 侧已确认）

- 后端侧 DeepSeek 请求已有 3 次重试与超时（`resume-builder.mjs requestDeepSeek`），前端只需处理用户侧体验。
- 申请记录/简历版本的后端开发已启动，前端相关页面联调待后端契约就绪后另行协调。
