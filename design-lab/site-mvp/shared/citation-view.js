/* MOOWORK 简历引用整理 · 纯函数（workspace.js 展示层与 Node 冒烟测试共用）
 * 依据栏的去重与分组规则：
 * - 后端 citationList 优先（已按 事实ID + revision 去重），citations 兜底（旧版本快照没有 citationList）；
 * - 去重键 = 引用ID + '@' + revision，仅在同一项目（item）内去重：不同项目各自的 R1/事实互不合并；
 * - bullets 记录该事实被哪些正文要点引用（1 起），供正文与事实的追溯展示。
 */
(function (global) {
  'use strict';

  const citeKey = ref => ref.id + '@' + ref.revision;

  function collectCitations(item) {
    const entries = new Map();
    const add = (ref, bullet) => {
      if (!ref || typeof ref.id !== 'string') return;
      const key = citeKey(ref);
      const entry = entries.get(key);
      if (entry) {
        if (bullet && !entry.bullets.includes(bullet)) entry.bullets.push(bullet);
      } else {
        entries.set(key, {
          id: ref.id, revision: ref.revision, text: String(ref.text || ''),
          ...(ref.label ? { label: String(ref.label) } : {}),
          bullets: bullet ? [bullet] : [],
        });
      }
    };
    for (const ref of (Array.isArray(item.citationList) ? item.citationList : [])) {
      add(ref, 0);
      for (const bullet of (Array.isArray(ref.bullets) ? ref.bullets : [])) {
        if (Number.isInteger(bullet) && bullet >= 1) add(ref, bullet);
      }
    }
    (Array.isArray(item.citations) ? item.citations : []).forEach((group, index) => {
      for (const ref of (Array.isArray(group) ? group : [])) add(ref, index + 1);
    });
    return [...entries.values()];
  }

  global.CitationView = { collectCitations };
})(typeof window !== 'undefined' ? window : globalThis);
