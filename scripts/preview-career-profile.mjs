import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import worker from '../dist/server/index.js';

const port = Number(process.argv[2] || 18777);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Provide a valid local preview port.');
const origin = 'http://127.0.0.1:' + port;
const objects = new Map();
const BUCKET = {
  async get(key) {
    const value = objects.get(key);
    return value && { etag: value.etag, json: async () => JSON.parse(value.body) };
  },
  async put(key, body, { onlyIf } = {}) {
    const previous = objects.get(key);
    if ((onlyIf?.etagMatches && onlyIf.etagMatches !== previous?.etag) || (onlyIf?.etagDoesNotMatch && previous)) return null;
    const etag = crypto.randomUUID();
    objects.set(key, { etag, body });
    return { etag };
  },
  async delete(key) { objects.delete(key); },
};
const env = {
  BUCKET, DEEPSEEK_API_KEY: 'synthetic-preview-key',
  RESUME_CREDENTIALS_KEY: Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64'),
};

globalThis.fetch = async (url, options) => {
  if (url === 'https://api.deepseek.com/user/balance') return Response.json({ is_available: true });
  if (url !== 'https://api.deepseek.com/chat/completions') return Response.json({ error: 'Preview network disabled' }, { status: 403 });
  const data = JSON.parse(JSON.parse(options.body).messages[1].content);
  let generated;
  if (data.jd) generated = { priorities: [{ jdId: data.jd[0].id, keyword: '资料核验', task: '检查来源和记录。' }] };
  else if (data.job) generated = { items: data.facts.map(item => ({
    id: item.id, title: item.title, role: '', period: '',
    bullets: item.approvedFacts ? item.approvedFacts.slice(0, 2).map(fact => ({
      keyword: '经历证据', text: fact.text, factIds: [fact.id],
    })) : [{ keyword: '素材核验', text: item.description }],
  })) };
  else if (data.groups) generated = { experiences: [{
    title: '笔记演示', type: 'project',
    facts: [{ kind: 'contribution', scope: 'unknown', text: data.text.slice(0, 320), quote: data.text.slice(0, 320) }],
  }] };
  else if (data.text) generated = { groups: [{ type: 'project', title: '笔记演示' }] };
  else generated = { questions: ['这项工作中，你亲自完成了哪一步？', '有没有可复核的交付物？'] };
  return Response.json({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(generated) } }] });
};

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
    const response = await worker.fetch(request, env);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (incoming.method === 'HEAD' || !response.body) outgoing.end();
    else if (new URL(request.url).pathname === '/' && response.ok) {
      const text = await response.text();
      outgoing.end(text.replace('<body>', '<body><div style="background:#f3e6cd;color:#352918;text-align:center;padding:6px">本机预览 · 合成数据 / 模拟 DeepSeek · 重启后清空</div>'));
    } else Readable.fromWeb(response.body).pipe(outgoing);
  } catch {
    if (!outgoing.headersSent) outgoing.writeHead(500);
    outgoing.end('Local preview request failed');
  }
});
server.listen(port, '127.0.0.1', () => console.log('Career Profile preview available at ' + origin + '/#workbench'));
