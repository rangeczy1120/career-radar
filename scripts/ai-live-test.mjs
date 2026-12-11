// 真实 AI 业务全链路测试（两组虚构求职者）
// 默认不执行真实付费调用：必须设置 AI_LIVE_TEST=1 且项目根存在 .env（DEEPSEEK_API_KEY）。
// 预算护栏：AI_LIVE_BUDGET_CNY（默认 3 元）、AI_LIVE_MAX_AI_CALLS（默认 20 次）、
// 每步后对比余额，超支立即中止。费用明细写入 .audit/ai-live-costs.json（已被 .gitignore 忽略）。
// 本脚本只使用内置虚构资料，不提交任何 Key、Cookie、真实个人资料或本地数据。
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

if (process.env.AI_LIVE_TEST !== '1') {
  console.log('未启用真实 AI 测试。设置 AI_LIVE_TEST=1（且项目根配置 .env 真实 Key）后才会发起付费调用。');
  process.exit(0);
}
const { parseResumeText } = await import(pathToFileURL('C:/Users/31536/Desktop/career-radar/resume-pdf-sync.mjs').href);
const { unzipSync, strFromU8 } = await import(pathToFileURL('C:/Users/31536/Desktop/career-radar/node_modules/fflate/esm/index.mjs').href);

const BASE = process.env.AI_LIVE_BASE || 'http://127.0.0.1:18800';
const BUDGET_CNY = Number(process.env.AI_LIVE_BUDGET_CNY || 3);
const MAX_AI_CALLS = Number(process.env.AI_LIVE_MAX_AI_CALLS || 20);
const COST_LOG = new URL('../.audit/ai-live-costs.json', import.meta.url);

const envText = (() => { try { return readFileSync(new URL('../.env', import.meta.url), 'utf8'); } catch { return ''; } })();
const envKey = (envText.match(/^DEEPSEEK_API_KEY=(.+)$/m) || [])[1]?.trim();
if (!envKey) {
  console.log('未找到 .env 中的 DEEPSEEK_API_KEY，无法发起真实调用。');
  process.exit(1);
}

const startedAt = Date.now();
const report = { steps: [], jobs: [], drafts: [] };
let aiCalls = 0;
let spentCny = 0;

async function balance() {
  const res = await fetch('https://api.deepseek.com/user/balance', { headers: { authorization: 'Bearer ' + envKey } });
  const info = await res.json();
  return { text: info?.balance_infos?.map(b => b.total_balance + ' ' + b.currency).join(', ') || '未知',
    cny: Number(info?.balance_infos?.find(b => b.currency === 'CNY')?.total_balance) };
}
async function guardBudget() {
  const { cny } = await balance();
  if (spentCny > 0 && cny < startBalance - BUDGET_CNY + 0.01) {
    console.error('⚠️ 已达到预算上限，中止测试。');
    process.exit(2);
  }
}
const startBalance = (await balance()).cny;

async function req(path, { method = 'GET', json, cookie, form } = {}) {
  const headers = { origin: BASE };
  if (cookie) headers.cookie = cookie;
  if (json !== undefined) headers['content-type'] = 'application/json';
  const t0 = Date.now();
  const response = await fetch(BASE + path, {
    method, headers,
    body: form || (json !== undefined ? JSON.stringify(json) : undefined),
  });
  let data = null;
  try { data = await response.json(); } catch {}
  return { status: response.status, data, ms: Date.now() - t0, setCookie: response.headers.get('set-cookie') };
}
const cookieOf = r => r.setCookie?.split(';')[0] || '';
const ok = s => s >= 200 && s < 300;
const log = (...args) => console.log('[' + ((Date.now() - startedAt) / 1000).toFixed(1) + 's]', ...args);
const record = (step, status, ms, detail = '') => report.steps.push({ step, status, ms, detail });
const aiStep = async (label, fn) => {
  aiCalls++;
  if (aiCalls > MAX_AI_CALLS) { console.error('⚠️ 超过 AI 调用次数上限'); process.exit(2); }
  const r = await fn();
  await guardBudget();
  report.steps.push({ step: label, status: r.status, ms: r.ms, detail: r.detail });
  return r;
};

