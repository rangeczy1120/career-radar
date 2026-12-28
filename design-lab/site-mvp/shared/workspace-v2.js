/* MOOWORK 功能页 V2 · 真实业务接口接入版
 * 负责 experience.html（经历库）与 jobs.html（岗位探索）。
 * 通过 shared/api-client.js 与同源 /api/career-profile、/api/jobs 通信。
 * Icons: Lucide (ISC) inline paths — see shared/LUCIDE_LICENSE.txt.
 */
(() => {
  'use strict';

  const api = window.MooworkAPI;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isMobile = () => matchMedia('(max-width: 920px)').matches;
  const cleanPua = value => String(value ?? '').replace(/[\uE000-\uF8FF]+\s*/gu, '').replace(/\s+/g, ' ').trim();
  const esc = value => String(value ?? '').replace(/[\uE000-\uF8FF]/gu, '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  // 部分检索来源会把站点域名写进方向标签（如 zhihu.com），不应当成「方向」展示
  const looksLikeUrl = value => /^(?:https?:\/\/|www\.)/i.test(value) || /^[a-z0-9-]+(?:\.[a-z0-9-]+)+(?:[:/?#].*)?$/i.test(value);

  /* ---------- toast ---------- */
  const toast = document.createElement('div');
  toast.className = 'v2-toast';
  toast.setAttribute('role', 'status');
  document.body.append(toast);
  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 3200);
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-toast]');
    if (!trigger) return;
    if (trigger.tagName === 'A' && /^https?:/i.test(trigger.getAttribute('href') || '')) return;
    event.preventDefault();
    showToast(trigger.getAttribute('data-toast') || '提示');
  });

  /* =========================================================
     经历库（真实接入 /api/career-profile）
     ========================================================= */
  function initExperience() {
    const listEl = $('[data-exp-list]');
    const detailEl = $('[data-exp-detail]');
    const galleryEl = $('[data-exp-gallery]');
    const browserEl = $('[data-exp-browser]');
    const searchEl = $('[data-exp-search]');
    const countEl = $('[data-exp-count]');
    const fileInput = $('[data-material-file]');
    const resumeImportInput = $('[data-resume-import]');
    if (!listEl || !detailEl) return;

    const TYPE_TO_UI = {
      project: '项目经历',
      internship: '实习经历',
      employment: '实习经历',
      organization: '校园活动',
      competition: '比赛经历',
      research: '比赛经历',
      skill: '技能',
      education: '教育背景',
      other: '其他经历',
    };
    const UI_TO_TYPE = {
      '教育背景': 'education',
      '项目经历': 'project',
      '实习经历': 'internship',
      '校园活动': 'organization',
      '比赛经历': 'competition',
      '其他经历': 'other',
      '技能': 'skill',
    };
    const FACT_STATUS_META = {
      evidence_checked: { label: '已核对', kind: 'ok' },
      user_confirmed: { label: '本人确认', kind: 'ok' },
      pending: { label: '待确认', kind: 'warn' },
      disputed: { label: '有争议', kind: 'err' },
      rejected: { label: '已否决', kind: 'err' },
    };
    const FACT_KIND_LABELS = {
      background: '背景', affiliation: '单位', period: '时间', responsibility: '职责',
      method: '方法', contribution: '贡献', outcome: '成果', skill: '技能', credential: '证书', legacy_note: '原素材',
    };
    /* 文本相似度（字符二元组 Dice 系数），用于把「微调过的行」识别为同一条事实的修订。 */
    function textSimilarity(a, b) {
      const x = String(a || '').trim();
      const y = String(b || '').trim();
      if (!x || !y) return 0;
      if (x === y) return 1;
      if (x.includes(y) || y.includes(x)) return 0.9;
      const grams = s => {
        const map = new Map();
        for (let i = 0; i < s.length - 1; i++) {
          const g = s.slice(i, i + 2);
          map.set(g, (map.get(g) || 0) + 1);
        }
        return map;
      };
      const ga = grams(x);
      const gb = grams(y);
      let total = 0;
      let inter = 0;
      for (const [g, n] of ga) {
        total += n;
        const m = gb.get(g);
        if (m) inter += Math.min(n, m);
      }
      for (const n of gb.values()) total += n;
      return total ? (2 * inter) / total : 0;
    }

    /* 将旧事实池与表单文本行对齐：先精确匹配，剩余行按顺序与相似度达标的旧事实配对。
     * 返回与 lines 等长的数组，pairs[i] 为第 i 行对应的旧事实（null 表示新增行）。
     * 未被任何行配对的旧事实由调用方视为用户主动删除。 */
    function alignFactLines(oldPool, lines) {
      const pairs = new Array(lines.length).fill(null);
      const used = new Set();
      const byText = new Map();
      oldPool.forEach((fact, idx) => {
        if (!byText.has(fact.text)) byText.set(fact.text, []);
        byText.get(fact.text).push(idx);
      });
      lines.forEach((line, i) => {
        const bucket = byText.get(line);
        if (bucket && bucket.length) {
          const idx = bucket.shift();
          pairs[i] = oldPool[idx];
          used.add(idx);
        }
      });
      const pending = oldPool.map((fact, idx) => idx).filter(idx => !used.has(idx));
      lines.forEach((line, i) => {
        if (pairs[i]) return;
        const pos = pending.findIndex(idx => textSimilarity(oldPool[idx].text, line) >= 0.35);
        if (pos >= 0) {
          const idx = pending.splice(pos, 1)[0];
          pairs[i] = oldPool[idx];
        }
      });
      return pairs;
    }

    const state = {
      raw: null,
      revision: 'new',
      records: [],
      projectSources: new Map(), // projectId -> { loaded, sources: [], detailCache: Map }
      selected: null,
      query: '',
      type: 'all',
      view: 'list',
      mode: 'view',
      previewMaterial: null,
      editingFact: null,
      mobileDetail: false,
      busy: false,
      formBaseline: null, // 编辑表单初始展示的文本行（保存时用于区分「用户删除」与「表单未展示」）
      personaTargetId: '', // 正在编辑的个人形象经历 id（空=新建）
      eduTargetId: '', // 正在编辑的教育背景经历 id（空=新建）
    };

    const typeButtons = $$('[data-type-filter]');
    const viewButtons = $$('[data-view]');

    function formatDate(val) {
      return val ? String(val).replace(/-/g, '.') : '';
    }

    function parseSchemaDate(raw) {
      const cleaned = String(raw || '').trim().replace(/[./]/g, '-');
      if (!cleaned) return null;
      if (/^\d{4}$/.test(cleaned)) return { value: cleaned, precision: 'year' };
      const ym = cleaned.match(/^(\d{4})-(\d{1,2})$/);
      if (ym) return { value: `${ym[1]}-${ym[2].padStart(2, '0')}`, precision: 'month' };
      const ymd = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (ymd) return { value: `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`, precision: 'day' };
      throw new Error('时间格式请填写如 2026、2026.03 或 2026-03-15');
    }

    function buildRecord(exp, evidenceMap) {
      const uiType = TYPE_TO_UI[exp.type] || '项目经历';
      const startVal = exp.period?.start?.value || '';
      const endVal = exp.period?.status === 'ongoing' ? '至今' : (exp.period?.end?.value || '');
      const startFmt = formatDate(startVal);
      const endFmt = endVal === '至今' ? '至今' : formatDate(endVal);
      const dates = startFmt && endFmt ? `${startFmt} – ${endFmt}` : (startFmt || (exp.type === 'skill' ? '持续更新' : '未填写时间'));
      const yearMatch = /^(\d{4})/.exec(startVal);
      const group = yearMatch ? yearMatch[1] : (exp.type === 'skill' ? '持续' : '未分年');
      const sort = Number(startVal.replace(/-/g, '').slice(0, 6)) || 0;

      const brief = exp.brief || {};
      const cleanLine = s => String(s || '').trim().replace(/^(?:[-–—*•·▪▸◆])\s*/, '');
      const activeFacts = (exp.facts || []).filter(f => f.verification?.status !== 'rejected');
      const verifiedCount = activeFacts.filter(f => ['user_confirmed', 'evidence_checked'].includes(f.verification?.status)).length;
      const hasBrief = Boolean(brief.overview || brief.contribution || brief.methods || brief.outcomes || brief.notes);

      let status = '待确认';
      let statusKind = 'warn';
      if (activeFacts.some(f => f.verification?.status === 'evidence_checked')) {
        status = '证据已核对'; statusKind = 'ok';
      } else if (verifiedCount > 0 && verifiedCount === activeFacts.length) {
        status = '本人确认'; statusKind = 'ok';
      } else if (activeFacts.length && verifiedCount === 0) {
        status = '待确认'; statusKind = 'warn';
      } else if (verifiedCount > 0 || hasBrief) {
        status = hasBrief && !verifiedCount ? '已有简介' : '部分已确认';
        statusKind = hasBrief ? 'info' : 'warn';
      } else if (!activeFacts.length) {
        status = '待补充'; statusKind = 'warn';
      }

      const isOtherRecord = exp.type === 'other' || exp.type === 'skill';
      const isEducationRecord = exp.type === 'education';
      const otherLines = isOtherRecord || isEducationRecord ? activeFacts.map(f => String(f.text || '').trim()).filter(Boolean) : [];
      const summary = brief.overview?.trim()
        || (isEducationRecord
          ? (activeFacts.find(f => /(?:专业|学历|本科|学士|硕士|博士|在读)/.test(String(f.text || '')))?.text || '')
          : '')
        || cleanLine(brief.notes?.trim().split(/\r?\n/)[0])
        || activeFacts.find(f => f.kind === 'background' || f.kind === 'legacy_note')?.text
        || activeFacts[0]?.text
        || '暂无概括描述，点击「编辑」补充。';

      const contributions = [];
      if (brief.contribution?.trim()) contributions.push(...brief.contribution.split(/\r?\n/).map(s => s.trim()).filter(line => line && line !== summary));
      if (brief.methods?.trim()) contributions.push('技术与方法：' + brief.methods.trim());
      if (!contributions.length) {
        activeFacts
          .filter(f => !['outcome', 'credential'].includes(f.kind))
          .forEach(f => { if (f.text !== summary) contributions.push(f.text); });
      }
      if (!contributions.length && brief.notes?.trim()) {
        const noteLines = brief.notes.split(/\r?\n/).map(cleanLine).filter(Boolean);
        // 首行已作为摘要展示时不重复出现在贡献列表中
        contributions.push(...(noteLines[0] === summary ? noteLines.slice(1) : noteLines).filter(line => line !== summary));
      }

      const outcomes = [];
      if (brief.outcomes?.trim()) outcomes.push(...brief.outcomes.split(/\r?\n/).map(s => s.trim()).filter(Boolean));
      if (!outcomes.length) {
        activeFacts
          .filter(f => ['outcome', 'credential'].includes(f.kind))
          .forEach(f => outcomes.push(f.text));
      }
      if (!outcomes.length) {
        // 旧数据兜底：自动从事实文本中提取获奖/成就语句，填充成果摘要
        const achPrefix = /^(?:(?:作品|项目|团队|小组|本人|个人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得|取得|入选)|获奖|荣誉[：:])/;
        const achCore = /(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围(?:奖|名单)?|提名奖?|最佳[^，。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^，。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|(?:优秀|先进)(?:个人|团队|学生|干部|志愿者|毕业生|作品)?|标兵|荣誉称号|立项|结项|专利|软著|著作权)/i;
        const achClause = /((?:团队|作品|项目|小组|个人|本人)?\s*(?:荣获|获得|斩获|夺得|获评|被评为|获|摘得|取得|入选)[^。；;\n]{0,48}?(?:特等奖|一等奖|二等奖|三等奖|金奖|银奖|铜奖|优秀奖|优胜奖|佳作奖|创意奖|人气奖|优秀入围奖|入围奖|入围|提名奖?|最佳[^。；;\n]{0,12}奖?|冠军|亚军|季军|殿军|前[一二三1-3]名|第[一二三四五六七八九十百\d]{1,3}名|TOP\s*\d+|(?:省|国家|国|校|院|市)级[^。；;\n]{0,8}(?:奖|立项|荣誉)|奖学金|标兵|荣誉称号|立项|结项|专利|软著|著作权)(?:[、，,][^。；;\n]{0,18}?(?:入围奖|奖|入围|第[一二三四五六七八九十\d]{1,3}名|等奖))?)/gi;
        const found = [];
        activeFacts.forEach(f => {
          const textLine = String(f.text || '').trim();
          if (!textLine) return;
          if (achPrefix.test(textLine) && achCore.test(textLine)) { found.push(textLine); return; }
          for (const m of textLine.matchAll(achClause)) {
            const clause = String(m[1] || '').replace(/^[，,、；;\s]+|[，,、；;\s]+$/g, '').trim();
            if (clause && achCore.test(clause)) found.push(clause);
          }
        });
        outcomes.push(...new Set(found));
      }

      const facts = (exp.facts || []).map((f, idx) => {
        const meta = FACT_STATUS_META[f.verification?.status] || FACT_STATUS_META.pending;
        const evList = (f.evidenceIds || []).map(id => evidenceMap.get(id)).filter(Boolean);
        return {
          id: f.id,
          code: `F-${String(idx + 1).padStart(2, '0')}`,
          kindCode: f.kind,
          kindLabel: FACT_KIND_LABELS[f.kind] || '事实',
          text: f.text,
          scope: f.scope,
          rawStatus: f.verification?.status || 'pending',
          status: meta.label,
          kind: meta.kind,
          source: evList.length ? evList.map(e => e.label).join(' · ')
            : (f.provenance === 'document_extraction' ? '简历导入' : f.provenance === 'interview' ? '访谈记录' : '手动记录'),
          material: evList[0]?.id || null,
        };
      });

      // 合并引用的证据片段 + 已加载的项目原件
      const evIds = new Set();
      (exp.facts || []).forEach(f => (f.evidenceIds || []).forEach(id => evIds.add(id)));
      const materials = [];
      for (const id of evIds) {
        const ev = evidenceMap.get(id);
        if (!ev) continue;
        materials.push({
          id: ev.id,
          isProjectSource: false,
          name: ev.label || '证据记录',
          meta: ev.kind === 'resume_excerpt' ? '简历同步摘录' : ev.kind === 'legacy_material' ? '历史素材' : '证据片段',
          status: ev.missing ? '缺失' : '已关联',
          kind: ev.missing ? 'err' : 'info',
          preview: ev.excerpt ? {
            title: ev.label || '证据摘录',
            subtitle: ev.location?.section || ev.kind || '原文片段',
            lines: ev.excerpt.split(/\r?\n/).filter(Boolean),
            url: ev.url || null,
          } : null,
        });
      }

      const psState = state.projectSources.get(exp.id);
      if (psState?.sources?.length) {
        for (const src of psState.sources) {
          const detail = psState.detailCache.get(src.id);
          materials.unshift({
            id: 'src:' + src.id,
            sourceId: src.id,
            isProjectSource: true,
            name: src.name || src.id,
            meta: [src.format ? src.format.toUpperCase() : '', src.sections ? `${src.sections} 段` : '', src.addedAt ? src.addedAt.slice(0, 10) : ''].filter(Boolean).join(' · '),
            status: '项目原件',
            kind: 'ok',
            downloadUrl: api.projectSourceDownloadUrl(exp.id, src.id),
            preview: detail ? {
              title: detail.name,
              subtitle: `${(detail.format || '').toUpperCase()} · ${(detail.sections || []).length} 个可读片段`,
              lines: (detail.sections || []).slice(0, 6).map(s => `[${s.label}] ${s.text.slice(0, 320)}${s.text.length > 320 ? '…' : ''}`),
              url: detail.url || null,
            } : null,
          });
        }
      }

      const roleFact = activeFacts.find(f => f.kind === 'affiliation' || f.kind === 'responsibility');
      return {
        id: exp.id,
        rawExp: exp,
        isProject: exp.type === 'project' || exp.type === 'competition',
        title: exp.title,
        type: uiType,
        rawType: exp.type,
        isOther: isOtherRecord,
        isEducation: isEducationRecord,
        otherLines,
        group,
        start: startFmt,
        end: endFmt,
        dates,
        sort,
        org: exp.organization || (exp.type === 'project' ? '个人 / 团队项目' : exp.type === 'education' ? '' : '未填写组织'),
        role: (exp.tags && exp.tags.length ? exp.tags.slice(0, 3).join(' · ') : (roleFact ? roleFact.text.slice(0, 24) : uiType)),
        status,
        statusKind,
        summary,
        contributions: contributions.length ? contributions : ['暂无详细职责，点击「编辑」补充。'],
        outcomes: outcomes.length ? outcomes : ['暂无成果记录，点击「编辑」补充。'],
        otherFactCount: activeFacts.filter(f => !['contribution', 'outcome', 'credential', 'background', 'legacy_note'].includes(f.kind)).length,
        facts,
        materials,
      };
    }

    function syncFromProfile(data) {
      state.raw = data;
      state.revision = data.revision || 'new';
      const profile = data.profile || { experiences: [], evidence: [] };
      const evidenceMap = new Map((profile.evidence || []).map(e => [e.id, e]));
      state.records = (profile.experiences || [])
        .filter(exp => exp.state !== 'archived')
        .map(exp => buildRecord(exp, evidenceMap));
    }

    async function loadProjectSourcesFor(expId) {
      const rec = state.records.find(r => r.id === expId);
      if (!rec || !rec.isProject) return;
      if (state.projectSources.get(expId)?.loaded) return;
      try {
        const res = await api.getProjectSources(expId);
        const existing = state.projectSources.get(expId) || { loaded: false, sources: [], detailCache: new Map() };
        existing.loaded = true;
        existing.sources = res.sources || [];
        state.projectSources.set(expId, existing);
        if (state.raw) {
          syncFromProfile(state.raw);
          renderToolbar();
          renderList();
          if (state.selected === expId && state.mode === 'view') renderDetail();
        }
      } catch {}
    }

    async function loadSourceDetail(expId, sourceId) {
      const ps = state.projectSources.get(expId);
      if (!ps) return;
      if (!ps.detailCache.has(sourceId)) {
        try {
          const res = await api.getProjectSourceDetail(expId, sourceId);
          if (res.source) ps.detailCache.set(sourceId, res.source);
          if (state.raw) syncFromProfile(state.raw);
        } catch (err) {
          showToast(err.message || '读取原件内容失败');
        }
      }
      renderDetail();
    }

    const countVerified = () => state.records.reduce((sum, r) =>
      sum + r.facts.filter(f => ['user_confirmed', 'evidence_checked'].includes(f.rawStatus)).length, 0);
    const countMaterials = () => state.records.reduce((sum, r) => sum + r.materials.length, 0);

    function filtered() {
      const query = state.query.trim().toLowerCase();
      return state.records.filter(record => {
        const typeOk = state.type === 'all' || record.type === state.type;
        if (!typeOk) return false;
        if (!query) return true;
        const haystack = [
          record.title, record.org, record.role, record.summary,
          ...record.contributions, ...record.outcomes,
          ...record.facts.map(f => f.text), ...record.materials.map(m => m.name)
        ].join(' ').toLowerCase();
        return haystack.includes(query);
      }).sort((a, b) => b.sort - a.sort || a.title.localeCompare(b.title, 'zh-CN'));
    }

    function ensureSelection() {
      const list = filtered();
      if (!list.some(record => record.id === state.selected)) {
        state.selected = list[0]?.id || null;
        state.previewMaterial = null;
      }
      return list;
    }

    function renderToolbar() {
      // 工具栏不再展示统计计数（信息精简）；筛选仅按类型过滤
      typeButtons.forEach(button => button.setAttribute('aria-pressed', String(state.type === (button.dataset.typeFilter || 'all'))));
    }

    function renderList(list = filtered()) {
      if (!list.length) {
        const hasAny = state.records.length > 0;
        listEl.innerHTML = `<div class="v2-empty">
            <span class="v2-empty-mark" aria-hidden="true"></span>
            <p class="v2-empty-kicker">${hasAny ? 'EXPERIENCE · NO MATCH' : 'EXPERIENCE · 00 RECORDS'}</p>
            <strong>${hasAny ? '没有匹配的经历' : '经历库暂时为空'}</strong>
            <p>${hasAny ? '换一个关键词或类型，或者清除筛选。' : '从这里整理经历，后续简历都从这些内容里取材。'}</p>
            ${hasAny ? '' : `<ol class="v2-guide">
              <li><span class="n">STEP 01</span><div><b>从简历导入</b><span>上传 PDF/DOCX，自动读取姓名、教育、实习与项目经历（也可「新建经历」手动录入）</span></div></li>
              <li><span class="n">STEP 02</span><div><b>核对事实</b><span>打开经历逐条核对，点「本人确认」；有原件可「上传项目原件」作为证据</span></div></li>
              <li><span class="n">STEP 03</span><div><b>用于求职</b><span>确认后的事实才会用于岗位匹配与 AI 简历生成</span></div></li>
            </ol>`}
          </div>
          ${hasAny ? '<div style="padding:12px 20px"><button class="v2-textbtn" type="button" data-reset-filters>清除筛选</button></div>' : ''}`;
        return;
      }
      listEl.innerHTML = list.map(record => `
          <button class="v2-row" type="button" data-select="${esc(record.id)}" aria-current="${String(record.id === state.selected)}">
            <span class="v2-row-top"><span class="v2-row-type">${esc(record.type)}</span>${record.isOther ? '' : `<span>${esc(record.dates)}</span>`}</span>
            <span class="v2-row-title">${esc(record.title)}</span>
            ${record.isOther ? '' : `<span class="v2-row-org">${esc([record.org, record.role].filter(Boolean).join(' · '))}</span>`}
            <span class="v2-row-summary">${esc(record.summary)}</span>
            <span class="v2-row-meta">
              <span class="v2-status" data-kind="${record.statusKind}">${esc(record.status)}</span>
            </span>
          </button>
        `).join('');
    }

    function updateRowSelection() {
      $$('.v2-row', listEl).forEach(button => {
        button.setAttribute('aria-current', String(button.dataset.select === state.selected));
      });
    }

    function renderView(record) {
      const pendingCount = record.facts.filter(fact => fact.rawStatus === 'pending').length;
      const facts = record.facts.length ? `
        <table class="v2-facts">
          <thead><tr><th>事实</th><th>来源</th><th>状态</th><th>核验操作</th></tr></thead>
          <tbody>${record.facts.map(fact => {
            const isApproved = ['user_confirmed', 'evidence_checked'].includes(fact.rawStatus);
            const nextStatus = isApproved ? 'pending' : 'user_confirmed';
            const btnLabel = isApproved ? '设为待核' : '本人确认';
            if (state.editingFact === fact.id) {
              return `
              <tr class="is-editing">
                <td class="fact-main">
                  <span class="fact-id">${esc(fact.code)}</span><span class="fact-edit-label">修改这条事实</span>
                  <textarea class="v2-fact-edit" data-fact-edit-input="${esc(fact.id)}" rows="3" aria-label="修改事实内容">${esc(fact.text)}</textarea>
                  <p class="v2-fact-edit-hint">保存后该事实会重置为「待确认」，请核对后再确认。</p>
                </td>
                <td class="fact-source">${esc(fact.source)}</td>
                <td class="fact-status"><span class="v2-status" data-kind="${fact.kind}">${esc(fact.status)}</span></td>
                <td class="fact-action">
                  <span class="fact-actions">
                    <button class="v2-textbtn" type="button" data-save-fact-edit="${esc(fact.id)}">保存修改</button>
                    <button class="v2-textbtn" type="button" data-cancel-fact-edit>取消</button>
                  </span>
                </td>
              </tr>`;
            }
            return `
            <tr>
              <td class="fact-main"><span class="fact-id">${esc(fact.code)}</span><span class="fact-text">${esc(fact.text)}</span></td>
              <td class="fact-source">${esc(fact.source)}</td>
              <td class="fact-status"><span class="v2-status" data-kind="${fact.kind}">${esc(fact.status)}</span></td>
              <td class="fact-action">
                <span class="fact-actions">
                  <button class="v2-textbtn" type="button" data-review-fact="${esc(fact.id)}" data-next-status="${nextStatus}">${btnLabel}</button>
                  <button class="v2-textbtn" type="button" data-edit-fact="${esc(fact.id)}">事实有误</button>
                  ${fact.material ? `<button class="v2-textbtn" type="button" data-material="${esc(fact.material)}">查看</button>` : ''}
                </span>
              </td>
            </tr>`;
          }).join('')}</tbody>
        </table>` : `<p class="v2-note">尚未添加结构化事实。点击右上角「编辑」补充职责与成果后，确认事实即可供 AI 简历引用。</p>`;

      const materials = record.materials.length ? `
        <div class="v2-materials">${record.materials.map(material => `
          <div class="v2-material">
            ${icon('file-text')}
            <span class="v2-material-main"><span class="v2-material-name">${esc(material.name)}</span><span class="v2-material-meta">${esc(material.meta)}</span></span>
            <span class="v2-status" data-kind="${material.kind}">${esc(material.status)}</span>
            <span class="v2-material-actions">
              ${(material.preview || material.isProjectSource) ? `<button class="v2-textbtn" type="button" data-material="${esc(material.id)}" aria-expanded="${String(material.id === state.previewMaterial)}">${material.id === state.previewMaterial ? '收起' : '查看'}</button>` : ''}
              ${material.downloadUrl ? `<a class="v2-textbtn" href="${esc(material.downloadUrl)}" download>下载</a>` : ''}
              ${material.isProjectSource ? `<button class="v2-textbtn is-danger" type="button" data-source-delete="${esc(material.sourceId)}">删除</button>` : ''}
            </span>
          </div>`).join('')}</div>` : `<p class="v2-note">${record.isProject ? '尚未上传项目原件。点击右上角「上传项目原件」即可上传项目文档或 ZIP 压缩包（≤500 MiB）。' : '当前经历暂无关联文档摘录。'}</p>`;

      const previewMaterial = record.materials.find(material => material.id === state.previewMaterial);
      const preview = previewMaterial ? `
        <div class="v2-material-preview" data-material-preview>
          ${previewMaterial.preview ? `
          <div class="v2-doc">
            <div class="v2-doc-head"><h3>${esc(previewMaterial.preview.title)}</h3><span>${esc(previewMaterial.preview.subtitle)}</span></div>
            ${previewMaterial.preview.lines.map(line => `<p>${esc(line)}</p>`).join('')}
            <div class="v2-doc-foot">已连接真实资料库 · 支持原件追溯</div>
          </div>` : `<div class="v2-doc"><p>正在读取原件内容…</p></div>`}
          <div class="v2-preview-meta">
            <span>${esc(previewMaterial.name)} · ${esc(previewMaterial.meta)}</span>
            <span class="v2-preview-actions">
              ${previewMaterial.downloadUrl ? `<a class="v2-textbtn" href="${esc(previewMaterial.downloadUrl)}" download>下载原件</a>` : previewMaterial.preview?.url ? `<a class="v2-textbtn" href="${esc(previewMaterial.preview.url)}" target="_blank" rel="noopener noreferrer">打开链接</a>` : ''}
              ${previewMaterial.isProjectSource ? `<button class="v2-textbtn is-danger" type="button" data-source-delete="${esc(previewMaterial.sourceId)}">删除原件</button>` : ''}
              <button class="v2-textbtn" type="button" data-material-close>收起</button>
            </span>
          </div>
        </div>` : '';

      return `
        <button class="v2-detail-back" type="button" data-back>${icon('chevron-left')}返回列表</button>
        <div class="v2-detail-head">
          <div class="v2-detail-head-main">
            <p class="v2-detail-kicker">${record.isOther ? esc(record.type) : (record.isEducation && !record.dates ? esc(record.type) : `${esc(record.type)} · ${esc(record.dates)}`)}</p>
            <h2 class="v2-detail-title" tabindex="-1">${esc(record.title)}</h2>
            ${record.isOther ? '' : `<p class="v2-detail-meta">${record.org && record.org !== '未填写组织' ? `<span>${esc(record.org)}</span>` : ''}${record.role && record.role !== record.type && record.role !== '未填写组织' ? `<span>${esc(record.role)}</span>` : ''}</p>`}
          </div>
          <div class="v2-detail-actions">
            <span class="v2-status" data-kind="${record.statusKind}">${esc(record.status)}</span>
            <button class="v2-btn v2-btn--sm" type="button" data-action="edit">${icon('pencil')}编辑</button>
            <button class="v2-btn v2-btn--sm" type="button" data-action="archive">删除</button>
          </div>
        </div>
        ${record.isOther ? `<section class="v2-section">
          <div class="v2-section-head"><h2>概述</h2></div>
          ${record.otherLines.length
            ? `<ul class="v2-bullets">${record.otherLines.map(line => `<li>${esc(line)}</li>`).join('')}</ul>`
            : '<p class="v2-note">暂无内容，点击「编辑」补充。</p>'}
        </section>` : record.isEducation ? `<section class="v2-section">
          <div class="v2-section-head"><h2>教育信息</h2></div>
          ${record.otherLines.length
            ? `<ul class="v2-bullets">${record.otherLines.map(line => `<li>${esc(line)}</li>`).join('')}</ul>`
            : '<p class="v2-note">暂无教育信息，点击「编辑」补充。</p>'}
        </section>` : `<p class="v2-detail-summary">${esc(record.summary)}</p>
        <section class="v2-section">
          <div class="v2-section-head"><h2>职责与贡献</h2></div>
          ${record.contributions.every(item => item.startsWith('暂无'))
            ? `<p class="v2-note">${esc(record.contributions[0])}</p>`
            : `<ul class="v2-bullets">${record.contributions.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`}
        </section>
        <section class="v2-section">
          <div class="v2-section-head"><h2>成果摘要</h2></div>
          ${record.outcomes.every(item => item.startsWith('暂无'))
            ? `<p class="v2-note">${esc(record.outcomes[0])}</p>`
            : `<ul class="v2-bullets">${record.outcomes.map(item => `<li>${esc(item)}</li>`).join('')}</ul>`}
        </section>`}
        <section class="v2-section">
          <div class="v2-section-head">
            <h2>相关事实 <small>${record.facts.length} 条</small></h2>
            ${pendingCount ? `<button class="v2-btn v2-btn--moss v2-btn--sm v2-confirm-all" type="button" data-confirm-all-facts>一键确认全部（${pendingCount} 条待确认）</button>` : ''}
          </div>
          ${facts}
        </section>
        <section class="v2-section">
          <div class="v2-section-head"><h2>材料 <small>${record.materials.length} 份</small></h2></div>
          ${materials}
          ${preview}
        </section>
        <p class="v2-note" style="margin-top:18px">将事实设为「本人确认」或完善项目简介后，即可在 <a href="resume.html">AI 简历</a> 中选用。</p>
      `;
    }

    // 教育背景专用表单：学校 / 专业学历 / 时间 / 城市 / 绩点排名 / 荣誉奖学金 / 主要科目 / 其他补充
    function renderEducationForm(record) {
      const raw = record?.rawExp;
      const facts = (raw?.facts || []).filter(f => f.verification?.status !== 'rejected').map(f => String(f.text || '').trim()).filter(Boolean);
      const stripLabel = (line, re) => line.replace(re, '').trim();
      const pick = (re, exclude = []) => facts.find(line => re.test(line) && !exclude.some(x => line.includes(x))) || '';
      const major = (raw?.tags || [])[0] || '';
      const city = facts.filter(line => /^城市[：:]/.test(line)).map(line => stripLabel(line, /^城市[：:]\s*/)).join('；')
        || facts.find(line => line.length <= 10 && /(?:中国|省|市|广州|深圳|北京|上海|珠海|校区)/.test(line) && !/\d/.test(line)) || '';
      const gpaFacts = facts.filter(line => /^(?:GPA|绩点|排名|绩点\s*\/\s*排名|GPA\s*\/\s*排名)[：:]?/i.test(line));
      const gpa = gpaFacts.map(line => stripLabel(line, /^(?:GPA\s*\/\s*排名|绩点\s*\/\s*排名|GPA|绩点|排名)[：:]?\s*/i)).join('\n');
      const honorFacts = facts.filter(line => /^(?:荣誉\s*\/\s*奖学金|荣誉|奖学金|获奖|奖项)[：:]/.test(line) || (/奖学金|获奖/.test(line) && !gpaFacts.includes(line)));
      const honors = honorFacts.map(line => stripLabel(line, /^(?:荣誉\s*\/\s*奖学金|荣誉|奖学金|获奖|奖项)[：:]\s*/)).join('\n');
      const courseFacts = facts.filter(line => /^(?:主要科目|主修课程|核心课程)[：:]/.test(line));
      const courses = courseFacts.map(line => stripLabel(line, /^(?:主要科目|主修课程|核心课程)[：:]\s*/)).join('\n');
      const used = new Set([...gpaFacts, ...honorFacts, ...courseFacts, ...facts.filter(line => /^城市[：:]/.test(line) || line === city || /^专业\s*\/\s*学历[：:]/.test(line))]);
      const extras = facts.filter(line => !used.has(line) && !/^(?:专业\s*\/\s*学历)[：:]/.test(line)).join('\n');
      const start = raw?.period?.start?.value || '';
      const end = raw?.period?.status === 'ongoing' ? '至今' : (raw?.period?.end?.value || '');
      return `
        <button class="v2-detail-back" type="button" data-back>${icon('chevron-left')}返回列表</button>
        <div class="v2-detail-head">
          <div class="v2-detail-head-main">
            <p class="v2-detail-kicker">${record ? '编辑教育背景' : '新建教育背景'}</p>
            <h2 class="v2-detail-title">教育背景</h2>
          </div>
        </div>
        <form class="v2-form" data-edu-form novalidate>
          <p class="v2-note" style="margin:0 0 10px">填写后会展示在经历库的「教育背景」，并自动写入 AI 简历的教育背景章节。</p>
          <div class="v2-form-grid">
            <label class="v2-field">学校名称<input name="school" type="text" value="${record ? esc(raw?.title || '') : ''}" placeholder="如：中山大学岭南学院" required></label>
            <label class="v2-field">专业 / 学历<input name="major" type="text" value="${esc(major)}" placeholder="如：金融学 · 本科在读"></label>
            <label class="v2-field">开始时间（如 2023-09）<input name="start" type="text" value="${esc(start)}" placeholder="2023-09"></label>
            <label class="v2-field">结束时间（留空或填 至今）<input name="end" type="text" value="${esc(end)}" placeholder="2027-06 或 至今"></label>
            <label class="v2-field">城市（可选）<input name="city" type="text" value="${esc(city)}" placeholder="如：广州"></label>
            <label class="v2-field">绩点 / 排名<textarea name="gpa" rows="2" placeholder="如：GPA 3.85/4.0，专业排名前 12%">${esc(gpa)}</textarea></label>
            <label class="v2-field">荣誉 / 奖学金<textarea name="honors" rows="3" placeholder="如：国家奖学金；校优秀学生一等奖学金">${esc(honors)}</textarea></label>
            <label class="v2-field">主要科目<textarea name="courses" rows="3" placeholder="如：中级微观经济学、公司金融、计量经济学">${esc(courses)}</textarea></label>
          </div>
          <label class="v2-field">其他补充（可选）<textarea name="extras" rows="2" placeholder="如：辅修专业、交换经历等">${esc(extras)}</textarea></label>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:4px 0 8px">
            <input type="checkbox" name="autoConfirm" checked>
            保存后将以上内容标记为「本人确认」（可直接用于 AI 简历生成）
          </label>
          <div class="v2-form-actions">
            <button class="v2-btn v2-btn--primary" type="button" data-save-edu>保存</button>
            <button class="v2-btn" type="button" data-cancel>取消</button>
          </div>
        </form>`;
    }

    async function saveEducationForm() {
      if (state.busy) return;
      const form = $('[data-edu-form]', detailEl);
      if (!form) return;
      const school = form.elements.school.value.trim();
      if (!school) { form.elements.school.focus(); showToast('请填写学校名称。'); return; }
      let startObj = null;
      let endObj = null;
      let periodStatus = 'unknown';
      try {
        startObj = parseSchemaDate(form.elements.start.value);
        const endRaw = form.elements.end.value.trim();
        if (endRaw === '至今' || endRaw.toLowerCase() === 'ongoing') {
          periodStatus = 'ongoing';
          endObj = null;
        } else if (endRaw) {
          endObj = parseSchemaDate(endRaw);
          periodStatus = 'ended';
        }
      } catch (err) {
        showToast(err.message);
        return;
      }
      const readLines = name => String(form.elements[name]?.value || '').split(/\r?\n/).map(line => line.trim().replace(/^[-–—*•·▪▸◆]\s*/, '')).filter(Boolean);
      const prefixed = (prefix, pattern, lines) => lines.map(line => (pattern.test(line) ? line : `${prefix}${line}`));
      const city = form.elements.city.value.trim();
      const major = form.elements.major.value.trim();
      const gpaLines = prefixed('绩点 / 排名：', /^(?:GPA|绩点|排名|绩点\s*\/\s*排名)[：:]?/i, readLines('gpa'));
      const honorLines = readLines('honors').map(line => {
        const stripped = line.replace(/^(?:荣誉\s*\/\s*奖学金|荣誉|奖学金|获奖|奖项)[：:]\s*/, '').trim();
        return `荣誉 / 奖学金：${stripped}`;
      });
      const courseLines = readLines('courses').map(line => {
        const stripped = line.replace(/^(?:主要科目|主修课程|核心课程)[：:]\s*/, '').trim();
        return `主要科目：${stripped}`;
      });
      const extraLines = readLines('extras').map(line => line.replace(/^(?:其他补充|其他)[：:]\s*/, '').trim());
      const texts = [
        ...(city ? [`城市：${city}`] : []),
        ...(major ? [`专业 / 学历：${major}`] : []),
        ...gpaLines,
        ...honorLines,
        ...courseLines,
        ...extraLines,
      ].filter(Boolean);
      if (!texts.length) {
        showToast('请至少填写专业、绩点、荣誉/奖学金或主要科目中的一项。');
        return;
      }
      const existing = state.eduTargetId ? state.records.find(r => r.id === state.eduTargetId)?.rawExp : null;
      const id = existing?.id || crypto.randomUUID();
      const oldFacts = existing?.facts || [];
      const byText = new Map(oldFacts.map(f => [String(f.text || '').trim(), f]));
      const facts = texts.map(text => byText.get(text) ? { ...byText.get(text) } : {
        id: crypto.randomUUID(), revision: 1,
        kind: /^荣誉\s*\/\s*奖学金[：:]/.test(text) ? 'outcome' : 'background',
        text: text.slice(0, 2000), scope: 'individual', provenance: 'manual', evidenceIds: [], verification: { status: 'pending' },
      });
      const oldBrief = existing?.brief || {};
      const experience = {
        id, type: 'education', title: school.slice(0, 120), state: 'active',
        period: { start: startObj, end: endObj, status: periodStatus },
        facts,
        ...(major ? { tags: [major.slice(0, 80)] } : {}),
        brief: {
          overview: '', contribution: '', methods: '',
          outcomes: honorLines.join('\n'), notes: texts.join('\n'),
          sourceIds: oldBrief.sourceIds || [], manualFields: [], updatedAt: new Date().toISOString(),
        },
      };
      const autoConfirm = form.elements.autoConfirm?.checked;
      state.busy = true;
      showToast('保存中…');
      try {
        let updated = await api.postCareerProfile('/edit', { revision: state.revision, experience, evidence: [] });
        if (autoConfirm) updated = await api.postCareerProfile('/review-all', { revision: updated.revision, experience: id });
        syncFromProfile(updated);
        state.selected = id;
        state.mode = 'view';
        state.eduTargetId = '';
        state.previewMaterial = null;
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        renderToolbar();
        renderList();
        renderDetail();
        showToast('教育背景已保存。');
      } catch (err) {
        showToast(err.message || '保存失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    // 个人形象专用表单：按内容小标题分层（荣誉 / 技能 / 语言 / 特质 / 兴趣 / 其他补充）
    function renderPersonaForm(record) {
      const lines = (record?.rawExp?.facts || [])
        .filter(f => f.verification?.status !== 'rejected')
        .map(f => String(f.text || '').trim()).filter(Boolean);
      const groups = { honors: [], skills: [], langs: [], traits: [], interests: [], others: [] };
      for (const line of lines) {
        let m;
        if ((m = line.match(/^(?:荣誉|所获荣誉|获奖|奖励)[：:]\s*(.*)$/))) groups.honors.push(m[1]);
        else if ((m = line.match(/^(?:技能|专业技能)[：:]\s*(.*)$/))) groups.skills.push(m[1]);
        else if ((m = line.match(/^(?:语言|语言能力)[：:]\s*(.*)$/))) groups.langs.push(m[1]);
        else if ((m = line.match(/^(?:特质|个人特质)[：:]\s*(.*)$/))) groups.traits.push(m[1]);
        else if ((m = line.match(/^(?:兴趣|爱好|兴趣特长)[：:]\s*(.*)$/))) groups.interests.push(m[1]);
        else groups.others.push(line);
      }
      const val = arr => esc(arr.filter(Boolean).join('\n'));
      return `
        <button class="v2-detail-back" type="button" data-back>${icon('chevron-left')}返回列表</button>
        <div class="v2-detail-head">
          <div class="v2-detail-head-main">
            <p class="v2-detail-kicker">${record ? '编辑个人形象' : '新建个人形象'}</p>
            <h2 class="v2-detail-title">个人形象</h2>
          </div>
        </div>
        <form class="v2-form" data-persona-form novalidate>
          <p class="v2-note" style="margin:0 0 10px">按你希望 HR 了解的方式填写，没有的项可以留空；保存后会以分层概述展示在经历库中，并可用于 AI 简历的「其他信息」。</p>
          <div class="v2-form-grid">
            <label class="v2-field">荣誉 / 奖项<textarea name="honors" rows="3" placeholder="如：国家奖学金；广东省数学竞赛一等奖">${val(groups.honors)}</textarea></label>
            <label class="v2-field">技能<textarea name="skills" rows="3" placeholder="如：熟悉 AIGC 创作工作流；熟练使用 Excel 做数据分析">${val(groups.skills)}</textarea></label>
            <label class="v2-field">语言<textarea name="langs" rows="2" placeholder="如：英语 CET-6 537；普通话二级甲等">${val(groups.langs)}</textarea></label>
            <label class="v2-field">特质<textarea name="traits" rows="2" placeholder="如：热爱游戏与 UGC 内容，数据驱动、逻辑清晰">${val(groups.traits)}</textarea></label>
            <label class="v2-field">兴趣<textarea name="interests" rows="2" placeholder="如：游戏·恐怖解谜；内容创作与摄影">${val(groups.interests)}</textarea></label>
            <label class="v2-field">其他补充（可选）<textarea name="others" rows="2" placeholder="其他想展示的内容">${val(groups.others)}</textarea></label>
          </div>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:4px 0 8px">
            <input type="checkbox" name="autoConfirm" checked>
            保存后将以上内容标记为「本人确认」（可直接用于 AI 简历生成）
          </label>
          <div class="v2-form-actions">
            <button class="v2-btn v2-btn--primary" type="button" data-save-persona>保存</button>
            <button class="v2-btn" type="button" data-cancel>取消</button>
          </div>
        </form>`;
    }

    async function savePersonaForm() {
      if (state.busy) return;
      const form = $('[data-persona-form]', detailEl);
      if (!form) return;
      const readLines = name => String(form.elements[name]?.value || '')
        .split(/\r?\n/).map(line => line.trim().replace(/^[-–—*•·▪▸◆]\s*/, '')).filter(Boolean);
      const withPrefix = (prefix, lines) => lines.map(line => new RegExp('^(?:' + prefix + ')[：:]').test(line) ? line : `${prefix}：${line}`);
      const texts = [
        ...withPrefix('荣誉', readLines('honors')),
        ...withPrefix('技能', readLines('skills')),
        ...withPrefix('语言', readLines('langs')),
        ...withPrefix('特质', readLines('traits')),
        ...withPrefix('兴趣', readLines('interests')),
        ...readLines('others'),
      ];
      if (!texts.length) {
        showToast('请至少填写一项内容（如荣誉、技能、语言、特质或兴趣）。');
        return;
      }
      const existing = state.personaTargetId ? state.records.find(r => r.id === state.personaTargetId)?.rawExp : null;
      const id = existing?.id || crypto.randomUUID();
      const oldFacts = existing?.facts || [];
      const byText = new Map(oldFacts.map(f => [String(f.text || '').trim(), f]));
      const facts = texts.map(text => byText.get(text) ? { ...byText.get(text) } : {
        id: crypto.randomUUID(), revision: 1,
        kind: /^荣誉[：:]/.test(text) ? 'outcome' : 'contribution',
        text: text.slice(0, 2000), scope: 'unknown', provenance: 'manual', evidenceIds: [], verification: { status: 'pending' },
      });
      const honors = texts.filter(t => /^荣誉[：:]/.test(t)).join('\n');
      const oldBrief = existing?.brief || {};
      const experience = {
        id, type: 'other', title: '个人形象', state: 'active',
        period: { start: null, end: null, status: 'unknown' },
        facts,
        brief: {
          overview: '', contribution: '', methods: '', outcomes: honors,
          notes: texts.join('\n'), sourceIds: oldBrief.sourceIds || [], manualFields: [], updatedAt: new Date().toISOString(),
        },
      };
      const autoConfirm = form.elements.autoConfirm?.checked;
      state.busy = true;
      showToast('保存中…');
      try {
        let updated = await api.postCareerProfile('/edit', { revision: state.revision, experience, evidence: [] });
        if (autoConfirm) updated = await api.postCareerProfile('/review-all', { revision: updated.revision, experience: id });
        syncFromProfile(updated);
        state.selected = id;
        state.mode = 'view';
        state.personaTargetId = '';
        state.previewMaterial = null;
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        renderToolbar();
        renderList();
        renderDetail();
        showToast('个人形象已保存。');
      } catch (err) {
        showToast(err.message || '保存失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    function renderForm(record, isNew) {
      const raw = record?.rawExp;
      const brief = raw?.brief || {};
      const defaultSummary = isNew ? '' : (brief.overview || record.summary || '');
      const defaultContrib = isNew ? '' : (brief.contribution || record.facts.filter(f => !['outcome', 'credential'].includes(f.kindCode)).map(f => f.text).join('\n') || String(brief.notes || '').split(/\r?\n/).map(s => s.trim().replace(/^(?:[-–—*•·▪▸◆])\s*/, '')).filter(Boolean).join('\n'));
      const defaultOutcomes = isNew ? '' : (brief.outcomes || record.facts.filter(f => ['outcome', 'credential'].includes(f.kindCode)).map(f => f.text).join('\n'));
      const defaultMethods = isNew ? '' : (brief.methods || '');
      // 记录表单初始展示的文本行：保存时只有「展示过且被用户移除」的事实才删除，
      // 表单未展示的事实（如简介存在时的技能/证书）一律原样保留。
      state.formBaseline = isNew ? { contrib: [], outcome: [] } : {
        contrib: defaultContrib.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
        outcome: defaultOutcomes.split(/\r?\n/).map(s => s.trim()).filter(Boolean),
      };
      return `
        <button class="v2-detail-back" type="button" data-back>${icon('chevron-left')}返回列表</button>
        <div class="v2-detail-head">
          <div class="v2-detail-head-main">
            <p class="v2-detail-kicker">${isNew ? '新建经历' : '编辑经历'}</p>
            <h2 class="v2-detail-title">${isNew ? '添加一段真实经历' : esc(record.title)}</h2>
          </div>
        </div>
        <form class="v2-form" data-exp-form novalidate>
          <div class="v2-form-grid">
            <label class="v2-field">经历名称<input name="title" type="text" value="${isNew ? '' : esc(record.title)}" required></label>
            <label class="v2-field">类型
              <select name="type">
                ${['教育背景', '项目经历', '实习经历', '校园活动', '比赛经历', '其他经历', '技能'].map(type => `<option${record?.type === type ? ' selected' : ''}>${type}</option>`).join('')}
              </select>
            </label>
            ${record?.isOther
              ? `<input type="hidden" name="start" value="${isNew ? '' : esc(record.start)}"><input type="hidden" name="end" value="${isNew ? '' : esc(record.end)}"><input type="hidden" name="org" value="${isNew ? '' : esc(raw?.organization || '')}">`
              : `<label class="v2-field">开始时间（如 2026-03）<input name="start" type="text" placeholder="2026-03" value="${isNew ? '' : esc(record.start)}"></label>
            <label class="v2-field">结束时间（留空或填 至今）<input name="end" type="text" placeholder="2026-06 或 至今" value="${isNew ? '' : esc(record.end)}"></label>
            <label class="v2-field">组织 / 单位<input name="org" type="text" value="${isNew ? '' : esc(raw?.organization || '')}"></label>`}
            <label class="v2-field">标签 / 关键词（顿号分隔）<input name="tags" type="text" placeholder="Python、AI Agent、数据分析" value="${isNew ? '' : esc((raw?.tags || []).join('、'))}"></label>
          </div>
          <label class="v2-field">${record?.isOther ? '一句话概述（可选）' : '一句话概括 / 项目背景'}<textarea name="summary" rows="3">${esc(defaultSummary)}</textarea></label>
          <div class="v2-form-grid">
            <label class="v2-field">${record?.isOther ? '内容要点（每行一条，如荣誉 / 技能 / 语言 / 兴趣）' : '职责与贡献（每行一条事实）'}<textarea name="contributions" rows="5">${esc(defaultContrib)}</textarea></label>
            <label class="v2-field">${record?.isOther ? '荣誉 / 成果（每行一条，可选）' : '成果摘要（每行一条成果）'}<textarea name="outcomes" rows="5">${esc(defaultOutcomes)}</textarea></label>
          </div>
          <label class="v2-field"${record?.isOther ? ' style="display:none"' : ''}>技术栈 / 方法（项目/比赛推荐填写）<input name="methods" type="text" value="${esc(defaultMethods)}" placeholder="如：Python、SQL、数据分析"></label>
          <label style="display:flex;align-items:center;gap:8px;font-size:13px;margin:4px 0 8px">
            <input type="checkbox" name="autoConfirm" checked>
            保存后将本次填写的事实标记为「本人确认」（可直接用于 AI 简历生成）
          </label>
          <div class="v2-form-actions">
            <button class="v2-btn v2-btn--primary" type="button" data-save-exp>保存</button>
            <button class="v2-btn" type="button" data-cancel>取消</button>
            <span class="v2-form-note">刷新后不会丢失。</span>
          </div>
        </form>`;
    }

    function renderResumeReview() {
      const pending = Array.isArray(state.raw?.resumeProjectReview) ? state.raw.resumeProjectReview : [];
      const unassigned = Array.isArray(state.raw?.resumeUnassigned) ? state.raw.resumeUnassigned : [];
      const coverageHtml = unassigned.length ? `
        <section class="v2-resume-review" aria-label="未归入的经历">
          <div class="v2-section-head"><h2>未归入的经历</h2></div>
          <p class="v2-note" style="margin:0 0 10px">以下几段原文还没有归入任何经历，请选择新建为独立经历或忽略。</p>
          ${unassigned.map((item, index) => `
            <div class="v2-review-item" data-unassigned-index="${index}">
              <div class="v2-review-main">
                <strong>${esc(item.section || '未归类')}</strong>
                <p>${esc(item.text)}</p>
              </div>
              <div class="v2-review-actions">
                <button class="v2-btn v2-btn--moss v2-btn--sm" type="button" data-unassigned-decision="create">新建为经历</button>
                <button class="v2-btn v2-btn--quiet v2-btn--sm" type="button" data-unassigned-decision="ignore">忽略</button>
              </div>
            </div>`).join('')}
        </section>` : '';
      if (!pending.length) return coverageHtml;
      return `${coverageHtml}
        <section class="v2-resume-review" aria-label="简历同步待复核">
          <div class="v2-section-head"><h2>简历同步待复核 <small>${pending.length} 条</small></h2></div>
          <p class="v2-note" style="margin:0 0 10px">以下条目来自你上传的简历，系统发现它可能与已有经历相似。请选择新建为独立经历、合并到已有经历或忽略。</p>
          ${pending.map(item => `
            <div class="v2-review-item" data-resume-project="${esc(item.key)}">
              <div class="v2-review-main">
                <strong>${esc(item.title)}</strong>
                <span class="v2-review-meta">${esc(item.period || '未填写时间')} · ${item.type === 'organization' ? '校园活动' : item.type === 'competition' ? '比赛经历' : item.type === 'internship' ? '实习经历' : '项目经历'}</span>
                <p>${esc(String(item.notes || '').split(/\r?\n/)[0] || '')}</p>
                ${(item.matches && item.matches.length) ? `<label class="v2-review-target">合并到 <select data-review-target>${item.matches.map(match => `<option value="${esc(match.id)}">${esc(match.title)}</option>`).join('')}</select></label>` : ''}
              </div>
              <div class="v2-review-actions">
                <button class="v2-btn v2-btn--moss v2-btn--sm" type="button" data-review-decision="create">新建为独立经历</button>
                ${(item.matches && item.matches.length) ? `<button class="v2-btn v2-btn--sm" type="button" data-review-decision="link">合并到所选经历</button>` : ''}
                <button class="v2-btn v2-btn--quiet v2-btn--sm" type="button" data-review-decision="ignore">忽略</button>
              </div>
            </div>`).join('')}
        </section>`;
    }

    function renderDetail() {
      if (state.mode === 'persona') {
        const record = state.personaTargetId ? state.records.find(item => item.id === state.personaTargetId) : null;
        detailEl.innerHTML = `<div class="v2-detail v2-detail-edit">${renderPersonaForm(record)}</div>`;
        return;
      }
      if (state.mode === 'edu') {
        const record = state.eduTargetId ? state.records.find(item => item.id === state.eduTargetId) : null;
        detailEl.innerHTML = `<div class="v2-detail v2-detail-edit">${renderEducationForm(record)}</div>`;
        return;
      }
      if (state.mode === 'new') {
        detailEl.innerHTML = `<div class="v2-detail v2-detail-edit">${renderForm(null, true)}</div>`;
        return;
      }
      const record = state.records.find(item => item.id === state.selected);
      if (!record) {
        detailEl.innerHTML = `<div class="v2-detail v2-detail--empty"><div class="v2-empty v2-empty--quiet v2-empty--viewer">
            <span class="v2-viewer-mark" aria-hidden="true"></span>
            <strong>选择一段经历</strong>
            <p>左侧列表展示经历、事实与材料；选中后可核对事实、查看原件与编辑。</p>
          </div></div>`;
        return;
      }
      if (state.mode === 'edit') {
        detailEl.innerHTML = `<div class="v2-detail v2-detail-edit">${renderForm(record, false)}</div>`;
        return;
      }
      detailEl.innerHTML = `<div class="v2-detail">${renderResumeReview()}${renderView(record)}</div>`;
      if (record.isProject) loadProjectSourcesFor(record.id);
    }

    function renderGallery(list = filtered()) {
      if (!list.length) {
        galleryEl.innerHTML = `<div class="v2-empty" style="grid-column:1/-1">
            <span class="v2-empty-mark" aria-hidden="true"></span>
            <p class="v2-empty-kicker">EXPERIENCE · NO MATCH</p>
            <strong>没有匹配的经历</strong>
            <p>换一个关键词或类型，或者清除筛选。</p>
          </div>`;
        return;
      }
      galleryEl.innerHTML = list.map(record => {
        const material = record.materials.find(item => item.preview);
        const excerpt = material?.preview.lines[0] || record.contributions[0] || '';
        return `
          <button class="v2-gcard" type="button" data-gallery-select="${esc(record.id)}">
            ${excerpt ? `<span class="v2-gdoc"><span class="doc-title">${esc(material?.preview?.title || record.type)}</span><span class="g-excerpt">${esc(excerpt)}</span></span>` : ''}
            <span class="v2-gbody">
              <span class="v2-gmeta"><span>${esc(record.type)}</span>${record.isOther ? '' : `<span>${esc(record.dates)}</span>`}</span>
              <span class="v2-gtitle">${esc(record.title)}</span>
              ${record.isOther ? '' : `<span class="v2-gorg">${esc([record.org, record.role].filter(Boolean).join(' · '))}</span>`}
              <span class="v2-gtext">${esc(record.summary)}</span>
              <span class="v2-gfoot"><span class="v2-status" data-kind="${record.statusKind}">${esc(record.status)}</span><span>${record.facts.length} 条事实</span><span>${record.materials.length} 份材料</span><span class="v2-gopen">${icon('arrow-up-right')}</span></span>
            </span>
          </button>`;
      }).join('');
    }

    function setView(view) {
      state.view = view;
      viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
      browserEl.hidden = view !== 'list';
      galleryEl.hidden = view !== 'gallery';
      if (view === 'gallery') {
        renderGallery();
      } else {
        state.mobileDetail = false;
        browserEl.classList.remove('is-detail-open');
        renderList();
        renderDetail();
      }
    }

    function selectRecord(id, openDetail = true) {
      if (state.mode !== 'view') state.mode = 'view';
      if (state.selected !== id) { state.previewMaterial = null; state.editingFact = null; }
      state.selected = id;
      updateRowSelection();
      renderDetail();
      if (openDetail && isMobile()) {
        state.mobileDetail = true;
        browserEl.classList.add('is-detail-open');
        window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        $('.v2-detail-back', detailEl)?.focus();
      }
    }

    function openDetailMode(mode) {
      state.mode = mode;
      state.mobileDetail = true;
      browserEl.classList.add('is-detail-open');
      renderDetail();
      if (isMobile()) {
        window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
      const focusTarget = $('[data-persona-form] textarea, [data-edu-form] input', detailEl) || $('[data-exp-form] [name="title"]', detailEl);
      focusTarget?.focus();
    }

    async function saveForm() {
      if (state.busy) return;
      const form = $('[data-exp-form]', detailEl);
      if (!form) return;
      const title = form.elements.title.value.trim();
      if (!title) {
        form.elements.title.focus();
        showToast('请填写经历名称。');
        return;
      }

      let startObj = null;
      let endObj = null;
      let periodStatus = 'unknown';
      try {
        startObj = parseSchemaDate(form.elements.start.value);
        const endRaw = form.elements.end.value.trim();
        if (endRaw === '至今' || endRaw.toLowerCase() === 'ongoing') {
          periodStatus = 'ongoing';
          endObj = null;
        } else if (endRaw) {
          endObj = parseSchemaDate(endRaw);
          periodStatus = 'ended';
        }
      } catch (err) {
        showToast(err.message);
        return;
      }

      const uiType = form.elements.type.value;
      const schemaType = UI_TO_TYPE[uiType] || 'project';
      const org = form.elements.org.value.trim();
      const tags = [...new Set(form.elements.tags.value.split(/[、,，;；\s]+/).map(s => s.trim().slice(0, 80)).filter(Boolean))].slice(0, 32);
      const summary = form.elements.summary.value.trim();
      const stripBullet = s => s.trim().replace(/^(?:[-–—*•·▪▸◆])\s*/, '');
      const contribLines = form.elements.contributions.value.split('\n').map(stripBullet).filter(Boolean);
      const outcomeLines = form.elements.outcomes.value.split('\n').map(stripBullet).filter(Boolean);
      const methods = form.elements.methods.value.trim();
      const autoConfirm = form.elements.autoConfirm?.checked;

      const isNew = state.mode === 'new';
      const existing = isNew ? null : state.records.find(r => r.id === state.selected)?.rawExp;
      const id = existing?.id || crypto.randomUUID();

      // 构建事实列表：
      // 1) 表单未展示的事实（简介存在时的技能/证书/职责等）一律原样保留，不被表单重建逻辑静默删除；
      // 2) 表单行与旧事实按文本对齐：未变保留原事实；微调后更新同一 ID（证据引用保留，
      //    核验状态由后端按内容变化重置）；只有「表单展示过却被用户移除」的事实才删除；
      // 3) 只有真正新增的行才创建新事实。
      const oldFacts = existing?.facts || [];
      const baseline = state.formBaseline || { contrib: [], outcome: [] };
      const shownTexts = new Set([...(baseline.contrib || []), ...(baseline.outcome || [])]);
      // 贡献表单显示「非成果类事实」（无简介时含技能/方法/职责等行），成表单显示「成果/证书类事实」。
      const contribPairs = alignFactLines(oldFacts.filter(f => !['outcome', 'credential'].includes(f.kind)), contribLines);
      const outcomePairs = alignFactLines(oldFacts.filter(f => f.kind === 'outcome' || f.kind === 'credential'), outcomeLines);
      const lineByOldId = new Map();
      contribPairs.forEach((old, i) => { if (old) lineByOldId.set(old.id, { text: contribLines[i] }); });
      outcomePairs.forEach((old, i) => { if (old) lineByOldId.set(old.id, { text: outcomeLines[i] }); });

      const facts = [];
      for (const fact of oldFacts) {
        const hit = lineByOldId.get(fact.id);
        if (hit) {
          if (hit.text === fact.text) facts.push({ ...fact });
          else facts.push({ ...fact, text: hit.text.slice(0, 2000) }); // 文本修改：同 ID 更新，证据保留
        } else if (shownTexts.has(fact.text)) {
          continue; // 表单展示过、提交时消失：用户主动删除
        } else {
          facts.push({ ...fact }); // 表单未展示的事实（技能/证书/职责等）：原样保留
        }
      }
      const pushNewFact = (kind, text) => {
        if (!text) return;
        facts.push({
          id: crypto.randomUUID(),
          revision: 1,
          kind,
          text: text.slice(0, 2000),
          scope: 'individual',
          provenance: 'manual',
          evidenceIds: [],
          verification: { status: 'pending' },
        });
      };
      contribLines.forEach((line, i) => { if (!contribPairs[i]) pushNewFact('contribution', line); });
      outcomeLines.forEach((line, i) => { if (!outcomePairs[i]) pushNewFact('outcome', line); });
      const hasFormFacts = facts.some(f => f.kind === 'contribution' || f.kind === 'outcome');
      if (!hasFormFacts && summary) {
        const bg = facts.find(f => f.kind === 'background' || f.kind === 'legacy_note');
        if (bg && bg.text !== summary) facts[facts.indexOf(bg)] = { ...bg, text: summary.slice(0, 2000) };
        else if (!bg) pushNewFact('background', summary);
      }
      if (!facts.length) pushNewFact('background', title);

      const experience = {
        id,
        type: schemaType,
        title: title.slice(0, 120),
        state: 'active',
        period: { start: startObj, end: endObj, status: periodStatus },
        facts,
        ...(org ? { organization: org.slice(0, 120) } : {}),
        ...(tags.length ? { tags } : {}),
      };

      if (schemaType === 'project' || schemaType === 'competition') {
        const oldBrief = existing?.brief || {};
        const briefValues = {
          overview: summary.slice(0, 600),
          contribution: contribLines.join('\n').slice(0, 600),
          methods: methods.slice(0, 600),
          outcomes: outcomeLines.join('\n').slice(0, 600),
        };
        // manualFields 只登记用户手写或改过的字段：AI 自动整理时保留这些字段，
        // 其余字段（空着的或 AI 之前填的）仍可由原件自动整理更新。
        const manualFields = [...new Set([
          ...(oldBrief.manualFields || []),
          ...Object.keys(briefValues).filter(key => briefValues[key] !== (oldBrief[key] || '')),
        ])];
        experience.brief = {
          ...briefValues,
          notes: oldBrief.notes || '',
          sourceIds: oldBrief.sourceIds || [],
          manualFields,
          updatedAt: new Date().toISOString(),
        };
      }

      state.busy = true;
      showToast('保存中…');
      try {
        let updated = await api.postCareerProfile('/edit', {
          revision: state.revision,
          experience,
          evidence: [],
        });

        if (autoConfirm) {
          const savedExp = (updated.profile?.experiences || []).find(e => e.id === id);
          const pendingFacts = (savedExp?.facts || []).filter(f => f.verification?.status === 'pending');
          for (const pf of pendingFacts) {
            updated = await api.postCareerProfile('/review', {
              revision: updated.revision,
              experience: id,
              fact: pf.id,
              status: 'user_confirmed',
            });
          }
        }

        syncFromProfile(updated);
        state.selected = id;
        state.mode = 'view';
        state.previewMaterial = null;
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        renderToolbar();
        renderList();
        renderDetail();
        showToast('已保存。');
      } catch (err) {
        showToast(err.message || '保存失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    /* 从整份简历（PDF/DOCX）导入：上传原件 → 浏览器解析 → sync-resume 同步为经历与待确认事实 */
    async function handleResumeImport(file) {
      if (!file) return;
      if (state.busy) { showToast('正在处理中，请稍候。'); return; }
      if (!/\.(pdf|docx)$/i.test(file.name)) {
        showToast('请上传 PDF 或 DOCX 格式的简历文件。');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        showToast('简历文件不能超过 5 MB。');
        return;
      }
      if (!window.ProjectMaterials?.readResumeSnapshot) {
        showToast('简历解析组件未加载，请刷新页面后重试。');
        return;
      }
      state.busy = true;
      showToast('正在上传并解析简历…');
      try {
        // ① 上传原件（保留文件供后续预览/下载）
        const resume = await api.getResume();
        const up = new FormData();
        up.append('action', 'resume');
        up.append('revision', resume.revision);
        up.append('summary', resume.summary || '');
        up.append('file', file);
        let record = await api.putResumeForm(up);
        // ② 浏览器端解析
        showToast('正在读取简历内容并整理经历…');
        const snapshot = await window.ProjectMaterials.readResumeSnapshot(file);
        if (snapshot?.readable !== true || !Array.isArray(snapshot.projects)) {
          throw new Error('这份文件暂无可读取文字。扫描件请先做 OCR，或上传带文本层的 PDF/DOCX。');
        }
        snapshot.updateSummary = true;
        // ③ 同步到经历事实库（新事实以「待确认」入库，不自动确认）
        const form = new FormData();
        form.append('action', 'sync-resume');
        form.append('revision', record.revision);
        form.append('fileUpdated', record.file?.updated || '');
        form.append('force', 'false');
        form.append('snapshot', JSON.stringify(snapshot));
        record = await api.putResumeForm(form);
        // ④ 重新加载事实库
        const data = await api.getCareerProfile();
        syncFromProfile(data);
        ensureSelection();
        renderToolbar();
        renderList();
        renderDetail();
        const count = Array.isArray(snapshot.projects) ? snapshot.projects.length : 0;
        const pendingCount = Array.isArray(data.resumeProjectReview) ? data.resumeProjectReview.length : 0;
        // ⑤ DOCX 简历自动识别为原生 Word 模板（保留原排版、字体、序号），作为主模板
        let templateNote = '';
        if (/\.docx$/i.test(file.name || '')) {
          try {
            const base = String(file.name).replace(/\.docx$/i, '').trim().slice(0, 30);
            const tplName = '简历原版 · ' + (base || '我的简历');
            const builder = await api.getBuilder();
            const exists = (builder?.templates || []).some(t => !t.builtin && t.name === tplName);
            if (!exists) {
              await api.uploadWordTemplate(file, tplName + '.docx');
              templateNote = `；已识别为 Word 主模板「${tplName}」`;
            }
          } catch (tplErr) {
            console.warn('自动识别 Word 模板失败', tplErr);
          }
        }
        const unassignedCount = Array.isArray(data.resumeUnassigned) ? data.resumeUnassigned.length : (data.resumeCoverage?.unassignedLines || 0);
        const imported = pendingCount ? Math.max(0, count - pendingCount) : count;
        const extra = pendingCount ? `，另有 ${pendingCount} 条疑似重复待复核` : (unassignedCount ? `，另有 ${unassignedCount} 条原文未归入经历` : '');
        showToast(count ? `已从简历导入 ${imported} 段经历${extra}${templateNote}` : `简历已同步，未识别到经历条目${templateNote}`);
      } catch (err) {
        showToast(err.message || '简历导入失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    async function handleReviewFact(factId, nextStatus) {
      if (state.busy || !state.selected) return;
      state.busy = true;
      try {
        const updated = await api.postCareerProfile('/review', {
          revision: state.revision,
          experience: state.selected,
          fact: factId,
          status: nextStatus,
        });
        syncFromProfile(updated);
        renderToolbar();
        renderList();
        renderDetail();
        showToast(nextStatus === 'user_confirmed' ? '已标记为「本人确认」，可用于 AI 简历。' : '已设为「待确认」。');
      } catch (err) {
        showToast(err.message || '更新核验状态失败。');
      } finally {
        state.busy = false;
      }
    }

    async function handleConfirmAllFacts() {
      if (state.busy || !state.selected) return;
      state.busy = true;
      try {
        const updated = await api.postCareerProfile('/review-all', {
          revision: state.revision,
          experience: state.selected,
        });
        state.editingFact = null;
        syncFromProfile(updated);
        renderToolbar();
        renderList();
        renderDetail();
        showToast('已将该经历的全部待确认事实设为「本人确认」。');
      } catch (err) {
        showToast(err.message || '一键确认失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    async function handleSaveFactEdit() {
      if (state.busy || !state.selected) return;
      const input = $('[data-fact-edit-input]');
      if (!input) return;
      const factId = input.dataset.factEditInput;
      const nextText = input.value.trim();
      if (!nextText) { showToast('事实内容不能为空。'); return; }
      if (nextText.length > 1000) { showToast('事实内容请控制在 1000 字以内。'); return; }
      const rawExp = (state.raw?.profile?.experiences || []).find(item => item.id === state.selected);
      const fact = rawExp?.facts?.find(item => item.id === factId);
      if (!rawExp || !fact) { showToast('找不到该事实，请刷新后重试。'); return; }
      if (fact.text === nextText) { state.editingFact = null; renderDetail(); return; }
      state.busy = true;
      try {
        const experience = JSON.parse(JSON.stringify(rawExp));
        experience.facts.find(item => item.id === factId).text = nextText;
        const updated = await api.postCareerProfile('/edit', {
          revision: state.revision,
          experience,
          evidence: [],
        });
        state.editingFact = null;
        syncFromProfile(updated);
        renderToolbar();
        renderList();
        renderDetail();
        showToast('事实已更正，状态重置为「待确认」，请核对后再确认。');
      } catch (err) {
        showToast(err.message || '保存失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    async function handleResolveResumeProject(button) {
      if (state.busy) return;
      const row = button.closest('[data-resume-project]');
      if (!row) return;
      const decision = button.dataset.reviewDecision;
      const target = row.querySelector('[data-review-target]')?.value || '';
      state.busy = true;
      try {
        const resume = await api.getResume();
        const form = new FormData();
        form.set('action', 'resolve-resume-project');
        form.set('revision', resume.revision);
        form.set('projectKey', row.dataset.resumeProject);
        form.set('decision', decision);
        form.set('target', target);
        await api.putResumeForm(form);
        const updated = await api.getCareerProfile();
        syncFromProfile(updated);
        renderToolbar();
        renderList();
        renderDetail();
        showToast(decision === 'create' ? '已新建为独立经历。' : decision === 'link' ? '已合并到所选经历。' : '已忽略这条复核记录。');
      } catch (err) {
        showToast(err.message || '保存项目复核失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    async function handleResolveUnassigned(button) {
      if (state.busy) return;
      const row = button.closest('[data-unassigned-index]');
      if (!row) return;
      const decision = button.dataset.unassignedDecision;
      state.busy = true;
      try {
        const resume = await api.getResume();
        const form = new FormData();
        form.set('action', 'resolve-resume-unassigned');
        form.set('revision', resume.revision);
        form.set('index', row.dataset.unassignedIndex);
        form.set('decision', decision);
        await api.putResumeForm(form);
        const updated = await api.getCareerProfile();
        syncFromProfile(updated);
        renderToolbar();
        renderList();
        renderDetail();
        showToast(decision === 'create' ? '已把这条原文新建为独立经历。' : '已忽略这条未归类原文。');
      } catch (err) {
        showToast(err.message || '保存失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    async function handleArchive() {
      if (state.busy || !state.selected) return;
      const rec = state.records.find(r => r.id === state.selected);
      if (!rec || !confirm(`确定删除经历「${rec.title}」吗？`)) return;
      state.busy = true;
      try {
        const updated = await api.postCareerProfile('/archive', {
          revision: state.revision,
          id: state.selected,
        });
        syncFromProfile(updated);
        ensureSelection();
        renderToolbar();
        renderList();
        renderDetail();
        showToast('已删除该经历。');
      } catch (err) {
        showToast(err.message || '删除失败。');
      } finally {
        state.busy = false;
      }
    }

    // 删除传错的项目原件：服务端同时回退上传时自动整理进项目简介的内容（之后手动改过则保留）
    async function handleDeleteSource(sourceId) {
      if (state.busy || !state.selected || !sourceId) return;
      const rec = state.records.find(r => r.id === state.selected);
      if (!rec || !rec.isProject) return;
      const ps = state.projectSources.get(rec.id);
      const label = ps?.sources?.find(source => source.id === sourceId)?.name || '这份原件';
      if (!confirm(`确定删除项目原件「${label}」吗？\n\n上传时自动整理进项目简介的内容会一并回退（若之后手动修改过则保留修改），删除后不可恢复。`)) return;
      state.busy = true;
      showToast('正在删除原件…');
      try {
        const data = await api.postCareerProfile('/project-sources/delete', {
          revision: state.revision,
          project: rec.id,
          sourceId,
        });
        const cache = state.projectSources.get(rec.id);
        if (cache) {
          cache.loaded = true;
          cache.sources = (cache.sources || []).filter(source => source.id !== sourceId);
          cache.detailCache?.delete?.(sourceId);
        }
        if (state.previewMaterial === 'src:' + sourceId) state.previewMaterial = null;
        if (data?.profile) syncFromProfile(data);
        renderToolbar();
        renderList();
        renderDetail();
        showToast(data?.briefRestored
          ? `已删除原件「${label}」，项目简介已回退到上传前的内容。`
          : `已删除原件「${label}」。`);
      } catch (err) {
        showToast(err.message || '删除原件失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    function resetFilters() {
      state.query = '';
      state.type = 'all';
      if (searchEl) searchEl.value = '';
      typeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.typeFilter === 'all')));
      ensureSelection();
      renderList();
      renderDetail();
    }

    if (searchEl) {
      searchEl.addEventListener('input', () => {
        state.query = searchEl.value;
        ensureSelection();
        renderList();
        renderDetail();
        if (state.view === 'gallery') renderGallery();
      });
    }

    typeButtons.forEach(button => {
      button.addEventListener('click', () => {
        state.type = button.dataset.typeFilter || 'all';
        typeButtons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
        ensureSelection();
        renderList();
        renderDetail();
        if (state.view === 'gallery') renderGallery();
      });
    });

    viewButtons.forEach(button => {
      button.addEventListener('click', () => setView(button.dataset.view || 'list'));
    });

    resumeImportInput?.addEventListener('change', async () => {
      const file = resumeImportInput.files?.[0];
      resumeImportInput.value = '';
      if (!file) return;
      await handleResumeImport(file);
    });

    /* 原件上传后的自动 AI 整理：把原件里读到的可读文字交给 DeepSeek 更新项目简介
     * （概览 → 一句话概括、我的工作 → 职责与贡献、成果与交付 → 成果摘要），更新后重渲染经历详情。 */
    async function autoSummarizeSource(projectId, source) {
      if (!source?.sections?.length) return;
      showToast('原件已读取，AI 正在把内容整理进项目简介…');
      try {
        const data = await api.postCareerProfile('/project-sources/brief/auto', {
          project: projectId,
          sourceIds: [source.id],
          revision: state.revision,
          authorized: true,
          overwriteManual: true,
        }, 60000);
        if (data?.profile) {
          syncFromProfile(data);
          renderToolbar();
          renderList();
          if (state.selected === projectId && state.mode === 'view') renderDetail();
          showToast('已把原件内容整理进项目简介（职责与贡献 / 成果摘要已更新）。');
        }
      } catch (err) {
        showToast(err?.data?.code === 'NO_API_KEY'
          ? '原件已保存；配置 DeepSeek Key 后可自动整理内容。'
          : '原件已保存；AI 整理未完成：' + (err.message || '请稍后重试。'));
      }
    }

    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;
      const rec = state.records.find(r => r.id === state.selected);
      if (!rec || !rec.isProject) {
        showToast('请先选中一条「项目经历」或「比赛经历」后再上传原件。');
        return;
      }
      showToast(`正在上传「${file.name}」…`);
      try {
        const res = await api.uploadProjectSource(rec.id, file, (done, total) => {
          if (total > 1) showToast(`正在上传「${file.name}」… ${done}/${total} 片`);
        });
        const ps = state.projectSources.get(rec.id) || { loaded: true, sources: [], detailCache: new Map() };
        ps.loaded = false;
        if (res.source) ps.detailCache.set(res.source.id, res.source);
        state.projectSources.set(rec.id, ps);
        await loadProjectSourcesFor(rec.id);
        // 上传后不自动展开原件预览：点材料右侧的「查看」才展开
        renderDetail();
        showToast(`原件「${file.name}」已上传并关联到项目。`);
        await autoSummarizeSource(rec.id, res.source);
      } catch (err) {
        showToast(err.message || '上传原件失败。');
      }
    });

    document.addEventListener('click', async event => {
      if (event.target.closest('[data-action="reset-device"]')) {
        if (!confirm('确定要清空全部数据吗？\n\n将删除已上传简历、经历库、简历版本、申请记录与收藏，操作不可恢复。')) return;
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
      if (event.target.closest('[data-action="import-resume"]')) {
        if (state.busy) { showToast('正在处理中，请稍候。'); return; }
        resumeImportInput?.click();
        return;
      }
      if (event.target.closest('[data-action="upload-material"]')) {
        const rec = state.records.find(r => r.id === state.selected);
        if (!rec || !rec.isProject) {
          showToast('项目原件支持挂载到「项目经历」或「比赛经历」，请先在左侧选择一个项目。');
          return;
        }
        fileInput?.click();
        return;
      }
      if (event.target.closest('[data-action="new"]')) {
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        state.personaTargetId = '';
        openDetailMode('new');
        return;
      }
      if (event.target.closest('[data-action="new-education"]')) {
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        const edus = state.records.filter(r => r.rawType === 'education');
        const existing = edus.length === 1 ? edus[0] : null;
        state.eduTargetId = existing ? existing.id : '';
        if (existing) state.selected = existing.id;
        openDetailMode('edu');
        return;
      }
      if (event.target.closest('[data-action="new-persona"]')) {
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        const existing = state.records.find(r => r.rawType === 'other' && r.title === '个人形象');
        state.personaTargetId = existing ? existing.id : '';
        if (existing) state.selected = existing.id;
        openDetailMode('persona');
        return;
      }
      if (event.target.closest('[data-action="edit"]')) {
        const record = state.records.find(r => r.id === state.selected);
        if (record?.isEducation) {
          state.eduTargetId = record.id;
          openDetailMode('edu');
          return;
        }
        if (record?.isOther && record.title === '个人形象') {
          state.personaTargetId = record.id;
          openDetailMode('persona');
          return;
        }
        openDetailMode('edit');
        return;
      }
      if (event.target.closest('[data-action="archive"]')) {
        handleArchive();
        return;
      }
      const reviewBtn = event.target.closest('[data-review-fact]');
      if (reviewBtn) {
        handleReviewFact(reviewBtn.dataset.reviewFact, reviewBtn.dataset.nextStatus);
        return;
      }
      if (event.target.closest('[data-confirm-all-facts]')) {
        handleConfirmAllFacts();
        return;
      }
      const editFactBtn = event.target.closest('[data-edit-fact]');
      if (editFactBtn) {
        state.editingFact = editFactBtn.dataset.editFact;
        renderDetail();
        const editInput = $('[data-fact-edit-input]');
        if (editInput) {
          editInput.focus();
          editInput.setSelectionRange(editInput.value.length, editInput.value.length);
        }
        return;
      }
      if (event.target.closest('[data-cancel-fact-edit]')) {
        state.editingFact = null;
        renderDetail();
        return;
      }
      if (event.target.closest('[data-save-fact-edit]')) {
        handleSaveFactEdit();
        return;
      }
      const reviewDecisionBtn = event.target.closest('[data-review-decision]');
      if (reviewDecisionBtn) {
        handleResolveResumeProject(reviewDecisionBtn);
        return;
      }
      const unassignedDecisionBtn = event.target.closest('[data-unassigned-decision]');
      if (unassignedDecisionBtn) {
        handleResolveUnassigned(unassignedDecisionBtn);
        return;
      }
      const row = event.target.closest('[data-select]');
      if (row) {
        selectRecord(row.dataset.select);
        return;
      }
      const galleryCard = event.target.closest('[data-gallery-select]');
      if (galleryCard) {
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        state.selected = galleryCard.dataset.gallerySelect;
        state.mode = 'view';
        state.previewMaterial = null;
        renderList();
        renderDetail();
        state.mobileDetail = true;
        browserEl.classList.add('is-detail-open');
        return;
      }
      if (event.target.closest('[data-back]')) {
        if (state.mode !== 'view') state.mode = 'view';
        state.mobileDetail = false;
        browserEl.classList.remove('is-detail-open');
        renderDetail();
        return;
      }
      if (event.target.closest('[data-cancel]')) {
        const wasNew = state.mode === 'new' || state.mode === 'persona' || state.mode === 'edu';
        state.mode = 'view';
        state.personaTargetId = '';
        state.eduTargetId = '';
        state.previewMaterial = null;
        if (wasNew) {
          state.mobileDetail = false;
          browserEl.classList.remove('is-detail-open');
          ensureSelection();
        }
        renderDetail();
        return;
      }
      if (event.target.closest('[data-save-exp]')) {
        saveForm();
        return;
      }
      if (event.target.closest('[data-save-persona]')) {
        savePersonaForm();
        return;
      }
      if (event.target.closest('[data-save-edu]')) {
        saveEducationForm();
        return;
      }
      const sourceDelete = event.target.closest('[data-source-delete]');
      if (sourceDelete) {
        await handleDeleteSource(sourceDelete.dataset.sourceDelete);
        return;
      }
      if (event.target.closest('[data-material-close]')) {
        state.previewMaterial = null;
        renderDetail();
        return;
      }
      const material = event.target.closest('[data-material]');
      if (material) {
        const matId = material.dataset.material;
        if (state.previewMaterial === matId) {
          // 已展开时再点一次（按钮此时为「收起」）：折叠预览
          state.previewMaterial = null;
          renderDetail();
          return;
        }
        state.previewMaterial = matId;
        if (matId.startsWith('src:') && state.selected) {
          loadSourceDetail(state.selected, matId.slice(4));
        } else {
          renderDetail();
        }
        requestAnimationFrame(() => {
          $('[data-material-preview]', detailEl)?.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        });
        return;
      }
      if (event.target.closest('[data-reset-filters]')) {
        resetFilters();
      }
    });

    // 初始化：读取真实经历事实库
    (async () => {
      listEl.innerHTML = `<div class="v2-skel-list" role="status" aria-label="正在加载经历">
        ${Array.from({ length: 5 }).map(() => '<div class="v2-skel-row"><i class="a"></i><i class="b"></i><i class="c"></i></div>').join('')}
      </div>`;
      try {
        const data = await api.ensureCareerProfile(false);
        syncFromProfile(data);
        ensureSelection();
        renderToolbar();
        renderList();
        renderDetail();
      } catch (err) {
        listEl.innerHTML = `<div class="v2-empty"><strong>加载失败</strong>${esc(err.message || '请刷新重试。')}</div>`;
        detailEl.innerHTML = '';
      }
    })();
  }

  /* =========================================================
     岗位探索（真实接入 /api/jobs, /discover, /rematch, /remove）
     ========================================================= */
  function initJobs() {
    const leadEl = $('[data-discovery-lead]');
    const directionsEl = $('[data-industry-links]');
    const discoveryEl = $('[data-jobs-discover]');
    const searchEl = $('[data-jobs-search]');
    const listEl = $('[data-jobs-list]');
    const detailEl = $('[data-jobs-detail]');
    const browserEl = $('[data-jobs-browser]');
    const searchInput = $('[data-job-search]');
    const citySelect = $('[data-city]');
    const directionSelect = $('[data-direction]');
    const sourceSelect = $('[data-source]');
    const countEl = $('[data-job-count]');
    const discoverKeywords = $('[data-discover-keywords]');
    const discoverCities = $('[data-discover-cities]');
    const recentBox = $('[data-discover-recent]');
    const recentList = $('[data-discover-recent-list]');
    const discoverStatus = $('[data-discover-status]');
    const discoverProgress = $('[data-discover-progress]');
    const discoverProgressTrack = $('[data-discover-progress-track]');
    const discoverProgressBar = $('[data-discover-progress-bar]');
    const discoverProgressPct = $('[data-discover-progress-pct]');
    const discoverRunBtn = $('[data-action="run-discover"]');
    const loadMoreBtn = $('[data-action="load-more-jobs"]');
    const savedPanel = $('[data-saved-panel]');
    const savedList = $('[data-saved-list]');
    if (!leadEl || !listEl || !detailEl) return;

    // 全网搜岗：记住上次关键词/城市与最近搜索（仅本机浏览器）
    let discoverMemoryKey;
    let discoverMemory = { keywords: '', cities: '', recent: [] };
    function restoreDiscoverMemory() {
      discoverMemoryKey = 'moowork-discover-memory-v1-' + api.getScope();
      try {
        const stored = JSON.parse(localStorage.getItem(discoverMemoryKey) || 'null');
        if (stored && typeof stored === 'object') {
          discoverMemory = {
            keywords: typeof stored.keywords === 'string' ? stored.keywords.slice(0, 120) : '',
            cities: typeof stored.cities === 'string' ? stored.cities.slice(0, 120) : '',
            recent: Array.isArray(stored.recent) ? stored.recent.filter(v => typeof v === 'string' && v.trim()).slice(0, 5) : [],
          };
        }
      } catch {}
      if (discoverKeywords && !discoverKeywords.value) discoverKeywords.value = discoverMemory.keywords;
      if (discoverCities && discoverMemory.cities && discoverCities.value === discoverCities.defaultValue) {
        discoverCities.value = discoverMemory.cities;
      }
      renderRecentSearches();
    }

    function renderRecentSearches() {
      if (!recentBox || !recentList) return;
      if (!discoverMemory.recent.length) { recentBox.hidden = true; recentList.innerHTML = ''; return; }
      recentBox.hidden = false;
      recentList.innerHTML = discoverMemory.recent.map(item =>
        `<button class="v2-textbtn" type="button" data-recent-keyword="${esc(item)}">${esc(item)}</button>`).join('');
    }
    function saveDiscoverMemory(keywords, cities) {
      const kw = String(keywords || '').trim();
      discoverMemory.keywords = kw;
      if (typeof cities === 'string') discoverMemory.cities = cities.trim();
      if (kw) discoverMemory.recent = [kw, ...discoverMemory.recent.filter(item => item !== kw)].slice(0, 5);
      try { localStorage.setItem(discoverMemoryKey, JSON.stringify(discoverMemory)); } catch {}
      renderRecentSearches();
    }
    let JOBS = [];
    const saved = new Set(); // 账号作用域解析完成后填充（api.ready）
    const state = {
      mode: 'discover',
      selected: null,
      query: '',
      city: 'all',
      direction: 'all',
      source: 'all',
      mobileDetail: false,
      applications: [], // 服务端申请记录缓存（用于「已记录申请」判断）
      busy: false,
      page: 1, // 岗位列表当前页（左列分页，与右侧详情大致等高）
      pageSize: 0,
      pageForSelected: false, // 下一次渲染时翻到当前选中岗位所在页
    };
    const tabs = $$('.v2-mode-tabs [data-mode]');

    // 通用职业场景摄影：岗位未命中具体行业时，按标题稳定取图
    const GENERAL_PHOTOS = [
      'assets/industry/general-office.webp', 'assets/industry/general-team.webp', 'assets/industry/general-meeting.webp',
      'assets/industry/general-business.webp', 'assets/industry/general-workspace.webp', 'assets/industry/general-city.webp',
    ];
    const PHOTO_POOL = [
      'assets/industry/technology.webp', 'assets/industry/finance.webp', 'assets/industry/consulting.webp',
      'assets/industry/consumer.webp', 'assets/industry/internet.webp', 'assets/industry/office.webp',
      'assets/industry/exploration.webp', 'assets/industry/general-industry.webp', 'assets/industry/general-study.webp',
      'assets/industry/general-medical.webp', 'assets/industry/general-code.webp', ...GENERAL_PHOTOS,
    ];
    // 公司 → 职业场景摄影（演示数据阶段按公司业务语境配图：游戏 / 短视频 / 电商 / 本地生活）
    const COMPANY_PHOTOS = [
      [/腾讯/, 'assets/industry/company-tencent.webp'],
      [/字节|抖音|tiktok/i, 'assets/industry/company-bytedance.webp'],
      [/阿里|淘宝|天猫/, 'assets/industry/company-alibaba.webp'],
      [/美团|大众点评/, 'assets/industry/company-meituan.webp'],
      [/网易/, 'assets/industry/general-team.webp'],
      [/百度|小米|华为|oppo|vivo/i, 'assets/industry/technology.webp'],
      [/京东|拼多多/, 'assets/industry/consumer.webp'],
      [/毕马威|普华永道|德勤|安永|咨询/, 'assets/industry/consulting.webp'],
      [/证券|基金|银行|中金|中信/, 'assets/industry/finance.webp'],
    ];
    // 岗位方向 → 职业场景摄影（优先于公司配图，让画面更贴近岗位本身的工作内容）
    const ROLE_PHOTOS = [
      [/数据分析|数据科学|数据运营|数据挖掘/, 'assets/industry/role-data.webp'],
      [/商业分析|经营分析|战略|行业研究|行研|咨询/, 'assets/industry/role-business.webp'],
      [/产品运营|产品经理|产品助理|产品|用户运营|用户增长|增长运营/, 'assets/industry/role-product.webp'],
    ];
    function pickJobPhoto(raw) {
      const company = String(raw?.company || '');
      const context = [raw?.title, ...(raw?.tracks || [])].join(' ');
      for (const [re, src] of ROLE_PHOTOS) {
        if (re.test(context)) return { src, label: '职业场景摄影' };
      }
      for (const [re, src] of COMPANY_PHOTOS) {
        if (re.test(company)) return { src, label: '职业场景摄影' };
      }
      return pickIndustryPhoto(raw?.tracks, raw?.title);
    }
    function hashPick(str, list) {
      let h = 0;
      for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
      return list[h % list.length];
    }
    function pickIndustryPhoto(tracks, title) {
      const text = [...(tracks || []), title || ''].join(' ').toLowerCase();
      // 按岗位内容匹配行业摄影；同页多个岗位命中同一张图时再轮换备选（见 renderDiscovery）
      if (/ai|agent|科技|芯片|算法|数据|研发|技术|智能/.test(text)) return { src: 'assets/industry/technology.webp', label: '职业场景摄影' };
      if (/金融|投研|证券|基金|量化|银行|资管|风控|行业研究|行研|研究/.test(text)) return { src: 'assets/industry/finance.webp', label: '职业场景摄影' };
      if (/咨询|战略|商业分析/.test(text)) return { src: 'assets/industry/consulting.webp', label: '职业场景摄影' };
      if (/消费|品牌|零售|快消|电商/.test(text)) return { src: 'assets/industry/consumer.webp', label: '职业场景摄影' };
      if (/互联网|产品|运营|增长|社交/.test(text)) return { src: 'assets/industry/internet.webp', label: '职业场景摄影' };
      if (/制造|工业|供应链|硬件|机械|能源|汽车|半导体|工厂/.test(text)) return { src: 'assets/industry/general-industry.webp', label: '职业场景摄影' };
      if (/医疗|医药|生物|健康|医生|医院/.test(text)) return { src: 'assets/industry/general-medical.webp', label: '职业场景摄影' };
      if (/教育|培训|校园|教师|学习/.test(text)) return { src: 'assets/industry/general-study.webp', label: '职业场景摄影' };
      if (/开发|工程|软件|代码|编程/.test(text)) return { src: 'assets/industry/general-code.webp', label: '职业场景摄影' };
      if (/城市|地产|建筑|公共|政府/.test(text)) return { src: 'assets/industry/general-city.webp', label: '职业场景摄影' };
      // 未命中行业：按岗位内容稳定选用一张通用职场摄影
      return { src: hashPick(text || 'moowork', GENERAL_PHOTOS), label: '职业场景摄影' };
    }

    function mapBackendJob(raw) {
      const scores = Array.isArray(raw.scores) && raw.scores.length === 3 ? raw.scores : [0, 0, 0];
      const totalScore = scores[0] + scores[1] + scores[2];
      const statusMap = {
        listed: { text: '招聘中', kind: 'ok' },
        closed: { text: '已截止', kind: 'err' },
        unknown: { text: '状态待核', kind: 'warn' },
      };
      const st = statusMap[raw.status] || statusMap.unknown;
      const hasFullDetail = Boolean(raw.detail?.duties?.length);
      let sourceState = hasFullDetail ? '已核验' : '仅摘要';
      let sourceKind = hasFullDetail ? 'ok' : 'info';
      if (['待确认', '届别待核', '门槛不符'].includes(raw.eligibility)) {
        sourceState = '资格待确认';
        sourceKind = 'warn';
      }
      const photo = pickJobPhoto(raw);
      const conditions = raw.detail?.conditions?.length
        ? [...raw.detail.conditions]
        : [`资格评估：${raw.eligibility || '待确认'}`, `核验日期：${raw.checked || '—'}`];
      if (raw.salary?.label) {
        conditions.unshift(`薪资参考：${raw.salary.label}${raw.salary.note ? '（' + raw.salary.note + '）' : ''}`);
      }
      const trackList = [...new Set((Array.isArray(raw.tracks) ? raw.tracks : [])
        .map(track => String(track).trim()).filter(track => track && !looksLikeUrl(track)))];
      const directions = deriveJobDirections(raw, trackList);
      return {
        raw,
        id: raw.id,
        batch: raw.batch || null,
        tier: raw.tier || 'match',
        relevance: Number(raw.relevance) || 0,
        title: raw.title,
        company: raw.company,
        cities: raw.cities || ['全国'],
        city: (raw.cities || ['全国']).join(' / '),
        type: raw.type || '招聘岗位',
        duration: raw.salary?.label || raw.eligibility || '详见原文',
        tracks: trackList.length ? trackList : ['综合方向'],
        directions,
        direction: directions[0] || trackList[0] || '综合方向',
        industry: directions[1] || trackList[1] || raw.source || '公开来源',
        status: st.text,
        statusKind: st.kind,
        score: totalScore,
        scores,
        published: raw.checked || '—',
        verified: raw.checked || '—',
        deadline: raw.deadline || '待确认',
        eligibility: raw.eligibility || '待确认',
        sourceState,
        sourceKind,
        photo: photo.src,
        photoLabel: photo.label,
        summary: raw.jd?.[0] || raw.requirement || '',
        work: raw.detail?.duties?.length ? raw.detail.duties : (raw.jd || []),
        requirements: raw.detail?.requirements?.length ? raw.detail.requirements : [raw.requirement].filter(Boolean),
        extras: raw.detail?.extras || [],
        conditions,
        conditionsFallback: !(raw.detail?.conditions?.length),
        matchLines: raw.detail?.match || [],
        evidence: raw.evidence || '',
        gaps: raw.gaps || '',
        resumeAdvice: raw.resume || '',
        studyAdvice: raw.study || '',
        url: raw.url,
        apply: raw.apply,
      };
    }

    const BASE_DIRECTIONS = ['AI / 数据', '产品 / 运营', '技术 / 研发', '金融 / 投研', '咨询 / 商业分析'];
    const IGNORED_TRACKS = new Set([
      '待评估', '待确认', '综合岗位', '综合方向', '拓展推荐', '公开招聘',
      '实习', '全职', '校招', '社招', '日常实习', '实习岗位', '全职岗位', '校招岗位', '产研实习', '互联网',
    ]);
    const DIRECTION_GROUPS = [
      { label: 'AI / 算法', base: 'AI / 数据', pattern: /(?:大模型|LLM|Agent|人工智能|机器学习|深度学习|算法|NLP|CV|多模态|AIGC|\bAI\b)/i },
      { label: '数据分析', base: 'AI / 数据', pattern: /(?:数据分析|数据科学|数据挖掘|数据开发|\bBI\b|\bSQL\b|数仓|大数据)/i },
      { label: '产品经理', base: '产品 / 运营', pattern: /(?:产品经理|产品策划|产品设计|AI产品|数据产品|商业化产品|^产品$)/i },
      { label: '运营', base: '产品 / 运营', pattern: /(?:产品运营|用户运营|内容运营|活动运营|电商运营|社群运营|用户增长|新媒体运营|^运营$)/i },
      { label: '技术 / 研发', base: '技术 / 研发', pattern: /(?:后端|前端|全栈|开发工程师|研发|软件工程|服务端|客户端|测试|运维|架构|Java|Python|Go|C\+\+|嵌入式|产研)/i },
      { label: '金融 / 投研', base: '金融 / 投研', pattern: /(?:量化|金融|投研|行研|行业研究|券商|投行|基金|私募|资管|风控|证券|银行|保险|固收|权益|\bPE\b|\bVC\b)/i },
      { label: '咨询 / 商业分析', base: '咨询 / 商业分析', pattern: /(?:商业分析|经营分析|战略分析|战略咨询|管理咨询|咨询顾问|^咨询$|\bBA\b|\bPTA\b)/i },
      { label: '市场 / 品牌', base: '产品 / 运营', pattern: /(?:品牌营销|品牌管理|市场营销|市场研究|公关|媒介|广告|投放|快消|消费|消费者研究)/i },
      { label: '设计', base: '产品 / 运营', pattern: /(?:UI设计|UX设计|交互设计|视觉设计|平面设计|工业设计|设计师|^设计$)/i },
      { label: '管培生', base: '咨询 / 商业分析', pattern: /(?:管培生|管理培训生|\bMT\b)/i },
    ];

    function isDemoJob(raw) {
      if (!raw) return false;
      const id = String(raw.id || '');
      const url = String(raw.url || '');
      const source = String(raw.source || '');
      return id.startsWith('fixture-') || source === '演示数据' || /example\.invalid/i.test(url);
    }

    function deriveJobDirections(raw, trackList) {
      const result = [];
      const add = label => { if (label && !result.includes(label)) result.push(label); };
      const cleanedTracks = trackList
        .map(t => t.replace(/(?:实习生|实习|岗位)$/u, '').trim())
        .filter(t => t && t.length >= 2 && !IGNORED_TRACKS.has(t));

      for (const track of cleanedTracks) {
        const group = DIRECTION_GROUPS.find(g => g.pattern.test(track));
        if (group) add(group.label);
        else add(track);
      }
      if (!result.length) {
        const text = [raw.title, raw.type, ...(raw.jd || []).slice(0, 1)].filter(Boolean).join(' ');
        for (const group of DIRECTION_GROUPS) {
          if (group.pattern.test(text)) {
            add(group.label);
            if (result.length >= 2) break;
          }
        }
      }
      return result.slice(0, 3);
    }

    function jobMatchesDirection(job, dir) {
      if (!dir || dir === 'all') return true;
      if ((job.directions || []).includes(dir) || (job.tracks || []).includes(dir)) return true;
      // 初始基本方向兼容匹配（如「产品 / 运营」匹配产品经理、运营、市场/品牌；「AI / 数据」匹配 AI/算法、数据分析）
      const matchingGroups = DIRECTION_GROUPS.filter(g => g.base === dir || g.label === dir);
      if (!matchingGroups.length) return false;
      const text = [job.title, ...(job.directions || []), ...(job.tracks || [])].join(' ');
      return matchingGroups.some(g => g.pattern.test(text));
    }

    function populateFilterSelects() {
      if (citySelect) {
        const cities = [...new Set(JOBS.flatMap(j => j.cities))];
        const cur = state.city;
        citySelect.innerHTML = `<option value="all">全部城市（${cities.length}）</option>` +
          cities.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
        citySelect.value = cities.includes(cur) ? cur : 'all';
        state.city = citySelect.value;
      }
      if (directionSelect) {
        let options;
        if (!state.hasSearchedJobs) {
          // 未搜索岗位前只展示少量基本方向，保持简洁
          options = [...BASE_DIRECTIONS];
        } else {
          // 用户搜索岗位后，按真实搜索到的岗位整理归类方向，排除「待评估」等非方向词
          const counts = new Map();
          JOBS.forEach(j => (j.directions || []).forEach(d => {
            if (d && !IGNORED_TRACKS.has(d)) counts.set(d, (counts.get(d) || 0) + 1);
          }));
          options = [...counts.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
            .slice(0, 8).map(([d]) => d);
          if (!options.length) options = [...BASE_DIRECTIONS];
        }
        const cur = state.direction;
        if (cur !== 'all' && !options.includes(cur) && JOBS.some(j => jobMatchesDirection(j, cur))) {
          options.unshift(cur);
        }
        directionSelect.innerHTML = '<option value="all">全部方向</option>' +
          options.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('');
        directionSelect.value = options.includes(cur) ? cur : 'all';
        state.direction = directionSelect.value;
      }
    }

    function bookmarkButton(job, text = false) {
      const on = saved.has(job.id);
      if (text) {
        return `<button class="v2-btn v2-btn--sm${on ? ' is-saved' : ''}" type="button" data-save="${esc(job.id)}" aria-pressed="${on}">${icon('bookmark')}${on ? '已收藏' : '收藏'}</button>`;
      }
      return `<button class="v2-bookmark${on ? ' is-saved' : ''}" type="button" data-save="${esc(job.id)}" aria-pressed="${on}" aria-label="${on ? '取消收藏' : '收藏岗位'}">${icon('bookmark')}</button>`;
    }

    function syncSaved() {
      $$('[data-save]').forEach(button => {
        const on = saved.has(button.dataset.save);
        button.classList.toggle('is-saved', on);
        button.setAttribute('aria-pressed', String(on));
        if (button.classList.contains('v2-btn')) {
          button.innerHTML = `${icon('bookmark')}${on ? '已收藏' : '收藏'}`;
        } else {
          button.setAttribute('aria-label', on ? '取消收藏' : '收藏岗位');
        }
      });
      $$('[data-saved-count]').forEach(item => { item.textContent = saved.size; });
      if (savedPanel && !savedPanel.hidden) renderSavedPanel();
    }

    function renderSavedPanel() {
      if (!savedList) return;
      if (!saved.size) {
        savedList.innerHTML = `<p class="v2-saved-empty">暂无收藏</p>`;
        return;
      }
      savedList.innerHTML = [...saved].map(id => {
        const job = JOBS.find(item => item.id === id);
        if (!job) {
          return `<div class="v2-saved-row">
            <div class="v2-saved-info"><p class="v2-saved-title">岗位已不在当前目录中</p></div>
            <button class="v2-bookmark is-saved" type="button" data-save="${esc(id)}" aria-pressed="true" aria-label="取消收藏">${icon('bookmark')}</button>
          </div>`;
        }
        return `<div class="v2-saved-row">
          <div class="v2-saved-info">
            <p class="v2-saved-co">${esc(job.company)} · ${esc(job.city)}</p>
            <p class="v2-saved-title">${esc(job.title)}</p>
          </div>
          <div class="v2-saved-meta"><span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span>${job.tier === 'extended' ? '<span>拓展推荐</span>' : ''}</div>
          <button class="v2-tile-link" type="button" data-open-job="${esc(job.id)}">查看详情 <span class="arrow" aria-hidden="true">↗</span></button>
          <button class="v2-bookmark is-saved" type="button" data-save="${esc(job.id)}" aria-pressed="true" aria-label="取消收藏">${icon('bookmark')}</button>
        </div>`;
      }).join('');
    }

    function setSavedPanel(open) {
      if (!savedPanel) return;
      savedPanel.hidden = !open;
      $$('[data-action="toggle-saved-panel"]').forEach(btn => btn.setAttribute('aria-expanded', String(open)));
      if (open) renderSavedPanel();
    }

    function filteredJobs() {
      const query = state.query.trim().toLowerCase();
      const matched = JOBS.filter(job => {
        if (state.city !== 'all' && !job.cities.includes(state.city)) return false;
        if (state.direction !== 'all' && !jobMatchesDirection(job, state.direction)) return false;
        if (state.source !== 'all' && job.sourceState !== state.source) return false;
        if (!query) return true;
        return [job.title, job.company, job.city, job.type, ...job.tracks, job.summary,
          ...job.work, ...job.requirements].join(' ').toLowerCase().includes(query);
      });
      // 本次搜索批次优先展示；同批次内按搜索相关度排序（拓展推荐排最后）；分页和加载更多使用同一排序
      const sorted = matched.sort((a, b) => {
        const aNew = a.batch === state.lastBatch ? 0 : 1;
        const bNew = b.batch === state.lastBatch ? 0 : 1;
        if (aNew !== bNew) return aNew - bNew;
        const tierDiff = Number(a.tier === 'extended') - Number(b.tier === 'extended');
        if (tierDiff) return tierDiff;
        return (b.relevance - a.relevance) || b.score - a.score || b.verified.localeCompare(a.verified);
      });
      return sorted;
    }

    function featureHtml(job, photoOverride) {
      const photoSrc = photoOverride || job.photo;
      return `
        <article class="v2-feature">
          ${photoSrc ? `<figure><img src="${esc(photoSrc)}" alt="${esc(job.photoLabel)}"></figure>` : ''}
          <div class="v2-feature-body">
            <p class="v2-industry-label">${esc(job.direction)} · ${esc(job.industry)}</p>
            <h2>${esc(job.title)}</h2>
            <p class="v2-company">${esc(job.company)} · ${esc(job.city)}</p>
            <div class="v2-job-meta">
              <span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span>
              <span>核验 ${esc(job.verified)}</span>
              ${job.tier === 'extended' ? '<span class="meta-score">拓展推荐</span>' : ''}
            </div>
            <p class="v2-job-work">${esc(job.summary)}</p>
            <dl class="v2-qual">
              <div><dt>核心工作</dt><dd>${esc(job.work[0] || '详见岗位详情')}</dd></div>
            </dl>
            <div class="v2-feature-actions">
              <button class="v2-btn v2-btn--primary" type="button" data-open-job="${esc(job.id)}">查看详情</button>
              <a class="v2-btn" href="resume.html?job=${encodeURIComponent(job.id)}">生成简历 ${icon('arrow-up-right')}</a>
              ${bookmarkButton(job)}
            </div>
          </div>
        </article>`;
    }

    function recentRow(job) {
      return `
        <div class="v2-recent-row">
          <button class="v2-recent-main" type="button" data-open-job="${esc(job.id)}">
            <span class="t">${esc(job.title)}</span>
            <span class="c">${esc(job.company)} · ${esc(job.city)}</span>
            <span class="m"><span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span><span>核验 ${esc(job.verified)}</span>${job.tier === 'extended' ? '<span class="meta-score">拓展推荐</span>' : ''}</span>
          </button>
          ${bookmarkButton(job)}
        </div>`;
    }

    function renderDiscovery() {
      if (!JOBS.length) {
        leadEl.innerHTML = `<div class="v2-empty"><strong>暂无岗位</strong><span>在上方输入关键词与城市，点击「开始检索」。</span></div>`;
        directionsEl.innerHTML = '';
        return;
      }
      const sorted = [...JOBS].sort((a, b) => (b.relevance - a.relevance) || b.verified.localeCompare(a.verified));
      const tiles = sorted.slice(0, 4);
      const usedPhotos = new Set();
      const photoFor = job => {
        let src = job.photo;
        if (usedPhotos.has(src)) {
          // 同页多个岗位命中同一张图时，轮换到未使用的备选图，避免视觉重复
          src = PHOTO_POOL.find(p => !usedPhotos.has(p)) || src;
        }
        usedPhotos.add(src);
        return src;
      };
      leadEl.innerHTML = `<div class="v2-feature-grid">${tiles.map(job => jobCardHtml(job, photoFor(job))).join('')}</div>`;
      const dirCounts = new Map();
      if (!state.hasSearchedJobs) {
        BASE_DIRECTIONS.forEach(dir => {
          const cnt = JOBS.filter(job => jobMatchesDirection(job, dir)).length;
          if (cnt > 0) dirCounts.set(dir, cnt);
        });
      } else {
        JOBS.forEach(job => (job.directions || []).forEach(d => {
          if (d && !IGNORED_TRACKS.has(d)) dirCounts.set(d, (dirCounts.get(d) || 0) + 1);
        }));
      }
      const topDirs = [...dirCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
      directionsEl.innerHTML = topDirs.map(([direction, count]) =>
        `<button class="v2-direction-link" type="button" data-direction-link="${esc(direction)}">${esc(direction)}<span class="n">${count}</span></button>`
      ).join('');
      syncSaved();
    }

    function jobCardHtml(job, photoSrc) {
      return `
        <article class="v2-job-tile">
          ${photoSrc ? `<figure class="v2-tile-photo"><img src="${esc(photoSrc)}" alt="职业场景摄影" loading="lazy"></figure>` : ''}
          <div class="v2-tile-body">
            <div class="v2-tile-head">
              <p class="v2-tile-kicker">${esc(job.company)} · ${esc(job.city)}</p>
              ${bookmarkButton(job)}
            </div>
            <h2 class="v2-tile-title">${esc(job.title)}</h2>
            <p class="v2-tile-meta">
              <span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span>
              ${job.tier === 'extended' ? '<span>拓展推荐</span>' : ''}
              <span>核验 ${esc(job.verified)}</span>
            </p>
            <p class="v2-tile-summary">${esc(job.summary || '')}</p>
            <div class="v2-tile-actions">
              <button class="v2-tile-link" type="button" data-open-job="${esc(job.id)}">查看详情 <span class="arrow" aria-hidden="true">↗</span></button>
            </div>
          </div>
        </article>`;
    }

    // 每页条数：按右侧详情高度算，让左列（列表 + 翻页条）与右列大致等高
    function jobPageSize() {
      if (isMobile()) return 8;
      const detailInner = detailEl.querySelector('.v2-job-detail');
      const detailH = detailInner ? detailInner.getBoundingClientRect().height : 0;
      const rowEl = listEl.querySelector('.v2-job-row');
      const rowH = rowEl ? rowEl.getBoundingClientRect().height : 91;
      if (detailH < 200 || rowH < 40) return 8;
      return Math.max(4, Math.min(12, Math.floor((detailH - 46) / rowH)));
    }

    function renderJobList(list) {
      if (!list.length) {
        listEl.innerHTML = `<div class="v2-empty"><strong>没有匹配的岗位</strong><span>换个关键词，或在上方使用「开始检索」。</span></div>
          <div style="padding:12px 18px"><button class="v2-textbtn" type="button" data-reset-job-filters>清除筛选</button></div>`;
        return;
      }
      const per = Math.max(1, state.pageSize || 8);
      const pages = Math.max(1, Math.ceil(list.length / per));
      const page = state.page;
      const items = list.slice((page - 1) * per, page * per);
      const pager = pages > 1 ? `
        <div class="v2-jobs-pager" role="navigation" aria-label="岗位列表翻页">
          <button class="v2-textbtn" type="button" data-job-page="prev"${page <= 1 ? ' disabled' : ''}>← 上一页</button>
          <span class="v2-jobs-pager-info" aria-live="polite">第 ${page} / ${pages} 页 · 共 ${list.length} 个</span>
          <button class="v2-textbtn" type="button" data-job-page="next"${page >= pages ? ' disabled' : ''}>下一页 →</button>
        </div>` : '';
      listEl.innerHTML = items.map(job => `
        <div class="v2-job-row${job.id === state.selected ? ' is-selected' : ''}">
          <button class="v2-job-main" type="button" data-select-job="${esc(job.id)}">
            <span class="title">${esc(job.title)}</span>
            <span class="company">${esc(job.company)}</span>
            <span class="meta"><span>${esc(job.city)}</span><span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span><span>核验 ${esc(job.verified)}</span>${job.tier === 'extended' ? '<span class="meta-score">拓展推荐</span>' : ''}</span>
          </button>
          ${bookmarkButton(job)}
        </div>`).join('') + pager;
      syncSaved();
    }

    function renderJobDetail() {
      const job = JOBS.find(item => item.id === state.selected);
      if (!job) {
        detailEl.innerHTML = `<div class="v2-job-detail"><div class="v2-empty"><strong>没有匹配的岗位</strong><span>调整筛选条件后重新浏览。</span></div></div>`;
        return;
      }
      const existingApps = state.applications || [];
      const alreadyApplied = existingApps.some(a => a.jobId === job.id);

      detailEl.innerHTML = `
        <div class="v2-job-detail">
        <button class="v2-job-detail-back" type="button" data-job-back>${icon('chevron-left')}返回岗位列表</button>
        <div class="v2-job-detail-head">
          <div class="v2-job-detail-head-main">
            <p class="v2-industry-label">${esc(job.tracks.join(' · '))}</p>
            <h2 tabindex="-1">${esc(job.title)}</h2>
            <p class="company-line">${esc(job.company)}</p>
            <div class="meta-line">
              <span>${esc(job.city)}</span>
              <span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span>
              <span>核验 ${esc(job.verified)}</span>
              ${job.deadline && job.deadline !== '待确认' ? `<span>截止 ${esc(job.deadline)}</span>` : ''}
            </div>
          </div>
          <div class="v2-job-actions">
            ${bookmarkButton(job, true)}
            <button class="v2-btn v2-btn--sm" type="button" data-record-app="${esc(job.id)}">${alreadyApplied ? '已记录申请' : '记录申请'}</button>
            <a class="v2-btn v2-btn--sm v2-btn--primary" href="resume.html?job=${encodeURIComponent(job.id)}">生成简历 ${icon('arrow-up-right')}</a>
          </div>
        </div>
        <section class="v2-job-section"><h3>岗位职责</h3><ul>${job.work.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
        <section class="v2-job-section"><h3>任职资格</h3><ul>${job.requirements.map(item => `<li>${esc(item)}</li>`).join('')}${job.extras.map(item => `<li>加分项：${esc(item)}</li>`).join('')}</ul></section>
        ${job.conditionsFallback ? '' : `<section class="v2-job-section"><h3>申请条件</h3><ul>${job.conditions.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>`}
        <div class="source-block">
          <p class="source-title"><strong>来源与核验</strong></p>
          <div class="source-actions">
            <span class="v2-status" data-kind="${job.sourceKind}">${esc(job.sourceState)}</span>
            ${job.eligibility && job.eligibility !== '待确认' ? `<span>资格：${esc(job.eligibility)}</span>` : ''}
            <a class="v2-textbtn" href="${esc(job.url)}" target="_blank" rel="noopener noreferrer">查看原始招聘页 ${icon('external-link')}</a>
            ${job.apply && job.apply !== job.url ? `<a class="v2-textbtn" href="${esc(job.apply)}" target="_blank" rel="noopener noreferrer">投递入口</a>` : ''}
            <button class="v2-textbtn" type="button" data-remove-job="${esc(job.id)}" style="margin-left:auto;color:#8A4439">移除岗位</button>
          </div>
        </div>
        </div>`;
      syncSaved();
    }

    const SEARCH_BATCH_SIZE = 20;
    let searchShown = SEARCH_BATCH_SIZE;

    function renderSearch() {
      const list = filteredJobs();
      const selectedIndex = list.findIndex(job => job.id === state.selected);
      if (state.pageForSelected && selectedIndex >= searchShown) {
        searchShown = (Math.floor(selectedIndex / SEARCH_BATCH_SIZE) + 1) * SEARCH_BATCH_SIZE;
      }
      const visible = list.slice(0, searchShown);
      if (!state.pageSize) {
        state.selected = visible[selectedIndex]?.id || visible[0]?.id || null;
        renderJobDetail();
        state.pageSize = jobPageSize();
      }
      const per = state.pageSize;
      if (state.pageForSelected && selectedIndex >= 0) state.page = Math.floor(selectedIndex / per) + 1;
      state.pageForSelected = false;
      state.page = Math.min(state.page, Math.max(1, Math.ceil(visible.length / per)));
      const firstIndex = (state.page - 1) * per;
      if (selectedIndex < firstIndex || selectedIndex >= Math.min(firstIndex + per, visible.length)) {
        state.selected = visible[firstIndex]?.id || null;
      }
      if (countEl) countEl.textContent = `${list.length} 个岗位`;
      renderJobList(visible);
      if (loadMoreBtn) {
        loadMoreBtn.hidden = list.length <= searchShown;
        if (!loadMoreBtn.hidden) loadMoreBtn.textContent = `加载更多（还有 ${list.length - searchShown} 个）`;
      }
      renderJobDetail();
      syncUrl();
    }

    function syncUrl() {
      const params = new URLSearchParams(location.search);
      ['mode', 'q', 'city', 'direction', 'source', 'job'].forEach(key => params.delete(key));
      const inSearch = state.mode === 'search';
      if (inSearch) {
        params.set('mode', 'search');
        if (state.query.trim()) params.set('q', state.query.trim());
        if (state.city !== 'all') params.set('city', state.city);
        if (state.direction !== 'all') params.set('direction', state.direction);
        if (state.source !== 'all') params.set('source', state.source);
        if (state.selected && JOBS.some(j => j.id === state.selected)) params.set('job', state.selected);
      }
      const qs = params.toString();
      const next = location.pathname + (qs ? '?' + qs : '');
      if (next !== location.pathname + location.search) history.replaceState(null, '', next);
    }

    function restoreFromUrl() {
      const params = new URLSearchParams(location.search);
      const q = (params.get('q') || '').trim();
      const pick = (select, value) => {
        const allowed = select ? [...select.options].map(o => o.value) : [];
        const next = allowed.includes(value) ? value : 'all';
        if (select) select.value = next;
        return next;
      };
      state.query = q;
      if (searchInput) searchInput.value = q;
      state.city = pick(citySelect, params.get('city') || 'all');
      state.direction = pick(directionSelect, params.get('direction') || 'all');
      state.source = pick(sourceSelect, params.get('source') || 'all');
      const targetId = params.get('job') || '';
      state.selected = targetId && JOBS.some(j => j.id === targetId) ? targetId : null;
      state.page = 1;
      state.pageForSelected = Boolean(state.selected);
      state.mobileDetail = false;
      const wantsSearch = params.get('mode') === 'search' || Boolean(q) ||
        state.city !== 'all' || state.direction !== 'all' || state.source !== 'all' || Boolean(state.selected);
      setMode(wantsSearch ? 'search' : 'discover');
      if (state.mode === 'search' && targetId && state.selected === targetId) {
        window.scrollTo({ top: searchEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
    }

    function setMode(mode) {
      if (savedPanel && !savedPanel.hidden) setSavedPanel(false);
      state.mode = mode;
      tabs.forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.mode === mode)));
      discoveryEl.hidden = mode !== 'discover';
      searchEl.hidden = mode !== 'search';
      if (mode === 'discover') {
        state.mobileDetail = false;
        browserEl.classList.remove('is-detail-open');
        renderDiscovery();
      } else {
        renderSearch();
      }
      syncUrl();
    }

    function openJob(jobId) {
      state.query = '';
      state.city = 'all';
      state.direction = 'all';
      state.source = 'all';
      if (searchInput) searchInput.value = '';
      if (citySelect) citySelect.value = 'all';
      if (directionSelect) directionSelect.value = 'all';
      if (sourceSelect) sourceSelect.value = 'all';
      resetSearchWindow();
      state.selected = jobId;
      state.pageForSelected = true;
      state.mobileDetail = isMobile();
      setMode('search');
      if (state.mobileDetail) browserEl.classList.add('is-detail-open');
      window.scrollTo({ top: searchEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    function enterDirection(direction) {
      state.query = '';
      state.city = 'all';
      state.direction = direction;
      state.source = 'all';
      if (searchInput) searchInput.value = '';
      if (citySelect) citySelect.value = 'all';
      if (directionSelect) directionSelect.value = direction;
      if (sourceSelect) sourceSelect.value = 'all';
      resetSearchWindow();
      state.mobileDetail = false;
      setMode('search');
      window.scrollTo({ top: searchEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    function resetJobFilters() {
      state.query = '';
      state.city = 'all';
      state.direction = 'all';
      state.source = 'all';
      if (searchInput) searchInput.value = '';
      if (citySelect) citySelect.value = 'all';
      if (directionSelect) directionSelect.value = 'all';
      if (sourceSelect) sourceSelect.value = 'all';
      resetSearchWindow();
      renderSearch();
    }

    function resetSearchWindow() {
      searchShown = SEARCH_BATCH_SIZE;
      state.selected = null;
      state.page = 1;
      state.pageSize = 0;
      state.pageForSelected = false;
    }

    function applyFeed(feed) {
      const rawJobs = Array.isArray(feed.jobs) ? feed.jobs : [];
      const realJobs = rawJobs.filter(job => !isDemoJob(job));
      state.hasSearchedJobs = realJobs.length > 0;
      // 用户一旦搜索过真实岗位，自动移除原本的 4 个演示样例岗位
      const visibleRaw = state.hasSearchedJobs ? realJobs : rawJobs;
      JOBS = visibleRaw.map(mapBackendJob);
      populateFilterSelects();
      if (state.mode === 'discover') renderDiscovery();
      else renderSearch();
    }

    /* F-02 异步搜岗：真实阶段文案 + 按阶段推进的进度条 */
    const DISCOVER_PHASE_TEXT = {
      analyzing: '正在分析求职需求…',
      searching: '正在检索招聘渠道…',
      fetching: '正在获取岗位详情…',
    };
    // 各阶段进度上限：阶段内平滑逼近上限但不越过，进入下一阶段才抬高上限；完成后补到 100%
    const DISCOVER_PHASE_CAP = { queued: 8, analyzing: 22, searching: 88, fetching: 96 };
    let discoverProgressTimer = 0;
    let discoverProgressCap = DISCOVER_PHASE_CAP.queued;
    function setDiscoverProgress(value) {
      const pct = Math.max(0, Math.min(100, Math.round(value)));
      if (discoverProgressBar) discoverProgressBar.style.width = pct + '%';
      if (discoverProgressPct) discoverProgressPct.textContent = pct + '%';
      if (discoverProgressTrack) discoverProgressTrack.setAttribute('aria-valuenow', String(pct));
    }
    function startDiscoverProgress() {
      if (!discoverProgress) return;
      clearInterval(discoverProgressTimer);
      discoverProgress.hidden = false;
      discoverProgressCap = DISCOVER_PHASE_CAP.queued;
      let value = 4;
      setDiscoverProgress(value);
      // 缓动系数偏小：长时间阶段（检索渠道）内持续缓慢逼近上限，不会停在中段不动
      discoverProgressTimer = setInterval(() => {
        value += (discoverProgressCap - value) * 0.05;
        setDiscoverProgress(value);
      }, 400);
    }
    function setDiscoverProgressPhase(phase) {
      const cap = DISCOVER_PHASE_CAP[phase];
      if (cap) discoverProgressCap = cap;
    }
    function stopDiscoverProgress(done) {
      clearInterval(discoverProgressTimer);
      discoverProgressTimer = 0;
      if (!discoverProgress) return;
      if (done) {
        setDiscoverProgress(100);
        setTimeout(() => { if (!discoverProgressTimer) discoverProgress.hidden = true; }, 900);
      } else {
        discoverProgress.hidden = true;
        setDiscoverProgress(0);
      }
    }
    function showDiscoverError(error) {
      const noResults = ['NO_SEARCH_RESULTS', 'NO_VALID_JOBS'].includes(error?.code);
      const byCode = {
        NO_API_KEY: '请先在 DeepSeek 设置中保存 API Key。',
        AI_UNAUTHORIZED: 'DeepSeek 密钥校验失败，请检查或更换密钥。',
        AI_INSUFFICIENT_BALANCE: 'DeepSeek 余额不足，请充值后再试。',
        AI_RATE_LIMITED: 'DeepSeek 请求受限，请稍后再试。',
        AI_TIMEOUT: 'AI 分析超时，请稍后重试。',
        SEARCH_RATE_LIMITED: '招聘搜索渠道触发限流，请稍后再试。',
        SEARCH_TIMEOUT: '招聘搜索渠道响应超时，请稍后再试。',
        NO_SEARCH_RESULTS: '未找到符合条件的公开岗位，可尝试更具体的岗位词或调整城市。',
        NO_VALID_JOBS: '搜到网页，但未提取出有效招聘岗位，可调整关键词后重试。',
        TASK_TIMEOUT: '搜索任务超时，请稍后重试。',
        INTERRUPTED: '搜索任务中断，请重新发起。',
        CONCURRENT_CONFLICT: '岗位目录刚被更新，请重试。',
      };
      const message = byCode[error?.code] || error?.message || '请稍后重试。';
      if (discoverStatus) discoverStatus.textContent = noResults ? message : '搜索失败：' + message;
      showToast(message);
    }

    async function pollDiscoverTask(taskId) {
      state.busy = true;
      if (discoverRunBtn) discoverRunBtn.disabled = true;
      api.setDiscoverTask(taskId);
      if (!discoverProgressTimer) startDiscoverProgress();
      let discoverPollFailures = 0;
      const finish = () => {
        api.clearDiscoverTask();
        state.busy = false;
        if (discoverRunBtn) discoverRunBtn.disabled = false;
      };
      const tick = async () => {
        let task = null;
        try {
          task = await api.discoverTaskStatus(taskId);
          discoverPollFailures = 0;
        } catch (err) {
          if (err.status === 404) {
            // 任务已在服务端过期/清理
            if (discoverStatus) discoverStatus.textContent = '搜索任务已过期，请重新发起搜索。';
            showToast('搜索任务已过期，请重新发起。');
            stopDiscoverProgress(false);
            finish();
            return true;
          }
          discoverPollFailures++;
          // 轮询网络异常：任务在服务端继续执行，短时重试；连续失败则保留任务供刷新恢复
          if (discoverPollFailures >= 5) {
            if (discoverStatus) discoverStatus.textContent = '连接中断，搜索仍在后台进行，稍后可刷新页面恢复进度。';
            stopDiscoverProgress(false);
            state.busy = false;
            if (discoverRunBtn) discoverRunBtn.disabled = false;
            return true; // 停止轮询，但不清理任务记录
          }
          return false;
        }
        if (task.phase) setDiscoverProgressPhase(task.phase);
        if (task.status === 'completed' && task.result) {
          state.lastBatch = task.result.batchId || null;
          resetSearchWindow();
          if (task.result.feed) applyFeed(task.result.feed);
          const found = task.result.discoveredCount || 0;
          const engines = (task.result.enginesUsed || []).join(' / ') || '公开检索';
          const failedChannels = new Set((task.channelErrors || []).map(error => error.channel)).size;
          const channelNote = failedChannels ? `（${failedChannels} 个渠道出现异常）` : '';
          if (discoverStatus) discoverStatus.textContent = found
            ? `搜索完成：新增 ${found} 个相关岗位（来源：${engines}）。${channelNote}`
            : `搜索完成：未新增相关岗位（来源：${engines}），可调整关键词后重试。`;
          showToast(found ? `已发现 ${found} 个相关岗位` : '未发现新的相关岗位');
          setMode('search');
          stopDiscoverProgress(true);
          finish();
          return true;
        }
        if (task.status === 'failed') {
          showDiscoverError(task.error);
          stopDiscoverProgress(false);
          finish();
          return true;
        }
        if (discoverStatus) discoverStatus.textContent = DISCOVER_PHASE_TEXT[task.phase] || '正在搜索…';
        return false;
      };
      const poll = async () => {
        if (!(await tick())) setTimeout(poll, 1500);
      };
      await poll();
    }

    async function runDiscover() {
      if (state.busy) return;
      state.busy = true;
      const keywords = discoverKeywords?.value.trim() || '';
      const citiesRaw = (discoverCities?.value || '').trim();
      const cities = citiesRaw.split(/[、,\s]+/).map(s => s.trim()).filter(Boolean).slice(0, 5);
      saveDiscoverMemory(keywords, citiesRaw);
      if (discoverStatus) {
        discoverStatus.textContent = '正在提交搜索…';
        discoverStatus.removeAttribute('title');
      }
      if (discoverRunBtn) discoverRunBtn.disabled = true;
      startDiscoverProgress();
      const payload = { keywords, cities, replaceSeed: true };
      const typeTokens = ['实习', '全职', '校招', '日常实习'].filter(term => keywords.includes(term));
      if (typeTokens.length) payload.types = typeTokens;
      try {
        const created = await api.discoverJobsAsync(payload);
        showToast('已开始全网搜索，结果就绪后自动展示。');
        await pollDiscoverTask(created.taskId);
      } catch (err) {
        if (err.status === 501) {
          // 部署尚未开启异步搜岗：回退同步接口（保留原有行为）
          if (discoverStatus) discoverStatus.textContent = '正在检索岗位，请稍候…';
          discoverProgressCap = DISCOVER_PHASE_CAP.fetching;
          try {
            const res = await api.discoverJobs(payload);
            state.lastBatch = res.batchId || null;
            resetSearchWindow();
            if (res.feed) applyFeed(res.feed);
            const found = res.discoveredCount || 0;
            const engines = (res.enginesUsed || []).join(' / ') || '公开检索';
            if (discoverStatus) discoverStatus.textContent = found
              ? `检索完成：新增 ${found} 个相关岗位（来源：${engines}）。`
              : `检索完成：未新增相关岗位（来源：${engines}），可调整关键词或城市后重试。`;
            showToast(found ? `已发现 ${found} 个相关岗位` : '未发现新的相关岗位');
            setMode('search');
            stopDiscoverProgress(true);
          } catch (syncErr) {
            stopDiscoverProgress(false);
            showDiscoverError({
              code: syncErr.data?.code,
              message: syncErr.status === 504 && !syncErr.data?.code
                ? '搜索服务超时，请稍后重试。' : syncErr.message,
            });
          }
        } else {
          stopDiscoverProgress(false);
          showDiscoverError({ code: err.data?.code, message: err.message });
        }
        state.busy = false;
        if (discoverRunBtn) discoverRunBtn.disabled = false;
      }
    }

    async function handleRemoveJob(id) {
      if (state.busy) return;
      const job = JOBS.find(j => j.id === id);
      if (!job || !confirm(`确定从岗位目录移除「${job.company} · ${job.title}」？`)) return;
      state.busy = true;
      try {
        const res = await api.removeJob(id);
        saved.delete(id);
        api.writeSavedJobs(saved);
        if (res.feed) applyFeed(res.feed);
        showToast('已移除该岗位。');
      } catch (err) {
        showToast(err.message || '移除失败。');
      } finally {
        state.busy = false;
      }
    }

    async function handleRecordApplication(jobId) {
      const job = JOBS.find(j => j.id === jobId);
      if (!job) return;
      if (state.busy) return;
      state.busy = true;
      const today = api.todayIso();
      const deadline = job.deadline && /^\d{4}-\d{2}-\d{2}$/.test(job.deadline) ? job.deadline : today;
      try {
        await api.createApplication({
          jobId: job.id,
          resumeVersionId: '',
          initialStatus: 'applied',
          nextAction: job.deadline && job.deadline !== '待确认' ? `关注投递截止（${job.deadline}）` : '跟进简历筛选进度',
          nextDate: deadline,
          requestId: crypto.randomUUID(),
        });
        try {
          const data = await api.listApplications();
          state.applications = data.applications || [];
        } catch {}
        renderJobDetail();
        showToast('已记录到「申请记录」，可前往追踪进度。');
      } catch (err) {
        showToast(err.message || '记录申请失败，请重试。');
      } finally {
        state.busy = false;
      }
    }

    document.addEventListener('click', event => {
      if (event.target.closest('[data-action="toggle-saved-panel"]')) {
        if (savedPanel) setSavedPanel(savedPanel.hidden);
        return;
      }
      if (event.target.closest('[data-action="load-more-jobs"]')) {
        const nextJob = filteredJobs()[searchShown];
        if (!nextJob) return;
        searchShown += SEARCH_BATCH_SIZE;
        state.selected = nextJob.id;
        state.pageForSelected = true;
        renderSearch();
        return;
      }
      if (event.target.closest('[data-action="run-discover"]')) {
        runDiscover();
        return;
      }
      const recentBtn = event.target.closest('[data-recent-keyword]');
      if (recentBtn) {
        if (discoverKeywords) {
          discoverKeywords.value = recentBtn.dataset.recentKeyword || '';
          discoverKeywords.focus();
        }
        return;
      }
      const modeButton = event.target.closest('[data-mode]');
      if (modeButton) {
        setMode(modeButton.dataset.mode);
        return;
      }
      const directionButton = event.target.closest('[data-direction-link]');
      if (directionButton) {
        enterDirection(directionButton.dataset.directionLink);
        return;
      }
      const openButton = event.target.closest('[data-open-job]');
      if (openButton) {
        if (savedPanel && !savedPanel.hidden) setSavedPanel(false);
        openJob(openButton.dataset.openJob);
        return;
      }
      const pageButton = event.target.closest('[data-job-page]');
      if (pageButton) {
        if (pageButton.disabled) return;
        state.page += pageButton.dataset.jobPage === 'next' ? 1 : -1;
        renderSearch();
        window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        return;
      }
      const selectButton = event.target.closest('[data-select-job]');
      if (selectButton) {
        state.selected = selectButton.dataset.selectJob;
        renderSearch();
        if (isMobile()) {
          state.mobileDetail = true;
          browserEl.classList.add('is-detail-open');
          window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        }
        return;
      }
      const saveButton = event.target.closest('[data-save]');
      if (saveButton) {
        const id = saveButton.dataset.save;
        if (saved.has(id)) saved.delete(id); else saved.add(id);
        api.writeSavedJobs(saved);
        syncSaved();
        showToast(saved.has(id) ? '已收藏岗位。' : '已取消收藏。');
        return;
      }
      const tile = event.target.closest('.v2-job-tile');
      if (tile) {
        const trigger = tile.querySelector('[data-open-job]');
        if (trigger) openJob(trigger.dataset.openJob);
        return;
      }
      const recordBtn = event.target.closest('[data-record-app]');
      if (recordBtn) {
        handleRecordApplication(recordBtn.dataset.recordApp);
        return;
      }
      const removeBtn = event.target.closest('[data-remove-job]');
      if (removeBtn) {
        handleRemoveJob(removeBtn.dataset.removeJob);
        return;
      }
      if (event.target.closest('[data-job-back]')) {
        state.mobileDetail = false;
        browserEl.classList.remove('is-detail-open');
        return;
      }
      if (event.target.closest('[data-reset-job-filters]')) {
        resetJobFilters();
      }
    });

    searchInput?.addEventListener('input', () => {
      state.query = searchInput.value;
      resetSearchWindow();
      renderSearch();
    });
    citySelect?.addEventListener('change', () => {
      state.city = citySelect.value;
      resetSearchWindow();
      renderSearch();
    });
    directionSelect?.addEventListener('change', () => {
      state.direction = directionSelect.value;
      resetSearchWindow();
      renderSearch();
    });
    sourceSelect?.addEventListener('change', () => {
      state.source = sourceSelect.value;
      resetSearchWindow();
      renderSearch();
    });

    // 初始化：读取真实岗位目录与申请记录（用于「已记录申请」状态）
    (async () => {
      leadEl.innerHTML = `<div class="v2-skel-grid" role="status" aria-label="正在加载岗位">
        ${Array.from({ length: 4 }).map(() => '<div class="v2-skel-card"><i class="sk-photo"></i><div class="sk-body"><i></i><i></i><i></i><i class="short"></i></div></div>').join('')}
      </div>`;
      if (discoverRunBtn) discoverRunBtn.disabled = true;
      try {
        await api.ready;
        restoreDiscoverMemory();
        for (const id of api.readSavedJobs()) saved.add(id);
        const [feed, appsData] = await Promise.all([
          api.getJobs(),
          api.listApplications().catch(() => ({ applications: [] })),
        ]);
        state.applications = appsData.applications || [];
        applyFeed(feed);
        restoreFromUrl();
        const pendingTask = api.getDiscoverTask();
        if (pendingTask) {
          if (state.mode !== 'search') setMode('search');
          await pollDiscoverTask(pendingTask);
        }
      } catch (err) {
        leadEl.innerHTML = `<div class="v2-empty"><strong>岗位加载失败</strong>${esc(err.message || '请刷新重试。')}</div>`;
      } finally {
        if (discoverRunBtn && !state.busy) discoverRunBtn.disabled = false;
      }
    })();
  }

  const page = document.body.dataset.v2Page;
  if (page === 'experience') initExperience();
  if (page === 'jobs') initJobs();
})();
