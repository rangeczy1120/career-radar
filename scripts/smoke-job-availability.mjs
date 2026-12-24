// 岗位可投递性核验与下线过滤回归测试（覆盖 DeepSeek API 提示词、实时页面探测、过期截止过滤）
// 运行前先 node build.mjs 生成 dist/server。全程使用桩数据，不发起真实网络或付费 AI 调用。
import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import { detectClosedJobSignal } from '../dist/server/job-discovery.mjs';

/* ---------- 1. 规则单元测试：下线文案 / 过期日期 / 往届批次 / 防误杀 ---------- */
{
  const today = '2026-12-24';
  const closedCases = [
    { title: '数据分析实习生 - 某公司', snippet: '抱歉，该职位已下线，看看其他职位吧' },
    { title: '产品经理', excerpt: '本岗位已停止招聘，感谢关注' },
    { title: '后端工程师', excerpt: 'Sorry, this job is no longer accepting applications.' },
    { title: '量化研究员', deadline: '2026-12-01' },
    { title: '战略咨询实习生', excerpt: '投递截止日期：2026-10-15，请尽快投递' },
    { title: '2024秋招 算法工程师 - 示例科技', snippet: '负责推荐算法开发' },
    { title: '2025暑期实习 产品经理', snippet: '负责核心业务规划' },
  ];
  for (const item of closedCases) {
    const res = detectClosedJobSignal(item, today);
    assert.equal(res.closed, true, '应识别为已下线/过期：' + JSON.stringify(item));
  }

  const activeCases = [
    { title: '2027届校招 后端开发工程师', snippet: '负责微服务上线下线发布流程与稳定性治理，投递截止：2027-03-31' },
    { title: 'AI Agent 研发实习生', excerpt: '热招中，负责大模型评测与过期数据清理脚本开发', deadline: '2027-01-31' },
    { title: '2026秋招 商业分析实习生', snippet: '正在招聘，立即投递' },
  ];
  for (const item of activeCases) {
    const res = detectClosedJobSignal(item, today);
    assert.equal(res.closed, false, '不应误杀在招岗位：' + JSON.stringify(item) + '（原因：' + res.reason + '）');
  }
}

/* ---------- 2. 端到端管道测试：DeepSeek 提示词 + 实时探测 + AI 判定过滤 ---------- */
const values = new Map();
const BUCKET = {
  async list({ prefix }) {
    const objects = [...values.keys()].filter(k => k.startsWith(prefix)).map(key => ({ key }));
    return { truncated: false, cursor: undefined, objects };
  },
  async get(key) {
    const v = values.get(key);
    return v ? { etag: v.etag, body: v.body, json: async () => JSON.parse(new TextDecoder().decode(v.body)) } : null;
  },
  async put(key, body, { onlyIf } = {}) {
    const p = values.get(key);
    if ((onlyIf?.etagMatches && onlyIf.etagMatches !== p?.etag) || (onlyIf?.etagDoesNotMatch && p)) return null;
    const etag = crypto.randomUUID();
    values.set(key, { etag, body: typeof body === 'string' ? new TextEncoder().encode(body) : new Uint8Array(body) });
    return { etag };
  },
  async delete(key) { values.delete(key); },
};

const env = { BUCKET, DEEPSEEK_API_KEY: 'synthetic-availability-key', DEEPSEEK_MODEL: 'deepseek-flash' };
const origin = 'https://availability.test.invalid';
const ownerHeader = { 'oai-authenticated-user-id': 'availability-owner' };

let capturedPlanPrompt = '';
let capturedPlanPayload = null;
let capturedMatchPrompt = '';
let capturedMatchPayload = null;
let fetchedLiveUrls = [];