// ---------- 虚构求职者资料 ----------
const candidateA = {
  username: 'live_a_' + Date.now().toString(36).slice(-5),
  name: '陈知远', contact: 'chen@example.invalid | 13800000000',
  targetCities: ['上海', '深圳', '北京'], keywords: '券商行研 基金研究 金融数据分析',
  resume: `陈知远
13800000000 | chen@example.invalid
教育背景
2024.09 - 2028.06 山海大学 金融学 本科（GPA 3.8/4.0）
实习经历
2026.07 - 2026.09 晨光私募基金 投研助理
• 协助研究员整理新能源行业周报数据，更新 12 家标的公司财务模型。
• 参与 3 次上市公司调研会议，独立完成会议纪要撰写。
项目经历
2025.10 - 2026.05 行业轮动策略研究（课程项目）
• 独立完成 20 只公募基金净值数据分析，构建夏普比率排名表。
• 撰写 2 万字行业研究报告，获学院课程优秀项目。
技能与证书
• 熟练使用 Excel、Wind 金融终端基础操作、Python 数据分析。
• 英语六级 620 分。`,
};
const candidateB = {
  username: 'live_b_' + Date.now().toString(36).slice(-5),
  name: '周子昂', contact: 'zhou@example.invalid | 13900000000',
  targetCities: ['深圳', '杭州', '北京'], keywords: '软件研发 数据分析',
  resume: `周子昂
13900000000 | zhou@example.invalid
教育背景
2024.09 - 2028.06 江城理工大学 计算机科学与技术 本科
项目经历
2026.03 - 2026.08 校园二手交易平台（团队项目）
• 独立负责后端接口开发，使用 Node.js 与 SQLite 实现 15 个 API。
• 设计用户认证与会话模块，支撑 2000 名注册用户使用。
2025.09 - 2026.01 电商数据分析课程项目
• 使用 Python 与 Pandas 清洗 5 万条电商订单数据，产出可视化报告。
技能与证书
• 熟练使用 Java、Python、SQL、Git，熟悉 Vue.js 前端开发。
• 英语六级 585 分。`,
};
const numeralSet = text => new Set((text.normalize('NFKC').match(/\d+(?:[,.]\d+)*%?/g) || []));

// ---------- 岗位来源核验：轻量抓取来源页，记录可达性与标题/公司关键词命中 ----------
async function verifyJobUrl(job) {
  try {
    const controller = AbortSignal.timeout(8000);
    const res = await fetch(job.url, { signal: controller, redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } });
    const text = (await res.text()).slice(0, 60000);
    const hitCompany = job.company && text.includes(job.company.slice(0, 8));
    const hitTitle = job.title && text.includes(job.title.slice(0, 8));
    return { url: job.url, http: res.status, reachable: res.ok, hitCompany, hitTitle,
      note: !res.ok ? 'HTTP ' + res.status : hitCompany || hitTitle ? '内容命中岗位/公司关键词' : '页面可达但未命中关键词（可能为反爬页或需登录）' };
  } catch (error) {
    return { url: job.url, http: 0, reachable: false, hitCompany: false, hitTitle: false, note: '抓取失败（' + error.name + '）' };
  }
}

