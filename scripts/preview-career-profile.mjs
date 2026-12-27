import { createServer } from 'node:http';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, join, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';
import { createPreviewBucket } from './preview-storage.mjs';
import { mockResumeChat, mockResumeGaps } from './mock-resume-chat.mjs';

async function loadDotEnv() {
  try {
    const raw = await readFile(new URL('../.env', import.meta.url), 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      if (key && !process.env[key] && value) process.env[key] = value;
    }
  } catch {}
}

await loadDotEnv();

const port = Number(process.argv[2] || 18777);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Provide a valid local preview port.');
const origin = 'http://127.0.0.1:' + port;
const rawDirectory = process.argv[3];
const directory = rawDirectory ? resolve(rawDirectory) : null;
const BUCKET = await createPreviewBucket(directory);
const allowRealAI = process.env.CAREER_RADAR_PREVIEW_LIVE_AI !== '0';
const demoKey = 'synthetic-preview-key';
const hasEnvDeepSeekKey = Boolean(process.env.DEEPSEEK_API_KEY && process.env.DEEPSEEK_API_KEY.trim());

async function localCipherKey() {
  const generated = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64');
  if (!directory) return generated();
  const path = join(directory, 'preview-encryption.key');
  try { return await readFile(path, 'utf8'); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const key = generated();
    try { await writeFile(path, key, { flag: 'wx', mode: 0o600 }); }
    catch (writeError) { if (writeError.code === 'EEXIST') return readFile(path, 'utf8'); throw writeError; }
    return key;
  }
}

const env = {
  BUCKET,
  DEEPSEEK_API_KEY: (allowRealAI && hasEnvDeepSeekKey) ? process.env.DEEPSEEK_API_KEY.trim() : demoKey,
  DEEPSEEK_MODEL: process.env.DEEPSEEK_MODEL || 'deepseek-flash',
  BOCHA_API_KEY: process.env.BOCHA_API_KEY || '',
  TAVILY_API_KEY: process.env.TAVILY_API_KEY || '',
  SERPER_API_KEY: process.env.SERPER_API_KEY || '',
  RESUME_CREDENTIALS_KEY: process.env.RESUME_CREDENTIALS_KEY || await localCipherKey(),
  // 本地预览默认启用异步搜岗（进程内执行体）；线上由部署负责人配置后开启
  DISCOVERY_ASYNC_ENABLED: process.env.DISCOVERY_ASYNC_ENABLED ?? '1',
  DISCOVERY_TASK_DEADLINE_MS: process.env.DISCOVERY_TASK_DEADLINE_MS || '300000',
  // 内部执行接口令牌（fail-closed）：本地预览给固定开发值，生产由部署负责人配置
  DISCOVERY_RUN_TOKEN: process.env.DISCOVERY_RUN_TOKEN || 'local-preview-internal-token',
};

function detectPlatform(url) {
  const host = new URL(url).hostname.toLowerCase();
  if (host.includes('shixiseng.com')) return '实习僧';
  if (host.includes('zhipin.com')) return 'BOSS直聘';
  if (host.includes('liepin.com')) return '猎聘';
  if (host.includes('nowcoder.com')) return '牛客';
  if (host.includes('lagou.com')) return '拉勾';
  if (host.includes('zhaopin.com')) return '智联招聘';
  if (host.includes('51job.com')) return '前程无忧';
  if (host.includes('feishu.cn')) return '飞书招聘';
  if (host.includes('mokahr.com')) return 'Moka 招聘';
  return host.replace(/^www\./, '');
}

function detectCity(text, fallbackCities) {
  const all = ['北京', '上海', '深圳', '广州', '武汉', '杭州', '成都', '南京', '苏州', '重庆', '西安', '天津', '厦门', '长沙', '合肥', '远程'];
  const found = all.filter(city => text.includes(city));
  return found.length ? found.slice(0, 3) : (fallbackCities.length ? [fallbackCities[0]] : ['全国']);
}

