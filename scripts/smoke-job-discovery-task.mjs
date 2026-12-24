// F-02 异步搜岗任务冒烟：幂等、阶段、计时、错误分类、中断恢复、清扫、隔离、同步兼容
// 运行前先 node build.mjs 生成 dist/server。全程使用桩数据，不发任何真实网络/付费 AI 请求。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import worker from '../dist/server/index.js';

/* ---------- 可控桩 ---------- */
const AI = {
  delayMs: 0,
  failStatus: null, // 401/402/429/500 注入
  chatCalls: 0,
  hang: false,
};
const CHANNELS = { failNowcoder: false, failAll: false, delayMs: 0, noExcerpt: false };
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- 内存 BUCKET（etag + customMetadata + list 游标） ---------- */
const values = new Map();
const BUCKET = {
  async list({ prefix, cursor, limit = 100, include }) {
    const keys = [...values.keys()].filter(key => key.startsWith(prefix));
    const start = Number(cursor || '0');
    const page = keys.slice(start, start + limit);
    const truncated = start + page.length < keys.length;
    return {
      truncated,
      cursor: truncated ? String(start + page.length) : undefined,
      objects: page.map(key => {
        const item = values.get(key);
        return { key, ...(include?.includes('customMetadata') && item.customMetadata ? { customMetadata: item.customMetadata } : {}) };
      }),
    };
  },
  async get(key) {
    const value = values.get(key);
    if (!value) return null;
    return { etag: value.etag, body: value.body, json: async () => JSON.parse(new TextDecoder().decode(value.body)) };
  },
  async put(key, body, { onlyIf, customMetadata } = {}) {
    const previous = values.get(key);
    if ((onlyIf?.etagMatches && onlyIf.etagMatches !== previous?.etag) || (onlyIf?.etagDoesNotMatch && previous)) return null;
    const etag = crypto.randomUUID();
    values.set(key, { etag, body: typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body), customMetadata });
    return { etag };
  },
  async delete(key) { values.delete(key); },
};
const env = {
  BUCKET,
  DEEPSEEK_API_KEY: 'synthetic-smoke-key',
  DEEPSEEK_MODEL: 'deepseek-flash',
  DISCOVERY_ASYNC_ENABLED: '1',
  DISCOVERY_TASK_DEADLINE_MS: '300000',
  DISCOVERY_RUN_TOKEN: 'smoke-internal-token',
};
const origin = 'https://jobs.test.invalid';
const ownerHeader = { 'oai-authenticated-user-id': 'smoke-task-owner' };

/* ---------- fetch 桩：渠道静态数据 + DeepSeek 可控延迟/错误 ---------- */
globalThis.fetch = async (url, options) => {
  const target = typeof url === 'string' ? url : url.url;
  if (CHANNELS.delayMs) await sleep(CHANNELS.delayMs);
  const failChannel = name => {
    if (CHANNELS.failAll) throw new TypeError('all channels down');
    if (name === 'nowcoder' && CHANNELS.failNowcoder) throw new TypeError('nowcoder down');
  };
  if (target.includes('api.deepseek.com/v1/tools/search')) {
    if (CHANNELS.failAll) throw new TypeError('search down');
    const summary = CHANNELS.noExcerpt ? '' : '负责经营数据分析';
    return Response.json({ results: [
      { title: '数据分析实习生 - 深圳', url: 'https://www.zhipin.com/job/900001', summary, ...(CHANNELS.noExcerpt ? {} : { content: '虚构内容' }), site_name: 'BOSS直聘' },
      { title: '数据产品实习生', url: 'https://www.shixiseng.com/intern/900002', summary, ...(CHANNELS.noExcerpt ? {} : { content: '虚构内容' }), site_name: '实习僧' },
    ] });
  }
  if (target.includes('api.deepseek.com/chat/completions')) {
    AI.chatCalls++;
    if (AI.hang) return new Promise(() => {});
    await sleep(AI.delayMs);
    if (AI.failStatus) return new Response(JSON.stringify({ error: { message: 'injected' } }), { status: AI.failStatus });
    const payload = JSON.parse(JSON.parse(options.body).messages[1].content);
    let out;
    if (payload.mode === 'job_search_plan') {
      out = { profileSummary: '桩', targetRoles: ['数据分析实习生'], keywords: ['数据分析'], queries: ['数据分析 实习 招聘'] };
    } else if (payload.mode === 'job_discovery_match') {
      out = { jobs: (payload.searchResults || []).slice(0, 8).map((item, idx) => ({
        company: idx % 2 ? '示例科技' : '蓝鲸数据',
        title: item.title.split('-')[0].trim(),
        type: '实习岗位',
        source: item.sourceChannel,
        cities: ['深圳'],
        tracks: ['数据分析'],
        jd: [item.snippet],
        scores: [30, 24, 18],
        url: item.url,
        apply: item.url,
        deadline: null,
        eligibility: '可考虑',
        status: 'listed',
        requirement: '桩数据',
        evidence: '桩数据',
        gaps: '桩数据',
        resume: '桩数据',
        study: '桩数据',
      })) };
    } else {
      out = {};
    }
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(out) } }] });
  }
  if (target.includes('nowcoder.com/np-api/u/job/search')) {
    failChannel('nowcoder');
    return Response.json({ code: 0, msg: 'OK', data: { datas: [{ id: 1, recruitType: 2, jobName: '牛客岗位', jobCity: '深圳', jobCityList: ['深圳'], graduationYear: '2027届', salaryType: 1, salaryMin: 200, salaryMax: 300, recommendInternCompany: { companyName: '牛客公司' }, ext: JSON.stringify({ infos: '桩', requirements: '桩' }) }] } });
  }
  if (target.includes('careers.tencent.com')) return Response.json({ Code: 200, Data: { Posts: [] } });
  if (target.includes('zhaopin.meituan.com')) return Response.json({ data: { list: [] } });
  if (target.includes('boards-api.greenhouse.io')) return Response.json({ jobs: [] });
  if (target.includes('html.duckduckgo.com')) return new Response('<html></html>', { status: 200, headers: { 'content-type': 'text/html' } });
  return new Response('', { status: 404 });
};

