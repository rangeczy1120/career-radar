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
  toast.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(12px);z-index:120;max-width:min(520px,90vw);padding:10px 14px;border-radius:10px;background:#1F3029;color:#F2EFE6;font:12px/1.6 "Source Han Sans SC","PingFang SC",sans-serif;opacity:0;pointer-events:none;transition:opacity .18s ease,transform .18s ease;box-shadow:0 10px 28px rgb(0 0 0 / 20%)';
  document.body.append(toast);
  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(12px)';
    }, 3200);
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
        title: cleanStr(m.title).slice(0, 115),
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

    const paper = $('[data-paper]');
    const jobSelect = $('[data-job-select]');
    const jobMark = $('[data-job-mark]');
    const jobCompany = $('[data-job-company]');
    const jobSub = $('[data-job-sub]');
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

    const state = {
      jobs: [],
      resume: null,
      builder: null,
      selectedJobId: '',
      selectedMaterials: new Set(),
      selectedTips: new Set(),
      templateId: 'finance-classic',
      name: '',
      contact: '',
      target: '',
      draft: null, // result from POST /api/resume-builder/draft
      items: [],   // flat editable items for /export
      busy: false,
    };

    const jobScore = job => (job?.scores || []).reduce((a, b) => a + (Number(b) || 0), 0);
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
        if (jobCompany) jobCompany.textContent = '暂无岗位';
        if (jobSub) jobSub.textContent = '请先在岗位探索中检索岗位';
        return;
      }
      state.target = `${job.company} / ${job.title}`;
      if (jobMark) jobMark.textContent = (job.company || '岗').slice(0, 1);
      if (jobCompany) jobCompany.textContent = `${job.company} · ${(job.cities || []).join('/')}`;
      if (jobSub) jobSub.textContent = `${job.title} · 匹配 ${jobScore(job)} 分`;
      if (jobHint) jobHint.textContent = job.jd?.[0] || job.requirement || '已载入岗位 JD 与匹配分析。';

      // 自动读取该岗位已保存的素材组合，或默认勾选前 4 个可用素材
      const savedSel = state.resume?.selections?.[job.id] || [];
      const usable = (state.resume?.materials || []).filter(isMaterialEligible);
      const validSaved = savedSel.filter(id => usable.some(m => m.id === id));
      state.selectedMaterials = new Set(validSaved.length ? validSaved : usable.slice(0, 4).map(m => m.id));
      state.selectedTips = new Set();
      renderMaterials();
      renderSuggestions();
      if (!state.draft) renderPaper();
    }

    function renderMaterials() {
      if (!materialsBox) return;
      const list = state.resume?.materials || [];
      const counts = state.resume?.confirmedFactCounts;
      const briefs = new Set(state.resume?.projectBriefIds || []);
      if (!list.length) {
        materialsBox.innerHTML = '<p class="hint">素材库为空。请先到 <a href="experience.html" style="text-decoration:underline">经历库</a> 添加经历。</p>';
        syncProgress();
        return;
      }
      materialsBox.innerHTML = list.map(item => {
        const eligible = isMaterialEligible(item);
        const hasBrief = briefs.has(item.id);
        const confirmed = counts ? (counts[item.id] || 0) : null;
        const badge = hasBrief
          ? '<span class="chip ok">项目简介</span>'
          : confirmed === null
            ? `<span class="chip ok">${esc(item.category)}</span>`
            : confirmed > 0
              ? `<span class="chip ok">${confirmed} 条已确认</span>`
              : '<span class="chip warn">需先在经历库确认</span>';
        const checked = eligible && state.selectedMaterials.has(item.id);
        return `<label class="ws-check" style="${eligible ? '' : 'opacity:.65'}">
          <input type="checkbox" value="${esc(item.id)}" data-mat-box ${checked ? 'checked' : ''} ${eligible ? '' : 'disabled'}>
          <span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(item.title)}">${esc(item.title)}</span>
          ${badge}
        </label>`;
      }).join('') + '<p class="hint">仅展示有「项目简介」或「已确认事实」的可勾选素材；未确认项请先到 <a href="experience.html" style="text-decoration:underline">经历库</a> 一键确认。</p>';
      syncProgress();
    }

    function renderSuggestions() {
      if (!suggestionsBox) return;
      const job = currentJob();
      const focus = state.draft?.focus || [];
      const tips = job?.detail?.rewrite?.length ? job.detail.rewrite : (job?.resume ? [job.resume] : []);

      let html = '';
      if (focus.length) {
        html += focus.map(item => `
          <div class="suggest-card is-applied">
            <span class="suggest-type">JD 重点 · ${esc(item.keyword)}</span>
            <p>${esc(item.task)}</p>
          </div>`).join('');
      }
      if (tips.length) {
        html += tips.map((tip, idx) => `
          <label class="suggest-card" style="display:block;cursor:pointer">
            <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
              <input type="checkbox" data-tip-box value="${idx}" ${state.selectedTips.has(idx) ? 'checked' : ''}>
              <span class="suggest-type" style="margin:0">岗位改写建议 #${idx + 1}</span>
            </div>
            <p style="margin:0">${esc(tip)}</p>
          </label>`).join('');
      }
      if (!html) html = '<p class="hint">暂无改写建议。</p>';
      suggestionsBox.innerHTML = html;
      if (suggestCountEl) suggestCountEl.textContent = `${focus.length + tips.length} 条`;
    }

    function renderCitations() {
      if (!citationsBox) return;
      if (state.draft) {
        const cites = [];
        for (const item of state.items) {
          for (const group of (item.citations || [])) {
            for (const ref of group) {
              cites.push({ itemTitle: item.title, label: ref.label || ref.id, text: ref.text });
            }
          }
        }
        if (citationCountEl) citationCountEl.textContent = `${cites.length} 条引用`;
        citationsBox.innerHTML = cites.length
          ? cites.slice(0, 14).map(c => `<div><b>${esc(c.itemTitle)}</b> · ${esc(c.label)}<br><span class="muted">${esc((c.text || '').slice(0, 90))}</span></div>`).join('')
          : '<p class="hint">本次草稿基于你的基础简历与已选素材生成。</p>';
        return;
      }
      const selected = (state.resume?.materials || []).filter(m => state.selectedMaterials.has(m.id));
      if (citationCountEl) citationCountEl.textContent = `${selected.length} 项待引用`;
      citationsBox.innerHTML = selected.length
        ? selected.map(m => `<div><b>${esc(m.title)}</b> <span class="chip">${esc(m.category)}</span></div>`).join('')
        : '<p class="hint">勾选左侧经历素材后，点击「DeepSeek 生成简历」即可生成可追溯的定制草稿。</p>';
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
        sections.push({ title: '课外活动', items: [{ title: '学工 / 校园活动', role: '', period: '', bullets: basics.campus.flatMap(cleanBulletLines) }] });
      }
      if (basics.skills?.length) {
        sections.push({ title: '其他信息', items: [{ title: '技能与证书', role: '', period: '', bullets: basics.skills.flatMap(cleanBulletLines) }] });
      }
      return sections;
    }

    function renderPaper() {
      if (!paper) return;
      paper.classList.add('word-classic');
      const sections = state.draft ? state.draft.sections : buildPreviewSectionsBeforeDraft();
      let flatIdx = 0;
      const sectionsHtml = sections.map(sec => `
        <h3>${esc(sec.title)}</h3>
        ${(sec.items || []).map(item => {
          const idx = state.draft ? flatIdx++ : -1;
          const editable = state.draft ? 'contenteditable="true"' : '';
          return `
            <div class="work-head" ${idx >= 0 ? `data-edit-item="${idx}"` : ''}>
              <b ${editable} data-edit-field="title">${esc(cleanStr(item.title))}</b>
              <span class="wh-mid" ${editable} data-edit-field="role">${esc(cleanStr(item.role || ''))}</span>
              <span class="wh-right" ${editable} data-edit-field="period">${esc(cleanStr(item.period || ''))}</span>
            </div>
            ${(item.bullets || []).length ? `<ul ${idx >= 0 ? `data-edit-bullets="${idx}"` : ''}>${item.bullets.map((b, bi) => `<li ${editable} data-bullet-idx="${bi}">${formatPointHtml(b)}</li>`).join('')}</ul>` : ''}
          `;
        }).join('')}
      `).join('');

      paper.innerHTML = `
        <div class="paper-name">
          <h2 contenteditable="true" data-paper-name>${esc(cleanStr(state.name || '点击填写姓名'))}</h2>
          <div class="paper-contact" contenteditable="true" data-paper-contact>${esc(cleanStr(state.contact || '电话：待填写 | 邮箱：待填写')).replace(/\n/g, '<br>')}</div>
        </div>
        <p class="paper-role">目标岗位：<span contenteditable="true" data-paper-target>${esc(cleanStr(state.target || '请选择目标岗位'))}</span></p>
        ${sectionsHtml || '<p style="color:#6C766E;text-align:center;margin:24px 0">暂无内容。请先在左侧点击「上传 PDF」自动解析简历，或前往「经历库」添加经历。</p>'}
      `;
      renderCitations();
    }

    function readInlineEditsFromPaper() {
      const nameEl = $('[data-paper-name]', paper);
      const contactEl = $('[data-paper-contact]', paper);
      const targetEl = $('[data-paper-target]', paper);
      if (nameEl) state.name = nameEl.textContent.trim();
      if (contactEl) state.contact = contactEl.innerText.trim();
      if (targetEl) state.target = targetEl.textContent.trim();
      if (state.draft) {
        $$('[data-edit-item]', paper).forEach(head => {
          const idx = Number(head.dataset.editItem);
          const item = state.items[idx];
          if (!item) return;
          const t = $('[data-edit-field="title"]', head)?.textContent.trim();
          if (t) item.title = t;
          const ul = $(`[data-edit-bullets="${idx}"]`, paper);
          if (ul) {
            const bullets = $$('li', ul).map(li => li.textContent.trim()).filter(Boolean);
            if (bullets.length) item.bullets = bullets;
          }
        });
      }
    }

    async function handleGenerateDraft() {
      if (state.busy) return;
      const job = currentJob();
      if (!job) { showToast('请先选择一个目标岗位。'); return; }
      const materials = [...state.selectedMaterials];
      if (!materials.length) {
        showToast('请先在左侧勾选至少 1 条已确认的经历素材（或先去经历库确认事实）。');
        return;
      }
      state.busy = true;
      updateStatus('DeepSeek 正在阅读 JD 并改写经历…', '生成中…', 'info');
      showToast('正在调用 DeepSeek 生成岗位定制简历，请稍候…');
      try {
        const result = await api.draftResume({
          job: job.id,
          template: state.templateId,
          materials,
          mode: 'deepseek',
          suggestions: [...state.selectedTips],
        });
        state.draft = result;
        state.items = (result.sections || []).flatMap(sec => sec.items || []);
        renderPaper();
        renderSuggestions();
        updateStatus('DeepSeek 定制草稿已就绪 · 点击文字可直接编辑', 'AI 已生成', 'ok');
        showToast('AI 定制简历已生成！可直接点击正文微调，然后导出 Word 或保存版本。');
      } catch (err) {
        updateStatus('生成失败：' + (err.message || '请重试'), '生成失败', 'err');
        showToast(err.message || '生成简历失败。');
      } finally {
        state.busy = false;
      }
    }

    async function handleExportDocx() {
      if (state.busy) return;
      readInlineEditsFromPaper();
      const hasDraft = Boolean(state.draft && state.items.length);
      const exportItems = hasDraft ? state.items : buildDirectExportItems(state.resume, state.selectedMaterials);
      if (!exportItems.length) {
        showToast('当前没有可导出的简历正文，请先上传 PDF 或勾选经历素材。');
        return;
      }
      if (hasDraft && state.draft.profileRevision !== undefined && factReviewedBox && !factReviewedBox.checked) {
        showToast('请先勾选右侧「我已核对中央文档中的事实与数据无误」。');
        factReviewedBox.focus();
        return;
      }
      state.busy = true;
      showToast('正在按经典单栏 Word 模板生成 .docx 文件…');
      try {
        const payload = {
          template: state.templateId || 'finance-classic',
          name: cleanStr(state.name || '候选人'),
          contact: cleanStr(state.contact || ''),
          target: cleanStr(state.target || ''),
          items: exportItems,
          ...(hasDraft
            ? {
                ...(state.draft.basicsRevision !== undefined && { basicsRevision: state.draft.basicsRevision }),
                ...(state.draft.profileRevision !== undefined && { profileRevision: state.draft.profileRevision, factReviewAccepted: true }),
              }
            : { directExport: true }),
        };
        const { blob, filename } = await api.exportResume(payload);
        downloadBlob(blob, filename);
        showToast(`已导出标准 Word 简历：${filename}`);
      } catch (err) {
        showToast(err.message || '导出 Word 失败。');
      } finally {
        state.busy = false;
      }
    }

    async function handleSaveVersion() {
      if (state.busy) return;
      readInlineEditsFromPaper();
      const job = currentJob();
      const hasDraft = Boolean(state.draft && state.items.length);
      if (hasDraft) {
        // 已生成 AI 草稿：保存为服务端不可变版本快照（服务端校验事实引用并冻结 Word）
        state.busy = true;
        updateStatus('正在保存服务端版本快照…', '保存中…', 'info');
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
          updateStatus('版本已保存到服务端，Word 已冻结', '已保存版本', 'ok');
          showToast('已保存为服务端版本快照（含冻结 Word），可前往「简历管理」查看、对比或导出。');
        } catch (err) {
          updateStatus('保存版本失败：' + (err.message || '请重试'), '保存失败', 'err');
          showToast(err.message || '保存版本失败，请重试。');
        } finally {
          state.busy = false;
        }
        return;
      }
      // 尚未生成 AI 草稿：仅保存本机素材预览快照（不可作为可导出版本，服务端需真实草稿）
      const sections = buildPreviewSectionsBeforeDraft();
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
        boundApp: '未绑定投递',
        note: '素材预览快照（仅本机）：如需服务端可导出版本，请先运行「DeepSeek 生成简历」。',
      };
      api.saveVersion(snapshot);
      showToast('已保存本机素材预览快照；如需可导出的正式版本，请先运行 DeepSeek 生成简历。');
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
        showToast('已保存该岗位的经历素材组合到后台。');
      } catch (err) {
        showToast(err.message || '保存素材组合失败。');
      }
    }

    // Events
    jobSelect?.addEventListener('change', () => {
      state.selectedJobId = jobSelect.value;
      state.draft = null;
      state.items = [];
      renderJobMeta();
      updateStatus('已切换目标岗位 · 点击「DeepSeek 生成简历」定制', '待生成', 'warn');
    });

    templateSelect?.addEventListener('change', () => {
      state.templateId = templateSelect.value;
      if (sampleLink) {
        sampleLink.href = state.templateId === 'standard'
          ? '/api/resume-builder/sample'
          : '/api/resume-builder/sample?template=finance-classic';
      }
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

    suggestionsBox?.addEventListener('change', event => {
      const box = event.target.closest('[data-tip-box]');
      if (!box) return;
      const idx = Number(box.value);
      if (box.checked) state.selectedTips.add(idx);
      else state.selectedTips.delete(idx);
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

    paper?.addEventListener('input', () => {
      readInlineEditsFromPaper();
      if (state.draft) updateStatus('正文已手动微调 · 导出 Word 将采用当前内容', '已编辑', 'ok');
    });

    pdfInput?.addEventListener('change', async () => {
      const file = pdfInput.files?.[0];
      pdfInput.value = '';
      if (!file || !state.resume) return;
      showToast(`正在上传「${file.name}」并提取纯文本…`);
      updateStatus('正在上传并提取纯文本（剥离原字体/样式）…', '解析中', 'info');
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
          updateStatus('简历纯文本已提取并自动匹配当前模板格式', '已同步', 'ok');
          showToast(`「${file.name}」已提取纯文本并同步了基本信息与 ${sync?.detected || 0} 段项目/比赛经历！`);
        } else {
          updateStatus('简历已上传', '已上传', 'ok');
          showToast(`简历「${file.name}」已保存到本设备！`);
        }
      } catch (err) {
        updateStatus('上传或解析失败', '失败', 'err');
        showToast(err.message || '上传简历失败，请确认是有效的 PDF 或 .docx 文件。');
      }
    });

    document.addEventListener('click', async event => {
      if (event.target.closest('[data-action="generate-draft"]')) { handleGenerateDraft(); return; }
      if (event.target.closest('[data-action="export-docx"]')) { handleExportDocx(); return; }
      if (event.target.closest('[data-action="save-version"]')) { handleSaveVersion(); return; }
      if (event.target.closest('[data-action="save-selection"]')) { handleSaveSelection(); return; }
      if (event.target.closest('[data-action="upload-pdf"]')) { pdfInput?.click(); return; }
      if (event.target.closest('[data-action="delete-resume-file"]')) {
        if (!state.resume?.file) return;
        if (!confirm(`确定删除已上传的简历文件「${state.resume.file.name}」吗？（如需同时清空所有经历、版本和收藏，请点击「初始化网站」）`)) return;
        try {
          state.resume = await api.deleteResumeFile(state.resume.revision, true);
          state.name = '';
          state.contact = '';
          state.draft = null;
          state.items = [];
          renderPdfStatus();
          renderPaper();
          updateStatus('已删除上传的简历文件', '已删除', 'warn');
          showToast('已删除已上传的简历文件及摘要。');
        } catch (err) {
          showToast(err.message || '删除简历失败。');
        }
        return;
      }
      if (event.target.closest('[data-action="reset-device"]')) {
        if (!confirm('确定要初始化网站并清空本设备上的全部数据吗？\n\n将彻底删除已上传简历、经历库、简历版本快照、申请记录与收藏，恢复为全新空白状态。')) return;
        showToast('正在清空本设备全部数据…');
        try {
          await api.resetDevice();
          showToast('网站已初始化完成，即将刷新…');
          setTimeout(() => location.reload(), 400);
        } catch (err) {
          showToast(err.message || '初始化失败。');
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
      const pill = event.target.closest('[data-template]');
      if (pill) {
        $$('[data-template]').forEach(item => item.setAttribute('aria-pressed', String(item === pill)));
        paper?.classList.toggle('compact', pill.dataset.template === 'compact');
        showToast(pill.dataset.template === 'compact' ? '预览已切换为紧凑单页。' : '预览已切换为专业单页。');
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
      updateStatus('正在加载岗位、经历素材与 Word 模板…', '加载中', 'info');
      try {
        const [feed, resume, builder] = await Promise.all([api.getJobs(), api.getResume(), api.getBuilder()]);
        state.jobs = (feed.jobs || []).slice().sort((a, b) => jobScore(b) - jobScore(a));
        state.resume = resume;
        state.builder = builder;
        state.name = resume.basics?.name || '';
        state.contact = resume.basics?.contact || '';

        if (templateSelect && builder.templates?.length) {
          templateSelect.innerHTML = builder.templates.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
          const preferred = builder.templates.find(t => t.id === 'finance-classic') || builder.templates[0];
          state.templateId = preferred.id;
          templateSelect.value = state.templateId;
        }
        renderDeepSeekBadge();
        renderPdfStatus();

        if (jobSelect) {
          jobSelect.innerHTML = state.jobs.length
            ? state.jobs.map(j => `<option value="${esc(j.id)}">[${jobScore(j)}分] ${esc(j.company)} · ${esc(j.title)}</option>`).join('')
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
            }
            if (savedVer.items?.length) {
              state.draft = {
                sections: savedVer.sections,
                profileRevision: savedVer.draftMeta?.profileRevision,
                basicsRevision: savedVer.draftMeta?.basicsRevision,
              };
              state.items = JSON.parse(JSON.stringify(savedVer.items));
            }
            renderPaper();
            updateStatus(`已载入历史版本「${savedVer.title}」`, '已载入快照', 'ok');
            return;
          }
        }

        state.selectedJobId = (paramJob && state.jobs.some(j => j.id === paramJob)) ? paramJob : (state.jobs[0]?.id || '');
        if (jobSelect) jobSelect.value = state.selectedJobId;
        renderJobMeta();
        updateStatus('已连接真实素材库 · 点击「DeepSeek 生成简历」定制正文', '就绪', 'ok');
      } catch (err) {
        updateStatus('加载失败：' + (err.message || '无法连接后端'), '离线', 'err');
        showToast(err.message || '无法加载后端数据，请通过 http://127.0.0.1:18777/app/ 访问。');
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
        contact: '',
        sections: [],
        items: null,
        sectionsLoaded: false,
        factsLabel: `基于经历库 r${v.profileRevision}${v.derivedFrom ? ' · 自历史版本继续' : ''}`,
        status: 'generated',
        statusText: '已生成',
        statusCls: 'ok',
        createdAt: fmtVersionTime(v.createdAt),
        boundApp: targetText || '未绑定投递',
        note: '服务端不可变快照：保存时的正文与事实引用已冻结，导出 Word 与保存时字节一致（带 SHA-256 校验）。',
        checksum: v.docxChecksum || '',
      };
    }

    async function loadServerVersionSections(v) {
      if (!v?.isServerVersion || v.sectionsLoaded) return v;
      const data = await api.getResumeVersion(v.id);
      const detail = data.version || {};
      v.sections = detail.sections || [];
      v.factsSnapshot = detail.factsSnapshot || [];
      v.factStatus = data.factStatus || [];
      v.factsMissing = data.factsMissing || 0;
      v.factsChanged = data.factsChanged || 0;
      v.sectionsLoaded = true;
      v.factsLabel = `基于经历库 r${detail.profileRevision ?? '?'}${detail.derivedFrom ? ' · 自历史版本继续' : ''} · ${detail.templateName || v.templateName}`;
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
        sections.push({ title: '课外活动', items: [{ title: '学工 / 校园活动', role: '', period: '', bullets: basics.campus.flatMap(cleanBulletLines) }] });
      }
      if (basics.skills?.length) {
        sections.push({ title: '其他信息', items: [{ title: '技能与证书', role: '', period: '', bullets: basics.skills.flatMap(cleanBulletLines) }] });
      }
      return {
        id: 'backend-current',
        isBackendBase: true,
        title: res.file ? `当前已上传 PDF · ${res.file.name}` : '当前后台基础档案',
        target: '通用基础简历（来自 /api/resume）',
        templateName: res.file ? `PDF 原件 (${Math.round(res.file.size / 1024)} KB)` : '后台结构化素材',
        name: basics.name || '未提取姓名',
        contact: basics.contact || '',
        sections,
        factsLabel: `${res.materials?.length || 0} 条后台素材`,
        status: 'generated',
        statusText: res.file ? '已上传 PDF' : '基础档案',
        statusCls: 'ok',
        createdAt: res.file?.updated ? res.file.updated.slice(0, 16).replace('T', ' ') : (res.summaryUpdated?.slice(0, 16).replace('T', ' ') || '实时读取'),
        boundApp: '基础底稿',
        note: res.file
          ? '这是你上传到后端的真实 PDF 简历及解析出的结构化素材。点击上方「下载已上传 PDF」可下载原件，或在「AI 简历」中针对具体岗位生成定制版本。'
          : '当前显示你在后端保存的真实基础资料。可在「AI 简历」中上传 PDF 或生成岗位定制版并保存快照。',
      };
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
        stageDoc.innerHTML = '<p class="ws-empty">正在读取服务端版本详情…</p>';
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
        note: v.isBackendBase ? '来自真实后台 /api/resume' : `版本快照 · 保存于 ${v.createdAt}`,
      });
      $$('.v-card', wall).forEach(card => {
        if (card.dataset.version === id) card.setAttribute('aria-current', 'true');
        else card.removeAttribute('aria-current');
      });
      if (meta.tag) meta.tag.textContent = v.isBackendBase
        ? 'Backend · 实时底稿'
        : (v.isServerVersion ? 'Server · 冻结快照' : 'Local · 本机快照');
      if (meta.title) meta.title.textContent = v.title;
      if (meta.sub) meta.sub.textContent = `${v.target} · ${v.createdAt}`;
      if (meta.status) { meta.status.textContent = v.statusText; meta.status.className = 'chip ' + v.statusCls; }
      if (meta.target) meta.target.textContent = v.target;
      if (meta.template) meta.template.textContent = v.templateName;
      if (meta.facts) meta.facts.textContent = v.factsLabel;
      if (meta.app) meta.app.textContent = v.boundApp || '未绑定投递';
      if (meta.note) meta.note.textContent = v.note;
      if (meta.created) meta.created.textContent = v.createdAt;
      if (meta.used) meta.used.textContent = v.boundApp || '未绑定投递';
      if (meta.editLink) meta.editLink.href = v.isBackendBase ? 'resume.html' : `resume.html?version=${encodeURIComponent(v.id)}`;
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

    function renderWall() {
      const q = (search?.value || '').trim().toLowerCase();
      const visible = allVersions.filter(v => {
        const stOk = activeStatus === 'all' || v.status === activeStatus;
        const textOk = !q || [v.title, v.target, v.templateName, v.boundApp].join(' ').toLowerCase().includes(q);
        return stOk && textOk;
      });
      if (countEl) countEl.textContent = `${visible.length} 个版本`;
      if (!visible.length) {
        wall.innerHTML = '<p class="ws-empty" style="grid-column:1/-1">没有匹配的版本。去 <a href="resume.html" style="text-decoration:underline">AI 简历</a> 生成并保存一个新版本试试。</p>';
        return;
      }
      wall.innerHTML = visible.map(v => {
        const firstItems = (v.sections || []).slice(0, 3).map(sec =>
          `<h4>${esc(sec.title)}</h4><p>${esc((sec.items || []).map(i => i.title).join(' · ') || '—')}</p>`
        ).join('');
        return `
          <article class="v-card${picked.includes(v.id) ? ' is-picked' : ''}" data-version="${esc(v.id)}" data-status="${esc(v.status)}" ${v.id === currentId ? 'aria-current="true"' : ''}>
            <div class="v-thumb">
              <div class="doc-mini" aria-hidden="true">
                <div class="mini-name"><b>${esc(v.name)}</b><span>${esc((v.contact || '').slice(0, 40))}</span></div>
                <p class="mini-work">${esc(v.target)}</p>
                ${firstItems}
              </div>
            </div>
            <div class="v-body">
              <div class="v-foot" style="justify-content:flex-start">
                <span class="chip ${esc(v.statusCls)}">${esc(v.statusText)}</span>
                <span class="chip">${v.isBackendBase ? '后台底稿' : v.isLocalVersion ? '本机' : esc(v.boundApp || '未绑定')}</span>
              </div>
              <h3>${esc(v.title)}</h3>
              <p>${esc(v.target)} · ${esc(v.createdAt)}</p>
              <div class="v-foot">
                <button class="mini-btn" type="button" data-open="${esc(v.id)}">展台查看</button>
                <button class="pick" type="button" data-pick="${esc(v.id)}" aria-pressed="${picked.includes(v.id)}">${picked.includes(v.id) ? '已选' : '比较'}</button>
              </div>
            </div>
          </article>`;
      }).join('');
      syncDock();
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
        loadError = err.message || '服务端版本列表加载失败';
      }
      // 本机旧数据（未登录时期的浏览器快照）继续只读展示，标注「本机」，不静默删除。
      const localSnaps = api.readVersions().map(v => ({ ...v, isLocalVersion: true }));
      allVersions = [
        ...(backendResume ? [buildBackendCurrentCard(backendResume)] : []),
        ...serverVersions,
        ...localSnaps,
      ];
      loadingVersions = false;
      syncStats();
      if (!allVersions.some(v => v.id === currentId)) currentId = allVersions[0]?.id || '';
      renderWall();
      if (currentId) openVersion(currentId);
      if (loadError) showToast('服务端版本加载失败：' + loadError);
    }

    wall.addEventListener('click', event => {
      const openBtn = event.target.closest('[data-open]');
      if (openBtn) { openVersion(openBtn.dataset.open, true); return; }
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
          showToast('已复制为新的服务端版本（来源标注为原版本）。');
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
        boundApp: '未绑定投递',
      };
      api.saveVersion(copy);
      currentId = copy.id;
      reloadVersions();
      showToast('已复制为新的独立版本快照。');
    });

    $('[data-vm-export]')?.addEventListener('click', async () => {
      const v = allVersions.find(item => item.id === currentId);
      if (!v) return;
      if (v.isServerVersion) {
        showToast('正在下载服务端冻结的 Word 版本…');
        try {
          const { blob, filename } = await api.exportResumeVersion(v.id);
          downloadBlob(blob, filename);
          showToast(`已下载冻结版本：${filename}（保存时字节，未重新渲染）`);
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
      showToast('正在按经典单栏 Word 模板导出 .docx…');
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
        showToast(`已导出标准 Word 简历：${filename}`);
      } catch (err) {
        showToast(err.message || '导出 Word 失败。');
      }
    });

    $('[data-vm-apply]')?.addEventListener('click', () => {
      const v = allVersions.find(item => item.id === currentId);
      if (!v) return;
      const today = api.todayIso();
      api.upsertApplication({
        id: 'app-' + (v.jobId || Date.now()),
        jobId: v.jobId || '',
        title: v.target || v.title,
        company: v.company || '自建投递',
        city: '待确认',
        stage: 'applied',
        versionId: v.id,
        versionTitle: v.title,
        nextAction: '等待简历筛选反馈',
        nextDate: today,
        updated: today,
        events: [{ date: today, type: 'follow', title: '已记录投递', note: `绑定简历版本：${v.title}` }],
        comms: [{ date: today, channel: '投递', text: `使用版本「${v.title}」记录投递`, status: '已记录' }],
      });
      if (!v.isBackendBase) {
        v.status = 'used';
        v.statusText = '已投递';
        v.statusCls = 'ok';
        v.boundApp = `${today} · ${v.target}`;
        api.saveVersion(v);
        reloadVersions();
      }
      showToast('已用此版本写入「申请记录」，可前往申请记录页追踪进度。');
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
        if (!confirm('确定要初始化网站并清空本设备上的全部数据吗？\n\n将彻底删除已上传简历、经历库、简历版本快照、申请记录与收藏，恢复为全新空白状态。')) return;
        showToast('正在清空本设备全部数据…');
        try {
          await api.resetDevice();
          showToast('网站已初始化完成，即将刷新…');
          setTimeout(() => location.reload(), 400);
        } catch (err) {
          showToast(err.message || '初始化失败。');
        }
      }
    });

    (async () => {
      try {
        backendResume = await api.getResume();
        if (pdfBtn) pdfBtn.hidden = !backendResume.file;
      } catch {}
      reloadVersions();
    })();
  }

  /* =========================================================
     05 · 申请记录（本机持久化 + 自动联动真实岗位截止日 & 简历版本）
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

    const TYPE_LABEL = { deadline: '截止', test: '笔试', interview: '面试', follow: '跟进' };
    const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
    const TONES = ['ink', 'leaf', 'sky', 'fruit'];

    const todayStr = api.todayIso();
    const todayDate = new Date(todayStr + 'T00:00:00');
    let calYear = todayDate.getFullYear();
    let calMonth = todayDate.getMonth();
    let selectedKey = null;
    let jobsCache = [];

    const pad = v => String(v).padStart(2, '0');
    const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
    const weekdayOf = date => WEEKDAYS[(date.getDay() + 6) % 7];

    function buildEventsMap() {
      const map = {};
      const push = (dateKey, evt) => {
        if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
        if (!map[dateKey]) map[dateKey] = [];
        map[dateKey].push(evt);
      };
      for (const app of api.readApplications()) {
        for (const ev of (app.events || [])) {
          push(ev.date, {
            type: ev.type || 'follow',
            title: `${app.title} · ${ev.title}`,
            time: ev.note || '全天',
            app: app.company || app.title,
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
      const apps = api.readApplications();
      const active = apps.filter(a => a.stage !== 'ended').length;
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
      if (calHeading) calHeading.innerHTML = `${calYear} 年 ${calMonth + 1} 月 <small>Month view</small>`;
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
        dayBody.innerHTML = '<p class="agenda-empty">这一天暂无安排。可在上方点击「记录事件」添加面试/笔试节点，或从「岗位探索」一键记录申请。</p>';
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
          : '<p class="agenda-empty">暂无近期截止或面试节点。</p>';
      }

      const doneIds = new Set(api.readTodos());
      const activeApps = api.readApplications().filter(a => a.stage !== 'ended');
      const items = activeApps.slice(0, 5).map(a => ({
        id: 'todo-' + a.id,
        title: a.nextAction || '跟进申请进度',
        sub: `${a.company} · ${a.title} · ${a.nextDate || a.updated}`,
        chip: a.stage === 'interview' ? ['面试中', 'warn'] : a.stage === 'test' ? ['笔试', 'info'] : ['跟进', ''],
      }));
      if (todoListEl) {
        todoListEl.innerHTML = items.length
          ? items.map(it => `
            <label class="agenda-check">
              <input type="checkbox" data-todo-id="${esc(it.id)}" ${doneIds.has(it.id) ? 'checked' : ''}>
              <span><b>${esc(it.title)}</b><br><span class="muted">${esc(it.sub)}</span></span>
              <span class="chip ${it.chip[1]}">${it.chip[0]}</span>
            </label>`).join('')
          : '<p class="agenda-empty">暂无进行中的申请待办。点击「新增申请」或从岗位探索页记录一条吧。</p>';
      }
      const left = items.filter(it => !doneIds.has(it.id)).length;
      if (todoCount) todoCount.textContent = left ? `${left} 项待办` : '已全部完成';
    }

    function stageTrackHtml(stage) {
      const steps = stage === 'ended'
        ? [['投递', 'done'], ['推进', 'done'], ['已结束', 'done']]
        : [
            ['投递', stage === 'applied' ? 'current' : 'done'],
            ['筛选/笔试', stage === 'test' ? 'current' : ['interview', 'offer'].includes(stage) ? 'done' : ''],
            ['面试', stage === 'interview' ? 'current' : stage === 'offer' ? 'done' : ''],
            ['结果', stage === 'offer' ? 'current' : ''],
          ];
      return `<span class="stage-track">${steps.map(([label, cls]) => `<span class="stage-step ${cls}"><i></i>${label}</span>`).join('')}</span>`;
    }

    function renderArchive() {
      const apps = api.readApplications();
      if (archiveSummaryEl) archiveSummaryEl.textContent = `Archive · ${apps.length} 条真实申请记录 · 点击行展开事件时间线`;
      if (!apps.length) {
        archiveListEl.innerHTML = '<div class="ws-empty" style="padding:24px">还没有申请记录。点击上方「新增申请」，或到 <a href="jobs.html" style="text-decoration:underline">岗位探索</a> 点击任意岗位的「记录申请」。</div>';
        return;
      }
      archiveListEl.innerHTML = apps.map((app, i) => `
        <div class="archive-row" data-app-id="${esc(app.id)}">
          <button class="archive-toggle" type="button" aria-expanded="false">
            <span class="company-mark" data-tone="${TONES[i % TONES.length]}">${esc((app.company || '申').slice(0, 1))}</span>
            <span class="archive-role">
              <strong>${esc(app.title)}</strong>
              <span>${esc(app.company)} · ${esc(app.city || '—')} · ${esc(app.versionTitle || '未绑定版本')}</span>
              ${stageTrackHtml(app.stage)}
            </span>
            <span class="archive-next"><b>${esc(app.nextAction || '待跟进')}</b><span>${esc(app.nextDate || app.updated || '')}</span></span>
            <span class="archive-ver"><b>${esc(app.versionTitle || '未绑定')}</b>更新 ${esc((app.updated || '').slice(5))}</span>
            <span class="archive-caret">›</span>
          </button>
          <div class="archive-expand">
            <div class="archive-col">
              <h4>事件时间线</h4>
              <div class="timeline">
                ${(app.events || []).map(ev => `<div class="timeline-item"><time>${esc((ev.date || '').slice(5))}</time><b>${esc(ev.title)}</b><span>${esc(TYPE_LABEL[ev.type] || '记录')} · ${esc(ev.note || '')}</span></div>`).join('')}
              </div>
            </div>
            <div class="archive-col">
              <h4>操作与记录</h4>
              <div class="comm-list">
                ${(app.comms || []).map(c => `<div class="comm"><b>${esc((c.date || '').slice(5))}</b><span>${esc(c.channel)} · ${esc(c.text)}</span><span class="chip">${esc(c.status || '已记录')}</span></div>`).join('')}
              </div>
              <div class="archive-more">
                <button class="mini-btn primary" type="button" data-add-evt-for="${esc(app.id)}">记录事件</button>
                ${app.stage !== 'ended' ? `<button class="mini-btn" type="button" data-end-app="${esc(app.id)}">结束申请</button>` : ''}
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
        const vers = api.readVersions();
        verPicker.innerHTML = '<option value="">未绑定版本</option>' +
          vers.map(v => `<option value="${esc(v.id)}">${esc(v.title)}</option>`).join('');
      }
      if (evtAppPicker) {
        const apps = api.readApplications();
        evtAppPicker.innerHTML = apps.length
          ? apps.map(a => `<option value="${esc(a.id)}">${esc(a.company)} · ${esc(a.title)}</option>`).join('')
          : '<option value="">请先新增申请</option>';
      }
    }

    jobPicker?.addEventListener('change', () => {
      const job = jobsCache.find(j => j.id === jobPicker.value);
      if (!job) return;
      $('[data-app-company]').value = job.company || '';
      $('[data-app-title]').value = job.title || '';
      $('[data-app-city]').value = (job.cities || []).join('/');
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
      const done = new Set(api.readTodos());
      if (box.checked) done.add(box.dataset.todoId);
      else done.delete(box.dataset.todoId);
      api.writeTodos([...done]);
      renderSidePanels(buildEventsMap());
    });

    document.addEventListener('click', event => {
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
        if (!api.readApplications().length) {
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
        const company = $('[data-app-company]')?.value.trim();
        const title = $('[data-app-title]')?.value.trim();
        if (!company || !title) { showToast('请填写公司名称与岗位名称。'); return; }
        const city = $('[data-app-city]')?.value.trim() || '待确认';
        const jobId = jobPicker?.value || '';
        const verId = verPicker?.value || '';
        const verObj = api.readVersions().find(v => v.id === verId);
        api.upsertApplication({
          id: 'app-' + (jobId || Date.now()),
          jobId,
          company,
          title,
          city,
          stage: 'applied',
          versionId: verId,
          versionTitle: verObj?.title || '未绑定版本',
          nextAction: '跟进简历筛选状态',
          nextDate: todayStr,
          updated: todayStr,
          events: [{ date: todayStr, type: 'follow', title: '已投递', note: verObj ? `绑定 ${verObj.title}` : '手动记录' }],
          comms: [{ date: todayStr, channel: '投递', text: `新增申请：${company} · ${title}`, status: '已记录' }],
        });
        if (appPanel) appPanel.hidden = true;
        $('[data-app-company]').value = '';
        $('[data-app-title]').value = '';
        renderAll();
        showToast('已保存申请记录！');
        return;
      }
      if (event.target.closest('[data-action="save-new-event"]')) {
        const appId = evtAppPicker?.value;
        const type = $('[data-evt-type]')?.value || 'follow';
        const date = $('[data-evt-date]')?.value || todayStr;
        const title = $('[data-evt-title]')?.value.trim();
        const note = $('[data-evt-note]')?.value.trim() || '';
        if (!appId || !title) { showToast('请选择申请并填写事项标题。'); return; }
        const list = api.readApplications();
        const target = list.find(a => a.id === appId);
        if (!target) return;
        target.events = [...(target.events || []), { date, type, title, note }];
        target.comms = [...(target.comms || []), { date, channel: TYPE_LABEL[type] || '记录', text: `${title}${note ? ' · ' + note : ''}`, status: '已记录' }];
        target.nextAction = title;
        target.nextDate = date;
        target.updated = todayStr;
        if (type === 'interview') target.stage = 'interview';
        else if (type === 'test' && target.stage === 'applied') target.stage = 'test';
        api.writeApplications(list);
        if (evtPanel) evtPanel.hidden = true;
        $('[data-evt-title]').value = '';
        $('[data-evt-note]').value = '';
        renderAll();
        showToast('已记录该事件并同步到日历！');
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
        const list = api.readApplications();
        const target = list.find(a => a.id === endBtn.dataset.endApp);
        if (!target || !confirm(`确定将「${target.company} · ${target.title}」标记为已结束归档？`)) return;
        target.stage = 'ended';
        target.nextAction = '已归档';
        target.updated = todayStr;
        target.events = [...(target.events || []), { date: todayStr, type: 'follow', title: '结束申请', note: '归档保留历史' }];
        api.writeApplications(list);
        renderAll();
        showToast('该申请已归档。');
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
      try {
        const feed = await api.getJobs();
        jobsCache = feed.jobs || [];
      } catch {}
      renderAll();
    })();
  }

  /* ---------- page router ---------- */
  const page = document.body.dataset.wsPage;
  if (page === 'resume') initResume();
  if (page === 'versions') initVersions();
  if (page === 'applications') initApplications();
})();
