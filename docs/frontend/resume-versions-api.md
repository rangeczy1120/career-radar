# 简历版本管理接口说明（给前端组员）

> 后端已实现（分支 `feat/resume-versions-backend`）。基础路径 `/api/resume-versions`；所有接口按登录身份隔离（本地预览未登录为设备身份）。
> 版本是不可变快照：保存时服务端校验事实引用、按当时模板渲染 DOCX 并冻结（含 SHA-256 校验值）；历史版本不随经历库、模板、最新简历变化。
> 上限：每个身份最多 **50** 个版本。

## 0. 接口总览

| 接口 | 方法 | 用途 |
| --- | --- | --- |
| `/api/resume-versions` | GET | 版本列表（轻量摘要，不含正文） |
| `/api/resume-versions` | POST | 保存新版本（服务端渲染并冻结 DOCX） |
| `/api/resume-versions/<versionId>` | GET | 版本详情（含 sections 与事实状态） |
| `/api/resume-versions/<versionId>/export` | GET | 下载冻结 DOCX（模板已删也能下） |

## 1. 保存新版本

```
POST /api/resume-versions
Content-Type: application/json
```

请求：
```json
{
  "name": "陈知远",
  "contact": "chen@example.com | 13800000000",
  "target": "券商行研实习生",
  "jobId": "live-xxx-abc123",           // 可空字符串 = 通用简历
  "template": "finance-classic",         // 模板 id（内置或自定义）
  "items": [                             // 与 /api/resume-builder/export 的 items 结构一致
    {
      "id": "mat-1", "title": "项目名", "role": "核心成员", "period": "2026.01-2026.06",
      "bullets": ["关键词：正文内容"],
      "category": "项目经历",
      "citations": [[{ "id": "f1", "revision": 1, "text": "事实原文" }]]
    }
  ],
  "derivedFrom": null,                   // 可选：从哪个历史版本继续编辑而来（必须属于当前账号）
  "requestId": "uuid"                    // 可选：幂等键，重复提交同 requestId 不产生新版本
}
```

成功 `201`：
```json
{
  "version": {
    "versionId": "a1b2c3d4-...", "createdAt": "2026-12-12T08:00:00.000Z",
    "name": "陈知远", "target": "券商行研实习生",
    "jobId": "live-xxx", "jobCompany": "国金证券", "jobTitle": "研究助理实习生",
    "templateId": "finance-classic", "templateName": "内置 · 金融商科经典单栏（推荐）",
    "profileRevision": 3, "derivedFrom": null,
    "docxChecksum": "64 位 sha256 十六进制"
  }
}
```
重复 `requestId` 再次提交：`200`，返回 `{ "version": {...}, "duplicated": true }`（同一版本，不新增）。

失败：
| HTTP | code | 场景 |
| --- | --- | --- |
| 400 | VALIDATION | 姓名/联系方式为占位符或缺失、items 结构不合法、字段超长 |
| 404 | NOT_FOUND | 岗位或模板已不存在、derivedFrom 不属于当前账号 |
| 409 | VALIDATION | 经历资料已更新（需重新生成草稿）、引用的事实已变更、超过 50 个上限、并发保存冲突 |
| 413 | — | 请求体超过 256KB |
| 401 | — | 未登录（生产网关） |

## 2. 版本列表

```
GET /api/resume-versions
```

成功 `200`：
```json
{
  "versions": [ { "versionId": "...", "createdAt": "...", "name": "...", "target": "...",
    "jobId": "...", "jobCompany": "...", "jobTitle": "...", "templateId": "...", "templateName": "...",
    "profileRevision": 3, "derivedFrom": null, "docxChecksum": "..." } ],
  "count": 2
}
```
按 createdAt 倒序；**不含 sections/docx**，轻量。

## 3. 版本详情

```
GET /api/resume-versions/<versionId>
```

成功 `200`：
```json
{
  "version": { "...同摘要...", "sections": [ { "title": "项目经历", "items": [ { "id": "mat-1", "title": "...", "role": "...", "period": "...", "bullets": ["..."], "category": "项目经历", "citations": [...] } ] } ],
    "factsSnapshot": [ { "id": "f1", "revision": 1, "text": "事实原文" } ] },
  "factStatus": [ { "id": "f1", "revision": 1, "text": "事实原文", "status": "valid" } ],
  "factsMissing": 0,
  "factsChanged": 0,
  "checksum": "64 位 sha256"
}
```

