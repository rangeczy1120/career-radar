/* MOOWORK 真实业务接口与本机存储客户端
 * 与 Worker / preview-career-profile.mjs 同源通信（/api/*）。
 * 岗位收藏复用原站 localStorage['career-radar-saved']；
 * 简历版本快照与申请追踪（后端暂无对应表）保存在本机浏览器 localStorage。
 */
(() => {
  'use strict';

  const SAVED_KEY = 'career-radar-saved';
  const VERSIONS_KEY = 'moowork-resume-versions-v1';
  const APPS_KEY = 'moowork-applications-v1';
  const TODOS_KEY = 'moowork-todos-v1';
  const DRAFTS_KEY = 'moowork-resume-drafts-v1';
  const DRAFT_HISTORY_KEY = 'moowork-resume-draft-history-v1';

  /* ---------- localStorage 账号作用域隔离（docs/frontend/localstorage-account-scoping.md）
   * 已登录：scope = u<完整用户 ID>，绝不回退读旧无前缀键；
   * 未登录（设备/游客）：scope = d，新键不存在时回退读旧键（保留设备历史数据）。
   * 仅为本地数据隔离，不是服务端权限控制。 */
  let currentScope = 'd';
  let currentUserId = '';
  let currentUserName = '';

  function scopedKey(base, legacyKey) {
    const scoped = `${base}-${currentScope}`;
    if (currentScope === 'd') {
      try {
        if (localStorage.getItem(scoped) === null && localStorage.getItem(legacyKey) !== null) return legacyKey;
      } catch {}
    }
    return scoped;
  }

  function scopedGet(base, legacyKey) {
    try { return localStorage.getItem(scopedKey(base, legacyKey)); } catch { return null; }
  }
  function scopedSet(base, legacyKey, value) {
    try { localStorage.setItem(scopedKey(base, legacyKey), value); } catch {}
  }
  function scopedRemove(base, legacyKey) {
    try {
      localStorage.removeItem(scopedKey(base, legacyKey));
      if (currentScope === 'd') localStorage.removeItem(legacyKey);
    } catch {}
  }

  /* 页面初始化时等待该 Promise 后再读写 localStorage，避免以错误作用域加载数据。 */
  const ready = (async () => {
    try {
      const session = await requestJson('/api/auth/session', {}, 8000);
      if (session?.authenticated && session.user) {
        // 优先使用完整用户 ID；当前后端 /api/auth/session 的 user 可能缺少 id（索引对象未存 userId，
        // 待业务侧修复，见 PR 说明）。兜底使用唯一用户名作作用域标识，仍保证不跨账号串数据。
        const ident = session.user.id || session.user.username;
        if (ident) {
          currentUserId = session.user.id || '';
          currentUserName = session.user.username || '';
          currentScope = 'u' + ident;
        }
      }
    } catch {}
    return currentScope;
  })();

  /* 请求超时（毫秒）。DeepSeek 相关接口实测耗时较长，单独放宽。 */
  const TIMEOUTS = {
    default: 15000,
    discover: 60000, // POST /api/jobs/discover 实测 20-40s
    draft: 45000, // POST /api/resume-builder/draft 实测 2-4s
    chat: 45000, // POST /api/resume-builder/chat 对话诊断与改写
    organize: 40000, // POST /api/career-profile/organize-from-resume 实测 1-2s
    export: 30000, // POST /api/resume-builder/export
  };

  function isTimeoutError(err) {
    return err?.name === 'TimeoutError';
  }

  function isNetworkError(err) {
    return err instanceof TypeError;
  }

  /* 统一转换为面向用户的中文错误；业务错误（含 status）原样透传以展示后端文案。 */
  function toUserError(err) {
    if (isTimeoutError(err)) {
      const e = new Error('请求超时，请稍后重试。');
      e.status = 0;
      e.timeout = true;
      return e;
    }
    if (isNetworkError(err)) {
      const e = new Error('网络连接失败，请检查网络后重试。');
      e.status = 0;
      e.network = true;
      return e;
    }
    return err;
  }

  async function requestOnce(url, options, timeout) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new DOMException('请求超时', 'TimeoutError')), timeout);
    try {
      const res = await fetch(url, { cache: 'no-store', ...options, signal: ctrl.signal });
      let data = null;
      try { data = await res.json(); } catch {}
      if (!res.ok) {
        const err = new Error(data?.error || `请求失败（HTTP ${res.status}）`);
        err.status = res.status;
        err.data = data;
        throw err;
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  async function requestJson(url, options = {}, timeout = TIMEOUTS.default, retryOnNetwork = true) {
    try {
      return await requestOnce(url, options, timeout);
    } catch (err) {
      // 仅超时与断网自动重试一次（间隔 1s）；业务错误（4xx/5xx）不重试，直接展示后端文案。
      // 计费类接口（搜岗/重新匹配等 AI 调用）传入 retryOnNetwork=false，避免盲目重试导致重复计费。
      if (retryOnNetwork && (isTimeoutError(err) || isNetworkError(err))) {
        await new Promise(resolve => setTimeout(resolve, 1000));
        try {
          return await requestOnce(url, options, timeout);
        } catch (err2) {
          throw toUserError(err2);
        }
      }
      throw toUserError(err);
    }
  }

  function postJson(url, body, timeout, retryOnNetwork) {
    return requestJson(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }, timeout, retryOnNetwork);
  }

  /* ---------- 岗位 API ---------- */
  const getJobs = () => requestJson('/api/jobs');
  // 搜岗是 AI 计费接口：禁止盲目网络重试，避免重复扣费
  const discoverJobs = payload => postJson('/api/jobs/discover', payload || {}, TIMEOUTS.discover, false);
  const removeJob = id => postJson('/api/jobs/remove', { id }, undefined, false);

  /* ---------- 异步搜岗任务（F-02） ---------- */
  const discoverJobsAsync = payload => postJson('/api/jobs/discover', { ...(payload || {}), async: true }, 15000, false);
  const discoverTaskStatus = taskId => requestJson('/api/jobs/discover-status?task=' + encodeURIComponent(taskId), {}, 15000, false);

  /* 搜索任务本地恢复（按账号作用域隔离，仅供页面刷新后恢复轮询状态） */
  const DISCOVER_TASK_KEY = 'moowork-discover-task';
  const getDiscoverTask = () => scopedGet(DISCOVER_TASK_KEY, DISCOVER_TASK_KEY);
  const setDiscoverTask = taskId => scopedSet(DISCOVER_TASK_KEY, DISCOVER_TASK_KEY, String(taskId || ''));
  const clearDiscoverTask = () => scopedRemove(DISCOVER_TASK_KEY, DISCOVER_TASK_KEY);

  /* ---------- 简历与素材 API ---------- */
  const getResume = () => requestJson('/api/resume');
  async function putResumeForm(formData) {
    return requestJson('/api/resume', { method: 'PUT', body: formData });
  }
  async function deleteResumeFile(revision, clearSummary = false) {
    const fd = new FormData();
    fd.append('action', 'delete-file');
    fd.append('revision', revision);
    if (clearSummary) fd.append('clearSummary', 'true');
    return putResumeForm(fd);
  }
  async function resetDevice() {
    await postJson('/api/reset-device', { confirm: true });
    // 清空本机所有作用域下的账号数据缓存（含旧的无前缀键）、搜索记忆与 AI 对话记录
    const bases = [SAVED_KEY, VERSIONS_KEY, APPS_KEY, TODOS_KEY, DRAFTS_KEY, DRAFT_HISTORY_KEY, DISCOVER_TASK_KEY, 'moowork-discover-memory-v1'];
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      for (const key of keys) {
        if (key && bases.some(base => key === base || key.startsWith(base + '-'))) localStorage.removeItem(key);
      }
    } catch {}
    try {
      const keys = [];
      for (let i = 0; i < sessionStorage.length; i++) keys.push(sessionStorage.key(i));
      for (const key of keys) {
        if (key && key.startsWith('moowork-resume-chat-v1')) sessionStorage.removeItem(key);
      }
    } catch {}
    return { ok: true };
  }

  /* ---------- 简历草稿（按账号作用域 + 岗位隔离，独立于正式版本） ---------- */
  function readDrafts() {
    try { return JSON.parse(scopedGet(DRAFTS_KEY, DRAFTS_KEY) || '{}'); } catch { return {}; }
  }
  function saveResumeDraft(jobId, draft) {
    try {
      scopedSet(DRAFTS_KEY, DRAFTS_KEY, JSON.stringify(ResumeDrafts.saveDraft(readDrafts(), jobId, draft)));
      return true;
    } catch { return false; }
  }
  function readResumeDraft(jobId) {
    try {
      const draft = readDrafts()[jobId];
      return ResumeDrafts.validDraft(draft) ? draft : null;
    } catch { return null; }
  }
  function clearResumeDraft(jobId) {
    return saveResumeDraft(jobId, null);
  }
  /* 草稿版本历史（最近 N 个草稿快照，按账号作用域 + 岗位隔离；用于查看与回退） */
  function readDraftHistory() {
    try {
      const parsed = JSON.parse(scopedGet(DRAFT_HISTORY_KEY, DRAFT_HISTORY_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch { return {}; }
  }
  function writeDraftHistory(history) {
    try {
      scopedSet(DRAFT_HISTORY_KEY, DRAFT_HISTORY_KEY, JSON.stringify(history && typeof history === 'object' ? history : {}));
      return true;
    } catch { return false; }
  }

  /* ---------- 经历事实库 API ---------- */
  const getCareerProfile = () => requestJson('/api/career-profile');
  const postCareerProfile = (path, payload, timeout) => postJson('/api/career-profile' + path, payload, timeout);

  async function ensureCareerProfile(includeDefaults = true) {
    let data = await getCareerProfile();
    if (data.active) return data;
    const preview = await postCareerProfile('/migration/preview', { includeDefaults });
    data = await postCareerProfile('/migration/commit', {
      revision: preview.revision,
      token: preview.token,
      includeDefaults,
    });
    return data;
  }

  async function getProjectSources(projectId) {
    return requestJson('/api/career-profile/project-sources?project=' + encodeURIComponent(projectId));
  }

  async function getProjectSourceDetail(projectId, sourceId) {
    return requestJson('/api/career-profile/project-sources?project=' + encodeURIComponent(projectId) + '&source=' + encodeURIComponent(sourceId));
  }

  function projectSourceDownloadUrl(projectId, sourceId) {
    return '/api/career-profile/project-sources?project=' + encodeURIComponent(projectId) + '&source=' + encodeURIComponent(sourceId) + '&download=1';
  }

  async function extractSimpleSections(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const plain = ['txt', 'md', 'json'].includes(ext);
    // DOCX/PPTX/PDF/ZIP 交给 ProjectMaterials.readMaterials 解析（ZIP 会提取 README、文档、源码等文字）；
    // 纯文本类文件较大时不走整份读取，改为下面只读头部 2 MiB。
    if (window.ProjectMaterials?.readMaterials && (!plain || file.size <= 4 * 1024 * 1024)) {
      try {
        const parsed = await window.ProjectMaterials.readMaterials(file);
        const sections = Array.isArray(parsed) ? parsed : parsed?.sections;
        if (Array.isArray(sections) && sections.length) return sections;
      } catch {}
    }
    if (plain) {
      const text = await (file.size > 2 * 1024 * 1024 ? file.slice(0, 2 * 1024 * 1024) : file).text();
      const blocks = text.split(/\r?\n\s*\r?\n/).map(s => s.trim()).filter(Boolean);
      const sections = [];
      let idx = 1;
      // 服务端限制 320,000 字：超出部分不提取，原件仍会完整保存。
      let budget = 300000;
      for (const block of blocks) {
        for (let pos = 0; pos < block.length && budget > 0; pos += 6000) {
          const slice = block.slice(pos, pos + Math.min(6000, budget));
          sections.push({ label: `第 ${idx++} 段`, text: slice });
          budget -= slice.length;
          if (sections.length >= 200) break;
        }
        if (sections.length >= 200 || budget <= 0) break;
      }
      return sections.length ? sections : [{ label: '全文', text: (text.trim() || file.name).slice(0, 6000) }];
    }
    return [{ label: '已保留原件', text: `已上传原件 ${file.name}（${Math.round(file.size / 1024)} KB）。未提取到可预览文字，可下载原件查看。` }];
  }

  /* 上传：单文件上限 500 MiB。部分托管网关对 multipart 请求体有约 6 MB 缓冲上限（二进制实测约 4.4 MiB），
   * 超过 3 MiB 的文件自动切成 ≤3 MiB 分片逐片上传 + upload-complete 组装，避免被网关 413 或中途断连。 */
  const maxUploadFileBytes = 500 * 1024 * 1024;
  const uploadChunkBytes = 3 * 1024 * 1024;

  async function uploadProjectSource(projectId, file, onProgress) {
    if (file.size > maxUploadFileBytes) {
      const err = new Error('文件超过 500 MiB，请压缩或拆分后再上传。');
      err.status = 413;
      throw err;
    }
    const sections = await extractSimpleSections(file);
    const uploadUrl = '/api/career-profile/project-sources/upload?project=' + encodeURIComponent(projectId);
    if (file.size <= uploadChunkBytes) {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('sections', JSON.stringify(sections));
      return requestJson(uploadUrl, { method: 'POST', body: fd }, 30000);
    }
    const uploadId = typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2);
    const partCount = Math.ceil(file.size / uploadChunkBytes);
    const chunkUrl = uploadUrl.replace('/upload', '/upload-chunk') + '&upload=' + encodeURIComponent(uploadId) + '&part=';
    for (let part = 0; part < partCount; part++) {
      const fd = new FormData();
      fd.append('file', file.slice(part * uploadChunkBytes, Math.min(file.size, (part + 1) * uploadChunkBytes)));
      await requestJson(chunkUrl + part, { method: 'POST', body: fd }, 60000);
      if (typeof onProgress === 'function') onProgress(part + 1, partCount);
    }
    // 组装不可安全重试（分片在组装开始后即被清理），网络重试交给用户体验决定
    return postJson('/api/career-profile/project-sources/upload-complete?project=' + encodeURIComponent(projectId) + '&upload=' + encodeURIComponent(uploadId), {
      name: file.name, parts: Array.from({ length: partCount }, (value, index) => index), sections,
    }, 180000, false);
  }

  /* ---------- AI 简历生成器 API ---------- */
  const getBuilder = () => requestJson('/api/resume-builder');
  const saveDeepSeekKey = key => postJson('/api/resume-builder/settings/deepseek', { key });
  const draftResume = payload => postJson('/api/resume-builder/draft', payload, TIMEOUTS.draft);
  const chatResume = payload => postJson('/api/resume-builder/chat', payload, TIMEOUTS.chat, false);
  const analyzeResumeGaps = payload => postJson('/api/resume-builder/gaps', payload, TIMEOUTS.chat, false);
  async function previewResumeDocx(payload, signal) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new DOMException('预览生成超时', 'TimeoutError')), 15000);
    if (signal) signal.addEventListener('abort', () => ctrl.abort(), { once: true });
    try {
      const res = await fetch('/api/resume-builder/preview-docx', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        let msg = '生成 Word 预览失败';
        try { msg = (await res.json()).error || msg; } catch {}
        throw new Error(msg);
      }
      return {
        blob: await res.blob(),
        isSample: res.headers.get('x-preview-sample') === '1',
      };
    } catch (err) {
      throw toUserError(err);
    } finally {
      clearTimeout(timer);
    }
  }
  async function uploadWordTemplate(file, name = file.name) {
    return requestJson('/api/resume-builder/upload?name=' + encodeURIComponent(name), {
      method: 'POST',
      body: file,
    });
  }

  async function exportResume(payload) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new DOMException('导出超时', 'TimeoutError')), TIMEOUTS.export);
    try {
      const res = await fetch('/api/resume-builder/export', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        let msg = '导出 Word 失败';
        try { msg = (await res.json()).error || msg; } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      const encoded = res.headers.get('content-disposition')?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const filename = encoded ? decodeURIComponent(encoded) : '投递简历.docx';
      return { blob, filename };
    } catch (err) {
      throw toUserError(err);
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- 简历版本 API（服务端不可变快照） ---------- */
  const listResumeVersions = () => requestJson('/api/resume-versions');
  const getResumeVersion = id => requestJson('/api/resume-versions/' + encodeURIComponent(id));
  const saveResumeVersion = payload => postJson('/api/resume-versions', payload);
  const deleteResumeVersion = versionId => requestJson('/api/resume-versions/' + encodeURIComponent(versionId), { method: 'DELETE' });
  async function exportResumeVersion(versionId) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new DOMException('导出超时', 'TimeoutError')), TIMEOUTS.export);
    try {
      const res = await fetch('/api/resume-versions/' + encodeURIComponent(versionId) + '/export', { signal: ctrl.signal });
      if (!res.ok) {
        let msg = '下载版本文件失败';
        try { msg = (await res.json()).error || msg; } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      const encoded = res.headers.get('content-disposition')?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const filename = encoded ? decodeURIComponent(encoded) : '简历版本.docx';
      return { blob, filename, checksum: res.headers.get('x-checksum-sha256') || '' };
    } catch (err) {
      throw toUserError(err);
    } finally {
      clearTimeout(timer);
    }
  }

  /* ---------- 申请记录 API（事件驱动状态 + expectedRevision 乐观锁） ---------- */
  const listApplications = () => requestJson('/api/applications');
  const getApplication = id => requestJson('/api/applications/' + encodeURIComponent(id));
  const createApplication = payload => postJson('/api/applications', payload);
  const updateApplication = (id, payload) => postJson('/api/applications/' + encodeURIComponent(id), payload);
  const appendApplicationEvent = (id, payload) => postJson('/api/applications/' + encodeURIComponent(id) + '/events', payload);

  /* ---------- 岗位收藏（按账号作用域隔离） ---------- */
  function readSavedJobs() {
    try {
      const arr = JSON.parse(scopedGet(SAVED_KEY, SAVED_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch { return new Set(); }
  }
  function writeSavedJobs(set) {
    scopedSet(SAVED_KEY, SAVED_KEY, JSON.stringify([...set]));
  }

  /* ---------- 本机简历版本快照（按账号作用域隔离） ---------- */
  function readVersions() {
    try {
      const arr = JSON.parse(scopedGet(VERSIONS_KEY, VERSIONS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function saveVersion(version) {
    const list = readVersions();
    const idx = list.findIndex(v => v.id === version.id);
    if (idx >= 0) list[idx] = version;
    else list.unshift(version);
    scopedSet(VERSIONS_KEY, VERSIONS_KEY, JSON.stringify(list.slice(0, 50)));
    return list;
  }
  function deleteVersion(id) {
    const list = readVersions().filter(v => v.id !== id);
    scopedSet(VERSIONS_KEY, VERSIONS_KEY, JSON.stringify(list));
    return list;
  }

  /* ---------- 本机申请记录（按账号作用域隔离；仅旧数据展示与兼容） ---------- */
  function readApplications() {
    try {
      const arr = JSON.parse(scopedGet(APPS_KEY, APPS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writeApplications(list) {
    scopedSet(APPS_KEY, APPS_KEY, JSON.stringify(list.slice(0, 200)));
    return list;
  }
  function upsertApplication(app) {
    const list = readApplications();
    const idx = list.findIndex(item => item.id === app.id || (app.jobId && item.jobId === app.jobId));
    if (idx >= 0) {
      list[idx] = { ...list[idx], ...app, id: list[idx].id };
    } else {
      list.unshift(app);
    }
    return writeApplications(list);
  }
  function readTodos() {
    try {
      const arr = JSON.parse(scopedGet(TODOS_KEY, TODOS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writeTodos(list) {
    scopedSet(TODOS_KEY, TODOS_KEY, JSON.stringify(list));
  }

  function todayIso() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function nowTimeLabel() {
    const now = new Date();
    return `${todayIso()} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  window.MooworkAPI = {
    ready, // 页面初始化时 await 后再读写 localStorage（账号作用域解析完成）
    getScope: () => currentScope,
    getUserId: () => currentUserId,
    getUserName: () => currentUserName,
    getJobs, discoverJobs, removeJob,
    discoverJobsAsync, discoverTaskStatus, getDiscoverTask, setDiscoverTask, clearDiscoverTask,
    getResume, putResumeForm, deleteResumeFile, resetDevice,
    getCareerProfile, postCareerProfile, ensureCareerProfile,
    getProjectSources, getProjectSourceDetail, projectSourceDownloadUrl, uploadProjectSource,
    getBuilder, saveDeepSeekKey, draftResume, chatResume, analyzeResumeGaps, previewResumeDocx, exportResume, uploadWordTemplate,
    listResumeVersions, getResumeVersion, saveResumeVersion, deleteResumeVersion, exportResumeVersion,
    readResumeDraft, saveResumeDraft, clearResumeDraft, readDraftHistory, writeDraftHistory,
    listApplications, getApplication, createApplication, updateApplication, appendApplicationEvent,
    readSavedJobs, writeSavedJobs,
    readVersions, saveVersion, deleteVersion,
    readApplications, writeApplications, upsertApplication,
    readTodos, writeTodos,
    todayIso, nowTimeLabel,
  };
})();
