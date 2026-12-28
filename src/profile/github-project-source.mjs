const origin = 'https://api.github.com';
const maxBytes = 120000;
const encoder = new TextEncoder();

function error(message, status) {
  return Object.assign(new Error(message), { status });
}

function repoAddress(repository) {
  const match = typeof repository === 'string' && repository.trim().match(/^https:\/\/github\.com\/([A-Za-z\d-]{1,39})\/([A-Za-z\d_.-]{1,100})\/?$/);
  const name = match && match[2].replace(/\.git$/i, '');
  if (!name || name === '.' || name === '..') throw error('请输入完整的 GitHub 仓库地址，例如 https://github.com/所有者/仓库。', 400);
  return match[1] + '/' + name;
}

function filePath(path) {
  const text = typeof path === 'string' ? path.trim() : '';
  if (text && (text.length > 300 || text.split('/').some(part => !part || part === '.' || part === '..') ||
      /[\\\u0000-\u001f\u007f]/.test(text))) throw error('请输入有效的仓库内相对路径。', 400);
  return text;
}

async function githubText(path, accept, limit, reading) {
  let res;
  try {
    res = await fetch(origin + path, { headers: { accept }, credentials: 'omit', redirect: 'manual', signal: AbortSignal.timeout(10000) });
  } catch (reason) {
    if (reason.name === 'TimeoutError' || reason.name === 'AbortError') throw error('连接 GitHub 超时。可以重试，或直接上传文件。', 502);
    throw error('本次未能连到 GitHub。请检查网络，或直接上传 README。', 502);
  }
  if (res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) throw error('仓库地址已跳转。请在 GitHub 打开仓库，复制最终地址后重试。', 422);
  if (res.status === 429 || (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0')) {
    throw error('GitHub 的公开 API 已达到访问频率上限。请稍后重试，或直接上传文件。', 429);
  }
  if (res.status === 404) throw error(reading === 'repo'
    ? 'GitHub 找不到这个公开仓库。请检查仓库地址和可见性。私有仓库可以下载资料后直接上传。'
    : '找不到指定文件或 README。请核对仓库里的文件路径与大小写。', 404);
  if (res.status === 409) throw error('仓库没有可读取的提交。', 422);
  if (res.status === 403) throw error('GitHub 拒绝了公开读取。私有仓库可以下载资料后直接上传。', 403);
  if (!res.ok || !res.body) throw error('GitHub 暂时无法返回文件，可直接上传本地文件。', 502);
  const reader = res.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw error('GitHub 文件过大，请选择 120 KB 以内的文本文件。', 413);
    }
    parts.push(value);
  }
  return new Blob(parts).text();
}

export async function readPublicGithub(repository, path = '') {
  const repo = repoAddress(repository);
  const wanted = filePath(path);
  const base = '/repos/' + repo;
  const sha = (await githubText(base + '/commits/HEAD', 'application/vnd.github.sha', 1024, 'repo')).trim();
  if (!/^[0-9a-f]{40}$/.test(sha)) throw error('无法确定 GitHub 仓库当前的提交版本。', 502);
  const location = wanted ? '/contents/' + wanted.split('/').map(encodeURIComponent).join('/') : '/readme';
  const raw = await githubText(base + location + '?ref=' + sha, 'application/vnd.github+json', 205000, 'file');
  let file;
  try { file = JSON.parse(raw); } catch { throw error('GitHub 返回了无法读取的文件信息。', 502); }
  if (file.encoding !== 'base64' || typeof file.path !== 'string' || typeof file.content !== 'string') throw error('请选择单个 UTF-8 文本、源码或 README 文件。', 422);
  let text;
  try {
    const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, '')), char => char.charCodeAt(0));
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch { throw error('这个文件无法作为 UTF-8 文本读取。', 422); }
  return { repository: 'https://github.com/' + repo, path: file.path, sha, text };
}

export function githubSource(snapshot) {
  if (!snapshot || typeof snapshot.text !== 'string') throw error('缺少仓库文件文字。', 400);
  const repo = repoAddress(snapshot.repository);
  const path = filePath(snapshot.path);
  if (!path || typeof snapshot.sha !== 'string' || !/^[0-9a-f]{40}$/.test(snapshot.sha)) throw error('缺少 GitHub 文件路径或提交版本。', 400);
  const bytes = encoder.encode(snapshot.text);
  if (bytes.length > maxBytes) throw error('GitHub 文件最多 120 KB。', 413);
  if (!bytes.length || bytes.includes(0)) throw error('请选择 UTF-8 文本文件。', 422);
  const lines = snapshot.text.split(/\r?\n/);
  const sections = [];
  for (let start = 0; start < lines.length; start += 30) {
    const text = lines.slice(start, start + 30).join('\n');
    if (text.length > 8000) throw error('仓库文件的行过长。请选择更短的文本，或下载后分段上传。', 413);
    sections.push({ label: '第 ' + (start + 1) + '–' + Math.min(lines.length, start + 30) + ' 行', text });
  }
  const url = 'https://github.com/' + repo + '/blob/' + snapshot.sha + '/' + path.split('/').map(encodeURIComponent).join('/');
  return { bytes, url, sections, name: repo.split('/')[1] + ' · ' + path };
}
