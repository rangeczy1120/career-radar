// F-02 异步搜岗任务状态管理（与部署平台解耦）：
// - 任务持久化在 R2，按账号前缀严格隔离；
// - 执行体由 kickDiscoveryTask 启动（本地进程内运行），部署环境可用后台函数调用同一切口；
// - 幂等：taskId = 参数摘要，重复提交复用同一任务，避免重复执行与重复计费；
// - 中断恢复：running 状态超过阈值未心跳的标记为 INTERRUPTED；过期任务机会式清扫。
import { runSearchPipeline, discoverCandidate } from './job-discovery.mjs';
import { deepSeekKeyFor } from './resume-builder.mjs';

export const taskTtlMs = 24 * 60 * 60 * 1000;
export const staleRunningMs = 180 * 1000;

const taskPrefix = owner => 'job-discovery-tasks/' + owner.split('/').at(-1).replace(/\.json$/, '') + '/';
const canonicalBody = body => JSON.stringify([
  Array.isArray(body.cities) ? body.cities : [],
  Array.isArray(body.channels) ? [...body.channels].sort() : null,
  typeof body.keywords === 'string' ? body.keywords.trim() : '',
  body.replaceSeed !== false,
  Number(body.maxJobs) || 8,
]);

async function taskIdFor(owner, body) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(owner + '\n' + canonicalBody(body)));
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

export async function readTaskRecord(bucket, owner, taskId) {
  if (!/^[a-f0-9]{64}$/.test(taskId ?? '')) return null;
  const object = await bucket.get(taskPrefix(owner) + taskId + '.json');
  if (!object) return null;
  try {
    const record = await object.json();
    return { ...record, etag: object.etag };
  } catch {
    return null;
  }
}

async function writeTaskRecord(bucket, owner, taskId, record, etag) {
  const key = taskPrefix(owner) + taskId + '.json';
  const { etag: _ignored, ...body } = record;
  return bucket.put(key, JSON.stringify(body), {
    ...(etag ? { onlyIf: { etagMatches: etag } } : {}),
    httpMetadata: { contentType: 'application/json' },
    customMetadata: { expiresAt: String(body.expiresAt || '') },
  });
}

// 机会式清扫过期任务（每次创建任务时执行一次，限页控制成本）
async function sweepExpiredTasks(bucket, owner) {
  const cutoff = Date.now() - taskTtlMs;
  let cursor;
  for (let page = 0; page < 3; page++) {
    const result = await bucket.list({ prefix: taskPrefix(owner), limit: 100, cursor, include: ['customMetadata'] });
    for (const item of result.objects) {
      const raw = item.customMetadata?.expiresAt || '';
      const expired = Number(raw) || Date.parse(raw); // 兼容数字时间戳与 ISO 字符串
      if (expired && expired < cutoff) await bucket.delete(item.key);
    }
    if (!result.truncated) break;
    cursor = result.cursor;
  }
}

export async function createOrResumeTask(bucket, owner, body) {
  const taskId = await taskIdFor(owner, body);
  const existing = await readTaskRecord(bucket, owner, taskId);
  const now = Date.now();
  // 只复用进行中的同参数任务（防止连点重复执行/重复计费）；
  // 已完成/失败/中断的任务说明用户再次发起了搜索，必须重新执行，不能拿旧结果「秒回」
  const staleRunning = existing?.status === 'running' && now - existing.updatedAt > staleRunningMs;
  if (existing && ['queued', 'running'].includes(existing.status) && !staleRunning && now - existing.updatedAt < taskTtlMs) {
    return { taskId, status: existing.status, resumed: true };
  }
  const run = (existing?.run || 0) + 1;
  const record = {
    taskId,
    owner,
    status: 'queued',
    phase: 'queued',
    phases: [],
    timings: {},
    channelErrors: [],
    run,
    request: {
      cities: Array.isArray(body.cities) ? body.cities : [],
      channels: Array.isArray(body.channels) ? body.channels : undefined,
      keywords: typeof body.keywords === 'string' ? body.keywords.trim() : '',
      replaceSeed: body.replaceSeed !== false,
      maxJobs: Math.max(3, Math.min(10, Number(body.maxJobs) || 8)),
    },
    createdAt: new Date(now).toISOString(),
    updatedAt: now,
    expiresAt: now + taskTtlMs,
  };
  const saved = await writeTaskRecord(bucket, owner, taskId, record);
  if (!saved) {
    // 并发下同参数任务已存在：复用
    return { taskId, status: (await readTaskRecord(bucket, owner, taskId))?.status || 'queued', resumed: true };
  }
  await sweepExpiredTasks(bucket, owner).catch(() => {});
  return { taskId, status: 'queued', resumed: false };
}

