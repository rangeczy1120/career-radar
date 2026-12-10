/* MOOWORK 功能页 · workspace interactions
 * 纯静态演示：不调用业务 API、不写入生产数据。
 * 与首页 home.js / fluid.js 完全独立，只服务五个功能页。
 */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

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
    }, 2600);
  }
  // [data-toast] 由公共 site.js 统一处理，这里不再重复绑定，避免双 toast。

  /* =========================================================
     01 · 经历库
     ========================================================= */
  const EXPERIENCES = {
    agent: {
      no: '01', role: 'Project · Agent',
      title: 'AI Agent 求职分析项目',
      category: '项目经历',
      meta: '项目经历 · 2026 · 个人主导、团队协作',
      summary: '整理岗位 JD 与真实经历，设计匹配与简历草稿流程，留下可复核的交付。',
      status: { text: '证据已核对', cls: 'ok' },
      cover: 'assets/industry/technology.webp',
      owner: '个人主导 · 团队协作',
      time: '2026 · 示例数据',
      evidence: '项目文档 · 第 2 页 · 第 3 段',
      verify: '证据已核对',
      note: '引用命中只证明原文存在，不直接升级为已核对。修改正文、数字、归属或证据会使核验失效，并保留审计历史。',
      facts: [
        ['F-102', '设计岗位匹配与简历草稿流程', '已核对', 'ok'],
        ['F-108', '整理 20 条岗位 JD，记录来源与核验时间', '数字待核', 'warn'],
        ['F-111', '核对引用与关键数字', '已核对', 'ok']
      ],
      hotspots: [
        { x: 28, y: 34, label: '项目文档', ref: '项目文档 · 第 2 页', note: '需求整理与验收记录', status: ['已核对', 'ok'] },
        { x: 61, y: 64, label: '验收记录', ref: '验收记录 · 12-06', note: 'Agent 流程验收用例', status: ['已核对', 'ok'], float: 'above' },
        { x: 82, y: 36, label: '数字口径', ref: '岗位 JD 汇总 · F-108', note: '20 条 JD，数字待本人确认', status: ['数字待核', 'warn'], align: 'right' }
      ]
    },
    data: {
      no: '02', role: 'Internship · Data',
      title: '数据分析实习',
      category: '实习经历',
      meta: '实习经历 · 2026 暑期 · 8 周 · 团队协作',
      summary: '清洗公开经营数据并搭建分析看板；关键数字与来源口径待本人最后确认。',
      status: { text: '待确认', cls: 'warn' },
      cover: 'assets/industry/finance.webp',
      owner: '团队协作 · 本人负责数据清洗',
      time: '2026 暑期 · 8 周',
      evidence: '实习证明 · 待补充',
      verify: '待确认',
      note: '看板截图已保存，但关键指标的计算口径尚未核对。数字确认前不会作为已具备能力写入简历。',
      facts: [
        ['F-201', '清洗并发清洗 3 份公开经营数据表', '数字待核', 'warn'],
        ['F-202', '搭建周度经营看板，输出 2 次复盘', '待确认', 'warn']
      ],
      hotspots: [
        { x: 26, y: 42, label: '实习证明', ref: '实习证明 · 待补充', note: '在职周期与职责待核对', status: ['待确认', 'warn'] },
        { x: 56, y: 30, label: '看板截图', ref: '看板截图 · 2026-08', note: '周度经营看板示例', status: ['本人确认', 'ok'] },
        { x: 78, y: 66, label: '指标口径', ref: '指标口径 · 待确认', note: '关键数字尚未核对', status: ['数字待核', 'warn'], float: 'above', align: 'right' }
      ]
    },
    campus: {
      no: '03', role: 'Campus · Program',
      title: '学生会职业发展部',
      category: '校园活动',
      meta: '校园活动 · 2025 秋 · 3 个月 · 部门协作',
      summary: '组织行业分享与简历工作坊，负责议程设计、嘉宾沟通与现场执行。',
      status: { text: '本人确认', cls: 'ok' },
      cover: 'assets/industry/consulting.webp',
      owner: '部门协作 · 活动负责人',
      time: '2025 秋 · 3 个月',
      evidence: '活动海报 · 工作群记录',
      verify: '本人确认',
      note: '本人确认的活动事实可用于简历。参与人数等对外数字须与报名记录一致后才能引用。',
      facts: [
        ['F-301', '策划并主持 2 场行业分享会', '已确认', 'ok'],
        ['F-302', '组织简历工作坊，联系 3 位校友嘉宾', '已确认', 'ok'],
        ['F-303', '设计活动议程与现场分工', '已确认', 'ok'],
        ['F-304', '参与人数口径', '待核', 'warn']
      ],
      hotspots: [
        { x: 30, y: 36, label: '活动海报', ref: '活动海报 · 2025-10', note: '行业分享会主视觉', status: ['本人确认', 'ok'] },
        { x: 62, y: 58, label: '工作群记录', ref: '工作群记录 · 2025-11', note: '现场分工与嘉宾沟通', status: ['本人确认', 'ok'], float: 'above' },
        { x: 83, y: 30, label: '参与人数', ref: '报名记录 · 待核', note: '对外人数需与报名一致', status: ['待核', 'warn'], align: 'right' }
      ]
    },
    competition: {
      no: '04', role: 'Competition · Brand',
      title: '商业分析挑战赛',
      category: '比赛经历',
      meta: '比赛经历 · 2025 · 团队 4 人',
      summary: '以消费品品牌为案例完成市场分析与方案汇报；获奖证书尚未上传。',
      status: { text: '证据待补', cls: 'err' },
      cover: 'assets/industry/consumer.webp',
      owner: '团队 4 人 · 负责市场分析',
      time: '2025 · 示例数据',
      evidence: '获奖证书 · 未上传',
      verify: '证据待补',
      note: '比赛经历已记录，但获奖证书和作品原件缺失。补证前不会作为获奖事实写入简历。',
      facts: [
        ['F-401', '完成消费品牌市场与渠道分析', '本人确认', 'ok'],
        ['F-402', '获得团队奖项', '证据待补', 'err']
      ],
      hotspots: [
        { x: 34, y: 42, label: '作品原件', ref: '作品原件 · 已归档', note: '市场与渠道分析稿件', status: ['本人确认', 'ok'] },
        { x: 70, y: 62, label: '获奖证书', ref: '获奖证书 · 未上传', note: '补证前不写入简历', status: ['证据待补', 'err'], float: 'above', align: 'right' },
        { x: 58, y: 28, label: '团队分工', ref: '团队记录 · 4 人', note: '个人负责市场分析', status: ['本人确认', 'ok'] }
      ]
    },
    skill: {
      no: '05', role: 'Skill · Toolkit',
      title: '技能与证书',
      category: '技能',
      meta: '技能 · 持续更新 · 本人补充',
      summary: 'Python、SQL 与英文阅读；证书原件与考试日期仍待补充核验。',
      status: { text: '本人补充', cls: 'info' },
      cover: 'assets/industry/office.webp',
      owner: '本人补充',
      time: '持续更新',
      evidence: '证书原件 · 待补充',
      verify: '本人补充',
      note: '技能由本人在档案中维护。证书类事实需要原件定位；自评熟练度不参与匹配评分。',
      facts: [
        ['F-501', 'Python · 数据分析', '本人补充', 'info'],
        ['F-502', 'SQL · 数据查询', '本人补充', 'info'],
        ['F-503', '英文阅读 · 行业材料', '本人补充', 'info']
      ],
      hotspots: [
        { x: 30, y: 40, label: '证书原件', ref: '证书原件 · 待补充', note: '证书与考试日期', status: ['待补充', 'warn'] },
        { x: 64, y: 58, label: '考试日期', ref: '考试记录 · 待核对', note: '未填写考试日期', status: ['待核对', 'warn'], float: 'above' },
        { x: 82, y: 32, label: '技能自评', ref: '技能自评 · 本人补充', note: '不参与匹配评分', status: ['本人补充', 'info'], align: 'right' }
      ]
    }
  };

  function initExperience() {
    const gallery = $('[data-exp-gallery]');
    if (!gallery) return;
    const cards = $$('.exp-card', gallery);
    const empty = $('[data-exp-empty]');
    const countEl = $('[data-exp-count]');
    const search = $('[data-exp-search]');
    const hotspots = $('[data-hotspots]');
    const evidenceDetail = $('[data-evidence-detail]');
    const evRef = $('[data-evidence-ref]');
    const evNote = $('[data-evidence-note]');
    const evStatus = $('[data-evidence-status]');
    let activeFilter = 'all';
    let selectedId = 'agent';

    const refs = {
      cover: $('[data-dossier-cover]'), file: $('[data-dossier-file]'), role: $('[data-dossier-role]'),
      title: $('[data-dossier-title]'), status: $('[data-dossier-status]'), meta: $('[data-dossier-meta]'),
      owner: $('[data-dossier-owner]'), time: $('[data-dossier-time]'), evidence: $('[data-dossier-evidence]'),
      verify: $('[data-dossier-verify]'), note: $('[data-dossier-note]'), facts: $('[data-dossier-facts]'),
      editTitle: $('[data-edit-title]'), editCategory: $('[data-edit-category]'), editSummary: $('[data-edit-summary]')
    };

    function onHotspot(event) {
      const button = event.currentTarget;
      const wasOn = button.classList.contains('on');
      $$('.mc-hotspot', hotspots).forEach(item => {
        item.classList.remove('on');
        item.setAttribute('aria-pressed', 'false');
      });
      if (wasOn) {
        evidenceDetail.hidden = true;
        return;
      }
      button.classList.add('on');
      button.setAttribute('aria-pressed', 'true');
      const spot = EXPERIENCES[selectedId].hotspots[Number(button.dataset.i)];
      if (!spot) return;
      evidenceDetail.hidden = false;
      evRef.textContent = spot.ref;
      evNote.textContent = spot.note;
      evStatus.textContent = spot.status[0];
      evStatus.className = 'chip ' + spot.status[1];
    }

    function renderDossier(id, revealDetail = false) {
      const data = EXPERIENCES[id];
      if (!data) return;
      const changed = id !== selectedId;
      selectedId = id;
      cards.forEach(card => {
        if (card.dataset.exp === id) card.setAttribute('aria-current', 'true');
        else card.removeAttribute('aria-current');
      });
      refs.cover.src = data.cover;
      refs.cover.alt = data.title + ' 的场景示例摄影';
      refs.file.textContent = `File ${data.no} / 05`;
      refs.role.textContent = data.role;
      refs.title.textContent = data.title;
      refs.status.textContent = data.status.text;
      refs.status.className = 'chip ' + data.status.cls;
      refs.meta.textContent = data.meta;
      refs.owner.textContent = data.owner;
      refs.time.textContent = data.time;
      refs.evidence.textContent = data.evidence;
      refs.verify.textContent = data.verify;
      refs.note.textContent = data.note;
      refs.editTitle.value = data.title;
      refs.editCategory.value = data.category;
      refs.editSummary.value = data.summary;
      refs.facts.innerHTML = data.facts.map(([factId, text, chip, cls]) =>
        `<div class="mc-fact-row"><span class="mc-fact-id">${factId}</span><span>${text}</span><span class="chip ${cls}">${chip}</span></div>`
      ).join('');
      hotspots.innerHTML = data.hotspots.map((spot, index) =>
        `<button class="mc-hotspot" type="button" data-i="${index}" data-align="${spot.align || 'center'}" data-float="${spot.float || 'below'}" style="left:${spot.x}%;top:${spot.y}%" aria-label="证据定位：${spot.ref}" aria-pressed="false"><span class="mc-ping" aria-hidden="true"></span><span class="mc-hs-tip">${spot.label}</span></button>`
      ).join('');
      $$('.mc-hotspot', hotspots).forEach(button => button.addEventListener('click', onHotspot));
      evidenceDetail.hidden = true;
      if (changed) $('#exp-tab-overview')?.click();
      if (revealDetail && matchMedia('(max-width: 720px)').matches) {
        const panel = $('.mc-workspace');
        if (panel) {
          const top = panel.getBoundingClientRect().top + window.scrollY - 78;
          window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        }
      }
    }

    function visibleCards() {
      return cards.filter(card => !card.classList.contains('is-hidden'));
    }

    function applyFilter() {
      const query = (search?.value || '').trim().toLowerCase();
      cards.forEach(card => {
        const catOk = activeFilter === 'all' || card.dataset.category === activeFilter;
        const textOk = !query || card.textContent.toLowerCase().includes(query) || (EXPERIENCES[card.dataset.exp]?.title || '').toLowerCase().includes(query);
        card.classList.toggle('is-hidden', !(catOk && textOk));
      });
      const visible = visibleCards();
      gallery.classList.toggle('is-solo', visible.length === 1);
      empty.hidden = visible.length > 0;
      countEl.textContent = `${visible.length} 份档案 · 按最近更新排序`;
      if (visible.length && !visible.some(card => card.dataset.exp === selectedId)) {
        renderDossier(visible[0].dataset.exp);
      }
    }

    cards.forEach(card => {
      card.addEventListener('click', () => renderDossier(card.dataset.exp, true));
      card.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          renderDossier(card.dataset.exp, true);
        }
      });
    });

    $$('.ws-tab[data-filter]', document).forEach(tab => {
      tab.addEventListener('click', () => {
        $('.ws-tab[aria-pressed="true"]', tab.parentElement)?.setAttribute('aria-pressed', 'false');
        tab.setAttribute('aria-pressed', 'true');
        activeFilter = tab.dataset.filter || 'all';
        applyFilter();
      });
    });

    $('[data-goto-edit]')?.addEventListener('click', () => $('#exp-tab-edit')?.click());
    $('[data-edit-cancel]')?.addEventListener('click', () => $('#exp-tab-overview')?.click());

    search?.addEventListener('input', applyFilter);
    renderDossier(selectedId);
    applyFilter();
    initExperienceArt();
  }

  function initExperienceArt() {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reveal = $('[data-reveal]');
    if (reveal) {
      const text = reveal.textContent.trim();
      reveal.setAttribute('aria-label', text);
      const punctuation = /[，。；：、！？）》”’]/;
      const groups = [];
      Array.from(text).forEach(char => {
        if (punctuation.test(char) && groups.length) groups[groups.length - 1] += char;
        else groups.push(char);
      });
      reveal.innerHTML = groups.map((group, index) =>
        `<span class="rw" aria-hidden="true" style="--i:${index}">${group === ' ' ? '&nbsp;' : group}</span>`
      ).join('');
      const show = () => reveal.classList.add('in');
      if (reduce || !('IntersectionObserver' in window)) {
        show();
      } else {
        const io = new IntersectionObserver(entries => entries.forEach(entry => {
          if (entry.isIntersecting) { show(); io.disconnect(); }
        }), { threshold: .35 });
        io.observe(reveal);
        setTimeout(show, 1800);
      }
    }

    const metric = $('[data-metrics]');
    if (!metric) return;
    const nums = $$('[data-count]', metric);
    const finalOf = el => String(Number(el.dataset.count)).padStart(Number(el.dataset.pad || 0), '0');
    const setFinal = () => nums.forEach(el => { el.textContent = finalOf(el); });
    const countUp = () => {
      metric.classList.add('in');
      if (reduce) { setFinal(); return; }
      const start = performance.now();
      const duration = 1300;
      const tick = now => {
        const t = Math.min(1, (now - start) / duration);
        const eased = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        nums.forEach(el => {
          el.textContent = String(Math.round(Number(el.dataset.count) * eased)).padStart(Number(el.dataset.pad || 0), '0');
        });
        if (t < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };
    if (reduce || !('IntersectionObserver' in window)) {
      setFinal();
      metric.classList.add('in');
    } else {
      const io = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { countUp(); io.disconnect(); }
      }), { threshold: .35 });
      io.observe(metric);
      setTimeout(() => { if (!metric.classList.contains('in')) countUp(); }, 1800);
    }
  }

  /* =========================================================
     02 · 岗位探索
     ========================================================= */
  const JOBS = {
    'ai-pm': {
      title: 'AI 产品实习生', company: '示例科技', sub: '深圳 · 实习 · 3 个月', mark: '示',
      score: 72, source: ['来源已核验', 'ok'],
      kpis: [['简历匹配', '72 / 100'], ['投递截止', '待确认'], ['来源核验', '2026-12-09']],
      tags: [['可考虑', 'ok'], ['公共来源', ''], ['分析 12-09', 'info']],
      resp: ['整理 AI 产品需求与竞品信息。', '协助设计 Agent 交互流程与验收用例。'],
      req: ['本科及以上，能连续实习 3 个月。', '具备数据分析与清晰表达能力。'],
      rationale: '项目经历与 AI Agent 方向相关，证据可追溯；缺少正式产品实习经历，投递前建议补充验收用例。',
      foot: '公开列表摘要 · 核验 2026-12-09。完整 JD 以发布方原文为准；未知资格不推断。'
    },
    data: {
      title: '数据分析实习生', company: '示例金融', sub: '上海 · 实习 · 每周 4 天', mark: '金',
      score: 68, source: ['仅公开摘要', 'info'],
      kpis: [['简历匹配', '68 / 100'], ['投递截止', '2026-12-18'], ['来源核验', '2026-12-08']],
      tags: [['可考虑', 'ok'], ['仅摘要', 'info'], ['截止 12-18', 'warn']],
      resp: ['清洗业务数据，维护周度分析报表。', '协助搭建指标看板并输出复盘结论。'],
      req: ['熟悉 SQL 与 Python 数据处理。', '能说明指标口径与数据来源。'],
      rationale: '数据分析课程项目与实习相关，Python / SQL 可追溯；量化成果和指标口径仍待补证。',
      foot: '公开摘要未包含完整任职资格 · 核验 2026-12-08。以发布方原文为准。'
    },
    invest: {
      title: '投研助理', company: '示例资管', sub: '北京 · 校招 · 研究支持', mark: '资',
      score: null, source: ['资格待确认', 'warn'],
      kpis: [['简历匹配', '暂无分析'], ['投递截止', '待确认'], ['来源核验', '2026-12-06']],
      tags: [['暂无分析', ''], ['资格待确认', 'warn'], ['校招', 'info']],
      resp: ['收集行业与公司数据，整理研究底稿。', '协助撰写行业跟踪简报。'],
      req: ['金融、经济或相关专业。', '完整任职资格尚未核验。'],
      rationale: '尚未生成个人匹配分析。岗位资格与截止时间待核验；请先查看来源原文，再决定是否生成简历。',
      foot: '公开摘要 · 核验 2026-12-06。资格未知时不纳入匹配计算。'
    },
    'ai-asst': {
      title: 'AI 产品助理 · 校招', company: '示例互联网', sub: '深圳 · 校招 · 2027 届', mark: '互',
      score: 61, source: ['来源已核验', 'ok'],
      kpis: [['简历匹配', '61 / 100'], ['投递截止', '2026-12-20'], ['来源核验', '2026-12-07']],
      tags: [['可考虑', 'ok'], ['校招', 'info'], ['截止 12-20', 'warn']],
      resp: ['协助产品经理整理需求与原型。', '跟进功能验收与用户反馈。'],
      req: ['2027 届本科及以上。', '对 AI 产品与用户体验有兴趣。'],
      rationale: '方向相关，但校招要求与现有实习经历匹配有限；建议突出课程项目与 Agent 实践。',
      foot: '公开校招信息 · 核验 2026-12-07。投递前请核对届别与时间要求。'
    },
    consult: {
      title: '商业分析实习生', company: '示例咨询', sub: '北京 · 实习 · 项目制', mark: '咨',
      score: 65, source: ['来源已核验', 'ok'],
      kpis: [['简历匹配', '65 / 100'], ['投递截止', '2026-12-15'], ['来源核验', '2026-12-05']],
      tags: [['可考虑', 'ok'], ['项目制', ''], ['截止 12-15', 'warn']],
      resp: ['参与访谈纪要与桌面研究。', '整理数据和案例，支持方案撰写。'],
      req: ['结构化表达与快速学习能力。', '熟练使用表格与演示工具。'],
      rationale: '商业分析比赛与咨询项目相关；获奖证书待补，量化成果需要先确认再写入简历。',
      foot: '公开列表摘要 · 核验 2026-12-05。完整 JD 以发布方原文为准。'
    },
    ops: {
      title: '用户运营实习生', company: '示例消费', sub: '广州 · 实习 · 已截止', mark: '消',
      score: null, source: ['已截止', 'err'],
      kpis: [['简历匹配', '已截止'], ['投递截止', '2026-12-04'], ['来源核验', '2026-12-04']],
      tags: [['已截止', 'err'], ['历史可见', ''], ['不计入匹配', '']],
      resp: ['维护用户社群与内容排期。', '整理活动数据与反馈。'],
      req: ['完整 JD 仍在公开页面历史存档中。'],
      rationale: '岗位已截止，仅保留历史记录；不再提供匹配建议，也不计入在途机会。',
      foot: '历史岗位 · 核验 2026-12-04。记录不会自动删除。'
    }
  };

  function initJobs() {
    const feed = $('[data-job-feed]');
    if (!feed) return;
    const selectable = $$('[data-job]', feed);
    const lead = $('.job-lead', feed);
    const rows = $$('.job-row', feed);
    const list = $('[data-job-list]');
    const search = $('[data-job-search]');
    const direction = $('[data-job-direction]');
    const sort = $('[data-job-sort]');
    const count = $('[data-job-count]');
    const empty = $('[data-job-empty]');
    let activeCity = 'all';
    let selectedId = 'ai-pm';

    const refs = {
      mark: $('[data-term-mark]'), title: $('[data-term-title]'), sub: $('[data-term-sub]'),
      source: $('[data-term-source]'), ring: $('[data-term-ring]'), kpis: $('[data-term-kpis]'),
      chips: $('[data-term-chips]'), resp: $('[data-term-resp]'), req: $('[data-term-req]'),
      rationale: $('[data-term-rationale]'), foot: $('[data-term-foot]'), label: $('.term-label')
    };

    function renderTerminal(id) {
      const data = JOBS[id];
      if (!data) return;
      selectedId = id;
      selectable.forEach(el => {
        if (el.dataset.job === id) el.setAttribute('aria-current', 'true');
        else el.removeAttribute('aria-current');
      });
      refs.mark.textContent = data.mark;
      refs.title.textContent = data.title;
      refs.sub.textContent = data.sub;
      refs.label.textContent = 'JD terminal · ' + data.company;
      refs.source.textContent = data.source[0];
      refs.source.className = 'chip ' + data.source[1];
      refs.ring.style.setProperty('--score', data.score || 0);
      refs.ring.classList.toggle('is-na', !data.score);
      refs.ring.innerHTML = `<span><b>${data.score || '—'}</b><small>${data.score ? '匹配 / 100' : '暂无分析'}</small></span>`;
      refs.kpis.innerHTML = data.kpis.map(([label, value]) =>
        `<div><span>${label}</span><b>${value}</b></div>`
      ).join('');
      refs.chips.innerHTML = data.tags.map(([text, cls]) =>
        `<span class="chip ${cls}">${text}</span>`
      ).join('');
      refs.resp.innerHTML = data.resp.map(item => `<li>${item}</li>`).join('');
      refs.req.innerHTML = data.req.map(item => `<li>${item}</li>`).join('');
      refs.rationale.textContent = data.rationale;
      refs.foot.textContent = data.foot;
    }

    function applyFilters() {
      const query = (search?.value || '').trim().toLowerCase();
      const dir = direction?.value || 'all';
      selectable.forEach(el => {
        const cityOk = activeCity === 'all' || el.dataset.city === activeCity;
        const dirOk = dir === 'all' || el.dataset.direction === dir;
        const textOk = !query || el.textContent.toLowerCase().includes(query);
        el.classList.toggle('is-hidden', !(cityOk && dirOk && textOk));
      });
      const visibleCount = selectable.filter(el => !el.classList.contains('is-hidden')).length;
      empty.hidden = visibleCount > 0;
      count.textContent = `${visibleCount} 个结果 · ${sortLabel()}`;
      if (!selectable.some(el => el.dataset.job === selectedId && !el.classList.contains('is-hidden'))) {
        const next = selectable.find(el => !el.classList.contains('is-hidden'));
        if (next) renderTerminal(next.dataset.job);
      }
    }

    function sortLabel() {
      return ({ match: '按匹配度', latest: '按最近核验', deadline: '按截止日期' })[sort?.value || 'match'];
    }

    function applySort() {
      if (!list || !sort) return;
      const mode = sort.value;
      const ordered = [...rows].sort((a, b) => {
        if (mode === 'match') return Number(b.dataset.match) - Number(a.dataset.match);
        if (mode === 'latest') return Number(b.dataset.updated) - Number(a.dataset.updated);
        const av = Number(a.dataset.deadline) || 99999999;
        const bv = Number(b.dataset.deadline) || 99999999;
        return av - bv;
      });
      ordered.forEach(row => list.append(row));
      applyFilters();
    }

    selectable.forEach(el => {
      el.addEventListener('click', () => renderTerminal(el.dataset.job));
      el.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          renderTerminal(el.dataset.job);
        }
      });
    });

    $$('[data-city-tab]').forEach(tab => {
      tab.addEventListener('click', () => {
        $('[data-city-tab][aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        tab.setAttribute('aria-pressed', 'true');
        activeCity = tab.dataset.cityTab || 'all';
        applyFilters();
      });
    });
    search?.addEventListener('input', applyFilters);
    direction?.addEventListener('change', applyFilters);
    sort?.addEventListener('change', applySort);
    applyFilters();
  }

  /* =========================================================
     03 · AI 简历
     ========================================================= */
  function initResume() {
    const studio = $('[data-studio]');
    if (!studio) return;
    const paper = $('[data-paper]');
    const history = [];
    const statusEl = $('[data-doc-status]');
    const chip = $('[data-doc-chip]');
    const historyCount = $('[data-history-count]');
    const suggestCount = $('[data-suggest-count]');
    const ghost = $('[data-ghost]');

    function setDocState() {
      const applied = history.length;
      const pending = $$('.suggest-card:not(.is-applied):not(.is-rejected)').length + (ghost.hidden ? 0 : 1);
      statusEl.textContent = applied ? `已应用 ${applied} 条修改 · 可撤销` : 'AI 修改尚未应用';
      chip.textContent = applied ? `已应用 ${applied} 条` : '修改未应用';
      chip.className = 'chip ' + (applied ? 'ok' : 'warn');
      suggestCount.textContent = `${pending} 条待审阅`;
      historyCount.textContent = String(history.length);
    }

    function pushEdit(entry) {
      history.push(entry);
      setDocState();
    }

    function lockCard(card, state) {
      card.classList.toggle('is-applied', state === 'applied');
      card.classList.toggle('is-rejected', state === 'rejected');
      $$('.mini-btn', card).forEach(btn => { btn.disabled = true; });
      const type = $('.suggest-type', card);
      if (state === 'applied') type.textContent = '已应用 · 可撤销';
      if (state === 'rejected') type.textContent = '已拒绝 · 正文未变';
    }

    function reopenCard(card) {
      card.classList.remove('is-applied', 'is-rejected');
      $$('.mini-btn', card).forEach(btn => { btn.disabled = false; });
      const types = { s1: '结果前置', s2: '措辞更具体', s3: '关键词补充' };
      const type = $('.suggest-type', card);
      if (type) type.textContent = types[card.dataset.suggest] || '建议';
    }

    const APPLY = {
      s1(card) {
        const target = $('[data-bullet="agent-first"]', paper);
        const prevHTML = target.innerHTML;
        target.innerHTML = '<strong>独立完成需求整理与验收用例；</strong>' + prevHTML;
        target.classList.add('ai-applied');
        lockCard(card, 'applied');
        pushEdit({ kind: 'card', card, target, prevHTML });
        showToast('已写入正文，可随时撤销。');
      },
      s2(card) {
        const target = $('[data-bullet="agent-second"]', paper);
        const prevHTML = target.innerHTML;
        target.innerHTML = '复核 20 条岗位 JD，来源与核验时间可追溯。<em class="paper-pending">数字口径待确认</em>';
        target.classList.add('ai-applied');
        lockCard(card, 'applied');
        pushEdit({ kind: 'card', card, target, prevHTML });
        showToast('已写入正文；数字口径仍需本人确认。');
      },
      s3(card) {
        const target = $('[data-skills]', paper);
        const prevHTML = target.innerHTML;
        target.innerHTML = prevHTML + ' · 验收用例';
        target.classList.add('ai-applied');
        lockCard(card, 'applied');
        pushEdit({ kind: 'card', card, target, prevHTML });
        showToast('已补充岗位关键词，可随时撤销。');
      }
    };

    $$('[data-suggest]').forEach(card => {
      const id = card.dataset.suggest;
      $('[data-accept]', card)?.addEventListener('click', () => APPLY[id]?.(card));
      $('[data-reject]', card)?.addEventListener('click', () => {
        lockCard(card, 'rejected');
        setDocState();
        showToast('已拒绝建议，正文保持不变。');
      });
    });

    $('[data-undo]')?.addEventListener('click', () => {
      const last = history.pop();
      if (!last) {
        showToast('没有可撤销的修改。');
        return;
      }
      if (last.kind === 'card') {
        last.target.innerHTML = last.prevHTML;
        last.target.classList.remove('ai-applied');
        reopenCard(last.card);
      } else if (last.kind === 'ghost') {
        last.node.remove();
        last.ghost.hidden = false;
      }
      setDocState();
      showToast('已撤销上一次修改。');
    });

    $('[data-ghost-accept]')?.addEventListener('click', () => {
      const list = $('[data-bullet="agent-first"]', paper)?.closest('ul');
      if (!list) return;
      const node = document.createElement('li');
      node.className = 'ai-applied';
      node.innerHTML = '建立 20 条岗位 JD 的来源核对记录。<em class="paper-pending">数字口径待确认</em>';
      list.append(node);
      ghost.hidden = true;
      pushEdit({ kind: 'ghost', node, ghost });
      showToast('已插入正文；数字口径待确认，导出前请核对。');
    });
    $('[data-ghost-dismiss]')?.addEventListener('click', () => {
      ghost.hidden = true;
      setDocState();
      showToast('已忽略建议，正文保持不变。');
    });

    $$('[data-material]').forEach(box => {
      box.addEventListener('change', () => {
        const checked = $$('[data-material]').filter(item => item.checked).length;
        $('[data-material-count]').textContent = `${checked} / 4 已选`;
        const key = box.dataset.material;
        $$(`[data-material-block="${key}"]`, paper).forEach(block => block.classList.toggle('is-off', !box.checked));
        if (!box.checked) showToast('已从当前草稿移除；经历的原始事实不会被修改。');
        else if (box.closest('.ws-check')?.querySelector('.chip.warn, .chip.err')) {
          showToast('演示：待确认或证据不足的经历需先核验，才会写入正文。');
        }
      });
    });

    $$('[data-template]').forEach(pill => {
      pill.addEventListener('click', () => {
        $$('[data-template]').forEach(item => item.setAttribute('aria-pressed', String(item === pill)));
        paper.classList.toggle('compact', pill.dataset.template === 'compact');
        showToast(pill.dataset.template === 'compact' ? '已切换为紧凑单页版式。' : '已切换为专业单页版式。');
      });
    });

    $$('[data-collapse]').forEach(btn => {
      btn.addEventListener('click', () => {
        const side = btn.dataset.collapse;
        const cls = side === 'left' ? 'hide-left' : 'hide-right';
        const on = studio.classList.toggle(cls);
        btn.setAttribute('aria-pressed', String(on));
        showToast(on ? '已收起侧栏，文档保持可编辑。' : '已展开侧栏。');
      });
    });

    setDocState();
  }

  /* =========================================================
     04 · 简历管理
     ========================================================= */
  const VERSIONS = {
    v1: {
      tag: 'Current · 第 2 稿', title: '产品方向简历 / 第 2 稿',
      sub: 'AI 产品实习生 · 示例科技 · 更新 2026-12-09', target: 'AI 产品实习生 · 示例科技',
      template: '专业单页 · 中文', facts: 'F-102 · F-108 · F-111', app: 'AI 产品助理 · 二面',
      status: ['已投递', 'ok'], created: '2026-12-09 14:20', used: '2026-12-09 · AI 产品助理',
      note: '快照绑定资料、事实、证据定位、模板与生成规则；事实库后续更新不会改动此版本，也不会改写已投递内容。'
    },
    v2: {
      tag: 'Snapshot · 第 1 稿', title: '数据分析简历 / 第 1 稿',
      sub: '数据分析实习生 · 示例金融 · 更新 2026-12-08', target: '数据分析实习生 · 示例金融',
      template: '专业单页 · 中文', facts: 'F-108 · F-111', app: '数据分析实习生 · 已投递',
      status: ['已投递', 'ok'], created: '2026-12-08 10:05', used: '2026-12-08 · 数据分析实习生',
      note: '该版本按数据分析方向调整了项目排序；数字口径待核的内容不会自动进入正文。'
    },
    v3: {
      tag: 'Snapshot · 第 1 稿', title: '商业分析简历 / 第 1 稿',
      sub: '商业分析实习生 · 示例咨询 · 更新 2026-12-06', target: '商业分析实习生 · 示例咨询',
      template: '紧凑单页 · 中文', facts: 'F-102 · F-111', app: '未绑定投递',
      status: ['已生成', 'info'], created: '2026-12-06 16:40', used: '未绑定投递',
      note: '比赛获奖证书待补，奖项表述暂不写入正文；补证后可另存新版本。'
    },
    v4: {
      tag: 'Snapshot · 依据待补', title: '通用实习 / 第 1 稿',
      sub: '综合实习 · 未指定岗位 · 更新 2026-12-03', target: '综合实习（未指定岗位）',
      template: '专业单页 · 中文', facts: '部分事实待确认', app: '未绑定投递',
      status: ['依据待补', 'warn'], created: '2026-12-03 09:12', used: '未绑定投递',
      note: '依据不完整：部分经历的证据与个人贡献待确认，此版本不建议直接投递；修改事实库不会自动修复旧快照。'
    }
  };

  function initVersions() {
    const wall = $('[data-version-wall]');
    if (!wall) return;
    const cards = $$('.v-card', wall);
    const stage = $('.exhibit-stage');
    const stageDoc = $('[data-exhibit-doc]');
    const initialDoc = stageDoc.innerHTML;
    const search = $('[data-version-search]');
    const empty = $('[data-version-empty]');
    const count = $('[data-version-count]');
    const dialog = $('[data-compare-dialog]');
    const dialogBody = $('[data-dialog-body]');
    const dock = $('[data-compare-dock]');
    const dockCount = $('[data-dock-count]');
    const runBtn = $('[data-compare-run]');
    const picks = $$('[data-pick]');
    const picked = [];
    let activeStatus = 'all';
    let currentId = 'v1';

    const meta = {
      tag: $('[data-exhibit-tag]'), title: $('[data-vm-title]'), sub: $('[data-vm-sub]'),
      status: $('[data-vm-status]'), target: $('[data-vm-target]'), template: $('[data-vm-template]'),
      facts: $('[data-vm-facts]'), app: $('[data-vm-app]'), note: $('[data-vm-note]'),
      created: $('[data-vm-created]'), used: $('[data-vm-used]')
    };

    function openVersion(id, scroll = false) {
      const data = VERSIONS[id];
      if (!data) return;
      currentId = id;
      const template = $(`template[data-doc-template="${id}"]`);
      stageDoc.innerHTML = id === 'v1' ? initialDoc : (template ? template.innerHTML : initialDoc);
      cards.forEach(card => {
        if (card.dataset.version === id) card.setAttribute('aria-current', 'true');
        else card.removeAttribute('aria-current');
      });
      meta.tag.textContent = data.tag;
      meta.title.textContent = data.title;
      meta.sub.textContent = data.sub;
      meta.status.textContent = data.status[0];
      meta.status.className = 'chip ' + data.status[1];
      meta.target.textContent = data.target;
      meta.template.textContent = data.template;
      meta.facts.textContent = data.facts;
      meta.app.textContent = data.app;
      meta.note.textContent = data.note;
      meta.created.textContent = data.created;
      meta.used.textContent = data.used;
      if (scroll) {
        const top = stage.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      }
    }

    function applyFilters() {
      const query = (search?.value || '').trim().toLowerCase();
      cards.forEach(card => {
        const statusOk = activeStatus === 'all' || card.dataset.status === activeStatus;
        const textOk = !query || card.textContent.toLowerCase().includes(query);
        card.classList.toggle('is-hidden', !(statusOk && textOk));
      });
      const visible = cards.filter(card => !card.classList.contains('is-hidden'));
      empty.hidden = visible.length > 0;
      count.textContent = `${visible.length} 个版本`;
      const currentCard = cards.find(card => card.dataset.version === currentId);
      if (currentCard?.classList.contains('is-hidden') && visible.length) openVersion(visible[0].dataset.version);
    }

    cards.forEach(card => {
      $('[data-open]', card)?.addEventListener('click', () => openVersion(card.dataset.version, true));
    });

    $$('[data-version-filter]').forEach(tab => {
      tab.addEventListener('click', () => {
        $('[data-version-filter][aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        tab.setAttribute('aria-pressed', 'true');
        activeStatus = tab.dataset.versionFilter || 'all';
        applyFilters();
      });
    });
    search?.addEventListener('input', applyFilters);

    function syncDock() {
      dock.classList.toggle('is-visible', picked.length > 0);
      document.body.classList.toggle('compare-active', picked.length > 0);
      dock.setAttribute('aria-hidden', String(picked.length === 0));
      dockCount.textContent = `已选 ${picked.length} / 2`;
      runBtn.disabled = picked.length !== 2;
      picks.forEach(btn => {
        const on = picked.includes(btn.dataset.pick);
        btn.setAttribute('aria-pressed', String(on));
        btn.textContent = on ? '已选' : '比较';
        btn.closest('.v-card')?.classList.toggle('is-picked', on);
      });
    }

    picks.forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.pick;
        const index = picked.indexOf(id);
        if (index >= 0) {
          picked.splice(index, 1);
        } else {
          if (picked.length >= 2) {
            showToast('最多同时比较两个版本；先取消一个已选版本。');
            return;
          }
          picked.push(id);
        }
        syncDock();
      });
    });

    $('[data-compare-clear]')?.addEventListener('click', () => {
      picked.length = 0;
      syncDock();
    });

    runBtn?.addEventListener('click', () => {
      if (picked.length !== 2) return;
      dialogBody.innerHTML = picked.map(id => {
        const template = $(`template[data-doc-template="${id}"]`);
        const doc = id === 'v1' ? initialDoc : (template ? template.innerHTML : initialDoc);
        return `<div class="dialog-doc"><h3>${VERSIONS[id].title}</h3><p>${VERSIONS[id].sub}</p>${doc}</div>`;
      }).join('');
      dialog.showModal();
    });

    $('[data-dialog-close]')?.addEventListener('click', () => dialog.close());
    dialog?.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
        dialog.close();
      }
    });

    syncDock();
    applyFilters();
  }

  /* =========================================================
     05 · 申请记录
     ========================================================= */
  const DEMO_TODAY = '2026-12-10';
  const CAL_YEAR = 2026;
  const CAL_MONTH = 11;
  const CAL_EVENTS = {
    '2026-12-03': [{ type: 'follow', title: '产品实习生 · 简历通过', time: '10:30', app: '示例互联网' }],
    '2026-12-04': [{ type: 'follow', title: '用户运营 · 主动结束', time: '全天', app: '示例消费' }],
    '2026-12-05': [{ type: 'follow', title: '产品实习生 · 筛选通过', time: '全天', app: '示例互联网' }],
    '2026-12-07': [{ type: 'interview', title: '商业分析 · 一面', time: '14:00', app: '示例咨询' }],
    '2026-12-09': [{ type: 'test', title: '数据运营 · 笔试邀请', time: '全天', app: '示例平台' }],
    '2026-12-10': [
      { type: 'interview', title: 'AI 产品助理 · 二面', time: '16:00', app: '示例 AI' },
      { type: 'deadline', title: '补材料准备（18:00 前）', time: '18:00', app: '产品实习生' }
    ],
    '2026-12-11': [{ type: 'deadline', title: '产品实习生 · 补材料截止', time: '全天', app: '示例互联网' }],
    '2026-12-12': [{ type: 'follow', title: '商业分析 · 结果通知', time: '全天', app: '示例咨询' }],
    '2026-12-14': [{ type: 'test', title: '数据运营 · 在线笔试', time: '10:00', app: '示例平台' }],
    '2026-12-15': [{ type: 'deadline', title: '商业分析实习生 · 投递截止', time: '全天', app: '岗位来源' }],
    '2026-12-18': [{ type: 'deadline', title: '数据分析实习生 · 投递截止', time: '全天', app: '岗位来源' }],
    '2026-12-20': [{ type: 'deadline', title: 'AI 产品助理 · 校招截止', time: '全天', app: '岗位来源' }],
    '2026-12-24': [{ type: 'follow', title: '投研助理 · 计划跟进', time: '全天', app: '示例资管' }]
  };
  const TYPE_LABEL = { deadline: '截止', test: '笔试', interview: '面试', follow: '跟进' };
  const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

  function initApplications() {
    const calendar = $('[data-calendar]');
    if (!calendar) return;
    const dayTitle = $('[data-day-title]');
    const dayCount = $('[data-day-count]');
    const dayBody = $('[data-day-body]');
    const todoCount = $('[data-todo-count]');
    let selectedKey = null;

    const pad = value => String(value).padStart(2, '0');
    const keyOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
    const weekdayOf = date => WEEKDAYS[(date.getDay() + 6) % 7];

    function renderCalendar() {
      const first = new Date(CAL_YEAR, CAL_MONTH, 1);
      const offset = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(CAL_YEAR, CAL_MONTH + 1, 0).getDate();
      const prevMonthDays = new Date(CAL_YEAR, CAL_MONTH, 0).getDate();
      const total = 35;
      let html = ['一', '二', '三', '四', '五', '六', '日']
        .map(day => `<div class="cal-dow">${day}</div>`).join('');

      for (let index = 0; index < total; index++) {
        const dayNum = index - offset + 1;
        let year = CAL_YEAR;
        let month = CAL_MONTH;
        let date = dayNum;
        let out = false;
        if (dayNum < 1) {
          if (month === 0) { month = 11; year -= 1; } else { month -= 1; }
          date = prevMonthDays + dayNum;
          out = true;
        } else if (dayNum > daysInMonth) {
          if (month === 11) { month = 0; year += 1; } else { month += 1; }
          date = dayNum - daysInMonth;
          out = true;
        }
        const key = keyOf(year, month, date);
        const events = out ? [] : (CAL_EVENTS[key] || []);
        const isToday = key === DEMO_TODAY;
        const classes = ['cal-day'];
        if (out) classes.push('is-out');
        if (isToday) classes.push('is-today');
        const pills = events.slice(0, 2).map(event =>
          `<span class="cal-event ${event.type}">${event.title}</span>`
        ).join('');
        const ping = events.length
          ? `<span class="cal-ping ${events[0].type}"></span>`
          : '';
        const label = events.length
          ? `${month + 1} 月 ${date} 日，${events.length} 项安排：${events.map(event => event.title).join('；')}`
          : `${month + 1} 月 ${date} 日`;
        const inner = `<span class="cal-num">${date}</span>${pills}${ping}`;
        if (events.length) {
          html += `<button type="button" class="${classes.join(' ')}" data-day="${key}" aria-pressed="false" aria-label="${label}">${inner}</button>`;
        } else {
          html += `<div class="${classes.join(' ')}" aria-label="${label}">${inner}</div>`;
        }
      }
      calendar.innerHTML = html;
    }

    function renderDay(key) {
      const shownKey = key || DEMO_TODAY;
      const events = CAL_EVENTS[shownKey] || [];
      const date = new Date(shownKey + 'T00:00:00');
      const isToday = shownKey === DEMO_TODAY;
      dayTitle.textContent = `${date.getMonth() + 1} 月 ${date.getDate()} 日 · ${weekdayOf(date)}${isToday ? ' · 今天' : ''}`;
      dayCount.textContent = `${events.length} 项安排`;
      if (!events.length) {
        dayBody.innerHTML = '<p class="agenda-empty">这一天没有安排。选择其他有标记的日期，或在上方日历中查看。</p>';
        return;
      }
      dayBody.innerHTML = events.map(event => `
        <div class="agenda-item">
          <span class="agenda-time">${event.time}</span>
          <span class="agenda-dot ${event.type}"></span>
          <span class="agenda-main"><b>${event.title}</b><span>${TYPE_LABEL[event.type]} · ${event.app}</span></span>
        </div>
      `).join('');
    }

    calendar.addEventListener('click', event => {
      const button = event.target.closest('button[data-day]');
      if (!button) return;
      const key = button.dataset.day;
      const wasSelected = button.getAttribute('aria-pressed') === 'true';
      $$('button[data-day]', calendar).forEach(day => day.setAttribute('aria-pressed', 'false'));
      if (wasSelected) {
        selectedKey = null;
        renderDay(null);
      } else {
        selectedKey = key;
        button.setAttribute('aria-pressed', 'true');
        renderDay(key);
      }
    });

    const todos = $$('[data-todo]');
    function syncTodos() {
      const left = todos.filter(box => !box.checked).length;
      todoCount.textContent = left ? `${left} 项待办` : '已全部完成';
    }
    todos.forEach(box => box.addEventListener('change', syncTodos));

    $$('.archive-toggle').forEach(toggle => {
      toggle.addEventListener('click', () => {
        const row = toggle.closest('.archive-row');
        const wasOpen = row.classList.contains('is-open');
        $$('.archive-row').forEach(item => {
          item.classList.remove('is-open');
          $('.archive-toggle', item)?.setAttribute('aria-expanded', 'false');
        });
        if (!wasOpen) {
          row.classList.add('is-open');
          toggle.setAttribute('aria-expanded', 'true');
        }
      });
    });

    renderCalendar();
    renderDay(null);
    syncTodos();
  }

  /* ---------- page router ---------- */
  const page = document.body.dataset.wsPage;
  if (page === 'experience') initExperience();
  if (page === 'jobs') initJobs();
  if (page === 'resume') initResume();
  if (page === 'versions') initVersions();
  if (page === 'applications') initApplications();
})();
