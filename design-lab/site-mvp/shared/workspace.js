/* MOOWORK 功能页 · 真实业务接口接入版
 * 服务 resume.html（AI 简历）、versions.html（简历管理）、applications.html（申请记录）。
 * 通过 shared/api-client.js 与同源 /api/* 及本机 localStorage 通信。
 */
(() => {
  'use strict';

  const api = window.MooworkAPI;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const cleanStr = value => String(value ?? '').replace(/[\uE000-\uF8FF]+\s*/gu, '').replace(/\s+/g, ' ').trim();
  const cleanBulletLines = text => String(text ?? '')
    .split(/\r?\n/)
    .map(line => line.replace(/^[\s]*[\uE000-\uF8FF•●▪▸◆·]+\s*/u, '').replace(/[\uE000-\uF8FF]/gu, '').trim())
    .filter(Boolean);
  const esc = value => String(value ?? '').replace(/[\uE000-\uF8FF]/gu, '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  function formatPointHtml(raw) {
    const clean = cleanStr(raw).replace(/^[•●▪▸◆·]\s*/, '');
    const m = clean.match(/^([^：:]{2,22})[：:]\s*(.+)$/);
    if (m) return `<strong>${esc(m[1])}：</strong>${esc(m[2])}`;
    return esc(clean);
  }

  /* ---------- toast ---------- */
  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(10px);z-index:120;max-width:min(520px,90vw);padding:10px 18px;border:1px solid rgb(242 239 230 / 16%);border-radius:0;background:#14352A;color:#F2EFE6;font:13px/1.5 "Source Han Sans SC","PingFang SC",sans-serif;letter-spacing:.02em;opacity:0;pointer-events:none;transition:opacity .18s ease,transform .18s ease;box-shadow:0 8px 22px rgb(20 53 42 / 22%)';
  document.body.append(toast);
  let toastTimer;
  function showToast(message, { sticky = false, duration = 3200 } = {}) {
    toast.textContent = message;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(toastTimer);
    // sticky：停留到下一次 showToast（用于 AI 生成/改写进行中的提示）
    if (!sticky) toastTimer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(10px)';
    }, duration);
  }

  function renderDocPageHtml({ name, contact, target, sections, note }) {
    const contactHtml = esc(cleanStr(contact || '待补充联系方式')).replace(/\n/g, '<br>');
    const sectionsHtml = (sections || []).map(sec => `
      <h3>${esc(sec.title)}</h3>
      ${(sec.items || []).map(item => `
        <div class="work-head">
          <b>${esc(cleanStr(item.title))}</b>
          <span class="wh-mid">${esc(cleanStr(item.role || ''))}</span>
          <span class="wh-right">${esc(cleanStr(item.period || ''))}</span>
        </div>
        ${(item.bullets || []).length ? `<ul>${item.bullets.map(b => `<li>${formatPointHtml(b)}</li>`).join('')}</ul>` : ''}
      `).join('')}
    `).join('');
    return `
      <div class="doc-page word-classic">
        <div class="paper-name"><h2>${esc(cleanStr(name || '未填写姓名'))}</h2><div class="paper-contact">${contactHtml}</div></div>
        ${target ? `<p class="paper-role">目标岗位：${esc(cleanStr(target))}</p>` : ''}
        ${sectionsHtml || '<p>暂无简历正文内容，请在 AI 简历页上传 PDF 或勾选素材生成。</p>'}
        ${note ? `<p style="margin-top:14px;font-size:8.5px;color:#6C766E">${esc(note)}</p>` : ''}
      </div>`;
  }

  function buildDirectExportItems(resume, selectedIds) {
    const basics = resume?.basics || {};
    const items = [];
    for (const ed of (basics.education || [])) {
      const bullets = cleanBulletLines(String(ed.details || '').replace(/\s*·\s*/g, '\n')).slice(0, 6).map(s => s.slice(0, 440));
      items.push({
        id: 'direct-edu-' + items.length,
        category: '教育与课程',
        title: cleanStr(ed.school || '教育背景').slice(0, 115),
        role: '',
        period: cleanStr(ed.period || '').slice(0, 48),
        bullets: bullets.length ? bullets : ['主修课程与成绩详见简历'],
      });
    }
    const chosen = (resume?.materials || []).filter(m => !selectedIds || selectedIds.has(m.id)).slice(0, 10);
    const allowedCats = new Set(['教育与课程', '实习与工作', '项目经历', '比赛经历', '科研与竞赛', '校园与志愿', '技能与证书', '其他']);
    for (const m of chosen) {
      const bullets = [
        ...cleanBulletLines(m.text),
        ...cleanBulletLines(m.result),
      ].slice(0, 6).map(s => s.slice(0, 440));
      if (!bullets.length) bullets.push(cleanStr(m.title).slice(0, 440));
      items.push({
        id: m.id,
        category: allowedCats.has(m.category) ? m.category : '项目经历',
        title: (m.category === '其他' && cleanStr(m.title) === '个人形象') ? '' : cleanStr(m.title).slice(0, 115),
        role: cleanStr(m.tags || '').slice(0, 48),
        period: '',
        bullets,
      });
    }
    if (basics.campus?.length) {
      const bullets = basics.campus.flatMap(cleanBulletLines).slice(0, 6).map(s => s.slice(0, 440));
      if (bullets.length) items.push({ id: 'direct-campus', category: '校园与志愿', title: '校园与学生工作', role: '', period: '', bullets });
    }
    if (basics.skills?.length) {
      const bullets = basics.skills.flatMap(cleanBulletLines).slice(0, 6).map(s => s.slice(0, 440));
      if (bullets.length) items.push({ id: 'direct-skills', category: '技能与证书', title: '其他信息与技能', role: '', period: '', bullets });
    }
    return items;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename || '投递简历.docx';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  /* =========================================================
     03 · AI 简历（真实接入 /api/jobs, /api/resume, /api/resume-builder）
     ========================================================= */
  function initResume() {
    const studio = $('[data-studio]');
    if (!studio) return;

    // AI 助手栏可拖动自由缩放：宽度存本机（双击恢复默认）
    const studioResizer = $('[data-studio-resizer]', studio);
    const ASSIST_WIDTH_KEY = 'moowork-assist-width';
    const defaultAssistWidth = () => (window.innerWidth >= 1360 ? 332 : window.innerWidth >= 1081 ? 304 : 276);
    const clampAssistWidth = value => {
      // 中间预览至少预留约 340px：按当前素材栏宽度（及是否收起）动态计算助手栏上限，保证左右对照着改
      const vw = window.innerWidth;
      const leftCol = studio.classList.contains('hide-left') ? 0 : (vw >= 1360 ? 230 : vw >= 1081 ? 216 : vw >= 901 ? 204 : 0);
      const gaps = leftCol ? 28 : 14;
      const available = (studio.clientWidth || vw) - leftCol - gaps - 340;
      const max = Math.max(260, Math.min(760, available));
      return Math.max(260, Math.min(max, Math.round(value)));
    };
    const applyAssistWidth = (value, persist = false) => {
      const width = clampAssistWidth(value);
      studio.style.setProperty('--studio-assist-w', width + 'px');
      if (studioResizer) studioResizer.setAttribute('aria-valuenow', String(width));
      if (persist) { try { localStorage.setItem(ASSIST_WIDTH_KEY, String(width)); } catch {} }
      return width;
    };
    try {
      const savedWidth = Number(localStorage.getItem(ASSIST_WIDTH_KEY));
      if (Number.isFinite(savedWidth) && savedWidth > 0) applyAssistWidth(savedWidth);
    } catch {}
    if (studioResizer) {
      let resizingAssist = false;
      const widthFromPointer = event => {
        const rect = studio.getBoundingClientRect();
        return rect.right - event.clientX - 7;
      };
      const onAssistResizeMove = event => {
        if (!resizingAssist) return;
        applyAssistWidth(widthFromPointer(event));
      };
      const endAssistResize = () => {
        if (!resizingAssist) return;
        resizingAssist = false;
        studioResizer.classList.remove('is-dragging');
        document.body.classList.remove('is-resizing-assist');
        removeEventListener('pointermove', onAssistResizeMove);
        removeEventListener('pointerup', endAssistResize);
        removeEventListener('pointercancel', endAssistResize);
        const current = parseFloat(studio.style.getPropertyValue('--studio-assist-w')) || defaultAssistWidth();
        applyAssistWidth(current, true);
      };
      studioResizer.addEventListener('pointerdown', event => {
        if (event.button !== 0) return;
        resizingAssist = true;
        studioResizer.classList.add('is-dragging');
        document.body.classList.add('is-resizing-assist');
        try { studioResizer.setPointerCapture(event.pointerId); } catch {}
        addEventListener('pointermove', onAssistResizeMove);
        addEventListener('pointerup', endAssistResize);
        addEventListener('pointercancel', endAssistResize);
        event.preventDefault();
      });
      studioResizer.addEventListener('dblclick', () => applyAssistWidth(defaultAssistWidth(), true));
      addEventListener('resize', () => {
        const current = parseFloat(studio.style.getPropertyValue('--studio-assist-w'));
        if (current) applyAssistWidth(current);
      });
    }

    const paper = $('[data-paper]');
    const docxHost = $('[data-docx-host]');
    const stageHint = $('[data-stage-hint]');
    const jobSelect = $('[data-job-select]');
    const jobMark = $('[data-job-mark]');
    const jobLine = $('[data-job-line]');
    const jobHint = $('[data-job-hint]');
    const materialsBox = $('[data-materials]');
    const materialCountEl = $('[data-material-count]');
    const templateSelect = $('[data-word-template]');
    const templateUploadInput = $('[data-template-upload]');
    const sampleLink = $('[data-sample-link]');
    const dsBadge = $('[data-deepseek-badge]');
    const dsForm = $('[data-deepseek-form]');
    const dsInput = $('[data-deepseek-input]');
    const pdfInput = $('[data-pdf-upload]');
    const pdfStatus = $('[data-pdf-status]');
    const suggestionsBox = $('[data-suggestions]');
    const suggestCountEl = $('[data-suggest-count]');
    const citationsBox = $('[data-citations]');
    const citationCountEl = $('[data-citation-count]');
    const statusEl = $('[data-doc-status]');
    const chipEl = $('[data-doc-chip]');
    const factReviewedBox = $('[data-fact-reviewed]');
    const progressBar = $('[data-progress-bar]');
    const progressText = $('[data-progress-text]');
    const chatForm = $('[data-chat-form]');
    const chatInput = $('[data-chat-input]');
    const chatStream = $('[data-chat-messages]');
    const chatSendBtn = $('[data-chat-send]');
    const undoBtn = $('[data-action="undo-patch"]');

    const SECTION_CATEGORIES = [
      ['教育背景', ['教育与课程']],
      ['实习经历', ['实习与工作']],
      ['项目经历', ['项目经历', '科研与竞赛']],
      ['比赛经历', ['比赛经历']],
      ['校园经历', ['校园与志愿']],
      ['技能与证书', ['技能与证书']],
      ['其他信息', ['其他']],
    ];

    const state = {
      jobs: [],
      resume: null,
      builder: null,
      selectedJobId: '',
      selectedMaterials: new Set(),
      expandedTipGroups: new Set(),
      templateId: 'finance-classic',
      previewMode: 'docx', // 'docx' 实景 Word 预览 | 'edit' 直接编辑文字
      docxPageCount: 1,
      docxOverflow: false,
      assistTab: 'chat',
      chatBusy: false,
      chatStreaming: null, // { msgId, fullText, revealed } AI 回复逐字显示状态
      chatByJob: {},
      undoStack: [],
      baseline: null, // { jobKey, items, name, contact, target } 最近一次生成/打开时的快照（一键重置）
      gapAnalysis: null, // { jobKey, loading, error, data, selected:Set, applied:Set } 岗位差距分析与逐项采纳
      draftHistory: null, // { [jobId]: [snapshot...] } 最近草稿版本（本机按账号+岗位隔离）
      name: '',
      contact: '',
      target: '',
      draft: null, // result from POST /api/resume-builder/draft (or directOnly local editable draft)
      items: [],   // flat editable items for /export
      busy: false,
    };

    function groupItemsIntoSections(items) {
      return SECTION_CATEGORIES.map(([title, cats]) => ({
        title,
        items: (items || []).filter(it => cats.includes(it.category)),
      })).filter(sec => sec.items.length > 0);
    }

    function syncDraftSectionsFromItems() {
      if (state.draft && state.items.length) {
        state.draft.sections = groupItemsIntoSections(state.items);
      }
    }

    function activePreviewItems() {
      return (state.draft && state.items.length)
        ? state.items
        : buildDirectExportItems(state.resume, state.selectedMaterials);
    }

    function ensureEditableState() {
      if (state.draft && state.items.length) return true;
      const base = buildDirectExportItems(state.resume, state.selectedMaterials);
      if (!base.length) return false;
      state.items = JSON.parse(JSON.stringify(base));
      state.draft = {
        sections: groupItemsIntoSections(state.items),
        focus: [],
        directOnly: true,
      };
      captureBaseline();
      return true;
    }

    const currentJob = () => state.jobs.find(j => j.id === state.selectedJobId) || null;
    function isMaterialEligible(item) {
      const counts = state.resume?.confirmedFactCounts;
      const briefs = new Set(state.resume?.projectBriefIds || []);
      if (!counts) return true;
      return (counts[item.id] || 0) > 0 || briefs.has(item.id);
    }

    function updateStatus(text, chipText, chipCls = 'info') {
      if (statusEl) statusEl.textContent = text;
      if (chipEl) {
        chipEl.textContent = chipText;
        chipEl.className = 'chip ' + chipCls;
      }
    }

    function syncProgress() {
      const total = Math.max(1, (state.resume?.materials || []).length);
      const count = state.selectedMaterials.size;
      if (materialCountEl) materialCountEl.textContent = `${count} / ${state.resume?.materials?.length || 0} 已选`;
      const pct = Math.min(100, Math.round((count / Math.min(total, 6)) * 100));
      if (progressBar) progressBar.style.width = `${pct}%`;
      if (progressText) progressText.textContent = `${pct}%`;
    }

    function renderDeepSeekBadge() {
      const ds = state.builder?.deepseek || { canSave: false, source: null };
      if (!dsBadge) return;
      if (ds.source === 'personal') {
        dsBadge.textContent = '个人密钥已保存';
        dsBadge.className = 'chip ok';
        if (dsForm) dsForm.hidden = true;
      } else if (ds.source === 'site') {
        dsBadge.textContent = '本地环境已就绪';
        dsBadge.className = 'chip ok';
        if (dsForm) dsForm.hidden = true;
      } else {
        dsBadge.textContent = '未配置 Key';
        dsBadge.className = 'chip warn';
        if (dsForm) dsForm.hidden = !ds.canSave;
      }
    }

    function renderPdfStatus() {
      const delBtn = $('[data-action="delete-resume-file"]');
      if (!pdfStatus) return;
      const file = state.resume?.file;
      if (file) {
        pdfStatus.innerHTML = `已传：<a href="/api/resume/file" style="text-decoration:underline">${esc(file.name)}</a>`;
        if (delBtn) delBtn.hidden = false;
      } else {
        pdfStatus.textContent = '尚未上传 PDF/Word 简历';
        if (delBtn) delBtn.hidden = true;
      }
    }

    function renderJobMeta() {
      const job = currentJob();
      if (!job) {
        if (jobLine) jobLine.textContent = '暂无岗位';
        if (jobHint) { jobHint.textContent = '请先在「岗位探索」中检索并选择岗位。'; jobHint.hidden = false; }
        return;
      }
      state.target = `${job.company} / ${job.title}`;
      if (jobMark) jobMark.textContent = (job.company || '岗').slice(0, 1);
      if (jobLine) {
        const city = (job.cities || []).slice(0, 2).join('/');
        jobLine.textContent = [job.title, job.company, city].filter(Boolean).join(' · ');
      }
      if (jobHint) { jobHint.textContent = ''; jobHint.hidden = true; }

      // 自动读取该岗位已保存的素材组合，或默认勾选全部可用素材（最多 8 个，含个人形象等「其他信息」）
      const savedSel = state.resume?.selections?.[job.id] || [];
      const usable = (state.resume?.materials || []).filter(isMaterialEligible);
      const validSaved = savedSel.filter(id => usable.some(m => m.id === id));
      state.selectedMaterials = new Set(validSaved.length ? validSaved : usable.slice(0, 8).map(m => m.id));
      renderMaterials();
      renderSuggestions();
      if (!state.draft) renderPaper();
    }

    /* ---------- F-06/F-07 草稿持久化与岗位切换 ---------- */
    let draftSaveTimer;
    // 保存当前岗位草稿（含纸面未保存编辑与个人信息/模板选择）；草稿与正式版本独立，只写本机作用域存储
    function saveDraftForCurrentJob() {
      const job = currentJob();
      if (!job || !state.draft || !state.items.length) return false;
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      syncDraftSectionsFromItems();
      const saved = api.saveResumeDraft(job.id, {
        jobId: job.id,
        name: state.name,
        contact: state.contact,
        target: state.target,
        templateId: state.templateId,
        sections: state.draft.sections,
        items: state.items,
        focus: state.draft.focus || [],
        directOnly: Boolean(state.draft.directOnly),
        profileRevision: state.draft.profileRevision,
        basicsRevision: state.draft.basicsRevision,
        updatedAt: new Date().toISOString(),
      });
      return saved;
    }
    // 恢复岗位草稿；损坏则清除并提示。个人信息与模板为可选项：旧草稿缺失时保留当前值，向前兼容
    function restoreDraftForJob(jobId) {
      const saved = api.readResumeDraft(jobId);
      if (!saved) return false;
      try {
        state.items = JSON.parse(JSON.stringify(saved.items));
        state.draft = {
          sections: groupItemsIntoSections(state.items),
          focus: saved.focus || [],
          directOnly: Boolean(saved.directOnly),
          profileRevision: saved.profileRevision,
          basicsRevision: saved.basicsRevision,
        };
        if (typeof saved.name === 'string') state.name = saved.name;
        if (typeof saved.contact === 'string') state.contact = saved.contact;
        if (typeof saved.target === 'string' && saved.target) state.target = saved.target;
        if (typeof saved.templateId === 'string' && templateSelect &&
            [...templateSelect.options].some(option => option.value === saved.templateId)) {
          // 已识别出「简历原版」等自定义主模板时，旧草稿里的内置默认模板自动升级为自定义主模板
          const customTpl = (state.builder?.templates || []).filter(t => !t.builtin).at(-1);
          const useTpl = customTpl && ['finance-classic', 'standard'].includes(saved.templateId) ? customTpl.id : saved.templateId;
          state.templateId = useTpl;
          templateSelect.value = useTpl;
          if (sampleLink) sampleLink.href = sampleHref(useTpl);
        }
        captureBaseline(jobId);
        syncFactReviewedBox({ restore: true });
        if (!currentHistoryList().length) pushDraftHistory('打开的草稿');
        else syncDraftHistoryUi();
        return true;
      } catch {
        api.clearResumeDraft(jobId);
        showToast('该岗位的草稿读取失败，已清除损坏的草稿。');
        return false;
      }
    }
    // 编辑后防抖自动保存：保存中 → 已保存 / 保存失败
    function scheduleDraftAutosave() {
      clearTimeout(draftSaveTimer);
      updateStatus('正在保存草稿…', '保存中…', 'info');
      draftSaveTimer = setTimeout(() => {
        const saved = saveDraftForCurrentJob();
        if (saved) updateStatus('草稿已保存', '已保存', 'ok');
        else updateStatus('草稿保存失败', '保存失败', 'err');
      }, 800);
    }
    // 离开页面前同步落盘，避免未保存内容丢失
    window.addEventListener('pagehide', () => {
      clearTimeout(draftSaveTimer);
      saveDraftForCurrentJob();
    });

    function renderMaterials() {
      if (!materialsBox) return;
      const list = state.resume?.materials || [];
      if (!list.length) {
        materialsBox.innerHTML = '<p class="hint">素材库为空。请先到 <a href="experience.html" style="text-decoration:underline">经历库</a> 添加经历。</p>';
        syncProgress();
        return;
      }
      materialsBox.innerHTML = list.map(item => {
        const eligible = isMaterialEligible(item);
        const checked = eligible && state.selectedMaterials.has(item.id);
        return `<label class="ws-check" style="${eligible ? '' : 'opacity:.65'}">
          <input type="checkbox" value="${esc(item.id)}" data-mat-box ${checked ? 'checked' : ''} ${eligible ? '' : 'disabled'}>
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(item.title)}">${esc(item.title)}</span>
        </label>`;
      }).join('') + '<p class="hint">仅显示已确认素材 · <a href="experience.html">去确认</a></p>';
      syncProgress();
    }

    const TIP_GROUPS = [
      { key: 'content', label: '内容补充' },
      { key: 'wording', label: '措辞优化' },
      { key: 'keywords', label: '关键词匹配' },
    ];
    function classifyTip(text) {
      const t = String(text || '');
      if (/关键词|关键字|术语|技能词|匹配度/.test(t)) return 'keywords';
      if (/补充|缺少|缺乏|未体现|建议加入|增加|量化|数据|成果|指标|经历|项目/.test(t)) return 'content';
      return 'wording';
    }
    /* ---------- 岗位差距分析与逐项采纳 ---------- */
    const gapStateForJob = () => (state.gapAnalysis && state.gapAnalysis.jobKey === chatJobKey() ? state.gapAnalysis : null);

    function gapPatchSummary(patch) {
      if (!patch) return '';
      const parts = [];
      if (typeof patch.title === 'string' && patch.title) parts.push(`标题改为「${patch.title}」`);
      if (typeof patch.role === 'string' && patch.role) parts.push(`角色改为「${patch.role}」`);
      if (typeof patch.period === 'string' && patch.period) parts.push(`时间改为「${patch.period}」`);
      if (patch.category) parts.push(`章节改为「${catTitleFor(patch.category)}」`);
      return parts.join('；');
    }

    function renderGapsGroup() {
      const job = currentJob();
      if (!job) return '';
      const gap = gapStateForJob();
      let body = '';
      if (gap?.loading) {
        body = '<p class="hint">AI 正在对照岗位 JD 与当前简历逐项分析差距…</p>';
      } else if (gap?.error) {
        body = `<p class="hint gap-error">${esc(gap.error)}</p>
          <button class="mini-btn" type="button" data-action="analyze-gaps">重新分析</button>`;
      } else if (gap?.data) {
        const { data } = gap;
        const applicable = data.gaps.filter(g => g.patch && !g.applied);
        const selectedCount = applicable.filter(g => gap.selected.has(g.id)).length;
        const cards = data.gaps.map((g, idx) => {
          const hasPatch = Boolean(g.patch);
          const picked = hasPatch && !g.applied && gap.selected.has(g.id);
          const summary = hasPatch ? gapPatchSummary(g.patch) : '';
          const patchPreview = hasPatch && Array.isArray(g.patch.bullets) && g.patch.bullets.length
            ? `<div class="gap-patch-preview">
                <p class="gap-k">改后要点（${g.patch.bullets.length} 条）</p>
                ${g.patch.bullets.map(b => `<p class="gap-bullet">${formatPointHtml(b)}</p>`).join('')}
              </div>`
            : (summary ? `<div class="gap-patch-preview"><p class="gap-k">修改</p><p class="gap-bullet">${esc(summary)}</p></div>` : '');
          return `<div class="gap-card${g.applied ? ' is-applied' : ''}${hasPatch ? '' : ' is-info'}">
            <div class="gap-card-top">
              <p class="gap-req"><span class="gap-num">${idx + 1}</span>${esc(g.requirement || '岗位要求')}</p>
              <span class="chip ${g.applied ? 'ok' : (hasPatch ? 'info' : 'warn')}">${g.applied ? '已应用' : (hasPatch ? '可采纳' : '需补充素材')}</span>
            </div>
            <div class="gap-row"><span class="gap-k">简历现状</span><p>${esc(g.resumeStatus || '—')}</p></div>
            ${g.gap ? `<div class="gap-row"><span class="gap-k">差距</span><p>${esc(g.gap)}</p></div>` : ''}
            <div class="gap-row"><span class="gap-k">修改建议</span><p>${esc(g.suggestion || '—')}</p></div>
            <div class="gap-row"><span class="gap-k">理由</span><p>${esc(g.reason || '—')}</p></div>
            ${patchPreview}
            ${g.unverifiedMetrics?.length ? `<p class="chat-patch-warn">请核实数字是否准确：${esc(g.unverifiedMetrics.join('、'))}</p>` : ''}
            ${hasPatch ? `<label class="ws-check gap-pick${g.applied ? ' is-disabled' : ''}">
              <input type="checkbox" data-gap-pick="${esc(g.id)}" ${picked ? 'checked' : ''} ${g.applied ? 'disabled' : ''}>
              <span>${g.applied ? '已应用到简历' : '采纳这项修改'}</span>
            </label>` : ''}
          </div>`;
        }).join('');
        body = `${data.summary ? `<p class="gap-summary">${esc(data.summary)}</p>` : ''}
          ${cards}
          <div class="gap-actions">
            <span class="gap-count">${applicable.length ? `已选 ${selectedCount} / ${applicable.length} 项可应用修改` : '暂无可直接应用的修改，请按建议补充真实素材后重新分析'}</span>
            <button class="mini-btn primary" type="button" data-action="apply-gaps" ${selectedCount === 0 ? 'disabled' : ''}>应用所选（${selectedCount}）</button>
            <button class="v2-textbtn" type="button" data-action="analyze-gaps">重新分析</button>
          </div>`;
      } else {
        body = `<p class="hint">对照岗位要求逐项找出差距：简历差在哪、该改哪段经历、为什么改、怎么改；你可以逐项勾选确认是否采纳。</p>
          <button class="mini-btn primary" type="button" data-action="analyze-gaps">分析岗位差距</button>`;
      }
      return `<div class="suggest-group gap-group">
        <p class="suggest-group-title">岗位要求 vs 简历差距 <span>AI 分析</span></p>
        ${body}
      </div>`;
    }

    async function handleAnalyzeGaps() {
      const job = currentJob();
      if (!job) { showToast('请先选择一个目标岗位。'); return; }
      if (state.gapAnalysis?.loading) return;
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      if (!state.draft && !ensureEditableState()) {
        showToast('请先生成简历或准备简历正文，再分析岗位差距。');
        return;
      }
      const jobKey = chatJobKey();
      state.gapAnalysis = { jobKey, loading: true, error: '', data: null, selected: new Set(), applied: new Set() };
      renderSuggestions();
      try {
        const data = await api.analyzeResumeGaps({
          job: job.id,
          currentResume: {
            target: cleanStr(state.target || ''),
            items: state.items,
            overflow: Boolean(state.docxOverflow),
            pageCount: state.docxPageCount || 1,
          },
          materials: [...state.selectedMaterials],
        });
        if (chatJobKey() !== jobKey) return;
        const selected = new Set((data.gaps || []).filter(g => g.patch).map(g => g.id));
        state.gapAnalysis = { jobKey, loading: false, error: '', data, selected, applied: new Set() };
        renderSuggestions();
        showToast(`已找出 ${data.gaps.length} 处岗位差距，可逐项勾选采纳。`);
      } catch (err) {
        if (chatJobKey() !== jobKey) return;
        state.gapAnalysis = { jobKey, loading: false, error: err.message || '差距分析失败，请重试。', data: null, selected: new Set(), applied: new Set() };
        renderSuggestions();
        showToast(err.message || '差距分析失败，请重试。');
      }
    }

    function handleApplySelectedGaps() {
      const gap = gapStateForJob();
      if (!gap?.data || gap.loading) return;
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      if (!ensureEditableState()) { showToast('当前暂无可修改的简历条目。'); return; }
      const chosen = gap.data.gaps.filter(g => g.patch && !g.applied && gap.selected.has(g.id));
      if (!chosen.length) { showToast('请至少勾选一项要采纳的修改。'); return; }
      const backupItems = cloneData(state.items);
      const appliedIds = [];
      for (const g of chosen) {
        const patchObj = { ...g.patch };
        delete patchObj.before;
        if (applySinglePatchObject(patchObj, 'gap:' + g.id, 0, { pushUndo: false })) {
          g.applied = true;
          gap.selected.delete(g.id);
          appliedIds.push(g.id);
        }
      }
      if (!appliedIds.length) { showToast('所选修改已与当前简历一致，无需重复应用。'); return; }
      state.undoStack.push({ jobKey: chatJobKey(), items: backupItems, appliedRefs: [], gapRefs: appliedIds });
      if (state.undoStack.length > 15) state.undoStack.shift();
      syncDraftSectionsFromItems();
      renderPaper();
      renderChatMessages();
      renderSuggestions();
      pushDraftHistory(`岗位差距修改 ${appliedIds.length} 项`);
      scheduleDraftAutosave();
      showToast(`已应用所选 ${appliedIds.length} 项岗位差距修改，Word 预览已同步更新（可撤销）。`);
    }

    function renderSuggestions() {
      if (!suggestionsBox) return;
      const job = currentJob();
      const focus = state.draft?.focus || [];
      const tips = job?.detail?.rewrite?.length ? job.detail.rewrite : (job?.resume ? [job.resume] : []);
      const grouped = new Map(TIP_GROUPS.map(g => [g.key, []]));
      tips.forEach((tip, idx) => {
        const text = typeof tip === 'string' ? tip : (tip?.text || tip?.advice || '');
        if (text) grouped.get(classifyTip(text)).push({ idx, text });
      });

      let html = renderGapsGroup();
      if (tips.length) {
        const cats = TIP_GROUPS.map(group => {
          const list = grouped.get(group.key) || [];
          if (!list.length) return '';
          const expanded = state.expandedTipGroups.has(group.key);
          const visible = expanded ? list : list.slice(0, 2);
          const rest = list.length - visible.length;
          return `<div class="suggest-cat">
            <p class="suggest-cat-title">${group.label}<span>${list.length}</span></p>
            ${visible.map(({ text }) => `
              <div class="suggest-card">
                <p class="suggest-tip-text" title="${esc(text)}">${esc(text)}</p>
              </div>`).join('')}
            ${rest > 0
              ? `<button class="v2-textbtn suggest-more" type="button" data-tip-more="${group.key}">展开更多（${rest}）</button>`
              : (expanded && list.length > 2 ? `<button class="v2-textbtn suggest-more" type="button" data-tip-more="${group.key}">收起</button>` : '')}
          </div>`;
        }).join('');
        if (cats) html += `<div class="suggest-group"><p class="suggest-group-title">改写建议</p>${cats}</div>`;
      }
      // 岗位重点归纳是生成草稿后的 AI 分析参考，不计入「建议」条数徽标
      if (focus.length) {
        html += `<div class="suggest-group suggest-focus-group">
          <p class="suggest-group-title">岗位重点归纳 <span>AI 参考</span></p>
          ${focus.slice(0, 3).map(item => `
            <div class="suggest-card is-applied">
              <span class="suggest-type">${esc(item.keyword || '重点')}</span>
              <p>${esc(String(item.task || '').slice(0, 120))}</p>
            </div>`).join('')}
        </div>`;
      }
      if (!html) html = '<p class="hint">选择岗位后显示改写建议。</p>';
      suggestionsBox.innerHTML = html;
      if (suggestCountEl) suggestCountEl.textContent = String(tips.length);
    }

    // 依据栏 · 引用整理状态（展开/收起长引用原文）
    const expandedCitations = new Set();
    const citeLongLimit = 140;

    function renderCitations() {
      if (!citationsBox) return;
      if (state.draft) {
        // 按项目分组：同一项目内按 事实ID+revision 去重（后端 citationList 优先，citations 兜底），
        // 每个事实只展示一次，chip 标注其支撑的正文要点，保留追溯关系。
        const projects = [];
        for (const item of state.items) {
          const refs = CitationView.collectCitations(item);
          if (!refs.length) continue;
          projects.push({ item, refs });
        }
        const total = projects.reduce((sum, project) => sum + project.refs.length, 0);
        if (citationCountEl) citationCountEl.textContent = `${total} 条引用`;
        if (!projects.length) {
          citationsBox.innerHTML = '<p class="hint">本次草稿基于你的基础简历与已选素材生成。</p>';
          return;
        }
        citationsBox.innerHTML = projects.map(({ item, refs }) => {
          const bulletCount = Array.isArray(item.bullets) ? item.bullets.length : 0;
          const rows = refs.map(ref => {
            const key = item.id + '::' + ref.id;
            const bullets = (ref.bullets || []).filter(n => n >= 1 && n <= bulletCount);
            const trace = bullets.length
              ? `<span class="chip cite-trace" title="被该项目的第 ${bullets.join('、')} 条正文引用">正文 ${bullets.join('、')}</span>` : '';
            const long = (ref.text || '').length > citeLongLimit;
            const expanded = expandedCitations.has(key);
            return `<div class="cite-row">
              <span class="cite-label">${esc(ref.label || ref.id)}</span>${trace}
              <span class="cite-text${long && !expanded ? ' is-clamped' : ''}" data-cite-text="${esc(key)}">${esc(ref.text || '')}</span>
              ${long ? `<button type="button" class="v2-textbtn cite-more" data-cite-more="${esc(key)}">${expanded ? '收起' : '展开全文'}</button>` : ''}
            </div>`;
          }).join('');
          return `<div class="cite-group">
            <p class="cite-project">${esc(item.title)}<span>${refs.length} 条</span></p>
            ${rows}
          </div>`;
        }).join('');
        return;
      }
      const selected = (state.resume?.materials || []).filter(m => state.selectedMaterials.has(m.id));
      if (citationCountEl) citationCountEl.textContent = `${selected.length} 项待引用`;
      citationsBox.innerHTML = selected.length
        ? selected.map(m => `<div><b>${esc(m.title)}</b> <span class="chip">${esc(m.category)}</span></div>`).join('')
        : '<p class="hint">生成后显示引用依据</p>';
    }

    function buildPreviewSectionsBeforeDraft() {
      const basics = state.resume?.basics || {};
      const sections = [];
      if (basics.education?.length) {
        sections.push({
          title: '教育背景',
          items: basics.education.map(ed => ({
            title: cleanStr(ed.school || '教育经历'), role: '', period: cleanStr(ed.period || ''),
            bullets: cleanBulletLines(String(ed.details || '').replace(/\s*·\s*/g, '\n')),
          })),
        });
      }
      const chosen = (state.resume?.materials || []).filter(m => state.selectedMaterials.has(m.id));
      const byCategory = [
        ['实习经历', m => m.category === '实习与工作'],
        ['项目经历', m => m.category === '项目经历' || m.category === '科研与竞赛'],
        ['比赛经历', m => m.category === '比赛经历'],
      ];
      for (const [secTitle, pred] of byCategory) {
        const list = chosen.filter(pred);
        if (list.length) {
          sections.push({
            title: secTitle,
            items: list.map(m => ({
              title: cleanStr(m.title), role: cleanStr(m.tags || ''), period: '',
              bullets: [...cleanBulletLines(m.text), ...cleanBulletLines(m.result)],
            })),
          });
        }
      }
      if (basics.campus?.length) {
        sections.push({ title: '校园经历', items: [{ title: '校园与学生工作', role: '', period: '', bullets: basics.campus.flatMap(cleanBulletLines) }] });
      }
      if (basics.skills?.length) {
        sections.push({ title: '其他信息', items: [{ title: '技能与证书', role: '', period: '', bullets: basics.skills.flatMap(cleanBulletLines) }] });
      }
      return sections;
    }

    function applyTemplatePreview({ refreshDocx = true } = {}) {
      if (paper) paper.setAttribute('data-paper-template', state.templateId || 'finance-classic');
      if (refreshDocx) refreshDocxPreview();
    }

    let docxAbortCtrl = null;
    let docxSeq = 0;

    function syncOverflowBadge(overflow, pageCount = 1) {
      const chip = $('[data-doc-overflow]');
      if (!chip) return;
      chip.hidden = !overflow;
      chip.textContent = pageCount > 1 ? `超出 A4（共 ${pageCount} 页）` : '超出 A4 一页';
    }

    async function refreshDocxPreview() {
      if (!docxHost || !window.DocxViewer || !state.resume) return { pageCount: 1, overflow: false };
      if (docxAbortCtrl) docxAbortCtrl.abort();
      const ctrl = new AbortController();
      docxAbortCtrl = ctrl;
      const seq = ++docxSeq;
      docxHost.setAttribute('aria-busy', 'true');
      try {
        const items = activePreviewItems();
        const { blob } = await api.previewResumeDocx({
          template: state.templateId || 'finance-classic',
          name: cleanStr(state.name || ''),
          contact: cleanStr(state.contact || ''),
          target: cleanStr(state.target || ''),
          items,
        }, ctrl.signal);
        if (seq !== docxSeq) return { pageCount: state.docxPageCount, overflow: state.docxOverflow };
        const res = await window.DocxViewer.renderDocx(blob, docxHost);
        state.docxPageCount = res.pageCount || 1;
        state.docxOverflow = Boolean(res.overflow);
        docxHost.setAttribute('aria-busy', 'false');
        if (state.previewMode === 'docx') syncOverflowBadge(state.docxOverflow, state.docxPageCount);
        return res;
      } catch (err) {
        if (ctrl.signal.aborted || seq !== docxSeq) return { pageCount: state.docxPageCount, overflow: state.docxOverflow };
        docxHost.setAttribute('aria-busy', 'false');
        docxHost.innerHTML = `<div class="docx-loading-sheet"><div class="paper-empty"><strong>Word 实景预览加载失败</strong><p>${esc(err.message || '请切换到「直接编辑文字」或稍后重试。')}</p></div></div>`;
        return { pageCount: 1, overflow: false };
      }
    }

    function setPreviewMode(mode) {
      const next = mode === 'edit' ? 'edit' : 'docx';
      if (state.previewMode === 'edit' && next === 'docx') {
        readInlineEditsFromPaper();
      }
      state.previewMode = next;
      const viewSwitchEl = $('[data-view-switch]');
      if (viewSwitchEl) viewSwitchEl.dataset.activeMode = next;
      $$('[data-preview-mode]').forEach(btn => {
        const on = btn.dataset.previewMode === next;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      if (docxHost) docxHost.hidden = next !== 'docx';
      if (paper) paper.hidden = next !== 'edit';
      if (stageHint) {
        stageHint.textContent = next === 'docx'
          ? '可切换「直接编辑文字」手改，或让右侧 AI 助手修改。'
          : '点击任意文字即可修改；切回「Word 实景预览」查看真实 Word 排版。';
      }
      if (next === 'docx') {
        refreshDocxPreview();
      } else {
        renderPaper({ skipDocx: true });
      }
    }

    function renderPaper({ skipDocx = false } = {}) {
      if (!paper) return;
      paper.classList.add('word-classic');
      applyTemplatePreview({ refreshDocx: false });
      const items = activePreviewItems();
      const sections = groupItemsIntoSections(items);
      const indexMap = new Map(items.map((it, idx) => [it, idx]));
      const sectionsHtml = sections.map(sec => `
        ${(sec.items?.length && sec.items.every(it => it.hideSectionHeading === true)) ? '' : `<h3>${esc(sec.title)}</h3>`}
        ${(sec.items || []).map(item => {
          const idx = indexMap.has(item) ? indexMap.get(item) : -1;
          const headingText = [item.title, item.role || '', item.period || ''].map(v => cleanStr(v)).filter(Boolean).join(' · ');
          return `
            ${headingText ? `<div class="work-head" ${idx >= 0 ? `data-edit-item="${idx}"` : ''}>
              <b contenteditable="true" data-edit-field="title">${esc(cleanStr(item.title))}</b>
              <span class="wh-mid" contenteditable="true" data-edit-field="role">${esc(cleanStr(item.role || ''))}</span>
              <span class="wh-right" contenteditable="true" data-edit-field="period">${esc(cleanStr(item.period || ''))}</span>
            </div>` : ''}
            ${(item.bullets || []).length ? `<ul ${idx >= 0 ? `data-edit-bullets="${idx}"` : ''}>${item.bullets.map((b, bi) => `<li contenteditable="true" data-bullet-idx="${bi}">${formatPointHtml(b)}</li>`).join('')}</ul>` : ''}
          `;
        }).join('')}
      `).join('');

      paper.innerHTML = `
        <div class="paper-name">
          <h2 contenteditable="true" data-paper-name>${esc(cleanStr(state.name || '点击填写姓名'))}</h2>
          <div class="paper-contact" contenteditable="true" data-paper-contact>${esc(cleanStr(state.contact || '电话：待填写 | 邮箱：待填写')).replace(/\n/g, '<br>')}</div>
        </div>
        <p class="paper-role">求职意向：<span contenteditable="true" data-paper-target>${esc(cleanStr(state.target || '请选择目标岗位'))}</span></p>
        ${sectionsHtml || '<div class="paper-empty"><strong>暂无内容</strong><p>请先到「经历库」导入或添加经历。</p></div>'}
      `;
      paper.setAttribute('aria-busy', 'false');
      renderCitations();
      if (state.previewMode === 'edit') requestAnimationFrame(syncPaperOverflow);
      if (!skipDocx) refreshDocxPreview();
    }

    // 直接编辑视图下的溢出提示；Word 实景视图下以真实 .docx 分页数为准
    function syncPaperOverflow() {
      if (!paper || state.previewMode !== 'edit') return;
      const overflow = paper.scrollHeight > paper.clientHeight + 4;
      paper.dataset.overflow = String(overflow);
      syncOverflowBadge(overflow, overflow ? 2 : 1);
    }

    function readInlineEditsFromPaper() {
      if (!paper || paper.hidden && !paper.querySelector('[data-paper-name]')) return;
      const nameEl = $('[data-paper-name]', paper);
      const contactEl = $('[data-paper-contact]', paper);
      const targetEl = $('[data-paper-target]', paper);
      if (nameEl) state.name = nameEl.textContent.trim();
      if (contactEl) state.contact = contactEl.innerText.trim();
      if (targetEl) state.target = targetEl.textContent.trim();
      const heads = $$('[data-edit-item]', paper);
      const uls = $$('[data-edit-bullets]', paper);
      if (!heads.length && !uls.length) return;
      if (!ensureEditableState()) return;
      heads.forEach(head => {
        const idx = Number(head.dataset.editItem);
        const item = state.items[idx];
        if (!item) return;
        const t = $('[data-edit-field="title"]', head)?.textContent.trim();
        const r = $('[data-edit-field="role"]', head)?.textContent.trim();
        const p = $('[data-edit-field="period"]', head)?.textContent.trim();
        if (t) item.title = t;
        if (r !== undefined) item.role = r;
        if (p !== undefined) item.period = p;
        const ul = $(`[data-edit-bullets="${idx}"]`, paper);
        if (ul) {
          const bullets = $$('li', ul).map(li => li.textContent.trim()).filter(Boolean);
          if (bullets.length) item.bullets = bullets;
        }
      });
      // 没有标题行的条目（如「其他信息」下的个人形象要点）也要读回要点编辑
      uls.forEach(ul => {
        const idx = Number(ul.dataset.editBullets);
        const item = state.items[idx];
        if (!item) return;
        const bullets = $$('li', ul).map(li => li.textContent.trim()).filter(Boolean);
        if (bullets.length) item.bullets = bullets;
      });
      syncDraftSectionsFromItems();
    }

    /* ---------- 草稿版本历史：查看最近草稿版本与回退 ---------- */
    let draftHistoryModal = null;
    let draftHistoryTimer = null;
    function draftHistoryAll() {
      if (!state.draftHistory || typeof state.draftHistory !== 'object') {
        state.draftHistory = api.readDraftHistory() || {};
      }
      return state.draftHistory;
    }
    function currentHistoryList() {
      const key = chatJobKey();
      const all = draftHistoryAll();
      if (!Array.isArray(all[key])) all[key] = [];
      return all[key];
    }
    function persistDraftHistory() {
      api.writeDraftHistory(draftHistoryAll());
      syncDraftHistoryUi();
    }
    function snapshotStateNow() {
      return {
        name: state.name || '', contact: state.contact || '', target: state.target || '',
        templateId: state.templateId || 'finance-classic', items: cloneData(state.items || []),
      };
    }
    const snapshotSameAs = (a, b) => JSON.stringify({ i: a.items, n: a.name, c: a.contact, t: a.target, tpl: a.templateId }) ===
      JSON.stringify({ i: b.items, n: b.name, c: b.contact, t: b.target, tpl: b.templateId });
    function pushDraftHistory(label = '编辑草稿') {
      if (!state.draft || !state.items.length) return false;
      const snap = snapshotStateNow();
      const list = currentHistoryList();
      if (list[0] && snapshotSameAs(list[0], snap)) return false;
      list.unshift({
        id: 'dh-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
        savedAt: new Date().toISOString(), label: String(label || '编辑草稿').slice(0, 40), ...snap,
      });
      if (list.length > 12) list.length = 12;
      // 当前文档作用域记录上次已自动备份的历史长度，避免旧键无限增长
      persistDraftHistory();
      return true;
    }
    function describeHistorySnapshot(snap) {
      const items = Array.isArray(snap.items) ? snap.items : [];
      return `${items.length} 个条目 · ${items.reduce((sum, it) => sum + (Array.isArray(it.bullets) ? it.bullets.length : 0), 0)} 条要点`;
    }
    function historyTime(iso) {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      const pad = n => String(n).padStart(2, '0');
      return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }
    function applySnapshotToState(snap) {
      state.items = cloneData(snap.items || []);
      state.name = snap.name || '';
      state.contact = snap.contact || '';
      state.target = snap.target || '';
      if (snap.templateId && templateSelect && [...templateSelect.options].some(o => o.value === snap.templateId)) {
        state.templateId = snap.templateId;
        templateSelect.value = snap.templateId;
        if (sampleLink) sampleLink.href = sampleHref(snap.templateId);
      }
      if (!state.draft) state.draft = { sections: [], focus: [], directOnly: true };
      syncDraftSectionsFromItems();
    }
    function syncDraftHistoryUi() {
      const count = currentHistoryList().length;
      $$('[data-draft-history-count]').forEach(el => { el.textContent = String(count); });
      if (draftHistoryModal && !draftHistoryModal.hidden) renderDraftHistoryModal();
    }
    function ensureDraftHistoryModal() {
      if (draftHistoryModal) return draftHistoryModal;
      const wrap = document.createElement('div');
      wrap.className = 'dh-overlay';
      wrap.hidden = true;
      wrap.setAttribute('data-draft-history', '');
      wrap.innerHTML = `<div class="dh-panel" role="dialog" aria-modal="true" aria-label="最近草稿版本">
        <div class="dh-head">
          <div>
            <p class="dh-title">最近草稿版本</p>
            <p class="dh-sub">仅保存在本机，按目标岗位区分；回退不会影响已保存的简历版本与经历库。</p>
          </div>
          <button class="v2-textbtn" type="button" data-action="close-draft-history">关闭</button>
        </div>
        <div class="dh-list" data-dh-list></div>
      </div>`;
      wrap.addEventListener('click', event => { if (event.target === wrap) closeDraftHistoryModal(); });
      document.body.append(wrap);
      draftHistoryModal = wrap;
      return wrap;
    }
    function renderDraftHistoryModal() {
      const modal = ensureDraftHistoryModal();
      const listBox = $('[data-dh-list]', modal);
      if (!listBox) return;
      const list = currentHistoryList();
      const job = currentJob();
      if (!list.length) {
        listBox.innerHTML = `<p class="hint">${state.draft && state.items.length ? '当前还没有草稿历史快照；生成或修改简历后会自动记录最近版本。' : '当前岗位还没有草稿。先点击「生成简历」开始，之后每次生成、修改、重置都会自动记录最近版本。'}</p>`;
        return;
      }
      const currentSnap = state.draft && state.items.length ? snapshotStateNow() : null;
      listBox.innerHTML = `<p class="dh-meta">${esc(job ? (job.company + ' · ' + job.title) : '当前岗位')} · 共 ${list.length} 个最近版本（最多保留 12 个）</p>` +
        list.map((snap, idx) => {
          const isCurrent = idx === 0 && currentSnap && snapshotSameAs(snap, currentSnap);
          const items = Array.isArray(snap.items) ? snap.items : [];
          const detail = items.map(it => `<li><span>${esc(cleanStr(it.title) || '（无标题）')}</span><small>${(it.bullets || []).length} 条要点</small></li>`).join('');
          return `<div class="dh-item${isCurrent ? ' is-current' : ''}">
            <div class="dh-item-top">
              <div>
                <p class="dh-item-title">${esc(snap.label || '草稿')}${isCurrent ? '<span class="chip ok">当前</span>' : ''}</p>
                <p class="dh-item-sub">${esc(historyTime(snap.savedAt))} · ${esc(describeHistorySnapshot(snap))}</p>
              </div>
              <div class="dh-item-actions">
                <details class="dh-detail"><summary>查看内容</summary><ul>${detail || '<li>（无条目）</li>'}</ul></details>
                ${isCurrent ? '' : `<button class="mini-btn primary" type="button" data-rollback-draft="${esc(snap.id)}">回退到此版本</button>`}
              </div>
            </div>
          </div>`;
        }).join('');
    }
    function openDraftHistoryModal() {
      const modal = ensureDraftHistoryModal();
      renderDraftHistoryModal();
      modal.hidden = false;
    }
    function closeDraftHistoryModal() {
      if (draftHistoryModal) draftHistoryModal.hidden = true;
    }
    function handleRollbackDraft(snapshotId) {
      const list = currentHistoryList();
      const snap = list.find(item => item.id === snapshotId);
      if (!snap) { showToast('找不到这个草稿版本，可能已被覆盖。'); return; }
      if (state.busy) { showToast('正在处理中，请稍候。'); return; }
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      if (!ensureEditableState()) { showToast('当前暂无可回退的简历正文。'); return; }
      const when = historyTime(snap.savedAt);
      const msg = `确认回退到这个草稿版本？\n\n版本：${snap.label || '草稿'}（${when}）\n将恢复：简历正文（${describeHistorySnapshot(snap)}）与姓名/联系方式/求职目标${snap.templateId && snap.templateId !== state.templateId ? '及 Word 模板' : ''}。\n\n当前草稿会先自动备份为一条历史版本，仍可再次回退或点「撤销」恢复；不会影响已保存的简历版本（简历管理）与经历库素材。`;
      if (!window.confirm(msg)) return;
      const patchRefs = [];
      currentChatList().forEach((m, mi) => (m.patches || []).forEach((p, pi) => { if (p.applied) patchRefs.push({ msgId: m.id, patchIdx: pi }); }));
      const gap = state.gapAnalysis && state.gapAnalysis.jobKey === chatJobKey() ? state.gapAnalysis : null;
      const gapRefs = [];
      if (gap) gap.data.gaps.forEach(g => { if (g.applied) gapRefs.push(g.id); });
      const undoSnapshot = { jobKey: chatJobKey(), ...snapshotStateNow() };
      // 回退前自动备份（如与最新记录不同）
      const beforeBackup = snapshotStateNow();
      if (!(list[0] && snapshotSameAs(list[0], beforeBackup))) {
        list.unshift({ id: 'dh-' + Date.now() + '-bak', savedAt: new Date().toISOString(), label: '回退前自动备份', ...beforeBackup });
      }
      state.undoStack.push({ jobKey: chatJobKey(), items: cloneData(state.items), appliedRefs: patchRefs, gapRefs, isReset: true, snapshot: undoSnapshot });
      if (state.undoStack.length > 15) state.undoStack.shift();
      applySnapshotToState(snap);
      // 已应用的对话补丁 / 岗位差距回到未应用（与当前内容保持一致）
      currentChatList().forEach(m => (m.patches || []).forEach(p => { p.applied = false; }));
      if (gap) gap.data.gaps.forEach(g => { if (g.applied) { g.applied = false; if (g.patch) gap.selected.add(g.id); } });
      // 回退后的状态记录为最新一条
      const restored = snapshotStateNow();
      if (!(list[0] && snapshotSameAs(list[0], restored))) {
        list.unshift({ id: 'dh-' + Date.now() + '-rb', savedAt: new Date().toISOString(), label: `回退到「${snap.label || '草稿'}」`, ...restored });
      }
      if (list.length > 12) list.length = 12;
      persistDraftHistory();
      persistChatHistoryToSession();
      renderPaper();
      renderChatMessages();
      renderSuggestions();
      scheduleDraftAutosave();
      closeDraftHistoryModal();
      showToast(`已回退到「${snap.label || '草稿'}」（${when}）；当前草稿已自动备份，可再次回退或点「撤销」。`, { duration: 5200 });
    }

    /* ---------- 右栏 AI 对话改简历助手 ---------- */
    const CHAT_STORAGE_PREFIX = 'moowork-resume-chat-v1';
    const chatJobKey = () => state.selectedJobId || '__default__';

    function loadChatHistoryFromSession() {
      try {
        const raw = sessionStorage.getItem(`${CHAT_STORAGE_PREFIX}-${api.getScope()}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') state.chatByJob = parsed;
        }
      } catch {}
    }

    function persistChatHistoryToSession() {
      try {
        sessionStorage.setItem(`${CHAT_STORAGE_PREFIX}-${api.getScope()}`, JSON.stringify(state.chatByJob));
      } catch {}
    }

    function currentChatList() {
      const key = chatJobKey();
      if (!Array.isArray(state.chatByJob[key])) state.chatByJob[key] = [];
      return state.chatByJob[key];
    }

    function syncUndoButton() {
      if (!undoBtn) return;
      const count = state.undoStack.length;
      undoBtn.hidden = count === 0;
      undoBtn.textContent = count > 1 ? `撤销(${count})` : '撤销';
      undoBtn.title = '撤销上次应用到简历的修改';
    }

    /* ---------- 一键重置：基线快照与差异判断 ---------- */
    const cloneData = value => JSON.parse(JSON.stringify(value ?? null));
    const baselineSnapshot = () => ({
      items: cloneData(state.items || []),
      name: state.name || '',
      contact: state.contact || '',
      target: state.target || '',
    });
    const sameSnapshot = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    function hasBaselineChanges() {
      const base = state.baseline;
      if (!base || base.jobKey !== chatJobKey() || !Array.isArray(base.items)) return false;
      const now = baselineSnapshot();
      return !sameSnapshot({ items: base.items, name: base.name, contact: base.contact, target: base.target }, now);
    }
    function syncResetButton() {
      const show = hasBaselineChanges();
      $$('.assist-tab-bar [data-action="reset-edits"]').forEach(btn => { btn.hidden = !show; });
      syncFactReviewedBox();
    }
    /* 导出前「我已核对内容无误」：按简历内容签名记忆勾选状态，内容一变即失效需重新核对 */
    const FACT_REVIEW_KEY = 'moowork-fact-reviewed-v1';
    const factReviewedSig = () => {
      try {
        const src = JSON.stringify({ items: state.items || [], name: state.name || '', contact: state.contact || '', target: state.target || '' });
        let h = 0;
        for (let i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) | 0;
        return src.length + ':' + h;
      } catch { return ''; }
    };
    const readFactReviewed = sig => { try { return Boolean(sig) && localStorage.getItem(FACT_REVIEW_KEY) === sig; } catch { return false; } };
    const writeFactReviewed = (sig, on) => { try { if (on && sig) localStorage.setItem(FACT_REVIEW_KEY, sig); else localStorage.removeItem(FACT_REVIEW_KEY); } catch {} };
    function syncFactReviewedBox({ restore = false } = {}) {
      if (!factReviewedBox) return;
      const sig = factReviewedSig();
      if (restore) {
        if (!factReviewedBox.checked && readFactReviewed(sig)) factReviewedBox.checked = true;
        return;
      }
      if (factReviewedBox.checked && !readFactReviewed(sig)) factReviewedBox.checked = false;
    }
    factReviewedBox?.addEventListener('change', () => {
      writeFactReviewed(factReviewedSig(), factReviewedBox.checked);
    });
    // 记录「修改前」基线：生成简历、恢复草稿/版本、首次进入直接编辑时调用
    function captureBaseline(jobKey = chatJobKey()) {
      state.baseline = { jobKey, ...baselineSnapshot() };
      syncResetButton();
    }
    function handleResetEdits() {
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const base = state.baseline;
      if (!base || base.jobKey !== chatJobKey() || !Array.isArray(base.items)) {
        showToast('还没有可重置的基线，请先生成简历或编辑简历正文。');
        return;
      }
      if (!ensureEditableState()) return;
      syncDraftSectionsFromItems();
      const now = baselineSnapshot();
      if (sameSnapshot({ items: base.items, name: base.name, contact: base.contact, target: base.target }, now)) {
        showToast('当前简历与最近一次生成/打开时一致，无需重置。');
        return;
      }
      const list = currentChatList();
      const appliedRefs = [];
      list.forEach((m, mi) => (m.patches || []).forEach((p, pi) => { if (p.applied) appliedRefs.push({ msgId: m.id, patchIdx: pi }); }));
      const gapAnalysis = state.gapAnalysis && state.gapAnalysis.jobKey === chatJobKey() ? state.gapAnalysis : null;
      const gapRefs = [];
      if (gapAnalysis) gapAnalysis.data.gaps.forEach(g => { if (g.applied) gapRefs.push(g.id); });
      const changedItems = new Set();
      const baseById = new Map(base.items.map(it => [it.id, JSON.stringify(it)]));
      (state.items || []).forEach(it => { if (baseById.get(it.id) !== JSON.stringify(it)) changedItems.add(it.id); });
      base.items.forEach(it => { if (!(state.items || []).some(cur => cur.id === it.id)) changedItems.add(it.id); });
      const inlineChanged = (state.name || '') !== base.name || (state.contact || '') !== base.contact || (state.target || '') !== base.target;
      const scope = [
        `· 恢复简历正文：${changedItems.size ? `涉及 ${changedItems.size} 个条目` : '条目内容'}${inlineChanged ? '及姓名/联系方式/求职目标' : ''}，回到最近一次生成（或打开页面）时的内容`,
        `· 撤销本次编辑中的 ${appliedRefs.length + gapRefs.length} 处 AI 应用修改（对话改简历 / 岗位建议）与直接编辑的改动`,
        '· 已应用的修改建议会回到「待应用」，可重新选择后再次应用',
      ].join('\n');
      const keep = '重置不会影响：已保存的简历版本（简历管理）、经历库素材、右侧对话记录。';
      if (!window.confirm(`确认一键重置？\n\n${scope}\n\n${keep}\n\n重置后仍可点击顶部「撤销」恢复重置前的内容。`)) return;
      const backupItems = cloneData(state.items);
      const resetSnapshot = { jobKey: chatJobKey(), ...snapshotStateNow() };
      // 重置本身也进入撤销栈：撤销可恢复重置前内容（含姓名/联系方式/目标）并同步补丁状态
      state.undoStack = [{
        jobKey: chatJobKey(), items: backupItems, appliedRefs: cloneData(appliedRefs), gapRefs: [...gapRefs], isReset: true, snapshot: resetSnapshot,
      }];
      state.items = cloneData(base.items);
      state.name = base.name;
      state.contact = base.contact;
      state.target = base.target;
      list.forEach(m => (m.patches || []).forEach(p => { if (p.applied) p.applied = false; }));
      if (gapAnalysis) gapAnalysis.data.gaps.forEach(g => {
        if (g.applied) { g.applied = false; if (g.patch) gapAnalysis.selected.add(g.id); }
      });
      syncDraftSectionsFromItems();
      persistChatHistoryToSession();
      renderPaper();
      renderChatMessages();
      renderSuggestions();
      pushDraftHistory('一键重置');
      scheduleDraftAutosave();
      showToast('已重置为生成时的简历内容（已保存版本与经历库不受影响）；可点「撤销」恢复重置前内容。', { duration: 5200 });
    }

    function setAssistTab(tab) {
      const next = tab === 'tips' ? 'tips' : 'chat';
      state.assistTab = next;
      $$('[data-assist-tab]').forEach(btn => {
        const on = btn.dataset.assistTab === next;
        btn.classList.toggle('is-active', on);
        btn.setAttribute('aria-selected', String(on));
      });
      $$('[data-assist-panel]').forEach(panel => {
        panel.hidden = panel.dataset.assistPanel !== next;
      });
    }

    const MOO_AVATAR = {
      wave: 'assets/mascot/moo-wave.png',
      thinking: 'assets/mascot/moo-thinking.png',
      cheer: 'assets/mascot/moo-cheer.png',
      resume: 'assets/mascot/moo-resume.png',
    };

    function catTitleFor(cat) {
      return (SECTION_CATEGORIES.find(([, cats]) => cats.includes(cat)) || [cat || ''])[0];
    }

    // 修改完成后卡片里的「最终结果」摘要：用补丁应用前的快照生成一句话
    function describeAppliedPatch(p) {
      const before = p.before || {};
      const parts = [];
      if (p.remove === true) parts.push('已从当前简历移除该条目（经历库保留）');
      else if (p.hideSectionHeading === true) parts.push(`已隐藏「${catTitleFor(p.category || before.category)}」章节标题（内容保留）`);
      else {
        if (p.moveBefore != null || p.moveAfter != null) {
          parts.push(`移到「${p.relativeItemTitle || '条目'}」${p.moveBefore != null ? '之前' : '之后'}`);
        }
        if (p.category && before.category && p.category !== before.category) parts.push(`章节：${catTitleFor(before.category)} → ${catTitleFor(p.category)}`);
        if (typeof p.title === 'string' && cleanStr(p.title) !== cleanStr(before.title || '')) parts.push(cleanStr(p.title) ? `标题改为「${cleanStr(p.title)}」` : '去掉条目标题');
        if (typeof p.role === 'string' && cleanStr(p.role) !== cleanStr(before.role || '')) parts.push(`角色改为「${cleanStr(p.role) || '空'}」`);
        if (typeof p.period === 'string' && cleanStr(p.period) !== cleanStr(before.period || '')) parts.push(`时间改为「${cleanStr(p.period) || '空'}」`);
        const oldBullets = Array.isArray(before.bullets) ? before.bullets.map(cleanStr) : [];
        const newBullets = Array.isArray(p.bullets) ? p.bullets.map(cleanStr) : [];
        const bulletsChanged = newBullets.length > 0 && (newBullets.length !== oldBullets.length || newBullets.some((b, i) => b !== oldBullets[i]));
        if (bulletsChanged) {
          const picked = Array.isArray(p.picked) && p.picked.length === newBullets.length
            ? newBullets.filter((_, i) => p.picked[i] !== false)
            : newBullets;
          parts.push(picked.length < newBullets.length ? `已采纳要点 ${picked.length} 条` : `要点更新为 ${newBullets.length} 条`);
        }
      }
      if (!parts.length) parts.push(cleanStr(p.reason || '') || '内容已更新');
      return parts.join('；');
    }

    function renderChatMessages({ scrollMode = 'preserve', anchorId = '' } = {}) {
      if (!chatStream) return;
      syncUndoButton();
      syncResetButton();
      const prevScrollTop = chatStream.scrollTop;
      const wasAtBottom = chatStream.scrollHeight - chatStream.scrollTop - chatStream.clientHeight < 36;
      const list = currentChatList();
      const job = currentJob();
      const welcome = `<div class="chat-msg chat-msg--ai">
        <div class="chat-ai-row">
          <img class="chat-moo-avatar" src="${MOO_AVATAR.wave}" alt="哞工助手" width="38" height="38">
          <div class="chat-bubble">你好，我是哞工！我能直接读取左侧正在预览的 Word 简历${job ? `与「${esc(job.company)} · ${esc(job.title)}」岗位 JD` : ''}。\n点上方快捷按钮，或直接告诉我哪里想改（如“诊断当前简历”、“把第一段项目改得更有说服力”），我会给出对比方案供你一键应用。</div>
        </div>
      </div>`;

      const itemsNow = activePreviewItems();
      const renderRow = msg => {
        if (msg.role === 'user') {
          return `<div class="chat-msg chat-msg--user" data-chat-msg="${esc(msg.id)}"><div class="chat-bubble">${esc(msg.content)}</div></div>`;
        }
        const streamingNow = Boolean(state.chatStreaming && state.chatStreaming.msgId === msg.id);
        const shownContent = streamingNow
          ? state.chatStreaming.fullText.slice(0, state.chatStreaming.revealed)
          : msg.content;
        const patches = Array.isArray(msg.patches) ? msg.patches : [];
        const unappliedCount = patches.filter(p => !p.applied).length;
        const anyApplied = patches.some(p => p.applied);
        const avatarSrc = msg.error
          ? MOO_AVATAR.thinking
          : anyApplied
            ? MOO_AVATAR.cheer
            : patches.length
              ? MOO_AVATAR.resume
              : MOO_AVATAR.wave;
        const patchesHtml = !streamingNow && patches.length ? `
          <div class="chat-patches">
            ${patches.length > 1 ? `
              <div class="chat-patch-head-bar">
                <span>共 ${patches.length} 处可直接应用的修改</span>
                ${unappliedCount > 1 ? `<button class="v2-textbtn" type="button" data-apply-all="${esc(msg.id)}">全部应用（${unappliedCount}）</button>` : ''}
              </div>` : ''}
            ${patches.map((p, pIdx) => {
              const beforeItem = p.before || itemsNow[p.itemIndex] || {};
              const oldBullets = Array.isArray(beforeItem.bullets) ? beforeItem.bullets : [];
              const beforeTitleText = cleanStr(beforeItem.title || '');
              const beforeRoleText = cleanStr(beforeItem.role || '');
              const beforePeriodText = cleanStr(beforeItem.period || '');
              const newTitleText = typeof p.title === 'string' ? cleanStr(p.title) : beforeTitleText;
              const newRoleText = typeof p.role === 'string' ? cleanStr(p.role) : beforeRoleText;
              const newPeriodText = typeof p.period === 'string' ? cleanStr(p.period) : beforePeriodText;
              const titleChanged = typeof p.title === 'string' && newTitleText !== beforeTitleText;
              const roleChanged = typeof p.role === 'string' && newRoleText !== beforeRoleText;
              const periodChanged = typeof p.period === 'string' && newPeriodText !== beforePeriodText;
              const changeLine = (key, from, to) => `<div class="chat-diff-change"><span class="chat-diff-key">${key}</span><del>${esc(from || '（空）')}</del><span class="chat-diff-arrow">→</span><ins>${esc(to || '（空）')}</ins></div>`;
              const metaParts = [p.role, p.period].filter(Boolean);
              const catTitle = cat => (SECTION_CATEGORIES.find(([, cats]) => cats.includes(cat)) || [cat || ''])[0];
              const movedFrom = beforeItem.category || '';
              const movedTo = p.category || '';
              const moveLine = p.category && movedFrom && movedTo !== movedFrom
                ? `<p class="chat-diff-move">章节调整：${esc(catTitle(movedFrom))} → ${esc(catTitle(movedTo))}</p>` : '';
              const isMovePatch = p.moveBefore != null || p.moveAfter != null;
              const moveOrderLine = isMovePatch
                ? `<p class="chat-diff-move">排序：移到「${esc(p.relativeItemTitle || '条目')}」${p.moveBefore != null ? '之前' : '之后'}</p>` : '';
              const removeLine = p.remove === true
                ? `<p class="chat-diff-move">移除：从当前简历移除该条目（经历库仍保留）</p>` : '';
              const hideSectionLine = p.hideSectionHeading === true
                ? `<p class="chat-diff-move">隐藏章节标题：${esc(catTitle(p.category || beforeItem.category))}（内容保留）</p>` : '';
              const titleCleared = typeof p.title === 'string' && !p.title.trim() && Boolean(beforeItem.title);
              const baseBullets = Array.isArray((p.before || beforeItem).bullets) ? (p.before || beforeItem).bullets : [];
              const bulletsChanged = Array.isArray(p.bullets) && p.bullets.length > 0 &&
                (p.bullets.length !== baseBullets.length || p.bullets.some((b, i) => cleanStr(b) !== cleanStr(baseBullets[i])));
              const selectable = bulletsChanged && p.bullets.length > 0;
              if (selectable && !Array.isArray(p.picked)) p.picked = p.bullets.map(() => true);
              const pickedCount = selectable ? p.picked.filter(v => v !== false).length : (p.bullets || []).length;
              const partialPick = selectable && pickedCount < p.bullets.length;
              const moveOnly = isMovePatch && !titleChanged && !roleChanged && !periodChanged && !bulletsChanged && !titleCleared && !(p.category && movedTo !== movedFrom);
              const applyLabel = p.remove === true ? '从简历移除'
                : (p.hideSectionHeading === true ? '隐藏该标题' : (moveOnly ? '调整顺序' : (titleCleared ? '去掉该标题'
                  : (partialPick ? `应用所选（${pickedCount}/${p.bullets.length}）` : '应用到简历'))));
              const targetReachable = p.itemId
                ? state.items.some(it => it.id === p.itemId)
                : (Number.isInteger(Number(p.itemIndex)) && Number(p.itemIndex) >= 0 && Number(p.itemIndex) < state.items.length);
              const orphaned = !p.applied && !targetReachable;
              return `<div class="chat-patch-card${p.applied ? ' is-applied' : ''}${orphaned ? ' is-orphaned' : ''}">
                <div class="chat-patch-top">
                  <p class="chat-patch-title">${esc(p.itemTitle || beforeItem.title || p.title || '经历条目')}</p>
                  <span class="chip ${p.applied ? 'ok' : (orphaned ? 'warn' : 'info')}">${p.applied ? '已应用' : (orphaned ? '条目已变更' : '待应用')}</span>
                </div>
                ${p.reason ? `<p class="chat-patch-reason">${esc(p.reason)}</p>` : ''}
                ${p.unverifiedMetrics?.length ? `<p class="chat-patch-warn">请核实数字是否准确：${esc(p.unverifiedMetrics.join('、'))}</p>` : ''}
                ${moveLine}${moveOrderLine}${removeLine}${hideSectionLine}
                ${p.remove === true || moveOnly ? '' : `<div class="chat-diff-box">
                  ${titleChanged ? changeLine('标题', beforeTitleText, newTitleText) : ''}
                  ${roleChanged ? changeLine('角色', beforeRoleText, newRoleText) : ''}
                  ${periodChanged ? changeLine('时间', beforePeriodText, newPeriodText) : ''}
                  ${titleCleared && !titleChanged ? `<div class="chat-diff-meta">去掉条目标题「${esc(beforeItem.title)}」</div>` : ''}
                  ${metaParts.length && !roleChanged && !periodChanged ? `<div class="chat-diff-meta">${esc(metaParts.join(' · '))}</div>` : ''}
                  ${bulletsChanged && baseBullets.length ? `<div class="chat-diff-old-inline">${baseBullets.map(b => `<p class="chat-diff-del">${esc(cleanStr(b))}</p>`).join('')}</div>` : ''}
                  ${selectable ? `<p class="chat-pick-hint">勾选要采纳的要点（可只应用其中几条）：</p>` : ''}
                  ${(p.bullets || []).map((b, bIdx) => {
                    const checked = !Array.isArray(p.picked) || p.picked[bIdx] !== false;
                    return selectable
                      ? `<label class="chat-diff-row"><input type="checkbox" class="chat-bullet-pick" data-bullet-pick="${esc(msg.id)}:${pIdx}:${bIdx}" ${checked ? 'checked' : ''} ${p.applied ? 'disabled' : ''}><span class="chat-diff-add">${formatPointHtml(b)}</span></label>`
                      : `<p class="chat-diff-add">${formatPointHtml(b)}</p>`;
                  }).join('')}
                </div>`}
                ${oldBullets.length && !bulletsChanged && !moveOnly ? `
                  <details class="chat-diff-old">
                    <summary>查看修改前原文（${oldBullets.length} 条）</summary>
                    <ul>${oldBullets.map(b => `<li>${esc(cleanStr(b))}</li>`).join('')}</ul>
                  </details>` : ''}
                <div class="chat-patch-actions">
                  ${p.applied
                    ? `<button class="v2-textbtn" type="button" data-action="undo-patch">撤销</button><span class="chip ok">已同步至简历 ✓</span>`
                    : orphaned
                      ? `<span class="chat-patch-reason">对应的条目已被移除或替换，这条修改不再适用</span>`
                      : `<button class="mini-btn primary" type="button" data-apply-patch="${esc(msg.id)}:${pIdx}" ${selectable && pickedCount === 0 ? 'disabled' : ''}>${applyLabel}</button>`}
                </div>
              </div>`;
            }).join('')}
          </div>` : '';

        return `<div class="chat-msg chat-msg--ai${msg.error ? ' is-error' : ''}${streamingNow ? ' is-streaming' : ''}" data-chat-msg="${esc(msg.id)}">
          <div class="chat-ai-row">
            <img class="chat-moo-avatar" src="${avatarSrc}" alt="哞工助手" width="38" height="38">
            <div class="chat-bubble">${esc(shownContent)}</div>
          </div>
          ${patchesHtml}
        </div>`;
      };

      const patchesOf = msg => (Array.isArray(msg.patches) ? msg.patches : []);
      const patchReachable = pp => pp.itemId
        ? state.items.some(it => it.id === pp.itemId)
        : (Number.isInteger(Number(pp.itemIndex)) && Number(pp.itemIndex) >= 0 && Number(pp.itemIndex) < state.items.length);
      const pendingTotal = list.reduce((sum, m) => sum + patchesOf(m).filter(pp => !pp.applied && patchReachable(pp)).length, 0);
      const appliedPatches = list.flatMap(m => patchesOf(m).filter(p => p.applied));
      let lastPatchMsgIdx = -1;
      list.forEach((m, i) => { if (patchesOf(m).length) lastPatchMsgIdx = i; });
      const lastPatchApplied = lastPatchMsgIdx >= 0 && patchesOf(list[lastPatchMsgIdx]).every(p => p.applied);
      // 整份简历修改完成：没有待应用补丁、已应用过至少一处、最近一条修改建议已全部应用
      const completed = !state.chatBusy && pendingTotal === 0 && appliedPatches.length > 0 && lastPatchApplied;

      const rows = list.map(renderRow).join('');

      const thinking = state.chatBusy && !state.chatStreaming
        ? `<div class="chat-msg chat-msg--ai">
            <div class="chat-ai-row">
              <img class="chat-moo-avatar is-thinking" src="${MOO_AVATAR.thinking}" alt="哞工正在思考" width="38" height="38">
              <div class="chat-bubble"><span class="chat-thinking">哞工正在对照岗位要求与 Word 简历思考修改方案…</span></div>
            </div>
          </div>`
        : '';

      const bulkBar = pendingTotal > 0
        ? `<div class="chat-bulk-bar"><span>共 ${pendingTotal} 处待应用修改 · 点击应用后才会更新左侧预览</span><button class="mini-btn primary" type="button" data-apply-all-pending>一键全部应用（${pendingTotal}）</button></div>`
        : '';

      if (completed) {
        const summaryRows = appliedPatches.map(p => {
          const label = cleanStr(p.itemTitle || p.before?.title || p.title || '') || '经历条目';
          return `<li><span class="chat-complete-item">${esc(label)}</span><span class="chat-complete-change">${esc(describeAppliedPatch(p))}</span></li>`;
        }).join('');
        const completionCard = `<div class="chat-complete-card" role="status">
          <div class="chat-complete-head">
            <img class="chat-moo-avatar" src="${MOO_AVATAR.cheer}" alt="" width="38" height="38">
            <div>
              <p class="chat-complete-title">修改完成 · 最终简历已更新</p>
              <p class="chat-complete-sub">已应用 ${appliedPatches.length} 处修改，左侧 Word 实景预览即最终结果。核对后可保存版本、导出 Word，或到简历管理查看历史版本。</p>
            </div>
          </div>
          <ul class="chat-complete-list">${summaryRows}</ul>
          <div class="chat-complete-actions">
            <button class="mini-btn primary" type="button" data-action="save-version">保存版本</button>
            <button class="mini-btn" type="button" data-action="export-docx">导出 Word</button>
            <a class="v2-textbtn" href="versions.html">简历管理</a>
            ${hasBaselineChanges() ? '<button class="v2-textbtn" type="button" data-action="reset-edits">重置修改</button>' : ''}
          </div>
        </div>`;
        const historyRows = list.slice(0, lastPatchMsgIdx + 1).map(renderRow).join('');
        const tailRows = list.slice(lastPatchMsgIdx + 1).map(renderRow).join('');
        const history = `<details class="chat-history-collapse">
          <summary>查看本次修改对话记录（${lastPatchMsgIdx + 1} 条，含已应用的修改明细与撤销）</summary>
          <div class="chat-history-body">${welcome}${historyRows}</div>
        </details>`;
        chatStream.innerHTML = completionCard + history + tailRows + thinking;
      } else {
        chatStream.innerHTML = bulkBar + welcome + rows + thinking;
      }
      // 滚动策略：发送后贴底；AI 回复出现时锚定到回复顶部（从上往下看）；其余渲染保持用户当前位置
      const escapeId = id => (window.CSS && CSS.escape ? CSS.escape(String(id)) : String(id).replace(/["\\]/g, '\\$&'));
      if (scrollMode === 'bottom') {
        chatStream.scrollTop = chatStream.scrollHeight;
      } else if (scrollMode === 'anchor' && anchorId) {
        const el = chatStream.querySelector(`[data-chat-msg="${escapeId(anchorId)}"]`);
        if (el) {
          const box = chatStream.getBoundingClientRect();
          const r = el.getBoundingClientRect();
          chatStream.scrollTop = Math.max(0, chatStream.scrollTop + (r.top - box.top) - 8);
        } else {
          chatStream.scrollTop = chatStream.scrollHeight;
        }
      } else if (wasAtBottom) {
        chatStream.scrollTop = chatStream.scrollHeight;
      } else {
        chatStream.scrollTop = prevScrollTop;
      }
      $$('.chat-quick-chip').forEach(btn => { btn.disabled = state.chatBusy; });
      if (chatSendBtn) chatSendBtn.disabled = state.chatBusy;
      syncDraftHistoryUi();
    }

    /* ---------- AI 回复逐字生成（从上往下） ---------- */
    let chatStreamTimer = 0;
    const escapeChatId = id => (window.CSS && CSS.escape ? CSS.escape(String(id)) : String(id).replace(/["\\]/g, '\\$&'));
    function cancelChatStream() {
      clearTimeout(chatStreamTimer);
      chatStreamTimer = 0;
      state.chatStreaming = null;
    }
    function finishChatStream(msg) {
      clearTimeout(chatStreamTimer);
      chatStreamTimer = 0;
      state.chatStreaming = null;
      state.chatBusy = false;
      renderChatMessages({ scrollMode: 'preserve' });
    }
    function startChatStream(msg) {
      const full = String(msg.content || '');
      if (!full) { finishChatStream(msg); return; }
      state.chatStreaming = { msgId: msg.id, fullText: full, revealed: 0 };
      renderChatMessages({ scrollMode: 'anchor', anchorId: msg.id });
      const total = full.length;
      const tickMs = 20;
      const perTick = Math.max(3, Math.ceil(total / 70)); // 约 0.7s–1.4s 逐字显示，长文不拖沓
      const step = () => {
        if (!state.chatStreaming || state.chatStreaming.msgId !== msg.id) return;
        state.chatStreaming.revealed = Math.min(total, state.chatStreaming.revealed + perTick);
        const el = chatStream?.querySelector(`[data-chat-msg="${escapeChatId(msg.id)}"] .chat-bubble`);
        if (el) {
          el.textContent = full.slice(0, state.chatStreaming.revealed);
          const msgEl = el.closest('.chat-msg');
          if (msgEl && chatStream) {
            const r = msgEl.getBoundingClientRect();
            const box = chatStream.getBoundingClientRect();
            if (r.bottom > box.bottom - 8) chatStream.scrollTop += Math.min(64, r.bottom - box.bottom + 14);
          }
        }
        if (state.chatStreaming.revealed < total) chatStreamTimer = setTimeout(step, tickMs);
        else chatStreamTimer = setTimeout(() => finishChatStream(msg), 90);
      };
      chatStreamTimer = setTimeout(step, 50);
    }


    // 岗位差距：勾选/取消要采纳的修改项
    document.addEventListener('change', event => {
      const box = event.target.closest('[data-gap-pick]');
      if (!box) return;
      const gap = gapStateForJob();
      if (!gap?.data) return;
      if (box.checked) gap.selected.add(box.dataset.gapPick);
      else gap.selected.delete(box.dataset.gapPick);
      renderSuggestions();
    });

    // 逐条采纳：勾选/取消要点时更新补丁的 picked 状态与按钮文案
    document.addEventListener('change', event => {
      const box = event.target.closest('[data-bullet-pick]');
      if (!box) return;
      const [msgId, pIdxRaw, bIdxRaw] = box.dataset.bulletPick.split(':');
      const msg = currentChatList().find(m => m.id === msgId);
      const patch = msg?.patches?.[Number(pIdxRaw)];
      const bIdx = Number(bIdxRaw);
      if (!patch || !Array.isArray(patch.bullets)) return;
      if (!Array.isArray(patch.picked) || patch.picked.length !== patch.bullets.length) {
        patch.picked = patch.bullets.map(() => true);
      }
      patch.picked[bIdx] = box.checked;
      persistChatHistoryToSession();
      const pickedCount = patch.picked.filter(v => v !== false).length;
      const card = box.closest('.chat-patch-card');
      const applyButton = card?.querySelector('[data-apply-patch]');
      if (applyButton) {
        applyButton.disabled = pickedCount === 0;
        applyButton.textContent = pickedCount < patch.bullets.length ? `应用所选（${pickedCount}/${patch.bullets.length}）` : '应用到简历';
      }
    });

    function applySinglePatchObject(patch, msgId, patchIdx, { pushUndo = true } = {}) {
      if (!ensureEditableState()) {
        showToast('当前暂无可修改的简历条目，请先添加经历素材。');
        return false;
      }
      let targetIdx = Number(patch.itemIndex);
      if (patch.itemId) {
        const byId = state.items.findIndex(it => it.id === patch.itemId);
        if (byId >= 0) targetIdx = byId;
      }
      if (!Number.isInteger(targetIdx) || targetIdx < 0 || targetIdx >= state.items.length) {
        const byTitle = state.items.findIndex(it => cleanStr(it.title) === cleanStr(patch.itemTitle));
        if (byTitle >= 0) targetIdx = byTitle;
      }
      const target = state.items[targetIdx];
      if (!target) {
        showToast('未找到对应的简历条目，可能已被删除或重新生成。');
        return false;
      }
      // 逐条采纳：若该补丁改写了要点，按勾选情况只应用选中的要点
      const baseBullets = Array.isArray(patch.before?.bullets) ? patch.before.bullets : (target.bullets || []);
      const bulletsChanged = Array.isArray(patch.bullets) && patch.bullets.length > 0 &&
        (patch.bullets.length !== baseBullets.length || patch.bullets.some((b, i) => cleanStr(b) !== cleanStr(baseBullets[i])));
      const pickedBullets = Array.isArray(patch.bullets) && patch.bullets.length
        ? (Array.isArray(patch.picked) && patch.picked.length === patch.bullets.length
          ? patch.bullets.filter((_, i) => patch.picked[i] !== false)
          : patch.bullets)
        : [];
      if (bulletsChanged && !pickedBullets.length) {
        showToast('请至少勾选一条要采纳的要点。');
        return false;
      }
      if (pushUndo) {
        state.undoStack.push({
          jobKey: chatJobKey(),
          items: JSON.parse(JSON.stringify(state.items)),
          appliedRefs: [{ msgId, patchIdx }],
        });
        if (state.undoStack.length > 15) state.undoStack.shift();
      }
      if (!patch.before) {
        patch.before = {
          title: target.title,
          role: target.role || '',
          period: target.period || '',
          category: target.category || '',
          bullets: [...(target.bullets || [])],
        };
      }
      if (patch.remove === true) {
        state.items.splice(targetIdx, 1);
        patch.applied = true;
        return true;
      }
      if (patch.hideSectionHeading === true) {
        const sectionCategory = patch.category || target.category;
        state.items.forEach(item => { if (item.category === sectionCategory) item.hideSectionHeading = true; });
        patch.applied = true;
        return true;
      }
      if (typeof patch.title === 'string') target.title = cleanStr(patch.title).slice(0, 115);
      if (typeof patch.role === 'string') target.role = cleanStr(patch.role).slice(0, 48);
      if (typeof patch.period === 'string') target.period = cleanStr(patch.period).slice(0, 48);
      const allowedPatchCats = new Set(SECTION_CATEGORIES.flatMap(([, cats]) => cats));
      if (typeof patch.category === 'string' && allowedPatchCats.has(patch.category)) target.category = patch.category;
      if (pickedBullets.length) {
        target.bullets = pickedBullets.map(b => cleanStr(b).slice(0, 440)).filter(Boolean);
        if (Array.isArray(target.citationList)) {
          const maxB = target.bullets.length;
          target.citationList = target.citationList.map(ref => ({
            ...ref,
            ...(Array.isArray(ref.bullets) ? { bullets: ref.bullets.filter(n => n >= 1 && n <= maxB) } : {}),
          }));
        }
      }
      // 条目排序：移到参照条目的前面（moveBefore）或后面（moveAfter）
      if (patch.moveBefore != null || patch.moveAfter != null) {
        const curIdx = state.items.indexOf(target);
        let refItem = patch.relativeItemId ? state.items.find(it => it.id === patch.relativeItemId) : null;
        if (!refItem && patch.relativeItemTitle) refItem = state.items.find(it => it !== target && cleanStr(it.title) === cleanStr(patch.relativeItemTitle)) || null;
        if (refItem && refItem !== target && curIdx >= 0) {
          state.items.splice(curIdx, 1);
          const refIdx = state.items.indexOf(refItem);
          const insertAt = patch.moveBefore != null ? refIdx : refIdx + 1;
          state.items.splice(Math.max(0, insertAt), 0, target);
        }
      }
      patch.applied = true;
      return true;
    }

    function handleApplyPatch(msgId, patchIdx) {
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const msg = currentChatList().find(m => m.id === msgId);
      const patch = msg?.patches?.[patchIdx];
      if (!patch || patch.applied) return;
      if (!applySinglePatchObject(patch, msgId, patchIdx, { pushUndo: true })) return;
      syncDraftSectionsFromItems();
      persistChatHistoryToSession();
      renderPaper();
      renderChatMessages();
      pushDraftHistory('AI 对话修改');
      scheduleDraftAutosave();
      showToast(`已应用「${patch.title || patch.itemTitle}」修改，Word 实景预览已同步更新。`);
    }

    function handleApplyAllPending() {
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const list = currentChatList();
      const pending = [];
      const reachableCheck = patch => patch.itemId
        ? state.items.some(it => it.id === patch.itemId)
        : (Number.isInteger(Number(patch.itemIndex)) && Number(patch.itemIndex) >= 0 && Number(patch.itemIndex) < state.items.length);
      list.forEach(msg => (msg.patches || []).forEach((patch, idx) => { if (!patch.applied && reachableCheck(patch)) pending.push({ msg, patch, idx }); }));
      if (!pending.length) return;
      if (!ensureEditableState()) {
        showToast('当前暂无可修改的简历条目。');
        return;
      }
      const backupItems = JSON.parse(JSON.stringify(state.items));
      const appliedRefs = [];
      for (const { msg, patch, idx } of pending) {
        if (applySinglePatchObject(patch, msg.id, idx, { pushUndo: false })) appliedRefs.push({ msgId: msg.id, patchIdx: idx });
      }
      if (!appliedRefs.length) return;
      state.undoStack.push({ jobKey: chatJobKey(), items: backupItems, appliedRefs });
      if (state.undoStack.length > 15) state.undoStack.shift();
      syncDraftSectionsFromItems();
      persistChatHistoryToSession();
      renderPaper();
      renderChatMessages();
      pushDraftHistory(`一键应用 ${appliedRefs.length} 处修改`);
      scheduleDraftAutosave();
      showToast(`已一键应用 ${appliedRefs.length} 处修改，Word 预览已实时更新（可一键撤销）。`);
    }

    function handleApplyAllPatches(msgId) {
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const msg = currentChatList().find(m => m.id === msgId);
      const patches = (msg?.patches || []).map((p, idx) => ({ p, idx })).filter(({ p }) => !p.applied);
      if (!patches.length) return;
      if (!ensureEditableState()) {
        showToast('当前暂无可修改的简历条目。');
        return;
      }
      const backupItems = JSON.parse(JSON.stringify(state.items));
      const appliedRefs = [];
      for (const { p, idx } of patches) {
        if (applySinglePatchObject(p, msgId, idx, { pushUndo: false })) {
          appliedRefs.push({ msgId, patchIdx: idx });
        }
      }
      if (!appliedRefs.length) return;
      state.undoStack.push({ jobKey: chatJobKey(), items: backupItems, appliedRefs });
      if (state.undoStack.length > 15) state.undoStack.shift();
      syncDraftSectionsFromItems();
      persistChatHistoryToSession();
      renderPaper();
      renderChatMessages();
      pushDraftHistory(`一键应用 ${appliedRefs.length} 处修改`);
      scheduleDraftAutosave();
      showToast(`已一键应用 ${appliedRefs.length} 处修改，Word 预览已实时更新。`);
    }

    function handleUndoPatch() {
      const last = state.undoStack.pop();
      if (!last) return;
      if (last.snapshot && Array.isArray(last.snapshot.items)) {
        applySnapshotToState(last.snapshot);
      } else if (ensureEditableState() || state.draft) {
        state.items = last.items;
        syncDraftSectionsFromItems();
      }
      const list = state.chatByJob[last.jobKey] || [];
      for (const ref of (last.appliedRefs || [])) {
        const msg = list.find(m => m.id === ref.msgId);
        if (msg?.patches?.[ref.patchIdx]) msg.patches[ref.patchIdx].applied = Boolean(last.isReset);
      }
      const gap = state.gapAnalysis && state.gapAnalysis.jobKey === last.jobKey ? state.gapAnalysis : null;
      if (Array.isArray(last.gapRefs) && last.gapRefs.length && gap?.data) {
        for (const g of gap.data.gaps) {
          if (!last.gapRefs.includes(g.id)) continue;
          g.applied = Boolean(last.isReset);
          if (last.isReset) gap.selected.delete(g.id);
          else if (g.patch) gap.selected.add(g.id);
        }
        renderSuggestions();
      }
      persistChatHistoryToSession();
      renderPaper();
      renderChatMessages();
      pushDraftHistory(last.isReset ? '撤销重置/回退' : '撤销修改');
      scheduleDraftAutosave();
      showToast(last.isReset ? '已撤销重置/回退，恢复为操作前的内容。' : '已撤销上次修改，Word 预览已恢复。');
    }

    async function handleSendChat(rawText) {
      if (state.chatBusy || state.chatStreaming) return;
      const text = String(rawText ?? chatInput?.value ?? '').trim();
      if (!text) {
        chatInput?.focus();
        return;
      }
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const items = activePreviewItems();
      if (!items.length) {
        showToast('当前简历还没有经历内容，请先上传简历或在左侧勾选经历素材。');
        return;
      }
      const list = currentChatList();
      const historyForApi = list
        .filter(m => !m.error && (m.role === 'user' || m.role === 'assistant'))
        .slice(-6)
        .map(m => ({ role: m.role, content: m.content }));

      const userMsg = { id: 'u-' + Date.now(), role: 'user', content: text };
      list.push(userMsg);
      if (chatInput && rawText === undefined) chatInput.value = '';
      state.chatBusy = true;
      setAssistTab('chat');
      renderChatMessages({ scrollMode: 'bottom' });

      const overflowNow = state.previewMode === 'docx'
        ? state.docxOverflow
        : Boolean(paper && paper.scrollHeight > paper.clientHeight + 4);

      try {
        const res = await api.chatResume({
          job: currentJob()?.id || '',
          message: text,
          history: historyForApi,
          materials: [...state.selectedMaterials],
          currentResume: {
            name: cleanStr(state.name || ''),
            contact: cleanStr(state.contact || ''),
            target: cleanStr(state.target || ''),
            template: state.templateId || 'finance-classic',
            overflow: overflowNow,
            pageCount: state.docxPageCount || (overflowNow ? 2 : 1),
            items,
          },
        });
        const snapshotMap = new Map(items.map((it, idx) => [idx, {
          title: it.title,
          role: it.role || '',
          period: it.period || '',
          category: it.category || '',
          bullets: [...(it.bullets || [])],
        }]));
        const patches = (Array.isArray(res.patches) ? res.patches : []).map(p => ({
          ...p,
          applied: false,
          before: snapshotMap.get(Number(p.itemIndex)) || null,
        }));
        const aiMsg = {
          id: 'a-' + Date.now(),
          role: 'assistant',
          content: res.reply || '已为你整理如下简历优化建议：',
          patches,
        };
        list.push(aiMsg);
        persistChatHistoryToSession();
        startChatStream(aiMsg);
      } catch (err) {
        const errMsg = {
          id: 'e-' + Date.now(),
          role: 'assistant',
          error: true,
          content: err.message || 'AI 助手暂时无法响应，请稍后重试。',
          patches: [],
        };
        list.push(errMsg);
        state.chatBusy = false;
        renderChatMessages({ scrollMode: 'anchor', anchorId: errMsg.id });
      }
    }

    // 当前岗位可用的改写建议（与后端 suggestionsFor 对应：detail.rewrite 优先，否则用 resume 一句建议）
    const suggestionListFor = job => (job?.detail?.rewrite?.length ? job.detail.rewrite : (job?.resume ? [job.resume] : []));
    const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    // rewrite=true：「AI 改写」键——携带全部改写建议重新生成；trim=true：上一版超出 A4 一页后的自动精简
    async function handleGenerateDraft({ rewrite = false, trim = false, silent = false } = {}) {
      if (state.busy) { if (!silent) showToast('正在处理中，请稍候。'); return; }
      const job = currentJob();
      if (!job) { if (!silent) showToast('请先选择一个目标岗位。'); return; }
      const materials = [...state.selectedMaterials];
      if (!materials.length) {
        if (!rewrite && !silent) showToast('请先在左侧勾选至少 1 条已确认的经历素材（或先去经历库确认事实）。');
        return;
      }
      const suggestions = rewrite ? suggestionListFor(job).map((_, idx) => idx) : [];
      state.busy = true;
      if (rewrite) {
        // 进度提示：屏幕中下方的墨绿色提示条（停留到结果返回）
        showToast(trim ? 'AI 正在删减次要内容，把简历压缩到一页 A4…' : '正在按改写建议更新简历…', { sticky: true });
      } else {
        updateStatus(trim ? '正在自动精简简历…' : '正在生成简历…', trim ? '精简中…' : '生成中…', 'info');
        showToast(trim ? 'AI 正在删减次要内容，把简历压缩到一页 A4…' : '正在生成简历，请稍候…', { sticky: true });
      }
      try {
        const result = await api.draftResume({
          job: job.id,
          template: state.templateId,
          materials,
          mode: 'deepseek',
          suggestions,
          ...(trim && { trim: true }),
        });
        state.draft = result;
        state.items = (result.sections || []).flatMap(sec => sec.items || []);
        syncDraftSectionsFromItems();
        captureBaseline(job.id);
        pushDraftHistory(trim ? '精简到一页 A4' : rewrite ? '按建议整份改写' : '生成简历');
        renderPaper({ skipDocx: true });
        renderSuggestions();
        saveDraftForCurrentJob();
        // 等实景 Word 渲染完成并按真实 .docx 分页判断是否超出一页 A4
        const docxRes = await refreshDocxPreview();
        await nextPaint();
        const overflow = state.previewMode === 'docx'
          ? Boolean(docxRes?.overflow)
          : Boolean(paper && paper.scrollHeight > paper.clientHeight + 4);
        updateStatus('简历已生成并保存', '已生成', 'ok');
        if (overflow && !trim) {
          // 不再自动删减内容：保留你的全部原句，只提示超页，由你决定是否精简
          const pages = docxRes?.pageCount || 2;
          showToast(`简历已生成，但当前超出 A4 一页（共 ${pages} 页）。可点击「精简到一页 A4」或直接编辑删减。`, { duration: 6500 });
        } else if (trim) {
          showToast(overflow
            ? '已按你的要求精简，但仍超出 A4 一页，可继续手动删减次要内容。'
            : '已按你的要求精简，简历已压缩到一页 A4 内。', { duration: 6000 });
        } else if (rewrite) {
          showToast('简历已生成，预览已更新。');
        } else {
          showToast('简历已生成，可直接编辑正文、导出 Word 或保存版本。', { duration: 5000 });
        }
      } catch (err) {
        updateStatus('', '生成失败', 'err');
        showToast(err.message || '生成简历失败。');
      } finally {
        state.busy = false;
      }
    }

    async function handleExportDocx() {
      if (state.busy) { showToast('正在处理中，请稍候。'); return; }
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const hasAnyItems = Boolean(state.draft && state.items.length);
      const hasOfficialDraft = Boolean(hasAnyItems && !state.draft.directOnly);
      const exportItems = hasAnyItems ? state.items : buildDirectExportItems(state.resume, state.selectedMaterials);
      if (!exportItems.length) {
        showToast('当前没有可导出的简历正文，请先上传 PDF 或勾选经历素材。');
        return;
      }
      if (hasOfficialDraft && state.draft.profileRevision !== undefined && factReviewedBox && !factReviewedBox.checked) {
        // 导出前必须核对：若右侧栏被收起先展开，再滚动到勾选项并高亮提示
        if (!factReviewedBox.offsetParent && studio.classList.contains('hide-right')) {
          studio.classList.remove('hide-right');
          const rightToggle = $('[data-collapse="right"]');
          if (rightToggle) rightToggle.setAttribute('aria-pressed', 'false');
        }
        const checkLine = factReviewedBox.closest('.check-line');
        try { factReviewedBox.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch {}
        factReviewedBox.focus({ preventScroll: true });
        if (checkLine) {
          checkLine.classList.remove('is-attention');
          void checkLine.offsetWidth;
          checkLine.classList.add('is-attention');
          setTimeout(() => checkLine.classList.remove('is-attention'), 2600);
        }
        // 明确确认后继续导出：避免用户点「导出 Word」只看到提示却不知道要勾选，感觉没反应
        const ok = window.confirm('导出 Word 前请确认已核对简历内容无误。\n\n点击「确定」即视为已核对，并立即导出 Word；点击「取消」可继续修改简历。');
        if (!ok) {
          showToast('已取消导出；修改完成后勾选「我已核对内容无误」或再次点击「导出 Word」确认即可。', { duration: 4200 });
          return;
        }
        factReviewedBox.checked = true;
        writeFactReviewed(factReviewedSig(), true);
      }
      state.busy = true;
      showToast('正在导出 Word…');
      try {
        const payload = {
          template: state.templateId || 'finance-classic',
          name: cleanStr(state.name || '候选人'),
          contact: cleanStr(state.contact || ''),
          target: cleanStr(state.target || ''),
          items: exportItems,
          ...(hasOfficialDraft
            ? {
                ...(state.draft.basicsRevision !== undefined && { basicsRevision: state.draft.basicsRevision }),
                ...(state.draft.profileRevision !== undefined && { profileRevision: state.draft.profileRevision, factReviewAccepted: true }),
              }
            : { directExport: true }),
        };
        const { blob, filename } = await api.exportResume(payload);
        downloadBlob(blob, filename);
        // 自动化测试浏览器（Playwright 驱动）会把下载文件名改成一串字母数字；此时追加说明避免误以为没导出
        const testBrowserHint = navigator.webdriver ? '（自动化测试浏览器下载栏会显示为字母数字文件名，该文件即导出的 Word）' : '';
        showToast(`已导出 Word：${filename}${testBrowserHint}`, { duration: navigator.webdriver ? 8000 : 3200 });
      } catch (err) {
        showToast(err.message || '导出 Word 失败。');
      } finally {
        state.busy = false;
      }
    }

    async function handleSaveVersion() {
      if (state.busy) { showToast('正在处理中，请稍候。'); return; }
      if (state.previewMode === 'edit') readInlineEditsFromPaper();
      const job = currentJob();
      const hasDraft = Boolean(state.draft && !state.draft.directOnly && state.items.length);
      if (hasDraft) {
        // 已生成 AI 草稿：保存为服务端不可变版本快照（服务端校验事实引用并冻结 Word）
        state.busy = true;
        updateStatus('正在保存版本…', '保存中…', 'info');
        try {
          await api.saveResumeVersion({
            name: cleanStr(state.name || ''),
            contact: cleanStr(state.contact || ''),
            target: cleanStr(state.target || job?.title || ''),
            jobId: job?.id || '',
            template: state.templateId || 'finance-classic',
            items: state.items,
            derivedFrom: state.derivedFrom || null,
            requestId: crypto.randomUUID(),
          });
          updateStatus('版本已保存', '已保存版本', 'ok');
          showToast('版本已保存，可前往「简历管理」查看。');
        } catch (err) {
          updateStatus('保存版本失败：' + (err.message || '请重试'), '保存失败', 'err');
          showToast(err.message || '保存版本失败，请重试。');
        } finally {
          state.busy = false;
        }
        return;
      }
      // 尚未生成 AI 定制草稿：仅保存本机素材/对话编辑预览快照
      const sections = (state.draft && state.items.length)
        ? groupItemsIntoSections(state.items)
        : buildPreviewSectionsBeforeDraft();
      const tplName = state.builder?.templates?.find(t => t.id === state.templateId)?.name || '专业单页';
      const now = api.nowTimeLabel();
      const snapshot = {
        id: 'ver-' + Date.now(),
        title: `${job ? job.title : '通用简历'} · ${now.slice(5, 10)}`,
        jobId: job?.id || '',
        company: job?.company || '',
        target: state.target || '未指定岗位',
        templateId: state.templateId,
        templateName: tplName,
        name: state.name || '候选人',
        contact: state.contact || '',
        sections,
        items: null,
        draftMeta: null,
        factsLabel: `素材预览 · ${state.selectedMaterials.size} 项素材`,
        status: 'incomplete',
        statusText: '素材草稿',
        statusCls: 'warn',
        createdAt: now,
        boundApp: '未关联',
        note: '素材预览，仅供查看；如需导出，请先生成简历。',
      };
      api.saveVersion(snapshot);
      showToast('已保存素材预览；如需导出，请先生成简历。');
    }

    async function handleSaveSelection() {
      const job = currentJob();
      if (!job || !state.resume) return;
      const fd = new FormData();
      fd.append('action', 'selection');
      fd.append('revision', state.resume.revision);
      fd.append('job', job.id);
      for (const id of state.selectedMaterials) fd.append('material', id);
      try {
        state.resume = await api.putResumeForm(fd);
        showToast('已保存素材组合。');
      } catch (err) {
        showToast(err.message || '保存素材组合失败。');
      }
    }

    function syncResumeUrl() {
      const params = new URLSearchParams(location.search);
      if (state.selectedJobId) params.set('job', state.selectedJobId); else params.delete('job');
      const qs = params.toString();
      const next = location.pathname + (qs ? '?' + qs : '');
      if (next !== location.pathname + location.search) history.replaceState(null, '', next);
    }

    // Events
    jobSelect?.addEventListener('change', () => {
      // F-07：切换前保留原岗位草稿（含未保存编辑）；只读写本机存储，不产生任何 AI 调用
      if (state.chatStreaming) { cancelChatStream(); state.chatBusy = false; }
      if (state.selectedJobId && state.draft && state.items.length) saveDraftForCurrentJob();
      state.selectedJobId = jobSelect.value;
      state.draft = null;
      state.items = [];
      state.undoStack = [];
      state.baseline = null;
      state.gapAnalysis = null;
      renderJobMeta();
      if (restoreDraftForJob(state.selectedJobId)) {
        renderPaper();
        renderSuggestions();
        updateStatus('已恢复草稿', '已恢复', 'ok');
        showToast('已恢复该岗位最近保存的草稿。');
      } else {
        updateStatus('', '待生成', 'warn');
        showToast('已切换目标岗位，右侧 AI 助手已同步切换岗位上下文。');
      }
      renderChatMessages();
      syncResumeUrl();
    });

    const sampleHref = id => '/api/resume-builder/sample?template=' + encodeURIComponent(id || 'finance-classic');
    templateSelect?.addEventListener('change', () => {
      state.templateId = templateSelect.value;
      if (sampleLink) sampleLink.href = sampleHref(state.templateId);
      applyTemplatePreview();
      pushDraftHistory('切换 Word 模板');
    });

    templateUploadInput?.addEventListener('change', async () => {
      const file = templateUploadInput.files?.[0];
      templateUploadInput.value = '';
      if (!file) return;
      showToast(`正在上传自定义 Word 模板「${file.name}」…`);
      try {
        const res = await api.uploadWordTemplate(file);
        state.builder.templates = res.templates;
        if (templateSelect) {
          templateSelect.innerHTML = res.templates.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
          state.templateId = res.selected || res.templates[0].id;
          templateSelect.value = state.templateId;
          if (sampleLink) sampleLink.href = sampleHref(state.templateId);
          applyTemplatePreview();
        }
        showToast(`Word 模板「${file.name}」已保存并设为当前导出模板！`);
      } catch (err) {
        showToast(err.message || '上传模板失败，请确认是标准 .docx 文件。');
      }
    });

    materialsBox?.addEventListener('change', event => {
      const box = event.target.closest('[data-mat-box]');
      if (!box) return;
      if (box.checked) {
        if (state.selectedMaterials.size >= 12) {
          box.checked = false;
          showToast('最多勾选 12 条素材。');
          return;
        }
        state.selectedMaterials.add(box.value);
      } else {
        state.selectedMaterials.delete(box.value);
      }
      syncProgress();
      if (!state.draft) renderPaper();
    });

    paper?.addEventListener('paste', event => {
      if (!event.target.closest('[contenteditable="true"]')) return;
      event.preventDefault();
      const plain = cleanStr(event.clipboardData?.getData('text/plain') || '');
      if (document.queryCommandSupported?.('insertText')) {
        document.execCommand('insertText', false, plain);
      } else {
        const sel = window.getSelection();
        if (sel?.rangeCount) {
          const range = sel.getRangeAt(0);
          range.deleteContents();
          range.insertNode(document.createTextNode(plain));
          range.collapse(false);
        }
      }
    });

    let inlineDocxTimer;
    paper?.addEventListener('input', () => {
      readInlineEditsFromPaper();
      syncResetButton();
      requestAnimationFrame(syncPaperOverflow);
      if (state.draft) scheduleDraftAutosave();
      clearTimeout(inlineDocxTimer);
      inlineDocxTimer = setTimeout(() => {
        if (state.previewMode === 'docx') refreshDocxPreview();
      }, 650);
      clearTimeout(draftHistoryTimer);
      draftHistoryTimer = setTimeout(() => { pushDraftHistory('直接编辑'); }, 2500);
    });
    window.addEventListener('resize', () => requestAnimationFrame(syncPaperOverflow));

    chatForm?.addEventListener('submit', event => {
      event.preventDefault();
      handleSendChat();
    });
    // 中文输入法组词期间按 Enter 只应确认候选词，不能误发送：
    // 部分浏览器（macOS Chrome/Safari 等）确认候选词的 Enter 在 keydown 时 isComposing 已为 false，
    // 故同时跟踪 composition 状态 + keyCode 229，并在 compositionend 后短时间窗口内拦截 Enter 发送。
    let chatComposing = false;
    let chatCompositionEndedAt = 0;
    chatInput?.addEventListener('compositionstart', () => { chatComposing = true; });
    chatInput?.addEventListener('compositionend', () => {
      chatComposing = false;
      chatCompositionEndedAt = performance.now();
    });
    chatInput?.addEventListener('keydown', event => {
      if (event.key !== 'Enter' || event.shiftKey) return;
      const composing = Boolean(event.isComposing || event.keyCode === 229 || chatComposing);
      const justEndedComposition = performance.now() - chatCompositionEndedAt < 120;
      if (composing || justEndedComposition) return; // 交给输入法确认候选词，不发送
      event.preventDefault();
      handleSendChat();
    });

    pdfInput?.addEventListener('change', async () => {
      const file = pdfInput.files?.[0];
      pdfInput.value = '';
      if (!file || !state.resume) return;
      showToast(`正在解析「${file.name}」…`);
      updateStatus('正在解析简历…', '解析中', 'info');
      const fd = new FormData();
      fd.append('action', 'resume');
      fd.append('revision', state.resume.revision);
      fd.append('summary', state.resume.summary || '');
      fd.append('file', file);
      try {
        state.resume = await api.putResumeForm(fd);
        renderPdfStatus();
        if (window.ProjectMaterials?.readResumeSnapshot && state.resume.file) {
          const snapshot = await window.ProjectMaterials.readResumeSnapshot(file);
          snapshot.updateSummary = true;
          const syncFd = new FormData();
          syncFd.append('action', 'sync-resume');
          syncFd.append('revision', state.resume.revision);
          syncFd.append('fileUpdated', state.resume.file.updated);
          syncFd.append('force', 'true');
          syncFd.append('snapshot', JSON.stringify(snapshot));
          state.resume = await api.putResumeForm(syncFd);
          state.name = cleanStr(state.resume.basics?.name || state.name);
          state.contact = cleanStr(state.resume.basics?.contact || state.contact);
          renderJobMeta();
          renderPaper();
          const sync = state.resume.resumeSync;
          updateStatus('简历已同步', '已同步', 'ok');
          showToast(`「${file.name}」已解析，同步了基本信息与 ${sync?.detected || 0} 段经历。`);
        } else {
          updateStatus('简历已上传', '已上传', 'ok');
          showToast(`简历「${file.name}」已保存。`);
        }
      } catch (err) {
        updateStatus('上传或解析失败', '失败', 'err');
        showToast(err.message || '上传简历失败，请确认是有效的 PDF 或 .docx 文件。');
      }
    });

    document.addEventListener('click', async event => {
      const modeBtn = event.target.closest('[data-preview-mode]');
      if (modeBtn) {
        setPreviewMode(modeBtn.dataset.previewMode);
        return;
      }
      const tabBtn = event.target.closest('[data-assist-tab]');
      if (tabBtn) {
        setAssistTab(tabBtn.dataset.assistTab);
        return;
      }
      const quickChip = event.target.closest('[data-quick-prompt]');
      if (quickChip) {
        // 已在一页 A4 内时「精简到一页」无需请求 AI，避免对一页简历做无意义压缩
        if (quickChip.dataset.quickAction === 'trim' && !state.docxOverflow && (state.docxPageCount || 1) <= 1) {
          showToast('当前简历已在一页 A4 内，无需再精简；如想压缩某段内容，可直接告诉 AI 要精简哪个条目。');
          return;
        }
        handleSendChat(quickChip.dataset.quickPrompt);
        return;
      }
      if (event.target.closest('[data-apply-all-pending]')) { handleApplyAllPending(); return; }
      const applyBtn = event.target.closest('[data-apply-patch]');
      if (applyBtn) {
        const [msgId, idxStr] = applyBtn.dataset.applyPatch.split(':');
        handleApplyPatch(msgId, Number(idxStr));
        return;
      }
      const applyAllBtn = event.target.closest('[data-apply-all]');
      if (applyAllBtn) {
        handleApplyAllPatches(applyAllBtn.dataset.applyAll);
        return;
      }
      if (event.target.closest('[data-action="toggle-draft-history"]')) {
        openDraftHistoryModal();
        return;
      }
      if (event.target.closest('[data-action="close-draft-history"]')) {
        closeDraftHistoryModal();
        return;
      }
      const rollbackBtn = event.target.closest('[data-rollback-draft]');
      if (rollbackBtn) {
        handleRollbackDraft(rollbackBtn.dataset.rollbackDraft);
        return;
      }
      if (event.target.closest('[data-action="reset-edits"]')) {
        handleResetEdits();
        return;
      }
      if (event.target.closest('[data-action="analyze-gaps"]')) {
        handleAnalyzeGaps();
        return;
      }
      if (event.target.closest('[data-action="apply-gaps"]')) {
        handleApplySelectedGaps();
        return;
      }
      if (event.target.closest('[data-action="undo-patch"]')) {
        handleUndoPatch();
        return;
      }
      if (event.target.closest('[data-action="clear-chat"]')) {
        if (state.chatStreaming) { cancelChatStream(); state.chatBusy = false; }
        state.chatByJob[chatJobKey()] = [];
        persistChatHistoryToSession();
        renderChatMessages();
        showToast('已清空当前岗位的对话记录。');
        return;
      }
      const tipMore = event.target.closest('[data-tip-more]');
      if (tipMore) {
        const key = tipMore.dataset.tipMore;
        if (state.expandedTipGroups.has(key)) state.expandedTipGroups.delete(key);
        else state.expandedTipGroups.add(key);
        renderSuggestions();
        return;
      }
      const citeMore = event.target.closest('[data-cite-more]');
      if (citeMore) {
        const key = citeMore.dataset.citeMore;
        if (expandedCitations.has(key)) expandedCitations.delete(key);
        else expandedCitations.add(key);
        renderCitations();
        return;
      }
      if (event.target.closest('[data-action="generate-draft"]')) { handleGenerateDraft(); return; }
      if (event.target.closest('[data-action="ai-rewrite"]')) { handleGenerateDraft({ rewrite: true }); return; }
      if (event.target.closest('[data-action="export-docx"]')) { handleExportDocx(); return; }
      if (event.target.closest('[data-action="save-version"]')) { handleSaveVersion(); return; }
      if (event.target.closest('[data-action="save-selection"]')) { handleSaveSelection(); return; }
      if (event.target.closest('[data-action="upload-pdf"]')) { pdfInput?.click(); return; }
      if (event.target.closest('[data-action="delete-resume-file"]')) {
        if (!state.resume?.file) return;
        if (!confirm(`确定删除已上传的简历文件「${state.resume.file.name}」吗？（如需同时清空所有经历、版本和收藏，请到「我的账号」清空数据）`)) return;
        try {
          state.resume = await api.deleteResumeFile(state.resume.revision, true);
          state.name = '';
          state.contact = '';
          state.draft = null;
          state.items = [];
          renderPdfStatus();
          renderPaper();
          updateStatus('已删除简历', '已删除', 'warn');
          showToast('已删除已上传的简历文件及摘要。');
        } catch (err) {
          showToast(err.message || '删除简历失败。');
        }
        return;
      }
      if (event.target.closest('[data-action="reset-device"]')) {
        if (!confirm('确定要清空全部数据吗？\n\n将删除已上传简历、经历库、简历版本、申请记录、收藏、草稿版本与 AI 对话记录，操作不可恢复。')) return;
        showToast('正在清空数据…');
        try {
          await api.resetDevice();
          showToast('已清空，即将刷新…');
          setTimeout(() => location.reload(), 400);
        } catch (err) {
          showToast(err.message || '清空失败。');
        }
        return;
      }
      if (event.target.closest('[data-action="upload-template"]')) { templateUploadInput?.click(); return; }
      if (event.target.closest('[data-action="toggle-key-form"]')) {
        if (dsForm) dsForm.hidden = !dsForm.hidden;
        if (dsForm && !dsForm.hidden) dsInput?.focus();
        return;
      }
      if (event.target.closest('[data-action="save-key"]')) {
        const key = dsInput?.value.trim();
        if (!key) { showToast('请输入 DeepSeek API Key'); return; }
        showToast('正在验证并保存 DeepSeek Key…');
        try {
          const res = await api.saveDeepSeekKey(key);
          state.builder.deepseek = res.deepseek;
          dsInput.value = '';
          renderDeepSeekBadge();
          showToast('DeepSeek API Key 已验证并保存！');
        } catch (err) {
          showToast(err.message || '保存 Key 失败。');
        }
        return;
      }
      const collapse = event.target.closest('[data-collapse]');
      if (collapse) {
        const side = collapse.dataset.collapse;
        const on = studio.classList.toggle(side === 'left' ? 'hide-left' : 'hide-right');
        collapse.setAttribute('aria-pressed', String(on));
      }
    });

    // 初始化加载真实数据
    (async () => {
      updateStatus('正在加载…', '加载中', 'info');
      try {
        await api.ready;
        const [feed, resume, builder] = await Promise.all([
          api.getJobs(), api.getResume(), api.getBuilder(),
        ]);
        // 岗位按搜索相关度排序（无相关度字段时保持原顺序）
        state.jobs = (feed.jobs || []).slice().sort((a, b) => (Number(b.relevance) || 0) - (Number(a.relevance) || 0));
        state.resume = resume;
        state.builder = builder;
        state.name = resume.basics?.name || '';
        state.contact = resume.basics?.contact || '';

        if (templateSelect && builder.templates?.length) {
          templateSelect.innerHTML = builder.templates.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
          const customTpl = builder.templates.filter(t => !t.builtin).at(-1);
          const preferred = customTpl || builder.templates.find(t => t.id === 'finance-classic') || builder.templates[0];
          state.templateId = preferred.id;
          templateSelect.value = state.templateId;
          if (sampleLink) sampleLink.href = sampleHref(state.templateId);
        }
        renderDeepSeekBadge();
        renderPdfStatus();

        if (jobSelect) {
          jobSelect.innerHTML = state.jobs.length
            ? state.jobs.map(j => `<option value="${esc(j.id)}">${esc(j.company)} · ${esc(j.title)}</option>`).join('')
            : '<option value="">暂无岗位</option>';
        }

        const params = new URLSearchParams(location.search);
        const paramJob = params.get('job');
        const paramVer = params.get('version');

        if (paramVer) {
          const savedVer = api.readVersions().find(v => v.id === paramVer);
          if (savedVer) {
            state.selectedJobId = state.jobs.some(j => j.id === savedVer.jobId) ? savedVer.jobId : (state.jobs[0]?.id || '');
            if (jobSelect) jobSelect.value = state.selectedJobId;
            renderJobMeta();
            state.name = savedVer.name || state.name;
            state.contact = savedVer.contact || state.contact;
            state.target = savedVer.target || state.target;
            if (savedVer.templateId && templateSelect) {
              state.templateId = savedVer.templateId;
              templateSelect.value = savedVer.templateId;
              if (sampleLink) sampleLink.href = sampleHref(state.templateId);
            }
            if (savedVer.items?.length) {
              state.items = JSON.parse(JSON.stringify(savedVer.items));
              state.draft = {
                sections: groupItemsIntoSections(state.items),
                profileRevision: savedVer.draftMeta?.profileRevision,
                basicsRevision: savedVer.draftMeta?.basicsRevision,
              };
              captureBaseline(state.selectedJobId);
              pushDraftHistory('载入历史版本');
            }
            loadChatHistoryFromSession();
            renderPaper();
            renderChatMessages();
            updateStatus(`已载入版本「${savedVer.title}」`, '已载入', 'ok');
            return;
          }
        }

        state.selectedJobId = (paramJob && state.jobs.some(j => j.id === paramJob)) ? paramJob : (state.jobs[0]?.id || '');
        if (jobSelect) jobSelect.value = state.selectedJobId;
        loadChatHistoryFromSession();
        renderJobMeta();
        // F-06：进入页面时恢复该岗位最近的自动保存草稿；无草稿则直接显示导出级 Word 实景预览
        if (restoreDraftForJob(state.selectedJobId)) {
          renderPaper();
          renderSuggestions();
          updateStatus('已恢复草稿', '已恢复', 'ok');
        } else {
          updateStatus('', '实景预览', 'ok');
        }
        renderChatMessages();
        if (paramJob) syncResumeUrl();
      } catch (err) {
        updateStatus('加载失败', '加载失败', 'err');
        if (paper) paper.innerHTML = '<div class="paper-empty"><strong>加载失败</strong><p>请刷新重试。</p></div>';
        showToast(err.message || '加载失败，请刷新重试。');
      }
    })();
  }

  /* =========================================================
     04 · 简历管理（真实当前后台简历 + 本机版本快照管理）
     ========================================================= */
  function initVersions() {
    const wall = $('[data-version-wall]');
    if (!wall) return;

    const stage = $('.exhibit-stage');
    const stageDoc = $('[data-exhibit-doc]');
    const search = $('[data-version-search]');
    const countEl = $('[data-version-count]');
    const dialog = $('[data-compare-dialog]');
    const dialogBody = $('[data-dialog-body]');
    const dialogDiff = $('[data-dialog-diff] ul');
    const dock = $('[data-compare-dock]');
    const dockCount = $('[data-dock-count]');
    const runBtn = $('[data-compare-run]');
    const pdfBtn = $('[data-download-pdf]');
    const deleteBtn = $('[data-vm-delete]');
    const wallAll = $('[data-wall-all]');
    const wallBatchDelete = $('[data-wall-batch-delete]');
    const wallSelected = $('[data-wall-selected]');
    const wallSortSelect = $('[data-wall-sort]');
    const exhibitEl = $('.exhibit');
    const wallHeadEl = $('.version-wall-head');
    const versionsBarEl = $('.versions-bar');
    const versionsEmptyEl = $('[data-versions-empty]');

    const meta = {
      tag: $('[data-exhibit-tag]'), title: $('[data-vm-title]'), sub: $('[data-vm-sub]'),
      status: $('[data-vm-status]'), target: $('[data-vm-target]'), template: $('[data-vm-template]'),
      facts: $('[data-vm-facts]'), app: $('[data-vm-app]'), note: $('[data-vm-note]'),
      created: $('[data-vm-created]'), used: $('[data-vm-used]'),
      editLink: $('[data-vm-edit-link]'),
    };

    let allVersions = [];
    let backendResume = null;
    let activeStatus = 'all';
    let currentId = '';
    const picked = [];
    let loadingVersions = false;
    let wallSort = 'time';
    let visibleVersions = [];
    const checkedVersions = new Set();

    function fmtVersionTime(iso) {
      if (!iso) return '—';
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return String(iso).slice(0, 16).replace('T', ' ');
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    /* 服务端版本对象 → 版本库卡片结构（列表接口不含正文，观展时按需拉详情）。 */
    function mapServerVersion(v) {
      const targetText = v.jobCompany || v.jobTitle
        ? [v.jobCompany, v.jobTitle].filter(Boolean).join(' · ')
        : (v.target || '通用简历');
      return {
        id: v.versionId,
        isServerVersion: true,
        serverVersionId: v.versionId,
        title: `${v.jobTitle || v.target || '通用简历'} · ${fmtVersionTime(v.createdAt).slice(5, 10)}`,
        jobId: v.jobId || '',
        company: v.jobCompany || '',
        jobCompany: v.jobCompany || '',
        jobTitle: v.jobTitle || '',
        target: v.target || targetText,
        templateId: v.templateId,
        templateName: v.templateName,
        name: v.name,
        contact: v.contact || '',
        sections: (Array.isArray(v.preview) ? v.preview : []).map(section => ({
          title: section.title,
          items: (section.items || []).map(item => typeof item === 'string'
            ? { title: item, role: '', period: '', bullets: [] }
            : { title: item?.title || '', role: item?.role || '', period: item?.period || '', bullets: Array.isArray(item?.bullets) ? item.bullets : [] }),
        })),
        items: null,
        sectionsLoaded: false,
        factsLabel: `保存时的经历库${v.derivedFrom ? ' · 复制自历史版本' : ''}`,
        status: 'generated',
        statusText: '已生成',
        statusCls: 'ok',
        createdAt: fmtVersionTime(v.createdAt),
        boundApp: targetText || '未关联',
        note: '版本保存后，后续经历更新不会改动它。',
        checksum: v.docxChecksum || '',
      };
    }

    async function loadServerVersionSections(v) {
      if (!v?.isServerVersion || v.sectionsLoaded) return v;
      const data = await api.getResumeVersion(v.id);
      const detail = data.version || {};
      v.sections = detail.sections || [];
      if (detail.contact) v.contact = detail.contact;
      v.factsSnapshot = detail.factsSnapshot || [];
      v.factStatus = data.factStatus || [];
      v.factsMissing = data.factsMissing || 0;
      v.factsChanged = data.factsChanged || 0;
      v.sectionsLoaded = true;
      v.factsLabel = `保存时的经历库${detail.derivedFrom ? ' · 复制自历史版本' : ''} · ${detail.templateName || v.templateName}`;
      if (v.factsMissing) v.note = '该版本引用的部分事实已不存在，导出内容保持当时版本。';
      else if (v.factsChanged) v.note = '该版本引用的部分事实已更新，导出内容保持当时版本。';
      return v;
    }

    function buildBackendCurrentCard(res) {
      const basics = res.basics || {};
      const sections = [];
      if (basics.education?.length) {
        sections.push({
          title: '教育背景',
          items: basics.education.map(ed => ({
            title: cleanStr(ed.school), role: '', period: cleanStr(ed.period || ''),
            bullets: cleanBulletLines(String(ed.details || '').replace(/\s*·\s*/g, '\n')),
          })),
        });
      }
      if (res.materials?.length) {
        const groups = [
          ['实习经历', m => m.category === '实习与工作'],
          ['项目经历', m => m.category === '项目经历' || m.category === '科研与竞赛'],
          ['比赛经历', m => m.category === '比赛经历'],
        ];
        for (const [secTitle, pred] of groups) {
          const list = res.materials.filter(pred);
          if (list.length) {
            sections.push({
              title: secTitle,
              items: list.map(m => ({
                title: cleanStr(m.title), role: cleanStr(m.tags || ''), period: '',
                bullets: [...cleanBulletLines(m.text), ...cleanBulletLines(m.result)],
              })),
            });
          }
        }
      }
      if (basics.campus?.length) {
        sections.push({ title: '校园经历', items: [{ title: '校园与学生工作', role: '', period: '', bullets: basics.campus.flatMap(cleanBulletLines) }] });
      }
      if (basics.skills?.length) {
        sections.push({ title: '其他信息', items: [{ title: '技能与证书', role: '', period: '', bullets: basics.skills.flatMap(cleanBulletLines) }] });
      }
      return {
        id: 'backend-current',
        isBackendBase: true,
        title: res.file ? `已上传简历 · ${res.file.name}` : '当前基础简历',
        target: '通用基础简历',
        templateName: res.file ? `PDF 原件 (${Math.round(res.file.size / 1024)} KB)` : '基础信息汇总',
        name: basics.name || '未填写姓名',
        contact: basics.contact || '',
        sections,
        factsLabel: `经历素材 ${res.materials?.length || 0} 条`,
        status: 'generated',
        statusText: res.file ? '已上传 PDF' : '基础简历',
        statusCls: 'ok',
        createdAt: res.file?.updated ? res.file.updated.slice(0, 16).replace('T', ' ') : (res.summaryUpdated?.slice(0, 16).replace('T', ' ') || '实时读取'),
        boundApp: '基础简历',
        note: res.file
          ? '这是你上传的简历文件及解析出的内容；可在「AI 简历」里针对具体岗位生成并保存版本。'
          : '当前基础简历由经历库与简历基本信息实时汇总；在「AI 简历」里选岗位生成并保存后，会在这里留下一个版本。',
      };
    }

    function hasBaseContent(res) {
      if (!res) return false;
      if (res.file) return true;
      const basics = res.basics || {};
      if (String(basics.name || '').trim() || String(basics.contact || '').trim()) return true;
      if ((basics.education || []).length || (basics.campus || []).length || (basics.skills || []).length) return true;
      if (String(res.summary || '').trim()) return true;
      return (res.materials || []).length > 0;
    }

    function syncStats() {
      const realSnaps = allVersions.filter(v => !v.isBackendBase);
      const usedCount = realSnaps.filter(v => v.status === 'used').length;
      const setStat = (sel, n) => { const el = $(sel); if (el) el.textContent = String(n).padStart(2, '0'); };
      setStat('[data-stat-total]', allVersions.length);
      setStat('[data-stat-used]', usedCount);
      setStat('[data-stat-materials]', backendResume?.materials?.length || 0);
      const tabCounts = {
        all: allVersions.length,
        used: allVersions.filter(v => v.status === 'used').length,
        generated: allVersions.filter(v => v.status === 'generated').length,
        incomplete: allVersions.filter(v => v.status === 'incomplete').length,
      };
      $$('[data-version-filter]').forEach(tab => {
        const span = $('.count', tab);
        if (span) span.textContent = tabCounts[tab.dataset.versionFilter] ?? 0;
      });
    }

    async function openVersion(id, scroll = false) {
      const v = allVersions.find(item => item.id === id);
      if (!v) return;
      currentId = id;
      if (v.isServerVersion && !v.sectionsLoaded) {
        stageDoc.innerHTML = '<p class="ws-empty">正在加载版本…</p>';
        try {
          await loadServerVersionSections(v);
        } catch (err) {
          stageDoc.innerHTML = `<p class="ws-empty">版本详情加载失败：${esc(err.message || '请稍后重试')}</p>`;
          return;
        }
        renderWall();
      }
      stageDoc.innerHTML = renderDocPageHtml({
        name: v.name, contact: v.contact, target: v.target, sections: v.sections,
        note: v.isBackendBase ? '基础简历' : `保存于 ${v.createdAt}`,
      });
      $$('.v-card', wall).forEach(card => {
        if (card.dataset.version === id) card.setAttribute('aria-current', 'true');
        else card.removeAttribute('aria-current');
      });
      if (meta.tag) meta.tag.textContent = v.isBackendBase ? '基础简历' : '已保存版本';
      if (meta.title) meta.title.textContent = v.title;
      if (meta.sub) meta.sub.textContent = `${v.target} · ${v.createdAt}`;
      if (meta.status) { meta.status.textContent = v.statusText; meta.status.className = 'chip ' + v.statusCls; }
      if (meta.target) meta.target.textContent = v.target;
      if (meta.template) meta.template.textContent = v.templateName;
      if (meta.facts) meta.facts.textContent = v.factsLabel;
      if (meta.app) meta.app.textContent = v.boundApp || '未关联';
      if (meta.note) meta.note.textContent = v.note;
      if (meta.created) meta.created.textContent = v.createdAt;
      if (meta.used) meta.used.textContent = v.boundApp || '未关联';
      if (meta.editLink) meta.editLink.href = v.isBackendBase ? 'resume.html' : `resume.html?version=${encodeURIComponent(v.id)}`;
      if (deleteBtn) deleteBtn.hidden = false;
      if (scroll && stage) {
        const top = stage.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
    }

    function syncDock() {
      dock.classList.toggle('is-visible', picked.length > 0);
      document.body.classList.toggle('compare-active', picked.length > 0);
      dock.setAttribute('aria-hidden', String(picked.length === 0));
      dockCount.textContent = `已选 ${picked.length} / 2`;
      runBtn.disabled = picked.length !== 2;
      $$('[data-pick]', wall).forEach(btn => {
        const on = picked.includes(btn.dataset.pick);
        btn.setAttribute('aria-pressed', String(on));
        btn.textContent = on ? '已选' : '比较';
        btn.closest('.v-card')?.classList.toggle('is-picked', on);
      });
    }

    function versionTime(v) {
      const t = Date.parse(String(v.createdAt || '').replace(' ', 'T'));
      return Number.isNaN(t) ? Number.MAX_SAFE_INTEGER : t;
    }
    const roleKey = v => (v.target || (v.jobTitle ? [v.jobCompany, v.jobTitle].filter(Boolean).join(' · ') : '') || '未指定岗位').trim();
    // 展台默认展示刚刚制作并保存的最新版本；还没有任何版本时才退回基础简历
    function defaultShowcaseId() {
      const real = allVersions
        .map((v, index) => ({ v, index, time: v.isBackendBase ? -1 : versionTime(v) }))
        .filter(entry => !entry.v.isBackendBase)
        .sort((a, b) => b.time - a.time || a.index - b.index);
      return (real[0]?.v || allVersions[0])?.id || '';
    }
    function sortVersions(list) {
      if (wallSort !== 'role') return [...list].sort((a, b) => versionTime(b) - versionTime(a));
      const groups = new Map();
      for (const v of list) {
        const key = roleKey(v).toLowerCase();
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(v);
      }
      return [...groups.values()]
        .map(items => ({ items: items.sort((a, b) => versionTime(b) - versionTime(a)), latest: Math.max(...items.map(versionTime)) }))
        .sort((a, b) => b.latest - a.latest || roleKey(a.items[0]).localeCompare(roleKey(b.items[0]), 'zh'))
        .flatMap(group => group.items);
    }
    const deleteConfirmText = v => v.isBackendBase
      ? '确定删除当前基础简历吗？将删除已上传的简历文件与提取的摘要/基础信息，已保存的版本不受影响。'
      : `确定删除简历版本「${v.title}」吗？删除后不可恢复。`;
    async function removeVersion(v) {
      if (v.isBackendBase) {
        if (!backendResume) return;
        backendResume = await api.deleteResumeFile(backendResume.revision, true);
        if (pdfBtn) pdfBtn.hidden = !backendResume.file;
        return;
      }
      if (v.isServerVersion) { await api.deleteResumeVersion(v.id); return; }
      api.deleteVersion(v.id);
    }
    async function deleteVersions(ids) {
      const failed = [];
      for (const id of ids) {
        const v = allVersions.find(item => item.id === id);
        if (!v) continue;
        try { await removeVersion(v); } catch (err) { failed.push(err.message || '删除失败'); }
      }
      ids.forEach(id => checkedVersions.delete(id));
      await reloadVersions();
      return failed;
    }
    function syncWallTools() {
      const count = checkedVersions.size;
      if (wallSelected) wallSelected.textContent = String(count);
      if (wallBatchDelete) wallBatchDelete.disabled = count === 0;
      if (wallAll) {
        const ids = visibleVersions.map(v => v.id);
        const pickedCount = ids.filter(id => checkedVersions.has(id)).length;
        wallAll.checked = ids.length > 0 && pickedCount === ids.length;
        wallAll.indeterminate = pickedCount > 0 && pickedCount < ids.length;
      }
    }

    // 版本陈列缩略图：用该版本的真实简历内容（姓名/联系方式/目标岗位/章节/条目/要点）渲染
    function miniResumeHtml(v) {
      const contact = cleanStr(v.contact || '').slice(0, 80);
      const sections = (v.sections || []).slice(0, 6).map(sec => {
        const items = (sec.items || []).slice(0, 6).map(item => {
          const obj = typeof item === 'string' ? { title: item, role: '', period: '', bullets: [] } : (item || {});
          const itemTitle = cleanStr(obj.title || '');
          const meta = [cleanStr(obj.role || ''), cleanStr(obj.period || '')].filter(Boolean).join(' · ');
          const bullets = (obj.bullets || []).map(line => cleanStr(String(line))).filter(Boolean).slice(0, 3);
          if (!itemTitle && !bullets.length) return '';
          return `<div class="mini-item"><div class="mini-work"><b>${esc(itemTitle)}</b>${meta ? `<span>${esc(meta)}</span>` : ''}</div>${bullets.length ? `<ul>${bullets.map(line => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}</div>`;
        }).join('');
        return items ? `<h4>${esc(cleanStr(sec.title || ''))}</h4>${items}` : '';
      }).join('');
      return `
        <div class="doc-mini" aria-hidden="true">
          <div class="mini-name"><b>${esc(cleanStr(v.name || '未填写姓名'))}</b>${contact ? `<span>${esc(contact)}</span>` : ''}</div>
          ${v.target ? `<p class="mini-role">目标岗位：${esc(cleanStr(v.target))}</p>` : ''}
          ${sections || '<p class="mini-empty">暂无正文预览</p>'}
        </div>`;
    }

    function renderWall() {
      const q = (search?.value || '').trim().toLowerCase();
      visibleVersions = sortVersions(allVersions.filter(v => {
        const stOk = activeStatus === 'all' || v.status === activeStatus;
        const textOk = !q || [v.title, v.target, v.templateName, v.boundApp].join(' ').toLowerCase().includes(q);
        return stOk && textOk;
      }));
      if (countEl) countEl.textContent = `${visibleVersions.length} 个版本`;
      if (!visibleVersions.length) {
        wall.innerHTML = '<p class="ws-empty" style="grid-column:1/-1">没有匹配的版本。去 <a href="resume.html" style="text-decoration:underline">AI 简历</a> 生成并保存一个新版本试试。</p>';
        syncWallTools();
        return;
      }
      wall.innerHTML = visibleVersions.map(v => {
        const checked = checkedVersions.has(v.id);
        return `
          <article class="v-card${picked.includes(v.id) ? ' is-picked' : ''}" data-version="${esc(v.id)}" data-status="${esc(v.status)}" ${v.id === currentId ? 'aria-current="true"' : ''}>
            <div class="v-thumb">
              <label class="v-check" title="勾选后可批量删除"><input type="checkbox" data-wall-check="${esc(v.id)}" aria-label="选择版本：${esc(v.title)}" ${checked ? 'checked' : ''}></label>
              ${miniResumeHtml(v)}
            </div>
            <div class="v-body">
              <div class="v-foot" style="justify-content:flex-start">
                <span class="chip ${esc(v.statusCls)}">${esc(v.statusText)}</span>
                <span class="chip">${v.isBackendBase ? '基础简历' : v.isLocalVersion ? '本地版本' : esc(v.boundApp && v.boundApp !== '未绑定投递' ? v.boundApp : '未关联')}</span>
              </div>
              <h3>${esc(v.title)}</h3>
              <p>${esc(v.target)} · ${esc(v.createdAt)}</p>
              <div class="v-foot">
                <button class="mini-btn" type="button" data-open="${esc(v.id)}">展台查看</button>
                <button class="v-del" type="button" data-vdel="${esc(v.id)}">删除</button>
                <button class="pick" type="button" data-pick="${esc(v.id)}" aria-pressed="${picked.includes(v.id)}">${picked.includes(v.id) ? '已选' : '比较'}</button>
              </div>
            </div>
          </article>`;
      }).join('');
      syncDock();
      syncWallTools();
    }

    async function reloadVersions() {
      if (loadingVersions) return;
      loadingVersions = true;
      let serverVersions = [];
      let loadError = '';
      try {
        const data = await api.listResumeVersions();
        serverVersions = (data.versions || []).map(mapServerVersion);
      } catch (err) {
        loadError = err.message || '版本列表加载失败';
      }
      // 本机旧数据（未登录时期的浏览器快照）继续只读展示，标注「本机」，不静默删除。
      const localSnaps = api.readVersions().map(v => ({ ...v, isLocalVersion: true }));
      const baseCard = backendResume && hasBaseContent(backendResume) ? buildBackendCurrentCard(backendResume) : null;
      allVersions = [
        ...(baseCard ? [baseCard] : []),
        ...serverVersions,
        ...localSnaps,
      ];
      loadingVersions = false;
      for (let i = picked.length - 1; i >= 0; i--) {
        if (!allVersions.some(v => v.id === picked[i])) picked.splice(i, 1);
      }
      for (const id of [...checkedVersions]) {
        if (!allVersions.some(v => v.id === id)) checkedVersions.delete(id);
      }
      syncStats();
      const isEmpty = allVersions.length === 0;
      if (!allVersions.some(v => v.id === currentId)) currentId = defaultShowcaseId();
      if (exhibitEl) exhibitEl.hidden = isEmpty;
      if (wallHeadEl) wallHeadEl.hidden = isEmpty;
      if (versionsBarEl) versionsBarEl.hidden = isEmpty;
      if (versionsEmptyEl) versionsEmptyEl.hidden = !isEmpty;
      renderWall();
      wall.hidden = isEmpty;
      if (currentId) openVersion(currentId);
      if (loadError) showToast('版本加载失败：' + loadError);
    }

    wall.addEventListener('click', async event => {
      const openBtn = event.target.closest('[data-open]');
      if (openBtn) { openVersion(openBtn.dataset.open, true); return; }
      const delCardBtn = event.target.closest('[data-vdel]');
      if (delCardBtn) {
        const v = allVersions.find(item => item.id === delCardBtn.dataset.vdel);
        if (!v || !confirm(deleteConfirmText(v))) return;
        const failed = await deleteVersions([v.id]);
        showToast(failed.length ? '删除失败：' + failed[0] : '已删除该版本。');
        return;
      }
      const pickBtn = event.target.closest('[data-pick]');
      if (pickBtn) {
        const id = pickBtn.dataset.pick;
        const idx = picked.indexOf(id);
        if (idx >= 0) picked.splice(idx, 1);
        else {
          if (picked.length >= 2) { showToast('最多同时比较两个版本，请先取消一个。'); return; }
          picked.push(id);
        }
        syncDock();
      }
    });
    wall.addEventListener('change', event => {
      const box = event.target.closest('[data-wall-check]');
      if (!box) return;
      if (box.checked) checkedVersions.add(box.dataset.wallCheck);
      else checkedVersions.delete(box.dataset.wallCheck);
      syncWallTools();
    });
    wallAll?.addEventListener('change', () => {
      if (wallAll.checked) visibleVersions.forEach(v => checkedVersions.add(v.id));
      else visibleVersions.forEach(v => checkedVersions.delete(v.id));
      renderWall();
    });
    wallSortSelect?.addEventListener('change', () => {
      wallSort = wallSortSelect.value === 'role' ? 'role' : 'time';
      renderWall();
    });
    wallBatchDelete?.addEventListener('click', async () => {
      const ids = [...checkedVersions].filter(id => allVersions.some(v => v.id === id));
      if (!ids.length) return;
      if (!confirm(`确定删除所选的 ${ids.length} 个版本吗？删除后不可恢复。`)) return;
      wallBatchDelete.disabled = true;
      const failed = await deleteVersions(ids);
      showToast(failed.length ? '部分版本删除失败：' + failed[0] : `已删除 ${ids.length} 个版本。`);
    });

    $$('[data-version-filter]').forEach(tab => {
      tab.addEventListener('click', () => {
        $('[data-version-filter][aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        tab.setAttribute('aria-pressed', 'true');
        activeStatus = tab.dataset.versionFilter || 'all';
        renderWall();
      });
    });
    search?.addEventListener('input', renderWall);

    $('[data-vm-copy]')?.addEventListener('click', async () => {
      const v = allVersions.find(item => item.id === currentId);
      if (!v) return;
      if (v.isServerVersion) {
        // 服务端版本不可变：读取详情后以 derivedFrom 保存为新版本
        try {
          await loadServerVersionSections(v);
          const items = (v.sections || []).flatMap(sec => sec.items || []);
          if (!items.length) { showToast('该版本没有可复制的正文。'); return; }
          const contact = cleanStr(backendResume?.basics?.contact || '');
          if (!contact) {
            showToast('缺少联系方式，无法复制为新版本。请先在「AI 简历」页完善基础信息。');
            return;
          }
          await api.saveResumeVersion({
            name: cleanStr(v.name || ''),
            contact,
            target: cleanStr(v.target || ''),
            jobId: v.jobId || '',
            template: v.templateId || 'finance-classic',
            items,
            derivedFrom: v.id,
            requestId: crypto.randomUUID(),
          });
          await reloadVersions();
          showToast('已复制为新版本。');
        } catch (err) {
          showToast(err.message || '复制版本失败。');
        }
        return;
      }
      const copy = {
        ...JSON.parse(JSON.stringify(v)),
        id: 'ver-' + Date.now(),
        isBackendBase: false,
        title: v.title + '（副本）',
        createdAt: api.nowTimeLabel(),
        status: v.items?.length ? 'generated' : 'incomplete',
        statusText: v.items?.length ? '已复制' : '草稿副本',
        statusCls: 'info',
        boundApp: '未关联',
      };
      api.saveVersion(copy);
      currentId = copy.id;
      reloadVersions();
      showToast('已复制为新版本。');
    });

    $('[data-vm-export]')?.addEventListener('click', async () => {
      const v = allVersions.find(item => item.id === currentId);
      if (!v) return;
      if (v.isServerVersion) {
        showToast('正在下载 Word 文件…');
        try {
          const { blob, filename } = await api.exportResumeVersion(v.id);
          downloadBlob(blob, filename);
          showToast(`已下载 Word：${filename}`);
        } catch (err) {
          showToast(err.message || '下载版本文件失败。');
        }
        return;
      }
      const isAiSnap = !v.isBackendBase && Boolean(v.items?.length);
      const exportItems = isAiSnap ? v.items : buildDirectExportItems(backendResume, null);
      if (!exportItems.length) {
        showToast('暂无可导出的简历正文，请先上传 PDF 或在 AI 简历页生成。');
        return;
      }
      showToast('正在导出 Word…');
      try {
        const { blob, filename } = await api.exportResume({
          template: v.templateId || 'finance-classic',
          name: cleanStr(v.name || '候选人'),
          contact: cleanStr(v.contact || ''),
          target: cleanStr(v.target || ''),
          items: exportItems,
          ...(isAiSnap
            ? {
                ...(v.draftMeta?.basicsRevision !== undefined && { basicsRevision: v.draftMeta.basicsRevision }),
                ...(v.draftMeta?.profileRevision !== undefined && { profileRevision: v.draftMeta.profileRevision, factReviewAccepted: true }),
              }
            : { directExport: true }),
        });
        downloadBlob(blob, filename);
        // 自动化测试浏览器（Playwright 驱动）会把下载文件名改成一串字母数字；此时追加说明避免误以为没导出
        const testBrowserHint = navigator.webdriver ? '（自动化测试浏览器下载栏会显示为字母数字文件名，该文件即导出的 Word）' : '';
        showToast(`已导出 Word：${filename}${testBrowserHint}`, { duration: navigator.webdriver ? 8000 : 3200 });
      } catch (err) {
        showToast(err.message || '导出 Word 失败。');
      }
    });

    deleteBtn?.addEventListener('click', async () => {
      const v = allVersions.find(item => item.id === currentId);
      if (!v || !confirm(deleteConfirmText(v))) return;
      const failed = await deleteVersions([v.id]);
      showToast(failed.length ? '删除失败：' + failed[0] : '已删除该版本。');
    });

    $('[data-vm-apply]')?.addEventListener('click', async () => {
      const v = allVersions.find(item => item.id === currentId);
      if (!v) return;
      if (v.isBackendBase) {
        showToast('基础简历不能直接记录投递，请先生成并保存一个岗位版本。');
        return;
      }
      try {
        await api.createApplication({
          jobId: v.jobId || '',
          ...(v.jobId ? {} : { jobSnapshot: { company: v.company || '自建投递', title: v.target || v.title, cities: [], url: '' } }),
          resumeVersionId: v.isServerVersion ? v.serverVersionId : '',
          initialStatus: 'applied',
          nextAction: '等待简历筛选反馈',
          nextDate: api.todayIso(),
          requestId: crypto.randomUUID(),
        });
        showToast('已记录投递，可前往「申请记录」追踪进度。');
      } catch (err) {
        showToast(err.message || '记录投递失败，请重试。');
      }
    });

    $('[data-compare-clear]')?.addEventListener('click', () => { picked.length = 0; syncDock(); });
    runBtn?.addEventListener('click', async () => {
      if (picked.length !== 2) return;
      const [a, b] = picked.map(id => allVersions.find(v => v.id === id)).filter(Boolean);
      if (!a || !b) return;
      try {
        await Promise.all([a, b].map(v => (v.isServerVersion ? loadServerVersionSections(v) : v)));
      } catch (err) {
        showToast('读取版本详情失败：' + (err.message || '请稍后重试'));
        return;
      }
      dialogBody.innerHTML = [a, b].map(v => `
        <div class="dialog-doc">
          <h3>${esc(v.title)}</h3>
          <p>${esc(v.target)} · ${esc(v.createdAt)}</p>
          ${renderDocPageHtml({ name: v.name, contact: v.contact, target: v.target, sections: v.sections })}
        </div>`).join('');
      if (dialogDiff) {
        const titlesA = new Set((a.sections || []).flatMap(s => (s.items || []).map(i => i.title)));
        const titlesB = new Set((b.sections || []).flatMap(s => (s.items || []).map(i => i.title)));
        const added = [...titlesB].filter(t => !titlesA.has(t));
        const removed = [...titlesA].filter(t => !titlesB.has(t));
        const diffs = [
          `<li><span class="tag edit">目标</span> ${esc(a.target)} → ${esc(b.target)}</li>`,
          added.length ? `<li><span class="tag add">新增经历</span> ${esc(added.join('、'))}</li>` : '',
          removed.length ? `<li><span class="tag del">精简经历</span> ${esc(removed.join('、'))}</li>` : '',
        ].filter(Boolean);
        dialogDiff.innerHTML = diffs.join('');
      }
      dialog.showModal();
    });
    $('[data-dialog-close]')?.addEventListener('click', () => dialog.close());
    dialog?.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });

    document.addEventListener('click', async event => {
      if (event.target.closest('[data-action="reset-device"]')) {
        if (!confirm('确定要清空全部数据吗？\n\n将删除已上传简历、经历库、简历版本、申请记录、收藏、草稿版本与 AI 对话记录，操作不可恢复。')) return;
        showToast('正在清空数据…');
        try {
          await api.resetDevice();
          showToast('已清空，即将刷新…');
          setTimeout(() => location.reload(), 400);
        } catch (err) {
          showToast(err.message || '清空失败。');
        }
      }
    });

    (async () => {
      try { await api.ready; } catch {}
      try {
        backendResume = await api.getResume();
        if (pdfBtn) pdfBtn.hidden = !backendResume.file;
      } catch {}
      reloadVersions();
    })();
  }

  /* =========================================================
     05 · 申请记录（真实后端 /api/applications · 事件驱动状态）
     ========================================================= */
  function initApplications() {
    const calendar = $('[data-calendar]');
    if (!calendar) return;

    const dayTitle = $('[data-day-title]');
    const dayCount = $('[data-day-count]');
    const dayBody = $('[data-day-body]');
    const todoCount = $('[data-todo-count]');
    const todoListEl = $('[data-todo-list]');
    const keyDatesEl = $('[data-keydates-list]');
    const archiveListEl = $('[data-archive-list]');
    const archiveSummaryEl = $('[data-archive-summary]');
    const calHeading = $('[data-cal-heading]');

    const appPanel = $('[data-app-form-panel]');
    const evtPanel = $('[data-event-form-panel]');
    const jobPicker = $('[data-app-job-picker]');
    const verPicker = $('[data-app-version-picker]');
    const evtAppPicker = $('[data-evt-app-picker]');

    const TYPE_LABEL = {
      deadline: '截止', test: '笔试', interview: '面试', follow: '跟进',
      screening_passed: '筛选通过', offer: 'Offer', rejected: '被拒',
      submitted: '已投递', withdrawn: '主动结束', version_bound: '关联版本', retract_event: '撤回',
    };
    // 后端事件类型 → 日历视觉分类（复用现有四类样式）
    const EVENT_TONE = { written_test: 'test', interview: 'interview', offer: 'offer', deadline: 'deadline', submitted: 'follow', screening_passed: 'follow', rejected: 'follow', withdrawn: 'follow' };
    // 前端表单类型 → 后端事件类型（deadline/follow 不产生状态事件，写为待办更新）
    const FORM_EVENT_TYPE = { interview: 'interview', test: 'written_test', screening_passed: 'screening_passed', offer: 'offer', rejected: 'rejected' };
    const STATUS_LABEL = { preparing: '待投递', applied: '已投递', screening: '筛选通过', written_test: '笔试', interview: '面试', offer: 'Offer', rejected: '被拒', withdrawn: '已结束' };
    const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

    const todayStr = api.todayIso();
    const todayDate = new Date(todayStr + 'T00:00:00');
    let calYear = todayDate.getFullYear();
    let calMonth = todayDate.getMonth();
    let selectedKey = null;
    let jobsCache = [];
    let apps = [];
    let appsRevision = null;
    let appDetails = new Map();
    let serverVersions = [];
    let busy = false;

    const pad = v => String(v).padStart(2, '0');
    const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
    const weekdayOf = date => WEEKDAYS[(date.getDay() + 6) % 7];

    const appTitle = a => a.jobSnapshot?.title || '未命名岗位';
    const appCompany = a => a.jobSnapshot?.company || '自建投递';
    const appCity = a => (a.jobSnapshot?.cities || []).join(' / ');
    const appUrl = a => a.jobSnapshot?.url || '';
    const appVersionTitle = a => a.versionSnapshot?.name || a.versionSnapshot?.target || '不关联简历';
    const isEnded = a => Boolean(a.archived) || a.status === 'rejected' || a.status === 'withdrawn';
    const stageOf = a => {
      if (a.status === 'rejected' || a.status === 'withdrawn') return 'ended';
      if (a.status === 'written_test') return 'test';
      return a.status;
    };
    const detailOf = a => appDetails.get(a.applicationId) || {};
    const eventsOf = a => (detailOf(a).events || []).filter(ev => ev.type !== 'retract_event' && ev.type !== 'version_bound');
    const fmtEventDate = iso => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    };
    const fmtEventTime = iso => {
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    };

    async function loadApps() {
      try {
        const data = await api.listApplications();
        apps = data.applications || [];
        appsRevision = data.revision;
        appDetails = new Map();
        await Promise.all(apps.map(async a => {
          try {
            const d = await api.getApplication(a.applicationId);
            if (d.application) appDetails.set(a.applicationId, { ...d.application, revision: d.revision });
          } catch {}
        }));
      } catch (err) {
        apps = [];
        appsRevision = null;
        appDetails = new Map();
        showToast('申请记录加载失败：' + (err.message || '请稍后重试'));
      }
    }

    function readTodos() {
      return new Set(api.readTodos());
    }
    function writeTodos(set) {
      api.writeTodos([...set]);
    }

    function buildEventsMap() {
      const map = {};
      const push = (dateKey, evt) => {
        if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(evt);
      };
      for (const a of apps) {
        for (const ev of eventsOf(a)) {
          const dateKey = fmtEventDate(ev.occurredAt);
          if (!dateKey) continue;
          push(dateKey, {
            type: EVENT_TONE[ev.type] || 'follow',
            title: `${appTitle(a)} · ${TYPE_LABEL[ev.type] || '事件'}`,
            time: ev.occurredAt ? fmtEventTime(ev.occurredAt) + (ev.note ? ' · ' + ev.note : '') : (ev.note || '全天'),
            app: appCompany(a),
          });
        }
        if (a.nextDate) {
          push(a.nextDate, {
            type: 'deadline',
            title: `${appTitle(a)} · 下一步：${a.nextAction || '待跟进'}`,
            time: '待办提醒',
            app: appCompany(a),
          });
        }
      }
      for (const job of jobsCache) {
        if (job.deadline && /^\d{4}-\d{2}-\d{2}$/.test(job.deadline)) {
          push(job.deadline, {
            type: 'deadline',
            title: `${job.company} · ${job.title} 截止`,
            time: '岗位截止',
            app: '岗位探索同步',
          });
        }
      }
      return map;
    }

    function renderStats(eventsMap) {
      const active = apps.filter(a => !isEnded(a)).length;
      const monthPrefix = `${calYear}-${pad(calMonth + 1)}-`;
      let monthEvents = 0;
      for (const [k, list] of Object.entries(eventsMap)) {
        if (k.startsWith(monthPrefix)) monthEvents += list.length;
      }
      const set = (sel, n) => { const el = $(sel); if (el) el.textContent = String(n).padStart(2, '0'); };
      set('[data-app-total]', apps.length);
      set('[data-app-active]', active);
      set('[data-app-events]', monthEvents);
    }

    function renderCalendar(eventsMap) {
      if (calHeading) calHeading.textContent = `${calYear} 年 ${calMonth + 1} 月`;
      const first = new Date(calYear, calMonth, 1);
      const offset = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
      const prevMonthDays = new Date(calYear, calMonth, 0).getDate();
      let html = ['一', '二', '三', '四', '五', '六', '日'].map(d => `<div class="cal-dow">${d}</div>`).join('');

      for (let i = 0; i < 42; i++) {
        const dayNum = i - offset + 1;
        let y = calYear, m = calMonth, d = dayNum, out = false;
        if (dayNum < 1) {
          if (m === 0) { m = 11; y -= 1; } else m -= 1;
          d = prevMonthDays + dayNum; out = true;
        } else if (dayNum > daysInMonth) {
          if (m === 11) { m = 0; y += 1; } else m += 1;
          d = dayNum - daysInMonth; out = true;
        }
        const key = keyOf(y, m, d);
        const events = out ? [] : (eventsMap[key] || []);
        const classes = ['cal-day'];
        if (out) classes.push('is-out');
        if (key === todayStr) classes.push('is-today');
        const pills = events.slice(0, 2).map(ev => `<span class="cal-event ${esc(ev.type)}">${esc(ev.title)}</span>`).join('');
        const ping = events.length ? `<span class="cal-ping ${esc(events[0].type)}"></span>` : '';
        const inner = `<span class="cal-num">${d}</span>${pills}${ping}`;
        if (events.length) {
          html += `<button type="button" class="${classes.join(' ')}" data-day="${key}" aria-pressed="${key === selectedKey}">${inner}</button>`;
        } else {
          html += `<div class="${classes.join(' ')}">${inner}</div>`;
        }
      }
      calendar.innerHTML = html;
    }

    function renderDay(key, eventsMap) {
      const shownKey = key || todayStr;
      const events = eventsMap[shownKey] || [];
      const date = new Date(shownKey + 'T00:00:00');
      const isToday = shownKey === todayStr;
      if (dayTitle) dayTitle.textContent = `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${weekdayOf(date)}${isToday ? ' · 今天' : ''}`;
      if (dayCount) dayCount.textContent = `${events.length} 项安排`;
      if (!events.length) {
        dayBody.innerHTML = '<p class="agenda-empty">当天暂无安排</p>';
        return;
      }
      dayBody.innerHTML = events.map(ev => `
        <div class="agenda-item">
          <span class="agenda-time">${esc(ev.time)}</span>
          <span class="agenda-dot ${esc(ev.type)}"></span>
          <span class="agenda-main"><b>${esc(ev.title)}</b><span>${esc(TYPE_LABEL[ev.type] || '事项')} · ${esc(ev.app)}</span></span>
        </div>`).join('');
    }

    function renderSidePanels(eventsMap) {
      const upcoming = Object.entries(eventsMap)
        .filter(([k]) => k >= todayStr)
        .sort(([a], [b]) => a.localeCompare(b))
        .flatMap(([date, list]) => list.map(ev => ({ date, ...ev })))
        .slice(0, 6);

      if (keyDatesEl) {
        keyDatesEl.innerHTML = upcoming.length
          ? upcoming.map(ev => `<div class="agenda-date"><span>${esc(ev.title)}</span><b>${esc(ev.date.slice(5))}</b></div>`).join('')
          : '<p class="agenda-empty">暂无近期节点</p>';
      }

      const doneIds = readTodos();
      const activeApps = apps.filter(a => !isEnded(a) && a.nextDate);
      const items = activeApps.slice(0, 5).map(a => ({
        id: 'todo-' + a.applicationId,
        title: a.nextAction || '跟进申请进度',
        sub: `${appCompany(a)} · ${appTitle(a)} · ${a.nextDate || ''}`,
        chip: a.status === 'interview' ? ['面试中', 'warn'] : a.status === 'written_test' ? ['笔试', 'info'] : a.status === 'offer' ? ['Offer', 'ok'] : ['跟进', ''],
      }));
      if (todoListEl) {
        todoListEl.innerHTML = items.length
          ? items.map(it => `
            <label class="agenda-check">
              <input type="checkbox" data-todo-id="${esc(it.id)}" ${doneIds.has(it.id) ? 'checked' : ''}>
              <span><b>${esc(it.title)}</b><br><span class="muted">${esc(it.sub)}</span></span>
              <span class="chip ${it.chip[1]}">${it.chip[0]}</span>
            </label>`).join('')
          : '<p class="agenda-empty">暂无待办</p>';
      }
      const left = items.filter(it => !doneIds.has(it.id)).length;
      if (todoCount) todoCount.textContent = left ? `${left} 项待办` : '已全部完成';
    }

    function stageTrackHtml(stage) {
      const steps = stage === 'ended'
        ? [['投递', 'done'], ['推进', 'done'], ['已结束', 'done']]
        : [
            ['投递', ['applied', 'screening', 'test', 'interview', 'offer'].includes(stage) ? (stage === 'applied' ? 'current' : 'done') : stage === 'preparing' ? 'current' : ''],
            ['筛选/笔试', (stage === 'screening' || stage === 'test') ? 'current' : ['interview', 'offer'].includes(stage) ? 'done' : ''],
            ['面试', stage === 'interview' ? 'current' : stage === 'offer' ? 'done' : ''],
            ['结果', stage === 'offer' ? 'current' : ''],
          ];
      return `<span class="stage-track">${steps.map(([label, cls]) => `<span class="stage-step ${cls}"><i></i>${label}</span>`).join('')}</span>`;
    }

    function renderArchive() {
      if (archiveSummaryEl) archiveSummaryEl.textContent = `${apps.length} 条申请`;
      const localLegacy = api.readApplications();
      const legacyNote = localLegacy.length
        ? `<div class="ws-empty" style="padding:18px;margin-bottom:12px">另有 ${localLegacy.length} 条旧版申请记录未迁移，可手动重新录入。</div>`
        : '';
      if (!apps.length) {
        archiveListEl.innerHTML = legacyNote + '<div class="ws-empty" style="padding:24px">还没有申请记录。点击上方「新增申请」，或到 <a href="jobs.html" style="text-decoration:underline">岗位探索</a> 点击任意岗位的「记录申请」。</div>';
        return;
      }
      archiveListEl.innerHTML = legacyNote + apps.map(app => `
        <div class="archive-row" data-app-id="${esc(app.applicationId)}">
          <button class="archive-toggle" type="button" aria-expanded="false">
            <span class="archive-role">
              <strong>${esc(appTitle(app))}</strong>
              <span>${esc(appCompany(app))} · ${esc(appCity(app) || '—')} · ${esc(appVersionTitle(app))}</span>
              ${stageTrackHtml(stageOf(app))}
            </span>
            <span class="archive-next"><b>${esc(app.nextAction || '待跟进')}</b><span>${esc(app.nextDate || fmtEventDate(app.updatedAt) || '')}</span></span>
            <span class="archive-caret">›</span>
          </button>
          <div class="archive-expand">
            <div class="archive-col">
              <h4>事件时间线 <small style="color:var(--muted);font-weight:400">${esc(STATUS_LABEL[app.status] || app.status)}${app.hasOffer ? ' · 历史 Offer' : ''}</small></h4>
              <div class="timeline">
                ${eventsOf(app).length
                  ? eventsOf(app).map(ev => `<div class="timeline-item"><time>${esc(fmtEventDate(ev.occurredAt).slice(5))}</time><b>${esc(TYPE_LABEL[ev.type] || ev.type)}</b><span>${esc(ev.note || '')}</span></div>`).join('')
                  : '<div class="timeline-item"><time>—</time><b>暂无事件</b><span>创建后尚未记录投递/笔试/面试等事件</span></div>'}
              </div>
            </div>
            <div class="archive-col">
              <h4>操作与记录</h4>
              <div class="comm-list">
                <div class="comm"><b>${esc(fmtEventDate(app.createdAt).slice(5))}</b><span>创建申请 · ${esc(app.note || '无备注')}</span><span class="chip">${esc(STATUS_LABEL[app.status] || app.status)}</span></div>
                ${detailOf(app).nextAction ? `<div class="comm"><b>${esc((app.nextDate || '').slice(5) || '—')}</b><span>下一步 · ${esc(detailOf(app).nextAction)}</span><span class="chip">待办</span></div>` : ''}
              </div>
              <div class="archive-more">
                <button class="mini-btn primary" type="button" data-add-evt-for="${esc(app.applicationId)}">记录事件</button>
                ${!isEnded(app) ? `<button class="mini-btn" type="button" data-end-app="${esc(app.applicationId)}">结束申请</button>` : `<button class="mini-btn" type="button" data-reopen-app="${esc(app.applicationId)}">取消归档</button>`}
                ${app.jobId ? `<a class="mini-btn" href="jobs.html?job=${encodeURIComponent(app.jobId)}">查看原岗位</a>` : ''}
              </div>
            </div>
          </div>
        </div>`).join('');
    }

    function renderAll() {
      const eventsMap = buildEventsMap();
      renderStats(eventsMap);
      renderCalendar(eventsMap);
      renderDay(selectedKey, eventsMap);
      renderSidePanels(eventsMap);
      renderArchive();
    }

    function populatePickers() {
      if (jobPicker) {
        jobPicker.innerHTML = '<option value="">— 手动填写 —</option>' +
          jobsCache.map(j => `<option value="${esc(j.id)}">${esc(j.company)} · ${esc(j.title)}</option>`).join('');
      }
      if (verPicker) {
        verPicker.innerHTML = '<option value="">不关联简历</option>' +
          serverVersions.map(v => `<option value="${esc(v.versionId)}">${esc([v.jobTitle || v.target, v.templateName].filter(Boolean).join(' · '))}</option>`).join('');
      }
      if (evtAppPicker) {
        evtAppPicker.innerHTML = apps.length
          ? apps.map(a => `<option value="${esc(a.applicationId)}">${esc(appCompany(a))} · ${esc(appTitle(a))}</option>`).join('')
          : '<option value="">请先新增申请</option>';
      }
    }

    async function refresh() {
      await loadApps();
      renderAll();
    }

    jobPicker?.addEventListener('change', () => {
      const job = jobsCache.find(j => j.id === jobPicker.value);
      if (!job) return;
      const companyEl = $('[data-app-company]');
      const titleEl = $('[data-app-title]');
      const cityEl = $('[data-app-city]');
      if (companyEl) companyEl.value = job.company || '';
      if (titleEl) titleEl.value = job.title || '';
      if (cityEl) cityEl.value = (job.cities || []).join('/');
    });

    calendar.addEventListener('click', event => {
      const btn = event.target.closest('button[data-day]');
      if (!btn) return;
      const key = btn.dataset.day;
      selectedKey = selectedKey === key ? null : key;
      const map = buildEventsMap();
      renderCalendar(map);
      renderDay(selectedKey, map);
    });

    todoListEl?.addEventListener('change', event => {
      const box = event.target.closest('[data-todo-id]');
      if (!box) return;
      const done = readTodos();
      if (box.checked) done.add(box.dataset.todoId);
      else done.delete(box.dataset.todoId);
      writeTodos(done);
      renderSidePanels(buildEventsMap());
    });

    document.addEventListener('click', async event => {
      if (event.target.closest('[data-cal-prev]')) {
        if (calMonth === 0) { calMonth = 11; calYear -= 1; } else calMonth -= 1;
        renderAll();
        return;
      }
      if (event.target.closest('[data-cal-next]')) {
        if (calMonth === 11) { calMonth = 0; calYear += 1; } else calMonth += 1;
        renderAll();
        return;
      }
      if (event.target.closest('[data-action="open-new-app"]')) {
        populatePickers();
        if (evtPanel) evtPanel.hidden = true;
        if (appPanel) appPanel.hidden = false;
        return;
      }
      if (event.target.closest('[data-action="open-new-event"]')) {
        populatePickers();
        if (!apps.length) {
          showToast('请先新增至少一条申请记录。');
          return;
        }
        if (appPanel) appPanel.hidden = true;
        if (evtPanel) evtPanel.hidden = false;
        const dateEl = $('[data-evt-date]');
        if (dateEl && !dateEl.value) dateEl.value = todayStr;
        return;
      }
      if (event.target.closest('[data-action="close-panels"]')) {
        if (appPanel) appPanel.hidden = true;
        if (evtPanel) evtPanel.hidden = true;
        return;
      }
      if (event.target.closest('[data-action="save-new-app"]')) {
        if (busy) return;
        const company = $('[data-app-company]')?.value.trim();
        const title = $('[data-app-title]')?.value.trim();
        const jobId = jobPicker?.value || '';
        if (!jobId && (!company || !title)) { showToast('请选择岗位或填写公司名称与岗位名称。'); return; }
        const city = $('[data-app-city]')?.value.trim() || '';
        const verId = verPicker?.value || '';
        busy = true;
        try {
          await api.createApplication({
            jobId,
            ...(jobId ? {} : { jobSnapshot: { company, title, cities: city ? [city] : [], url: '' } }),
            resumeVersionId: verId,
            initialStatus: 'applied',
            nextAction: '跟进简历筛选状态',
            nextDate: todayStr,
            requestId: crypto.randomUUID(),
          });
          if (appPanel) appPanel.hidden = true;
          $('[data-app-company]').value = '';
          $('[data-app-title]').value = '';
          await refresh();
          showToast('已保存申请记录。');
        } catch (err) {
          showToast(err.message || '保存申请失败，请重试。');
        } finally {
          busy = false;
        }
        return;
      }
      if (event.target.closest('[data-action="save-new-event"]')) {
        if (busy) return;
        const appId = evtAppPicker?.value;
        const formType = $('[data-evt-type]')?.value || 'follow';
        const date = $('[data-evt-date]')?.value || todayStr;
        const title = $('[data-evt-title]')?.value.trim();
        const note = $('[data-evt-note]')?.value.trim() || '';
        if (!appId || !title) { showToast('请选择申请并填写事项标题。'); return; }
        const detail = appDetails.get(appId);
        if (!detail) { showToast('正在读取该申请详情，请稍后重试。'); return; }
        busy = true;
        try {
          const backendType = FORM_EVENT_TYPE[formType];
          if (backendType) {
            const timeMatch = note.match(/(\d{1,2}):(\d{2})/);
            const hh = timeMatch ? pad(timeMatch[1]) : '09';
            const mm = timeMatch ? timeMatch[2] : '00';
            await api.appendApplicationEvent(appId, {
              expectedRevision: detail.revision,
              type: backendType,
              occurredAt: new Date(`${date}T${hh}:${mm}:00`).toISOString(),
              note: `${title}${note ? ' · ' + note : ''}`.slice(0, 500),
              requestId: crypto.randomUUID(),
            });
          } else {
            // 截止/跟进：不编造状态事件，写为下一步待办（服务端真实字段）
            await api.updateApplication(appId, {
              expectedRevision: detail.revision,
              nextAction: title.slice(0, 240),
              nextDate: date,
              requestId: crypto.randomUUID(),
            });
          }
          if (evtPanel) evtPanel.hidden = true;
          $('[data-evt-title]').value = '';
          $('[data-evt-note]').value = '';
          await refresh();
          showToast(backendType ? '已记录事件并同步到日历。' : '已保存为下一步待办。');
        } catch (err) {
          showToast(err.status === 409 ? '该申请已被更新，请刷新页面后重试。' : (err.message || '记录事件失败。'));
          if (err.status === 409) await refresh();
        } finally {
          busy = false;
        }
        return;
      }
      const addEvtFor = event.target.closest('[data-add-evt-for]');
      if (addEvtFor) {
        populatePickers();
        if (evtAppPicker) evtAppPicker.value = addEvtFor.dataset.addEvtFor;
        if (appPanel) appPanel.hidden = true;
        if (evtPanel) evtPanel.hidden = false;
        const dateEl = $('[data-evt-date]');
        if (dateEl && !dateEl.value) dateEl.value = todayStr;
        evtPanel?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
        return;
      }
      const endBtn = event.target.closest('[data-end-app]');
      if (endBtn) {
        if (busy) return;
        const target = apps.find(a => a.applicationId === endBtn.dataset.endApp);
        const detail = target ? appDetails.get(target.applicationId) : null;
        if (!target || !detail || !confirm(`确定将「${appCompany(target)} · ${appTitle(target)}」标记为已结束并归档？`)) return;
        busy = true;
        try {
          await api.appendApplicationEvent(target.applicationId, {
            expectedRevision: detail.revision,
            type: 'withdrawn',
            note: '主动结束申请，归档保留历史',
            requestId: crypto.randomUUID(),
          });
          const fresh = await api.getApplication(target.applicationId);
          await api.updateApplication(target.applicationId, {
            expectedRevision: fresh.revision,
            archived: true,
            requestId: crypto.randomUUID(),
          });
          await refresh();
          showToast('该申请已归档（可随时取消归档）。');
        } catch (err) {
          showToast(err.status === 409 ? '该申请已被更新，请刷新页面后重试。' : (err.message || '归档失败。'));
          if (err.status === 409) await refresh();
        } finally {
          busy = false;
        }
        return;
      }
      const reopenBtn = event.target.closest('[data-reopen-app]');
      if (reopenBtn) {
        if (busy) return;
        const target = apps.find(a => a.applicationId === reopenBtn.dataset.reopenApp);
        const detail = target ? appDetails.get(target.applicationId) : null;
        if (!target || !detail) return;
        busy = true;
        try {
          await api.updateApplication(target.applicationId, {
            expectedRevision: detail.revision,
            archived: false,
            requestId: crypto.randomUUID(),
          });
          await refresh();
          showToast('已取消归档。');
        } catch (err) {
          showToast(err.message || '操作失败。');
        } finally {
          busy = false;
        }
        return;
      }
      const toggle = event.target.closest('.archive-toggle');
      if (toggle) {
        const row = toggle.closest('.archive-row');
        const wasOpen = row.classList.contains('is-open');
        $$('.archive-row', archiveListEl).forEach(item => {
          item.classList.remove('is-open');
          $('.archive-toggle', item)?.setAttribute('aria-expanded', 'false');
        });
        if (!wasOpen) {
          row.classList.add('is-open');
          toggle.setAttribute('aria-expanded', 'true');
        }
      }
    });

    (async () => {
      try { await api.ready; } catch {}
      try {
        const feed = await api.getJobs();
        jobsCache = feed.jobs || [];
      } catch {}
      try {
        const vers = await api.listResumeVersions();
        serverVersions = vers.versions || [];
      } catch {}
      await loadApps();
      renderAll();
    })();
  }

  /* ---------- page router ---------- */
  const page = document.body.dataset.wsPage;
  if (page === 'resume') initResume();
  if (page === 'versions') initVersions();
  if (page === 'applications') initApplications();
})();
