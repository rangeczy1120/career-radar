import assert from 'node:assert/strict';
import worker from '../dist/server/index.js';
import { createPreviewBucket } from './preview-storage.mjs';
import { parseResumeText } from '../src/resume/resume-pdf-sync.mjs';

const origin = 'http://127.0.0.1:18777';
const userHeader = { 'oai-authenticated-user-id': 'smoke-discovery-user' };
const bucket = await createPreviewBucket(null);
const env = {
  BUCKET: bucket,
  DEEPSEEK_API_KEY: 'sk-smoke-test-key',
  DEEPSEEK_MODEL: 'deepseek-flash',
  RESUME_CREDENTIALS_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'),
};

const sampleBingRss = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel>
  <item>
    <title>一文说清量化交易全流程：什么是量化交易？如何做量化交易</title>
    <link>https://zhuanlan.zhihu.com/p/999999</link>
    <description>科普文章，介绍量化交易入门概念。</description>
  </item>
  <item>
    <title>AI工具集官网 - 1000+ AI工具集合，国内外AI工具集导航大全</title>
    <link>https://ai-bot.cn/</link>
    <description>AI工具导航网站。</description>
  </item>
  <item>
    <title>AI Agent 研发实习生 - 星云智能科技 - 实习僧</title>
    <link>https://www.shixiseng.com/intern/inn_smoke_ai_001</link>
    <description>上海 · 300-400/天 · 负责 LLM Agent 工作流设计与评测脚本开发，熟悉 Python、Node.js 与 RAG 检索。</description>
  </item>
  <item>
    <title>全栈开发工程师（校招/实习）- 蓝鲸数科官网</title>
    <link>https://careers.lanjing-example.com/jobs/fullstack-2026</link>
    <description>杭州 / 远程 · 参与 Web 工作台与 AI 接口编排系统研发，要求扎实的 JavaScript 与后端 API 经验。</description>
  </item>