function extractKeywordFromCandidate(candidate, fallback) {
  if (fallback) return fallback;
  const text = [candidate?.skills, candidate?.summary, ...(candidate?.projects || []).map(p => p.title)].filter(Boolean).join(' ');
  const terms = text.match(/(?:量化|算法|AI\s*Agent|大模型|LLM|数据分析|机器学习|前端|后端|全栈|Java|Python|产品经理|投研|金融|咨询|审计)/ig);
  if (terms?.length) return [...new Set(terms.map(t => t.trim()))].slice(0, 2).join(' ');
  return 'AI 研发';
}

function mockDeepSeekResponse(data) {
  if (data.mode === 'job_search_plan') {
    const city = (data.preferredCities || '北京 上海 深圳').split(/[、,\s（(]+/)[0] || '上海';
    const kw = extractKeywordFromCandidate(data.candidate, data.keywords);
    return {
      profileSummary: '演示模式（未配置 DeepSeek Key）：已定向检索主流招聘平台，配置真实 Key 后将由 DeepSeek 深度分析简历与 JD。',
      targetRoles: [kw + '实习生', kw + '工程师'],
      queries: [
        'site:shixiseng.com ' + kw + ' ' + city,
        'site:zhipin.com ' + kw + ' ' + city + ' 招聘',
        'site:liepin.com ' + kw + ' ' + city,
        'site:nowcoder.com ' + kw + ' 招聘 岗位',
      ],
    };
  }
  if (data.mode === 'job_discovery_match') {
    const results = Array.isArray(data.searchResults) ? data.searchResults.slice(0, 8) : [];
    const fallbackCities = Array.isArray(data.preferredCities) && data.preferredCities.length ? data.preferredCities : ['上海', '北京'];
    return {
      jobs: results.map((item, idx) => {
        const source = detectPlatform(item.url);
        const cleanedTitle = item.title.replace(/[-_|｜—]\s*(?:实习僧|BOSS直聘|猎聘|牛客网?|智联招聘|前程无忧|拉勾网?).*$/i, '').trim();
        const parts = cleanedTitle.split(/[-_|｜—]/).map(s => s.trim()).filter(Boolean);
        const title = (parts[0] || cleanedTitle).slice(0, 60);
        const company = (parts[1] || (source + '公开岗位')).slice(0, 40);
        const combined = item.title + ' ' + (item.snippet || '') + ' ' + (item.excerpt || '');
        const cities = detectCity(combined, fallbackCities);
        const salaryMatch = combined.match(/(\d+(?:-\d+)?\s*(?:元\/天|\/天|K-\d+K|k-\d+k|万\/年|元\/月))/i);
        return {
          company,
          title,
          type: /实习/.test(combined) ? '实习岗位' : /校招|应届/.test(combined) ? '校招岗位' : '招聘岗位',
          source,
          cities,
          tracks: [/实习/.test(combined) ? '实习' : '全职'],
          jd: [item.snippet || cleanedTitle],
          scores: [30 - (idx % 5), 24 - (idx % 4), 19 - (idx % 3)],
          url: item.url,
          apply: item.url,
          deadline: null,
          eligibility: '可考虑',
          status: 'listed',
          ...(salaryMatch && { salary: { label: salaryMatch[1].replace(/\s+/g, ''), note: source + '公开摘要标注' } }),
          requirement: '当前为未配置 DeepSeek Key 的本地演示解析；点击原招聘页查看完整要求，或配置 DeepSeek API Key 启用深度 JD 解析。',
          evidence: '已从 ' + source + ' 检索到该公开招聘页，标题与摘要命中检索方向。',
          gaps: '配置真实 DeepSeek API Key 后，系统将逐条比对简历与 JD 给出精准差距分析。',
          resume: '建议结合项目资料库，优先突出与「' + title + '」直接相关的项目经历与量化产出。',
          study: '查看原始招聘页完整职责，针对核心技能准备项目复盘。',
          detail: {
            duties: [item.snippet || cleanedTitle],
            requirements: ['请点击上方「查看发布方完整 JD 原文」核对完整任职要求'],
            extras: [],
            conditions: ['工作地点：' + cities.join(' / '), '招聘来源：' + source],
            match: ['定向招聘源命中该公开职位'],
            rewrite: ['围绕「' + title + '」核心关键词调整项目要点排序'],
            plan: ['打开原招聘页核对技能清单并准备面试'],
            deliverable: '准备一份与岗位匹配的项目介绍文档。',
            interview: '围绕核心项目阐述个人职责、技术方案与量化结果。',
          },
        };
      }),
    };
  }
  if (data.mode === 'job_rematch') {
    return {
      updates: (data.jobs || []).map(job => ({
        id: job.id,
        scores: [31, 26, 20],
        evidence: '已结合最新简历内容完成重新匹配评估。',
        gaps: '配置真实 DeepSeek API Key 后可生成逐条差距分析。',
        resume: '将与 ' + job.title + ' 最相关的项目放在简历前列。',
        study: '结合 JD 核心词准备项目深挖问答。',
        match: ['与最新简历技能方向匹配'],
        rewrite: ['在项目经历中突出对应岗位的关键词与结果数据'],
      })),
    };
  }
  if (data.mode === 'resume_chat') {
    return mockResumeChat(data);
  }
  if (data.mode === 'resume_gap') {
    return mockResumeGaps(data);
  }

  if (data.mode === 'organize_resume_projects') {
    return {
      items: (data.items || []).map(item => {
        const lines = String(item.notes || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        return {
          id: item.id,
          overview: (lines[0] || item.title).slice(0, 180),
          contribution: (lines.slice(1, 3).join('；') || lines[0] || '').slice(0, 260),
          methods: '详见简历原始描述（配置真实 DeepSeek Key 后将自动拆解技术栈与方法）。',
          outcomes: (lines.at(-1) || '').slice(0, 220),
        };
      }),
    };
  }
  if (data.jd) return { priorities: [{ jdId: data.jd[0].id, keyword: '资料核验', task: '检查来源和记录。' }] };
  if (data.job) {
    // trim：上一版草稿超出 A4 一页后的自动精简——每个条目最多 2 条要点、每条 ≤60 字，条目总数不超过 4 个（保留「其他信息」与每个章节各 1 条）
    const trim = data.trim === true;
    const clip = (value, limit) => String(value || '').replace(/\r?\n/g, ' ').replace(/^[•●▪▸◆·]\s*/, '')
      .replace(/(?:本人负责|独立|负责|主导|牵头|领衔)/g, '').replace(/\s+/g, ' ').trim().slice(0, trim ? 60 : limit);
    const achievementLike = text => /(?:\d+(?:\.\d+)?\+?\s*(?:%|万|亿|元|人|名|位|条|份|次|倍|天|周|个|页|篇|场|项|k|K))|(?:获奖|奖项|一等奖|二等奖|三等奖|季军|亚军|冠军|优秀奖|入围|第\s*[1一]|TOP\s*\d|最佳)/i.test(String(text || ''));
    const keywordOf = text => {
      const head = String(text || '').split(/[，,。；;：:、\n]/).map(s => s.trim()).find(Boolean) || '';
      const label = head.replace(/^(?:参与|完成|搭建|实现|推动|组织|策划|开展|主导|牵头|跟进|拆解|输出)/, '').trim();
      return (label || '实践行动').slice(0, 10);
    };
    const built = (data.facts || []).map(item => {
      const refs = Array.isArray(item.projectReferences) ? item.projectReferences : [];
      const facts = Array.isArray(item.approvedFacts) ? item.approvedFacts : [];
      const tail = trim ? 2 : 4;
      // 参考资料可能只有项目概览（background），此时也要能写出带引用的要点
      const raw = refs.length
        ? refs.map(fact => ({ text: clip(fact.text, 220), factIds: [fact.id] }))
        : facts.length
          ? facts.map(fact => ({ text: clip(fact.text, 220), factIds: [fact.id] }))
          : [
              ...(item.description ? [{ text: clip(item.description, 220) }] : []),
              ...(item.evidence ? [{ text: clip(item.evidence, 220) }] : []),
              ...(!item.description && !item.evidence ? [{ text: clip(item.title || '经历描述', 220) }] : []),
            ];
      // 成就/结果优先排在第一条，其余再写动作与方法（不编造，只重排现有素材）
      const ordered = [...raw].sort((a, b) => Number(achievementLike(b.text)) - Number(achievementLike(a.text)));
      const bullets = ordered.slice(0, tail).map(entry => ({
        keyword: achievementLike(entry.text) ? '关键成果' : keywordOf(entry.text),
        ...entry,
      }));
      return { id: item.id, title: item.title, role: item.tags || '', period: '', bullets, other: item.category === '其他', cat: item.category || '' };
    });
    if (trim) {
      const keepOther = built.filter(item => item.other).slice(0, 1);
      const rest = built.filter(item => !item.other);
      const picked = [];
      const seenCat = new Set();
      for (const item of rest) {
        if (picked.length >= 4 - keepOther.length) break;
        if (!seenCat.has(item.cat)) { seenCat.add(item.cat); picked.push(item); }
      }
      for (const item of rest) {
        if (picked.length >= 4 - keepOther.length) break;
        if (!picked.includes(item)) picked.push(item);
      }
      return { items: [...picked, ...keepOther].map(({ other, cat, ...item }) => item) };
    }
    return { items: built.map(({ other, cat, ...item }) => item) };
  }
  if (data.mode === 'project_brief') {
    const prev = data.previous || {};
    const passages = Array.isArray(data.passages) ? data.passages : [];
    // 目录总览段只是文件清单，摘要优先从正文段落（README 等）里找句子
    const bodyList = passages.filter(part => !/^压缩包共 /.test(String(part.text || '').trim()));
    const all = (bodyList.length ? bodyList : passages).map(part => String(part.text || '')).join('\n');
    const lines = all.split(/\r?\n/).map(line => line.trim()).filter(line => line.length >= 6 && !/^[#>*|`\-\s]/.test(line));
    const sentences = all.split(/(?<=[。！？!?\n])/).map(line => line.trim()).filter(line => line.length >= 8 && !/^[#>*|`\-\s]/.test(line));
    const pick = re => sentences.find(line => re.test(line)) || lines.find(line => re.test(line)) || '';
    const tools = [...new Set((all.match(/\b(?:Python|SQL|Excel|WPS|PPT|PowerPoint|Figma|React|Vue|JavaScript|TypeScript|Node(?:\.js)?|Java|Go|SPSS|Tableau|Power BI|Notion|DeepSeek|API|HTML|CSS)\b/g) || []))].slice(0, 8);
    return {
      overview: lines.find(line => line.length >= 16)?.slice(0, 160) || prev.overview || '',
      contribution: (pick(/(我负责|负责|主导|参与|设计|搭建|开发|撰写|策划|完成)/) || prev.contribution || '').slice(0, 300),
      methods: tools.length ? '工具与方法：' + tools.join('、') : (prev.methods || '核对项目交付与资料来源。'),
      outcomes: (pick(/(获得|荣获|获奖|增长|提升|达到|涨粉|曝光|阅读|转化|交付|落地|复盘)/) || prev.outcomes || '').slice(0, 300),
    };
  }
  if (data.passages) {
    return {
      facts: data.passages.map(part => {
        const quote = part.text.split(/(?<=[。！？])|\n/).find(line => line.trim().length >= 6)?.trim().slice(0, 250);
        return quote && { ref: part.ref, kind: 'contribution', scope: 'unknown', text: quote, quote };
      }).filter(Boolean),
    };
  }
  if (data.groups) {
    return {
      experiences: [{
        title: '笔记演示', type: 'project',
        facts: [{ kind: 'contribution', scope: 'unknown', text: data.text.slice(0, 320), quote: data.text.slice(0, 320) }],
      }],
    };
  }
  if (data.text) return { groups: [{ type: 'project', title: '笔记演示' }] };
  return { questions: ['这项工作中，你亲自完成了哪一步？', '有没有可复核的交付物？'] };
}

const originalFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  const target = typeof url === 'string' ? url : url?.url || '';
  if (target.startsWith('https://api.deepseek.com/')) {
    const auth = options?.headers?.authorization || options?.headers?.Authorization;
    if (auth && auth !== 'Bearer ' + demoKey) {
      if (!allowRealAI) {
        return Response.json({ error: { message: '当前预览禁用了真实 AI 调用。' } }, { status: 403 });
      }
      return originalFetch(url, options);
    }
    if (target === 'https://api.deepseek.com/user/balance') return Response.json({ is_available: true });
    if (target === 'https://api.deepseek.com/v1/tools/search') return Response.json({ results: [] });
    if (target === 'https://api.deepseek.com/chat/completions') {
      const data = JSON.parse(JSON.parse(options.body).messages[1].content);
      return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(mockDeepSeekResponse(data)) } }] });
    }
  }
  if (target.startsWith('https://')) {
    return originalFetch(url, options);
  }
  return Response.json({ error: 'Only HTTPS outbound requests are allowed' }, { status: 403 });
};

