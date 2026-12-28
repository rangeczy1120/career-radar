# F-02 异步搜岗部署交接文档（部署负责人使用）

> 分支：`fix/job-discovery-timeout`
> 状态：**代码已完成并在本地验证**；生产切换需部署负责人执行本文档步骤。
> 原则：不设置 `DISCOVERY_ASYNC_ENABLED=1` 前，线上行为与现在完全一致（同步搜岗），零风险。

---

## 1. 背景与架构

当前搜岗流水线（AI 规划 → 多渠道检索 → 岗位页抓取 → AI 匹配评分）实测总耗时 **17–26 秒**（真实 DeepSeek + 真实渠道），远超托管平台同步函数的执行时限，导致线上 502/504。

修复方案：**异步任务 + 轮询**。

```
浏览器 POST /api/jobs/discover {async:true}
        │ 预检（简历内容/Key，无 AI 调用，<50ms）
        ▼
立即返回 { taskId } ──► 任务记录写入 R2：
                       job-discovery-tasks/<账号hash>/<taskId>.json
                       status: queued → running → completed/failed
        │
        ▼ 后台执行体（见第 4 节）
runSearchPipeline()：分阶段上报 phase 与耗时（R2 条件写，etag 抢锁）
        │
        ▼
GET /api/jobs/discover-status?task=<id>  ← 前端 1.5s 轮询
返回 { status, phase, phases, timings, channelErrors, result, error }
```

关键机制（已实现并有回归测试）：

- **幂等**：taskId = SHA256(账号+参数)，重复提交复用同一任务，杜绝重复执行与重复计费；queued→running 用 R2 etag 条件写抢锁，多个执行体并发只跑一次
- **中断恢复**：running 超过 3 分钟无心跳 → 标记 `INTERRUPTED`，用户重提同参数即重跑
- **超时**：任务整体 deadline（`DISCOVERY_TASK_DEADLINE_MS`，默认 300000）→ `TASK_TIMEOUT`
- **清理**：任务过期 24 小时后，新任务创建时机会式清扫（最多扫 300 个键）
- **隔离**：任务按账号前缀存储，跨账号读取返回 404
- **错误分类**：`NO_API_KEY` / `AI_UNAUTHORIZED`(401) / `AI_INSUFFICIENT_BALANCE`(402) / `AI_RATE_LIMITED`(429) / `AI_TIMEOUT` / `AI_NETWORK` / `AI_UPSTREAM` / `NO_SEARCH_RESULTS` / `NO_VALID_JOBS` / `TASK_TIMEOUT` / `INTERRUPTED` / `ASYNC_DISABLED`，前端按 code 展示对应中文提示

## 2. 必需环境变量

| 变量 | 值 | 说明 |
|---|---|---|
| `DISCOVERY_ASYNC_ENABLED` | `1` | 启用异步搜岗；**不设置 = 同步旧行为**（前端遇到 501 自动回退同步） |
| `DISCOVERY_RUN_TOKEN` | 随机长字符串（≥32 位） | 内部执行接口 `/api/jobs/discover-run` 的令牌；**必须设置**（见第 5 节） |
| `DISCOVERY_TASK_DEADLINE_MS` | `300000`（可选） | 任务整体超时，默认 300 秒 |

## 3. R2 存储访问配置

任务状态使用与站点其他数据相同的 R2 绑定（`env.BUCKET`）：

- 读取：`GET /api/jobs/discover-status` 读 `job-discovery-tasks/<hash>/<taskId>.json`
- 写入：任务执行体条件写（`etagMatches`）与自定义元数据（`expiresAt`）

**无需新增绑定**。确保后台执行函数使用与站点函数相同的 R2 绑定与密钥（`RESUME_CREDENTIALS_KEY` 也需要相同——执行体会解密用户的 DeepSeek Key）。

## 4. 后台执行函数及触发方式（二选一）

执行逻辑已完全实现并平台解耦：`src/jobs/job-discovery-task.mjs` 的 `executeTask(env, owner, taskId, deps)`。

### 方案 A（推荐）：部署为后台函数直接调用 executeTask

把站点现有的 `dist/server/index.js` 处理函数复用为两种类型：

1. **同步函数**（现状，处理所有路由）——发现 `POST /api/jobs/discover` 且 `async:true` 时只建任务并「fire-and-forget」启动（当前代码已在进程内 kick，函数冻结会中断执行——见风险 1）
2. **后台函数**（新增）：同一份 `dist/server/index.js`，入口调用：