</channel></rss>`;

globalThis.fetch = async (url, options) => {
  const target = typeof url === 'string' ? url : url.url;
  if (target.includes('nowcoder.com/np-api/u/job/search')) {
    return Response.json({
      code: 0,
      msg: 'OK',
      data: {
        datas: [{
          id: 900001,
          recruitType: 2,
          jobName: 'AI Agent 研发实习生',
          jobCity: '上海',
          jobCityList: ['上海'],
          graduationYear: '2027届',
          salaryType: 1,
          salaryMin: 300,
          salaryMax: 400,
          recommendInternCompany: { companyName: '星云智能科技' },
          ext: JSON.stringify({
            infos: '负责 LLM Agent 工作流设计与评测脚本开发',
            requirements: '熟悉 Python、Node.js 与 RAG 检索',
          }),
        }],
      },
    });
  }
  if (target.includes('careers.tencent.com/tencentcareer/api/post/Query')) {
    return Response.json({
      Code: 200,
      Data: {
        Posts: [{
          PostId: 'tc_900001',
          RecruitPostName: 'AI Agent 算法实习生',
          LocationName: '上海',
          BGName: 'TEG',
          CategoryName: '技术',
          Responsibility: '负责大模型 Agent 架构设计与评测体系建设。',
          LastUpdateTime: '2026年12月01日',
          PostURL: 'https://careers.tencent.com/jobdesc.html?postId=tc_900001',
        }],
      },
    });
  }
  if (target.includes('zhaopin.meituan.com/api/official/job/getJobList')) {
    return Response.json({
      data: {
        list: [{
          jobUnionId: 'mt_900001',
          name: '大模型应用研发实习生',
          jobType: '2',
          jobFamily: '技术类',
          cityList: [{ name: '上海市' }],
        }],
      },
    });
  }
  if (target.includes('boards-api.greenhouse.io/v1/boards/')) {
    return Response.json({
      jobs: [{
        title: 'Quantitative Research Intern',
        absolute_url: 'https://job-boards.greenhouse.io/worldquant/jobs/900001',
        location: { name: 'Shanghai, China' },
      }],
    });
  }
  if (target.includes('duckduckgo.com/html/')) {
    return new Response(
      '<a class="result__a" href="https://zhuanlan.zhihu.com/p/999999">一文说清量化交易全流程</a>' +
      '<a class="result__a" href="https://ai-bot.cn/">AI工具集官网</a>',
      { status: 200, headers: { 'content-type': 'text/html' } }
    );
  }
  if (target === 'https://api.deepseek.com/chat/completions') {
    const body = JSON.parse(options.body);
    const payload = JSON.parse(body.messages[1].content);
    let out;
    if (payload.mode === 'organize_resume_projects') {
      out = {
        items: payload.items.map(item => ({
          id: item.id,
          overview: '面向求职场景的智能检索与简历匹配平台。',
          contribution: '独立负责后端检索编排与 DeepSeek 评分模块开发。',
          methods: 'Node.js, Cloudflare Worker, DeepSeek API, PDF.js',
          outcomes: '实现 15 秒内完成全网搜岗与结构化打分，单元测试全部通过。',
        })),
      };
    } else if (payload.mode === 'job_search_plan') {
      out = {
        profileSummary: '具备 AI Agent 与全栈 Web 工程能力的应届研发候选人。',
        targetRoles: ['AI Agent 实习生', '全栈研发实习生'],
        keywords: ['AI Agent', '全栈开发'],
        queries: ['AI Agent 实习 上海 招聘'],
      };
    } else if (payload.mode === 'job_discovery_match') {
      out = {
        jobs: [
          {
            company: '星云智能科技',
            title: 'AI Agent 研发实习生',
            type: '实习岗位',
            source: '牛客网',
            cities: ['上海'],
            tracks: ['AI Agent', '大模型应用'],
            jd: ['负责 LLM Agent 工作流设计与评测脚本开发', '熟悉 Python、Node.js 与 RAG 检索'],
            scores: [36, 31, 22],
            url: 'https://www.nowcoder.com/jobs/detail/900001',
            apply: 'https://www.nowcoder.com/jobs/detail/900001',
            deadline: null,
            eligibility: '可考虑',
            status: 'listed',
            requirement: '计算机相关专业在校生，每周到岗 4 天以上。',
            evidence: '候选人有智能检索与 DeepSeek Agent 编排项目经历，直接命中岗位核心需求。',
            gaps: '可补充大规模评测基准数据。',
            resume: '在简历顶部突出 DeepSeek API 编排与工作流评测结果。',
            study: '准备 RAG 召回率优化与 Agent 工具调用容错案例。',
            salary: { label: '300-400/天', note: '实习僧公开标注' },
            detail: {
              duties: ['负责 LLM Agent 工作流设计与评测脚本开发'],
              requirements: ['熟悉 Python、Node.js 与 RAG 检索'],
              extras: ['有开源 AI 项目经验优先'],
              conditions: ['工作地点：上海'],
              match: ['项目资料库中的 Agent 检索系统高度匹配'],
              rewrite: ['量化检索耗时与匹配准确率指标'],
              plan: ['复盘 Agent 编排架构与异常处理设计'],
              deliverable: '提交一份 Agent 工作流架构说明。',
              interview: '阐述如何防止大模型输出幻觉链接。',
            },
          },
          {
            company: '虚假编造公司',
            title: '幻觉测试岗位',
            type: '实习岗位',
            source: '幻觉',
            cities: ['北京'],
            tracks: ['测试'],
            jd: ['应当被严格 URL 校验过滤掉'],
            scores: [30, 20, 15],
            url: 'https://hallucinated.invalid/fake-job',
            apply: 'https://hallucinated.invalid/fake-job',
            deadline: null,
            eligibility: '可考虑',
            status: 'listed',
            requirement: '无',
            evidence: '无',
            gaps: '无',
            resume: '无',
            study: '无',
          },
        ],
      };
    } else if (payload.mode === 'job_rematch') {
      out = {
        updates: payload.jobs.map(j => ({
          id: j.id,
          scores: [38, 32, 23],
          evidence: '重算后与最新项目资料高度契合。',
          gaps: '建议补充压测数据。',
          resume: '突出全链路工程交付能力。',
          study: '重点准备系统设计面试。',
          match: ['技能栈完全吻合'],
          rewrite: ['补充具体延迟和准确率提升数字'],
        })),
      };
    } else if (payload.jd) {
      out = { priorities: [{ jdId: payload.jd[0].id, keyword: 'Agent编排', task: '突出工作流与评测' }] };
    } else if (payload.job) {
      out = {
        items: payload.facts.map(item => ({
          id: item.id,
          title: item.title,
          role: '核心开发者',
          period: '2026.01-至今',
          bullets: item.projectReferences?.length
            ? [{ keyword: 'Agent编排', text: item.projectReferences[0].text.slice(0, 140), factIds: [item.projectReferences[0].id] }]
            : [{ keyword: '项目交付', text: item.description.slice(0, 140) }],
        })),
      };
    }
    return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(out) } }] });
  }
  return new Response('', { status: 404 });
};

async function req(path, options = {}) {
  const headers = { ...userHeader, origin, ...(options.headers || {}) };
  const response = await worker.fetch(new Request(origin + path, { ...options, headers }), env);
  const data = await response.json();
  return { status: response.status, data };
}

// 1. Upload minimal valid PDF + sync snapshot (simulating browser PDF extraction)
const fakePdfBytes = new TextEncoder().encode('%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF');
const uploadForm = new FormData();
uploadForm.set('action', 'resume');
uploadForm.set('revision', 'new');
uploadForm.set('summary', '');
uploadForm.set('file', new File([fakePdfBytes], 'demo-resume.pdf', { type: 'application/pdf' }));
const uploaded = await req('/api/resume', { method: 'PUT', body: uploadForm });
assert.equal(uploaded.status, 200);
assert.ok(uploaded.data.file);

const sampleResumeText = `林知远
13800138000 | lin@example.com
教育背景
2023.09 - 2027.06 复旦大学 计算机科学与技术 本科
项目经历
2026.01 - 2026.12 职业雷达 AI Agent 求职匹配系统
• 独立设计并实现基于 DeepSeek API 的全网搜岗与三维匹配打分引擎。
• 集成 Node.js 与 PDF.js 自动解析简历并同步至项目资料库与 Word 简历生成器。
技能与证书
• 熟练掌握 Node.js、Python、TypeScript、RAG 与大模型 Agent 编排。`;

const snapshot = { ...parseResumeText(sampleResumeText), updateSummary: true };
const syncForm = new FormData();
syncForm.set('action', 'sync-resume');
syncForm.set('revision', uploaded.data.revision);
syncForm.set('fileUpdated', uploaded.data.file.updated);
syncForm.set('force', 'true');
syncForm.set('snapshot', JSON.stringify(snapshot));
const synced = await req('/api/resume', { method: 'PUT', body: syncForm });
assert.equal(synced.status, 200);
assert.ok(synced.data.summary.includes('复旦大学'), 'PDF sync should auto-populate resume summary');
assert.equal(synced.data.resumeSync.created, 1, 'Should create 1 project in careerProfile');

// 2. Organize project library with DeepSeek
const profileRes = await req('/api/career-profile');
assert.equal(profileRes.status, 200);
const organized = await req('/api/career-profile/organize-from-resume', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ revision: profileRes.data.revision }),
});
assert.equal(organized.status, 200);
assert.equal(organized.data.organizedCount, 1);
const project = organized.data.profile.experiences.find(e => e.title.includes('职业雷达'));
assert.ok(project?.brief?.overview && project?.brief?.methods, 'DeepSeek should fill structured project brief');

// 3. Run live job discovery (no AI scoring): real jobs from multiple channels replace mock seed jobs
const discovered = await req('/api/jobs/discover', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ cities: ['上海', '杭州'], replaceSeed: true }),
});
assert.equal(discovered.status, 200);
assert.ok(Object.keys(discovered.data.channelCounts || {}).length >= 3, 'Should aggregate jobs from at least 3 channels: ' + JSON.stringify(discovered.data.channelCounts));
assert.ok(discovered.data.discoveredCount >= 3, 'Should keep real jobs from search channels: ' + discovered.data.discoveredCount);
assert.equal(discovered.data.feed.jobs.length, discovered.data.discoveredCount, 'Seed jobs should be replaced by discovered jobs');
assert.ok(discovered.data.feed.jobs.every(j => j.scores === null), '岗位不再做 AI 评分');
assert.ok(discovered.data.feed.jobs.some(j => j.company === '星云智能科技'), '应保留牛客网真实岗位与公司名');

// 4. AI 评分 / 重新匹配接口已移除
const rematched = await req('/api/jobs/rematch', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({}),
});
assert.equal(rematched.status, 404, '重新匹配接口已移除');

// 5. Verify Resume Builder can draft a tailored resume for the newly discovered job using the organized project
const liveJob = discovered.data.feed.jobs.find(j => j.company === '星云智能科技') || discovered.data.feed.jobs[0];
const liveJobId = liveJob.id;
const draft = await req('/api/resume-builder/draft', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    job: liveJobId,
    template: 'standard',
    materials: [project.id],
    suggestions: [],
    mode: 'deepseek',
  }),
});
assert.equal(draft.status, 200, 'Resume builder draft should succeed for newly discovered job: ' + JSON.stringify(draft.data));
assert.ok(draft.data.sections?.length > 0, 'Resume builder draft should return generated sections');

console.log('PASS end-to-end resume upload -> auto summary -> DeepSeek project organization -> live job discovery (relevance, no AI scoring) -> resume builder draft.');