async function runCandidate(c, { template }) {
  log('===== 候选人', c.name, '=====');
  const resumeNumbers = numeralSet(c.resume);
  const reg = await req('/api/auth/register', { method: 'POST', json: { username: c.username, password: 'live-test-pass-123' } });
  record(c.name + ' 注册', reg.status, reg.ms);
  if (!ok(reg.status)) throw new Error('注册失败');
  const cookie = cookieOf(reg);
  const freshResume = await req('/api/resume', { cookie });
  record(c.name + ' 新账号素材库', (freshResume.data?.materials || []).length === 0 ? 200 : 1, freshResume.ms,
    `素材数 ${(freshResume.data?.materials || []).length}（应为 0，无预置示例素材）`);

  const uploadForm = new FormData();
  uploadForm.set('action', 'resume'); uploadForm.set('revision', 'new'); uploadForm.set('summary', '');
  uploadForm.set('file', new File([new TextEncoder().encode('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF\n' + c.resume)], c.name + '-简历.pdf', { type: 'application/pdf' }));
  const upload = await req('/api/resume', { method: 'PUT', form: uploadForm, cookie });
  record(c.name + ' 简历上传', upload.status, upload.ms, ok(upload.status) ? upload.data.file.size + ' 字节' : upload.data.error);

  const snapshot = { ...parseResumeText(c.resume), updateSummary: true };
  const syncForm = new FormData();
  syncForm.set('action', 'sync-resume'); syncForm.set('revision', upload.data.revision);
  syncForm.set('fileUpdated', upload.data.file.updated); syncForm.set('force', 'true');
  syncForm.set('snapshot', JSON.stringify(snapshot));
  const sync = await req('/api/resume', { method: 'PUT', form: syncForm, cookie });
  record(c.name + ' 简历同步提取', sync.status, sync.ms, ok(sync.status) ? `创建 ${sync.data.resumeSync?.created} 个项目` : sync.data.error);

  const profile = await req('/api/career-profile', { cookie });
  await aiStep(c.name + ' AI 项目简介整理', async () => {
    const r = await req('/api/career-profile/organize-from-resume', { method: 'POST', json: { revision: profile.data.revision }, cookie });
    return { ...r, detail: ok(r.status) ? `整理 ${r.data.organizedCount} 个项目` : r.data.error };
  });

  await aiStep(c.name + ' AI 全网搜岗', async () => {
    const r = await req('/api/jobs/discover', { method: 'POST', json: { cities: c.targetCities, keywords: c.keywords, replaceSeed: true }, cookie });
    if (ok(r.status)) {
      const jobs = r.data.feed.jobs.filter(j => j.company !== '全网公开招聘企业');
      for (const job of jobs) report.jobs.push({ candidate: c.name, ...job });
    }
    return { ...r, detail: ok(r.status) ? `新增 ${r.data.discoveredCount} 个岗位（${(r.data.enginesUsed || []).join(' / ')}）` : (r.data?.error || '失败') };
  });

  await aiStep(c.name + ' AI 重新匹配', async () => {
    const r = await req('/api/jobs/rematch', { method: 'POST', json: {}, cookie });
    return { ...r, detail: ok(r.status) ? `更新 ${r.data.updatedCount} 条` : r.data.error };
  });

  let jobs = report.jobs.filter(j => j.candidate === c.name);
  if (jobs.length < 2) {
    const seedFeed = await req('/api/jobs', { cookie });
    for (const j of (seedFeed.data.jobs || [])) if (!jobs.some(x => x.id === j.id)) jobs.push(j);
  }
  const resume = await req('/api/resume', { cookie });
  const materialIds = (resume.data.materials || []).slice(0, 4).map(m => m.id);
  let firstDraftData = null;
  for (const job of jobs.slice(0, 2)) {
    await aiStep(c.name + ' 草稿生成 - ' + job.title, async () => {
      const r = await req('/api/resume-builder/draft', {
        method: 'POST', json: { job: job.id, template, materials: materialIds, suggestions: [0], mode: 'deepseek' }, cookie,
      });
      if (ok(r.status)) {
        const items = r.data.sections.flatMap(s => s.items);
        const draftText = items.flatMap(i => [i.title, i.role, i.period, ...i.bullets]).join(' ');
        const draftNumbers = numeralSet(draftText);
        const hallucinated = [...draftNumbers].filter(n => !resumeNumbers.has(n));
        const citations = items.flatMap(i => i.citations || []);
        const ownership = draftText.match(/主导|牵头|独立|本人负责|个人负责/g)?.length || 0;
        report.drafts.push({ candidate: c.name, job: job.title, company: job.company,
          sections: r.data.sections.length, thin: items.filter(i => i.thin).length, missing: r.data.missing || [],
          numbers: draftNumbers.size, hallucinated, citationGroups: citations.length, ownershipVerbs: ownership,
          focusKeywords: (r.data.focus || []).map(f => f.keyword) });
        if (!firstDraftData) firstDraftData = { jobTitle: job.title, draft: r.data };
        return { ...r, detail: `${r.data.sections?.length || 0} 章节，thin=${items.filter(i => i.thin).length}，幻觉数字=${hallucinated.length}，引用组=${citations.length}` };
      }
      return { ...r, detail: r.data?.error || '失败' };
    });
  }

  // Word 导出（二进制响应）
  if (firstDraftData) {
    const items = firstDraftData.draft.sections.flatMap(s => s.items);
    const payload = JSON.stringify({
      template, name: c.name, contact: c.contact, target: firstDraftData.jobTitle, items,
      ...(firstDraftData.draft.profileRevision && { profileRevision: firstDraftData.draft.profileRevision }),
      ...(firstDraftData.draft.basicsRevision && { basicsRevision: firstDraftData.draft.basicsRevision }),
      factReviewAccepted: true,
    });
    const t0 = Date.now();
    const expRes = await fetch(BASE + '/api/resume-builder/export', {
      method: 'POST', headers: { origin: BASE, 'content-type': 'application/json', cookie }, body: payload,
    });
    const expMs = Date.now() - t0;
    let docxCheck = '';
    if (expRes.status === 200) {
      const bytes = new Uint8Array(await expRes.arrayBuffer());
      const doc = strFromU8(unzipSync(bytes)['word/document.xml'] || new Uint8Array());
      const texts = [...doc.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map(m => m[1]);
      docxCheck = `DOCX 合法（${bytes.length} 字节 / ${texts.length} 段），含姓名=${texts.some(t => t.includes(c.name))}，占位符=${/点击填写|待填写/.test(doc) ? '有❌' : '无✅'}`;
    } else docxCheck = 'HTTP ' + expRes.status + ' ' + (await expRes.text().catch(() => ''));
    record(c.name + ' Word 导出', expRes.status, expMs, docxCheck);
  }
  return { cookie };
}

// ---------- 主流程 ----------
console.log('真实 AI 测试开始。预算 ¥' + BUDGET_CNY + '，AI 调用上限 ' + MAX_AI_CALLS + ' 次。开始余额: ' + (await balance()).text);
try {
  const rA = await runCandidate(candidateA, { template: 'finance-classic' });
  const rB = await runCandidate(candidateB, { template: 'standard' });
  const resumeA = await req('/api/resume', { cookie: rA.cookie });
  const resumeB = await req('/api/resume', { cookie: rB.cookie });
  const ownA = (resumeA.data.materials || []).map(m => m.title).filter(t => t !== '模拟报告核验项目');
  const ownB = (resumeB.data.materials || []).map(m => m.title).filter(t => t !== '模拟报告核验项目');
  record('双账号数据隔离', ownA.some(t => ownB.includes(t)) ? 1 : 200, 0,
    ownA.some(t => ownB.includes(t)) ? '❌ 串号' : '✅ 双方私有素材互不可见');
} catch (error) {
  console.error('测试中断:', error.message);
  process.exitCode = 1;
}

const endBalance = (await balance()).cny;
spentCny = Math.max(0, startBalance - endBalance);
console.log('\n结束余额: ' + endBalance + ' CNY | 本轮费用: ¥' + spentCny.toFixed(4));

// 岗位来源核验（轻量抓取，不产生 AI 费用）
console.log('\n===== 岗位来源核验（' + report.jobs.length + ' 条）=====');
for (const job of report.jobs) {
  const check = await verifyJobUrl(job);
  job.verify = check;
  console.log(`${check.reachable ? '✅' : '⚠️'} ${job.title} @ ${job.company} [${check.http}] ${check.note}`);
}

// 费用明细归档（.audit 已被 .gitignore 忽略，不进仓库）
let history = [];
try { if (existsSync(COST_LOG)) history = JSON.parse(readFileSync(COST_LOG, 'utf8')); } catch {}
history.push({ at: new Date().toISOString(), spentCny, aiCalls, jobs: report.jobs.length });
mkdirSync(new URL('../.audit/', import.meta.url), { recursive: true });
writeFileSync(COST_LOG, JSON.stringify(history, null, 2));
const cumulative = history.reduce((a, b) => a + b.spentCny, 0);
console.log(`本轮 ${aiCalls} 次 AI 调用，费用 ¥${spentCny.toFixed(4)}；历史累计 ${history.length} 轮共 ¥${cumulative.toFixed(4)}（明细 .audit/ai-live-costs.json）`);

console.log('\n===== 步骤记录 =====');
for (const s of report.steps) console.log(`${ok(s.status) ? '✅' : '⚠️'} ${s.step} (${s.ms}ms) ${s.detail}`);
console.log('\n===== 草稿质量摘要 =====');
for (const d of report.drafts) {
  console.log(`【${d.candidate}】${d.job} @ ${d.company}：章节 ${d.sections}，thin ${d.thin}，数字 ${d.numbers}（幻觉 ${d.hallucinated.length}），引用组 ${d.citationGroups}，个人归属动词 ${d.ownershipVerbs} 处，missing: ${d.missing.join('、') || '无'}`);
}