const mooworkRoot = resolve(fileURLToPath(new URL('../design-lab/site-mvp', import.meta.url)));
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.zip': 'application/zip',
};

async function serveMooworkApp(pathname, method, outgoing, extraHeaders = {}) {
  if (pathname === '/app') {
    outgoing.writeHead(302, { location: '/app/', ...extraHeaders }).end();
    return;
  }
  let rel = pathname.slice('/app/'.length);
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  let decoded;
  try { decoded = decodeURIComponent(rel); } catch {
    outgoing.writeHead(400).end('Bad path');
    return;
  }
  const target = resolve(mooworkRoot, decoded);
  if (target !== mooworkRoot && !target.startsWith(mooworkRoot + sep)) {
    outgoing.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const info = await stat(target);
    const filePath = info.isDirectory() ? join(target, 'index.html') : target;
    const data = await readFile(filePath);
    const mime = mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream';
    outgoing.writeHead(200, {
      'content-type': mime,
      'cache-control': 'no-store, no-cache, must-revalidate, max-age=0',
      'x-content-type-options': 'nosniff',
      ...extraHeaders,
    });
    if (method === 'HEAD') outgoing.end();
    else outgoing.end(data);
  } catch {
    const ext = extname(decoded).toLowerCase();
    if (ext === '' || ext === '.html') {
      try {
        const page = await readFile(join(mooworkRoot, '404.html'));
        outgoing.writeHead(404, {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store, no-cache, must-revalidate, max-age=0',
          'x-content-type-options': 'nosniff',
          ...extraHeaders,
        });
        if (method === 'HEAD') outgoing.end();
        else outgoing.end(page);
        return;
      } catch {}
    }
    outgoing.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not Found');
  }
}

const deviceIdPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
function readDeviceCookie(cookieHeader) {
  for (const part of String(cookieHeader || '').split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === 'cr_device_id') {
      const val = rest.join('=').trim();
      if (deviceIdPattern.test(val)) return val.toLowerCase();
    }
  }
  return null;
}
function deviceCookieHeader(id) {
  return `cr_device_id=${id}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`;
}

async function serveReader(pathname, outgoing) {
  const scripts = { '/project-assets/pdf.mjs': 'build/pdf.min.mjs', '/project-assets/pdf.worker.mjs': 'build/pdf.worker.min.mjs' };
  const file = scripts[pathname] || pathname.match(/^\/project-assets\/((?:cmaps|standard_fonts|wasm|iccs)\/[a-z\d_.-]+\.(?:bcmap|pfb|ttf|wasm|icc|mjs|js))$/i)?.[1];
  if (!file) return outgoing.writeHead(404).end();
  try {
    const data = await readFile(new URL('../node_modules/pdfjs-dist/' + file, import.meta.url));
    const mime = /\.m?js$/.test(file) ? 'text/javascript; charset=utf-8' : file.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
    outgoing.writeHead(200, { 'content-type': mime, 'x-content-type-options': 'nosniff' }).end(data);
  } catch { outgoing.writeHead(404).end(); }
}