/* ---------- 请求助手 ---------- */
const send = async (path, { ownerId = 'smoke-task-owner', data, method = data ? 'POST' : 'GET', internalToken } = {}) => {
  const headers = { origin };
  if (ownerId) headers['oai-authenticated-user-id'] = ownerId;
  if (internalToken) headers['x-discovery-run-token'] = internalToken;
  let body;
  if (data) { headers['content-type'] = 'application/json'; body = JSON.stringify(data); }
  const response = await worker.fetch(new Request(origin + path, { headers, method, body }), env);
  const text = await response.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch {}
  return { status: response.status, data: parsed };
};
const discoverAsync = data => send('/api/jobs/discover', { data: { ...data, async: true } });
const statusOf = taskId => send('/api/jobs/discover-status?task=' + encodeURIComponent(taskId));
const waitDone = async (taskId, timeoutMs = 90_000) => {
  const t0 = Date.now();
  let last = null;
  while (Date.now() - t0 < timeoutMs) {
    last = await statusOf(taskId);
    if (['completed', 'failed'].includes(last.data?.status)) return last;
    await sleep(200);
  }
  return last;
};

/* ---------- 建库：上传简历 + 建立经历事实库 ---------- */
{
  const pdf = new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF');
  const form = new FormData();
  form.set('action', 'resume');
  form.set('revision', 'new');
  form.set('summary', '数据分析方向在校生（虚构桩数据）');
  form.set('file', new File([pdf], 'smoke-resume.pdf', { type: 'application/pdf' }));
  const headers = { origin, 'oai-authenticated-user-id': 'smoke-task-owner' };
  const response = await worker.fetch(new Request(origin + '/api/resume', { headers, method: 'PUT', body: form }), env);
  assert.equal(response.status, 200);
}

/* ============ 用例 ============ */

// 1. 异步创建快速返回 + 阶段顺序 + 真实计时
{
  AI.delayMs = 600;
  const t0 = Date.now();
  const created = await discoverAsync({ keywords: '数据分析', cities: ['深圳'], maxJobs: 8 });
  assert.equal(created.status, 200);
  assert.equal(created.data.async, true);
  assert.match(created.data.taskId, /^[a-f0-9]{64}$/);
  assert(Date.now() - t0 < 2000, '创建接口应快速返回（实测 ' + (Date.now() - t0) + 'ms）');
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'completed');
  assert.deepEqual(done.data.phases, ['analyzing', 'searching', 'fetching', 'matching', 'done'], '阶段顺序');
  for (const phase of ['analyzing', 'searching', 'fetching', 'matching']) {
    assert(done.data.timings[phase] >= 0, '阶段计时存在：' + phase);
  }
  assert(done.data.result.discoveredCount >= 1);
  assert(done.data.result.feed.jobs.length >= 1);
}

