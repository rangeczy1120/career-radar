// F-03 搜岗质量冒烟：数量放宽、用户词优先、相关性过滤、评分分离、batchId、按需评分
// 运行前先 node build.mjs。全程桩数据，无真实网络与付费 AI。
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';

const values = new Map();
const BUCKET = {
  async list({ prefix, cursor, limit = 100, include }) {
    const keys = [...values.keys()].filter(key => key.startsWith(prefix));
    const start = Number(cursor || '0');
    const page = keys.slice(start, start + limit);
    return { truncated: start + page.length < keys.length, cursor: undefined, objects: page.map(key => {
      const item = values.get(key);
      return { key, ...(include?.includes('customMetadata') && item.customMetadata ? { customMetadata: item.customMetadata } : {}) };
    }) };
  },
  async get(key) { const v = values.get(key); return v && { etag: v.etag, body: v.body, json: async () => JSON.parse(new TextDecoder().decode(v.body)) }; },
  async put(key, body, { onlyIf, customMetadata } = {}) {
    const p = values.get(key);
    if ((onlyIf?.etagMatches && onlyIf.etagMatches !== p?.etag) || (onlyIf?.etagDoesNotMatch && p)) return null;
    const etag = crypto.randomUUID();
    values.set(key, { etag, body: typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body), customMetadata });
    return { etag };
  },
  async delete(key) { values.delete(key); },
};
const env = { BUCKET, DEEPSEEK_API_KEY: 'synthetic-smoke-key', DEEPSEEK_MODEL: 'deepseek-flash', DISCOVERY_ASYNC_ENABLED: '1', DISCOVERY_RUN_TOKEN: 'smoke-internal-token' };
const origin = 'https://jobs.test.invalid';

const IRRELEVANT = { title: '游戏营销运营实习生 - 虚构公司', url: 'https://www.nowcoder.com/jobs/detail/999999', summary: '负责游戏活动策划与社群运营', site_name: '牛客网' };
const WEAK_ONLY = { title: '市场营销管培生（集团总部） - 虚构集团', url: 'https://www.shixiseng.com/intern/777777', summary: '轮岗培养综合管理方向', site_name: '实习僧' };
let aiCalls = 0;
const aiModes = [];
let webScenario = '';
const webQueries = [];
const backupQueries = [];
globalThis.fetch = async function (url, options) {
  const t = typeof url === 'string' ? url : url.url;
  if (t.includes('api.deepseek.com/v1/tools/search')) {
    const query = JSON.parse(options.body).query || '';
    if (webScenario) webQueries.push(query);
    if (webScenario === 'limited') return new Response('', { status: 429 });
    if (webScenario === 'timeout') throw new DOMException('模拟检索超时', 'TimeoutError');
    if (webScenario === 'body_timeout') {
      return new Response(new ReadableStream({
        start(controller) { controller.error(new DOMException('模拟响应体超时', 'TimeoutError')); },
      }));
    }
    if (webScenario === 'empty') return Response.json({ results: [] });
    if (webScenario === 'fallback') {
      return Response.json({ results: [{
        title: '一文读懂快消行业', url: 'https://www.zhipin.com/article/intro', summary: '行业介绍',
      }] });
    }
    const kw = query.replace(/^site:[^ ]+ /, '').split(' ')[0];
    const engines = ['BOSS直聘', '实习僧', '猎聘', '牛客网', '飞书招聘', 'Moka招聘', '智联招聘', '前程无忧'];
    const results = [];
    for (let i = 0; i < 40; i++) {
      const site = engines[i % engines.length];
      const kind = i % 2 === 0 ? '实习' : '全职';
      results.push({ title: `${kw} 相关${kind}岗位 ${i + 1}`, url: `https://www.${site === 'BOSS直聘' ? 'zhipin' : 'shixiseng'}.com/job/88${String(i).padStart(4, '0')}`, summary: `${kw} 方向${kind}招聘，负责${kw}相关工作`, site_name: site });
    }
    return Response.json({ results: [...results, IRRELEVANT, WEAK_ONLY] });
  }
  if (t.includes('api.bochaai.com/v1/web-search')) {
    backupQueries.push(JSON.parse(options.body).query);
    return Response.json({ data: { webPages: { value: [{
      name: '快消品牌营销实习生', url: 'https://www.zhipin.com/job_detail/mock-backup.html',
      summary: '公开招聘品牌营销实习生，负责快消行业调研',
    }] } } });
  }
  if (t.includes('api.deepseek.com/chat/completions')) {
    aiCalls++;
    const payload = JSON.parse(JSON.parse(options.body).messages[1].content);
    aiModes.push(payload.mode);
    let out;
    if (payload.mode === 'job_search_plan') {
      // 故意返回与用户词无关的关键词，验证用户词优先
      out = { profileSummary: '桩', targetRoles: ['游戏运营实习生'], keywords: ['游戏运营', '游戏策划'], queries: ['游戏运营 实习 招聘'] };
    } else if (payload.mode === 'job_discovery_match') {
      out = { jobs: (payload.searchResults || []).map((item, idx) => ({
        company: '示例公司' + idx, title: item.title.split(' - ')[0].trim(), type: '实习岗位', source: item.sourceChannel,
        cities: ['深圳'], tracks: ['相关方向'], jd: [item.snippet], scores: [30, 24, 18], url: item.url, apply: item.url,
        deadline: null, eligibility: '可考虑', status: 'listed', requirement: '桩', evidence: '桩', gaps: '桩', resume: '桩', study: '桩',
      })) };
    } else if (payload.mode === 'job_rematch') {
      out = { updates: (payload.jobs || []).map(j => ({ id: j.id, scores: [31, 25, 19], evidence: '按需评分', gaps: '桩', resume: '桩', study: '桩' })) };
    } else out = {};
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(out) } }] });
  }
  if (t.includes('nowcoder.com')) return Response.json({ code: 0, msg: 'OK', data: { datas: [] } });
  if (t.includes('tencent.com')) return Response.json({ Code: 200, Data: { Posts: [] } });
  if (t.includes('meituan.com')) return Response.json({ data: { list: [] } });
  if (t.includes('greenhouse.io')) return Response.json({ jobs: [] });
  return new Response('', { status: 404 });
};