function publicView(record) {
  return {
    taskId: record.taskId,
    status: record.status,
    phase: record.phase,
    phases: record.phases,
    timings: record.timings,
    channelErrors: record.channelErrors,
    result: record.result || null,
    error: record.error || null,
    createdAt: record.createdAt,
    updatedAt: new Date(record.updatedAt).toISOString(),
  };
}

export async function readTaskStatus(bucket, owner, taskId) {
  const record = await readTaskRecord(bucket, owner, taskId);
  if (!record) return null;
  if (record.status === 'running' && Date.now() - record.updatedAt > staleRunningMs) {
    // 执行体中断（进程退出/部署冻结）且超过心跳窗口：标记中断，允许重新提交恢复
    const failed = {
      ...record,
      status: 'failed',
      phase: 'interrupted',
      updatedAt: Date.now(),
      error: { code: 'INTERRUPTED', message: '搜索任务中断，请重新发起。', retryable: true },
    };
    await writeTaskRecord(bucket, owner, taskId, failed, record.etag).catch(() => {});
    return publicView(failed);
  }
  return publicView(record);
}

// 任务执行体（幂等：只有 queued → running 的 etag 条件写成功者才执行）
export async function executeTask(env, owner, taskId, deps) {
  const record = await readTaskRecord(env.BUCKET, owner, taskId);
  if (!record || ['completed', 'failed', 'running'].includes(record.status)) return;
  const running = {
    ...record,
    status: 'running',
    phase: 'analyzing',
    phases: [],
    timings: {},
    channelErrors: [],
    updatedAt: Date.now(),
  };
  const claimed = await writeTaskRecord(env.BUCKET, owner, taskId, running, record.etag);
  if (!claimed) return; // 其他执行体已接管

  const deadlineMs = Number(env.DISCOVERY_TASK_DEADLINE_MS) || 300 * 1000;
  const persist = async (patch) => {
    const current = await readTaskRecord(env.BUCKET, owner, taskId);
    if (!current || current.status !== 'running') return;
    const next = {
      ...current,
      ...patch,
      ...(patch.phases && { phases: [...new Set([...(current.phases || []), ...patch.phases])] }),
      timings: { ...(current.timings || {}), ...(patch.timings || {}) },
      updatedAt: Date.now(),
    };
    await writeTaskRecord(env.BUCKET, owner, taskId, next, current.etag).catch(() => {});
  };

  try {
    const candidate = await discoverCandidate(env, owner);
    const key = await deepSeekKeyFor(env, owner);
    const result = await runSearchPipeline(env, key, candidate, record.request, deps, {
      deadlineMs,
      onPhase: async (phase) => {
        // 阶段开始即上报：轮询中的前端展示的是「当前」阶段
        await persist({ phase, phases: [phase] });
      },
      onPhaseEnd: async (phase, ms) => {
        await persist({ timings: { [phase]: ms } });
      },
      onChannelError: async (channel, message) => {
        const current = await readTaskRecord(env.BUCKET, owner, taskId);
        if (!current || current.status !== 'running') return;
        await writeTaskRecord(env.BUCKET, owner, taskId, {
          ...current,
          channelErrors: [...(current.channelErrors || []), { channel, message }],
          updatedAt: Date.now(),
        }, current.etag).catch(() => {});
      },
    });
    await persist({ status: 'completed', phase: 'done', phases: ['done'], result, error: null });
  } catch (error) {
    await persist({
      status: 'failed',
      phase: 'failed',
      error: {
        code: error.code || (error?.name === 'TimeoutError' ? 'TASK_TIMEOUT' : 'INTERNAL'),
        message: error.message || '全网搜岗暂时失败，请稍后重试。',
        retryable: !['NO_API_KEY', 'AI_UNAUTHORIZED', 'AI_INSUFFICIENT_BALANCE', 'NO_CANDIDATE_CONTENT'].includes(error.code),
      },
    });
  }
}

// 进程内启动执行（本地预览/测试环境）；部署环境可改用后台函数调用 executeTask
export function kickDiscoveryTask(env, owner, taskId, deps) {
  executeTask(env, owner, taskId, deps).catch(error => {
    console.warn('Discovery task execution failed to start.', error?.message || error);
  });
}