// 2. 幂等：重复提交同一参数 → 同 taskId、单次执行
{
  AI.delayMs = 500;
  const callsBefore = AI.chatCalls;
  const payload = { keywords: '数据产品', cities: ['深圳'], maxJobs: 8 };
  const first = await discoverAsync(payload);
  const second = await discoverAsync(payload);
  assert.equal(first.data.taskId, second.data.taskId, '同参数同 taskId');
  assert.equal(second.data.resumed, true);
  await waitDone(first.data.taskId);
  assert.equal(AI.chatCalls - callsBefore, 2, '单次执行仅 2 次 AI 调用（规划+匹配），无重复计费');
  // 已完成的任务再次提交同一参数：应重新执行一次搜索，不能复用旧结果
  const callsBeforeRerun = AI.chatCalls;
  const rerun = await discoverAsync(payload);
  assert.equal(rerun.data.taskId, first.data.taskId, '同参数仍用同一 taskId（覆盖旧记录）');
  assert.equal(rerun.data.resumed, false, '已完成任务再次提交会重新执行');
  const rerunDone = await waitDone(rerun.data.taskId);
  assert.equal(rerunDone.data.status, 'completed');
  assert.equal(AI.chatCalls - callsBeforeRerun, 2, '重新执行仅 2 次 AI 调用');
}

// 3. 不同参数 → 不同 taskId
{
  const a = await discoverAsync({ keywords: '数据分析', cities: ['深圳'], maxJobs: 8 });
  const b = await discoverAsync({ keywords: '产品经理', cities: ['深圳'], maxJobs: 8 });
  assert.notEqual(a.data.taskId, b.data.taskId);
  await waitDone(b.data.taskId);
}

// 4. 模拟 10s / 30s 级任务：任务机制不受执行时长影响
{
  AI.delayMs = 8000;
  const t0 = Date.now();
  const created = await discoverAsync({ keywords: '数据分析 慢任务十秒', cities: ['深圳'], maxJobs: 8 });
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'completed');
  const elapsed = Date.now() - t0;
  assert(elapsed >= 8000 && elapsed < 30_000, '10s 级任务实测 ' + elapsed + 'ms');
}
{
  AI.delayMs = 26_000;
  const created = await discoverAsync({ keywords: '数据分析 慢任务三十秒', cities: ['深圳'], maxJobs: 8 });
  const done = await waitDone(created.data.taskId, 60_000);
  assert.equal(done.data.status, 'completed');
  assert(done.data.timings.matching >= 26_000, '30s 级任务匹配阶段计时');
  AI.delayMs = 0;
}

// 5. 任务整体超时（deadline 机制，模拟 60s+ 任务被截止）
{
  const longEnv = { ...env, DISCOVERY_TASK_DEADLINE_MS: '2500' };
  const sendLong = async (path, opts) => {
    const headers = { origin };
    if (opts.ownerId) headers['oai-authenticated-user-id'] = opts.ownerId;
    if (opts.data) headers['content-type'] = 'application/json';
    const response = await worker.fetch(new Request(origin + path, {
      headers, method: opts.data ? 'POST' : 'GET', body: opts.data ? JSON.stringify(opts.data) : undefined,
    }), longEnv);
    return { status: response.status, data: await response.json() };
  };
  AI.delayMs = 8000;
  const created = await sendLong('/api/jobs/discover', { ownerId: 'smoke-task-owner', data: { keywords: '超时任务', cities: ['深圳'], maxJobs: 8, async: true } });
  const done = await (async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 15_000) {
      const s = await sendLong('/api/jobs/discover-status?task=' + created.data.taskId, { ownerId: 'smoke-task-owner' });
      if (['completed', 'failed'].includes(s.data?.status)) return s;
      await sleep(200);
    }
    return { data: null };
  })();
  assert.equal(done.data.status, 'failed');
  assert.equal(done.data.error.code, 'TASK_TIMEOUT');
  AI.delayMs = 0;
}