const send = async (path, { data, method = data ? 'POST' : 'GET' } = {}) => {
  const headers = { origin, 'oai-authenticated-user-id': 'smoke-quality-owner' };
  if (data) headers['content-type'] = 'application/json';
  const response = await worker.fetch(new Request(origin + path, { headers, method, body: data ? JSON.stringify(data) : undefined }), env);
  return { status: response.status, data: await response.json() };
};
const discoverSync = data => send('/api/jobs/discover', { data: { ...data, replaceSeed: false } });

/* 建库 */
{
  const pdf = new TextEncoder().encode('%PDF-1.4\n%%EOF');
  const form = new FormData();
  form.set('action', 'resume'); form.set('revision', 'new'); form.set('summary', '在校生（虚构桩数据）');
  form.set('file', new File([pdf], 'r.pdf', { type: 'application/pdf' }));
  const res = await worker.fetch(new Request(origin + '/api/resume', { headers: { origin, 'oai-authenticated-user-id': 'smoke-quality-owner' }, method: 'PUT', body: form }), env);
  assert.equal(res.status, 200);
}

const runDirection = async (name, keywords) => {
  const res = await discoverSync({ keywords, cities: ['深圳'], maxJobs: 10 });
  assert.equal(res.status, 200, name + ' 搜索成功');
  const jobs = res.data.feed.jobs.filter(j => j.batch === res.data.batchId);
  const scored = jobs.filter(j => j.scores !== null);
  const pending = jobs.filter(j => j.scores === null);
  return { name, res: res.data, jobs, scored, pending };
};

