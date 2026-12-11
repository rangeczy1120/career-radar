# 求职申请记录接口说明（给前端组员）

> 后端已实现（分支 `feat/applications-backend`）。基础路径 `/api/applications`；按登录身份隔离。
> 核心模型：**事件驱动状态**（状态由未撤回事件推导，不取最高等级）+ 独立归档标记 + 岗位/简历版本快照 + `expectedRevision` 乐观锁 + 内容绑定的 `requestId` 幂等。

## 0. 状态与事件对照表

| 事件 type（POST 事件用） | 推导状态 status | 说明 |
| --- | --- | --- |
| （无任何事件） | `preparing` | 待投递（创建时未投递，不生成虚假事件） |
| `submitted` | `applied` | 已投递 |
| `screening_passed` | `screening` | 筛选通过 |
| `written_test` | `written_test` | 笔试 |
| `interview` | `interview` | 面试（可多轮） |
| `offer` | `offer` | Offer（可多份并存，hasOffer=true） |
| `rejected` | `rejected` | 被拒（休眠） |
| `withdrawn` | `withdrawn` | 主动结束（休眠） |
| `retract_event` | （不产生状态） | 撤回事件：携带 `retractsEventId`，使目标事件失效后重算状态 |
| `version_bound` | （不产生状态） | 版本绑定变更留痕（服务端自动生成） |

`archived` 是独立于 status 的归档标记（true/false），不改变求职状态。
`hasOffer` = 是否存在未撤回的 offer 事件（历史有效 Offer 记录，不等于当前状态）。

## 1. 创建记录

```
POST /api/applications
```

请求：
```json
{
  "jobId": "live-xxx",                      // 可空字符串：手动记录外部岗位
  "jobSnapshot": { "company": "外部公司", "title": "外部岗位", "cities": ["远程"], "url": "https://..." },  // jobId 为空时必填
  "resumeVersionId": "ver-xxx",             // 可空：允许先记录后补绑
  "initialStatus": "preparing",             // preparing（默认，不生成投递事件）| applied（用户明确已投递，自动记 submitted 事件）
  "note": "个人备注 ≤2000 字",
  "nextAction": "下一步待办 ≤240 字",
  "nextDate": "2026-12-20",                 // YYYY-MM-DD 或 null（用户本地日期语义，不做时区转换）
  "requestId": "uuid"                       // 可选幂等键
}
```

成功 `201`：返回 `{ application: 摘要 }`。重复同 requestId+同内容：`200 { application, duplicated: true }`；同 requestId+不同内容：`409 IDEMPOTENCY_CONFLICT`。

## 2. 列表

```
GET /api/applications
```
`200 { applications: [摘要], count, revision }`。摘要字段：applicationId/createdAt/updatedAt/status/hasOffer/archived/jobId/jobSnapshot/resumeVersionId/versionSnapshot/nextAction/nextDate/eventCount。**不含 note 与 events**（详情获取）。`revision` 用于后续写操作。

## 3. 详情

```
GET /api/applications/<id>
```
`200 { application: 完整对象（含 note、events 全量）, revision }`。

## 4. 更新（备注/待办/归档/版本绑定）

```
POST /api/applications/<id>
```
请求（`expectedRevision` **必填**，从列表或详情拿）：
```json
{ "expectedRevision": 3, "note": "新备注", "nextAction": "复面准备", "nextDate": "2026-12-22",
  "archived": false, "resumeVersionId": "ver-xxx", "requestId": "uuid" }
```
- 字段传 null 表示清空（note/nextAction/nextDate）；archived 传 true/false 切换。
- `resumeVersionId` 变化 → 自动追加 `version_bound` 事件（note 记录"旧目标 → 新目标"），保留变更历史。
- `expectedRevision` 不匹配 → `409 REVISION_CONFLICT`（提示刷新后重试，**不得用旧页面覆盖**）。

## 5. 追加事件（驱动状态）

```
POST /api/applications/<id>/events
```
请求：
```json
{ "expectedRevision": 4, "type": "interview",
  "occurredAt": "2026-12-15T14:00:00+08:00",   // ISO 带时区，原样保存（面试具体时间用这个）；省略则用服务端当前时间
  "note": "事件备注 ≤500 字", "requestId": "uuid" }
```
撤回事件：`{ "expectedRevision": 5, "type": "retract_event", "retractsEventId": "被撤回事件的 eventId" }`。

## 6. 错误码速查

| HTTP | code | 场景 |
| --- | --- | --- |
| 401 | — | 未登录 |
| 400 | VALIDATION | 字段超长/格式错、事件类型无效 |
| 403 | FORBIDDEN | 非同源请求 |
| 404 | NOT_FOUND | 记录/岗位/版本不存在或不属于当前账号 |
| 409 | REVISION_CONFLICT | expectedRevision 过期（刷新重试） |
| 409 | IDEMPOTENCY_CONFLICT | 同 requestId 不同内容 |
| 409 | — | 超过 200 条上限、事件超 200 条 |
| 413 | — | 请求体 >64KB |

## 7. 时区规则（重要）

- `occurredAt`（面试/笔试具体时间）：ISO 8601 带时区字符串，**原样存储**，前端展示时按用户本地时区格式化。
- `nextDate`（待办日期）：YYYY-MM-DD，语义是"用户日历上的那一天"，不做时区换算。
- `createdAt/updatedAt/recordedAt`：服务端 UTC ISO。

## 8. 旧 localStorage 数据兼容（重要）

- 后端**不会**自动读取、迁移或删除旧 `moowork-applications-v1`。
- 前端可提供"保存到账号"**用户主动**入口：逐条映射旧记录 → POST 创建。映射规则：
  - 旧 `stage` → 从 preparing 起推事件链至对应状态（**只保证最终状态一致，不得凭旧状态编造不存在的投递/笔试/面试事件**——若旧记录没有对应事件明细，只迁移状态，事件记录注明"由本机旧记录迁移"）。
  - 旧 `comms[]`（沟通记录）：**暂不迁移**，本地旧记录**保留不删除**，迁移提示中明确告知"沟通记录仍保留在本机旧数据中"。
  - 旧 `versionId` → 账号中不存在该版本时，不绑定，将版本名写入 note。
- 迁移成功与否均由用户确认，不自动归属。

## 9. 联调测试清单

| # | 用例 | 预期 |
| --- | --- | --- |
| 1 | 创建"待投递"记录 | 201，status=preparing，事件数 0 |
| 2 | 创建"已投递"记录（勾选已投递） | 201，status=applied，事件 1 条 submitted |
| 3 | 追加 interview 事件（带具体时间） | status=interview，occurredAt 原样保留 |
| 4 | 追加 offer 后撤回 | status 回退、hasOffer 变 false |
| 5 | 归档某条记录 | archived=true，status 不变 |
| 6 | 改备注/待办 | 保存成功，详情可见 |
| 7 | 绑定简历版本 | 出现 version_bound 事件（旧→新） |
| 8 | 用过期 revision 提交修改 | 409，提示刷新 |
| 9 | 连点两次同一事件（同 requestId） | 只产生一条事件 |
| 10 | 甲创建记录，乙登录 | 列表为空，访问详情 404 |
| 11 | 创建 201 条 | 409 提示上限 |