// 6. 错误分类：余额不足 / 限流 / 密钥无效 / 无 Key / 无搜索结果
for (const [status, code, retryable] of [[402, 'AI_INSUFFICIENT_BALANCE', false], [429, 'AI_RATE_LIMITED', true], [401, 'AI_UNAUTHORIZED', false]]) {
  AI.failStatus = status;
  const created = await discoverAsync({ keywords: '错误注入-' + status, cities: ['深圳'], maxJobs: 8 });
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'failed', '注入 ' + status);
  assert.equal(done.data.error.code, code);
  assert.equal(done.data.error.retryable, retryable);
}
AI.failStatus = null;
{
  // 无 Key：换一个没有站点 Key 的环境 → 创建前预检直接 400
  const noKeyEnv = { ...env, DEEPSEEK_API_KEY: '' };
  const headers = { origin, 'oai-authenticated-user-id': 'smoke-task-owner', 'content-type': 'application/json' };
  const response = await worker.fetch(new Request(origin + '/api/jobs/discover', {
    headers, method: 'POST', body: JSON.stringify({ keywords: 'x', async: true }),
  }), noKeyEnv);
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.equal(body.code, 'NO_API_KEY');
}
{
  // 全部渠道失败 → NO_SEARCH_RESULTS
  CHANNELS.failAll = true;
  const created = await discoverAsync({ keywords: '渠道全挂', cities: ['深圳'], maxJobs: 8 });
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'failed');
  assert.equal(done.data.error.code, 'NO_SEARCH_RESULTS');
  CHANNELS.failAll = false;
}

// 7. 单渠道失败保留其他有效结果 + 记录渠道错误
{
  CHANNELS.failNowcoder = true;
  const created = await discoverAsync({ keywords: '数据分析 部分渠道失败', cities: ['深圳'], maxJobs: 8 });
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'completed', '单渠道失败不应拖垮整体');
  assert(done.data.channelErrors.some(item => item.channel === '牛客网'), '记录牛客网失败');
  assert(done.data.result.enginesUsed.length >= 1, '其他渠道结果保留');
  assert(done.data.result.feed.jobs.length >= 1);
  CHANNELS.failNowcoder = false;
}

// 8. 中断恢复：running 超时心跳 → INTERRUPTED；重提同参数 → 重新执行
{
  const created = await discoverAsync({ keywords: '数据分析 中断恢复', cities: ['深圳'], maxJobs: 8 });
  await waitDone(created.data.taskId);
  // 手工把任务改回 running 且 updatedAt 很旧
  const taskKey = [...values.keys()].find(key => key.includes(created.data.taskId));
  const record = JSON.parse(new TextDecoder().decode(values.get(taskKey).body));
  record.status = 'running';
  record.updatedAt = Date.now() - 4 * 60 * 1000;
  values.get(taskKey).body = new TextEncoder().encode(JSON.stringify(record));
  const status = await statusOf(created.data.taskId);
  assert.equal(status.data.status, 'failed');
  assert.equal(status.data.error.code, 'INTERRUPTED');
  // 重提 → 重新执行并完成
  const again = await discoverAsync({ keywords: '数据分析 中断恢复', cities: ['深圳'], maxJobs: 8 });
  assert.equal(again.data.taskId, created.data.taskId);
  assert.equal(again.data.resumed, false, 'failed 后重新执行');
  const redone = await waitDone(again.data.taskId);
  assert.equal(redone.data.status, 'completed');
}

// 9. 过期任务清扫
{
  const ownerHash = createHash('sha256').update('smoke-task-owner').digest('hex');
  const staleKey = `job-discovery-tasks/${ownerHash}/` + 'a'.repeat(64) + '.json';
  await BUCKET.put(staleKey, JSON.stringify({ taskId: 'a'.repeat(64), status: 'completed', updatedAt: Date.now() }), {
    customMetadata: { expiresAt: String(Date.now() - 48 * 60 * 60 * 1000) },
  });
  assert(values.has(staleKey));
  const created = await discoverAsync({ keywords: '触发清扫', cities: ['深圳'], maxJobs: 8 });
  await waitDone(created.data.taskId);
  assert(!values.has(staleKey), '过期任务被清扫');
}

// 10. 双账号隔离：他人无法读取任务状态
{
  AI.delayMs = 400;
  const created = await discoverAsync({ keywords: '隔离任务', cities: ['深圳'], maxJobs: 8 });
  const other = await send('/api/jobs/discover-status?task=' + created.data.taskId, { ownerId: 'smoke-other-owner' });
  assert.equal(other.status, 404);
  await waitDone(created.data.taskId);
  AI.delayMs = 0;
}

// 11. 重复启动保护：并发 discover-run 只执行一次
{
  AI.delayMs = 800;
  const payload = { keywords: '数据分析 双启动', cities: ['深圳'], maxJobs: 8 };
  const callsBefore = AI.chatCalls;
  const created = await discoverAsync(payload);
  // 立刻手动触发两次执行体（与进程内 kick 竞争）
  await Promise.all([
    send('/api/jobs/discover-run?task=' + created.data.taskId, { data: {}, internalToken: 'smoke-internal-token' }),
    send('/api/jobs/discover-run?task=' + created.data.taskId, { data: {}, internalToken: 'smoke-internal-token' }),
  ]);
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'completed');
  assert.equal(AI.chatCalls - callsBefore, 2, '并发触发只执行一次（规划+匹配共 2 次 AI 调用）');
  AI.delayMs = 0;
}

