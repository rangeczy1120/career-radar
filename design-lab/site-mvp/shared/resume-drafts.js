/* MOOWORK 简历草稿存储规则 · 纯函数（api-client.js 接入 localStorage，Node 冒烟测试共用）
 * - 按岗位 ID 隔离草稿；账号隔离由 api-client 的作用域键负责
 * - 草稿与正式版本（versions）互相独立，只存最近 N 个岗位的草稿
 * - 损坏/非法条目在读取与写入时被剔除，不阻塞其他草稿
 */
(function (global) {
  'use strict';

  const DRAFT_LIMIT = 12;

  function normalize(list) {
    if (!list || typeof list !== 'object' || Array.isArray(list)) return {};
    const out = {};
    for (const [jobId, draft] of Object.entries(list)) {
      if (!/^[a-z0-9-]{1,80}$/i.test(jobId)) continue;
      if (!validDraft(draft)) continue;
      out[jobId] = draft;
    }
    return out;
  }

  function validDraft(draft) {
    return Boolean(draft && typeof draft === 'object' &&
      Array.isArray(draft.sections) && Array.isArray(draft.items) && draft.items.length &&
      draft.items.every(item => item && typeof item === 'object'));
  }

  // 保存（draft 为 null 表示删除）；超出容量时按 updatedAt 淘汰最旧岗位
  function saveDraft(list, jobId, draft) {
    const drafts = normalize(list);
    if (typeof jobId !== 'string' || !/^[a-z0-9-]{1,80}$/i.test(jobId)) return drafts;
    if (draft != null && !validDraft(draft)) return drafts;
    if (draft == null) delete drafts[jobId];
    else drafts[jobId] = { ...draft, updatedAt: draft.updatedAt || new Date().toISOString() };
    const keys = Object.keys(drafts).sort((a, b) =>
      String(drafts[a].updatedAt || '').localeCompare(String(drafts[b].updatedAt || '')));
    const kept = {};
    for (const key of keys.slice(-DRAFT_LIMIT)) kept[key] = drafts[key];
    return kept;
  }

  global.ResumeDrafts = { saveDraft, validDraft, DRAFT_LIMIT };
})(typeof window !== 'undefined' ? window : globalThis);
