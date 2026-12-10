/* MOOWORK 功能页 V2 · 内容优先交互
 * 纯静态演示：不调用业务 API、不写入正式事实库或申请数据。
 * 仅 experience.html / jobs.html 加载。
 * Icons: Lucide (ISC) inline paths — see shared/LUCIDE_LICENSE.txt.
 */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const isMobile = () => matchMedia('(max-width: 920px)').matches;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
  const icon = name => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"></use></svg>`;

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
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), 2800);
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest('[data-toast]');
    if (!trigger) return;
    if (trigger.tagName === 'A' && /^https?:/i.test(trigger.getAttribute('href') || '')) return;
    event.preventDefault();
    showToast(trigger.getAttribute('data-toast') || '演示操作，不写入正式数据。');
  });

  /* =========================================================
     经历库
     ========================================================= */
  const EXPERIENCES = [
    {
      id: 'agent', title: 'AI Agent 求职分析项目', type: '项目经历',
      group: '2026', start: '2026.03', end: '2026.06', dates: '2026.03 – 2026.06', sort: 202606,
      org: '个人项目', role: '产品设计与流程整理',
      status: '证据已核对', statusKind: 'ok',
      summary: '围绕岗位信息整理与简历草稿流程完成的一次独立项目：把零散岗位与真实经历放到同一条可核对的流程里。',
      contributions: [
        '整理 20 条岗位 JD，记录来源、抓取时间与核验时间，按岗位方向分组。',
        '设计岗位匹配与简历草稿流程，明确哪些事实可以引用、哪些仍需确认。',
        '建立验收用例，核对引用与关键数字，保留可复核的交付记录。'
      ],
      outcomes: [
        '形成一套可复核的经历整理与简历草稿流程，覆盖岗位筛选、事实引用和验收三个环节。',
        '交付 1 份项目文档、1 份验收记录和 1 个演示原型。'
      ],
      facts: [
        { id: 'F-102', text: '整理 20 条岗位 JD，记录来源与核验时间', source: '项目文档 · 第 2 页', material: 'agent-doc', status: '已核对', kind: 'ok' },
        { id: 'F-108', text: '设计岗位匹配与简历草稿流程', source: '项目文档 · 第 3 页', material: 'agent-doc', status: '已核对', kind: 'ok' },
        { id: 'F-111', text: '建立验收用例，引用与关键数字可追溯', source: '验收记录 · 2026.06', material: 'agent-accept', status: '已核对', kind: 'ok' }
      ],
      materials: [
        {
          id: 'agent-doc', name: '项目文档.pdf', meta: '12 页 · 2026.06', status: '已核对', kind: 'ok',
          preview: {
            title: '项目文档 · 第 2 页', subtitle: '岗位来源与事实整理',
            lines: [
              '目标：把岗位要求、真实经历与可引用事实放在同一条流程里。',
              '方法：按岗位方向分组，逐条记录 20 条 JD 的来源、抓取时间与核验时间。',
              '交付：匹配流程、简历草稿和一页验收用例；未确认的数字不进入正文。'
            ],
            highlight: '逐条记录 20 条 JD 的来源与核验时间'
          }
        },
        {
          id: 'agent-accept', name: '验收记录.xlsx', meta: '4 个工作表 · 2026.06', status: '已核对', kind: 'ok',
          preview: {
            title: '验收记录 · 第 1 页', subtitle: '流程与引用检查',
            lines: [
              '检查项：岗位来源、事实引用、简历草稿的对应关系。',
              '结果：3 项流程通过；2 处数字口径仍待确认。',
              '结论：可以演示流程，但对外投递前需要再次核对数字。'
            ],
            highlight: '2 处数字口径仍待确认'
          }
        },
        {
          id: 'agent-demo', name: '演示截图.png', meta: '1 张 · 2026.06', status: '本人补充', kind: 'info',
          preview: {
            title: '演示截图', subtitle: '流程演示',
            lines: [
              '页面：经历筛选、岗位详情、简历草稿。',
              '用途：向同学说明事实如何被引用。',
              '备注：截图中的姓名与学校为示例数据。'
            ],
            highlight: '截图中的姓名与学校为示例数据'
          }
        }
      ]
    },
    {
      id: 'data', title: '数据分析实习', type: '实习经历',
      group: '2026', start: '2026.07', end: '2026.08', dates: '2026.07 – 2026.08', sort: 202608,
      org: '示例金融 · 数据团队', role: '数据清洗与分析支持',
      status: '待确认', statusKind: 'warn',
      summary: '在数据团队完成公开经营数据的清洗与周度看板维护，参与两次复盘；关键指标口径仍待最后确认。',
      contributions: [
        '清洗 3 份公开经营数据表，整理字段说明、异常值与缺失值。',
        '维护周度经营看板，参与 2 次复盘并记录待确认指标。',
        '与团队核对指标口径，保留来源与待确认项。'
      ],
      outcomes: [
        '形成可复用的周度看板结构与字段说明。',
        '关键数字与口径尚未确认，暂不写入对外简历。'
      ],
      facts: [
        { id: 'F-201', text: '清洗 3 份公开经营数据表', source: '看板截图 · 2026.08', material: 'data-board', status: '待确认', kind: 'warn' },
        { id: 'F-202', text: '搭建周度经营看板并输出 2 次复盘', source: '实习记录 · 2026.08', material: 'data-doc', status: '待确认', kind: 'warn' },
        { id: 'F-203', text: '记录指标口径与待确认项', source: '看板截图 · 2026.08', material: 'data-board', status: '待确认', kind: 'warn' }
      ],
      materials: [
        {
          id: 'data-doc', name: '实习证明.pdf', meta: '扫描件 · 待补充', status: '待补充', kind: 'warn',
          preview: {
            title: '实习证明 · 待补充', subtitle: '在职信息',
            lines: [
              '实习单位：示例金融；岗位：数据实习生。',
              '在职时间：2026.07 – 2026.08。',
              '备注：扫描件与关键数字尚未上传，暂不作为已核对事实。'
            ],
            highlight: '扫描件与关键数字尚未上传'
          }
        },
        {
          id: 'data-board', name: '看板截图.png', meta: '1 张 · 2026.08', status: '本人确认', kind: 'info',
          preview: {
            title: '周度经营看板 · 示例', subtitle: '复盘材料',
            lines: [
              '页面：周度经营数据与异常值标记。',
              '用途：复盘会展示；关键指标口径待确认。',
              '备注：截图中的数值为合成演示数据。'
            ],
            highlight: '关键指标口径待确认'
          }
        }
      ]
    },
    {
      id: 'campus', title: '学生会职业发展部', type: '校园活动',
      group: '2025', start: '2025.09', end: '2025.12', dates: '2025.09 – 2025.12', sort: 202512,
      org: '示例大学 · 学生会', role: '活动负责人',
      status: '本人确认', statusKind: 'ok',
      summary: '策划并主持行业分享与简历工作坊，负责议程、嘉宾沟通和现场执行。',
      contributions: [
        '策划 2 场行业分享会，设计议程与互动环节。',
        '组织 1 场简历工作坊，联系 3 位校友嘉宾。',
        '负责现场分工、物料与活动记录。'
      ],
      outcomes: [
        '两场活动按计划完成，保留海报与工作群记录。',
        '参与人数口径仍待与报名记录核对。'
      ],
      facts: [
        { id: 'F-301', text: '策划并主持 2 场行业分享会', source: '活动海报 · 2025.10', material: 'campus-poster', status: '已确认', kind: 'ok' },
        { id: 'F-302', text: '组织简历工作坊，联系 3 位校友嘉宾', source: '工作群记录 · 2025.11', material: 'campus-chat', status: '已确认', kind: 'ok' },
        { id: 'F-303', text: '设计议程与现场分工', source: '活动海报 · 2025.10', material: 'campus-poster', status: '已确认', kind: 'ok' },
        { id: 'F-304', text: '参与人数口径', source: '报名记录 · 待核', status: '待核', kind: 'warn' }
      ],
      materials: [
        {
          id: 'campus-poster', name: '活动海报.png', meta: '1 张 · 2025.10', status: '已确认', kind: 'ok',
          preview: {
            title: '行业分享会 · 主视觉', subtitle: '活动海报',
            lines: [
              '主题：从校园到职场的第一份简历。',
              '形式：2 场分享会 + 1 场工作坊。',
              '备注：参与人数待与报名记录核对。'
            ],
            highlight: '参与人数待与报名记录核对'
          }
        },
        {
          id: 'campus-chat', name: '工作群记录.txt', meta: '摘录 · 2025.11', status: '本人确认', kind: 'info',
          preview: {
            title: '工作群记录 · 摘录', subtitle: '沟通与分工',
            lines: [
              '嘉宾沟通：3 位校友确认出席。',
              '现场分工：签到、物料、摄影、记录。',
              '备注：聊天记录已脱敏，仅保留工作安排。'
            ],
            highlight: '3 位校友确认出席'
          }
        }
      ]
    },
    {
      id: 'competition', title: '商业分析挑战赛', type: '比赛经历',
      group: '2025', start: '2025.10', end: '2025.11', dates: '2025.10 – 2025.11', sort: 202511,
      org: '示例大学 · 4 人团队', role: '市场分析',
      status: '证据待补', statusKind: 'err',
      summary: '以消费品牌为案例完成市场与渠道分析，参与方案汇报；获奖证书尚未上传。',
      contributions: [
        '负责消费品牌的市场与渠道分析。',
        '与 3 位队友协作完成案例结构与汇报。',
        '整理数据来源与分析假设。'
      ],
      outcomes: [
        '完成一份市场分析稿件与团队汇报。',
        '获奖证书未上传，奖项暂不写入简历。'
      ],
      facts: [
        { id: 'F-401', text: '完成消费品牌市场与渠道分析', source: '分析稿件 · 2025.11', material: 'comp-doc', status: '本人确认', kind: 'ok' },
        { id: 'F-402', text: '获得团队奖项', source: '获奖证书 · 未上传', status: '证据待补', kind: 'err' }
      ],
      materials: [
        {
          id: 'comp-doc', name: '分析稿件.pdf', meta: '示例稿件 · 2025.11', status: '本人确认', kind: 'info',
          preview: {
            title: '消费品牌市场分析 · 摘录', subtitle: '案例稿件',
            lines: [
              '对象：消费品牌与渠道结构分析。',
              '方法：桌面研究、竞品对比与渠道假设。',
              '备注：稿件中的品牌与数据均为示例。'
            ],
            highlight: '品牌与数据均为示例'
          }
        },
        {
          id: 'comp-award', name: '获奖证书', meta: '原件 · 未上传', status: '证据待补', kind: 'err',
          preview: {
            title: '获奖证书 · 未上传', subtitle: '待补原件',
            lines: [
              '当前只有口头记录，没有证书或主办方文件。',
              '补证前，奖项不作为已具备能力写入简历。',
              '下一步：上传证书原件并记录核验时间。'
            ],
            highlight: '补证前，奖项不作为已具备能力写入简历'
          }
        }
      ]
    },
    {
      id: 'skill', title: '技能与证书', type: '技能',
      group: '持续', start: '持续', end: '', dates: '持续更新', sort: 0,
      org: '个人维护', role: '本人补充',
      status: '本人补充', statusKind: 'info',
      summary: '本人维护的技能清单；证书与考试日期仍需补充原件。',
      contributions: [
        'Python · 数据分析：课程项目与 AI Agent 项目使用。',
        'SQL · 数据查询：课程练习与实习任务使用。',
        '英文阅读：用于行业材料与文档阅读。'
      ],
      outcomes: [
        '技能熟练度由本人补充，不参与匹配评分。',
        '证书类事实需原件定位。'
      ],
      facts: [
        { id: 'F-501', text: 'Python · 数据分析', source: '本人补充', status: '本人补充', kind: 'info' },
        { id: 'F-502', text: 'SQL · 数据查询', source: '本人补充', status: '本人补充', kind: 'info' },
        { id: 'F-503', text: '英文阅读 · 行业材料', source: '本人补充', status: '本人补充', kind: 'info' }
      ],
      materials: [
        {
          id: 'skill-cert', name: '证书清单.pdf', meta: '待补充', status: '待补充', kind: 'warn',
          preview: {
            title: '证书清单 · 待补充', subtitle: '技能材料',
            lines: [
              '已列技能：Python、SQL、英文阅读。',
              '证书原件与考试日期尚未上传。',
              '备注：自评熟练度不作为已核对事实。'
            ],
            highlight: '证书原件与考试日期尚未上传'
          }
        }
      ]
    }
  ];

  function initExperience() {
    const listEl = $('[data-exp-list]');
    const detailEl = $('[data-exp-detail]');
    const galleryEl = $('[data-exp-gallery]');
    const browserEl = $('[data-exp-browser]');
    const searchEl = $('[data-exp-search]');
    const countEl = $('[data-exp-count]');
    if (!listEl || !detailEl) return;

    const state = {
      selected: null,
      query: '',
      type: 'all',
      view: 'list',
      mode: 'view',
      previewMaterial: null,
      mobileDetail: false
    };

    const typeButtons = $$('[data-type-filter]');
    const viewButtons = $$('[data-view]');
    const statusKinds = {
      '证据已核对': 'ok', '本人确认': 'ok', '已确认': 'ok', '待确认': 'warn',
      '证据待补': 'err', '本人补充': 'info', '待核': 'warn', '待补充': 'warn'
    };
    const countVerified = () => EXPERIENCES.reduce((sum, record) =>
      sum + record.facts.filter(fact => ['已核对', '已确认', '本人确认'].includes(fact.status)).length, 0);
    const countMaterials = () => EXPERIENCES.reduce((sum, record) => sum + record.materials.length, 0);

    function filtered() {
      const query = state.query.trim().toLowerCase();
      return EXPERIENCES.filter(record => {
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
      countEl.textContent = `${EXPERIENCES.length} 段经历 · ${countVerified()} 条已确认事实 · ${countMaterials()} 份材料`;
      typeButtons.forEach(button => {
        const type = button.dataset.typeFilter;
        const count = type === 'all' ? EXPERIENCES.length : EXPERIENCES.filter(r => r.type === type).length;
        const slot = $(`[data-count-for="${type}"]`, button);
        if (slot) slot.textContent = count;
      });
    }

    function renderList(list = filtered()) {
      if (!list.length) {
        listEl.innerHTML = `<div class="v2-empty"><strong>没有匹配的经历</strong>换一个关键词或类型，或者清除筛选。</div>
          <div style="padding:12px 20px"><button class="v2-textbtn" type="button" data-reset-filters>清除筛选</button></div>`;
        return;
      }
      const groups = [];
      list.forEach(record => {
        let group = groups.find(item => item.name === record.group);
        if (!group) { group = { name: record.group, records: [] }; groups.push(group); }
        group.records.push(record);
      });
      listEl.innerHTML = groups.map(group => `
        <div class="v2-year">${esc(group.name)}<span>${group.records.length} 段</span></div>
        ${group.records.map(record => `
          <button class="v2-row" type="button" data-select="${record.id}" aria-current="${String(record.id === state.selected)}">
            <span class="v2-row-top"><span class="v2-row-type">${esc(record.type)}</span><span>${esc(record.dates)}</span></span>
            <span class="v2-row-title">${esc(record.title)}</span>
            <span class="v2-row-org">${esc(record.org)} · ${esc(record.role)}</span>
            <span class="v2-row-summary">${esc(record.summary)}</span>
            <span class="v2-row-meta">
              <span class="v2-status" data-kind="${record.statusKind}">${esc(record.status)}</span>
              <span>${record.facts.length} 条事实</span>
              <span>${record.materials.length} 份材料</span>
            </span>
          </button>
        `).join('')}
      `).join('');
    }

    function updateRowSelection() {
      $$('.v2-row', listEl).forEach(button => {
        button.setAttribute('aria-current', String(button.dataset.select === state.selected));
      });
    }

    function docLine(line, highlight) {
      const safe = esc(line);
      if (!highlight || !line.includes(highlight)) return safe;
      return safe.replace(esc(highlight), `<mark>${esc(highlight)}</mark>`);
    }

    function renderView(record) {
      const facts = record.facts.length ? `
        <table class="v2-facts">
          <thead><tr><th>事实</th><th>来源</th><th>状态</th><th></th></tr></thead>
          <tbody>${record.facts.map(fact => `
            <tr>
              <td class="fact-main"><span class="fact-id">${esc(fact.id)}</span><span class="fact-text">${esc(fact.text)}</span></td>
              <td class="fact-source">${esc(fact.source)}</td>
              <td class="fact-status"><span class="v2-status" data-kind="${fact.kind}">${esc(fact.status)}</span></td>
              <td class="fact-action">${fact.material ? `<button class="v2-textbtn" type="button" data-material="${esc(fact.material)}">查看</button>` : '<span class="v2-note">—</span>'}</td>
            </tr>`).join('')}</tbody>
        </table>` : `<p class="v2-note">尚未添加事实。添加材料或事实后，才能被简历与岗位匹配引用。</p>`;

      const materials = record.materials.length ? `
        <div class="v2-materials">${record.materials.map(material => `
          <div class="v2-material">
            ${icon('file-text')}
            <span class="v2-material-main"><span class="v2-material-name">${esc(material.name)}</span><span class="v2-material-meta">${esc(material.meta)}</span></span>
            <span class="v2-status" data-kind="${material.kind}">${esc(material.status)}</span>
            <button class="v2-textbtn" type="button" data-material="${esc(material.id)}">查看</button>
          </div>`).join('')}</div>` : `<p class="v2-note">尚未添加材料。示例页面中，原始材料会在这里提供预览与定位。</p>`;

      const previewMaterial = record.materials.find(material => material.id === state.previewMaterial && material.preview);
      const preview = previewMaterial ? `
        <div class="v2-material-preview" data-material-preview>
          <div class="v2-doc">
            <div class="v2-doc-head"><h3>${esc(previewMaterial.preview.title)}</h3><span>${esc(previewMaterial.preview.subtitle)}</span></div>
            ${previewMaterial.preview.lines.map(line => `<p>${docLine(line, previewMaterial.preview.highlight)}</p>`).join('')}
            <div class="v2-doc-foot">示例材料 · 已脱敏 · 仅用于演示事实定位</div>
          </div>
          <div class="v2-preview-meta"><span>${esc(previewMaterial.name)} · ${esc(previewMaterial.meta)}</span><button class="v2-textbtn" type="button" data-toast="演示：打开原始材料。正式页面将定位到原件页码。">打开原文</button></div>
        </div>` : '';

      return `
        <button class="v2-detail-back" type="button" data-back>${icon('chevron-left')}返回列表</button>
        <div class="v2-detail-head">
          <div class="v2-detail-head-main">
            <p class="v2-detail-kicker">${esc(record.type)} · ${esc(record.dates)}</p>
            <h2 class="v2-detail-title" tabindex="-1">${esc(record.title)}</h2>
            <p class="v2-detail-meta"><span>${esc(record.org)}</span><span>${esc(record.role)}</span></p>
          </div>
          <div class="v2-detail-actions">
            <span class="v2-status" data-kind="${record.statusKind}">${esc(record.status)}</span>
            <button class="v2-btn v2-btn--sm" type="button" data-action="edit">${icon('pencil')}编辑</button>
          </div>
        </div>
        <p class="v2-detail-summary">${esc(record.summary)}</p>
        <section class="v2-section">
          <div class="v2-section-head"><h2>职责与贡献</h2></div>
          <ul class="v2-bullets">${record.contributions.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
        </section>
        <section class="v2-section">
          <div class="v2-section-head"><h2>成果摘要</h2></div>
          <ul class="v2-bullets">${record.outcomes.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
        </section>
        <section class="v2-section">
          <div class="v2-section-head"><h2>相关事实 <small>${record.facts.length} 条</small></h2></div>
          ${facts}
        </section>
        <section class="v2-section">
          <div class="v2-section-head"><h2>材料 <small>${record.materials.length} 份</small></h2></div>
          ${materials}
          ${preview}
        </section>
        <p class="v2-note" style="margin-top:18px">修改标题、时间、归属或证据会使既有核验失效，并保留审计历史。本页为演示，不写入正式事实库。</p>
      `;
    }

    function renderForm(record, isNew) {
      const value = key => esc(record?.[key] ?? '');
      const textValue = key => esc((record?.[key] ?? []).join('\n'));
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
            <label class="v2-field">经历名称<input name="title" type="text" value="${isNew ? '' : value('title')}" required></label>
            <label class="v2-field">类型
              <select name="type">
                ${['项目经历', '实习经历', '校园活动', '比赛经历', '技能'].map(type => `<option${record?.type === type ? ' selected' : ''}>${type}</option>`).join('')}
              </select>
            </label>
            <label class="v2-field">开始时间<input name="start" type="text" placeholder="如 2026.03" value="${isNew ? '' : value('start')}"></label>
            <label class="v2-field">结束时间<input name="end" type="text" placeholder="如 2026.06" value="${isNew ? '' : value('end')}"></label>
            <label class="v2-field">组织 / 项目<input name="org" type="text" value="${isNew ? '' : value('org')}"></label>
            <label class="v2-field">个人角色<input name="role" type="text" value="${isNew ? '' : value('role')}"></label>
          </div>
          <label class="v2-field">状态
            <select name="status">
              ${['证据已核对', '本人确认', '待确认', '证据待补', '本人补充'].map(status => `<option${(record?.status || '待确认') === status ? ' selected' : ''}>${status}</option>`).join('')}
            </select>
          </label>
          <label class="v2-field">一句话概括<textarea name="summary" rows="3">${isNew ? '' : value('summary')}</textarea></label>
          <div class="v2-form-grid">
            <label class="v2-field">职责与贡献（每行一条）<textarea name="contributions" rows="5">${isNew ? '' : textValue('contributions')}</textarea></label>
            <label class="v2-field">成果摘要（每行一条）<textarea name="outcomes" rows="5">${isNew ? '' : textValue('outcomes')}</textarea></label>
          </div>
          <div class="v2-form-actions">
            <button class="v2-btn v2-btn--primary" type="button" data-save-exp>保存</button>
            <button class="v2-btn" type="button" data-cancel>取消</button>
            <span class="v2-form-note">演示：仅保存在当前页面，不写入事实库；事实与材料保持原样。</span>
          </div>
        </form>`;
    }

    function renderDetail() {
      if (state.mode === 'new') {
        detailEl.innerHTML = `<div class="v2-detail v2-detail-edit">${renderForm(null, true)}</div>`;
        return;
      }
      const record = EXPERIENCES.find(item => item.id === state.selected);
      if (!record) {
        detailEl.innerHTML = `<div class="v2-detail"><div class="v2-empty"><strong>选择一段经历</strong>左侧列表按时间分组展示你的经历、事实与材料。</div></div>`;
        return;
      }
      if (state.mode === 'edit') {
        detailEl.innerHTML = `<div class="v2-detail v2-detail-edit">${renderForm(record, false)}</div>`;
        return;
      }
      detailEl.innerHTML = `<div class="v2-detail">${renderView(record)}</div>`;
    }

    function renderGallery(list = filtered()) {
      if (!list.length) {
        galleryEl.innerHTML = `<div class="v2-empty" style="grid-column:1/-1"><strong>没有匹配的经历</strong>换一个关键词或类型，或者清除筛选。</div>`;
        return;
      }
      galleryEl.innerHTML = list.map(record => {
        const material = record.materials.find(item => item.preview);
        const excerpt = material?.preview.lines[0] || '';
        return `
          <button class="v2-gcard" type="button" data-gallery-select="${record.id}">
            ${material ? `<span class="v2-gdoc"><span class="doc-title">${esc(material.preview.title)}</span><span class="g-excerpt">${esc(excerpt)}</span></span>` : ''}
            <span class="v2-gbody">
              <span class="v2-gmeta"><span>${esc(record.type)}</span><span>${esc(record.dates)}</span></span>
              <span class="v2-gtitle">${esc(record.title)}</span>
              <span class="v2-gorg">${esc(record.org)} · ${esc(record.role)}</span>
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
      if (state.selected !== id) state.previewMaterial = null;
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
      const field = $('[data-exp-form] [name="title"]', detailEl);
      field?.focus();
    }

    function saveForm() {
      const form = $('[data-exp-form]', detailEl);
      if (!form) return;
      const title = form.elements.title.value.trim();
      if (!title) {
        form.elements.title.focus();
        showToast('请填写经历名称。');
        return;
      }
      const record = {
        title,
        type: form.elements.type.value,
        start: form.elements.start.value.trim(),
        end: form.elements.end.value.trim(),
        org: form.elements.org.value.trim() || '未填写组织',
        role: form.elements.role.value.trim() || '未填写角色',
        status: form.elements.status.value,
        summary: form.elements.summary.value.trim(),
        contributions: form.elements.contributions.value.split('\n').map(item => item.trim()).filter(Boolean),
        outcomes: form.elements.outcomes.value.split('\n').map(item => item.trim()).filter(Boolean)
      };
      record.dates = record.end ? `${record.start} – ${record.end}` : (record.start || '未填写时间');
      const year = /^(\d{4})/.exec(record.start);
      record.group = year ? year[1] : '持续';
      record.sort = Number(record.start.replace('.', '')) || 0;
      record.statusKind = statusKinds[record.status] || 'warn';

      if (state.mode === 'new') {
        record.id = `exp-${Date.now()}`;
        record.facts = [];
        record.materials = [];
        EXPERIENCES.push(record);
        state.selected = record.id;
        state.type = 'all';
        state.query = '';
        if (searchEl) searchEl.value = '';
        typeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.typeFilter === 'all')));
      } else {
        const current = EXPERIENCES.find(item => item.id === state.selected);
        if (current) {
          Object.assign(current, record, { facts: current.facts, materials: current.materials, id: current.id });
        }
      }
      state.mode = 'view';
      state.previewMaterial = null;
      state.view = 'list';
      browserEl.hidden = false;
      galleryEl.hidden = true;
      viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
      renderToolbar();
      renderList();
      renderDetail();
      state.mobileDetail = true;
      browserEl.classList.add('is-detail-open');
      $('.v2-detail-title', detailEl)?.focus();
      showToast(state.mode === 'view' ? '已保存草稿（演示）。' : '已保存。');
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

    // events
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

    document.addEventListener('click', event => {
      const newButton = event.target.closest('[data-action="new"]');
      if (newButton) {
        state.view = 'list';
        browserEl.hidden = false;
        galleryEl.hidden = true;
        viewButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === 'list')));
        openDetailMode('new');
        return;
      }
      const editButton = event.target.closest('[data-action="edit"]');
      if (editButton) {
        openDetailMode('edit');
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
        if (isMobile()) {
          window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
          $('.v2-detail-back', detailEl)?.focus();
        } else {
          $('.v2-detail-title', detailEl)?.focus();
        }
        return;
      }
      const back = event.target.closest('[data-back]');
      if (back) {
        if (state.mode !== 'view') state.mode = 'view';
        state.mobileDetail = false;
        browserEl.classList.remove('is-detail-open');
        renderDetail();
        window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        $('.v2-row[aria-current="true"]', listEl)?.focus();
        return;
      }
      const cancel = event.target.closest('[data-cancel]');
      if (cancel) {
        const wasNew = state.mode === 'new';
        state.mode = 'view';
        state.previewMaterial = null;
        if (wasNew) {
          state.mobileDetail = false;
          browserEl.classList.remove('is-detail-open');
          ensureSelection();
        }
        renderDetail();
        return;
      }
      const save = event.target.closest('[data-save-exp]');
      if (save) {
        saveForm();
        return;
      }
      const material = event.target.closest('[data-material]');
      if (material) {
        state.previewMaterial = material.dataset.material;
        renderDetail();
        requestAnimationFrame(() => {
          $('[data-material-preview]', detailEl)?.scrollIntoView({ block: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        });
        return;
      }
      const reset = event.target.closest('[data-reset-filters]');
      if (reset) {
        resetFilters();
      }
    });

    ensureSelection();
    renderToolbar();
    renderList();
    renderDetail();
  }

  /* =========================================================
     岗位探索
     ========================================================= */
  const JOBS = [
    {
      id: 'ai-pm', title: 'AI 产品实习生', company: '示例科技', city: '深圳', type: '实习', duration: '3 个月',
      direction: 'AI / 数据', industry: '科技', status: '招聘中', statusKind: 'ok', featured: true,
      published: '2026-12-07', verified: '2026-12-09', deadline: '待确认',
      sourceState: '已核验', sourceKind: 'ok',
      photo: 'assets/industry/technology.webp', photoLabel: '行业示意摄影 · 科技，非企业实景',
      summary: '参与 AI 产品需求整理、Agent 交互流程与验收用例，协作推进功能落地。',
      work: ['整理 AI 产品需求与竞品信息。', '协助设计 Agent 交互流程与验收用例。', '跟进功能验收与用户反馈，记录可复核的问题。'],
      requirements: ['本科及以上，能连续实习 3 个月。', '具备数据分析与清晰表达能力。', '对 AI 产品与 Agent 方向有持续兴趣。'],
      conditions: ['每周到岗 4 天，连续实习 3 个月。', '完整任职资格以发布方原文为准。'],
      match: [
        { req: '连续实习 3 个月', state: 'met', evidence: '个人时间安排', note: '可按要求安排。' },
        { req: '数据分析与清晰表达', state: 'met', evidence: 'F-102 / F-108 · AI Agent 项目', note: '项目文档与验收记录可追溯。' },
        { req: 'AI 产品 / Agent 相关经验', state: 'partial', evidence: 'F-102 · AI Agent 项目', note: '有项目实践，但非正式产品岗位。' },
        { req: '正式产品实习经历', state: 'gap', evidence: '—', note: '暂无已核对证据；建议补充正式产品实习或可核验的产品交付。' }
      ],
      sourceNote: '公开列表摘要 · 核验 2026-12-09。完整 JD 以发布方原文为准；未知资格不推断。'
    },
    {
      id: 'data', title: '数据分析实习生', company: '示例金融', city: '上海', type: '实习', duration: '每周 4 天',
      direction: 'AI / 数据', industry: '金融', status: '招聘中', statusKind: 'ok',
      published: '2026-12-07', verified: '2026-12-08', deadline: '2026-12-18',
      sourceState: '仅摘要', sourceKind: 'info',
      summary: '清洗业务数据、维护周度报表，并协助搭建指标看板。',
      work: ['清洗业务数据，维护周度分析报表。', '协助搭建指标看板并输出复盘结论。', '与团队核对指标口径与数据来源。'],
      requirements: ['熟悉 SQL 与 Python 数据处理。', '能说明指标口径与数据来源。', '每周可到岗 4 天，连续 3 个月。'],
      conditions: ['公开摘要未包含完整任职资格。', '截止时间 2026-12-18，以发布方原文为准。'],
      match: [
        { req: 'SQL / Python 数据处理', state: 'partial', evidence: 'F-201 · 数据分析实习（待确认）', note: '课程与实习中均有使用，但实习事实仍待确认。' },
        { req: '指标口径与数据来源', state: 'gap', evidence: '—', note: '实习记录中标注为待确认；建议先核对数字与指标口径，再补齐来源。' },
        { req: '每周 4 天到岗', state: 'met', evidence: '个人时间安排', note: '可按要求安排。' }
      ],
      sourceNote: '公开摘要 · 核验 2026-12-08。完整 JD 以发布方原文为准；指标口径未被写作已具备能力。'
    },
    {
      id: 'product-ops', title: '用户研究实习生', company: '示例互联网', city: '上海', type: '实习', duration: '3 个月',
      direction: '产品 / 运营', industry: '互联网', status: '招聘中', statusKind: 'ok',
      published: '2026-12-06', verified: '2026-12-08', deadline: '2026-12-19',
      sourceState: '已核验', sourceKind: 'ok',
      summary: '协助用户访谈、问卷与可用性测试，整理研究结论并跟进产品反馈。',
      work: ['协助用户访谈与问卷执行。', '整理访谈纪要、可用性测试记录与研究结论。', '跟进产品反馈并维护研究材料。'],
      requirements: ['有访谈、问卷或可用性测试经验。', '能结构化整理研究结论。', '每周可到岗 3 天，连续 3 个月。'],
      conditions: ['完整任职资格以发布方原文为准。', '截止时间 2026-12-19。'],
      match: [
        { req: '访谈 / 问卷执行', state: 'partial', evidence: 'F-301 · 学生会活动（已确认）', note: '有组织与嘉宾沟通经验，但非正式用户研究。' },
        { req: '结构化整理研究结论', state: 'met', evidence: 'F-108 · AI Agent 项目', note: '项目中有结构化文档与验收用例。' },
        { req: '正式用户研究项目', state: 'gap', evidence: '—', note: '暂无已核对证据；建议补充正式用户研究项目或访谈记录。' }
      ],
      sourceNote: '公开列表摘要 · 核验 2026-12-08。完整 JD 以发布方原文为准。'
    },
    {
      id: 'ai-asst', title: 'AI 产品助理 · 校招', company: '示例互联网', city: '深圳', type: '校招', duration: '2027 届',
      direction: 'AI / 数据', industry: '互联网', status: '招聘中', statusKind: 'ok',
      published: '2026-12-05', verified: '2026-12-07', deadline: '2026-12-20',
      sourceState: '已核验', sourceKind: 'ok',
      summary: '协助产品经理整理需求、跟进原型与功能验收。',
      work: ['整理需求与原型反馈。', '跟进功能验收与用户反馈。', '维护产品文档与会议记录。'],
      requirements: ['2027 届本科及以上。', '对 AI 产品与用户体验有兴趣。', '能连续实习 3 个月。'],
      conditions: ['校招届别与时间要求以发布方原文为准。', '截止时间 2026-12-20。'],
      match: [
        { req: '2027 届本科及以上', state: 'met', evidence: '个人档案 · 2027 届', note: '示例档案中的届别信息。' },
        { req: 'AI 产品 / 用户体验兴趣', state: 'met', evidence: 'F-102 · AI Agent 项目', note: '项目方向与岗位相关。' },
        { req: '正式产品实习', state: 'gap', evidence: '—', note: '暂无已核对证据；建议补充正式产品实习或校招作品集。' }
      ],
      sourceNote: '公开校招信息 · 核验 2026-12-07。投递前请核对届别与时间要求。'
    },
    {
      id: 'invest', title: '投研助理', company: '示例资管', city: '北京', type: '校招', duration: '研究支持',
      direction: '金融 / 投研', industry: '金融', status: '资格待确认', statusKind: 'warn',
      published: '2026-12-05', verified: '2026-12-06', deadline: '待确认',
      sourceState: '资格待确认', sourceKind: 'warn',
      summary: '收集行业与公司数据，整理研究底稿，协助撰写行业简报。',
      work: ['收集行业与公司数据，整理研究底稿。', '协助撰写行业跟踪简报。', '维护数据来源与更新记录。'],
      requirements: ['金融、经济或相关专业。', '完整任职资格尚未核验。'],
      conditions: ['岗位资格与截止时间待核验。', '请先阅读来源原文，再决定是否生成简历。'],
      match: [],
      sourceNote: '公开摘要 · 核验 2026-12-06。资格未知时不纳入匹配计算。'
    },
    {
      id: 'consult', title: '商业分析实习生', company: '示例咨询', city: '北京', type: '实习', duration: '项目制',
      direction: '咨询 / 商业分析', industry: '咨询', status: '招聘中', statusKind: 'ok',
      published: '2026-12-03', verified: '2026-12-05', deadline: '2026-12-15',
      sourceState: '已核验', sourceKind: 'ok',
      summary: '参与访谈纪要与桌面研究，整理数据与案例，支持方案撰写。',
      work: ['参与访谈纪要与桌面研究。', '整理数据和案例，支持方案撰写。', '维护项目资料与版本。'],
      requirements: ['有案例研究或商业分析经验。', '结构化表达与快速学习能力。', '熟练使用表格与演示工具。'],
      conditions: ['项目制，具体周期以发布方原文为准。', '截止时间 2026-12-15。'],
      match: [
        { req: '案例研究 / 商业分析经验', state: 'partial', evidence: 'F-401 · 商业分析挑战赛（证书待补）', note: '有比赛案例经验，但获奖证书未上传。' },
        { req: '结构化表达', state: 'met', evidence: 'F-108 · AI Agent 项目', note: '项目文档与验收记录可追溯。' },
        { req: '正式咨询项目', state: 'gap', evidence: '—', note: '暂无已核对证据；建议补充正式咨询项目或案例成果。' }
      ],
      sourceNote: '公开列表摘要 · 核验 2026-12-05。完整 JD 以发布方原文为准。'
    },
    {
      id: 'ops', title: '用户运营实习生', company: '示例消费', city: '广州', type: '实习', duration: '3 个月',
      direction: '消费 / 品牌', industry: '消费', status: '已截止', statusKind: 'err',
      published: '2026-11-28', verified: '2026-12-04', deadline: '2026-12-04',
      sourceState: '已核验', sourceKind: 'ok',
      summary: '维护用户社群与内容排期，整理活动数据与反馈。',
      work: ['维护用户社群与内容排期。', '整理活动数据与用户反馈。'],
      requirements: ['完整 JD 仍在公开页面历史存档中。'],
      conditions: ['岗位已截止，不再接受投递。'],
      match: [],
      sourceNote: '历史岗位 · 核验 2026-12-04。记录不会自动删除。'
    },
    {
      id: 'brand', title: '品牌内容实习生', company: '示例品牌', city: '广州', type: '实习', duration: '3 个月',
      direction: '消费 / 品牌', industry: '消费', status: '招聘中', statusKind: 'ok',
      published: '2026-12-04', verified: '2026-12-06', deadline: '2026-12-22',
      sourceState: '已核验', sourceKind: 'ok',
      summary: '协助品牌内容策划、社交媒体排期与素材整理。',
      work: ['协助品牌内容策划与选题整理。', '维护社交媒体排期与素材库。', '整理内容表现与反馈。'],
      requirements: ['有内容策划或社交媒体经验。', '能持续产出并校对文字。', '每周可到岗 3 天。'],
      conditions: ['完整任职资格以发布方原文为准。', '截止时间 2026-12-22。'],
      match: [
        { req: '品牌内容 / 社交媒体经验', state: 'partial', evidence: 'F-401 · 商业分析挑战赛（证书待补）', note: '有消费品牌案例，但缺少内容运营记录。' },
        { req: '持续产出与校对', state: 'gap', evidence: '—', note: '暂无已核对证据；建议补充内容运营记录或作品集。' }
      ],
      sourceNote: '公开列表摘要 · 核验 2026-12-06。完整 JD 以发布方原文为准。'
    }
  ];

  function initJobs() {
    const leadEl = $('[data-discovery-lead]');
    const recentEl = $('[data-recent-list]');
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
    if (!leadEl || !recentEl || !listEl || !detailEl) return;

    const saved = new Set();
    const state = {
      mode: 'discover',
      selected: null,
      query: '',
      city: 'all',
      direction: 'all',
      source: 'all',
      mobileDetail: false
    };
    const tabs = $$('[data-mode]');
    const matchLabels = { met: '有相关证据', partial: '部分相关', gap: '待确认' };
    const matchKinds = { met: 'ok', partial: 'warn', gap: 'muted' };

    function bookmarkButton(job, text = false) {
      const on = saved.has(job.id);
      if (text) {
        return `<button class="v2-btn v2-btn--sm${on ? ' is-saved' : ''}" type="button" data-save="${job.id}" aria-pressed="${on}">${icon('bookmark')}${on ? '已收藏' : '收藏'}</button>`;
      }
      return `<button class="v2-bookmark${on ? ' is-saved' : ''}" type="button" data-save="${job.id}" aria-pressed="${on}" aria-label="${on ? '取消收藏' : '收藏岗位'}">${icon('bookmark')}</button>`;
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
    }

    function filteredJobs() {
      const query = state.query.trim().toLowerCase();
      return JOBS.filter(job => {
        if (state.city !== 'all' && job.city !== state.city) return false;
        if (state.direction !== 'all' && job.direction !== state.direction) return false;
        if (state.source !== 'all' && job.sourceState !== state.source) return false;
        if (!query) return true;
        return [job.title, job.company, job.city, job.type, job.direction, job.industry, job.summary,
          ...job.work, ...job.requirements].join(' ').toLowerCase().includes(query);
      }).sort((a, b) => b.verified.localeCompare(a.verified));
    }

    function featureHtml(job) {
      return `
        <article class="v2-feature">
          ${job.photo ? `<figure><img src="${esc(job.photo)}" alt="${esc(job.photoLabel)}"><figcaption>${esc(job.photoLabel)}</figcaption></figure>` : ''}
          <div class="v2-feature-body">
            <p class="v2-industry-label">${esc(job.direction)} · ${esc(job.industry)}</p>
            <h2>${esc(job.title)}</h2>
            <p class="v2-company">${esc(job.company)} · ${esc(job.city)}</p>
            <div class="v2-job-meta">
              <span>${esc(job.type)}</span><span>${esc(job.duration)}</span>
              <span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span>
              <span>核验 ${esc(job.verified)}</span>
            </div>
            <p class="v2-job-work">${esc(job.summary)}</p>
            <dl class="v2-qual">
              <div><dt>核心工作</dt><dd>${esc(job.work[0])}</dd></div>
              <div><dt>必要资格</dt><dd>${esc(job.requirements.slice(0, 2).map(item => item.replace(/[。；;]$/, '')).join('；') + '。')}</dd></div>
            </dl>
            <div class="v2-feature-actions">
              <button class="v2-btn v2-btn--primary" type="button" data-open-job="${job.id}">查看详情</button>
              ${bookmarkButton(job)}
            </div>
          </div>
        </article>`;
    }

    function recentRow(job) {
      return `
        <div class="v2-recent-row">
          <button class="v2-recent-main" type="button" data-open-job="${job.id}">
            <span class="t">${esc(job.title)}</span>
            <span class="c">${esc(job.company)} · ${esc(job.city)}</span>
            <span class="m"><span>${esc(job.type)}</span><span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span><span>核验 ${esc(job.verified)}</span></span>
          </button>
          ${bookmarkButton(job)}
        </div>`;
    }

    function renderDiscovery() {
      const lead = JOBS.find(job => job.featured) || JOBS[0];
      leadEl.innerHTML = featureHtml(lead);
      const recent = JOBS.filter(job => job.id !== lead.id)
        .sort((a, b) => b.verified.localeCompare(a.verified)).slice(0, 4);
      recentEl.innerHTML = recent.map(recentRow).join('');
      const directions = [...new Set(JOBS.map(job => job.direction))];
      directionsEl.innerHTML = directions.map(direction => {
        const count = JOBS.filter(job => job.direction === direction).length;
        return `<button class="v2-direction-link" type="button" data-direction-link="${esc(direction)}">${esc(direction)}<span class="n">${count}</span></button>`;
      }).join('');
      syncSaved();
    }

    function renderJobList(list) {
      if (!list.length) {
        listEl.innerHTML = `<div class="v2-empty"><strong>没有匹配的岗位</strong>换一个关键词或来源条件，或清除筛选。</div>
          <div style="padding:12px 18px"><button class="v2-textbtn" type="button" data-reset-job-filters>清除筛选</button></div>`;
        return;
      }
      listEl.innerHTML = list.map(job => `
        <div class="v2-job-row${job.id === state.selected ? ' is-selected' : ''}">
          <button class="v2-job-main" type="button" data-select-job="${job.id}">
            <span class="title">${esc(job.title)}</span>
            <span class="company">${esc(job.company)}</span>
            <span class="meta"><span>${esc(job.city)} · ${esc(job.type)}</span><span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span><span>核验 ${esc(job.verified)}</span></span>
          </button>
          ${bookmarkButton(job)}
        </div>`).join('');
      syncSaved();
    }

    function matchSummary(match) {
      if (!match.length) return '';
      const met = match.filter(item => item.state === 'met').length;
      const partial = match.filter(item => item.state === 'partial').length;
      const gap = match.filter(item => item.state === 'gap').length;
      return `${match.length} 项要求中，${met} 项有相关证据，${partial} 项部分相关，${gap} 项待确认。`;
    }

    function renderJobDetail() {
      const job = JOBS.find(item => item.id === state.selected);
      if (!job) {
        detailEl.innerHTML = `<div class="v2-job-detail"><div class="v2-empty"><strong>没有匹配的岗位</strong>调整关键词或来源条件后重新浏览。左侧列表也提供清除筛选入口。</div></div>`;
        return;
      }
      const match = job.match.length ? `
        <p class="match-summary">${esc(matchSummary(job.match))}</p>
        <div class="match-list">
          ${job.match.map(item => `
            <div class="match-row">
              <span class="match-req">${esc(item.req)}</span>
              <span class="v2-status" data-kind="${matchKinds[item.state]}">${matchLabels[item.state]}</span>
              <span class="match-evidence">${esc(item.evidence)}<span class="v2-note" style="display:block">${esc(item.note)}</span></span>
            </div>`).join('')}
        </div>
        <p class="match-note">匹配结果只引用已确认事实；待确认与缺口不折算为百分比。可到 <a href="experience.html">经历库</a> 查看事实与材料。</p>` : `
        <p>尚未生成个人匹配分析。岗位资格与截止时间待核验；请先阅读 JD 与来源原文。</p>
        <p class="match-note">待确认的条件不会被折算为匹配分数。</p>`;

      detailEl.innerHTML = `
        <div class="v2-job-detail">
        <button class="v2-job-detail-back" type="button" data-job-back>${icon('chevron-left')}返回岗位列表</button>
        <div class="v2-job-detail-head">
          <div class="v2-job-detail-head-main">
            <p class="v2-industry-label">${esc(job.direction)} · ${esc(job.industry)}</p>
            <h2 tabindex="-1">${esc(job.title)}</h2>
            <p class="company-line">${esc(job.company)}</p>
            <div class="meta-line">
              <span>${esc(job.city)}</span><span>${esc(job.type)}</span><span>${esc(job.duration)}</span>
              <span class="v2-status" data-kind="${job.statusKind}">${esc(job.status)}</span>
              <span>核验 ${esc(job.verified)}</span>
            </div>
          </div>
          <div class="v2-job-actions">
            ${bookmarkButton(job, true)}
            <button class="v2-btn v2-btn--sm" type="button" data-toast="演示：记录申请需要用户明确操作。正式页面将写入申请记录。">记录申请</button>
            <a class="v2-btn v2-btn--sm v2-btn--primary" href="resume.html">生成简历 ${icon('arrow-up-right')}</a>
          </div>
        </div>
        <section class="v2-job-section"><h3>岗位职责</h3><ul>${job.work.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
        <section class="v2-job-section"><h3>任职资格</h3><ul>${job.requirements.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
        <section class="v2-job-section"><h3>申请条件</h3><ul>${job.conditions.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>
        <section class="v2-job-section"><h3>与你经历的匹配</h3>${match}</section>
        <div class="source-block">
          <p><strong>来源与核验</strong> ${esc(job.sourceNote)}</p>
          <div class="source-actions">
            <span class="v2-status" data-kind="${job.sourceKind}">${esc(job.sourceState)}</span>
            <span>发布 ${esc(job.published)}</span>
            <span>截止 ${esc(job.deadline)}</span>
            <button class="v2-textbtn" type="button" data-toast="演示：打开岗位来源原文。">查看来源</button>
          </div>
        </div>
        </div>`;
      syncSaved();
    }

    function renderSearch() {
      const list = filteredJobs();
      if (!list.some(job => job.id === state.selected)) state.selected = list[0]?.id || null;
      const verifiedCount = list.filter(job => job.sourceState === '已核验').length;
      countEl.textContent = list.length ? `${list.length} 个岗位${verifiedCount ? ` · ${verifiedCount} 个来源已核验` : ''}` : '0 个岗位';
      renderJobList(list);
      renderJobDetail();
    }

    function setMode(mode) {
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
      state.selected = jobId;
      state.mobileDetail = isMobile();
      setMode('search');
      if (state.mobileDetail) browserEl.classList.add('is-detail-open');
      window.scrollTo({ top: searchEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      if (isMobile()) $('[data-job-back]', detailEl)?.focus();
      else $('.v2-job-detail h2', detailEl)?.focus();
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
      state.selected = null;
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
      state.selected = null;
      renderSearch();
    }

    // events
    document.addEventListener('click', event => {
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
        openJob(openButton.dataset.openJob);
        return;
      }
      const selectButton = event.target.closest('[data-select-job]');
      if (selectButton) {
        state.selected = selectButton.dataset.selectJob;
        renderJobList(filteredJobs());
        renderJobDetail();
        if (isMobile()) {
          state.mobileDetail = true;
          browserEl.classList.add('is-detail-open');
          window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
          $('[data-job-back]', detailEl)?.focus();
        } else {
          $('.v2-job-detail h2', detailEl)?.focus();
        }
        return;
      }
      const saveButton = event.target.closest('[data-save]');
      if (saveButton) {
        const id = saveButton.dataset.save;
        if (saved.has(id)) saved.delete(id); else saved.add(id);
        syncSaved();
        showToast(saved.has(id) ? '已收藏岗位（本地演示）。' : '已取消收藏（本地演示）。');
        return;
      }
      const backButton = event.target.closest('[data-job-back]');
      if (backButton) {
        state.mobileDetail = false;
        browserEl.classList.remove('is-detail-open');
        window.scrollTo({ top: browserEl.getBoundingClientRect().top + window.scrollY - 78, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
        $('.v2-job-row.is-selected .v2-job-main', listEl)?.focus();
        return;
      }
      const resetButton = event.target.closest('[data-reset-job-filters]');
      if (resetButton) resetJobFilters();
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        state.query = searchInput.value;
        renderSearch();
      });
    }
    citySelect?.addEventListener('change', () => {
      state.city = citySelect.value;
      renderSearch();
    });
    directionSelect?.addEventListener('change', () => {
      state.direction = directionSelect.value;
      renderSearch();
    });
    sourceSelect?.addEventListener('change', () => {
      state.source = sourceSelect.value;
      renderSearch();
    });

    renderDiscovery();
    syncSaved();
  }

  const page = document.body.dataset.v2Page;
  if (page === 'experience') initExperience();
  if (page === 'jobs') initJobs();
})();