// 12. 同步路径兼容：不带 async 标志仍返回完整结果，且带 timings/channelErrors
{
  const sync = await send('/api/jobs/discover', { data: { keywords: '数据分析 同步路径', cities: ['深圳'], maxJobs: 8 } });
  assert.equal(sync.status, 200);
  assert(sync.data.discoveredCount >= 1);
  assert(sync.data.timings?.matching >= 0, '同步响应带阶段计时');
  assert(Array.isArray(sync.data.channelErrors), '同步响应带渠道错误');
}

// 13. 未启用异步时返回 501（部署兼容）
{
  const offEnv = { ...env, DISCOVERY_ASYNC_ENABLED: '0' };
  const headers = { origin, 'oai-authenticated-user-id': 'smoke-task-owner', 'content-type': 'application/json' };
  const response = await worker.fetch(new Request(origin + '/api/jobs/discover', {
    headers, method: 'POST', body: JSON.stringify({ keywords: 'x', async: true }),
  }), offEnv);
  assert.equal(response.status, 501);
  const body = await response.json();
  assert.equal(body.code, 'ASYNC_DISABLED');
}

// 14. 内部执行接口令牌保护：生产配置令牌后，无令牌调用被拒
{
  AI.delayMs = 400;
  const payload = { keywords: '数据分析 令牌保护', cities: ['深圳'], maxJobs: 8 };
  const created = await discoverAsync(payload);
  const tokenEnv = { ...env, DISCOVERY_RUN_TOKEN: 'internal-secret-token' };
  const runWith = async (tokenHeader) => {
    const headers = { origin, 'oai-authenticated-user-id': 'smoke-task-owner' };
    if (tokenHeader) headers['x-discovery-run-token'] = tokenHeader;
    const response = await worker.fetch(new Request(origin + '/api/jobs/discover-run?task=' + created.data.taskId, { headers, method: 'POST' }), tokenEnv);
    return response.status;
  };
  assert.equal(await runWith(null), 403, '无令牌被拒');
  assert.equal(await runWith('wrong-token'), 403, '错误令牌被拒');
  assert.equal(await runWith('internal-secret-token'), 200, '正确令牌可执行');
  // fail-closed：未配置令牌的环境必须默认拒绝
  const noTokenEnv = { ...env };
  delete noTokenEnv.DISCOVERY_RUN_TOKEN;
  const headers = { origin, 'oai-authenticated-user-id': 'smoke-task-owner', 'x-discovery-run-token': 'anything' };
  const denied = await worker.fetch(new Request(origin + '/api/jobs/discover-run?task=' + created.data.taskId, { headers, method: 'POST' }), noTokenEnv);
  assert.equal(denied.status, 403, '未配置令牌时默认拒绝（fail-closed）');
  const done = await waitDone(created.data.taskId);
  assert.equal(done.data.status, 'completed');
  AI.delayMs = 0;
}

// 15. 运行中阶段可见性：慢任务执行期间轮询能观测到中间阶段（真实阶段反馈的基础）
{
  AI.delayMs = 3000;
  CHANNELS.delayMs = 800; // 让检索/详情阶段有可观测窗口
  CHANNELS.noExcerpt = true; // 强制走岗位详情抓取路径
  const created = await discoverAsync({ keywords: '数据分析 阶段可见性', cities: ['深圳'], maxJobs: 8 });
  const seen = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 40_000) {
    const s = await statusOf(created.data.taskId);
    const phase = s.data?.phase;
    if (phase && !seen.includes(phase)) seen.push(phase);
    if (['completed', 'failed'].includes(s.data?.status)) break;
    await sleep(300);
  }
  assert(seen.includes('analyzing'), '运行中可见 analyzing（实际 ' + seen.join('→') + '）');
  assert(seen.includes('searching'), '运行中可见 searching（实际 ' + seen.join('→') + '）');
  assert(seen.includes('fetching'), '运行中可见 fetching（实际 ' + seen.join('→') + '）');
  assert(seen.includes('matching'), '运行中可见 matching（实际 ' + seen.join('→') + '）');
  assert(seen.includes('done'), '完成可见 done（实际 ' + seen.join('→') + '）');
  AI.delayMs = 0;
  CHANNELS.delayMs = 0;
  CHANNELS.noExcerpt = false;
}

console.log('smoke-job-discovery-task: 15 组用例全部通过');