const publicHosts = String(process.env.PREVIEW_PUBLIC_HOST || '')
  .split(',').map(value => value.trim().toLowerCase()).filter(Boolean);
const server = createServer(async (incoming, outgoing) => {
  const incomingHost = String(incoming.headers.host || '').toLowerCase();
  if (![new URL(origin).host, 'localhost:' + port, ...publicHosts].includes(incomingHost)) {
    outgoing.writeHead(403).end('Local loopback only');
    return;
  }
  try {
    const existingDeviceId = readDeviceCookie(incoming.headers.cookie);
    const deviceId = existingDeviceId || crypto.randomUUID();
    const setCookieHeaders = existingDeviceId ? {} : { 'set-cookie': deviceCookieHeader(deviceId) };

    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) if (value) headers.set(name, value);
    headers.set('oai-authenticated-user-id', 'device:' + deviceId);
    const init = { method: incoming.method, headers };
    if (!['GET', 'HEAD'].includes(incoming.method)) Object.assign(init, { body: Readable.toWeb(incoming), duplex: 'half' });
    const forwardedProto = String(incoming.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const isHttps = forwardedProto === 'https' || String(incoming.headers['cf-visitor'] || '').includes('"https"');
    const request = new Request(new URL(incoming.url, (isHttps ? 'https' : 'http') + '://' + incoming.headers.host), init);
    const reqUrl = new URL(request.url);
    if (request.method === 'POST' && reqUrl.pathname === '/api/reset-device') {
      if (request.headers.get('origin') !== reqUrl.origin) {
        outgoing.writeHead(403, { 'content-type': 'application/json' }).end(JSON.stringify({ error: '请求必须来自本站' }));
        return;
      }
      // 数据删除委托给正式 Worker 路由，本地只负责轮换设备 Cookie。
      const response = await worker.fetch(request, env);
      if (!response.ok) {
        outgoing.writeHead(response.status, { 'content-type': 'application/json' }).end(await response.text());
        return;
      }
      const freshId = crypto.randomUUID();
      outgoing.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'private, no-store',
        'set-cookie': deviceCookieHeader(freshId),
      }).end(await response.text());
      return;
    }
    if ((request.method === 'GET' || request.method === 'HEAD') && (reqUrl.pathname === '/app' || reqUrl.pathname.startsWith('/app/'))) {
      return await serveMooworkApp(reqUrl.pathname, request.method, outgoing, setCookieHeaders);
    }
    if (request.method === 'GET' && reqUrl.pathname.startsWith('/project-assets/')) {
      return await serveReader(reqUrl.pathname, outgoing);
    }
    const response = await worker.fetch(request, env);
    const responseHeaders = Object.fromEntries(response.headers);
    delete responseHeaders['set-cookie'];
    const cookieHeaders = typeof response.headers.getSetCookie === 'function'
      ? response.headers.getSetCookie()
      : [response.headers.get('set-cookie')].filter(Boolean);
    if (cookieHeaders.length || setCookieHeaders['set-cookie']) {
      responseHeaders['set-cookie'] = [...cookieHeaders, ...(setCookieHeaders['set-cookie'] ? [setCookieHeaders['set-cookie']] : [])];
    }
    outgoing.writeHead(response.status, responseHeaders);
    if (incoming.method === 'HEAD' || !response.body) outgoing.end();
    else if (reqUrl.pathname === '/' && response.ok) {
      const text = await response.text();
      const aiBanner = hasEnvDeepSeekKey
        ? '已接入 DeepSeek API（' + env.DEEPSEEK_MODEL + '）'
        : '可在页面内配置个人 DeepSeek Key（未配置时使用演示模式）';
      outgoing.end(text.replace('<body>', '<body><div style="background:#f2eadc;color:#475d73;border-bottom:1px solid #e0d3bf;text-align:center;padding:6px 12px;font-size:12px;letter-spacing:.01em">本地部署 · ' +
        aiBanner + ' · ' + (rawDirectory ? '资料已持久化到本机磁盘' : '内存模式') +
        ' · <a href="/app/" style="color:#1F3029;font-weight:600;text-decoration:underline">切换新版 MOOWORK 界面 →</a></div>'));
    } else Readable.fromWeb(response.body).pipe(outgoing);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end('Local preview request failed');
  }
});
server.listen(port, '127.0.0.1', () => {
  console.log('Career Radar local server available at ' + origin + '/#workbench');
  console.log('MOOWORK integrated UI available at ' + origin + '/app/');
});
