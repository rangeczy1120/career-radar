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

  /* 请求超时（毫秒）。DeepSeek 相关接口实测耗时较长，单独放宽。 */
  const TIMEOUTS = {
    default: 15000,
    discover: 60000, // POST /api/jobs/discover 实测 20-40s
    rematch: 45000, // POST /api/jobs/rematch 实测 7-13s
    draft: 45000, // POST /api/resume-builder/draft 实测 2-4s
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

  async function requestJson(url, options = {}, timeout = TIMEOUTS.default) {
    try {
      return await requestOnce(url, options, timeout);
    } catch (err) {
      // 仅超时与断网自动重试一次（间隔 1s）；业务错误（4xx/5xx）不重试，直接展示后端文案。
      if (isTimeoutError(err) || isNetworkError(err)) {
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

  function postJson(url, body, timeout) {
    return requestJson(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }, timeout);
  }

  /* ---------- 岗位 API ---------- */
  const getJobs = () => requestJson('/api/jobs');
  const discoverJobs = payload => postJson('/api/jobs/discover', payload || {}, TIMEOUTS.discover);
  const rematchJobs = () => postJson('/api/jobs/rematch', {}, TIMEOUTS.rematch);
  const removeJob = id => postJson('/api/jobs/remove', { id });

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
    for (const k of [SAVED_KEY, VERSIONS_KEY, APPS_KEY, TODOS_KEY]) {
      try { localStorage.removeItem(k); } catch {}
    }
    return { ok: true };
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
    if (window.ProjectMaterials?.readMaterials) {
      try {
        const parsed = await window.ProjectMaterials.readMaterials(file);
        if (Array.isArray(parsed?.sections) && parsed.sections.length) return parsed.sections;
      } catch {}
    }
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (['txt', 'md', 'json'].includes(ext)) {
      const text = await file.text();
      const blocks = text.split(/\r?\n\s*\r?\n/).map(s => s.trim()).filter(Boolean);
      const sections = [];
      let idx = 1;
      for (const block of blocks) {
        for (let pos = 0; pos < block.length; pos += 6000) {
          sections.push({ label: `第 ${idx++} 段`, text: block.slice(pos, pos + 6000) });
          if (sections.length >= 200) break;
        }
        if (sections.length >= 200) break;
      }
      return sections.length ? sections : [{ label: '全文', text: (text.trim() || file.name).slice(0, 6000) }];
    }
    return [{ label: '已保留原件', text: `已上传原件 ${file.name}（${Math.round(file.size / 1024)} KB）。如需逐页解析 PDF/Word 文本，可在旧版工作台项目资料库中完成解析。` }];
  }

  async function uploadProjectSource(projectId, file) {
    const sections = await extractSimpleSections(file);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('sections', JSON.stringify(sections));
    return requestJson('/api/career-profile/project-sources/upload?project=' + encodeURIComponent(projectId), {
      method: 'POST',
      body: fd,
    });
  }

  /* ---------- AI 简历生成器 API ---------- */
  const getBuilder = () => requestJson('/api/resume-builder');
  const saveDeepSeekKey = key => postJson('/api/resume-builder/settings/deepseek', { key });
  const draftResume = payload => postJson('/api/resume-builder/draft', payload, TIMEOUTS.draft);
  async function uploadWordTemplate(file) {
    return requestJson('/api/resume-builder/upload?name=' + encodeURIComponent(file.name), {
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

  /* ---------- 岗位收藏（与原站共用 career-radar-saved） ---------- */
  function readSavedJobs() {
    try {
      const arr = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch { return new Set(); }
  }
  function writeSavedJobs(set) {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify([...set])); } catch {}
  }

  /* ---------- 本机简历版本快照（浏览器持久化） ---------- */
  function readVersions() {
    try {
      const arr = JSON.parse(localStorage.getItem(VERSIONS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function saveVersion(version) {
    const list = readVersions();
    const idx = list.findIndex(v => v.id === version.id);
    if (idx >= 0) list[idx] = version;
    else list.unshift(version);
    try { localStorage.setItem(VERSIONS_KEY, JSON.stringify(list.slice(0, 50))); } catch {}
    return list;
  }
  function deleteVersion(id) {
    const list = readVersions().filter(v => v.id !== id);
    try { localStorage.setItem(VERSIONS_KEY, JSON.stringify(list)); } catch {}
    return list;
  }

  /* ---------- 本机申请记录（浏览器持久化） ---------- */
  function readApplications() {
    try {
      const arr = JSON.parse(localStorage.getItem(APPS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writeApplications(list) {
    try { localStorage.setItem(APPS_KEY, JSON.stringify(list.slice(0, 200))); } catch {}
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
      const arr = JSON.parse(localStorage.getItem(TODOS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writeTodos(list) {
    try { localStorage.setItem(TODOS_KEY, JSON.stringify(list)); } catch {}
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
    getJobs, discoverJobs, rematchJobs, removeJob,
    getResume, putResumeForm, deleteResumeFile, resetDevice,
    getCareerProfile, postCareerProfile, ensureCareerProfile,
    getProjectSources, getProjectSourceDetail, projectSourceDownloadUrl, uploadProjectSource,
    getBuilder, saveDeepSeekKey, draftResume, exportResume, uploadWordTemplate,
    listResumeVersions, getResumeVersion, saveResumeVersion, exportResumeVersion,
    listApplications, getApplication, createApplication, updateApplication, appendApplicationEvent,
    readSavedJobs, writeSavedJobs,
    readVersions, saveVersion, deleteVersion,
    readApplications, writeApplications, upsertApplication,
    readTodos, writeTodos,
    todayIso, nowTimeLabel,
  };
})();