`factStatus.status` 三态（**如实提示，勿编造新证据**）：
- `valid`：引用事实与当前经历库一致
- `changed`：事实已被修订（界面提示"该版本引用的部分事实已更新，导出内容保持当时版本"）
- `missing`：事实已被删除（界面提示"该版本引用的部分事实已不存在，导出内容保持当时版本"）

404：版本不存在或不属于当前账号。

## 4. 导出冻结 DOCX

```
GET /api/resume-versions/<versionId>/export
```

成功 `200`：二进制 DOCX（content-type `application/vnd.openxmlformats-officedocument.wordprocessingml.document`）
- 响应头 `x-checksum-sha256`：保存时计算的校验值，下载后可校验文件未被改动
- **模板被删除后仍可下载**（返回冻结字节，不重新渲染）

## 5. 前端调用方法（api-client.js 建议封装）

```js
// 保存
await requestJson('/api/resume-versions', {
  method: 'POST',
  body: JSON.stringify({ name, contact, target, jobId, template, items, derivedFrom, requestId: crypto.randomUUID() }),
});
// 列表
const { versions } = await requestJson('/api/resume-versions');
// 详情（含 sections，用于"复制为草稿继续编辑"）
const { version, factStatus } = await requestJson('/api/resume-versions/' + id);
// 导出（blob 下载，用 content-disposition 取文件名）
const res = await fetch('/api/resume-versions/' + id + '/export', { headers: { origin: location.origin } });
```

## 6. 与旧 localStorage 数据的兼容（重要）

- 后端**不会**自动读取、迁移或删除旧 `moowork-resume-versions-v1` 数据。
- 旧数据仍由前端按 `localstorage-account-scoping.md` 方案展示（本机数据，标注"本机"）。
- 迁移方式：**用户主动点击**"保存到账号"→ 前端读旧快照 → 组装 `items`（旧快照中 `status === 'generated'` 且含 items 的才可迁移；`incomplete` 素材预览类提示先重新生成）→ 调 POST 保存 → 成功后由用户决定是否删除旧键。**不得自动归属**给当前账号。
- 从历史版本继续编辑：GET 详情 → sections 填充编辑区 → 用户修改 → POST（带 `derivedFrom`）→ 保存为新版本。若详情中的 templateId 已不存在，前端提示"原模板已删除，请选择可用模板"。

## 7. 数据生命周期（已与后端确认）

- **账号初始化数据（reset）**：会连同该账号的简历版本（索引+全部版本对象）一并清理，不遗留私人文件；只清当前身份自己的数据，不会触碰其他账号。
- **账号删除**：功能尚未开放（产品决策中）；实现时将复用同一份按身份哈希的清理清单，同样保证不误删其他账号、不遗留版本文件。
- 前端"初始化网站"按钮会清空版本列表，属预期行为，无需前端额外处理。

## 8. 联调测试清单

| # | 用例 | 预期 |
| --- | --- | --- |
| 1 | 生成草稿后点"保存版本" | 201，版本出现在列表 |
| 2 | 连点两次保存（同 requestId） | 只产生一个版本，第二次返回 duplicated |
| 3 | 姓名未填写时保存 | 400，提示"请先在简历中填写姓名" |
| 4 | 保存后修改事实库再打开详情 | sections 不变，factStatus 出现 changed/missing 提示 |
| 5 | 保存后删除所用模板再导出 | 仍可下载，字节与校验值一致 |
| 6 | 甲保存的版本，乙登录后 | 列表为空，直接访问甲 versionId 404 |
| 7 | 保存 50 个后再次保存 | 409，提示上限 |
| 8 | 导出下载的 DOCX 计算 SHA-256 | 与响应头 x-checksum-sha256 一致 |
| 9 | 历史版本"继续编辑" | 详情 sections 回填编辑区，重新保存后 derivedFrom 指向原版本 |