/* 1. 金融行研：真实岗位按搜索相关度排序，不再调用 AI 评分 */
{
  const r = await runDirection('金融行研', '金融行研');
  assert(r.jobs.length >= 20 && r.jobs.length <= 100, '岗位数 20-100（实际 ' + r.jobs.length + '）');
  assert(r.jobs.every(j => j.scores === null), '岗位不再带 AI 评分');
  assert(r.jobs.every(j => j.tier === 'related'), '强相关岗位均进入主列表');
  assert(r.jobs.every((j, i, list) => i === 0 || (list[i - 1].relevance || 0) >= (j.relevance || 0)), '主列表按搜索相关度降序');
  assert(r.jobs.every(j => j.batch === r.res.batchId), '本次岗位均带 batchId');
  assert(r.res.queries[0].includes('金融行研'), '用户关键词优先（queries[0]=' + r.res.queries[0] + '）');
  assert(!r.jobs.some(j => j.title.includes('游戏营销')), '明显无关岗位被过滤');
  assert(r.jobs.every(j => /^https:\/\//.test(j.url) && j.checked), '真实链接与核验日期保留');
  assert(aiCalls >= 1, 'AI 调用发生（搜索规划）');
  assert(aiModes.every(mode => mode === 'job_search_plan'), '搜岗只调用搜索规划，不再调用 AI 评分：' + JSON.stringify([...new Set(aiModes)]));
}

/* 2. 快消市场：与搜索词无关的游戏营销岗不得混入结果 */
{
  const r = await runDirection('快消市场', '快消 市场营销');
  assert(!r.jobs.some(j => j.title.includes('游戏营销')), '与搜索词无关的岗位被过滤');
  assert(r.jobs.every(j => (j.relevance || 0) > 0), '结果均与搜索词相关');
}

/* 3. 咨询 / 后端开发：行业同义词召回 */
{
  const c = await runDirection('咨询', '咨询');
  assert(c.jobs.length >= 20, '咨询方向供给充足（实际 ' + c.jobs.length + '）');
  assert(c.res.queries.some(q => q.includes('咨询') || q.includes('战略') || q.includes('商业分析')), '咨询同义词展开');
  const b = await runDirection('后端开发', '后端开发');
  assert(b.jobs.length >= 20, '后端方向供给充足（实际 ' + b.jobs.length + '）');
  assert(b.res.queries.some(q => /后端|Java|Go|服务端/.test(q)), '后端同义词展开');
}

/* 4. 历史批次保留（replaceSeed:false） */
{
  const again = await runDirection('金融行研·第二次', '金融行研');
  const batches = new Set(again.res.feed.jobs.map(j => j.batch).filter(Boolean));
  assert(batches.size >= 2, '历史批次与本次批次并存（实际 ' + batches.size + ' 批）');
}

/* 5. AI 评分 / 重新匹配功能已移除 */
{
  const rematch = await send('/api/jobs/rematch', { data: {} });
  assert.equal(rematch.status, 404, '重新匹配接口已移除（实际 ' + rematch.status + '）');
  const r = await runDirection('无评分', '金融行研');
  assert(r.jobs.length >= 20 && r.jobs.every(j => j.scores === null), '岗位不带 AI 评分');
}

/* 6. 类型组合检索与同公司不同岗位去重 */
{
  const intern = await runDirection('实习类型', '金融行研 实习');
  assert(intern.jobs.length >= 8, '实习类型组合检索有结果（实际 ' + intern.jobs.length + '）');
  assert(intern.jobs.every(j => !/全职/.test(j.title)), '实习类型过滤后不含全职岗（实际 ' + intern.jobs.length + ' 岗）');
  const dedupe = await runDirection('同公司不同岗位', '金融行研');
  const uniqueTitles = new Set(dedupe.jobs.map(j => j.title));
  assert(uniqueTitles.size >= 2, '同公司不同岗位不误删（' + uniqueTitles.size + ' 个不同岗位）');
  assert.equal(new Set(dedupe.jobs.map(j => j.url)).size, dedupe.jobs.length, '同一岗位链接只保留一条');
}

/* 7. 分层：拓展推荐（仅弱相关）排最后且明确标注，不混入核心结果 */
{
  const r = await runDirection('三层分级', '快消 市场营销');
  const weak = r.jobs.find(j => j.title.includes('市场营销管培生'));
  assert(weak, '弱相关岗位进入拓展推荐层');
  assert.equal(weak.tier, 'extended', '弱相关岗位标注 extended');
  assert.equal(weak.scores, null, '拓展推荐无虚构评分');
  const relatedIndex = r.jobs.findIndex(j => j.tier === 'related');
  const weakIndex = r.jobs.indexOf(weak);
  assert(weakIndex > relatedIndex || relatedIndex === -1, '拓展推荐排在相关岗位之后');
  const core = r.jobs.slice(0, Math.max(0, relatedIndex));
  assert(core.every(j => j.tier !== 'extended'), '拓展推荐不混入核心（相关）结果');
}

/* 8. 行业同义词、用户职能词和选中城市都进入网页查询；过滤后继续尝试备用渠道。 */
{
  webScenario = 'fallback';
  env.BOCHA_API_KEY = 'synthetic-backup-key';
  const result = await discoverSync({
    keywords: '快消 品牌营销 实习', cities: ['北京', '北京', '上海'], channels: ['web'],
  });
  delete env.BOCHA_API_KEY;
  assert.equal(result.status, 200, JSON.stringify(result.data));
  assert.equal(result.data.discoveredCount, 1);
  assert.deepEqual(result.data.enginesUsed, ['bocha']);
  assert.equal(webQueries.length, 8);
  assert.equal(backupQueries.length, webQueries.length);
  assert(webQueries.every(query => query.includes('实习')));
  for (const keyword of ['快消', '品牌营销', '快速消费品']) {
    for (const city of ['北京', '上海']) {
      assert(webQueries.some(query => query.split(' ').includes(keyword) && query.includes(city)), keyword + ' ' + city);
    }
  }
  assert(webQueries.some(query => query.startsWith('site:jobs.feishu.cn OR site:mokahr.com ')));
  webScenario = '';
}

/* 9. 同一个入口区分上游限流、传输超时和无匹配岗位。 */
for (const [scenario, code, status] of [
  ['limited', 'SEARCH_RATE_LIMITED', 429],
  ['timeout', 'SEARCH_TIMEOUT', 504],
  ['body_timeout', 'SEARCH_TIMEOUT', 504],
  ['empty', 'NO_SEARCH_RESULTS', 502],
]) {
  webScenario = scenario;
  const result = await discoverSync({ keywords: '互联网 产品经理', cities: ['上海'], channels: ['web'] });
  assert.equal(result.data.code, code, JSON.stringify(result.data));
  assert.equal(result.status, status);
}

console.log('smoke-job-search-quality: 9 组用例全部通过');