globalThis.fetch = async (url, options) => {
  const target = typeof url === 'string' ? url : url.url;

  if (target.includes('api.deepseek.com/v1/tools/search')) {
    return Response.json({
      results: [
        // 1) 缓存里正常，但实时页面返回 HTTP 404（真实带 content-type）-> 应被实时探测剔除
        {
          title: '量化策略实习生 - 404失效公司',
          url: 'https://www.shixiseng.com/intern/inn_dead_404',
          summary: '上海 · 量化策略研究实习生，300/天',
          content: '搜索引擎旧缓存：负责因子挖掘与回测框架开发',
          site_name: '实习僧',
        },
        // 2) 缓存里正常，但实时页面返回 200 且正文写明“该职位已下线” -> 应被实时探测剔除
        {
          title: '量化研究实习生 - 旧缓存科技',
          url: 'https://www.zhipin.com/job_detail/offline_page.html',
          summary: '上海 · 量化研究实习生，负责统计套利研究',
          content: '搜索引擎旧缓存：量化研究岗位职责与任职要求',
          site_name: 'BOSS直聘',
        },
        // 3) 搜索摘要本身就提示已停止招聘 -> 应在搜索层直接剔除
        {
          title: '量化开发实习生 - 停招公司',
          url: 'https://www.liepin.com/job/stopped_001.shtml',
          summary: '很抱歉，该职位已停止招聘，暂不接受投递',
          site_name: '猎聘',
        },
        // 4) 实时页面返回 200 且含有效投递信号，但 DeepSeek 返回 status: "closed" -> 应被后置过滤剔除
        {
          title: '量化交易实习生 - AI判定关闭公司',
          url: 'https://www.zhipin.com/job_detail/ai_marked_closed.html',
          summary: '上海 · 量化交易实习生，欢迎投递',
          content: '岗位职责：量化交易系统监控与策略研究',
          site_name: 'BOSS直聘',
        },
        // 5) 实时页面正常，但 DeepSeek 提取的 deadline 早于今天 -> 应被后置过滤剔除
        {
          title: '量化分析实习生 - 过期截止公司',
          url: 'https://www.shixiseng.com/intern/inn_expired_deadline',
          summary: '上海 · 量化分析实习生，欢迎投递',
          content: '岗位职责：量化因子分析与数据清洗',
          site_name: '实习僧',
        },
        // 6) 真正仍在开放投递的有效岗位 -> 应保留并标为 listed
        {
          title: '量化研究实习生 - 正常在招科技',
          url: 'https://www.shixiseng.com/intern/inn_active_ok',
          summary: '上海 · 350/天 · 量化研究实习生，热招中',
          content: '负责量化因子研究与回测，立即投递简历',
          publish_time: '2026-12-23',
          site_name: '实习僧',
        },
      ],
    });
  }

  if (target === 'https://www.shixiseng.com/intern/inn_dead_404') {
    fetchedLiveUrls.push(target);
    return new Response('<html><title>404</title><body>页面不存在</body></html>', {
      status: 404,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }
  if (target === 'https://www.zhipin.com/job_detail/offline_page.html') {
    fetchedLiveUrls.push(target);
    return new Response('<html><title>量化研究实习生</title><body><div>抱歉，该职位已下线，看看其他相似职位吧</div></body></html>', {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }
  if (target === 'https://www.zhipin.com/job_detail/ai_marked_closed.html' ||
      target === 'https://www.shixiseng.com/intern/inn_expired_deadline' ||
      target === 'https://www.shixiseng.com/intern/inn_active_ok') {
    fetchedLiveUrls.push(target);
    return new Response(
      '<html><title>量化研究实习生 - 正在招聘</title><body><h1>岗位职责</h1><p>负责量化策略回测与因子研究，熟悉 Python 与统计建模。欢迎点击立即投递简历。</p></body></html>',
      { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } }
    );
  }

  if (target.includes('api.deepseek.com/chat/completions')) {
    const body = JSON.parse(options.body);
    const sys = body.messages[0].content;
    const payload = JSON.parse(body.messages[1].content);
    if (payload.mode === 'job_search_plan') {
      capturedPlanPrompt = sys;
      capturedPlanPayload = payload;
      return Response.json({
        choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({
          profileSummary: '量化研究方向在校生',
          targetRoles: ['量化研究实习生'],
          keywords: ['量化研究'],
          queries: ['量化研究 上海 2026最新招聘'],
        }) } }],
      });
    }
    if (payload.mode === 'job_discovery_match') {
      capturedMatchPrompt = sys;
      capturedMatchPayload = payload;
      const jobs = (payload.searchResults || []).map(item => {
        const base = {
          company: item.title.split(' - ')[1] || '示例公司',
          title: item.title.split(' - ')[0],
          type: '实习岗位',
          source: item.sourceChannel,
          cities: ['上海'],
          tracks: ['量化研究'],
          jd: ['负责量化因子研究与回测'],
          scores: [34, 28, 20],
          url: item.url,
          apply: item.url,
          deadline: null,
          eligibility: '可考虑',
          status: 'listed',
          requirement: '在读本科/硕士，每周到岗 4 天。',
          evidence: '具备 Python 量化建模项目经历。',
          gaps: '可补充实盘经验。',
          resume: '突出量化回测项目指标。',
          study: '复习概率统计与时间序列。',
        };
        if (item.url.includes('ai_marked_closed')) return { ...base, status: 'closed' };
        if (item.url.includes('inn_expired_deadline')) return { ...base, deadline: '2025-01-01', status: 'listed' };
        return base;
      });
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ jobs }) } }] });
    }
  }

  if (target.includes('nowcoder.com')) return Response.json({ code: 0, msg: 'OK', data: { datas: [] } });
  if (target.includes('tencent.com')) return Response.json({ Code: 200, Data: { Posts: [] } });
  if (target.includes('meituan.com')) return Response.json({ data: { list: [] } });
  if (target.includes('greenhouse.io')) return Response.json({ jobs: [] });
  return new Response('', { status: 404 });
};

