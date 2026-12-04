import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';
import { createPreviewBucket } from './preview-storage.mjs';

const port = Number(process.argv[2] || 18777);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Provide a valid local preview port.');
const origin = 'http://127.0.0.1:' + port;
const rawDirectory = process.argv[3];
const directory = rawDirectory ? resolve(rawDirectory) : null;
const BUCKET = await createPreviewBucket(directory);
const realAI = process.env.CAREER_RADAR_PREVIEW_LIVE_AI === '1';
const demoKey = 'synthetic-preview-key';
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
  BUCKET, DEEPSEEK_API_KEY: (realAI && process.env.DEEPSEEK_API_KEY) || demoKey,
  RESUME_CREDENTIALS_KEY: process.env.RESUME_CREDENTIALS_KEY || await localCipherKey(),
};

const originalFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (typeof url === 'string' && url.startsWith('https://api.github.com/repos/')) return originalFetch(url, options);
  if (typeof url === 'string' && url.startsWith('https://api.deepseek.com/') && options?.headers?.authorization !== 'Bearer ' + demoKey) {
    return realAI ? originalFetch(url, options) : Response.json({ error: { message: '请在允许真实密钥的本机预览中配置。' } }, { status: 403 });
  }
  if (url === 'https://api.deepseek.com/user/balance') return Response.json({ is_available: true });
  if (url !== 'https://api.deepseek.com/chat/completions') return Response.json({ error: 'Preview network disabled' }, { status: 403 });
  const data = JSON.parse(JSON.parse(options.body).messages[1].content);
  let generated;
  if (data.jd) generated = { priorities: [{ jdId: data.jd[0].id, keyword: '资料核验', task: '检查来源和记录。' }] };
  else if (data.job) generated = { items: data.facts.map(item => ({
    id: item.id, title: item.title, role: '', period: '',
    bullets: item.projectReferences ? item.projectReferences.filter(ref => ref.kind !== 'background').slice(0, 2).map(fact => ({
      keyword: '项目交付', text: fact.text.replace(/\r?\n/g, ' ').slice(0, 180), factIds: [fact.id],
    })) : item.approvedFacts ? item.approvedFacts.slice(0, 2).map(fact => ({
      keyword: '经历证据', text: fact.text, factIds: [fact.id],
    })) : [{ keyword: '素材核验', text: item.description }],
  })) };
  else if (data.mode === 'project_brief') generated = {
    overview: data.passages[0].text.split(/\r?\n/).find(Boolean).slice(0, 160),
    contribution: data.passages.map(part => part.text.match(/我负责[^。\n]+。?/u)?.[0]).find(Boolean) || '',
    methods: '核对项目交付与资料来源。', outcomes: '形成可回查的项目记录。',
  };
  else if (data.passages) generated = { facts: data.passages.map(part => {
    const quote = part.text.split(/(?<=[。！？])|\n/).find(line => line.trim().length >= 6)?.trim().slice(0, 250);
    return quote && { ref: part.ref, kind: 'contribution', scope: 'unknown', text: quote, quote };
  }).filter(Boolean) };
  else if (data.groups) generated = { experiences: [{
    title: '笔记演示', type: 'project',
    facts: [{ kind: 'contribution', scope: 'unknown', text: data.text.slice(0, 320), quote: data.text.slice(0, 320) }],
  }] };
  else if (data.text) generated = { groups: [{ type: 'project', title: '笔记演示' }] };
  else generated = { questions: ['这项工作中，你亲自完成了哪一步？', '有没有可复核的交付物？'] };
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(generated) } }] });
};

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

const server = createServer(async (incoming, outgoing) => {
  if (![new URL(origin).host, 'localhost:' + port].includes(incoming.headers.host)) {
    outgoing.writeHead(403).end('Local loopback only');
    return;
  }
  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(incoming.headers)) if (value) headers.set(name, value);
    headers.set('oai-authenticated-user-id', 'synthetic-loopback-preview');
    const init = { method: incoming.method, headers };
    if (!['GET', 'HEAD'].includes(incoming.method)) Object.assign(init, { body: Readable.toWeb(incoming), duplex: 'half' });
    const request = new Request(new URL(incoming.url, 'http://' + incoming.headers.host), init);
    if (request.method === 'GET' && new URL(request.url).pathname.startsWith('/project-assets/')) {
      return await serveReader(new URL(request.url).pathname, outgoing);
    }
    const response = await worker.fetch(request, env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (incoming.method === 'HEAD' || !response.body) outgoing.end();
    else if (new URL(request.url).pathname === '/' && response.ok) {
      const text = await response.text();
      outgoing.end(text.replace('<body>', '<body><div style="background:#f3e6cd;color:#352918;text-align:center;padding:6px">本机预览 · ' +
        (realAI ? '未配置个人 Key 时使用模拟 DeepSeek' : '模拟 DeepSeek') + ' · ' + (rawDirectory ? '资料保存在本机磁盘' : '重启后清空') + '</div>'));
    } else Readable.fromWeb(response.body).pipe(outgoing);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end('Local preview request failed');
  }
});
server.listen(port, '127.0.0.1', () => console.log('Career Profile preview available at ' + origin + '/#workbench'));