```js
// 后台函数包装示例（部署侧新增 ~20 行）
export default async (request, context) => {
  const { executeTask } = await import('./job-discovery-task.mjs');
  const owner = await resumeKey(request);           // 依赖网关注入的可信身份头
  const taskId = new URL(request.url).searchParams.get('task');
  await executeTask(env, owner, taskId, deps);      // deps = readFeed/feedKey/validateJob（同 index.js 内构造）
  return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
};
```

触发方式：站点函数在创建任务后，改为调用后台函数（Netlify Background Function 支持 15 分钟执行，响应为 202 即返回）；后台函数内执行完写回 R2。Netlify 配置示例（部署侧 netlify.toml）：

```toml
[functions]
  "discover-runner"
    type = "background"
```

### 方案 B：外部触发内部接口

站点函数创建任务后，由部署侧的定时器/队列调用：

```
POST /api/jobs/discover-run?task=<taskId>
Header: x-discovery-run-token: <DISCOVERY_RUN_TOKEN 的值>
Header: oai-authenticated-user-id: <任务所属用户身份，由可信网关注入>
```

该接口幂等（etag 抢锁），可重复调用；仅执行 `queued` 状态的任务。

## 5. 身份认证与权限控制（已实现）

- `/api/jobs/discover-run`：**fail-closed——必须携带与 `DISCOVERY_RUN_TOKEN` 一致的令牌头才能触发；环境变量未配置时一律 403 拒绝**（不依赖部署人员正确配置，缺失即默认拒绝）；身份头必须来自可信网关注入（部署侧需确保客户端伪造的 `oai-authenticated-user-id` 被剔除——见 MIGRATION.md 既有要求）
- 本地开发/测试：预览与 smoke 环境内置各自的开发令牌，无需部署侧操作
- 任务读写始终按账号前缀隔离；`GET /api/jobs/discover-status` 只能读自己的任务

## 6. 已实现 vs 待部署侧补充

| 项 | 状态 |
|---|---|
| 任务创建/状态/轮询/恢复/清理/幂等/错误分类 | ✅ 已实现并测试（smoke 15 组） |
| 前端异步流程/阶段文案/刷新恢复/防抖/断网提示 | ✅ 已实现（视觉设计待郭芷萱确认） |
| 后台执行体的部署接线（方案 A 包装或方案 B 触发） | ⚠️ 待部署负责人接线（约 20 行） |
| `DISCOVERY_ASYNC_ENABLED` / `DISCOVERY_RUN_TOKEN` 环境变量 | ⚠️ 待部署负责人配置 |

## 7. 部署后验收步骤

1. 配好环境变量与后台执行体后发布；先在一个测试账号验证
2. 发起全网搜岗 → 接口应立即返回 `{taskId}`（<1s），Network 面板出现 `discover-status` 轮询
3. 页面依次显示：正在分析求职需求 → 正在检索招聘渠道 → 正在获取岗位详情 → 正在进行AI匹配与评分 → 搜索完成（均为服务端真实阶段，无虚假进度）
4. 搜索中刷新页面 → 轮询自动恢复
5. 连点「开始检索」→ 只执行一次（AI 调用不翻倍）
6. 另一账号无法看到本账号任务（404）
7. 观察 3–5 次真实搜索不再出现 502/504

## 8. 回滚方案

- **立即回滚**：删除/置空 `DISCOVERY_ASYNC_ENABLED` 环境变量 → 前端收到 501 自动回退同步路径，行为与现状完全一致（同步接口代码原样保留）
- 已建任务记录无需处理（24 小时自动清扫）；任务中残留记录在下次创建时清扫

## 9. 风险与注意

1. **进程内 kick 在函数冻结时中断**：站点同步函数返回后若平台冻结进程，fire-and-forget 的执行会中断 → 任务标记 INTERRUPTED，用户重试。**生产必须接方案 A/B 的后台执行体**；本地预览无此问题（长驻进程）。
2. 免费档 credits：后台函数按 GB-hour 计费，单次任务 20–40 秒消耗很小，但注意月配额。
3. 与 `fix/ui-typesetting-round2` 分支的合并冲突：双方都改了 `design-lab/site-mvp/shared/workspace-v2.js`（对方加了「搜岗记忆」，本分支改了搜岗异步流程）与 `scripts/preview-career-profile.mjs`。建议**排版分支先合并，本分支随后 rebase 解决**：冲突集中在 runDiscover 区域，需保留两边的搜岗记忆保存与轮询逻辑。