// 先建库上传最小简历
{
  const pdf = new TextEncoder().encode('%PDF-1.4\n%%EOF');
  const form = new FormData();
  form.set('action', 'resume');
  form.set('revision', 'new');
  form.set('summary', '量化研究与 Python 建模方向在校生');
  form.set('file', new File([pdf], 'r.pdf', { type: 'application/pdf' }));
  const res = await worker.fetch(new Request(origin + '/api/resume', { headers: { origin, ...ownerHeader }, method: 'PUT', body: form }), env);
  assert.equal(res.status, 200);
}

// 发起搜岗
const res = await worker.fetch(new Request(origin + '/api/jobs/discover', {
  method: 'POST',
  headers: { origin, ...ownerHeader, 'content-type': 'application/json' },
  body: JSON.stringify({ keywords: '量化', cities: ['上海'], channels: ['web'], replaceSeed: true }),
}), env);
assert.equal(res.status, 200);
const data = await res.json();

// 验证 DeepSeek 提示词与入参升级
assert(capturedPlanPayload?.today && /^\d{4}-\d{2}-\d{2}$/.test(capturedPlanPayload.today), '规划阶段传入今天日期');
assert(capturedPlanPrompt.includes('当前仍在开放投递'), '规划提示词强调在招可投递');
assert(capturedMatchPayload?.today && /^\d{4}-\d{2}-\d{2}$/.test(capturedMatchPayload.today), '评分阶段传入今天日期');
assert(capturedMatchPrompt.includes('status("listed"|"closed"|"unknown")'), '评分提示词允许并要求标注 closed');
assert(capturedMatchPrompt.includes('已下线'), '评分提示词包含下线信号核验规则');

// 验证即使 DeepSeek Search 返回了缓存 content，也会做实时页面核验
assert(fetchedLiveUrls.includes('https://www.shixiseng.com/intern/inn_dead_404'), '对带缓存正文的 404 链接进行了实时探测');
assert(fetchedLiveUrls.includes('https://www.zhipin.com/job_detail/offline_page.html'), '对带缓存正文但页面已下线的链接进行了实时探测');

// 验证进入 DeepSeek 评分池的候选不含已下线/404 链接，且携带 liveStatus/publishedAt
const sentUrls = (capturedMatchPayload.searchResults || []).map(item => item.url);
assert(!sentUrls.includes('https://www.shixiseng.com/intern/inn_dead_404'), '404 岗位未送入 DeepSeek 评分');
assert(!sentUrls.includes('https://www.zhipin.com/job_detail/offline_page.html'), '正文提示已下线的岗位未送入 DeepSeek 评分');
assert(!sentUrls.includes('https://www.liepin.com/job/stopped_001.shtml'), '摘要提示停招的岗位未送入 DeepSeek 评分');
const activeInput = capturedMatchPayload.searchResults.find(item => item.url.includes('inn_active_ok'));
assert.equal(activeInput?.liveStatus, 'listed', '实时验证在招的岗位标注 liveStatus=listed');
assert.equal(activeInput?.publishedAt, '2026-12-23', '保留并透传 DeepSeek Search 发布时间');

// 验证最终结果只保留真正可投递的在招岗位
assert.equal(data.feed.jobs.length, 1, '仅保留 1 条有效在招岗位（实际 ' + data.feed.jobs.length + ' 条）');
assert.equal(data.feed.jobs[0].url, 'https://www.shixiseng.com/intern/inn_active_ok');
assert.equal(data.feed.jobs[0].status, 'listed');
assert(data.closedFilteredCount >= 4, '统计并汇报已过滤的下线/过期岗位数（实际 ' + data.closedFilteredCount + '）');
assert(data.feed.note.includes('已自动过滤'), '结果说明中展示已自动过滤的下线/过期岗位数量');

console.log('PASS smoke-job-availability: 规则识别、实时页面探测、DeepSeek 提示词透传、AI closed 与过期截止过滤全部通过');
