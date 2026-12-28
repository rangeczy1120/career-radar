/* MOOWORK · 全站互动式功能引导引擎（Spotlight Product Tour）
 * 自动识别当前所在工作台页面（经历库 / 岗位探索 / AI 简历 / 简历管理 / 申请记录），
 * 提供温和不打扰的首次欢迎提示条、随时可唤起的右下角「功能引导」胶囊按钮，
 * 以及带聚光灯高亮、动态避让定位和键盘控制的逐项功能讲解。
 */
(() => {
  'use strict';

  const SEEN_KEY = 'moowork-guide-seen-v1';
  const MASCOT_IMG = {
    wave: 'assets/mascot/moo-wave.png',
    thinking: 'assets/mascot/moo-thinking.png',
    cheer: 'assets/mascot/moo-cheer.png',
    resume: 'assets/mascot/moo-resume.png',
  };

  function detectPageKey() {
    const body = document.body;
    const ws = body?.dataset?.wsPage;
    if (ws) return ws;
    if (body?.classList.contains('home') || /\/(?:index\.html)?$/i.test(location.pathname)) return 'home';
    if (body?.classList.contains('v2-experience') || /experience\.html/i.test(location.pathname)) return 'experience';
    if (body?.classList.contains('v2-jobs') || /jobs\.html/i.test(location.pathname)) return 'jobs';
    if (body?.classList.contains('v2-resume') || /resume\.html/i.test(location.pathname)) return 'resume';
    if (body?.classList.contains('v2-versions') || /versions\.html/i.test(location.pathname)) return 'versions';
    if (body?.classList.contains('v2-applications') || /applications\.html/i.test(location.pathname)) return 'applications';
    return '';
  }

  const TOURS = {
    home: {
      name: '首页',
      lightHomeMode: true,
    },
    experience: {
      name: '经历库',
      welcome: '这里是你的真实经历资产库。用 30 秒带你了解如何导入简历、填写教育背景与个人形象、上传项目原件并确认事实。',
      steps: [
        {
          selector: '[data-action="import-resume"]',
          mood: 'resume',
          title: '从现有简历一键导入',
          what: '上传你现有的 PDF 或 Word 简历，系统会自动拆解姓名、教育背景、实习、比赛与项目经历，教育信息也会自动同步到经历库。',
          tip: '首次使用强烈建议先导入；没有简历的新用户可以用旁边的「填写教育背景」「填写个人形象」快速补全，也可以点「新建经历」手动录入。',
        },
        {
          selector: '[data-action="new-education"]',
          mood: 'resume',
          title: '填写教育背景：学校 / 专业 / 奖学金 / 主要科目',
          what: '点这里打开教育背景专用表单：填写学校、专业学历、起止时间、绩点排名、荣誉奖学金、主要科目等，保存后会在经历库以「教育信息」分层展示。',
          tip: '保存的教育背景会自动写入 AI 简历的教育背景章节，并按专业、GPA、奖学金、主要科目分层呈现；已有教育背景时再次点击可直接编辑。',
        },
        {
          selector: '[data-action="new-persona"]',
          mood: 'wave',
          title: '填写个人形象：荣誉 / 技能 / 语言 / 特质 / 兴趣',
          what: '点这里填写个人形象，按荣誉奖项、技能、语言、特质、兴趣分层录入；保存后以「概述」分层展示，可用于 AI 简历的「其他信息」。',
          tip: '如果已导入过简历，个人形象会从「其他信息」自动识别；想补充或修改时再点这里即可，不会产生重复条目。',
        },
        {
          selector: '[data-action="upload-material"]',
          mood: 'thinking',
          title: '上传项目原件（支持最大 500MB）',
          what: '支持把项目报告 PDF、PPT、Word 甚至整份项目 ZIP 压缩包挂载到选中的经历上，AI 会自动提炼亮点写进项目简介。',
          tip: '原件会长期保留并支持溯源下载，AI 写简历时会直接引用其中的真实数据与交付物。',
        },
        {
          selector: '.v2-toolbar',
          mood: 'wave',
          title: '检索、分类与视图切换',
          what: '按关键词搜索或按「项目 / 实习 / 校园 / 竞赛 / 技能」快速筛选经历，右侧可自由切换列表与画廊视图。',
          tip: '经历越来越多时，用顶部分类标签可以一眼核对哪类素材还比较薄弱。',
        },
        {
          selector: '[data-exp-browser]',
          mood: 'cheer',
          title: '查看详情与「确认事实」',
          what: '左侧选中任意一段经历，右侧可以编辑摘要、查看 AI 提取的事实条目并进行确认。',
          tip: '只有已确认事实或已整理项目简介的经历，才能在「AI 简历」页被勾选生成，确保绝不编造数据。',
        },
      ],
    },

    jobs: {
      name: '岗位探索',
      welcome: '在这里可以全网实时搜岗、筛选高匹配机会，并带着目标 JD 一键跳转到 AI 简历定制。',
      steps: [
        {
          selector: '.v2-mode-tabs',
          title: '发现模式 vs 搜索岗位模式',
          what: '「发现」适合快速浏览推荐岗位与热门方向；切换到「搜索岗位」可展开全网实时搜岗与多条件精细筛选。',
          tip: '想主动找某个城市或细分方向的最新校招/实习，直接切到「搜索岗位」。',
        },
        {
          selector: '[data-action="toggle-saved-panel"]',
          title: '岗位收藏夹',
          what: '在浏览岗位时点亮书签图标即可收藏，点这里随时展开查看所有意向岗位。',
          tip: '先批量搜岗并收藏 3–5 个最想投的目标岗位，再逐一去生成定制简历效率最高。',
        },
        {
          selector: '.v2-discover-panel',
          title: '全网搜岗控制台',
          what: '输入岗位关键词和目标城市，系统会联网检索主流招聘渠道，并自动核验剔除已下线或 404 的失效岗位。',
          tip: '关键词可以留空！留空时 AI 会自动读取你的经历库，为你规划最匹配的搜索方向。',
          beforeShow() {
            const searchTab = document.querySelector('.v2-mode-tabs [data-mode="search"]');
            if (searchTab && searchTab.getAttribute('aria-selected') !== 'true') searchTab.click();
          },
        },
        {
          selector: '.v2-job-toolbar',
          title: '多维筛选与方向定位',
          what: '按公司、城市、方向和来源核验状态二次筛选已搜到的岗位，方向列表会根据你的搜索结果自动更新。',
          tip: '配合「来源已核验」筛选，可以优先锁定信息完整、可直接投递的高质量岗位。',
        },
        {
          selector: '[data-jobs-browser]',
          title: '查看完整 JD 与直达写简历',
          what: '左侧点选岗位，右侧即可查看岗位职责、匹配差距分析与简历改写建议。',
          tip: '看中某个岗位后，点右侧详情里的「针对此岗位写简历」，会自动带着这份 JD 跳到 AI 简历页。',
        },
      ],
    },

    resume: {
      name: 'AI 简历',
      welcome: '这里是核心简历工作台：左边选岗位和素材，中间看 Word 实景排版，右边直接和 AI 对话精修。',
      steps: [
        {
          selector: '.studio-source',
          mood: 'wave',
          title: '第一步：选目标岗位 & 勾经历素材',
          what: '先在「01 目标岗位」下拉框选定要投的职位，再在「02 经历素材」勾选想放进简历的已确认经历。',
          tip: '换不同岗位时，系统会自动记住你为每个岗位勾选过的素材和草稿，互不覆盖。',
        },
        {
          selector: '.v2-page-actions',
          mood: 'resume',
          title: '生成简历 / 草稿版本 / 保存版本 / 导出 Word',
          what: '「生成简历」由 AI 紧扣目标岗位，从你的已确认素材中挑选并排序要点；「草稿版本」可查看当前岗位最近 12 个自动保存的草稿快照（生成、AI 修改、岗位建议、直接编辑、重置都会记录），展开可看条目、可一键回退；「保存版本」存档到简历管理；「导出 Word」下载最终 .docx。',
          tip: '若生成后超出 A4 一页，可点右侧「精简到一页 A4」或直接编辑删减；回退草稿前会自动备份当前版本，且不影响已保存的简历版本与经历库。',
        },
        {
          selector: '[data-view-switch]',
          mood: 'resume',
          title: 'Word 实景预览 / 直接编辑文字',
          what: '「Word 实景预览」直接按导出级 .docx 渲染真实页边距、横线、对齐与分页；切到「直接编辑文字」可点击任意文字手改。',
          tip: '在编辑模式改完文字后切回「Word 实景预览」，会自动重新渲染最新排版并检测是否超出一页 A4。',
        },
        {
          selector: '[data-collapse="left"]',
          mood: 'wave',
          title: '随时折叠侧栏，专注审阅版式',
          what: '点击工具栏左右两侧的「素材栏」「AI 助手」按钮可以收起对应边栏，把中间的 A4 Word 画布放大看清细节。',
          tip: '导出前建议收起两边栏，用大视图最后检查一遍分页、横线和标点。',
        },
        {
          selector: '.assist-card',
          mood: 'thinking',
          title: '右侧 AI 对话改简历助手',
          what: '直接打字提需求（如“看下哪里可以改”“精简到一页”“突出页面交互”），AI 会给出修改前后的对比卡片，可逐条勾选要点、单条应用或点顶部「一键全部应用」，应用后左侧 Word 预览立即刷新。',
          tip: '修改全部完成后会显示「修改完成」结果卡；不满意可点顶部「撤销」或「一键重置」（恢复到最近一次生成时的内容，不影响已保存版本与经历库）。',
        },
        {
          selector: '[data-assist-tab="tips"]',
          mood: 'thinking',
          title: '岗位建议：差距分析 + 逐项采纳',
          what: '切到「岗位建议」后点「分析岗位差距」，AI 会对照岗位 JD 逐条给出：岗位要求、简历现状、差距、具体修改建议与理由，可逐项勾选后点「应用所选」写入简历。',
          tip: '需要你补充真实经历/数据的差距会标「需补充素材」且不会编造；去经历库补充事实后再点「重新分析」即可。',
        },
        {
          selector: '[data-word-template]',
          mood: 'cheer',
          title: '切换 Word 模板或上传自定义模板',
          what: '内置 5 套经典简历模板（金融商科 / 现代极简 / 墨绿商务 / 学术科研等），也可点下方「上传自定义 .docx」导入你自己的模板。',
          tip: '切换模板后中间的 Word 实景预览会实时变成对应模板的真实导出效果，所见即所得。',
        },
      ],
    },

    versions: {
      name: '简历管理',
      welcome: '每次保存的简历都会在这里沉淀为不可变版本，方便你随时回看、下载、对比和复用。',
      steps: [
        {
          selector: '.v2-page-head .v2-page-actions',
          title: '生成新版本入口',
          what: '每次针对新岗位在「AI 简历」点击「保存版本」，都会自动归档到这里；点这里可随时返回继续制作新版本。',
          tip: '建议按「公司 + 岗位」保存独立版本，避免一稿海投。',
        },
        {
          selector: '.versions-bar',
          title: '搜索与状态筛选',
          what: '按关键词或「已投递 / 已生成 / 依据待补」状态快速定位某份历史简历。',
          tip: '面试前可以快速搜公司名，立刻调出当时投递的那一版简历复盘。',
        },
        {
          selector: '.exhibit',
          title: '版本展台与快捷操作',
          what: '左侧只读展示已冻结的 A4 简历快照，右侧可核对模板、更新时间与事实来源，支持一键导出 Word、继续编辑或记录投递。',
          tip: '已保存的版本会被冻结，即使你以后修改了经历库，历史投递过的版本也不会被改乱。',
        },
        {
          selector: '.version-wall-head',
          title: '版本陈列与排序清理',
          what: '下方以卡片墙陈列你的全部历史版本，可按时间或岗位排序，也可勾选多份批量清理旧草稿。',
          tip: '点击下方任意版本卡片，即可切换到上方大展台查看详情。',
        },
      ],
    },

    applications: {
      name: '申请记录',
      welcome: '集中管理你的投递漏斗、笔面试日历与待办事项，重要截止时间绝不遗漏。',
      steps: [
        {
          selector: '.v2-page-head .v2-page-actions',
          title: '新增申请 & 记录进度事件',
          what: '投递完岗位点「新增申请」建档并绑定简历版本；收到笔试、一面、二面或 Offer 时点「记录事件」推进状态。',
          tip: '把每条申请关联到对应的简历版本，面试前一眼就能打开当时发出去的那份简历。',
        },
        {
          selector: '.calendar-card',
          title: '求职月历视图',
          what: '用不同色点标记截止、笔试、面试与跟进节点，点击任意有标记的日期即可聚焦查看当天日程。',
          tip: '点左上角 ‹ › 按钮可快速翻看上下个月的秋招/春招节点安排。',
        },
        {
          selector: '.agenda',
          title: '当日安排、待办与关键节点',
          what: '右侧实时联动显示选中日期的具体行程、下一步待办清单以及本月所有关键时间点。',
          tip: '每天打开看一眼右侧「下一步」和「关键节点」，就不容易错过网申截止或线上笔试。',
        },
        {
          selector: '.archive-section',
          title: '投递档案清单',
          what: '这里完整记录你所有的投递档案，点击任意一条可展开查看时间线、关联简历版本并补充面试复盘。',
          tip: '把每次笔面试的问题和复盘随手记在对应档案里，下一轮面试前翻看特别省心。',
        },
      ],
    },
  };

  function readSeen() {
    try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; }
    catch { return {}; }
  }
  function markSeen(pageKey) {
    try {
      const seen = readSeen();
      seen[pageKey] = Date.now();
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    } catch {}
  }

  function isElementVisible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;
    const style = getComputedStyle(el);
    return style.display !== 'none' && style.visibility !== 'hidden';
  }

  // 坐标按可移动范围的比例保存，跨页面、旋转屏幕时保持相对位置。
  function enableMascotDrag(fab, getNudge) {
    const storageKey = 'moowork.mascot.position.v1';
    const whisper = fab.querySelector('[data-fab-whisper]');
    const clamp = (v, max) => Math.max(0, Math.min(v, max));
    let position = null;
    let pointer = null;
    let suppressClick = false;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) position = saved;
    } catch {}

    function place(point) {
      const width = fab.offsetWidth;
      const height = fab.offsetHeight;
      const rangeX = Math.max(1, innerWidth - width - 24);
      const rangeY = Math.max(1, innerHeight - height - 44);
      if (point) {
        position = { x: clamp((point.x - 12) / rangeX, 1), y: clamp((point.y - 32) / rangeY, 1) };
      }
      if (!position) return;
      const left = 12 + Math.round(clamp(position.x, 1) * rangeX);
      // 只在右下角为站点徽章留出空间。
      const gap = left + width > innerWidth - 202 ? 68 : 12;
      const top = Math.max(32, Math.min(32 + Math.round(clamp(position.y, 1) * rangeY), innerHeight - height - gap));
      Object.assign(fab.style, { left: left + 'px', top: top + 'px', bottom: 'auto', right: 'auto' });
      const nudge = getNudge();
      for (const el of [whisper, nudge]) {
        if (!el) continue;
        const isTip = el === whisper;
        const gapY = isTip ? 24 : 16;
        const x = clamp(left + width - el.offsetWidth - 12, innerWidth - el.offsetWidth - 24) + 12;
        const above = top >= el.offsetHeight + gapY + 12;
        if (isTip) {
          el.style.left = (x - left) + 'px';
          el.style.right = 'auto';
          el.classList.toggle('below-mascot', !above);
        } else {
          el.style.left = x + 'px';
          el.style.right = 'auto';
          el.style.bottom = 'auto';
          el.style.top = Math.max(12, Math.min(above ? top - gapY - el.offsetHeight : top + height + gapY, innerHeight - el.offsetHeight - 12)) + 'px';
        }
      }
    }

    fab.title = '按住拖动可调整位置';
    fab.addEventListener('dragstart', e => e.preventDefault());
    fab.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || pointer) return;
      suppressClick = false;
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, left: fab.offsetLeft, top: fab.offsetTop };
      fab.setPointerCapture(e.pointerId);
    });
    fab.addEventListener('pointermove', e => {
      if (pointer?.id !== e.pointerId) return;
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      if (!suppressClick && Math.hypot(dx, dy) < 6) return;
      suppressClick = true;
      fab.classList.add('is-dragging');
      place({ x: pointer.left + dx, y: pointer.top + dy });
    });
    function finish(e) {
      if (pointer?.id !== e.pointerId) return;
      pointer = null;
      fab.classList.remove('is-dragging');
      if (suppressClick) {
        try { localStorage.setItem(storageKey, JSON.stringify(position)); } catch {}
      }
    }
    fab.addEventListener('lostpointercapture', finish);
    fab.addEventListener('pointerup', finish);
    fab.addEventListener('pointercancel', finish);
    fab.addEventListener('click', e => {
      if (suppressClick && e.detail !== 0) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
    }, true);
    const refresh = () => place();
    window.addEventListener('resize', refresh);
    const observer = new ResizeObserver(refresh);
    observer.observe(fab);
    observer.observe(whisper);
    refresh();
    return refresh;
  }

  function initPageGuide() {
    const pageKey = detectPageKey();
    const config = TOURS[pageKey];
    if (!config) return;

    const seen = readSeen();
    const isLightHome = Boolean(config.lightHomeMode);
    const isUnseen = !isLightHome && !seen[pageKey];
    let active = false;
    let nudgeEl = null;

    // 1. 右下角常驻悬浮萌宠入口（首页：轻量向下浏览提醒 + 鼓励陪伴；工作台：互动功能引导）
    const fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'guide-fab guide-fab--mascot' + (isUnseen ? ' has-badge' : '');
    fab.setAttribute('aria-label', isLightHome ? '向下浏览 MOOWORK 全景介绍' : `打开${config.name}功能引导`);
    fab.innerHTML = isLightHome
      ? `
      <span class="guide-fab-whisper" data-fab-whisper aria-hidden="true"></span>
      <img class="guide-fab-moo" data-fab-moo src="${MASCOT_IMG.wave}" alt="" width="76" height="76">
      <span class="guide-fab-copy">
        <b data-fab-title>向下划动探索</b>
        <small data-fab-sub>全景浏览 MOOWORK ↓</small>
      </span>
    `
      : `
      <span class="guide-fab-whisper" data-fab-whisper aria-hidden="true"></span>
      <img class="guide-fab-moo" data-fab-moo src="${MASCOT_IMG.wave}" alt="" width="76" height="76">
      <span class="guide-fab-copy">
        <b>哞工向导</b>
        <small>点我看引导</small>
      </span>
    `;
    document.body.appendChild(fab);
    const refreshMascot = enableMascotDrag(fab, () => nudgeEl);

    // 角落萌宠自主待机动作与鼓励语录循环：定期切换神态、做小动作，并弹出温暖鼓励或轻引导话语
    const fabMoo = fab.querySelector('[data-fab-moo]');
    const fabWhisper = fab.querySelector('[data-fab-whisper]');
    const fabTitleEl = fab.querySelector('[data-fab-title]');
    const fabSubEl = fab.querySelector('[data-fab-sub]');
    const IDLE_ACTS = isLightHome
      ? [
          { mood: 'wave', anim: 'is-act-wiggle', line: '往下划一划，全景看看 MOOWORK 的求职能力 ↓' },
          { mood: 'cheer', anim: 'is-act-hop', line: '哞～每一段认真走过的经历，都会发光的！' },
          { mood: 'resume', anim: 'is-act-hop', line: '继续向下滑动，发现属于你的下一次机会 ↓' },
          { mood: 'wave', anim: 'is-act-wiggle', line: '慢慢来不焦虑，好机会正在雷达里靠近 📡' },
          { mood: 'cheer', anim: 'is-act-hop', line: '你的实力比想象更扎实，今天也要加油呀！' },
          { mood: 'thinking', anim: 'is-act-nod', line: '喝口水歇一歇，准备好就去顶部进入工作台～' },
        ]
      : [
          { mood: 'cheer', anim: 'is-act-hop', line: '哞～每一段认真走过的经历，都会发光的！' },
          { mood: 'wave', anim: 'is-act-wiggle', line: '点我一下，哞工带你认清本页功能～' },
          { mood: 'wave', anim: 'is-act-wiggle', line: '慢慢来不焦虑，好机会正在雷达里靠近 📡' },
          { mood: 'thinking', anim: 'is-act-nod', line: '喝口水歇一歇，离梦中情岗又近一步啦～' },
          { mood: 'resume', anim: 'is-act-hop', line: '简历排版和改写交给我，你尽管往前冲！' },
          { mood: 'cheer', anim: 'is-act-hop', line: '你的实力比想象更扎实，今天也要加油呀！' },
          { mood: 'thinking', anim: 'is-act-nod', line: '有新灵感啦！随时点右下角找我逛逛～' },
          { mood: 'resume', anim: 'is-act-wiggle', line: '别小看每次项目复盘，HR 最爱看真实细节！' },
        ];
    let idleStep = isLightHome ? -1 : Math.floor(Math.random() * IDLE_ACTS.length);
    let whisperTimer = 0;
    let animClearTimer = 0;

    function showWhisperLine(text, mood, anim = 'is-act-hop', duration = 3800) {
      if (!fabMoo) return;
      if (mood) fabMoo.src = MASCOT_IMG[mood] || MASCOT_IMG.wave;
      fabMoo.classList.remove('is-act-hop', 'is-act-wiggle', 'is-act-nod');
      void fabMoo.offsetWidth;
      fabMoo.classList.add(anim);
      clearTimeout(animClearTimer);
      animClearTimer = setTimeout(() => {
        fabMoo.classList.remove('is-act-hop', 'is-act-wiggle', 'is-act-nod');
      }, 1500);
      if (fabWhisper && text) {
        fabWhisper.textContent = text;
        fabWhisper.classList.add('is-show');
        clearTimeout(whisperTimer);
        whisperTimer = setTimeout(() => fabWhisper.classList.remove('is-show'), duration);
      }
    }

    function playCornerIdleAct({ showWhisper = true } = {}) {
      if (active || !fabMoo || document.hidden) return;
      idleStep = (idleStep + 1) % IDLE_ACTS.length;
      const act = IDLE_ACTS[idleStep];
      showWhisperLine(showWhisper && !nudgeEl ? act.line : '', act.mood, act.anim, 3800);
    }

    // 首页轻量模式：不弹遮罩强引导，仅提醒向下滑动并随滚动位置更新按钮文案，点一下平滑向下翻一屏
    if (isLightHome) {
      const isNearBottom = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 260;
      const syncHomeFabLabel = () => {
        if (!fabTitleEl || !fabSubEl) return;
        if (isNearBottom()) {
          fabTitleEl.textContent = '回到顶部 ↑';
          fabSubEl.textContent = '或点上方进入工作台';
        } else {
          fabTitleEl.textContent = '向下划动探索';
          fabSubEl.textContent = '全景浏览 MOOWORK ↓';
        }
      };
      window.addEventListener('scroll', syncHomeFabLabel, { passive: true });
      syncHomeFabLabel();

      fab.addEventListener('click', () => {
        if (isNearBottom()) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          showWhisperLine('哞～回到顶部啦，可以从导航进入体验工作台！', 'cheer', 'is-act-hop', 3400);
        } else {
          window.scrollBy({ top: Math.round(window.innerHeight * 0.86), behavior: 'smooth' });
          showWhisperLine('继续往下划，后面还有更多精彩展示 ↓', 'wave', 'is-act-hop', 3000);
        }
      });

      const firstGreetTimer = setTimeout(() => {
        if (!document.hidden) playCornerIdleAct({ showWhisper: true });
      }, 1800);
      const idleInterval = setInterval(() => {
        if (!document.hidden) playCornerIdleAct({ showWhisper: true });
      }, 7200);
      fab.addEventListener('mouseenter', () => {
        fabMoo.src = MASCOT_IMG.cheer;
        fabMoo.classList.remove('is-act-wiggle', 'is-act-nod');
        fabMoo.classList.add('is-act-hop');
      });
      fab.addEventListener('mouseleave', () => fabMoo.classList.remove('is-act-hop'));
      window.addEventListener('pagehide', () => {
        clearTimeout(firstGreetTimer);
        clearInterval(idleInterval);
      }, { once: true });
      return;
    }

    // 页面加载后若未弹出首次欢迎卡，2.6 秒后先主动打一声鼓励招呼
    const firstGreetTimer = setTimeout(() => {
      if (!active && !nudgeEl) playCornerIdleAct({ showWhisper: true });
    }, 2600);

    const idleInterval = setInterval(() => {
      if (active || document.hidden) return;
      playCornerIdleAct({ showWhisper: true });
    }, 6800);

    fab.addEventListener('mouseenter', () => {
      if (active || !fabMoo) return;
      fabMoo.src = MASCOT_IMG.cheer;
      fabMoo.classList.remove('is-act-wiggle', 'is-act-nod');
      fabMoo.classList.add('is-act-hop');
    });
    fab.addEventListener('mouseleave', () => {
      if (active || !fabMoo) return;
      fabMoo.classList.remove('is-act-hop');
    });
    window.addEventListener('pagehide', () => {
      clearTimeout(firstGreetTimer);
      clearInterval(idleInterval);
    }, { once: true });

    // 2. 聚光灯层 + 独立站立的大号萌宠讲解员 + 对话气泡（萌宠不被框住，由它开口讲解）
    const layer = document.createElement('div');
    layer.className = 'guide-layer';
    layer.hidden = true;
    layer.innerHTML = `
      <div class="guide-backdrop" data-guide-close></div>
      <div class="guide-dim" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="guide-spot" data-guide-spot aria-hidden="true"></div>
      <div class="guide-stage" data-guide-card role="dialog" aria-modal="true" aria-label="${config.name}功能引导">
        <div class="guide-mascot-stand" aria-hidden="true">
          <img class="guide-stage-moo" data-guide-moo src="${MASCOT_IMG.wave}" alt="" width="136" height="136">
        </div>
        <section class="guide-card guide-bubble">
          <div class="guide-card-head">
            <div class="guide-head-meta">
              <div class="guide-head-row">
                <span class="guide-page-pill">哞工讲解 · ${config.name}</span>
                <span class="guide-counter" data-guide-counter>1 / 1</span>
              </div>
              <h3 class="guide-title" data-guide-title></h3>
            </div>
            <button class="guide-close-btn" type="button" data-guide-close aria-label="关闭引导">×</button>
          </div>
          <p class="guide-what" data-guide-what></p>
          <div class="guide-tip">
            <span class="guide-tip-label">怎么用最顺手</span>
            <p data-guide-tip></p>
          </div>
          <div class="guide-dots" data-guide-dots role="tablist" aria-label="引导步骤"></div>
          <div class="guide-card-foot">
            <button class="guide-skip-btn" type="button" data-guide-close>跳过引导</button>
            <div class="guide-nav-btns">
              <button class="guide-btn" type="button" data-guide-prev>上一步</button>
              <button class="guide-btn guide-btn--primary" type="button" data-guide-next>下一步 ↗</button>
            </div>
          </div>
        </section>
      </div>
    `;
    document.body.appendChild(layer);

    const spotEl = layer.querySelector('[data-guide-spot]');
    const dimEls = [...layer.querySelectorAll('.guide-dim i')];
    const cardEl = layer.querySelector('[data-guide-card]');
    const mooEl = layer.querySelector('[data-guide-moo]');
    const counterEl = layer.querySelector('[data-guide-counter]');
    const titleEl = layer.querySelector('[data-guide-title]');
    const whatEl = layer.querySelector('[data-guide-what]');
    const tipEl = layer.querySelector('[data-guide-tip]');
    const dotsEl = layer.querySelector('[data-guide-dots]');
    const prevBtn = layer.querySelector('[data-guide-prev]');
    const nextBtn = layer.querySelector('[data-guide-next]');

    let steps = [];
    let currentIdx = 0;
    let activeTarget = null;

    function dismissNudge(recordSeen = false) {
      if (nudgeEl) {
        nudgeEl.remove();
        nudgeEl = null;
      }
      if (recordSeen) {
        markSeen(pageKey);
        fab.classList.remove('has-badge');
      }
    }

    function setDimPanels(sLeft, sTop, sWidth, sHeight) {
      if (!dimEls.length) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (sLeft < 0) {
        // 无高亮目标：全屏暗化
        dimEls[0].style.cssText = 'left:0;top:0;width:100vw;height:100vh';
        for (let i = 1; i < 4; i++) dimEls[i].style.cssText = 'left:0;top:0;width:0;height:0';
        return;
      }
      const right = Math.min(vw, sLeft + sWidth);
      const bottom = Math.min(vh, sTop + sHeight);
      const topH = Math.max(0, sTop);
      const bottomH = Math.max(0, vh - bottom);
      const sideH = Math.max(0, bottom - Math.max(0, sTop));
      const leftW = Math.max(0, sLeft);
      const rightW = Math.max(0, vw - right);
      const topY = Math.max(0, sTop);
      dimEls[0].style.cssText = `left:0;top:0;width:${vw}px;height:${topH}px`;
      dimEls[1].style.cssText = `left:0;top:${bottom}px;width:${vw}px;height:${bottomH}px`;
      dimEls[2].style.cssText = `left:0;top:${topY}px;width:${leftW}px;height:${sideH}px`;
      dimEls[3].style.cssText = `left:${right}px;top:${topY}px;width:${rightW}px;height:${sideH}px`;
    }

    function positionSpotlightAndCard({ moveCard = true } = {}) {
      if (!active) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = 8;

      if (activeTarget && isElementVisible(activeTarget)) {
        const rect = activeTarget.getBoundingClientRect();
        const sLeft = Math.max(6, rect.left - pad);
        const sTop = Math.max(6, rect.top - pad);
        const sWidth = Math.min(vw - 12, rect.width + pad * 2);
        const sHeight = Math.min(vh - 12, rect.height + pad * 2);

        spotEl.hidden = false;
        spotEl.style.left = sLeft + 'px';
        spotEl.style.top = sTop + 'px';
        spotEl.style.width = sWidth + 'px';
        spotEl.style.height = sHeight + 'px';
        setDimPanels(sLeft, sTop, sWidth, sHeight);

        // 动态计算「萌宠 + 对话气泡」整体最佳落点（避开高亮区域且不超出视窗）
        const isNarrow = vw < 640;
        const cardW = isNarrow ? Math.min(390, vw - 24) : Math.min(556, vw - 24);
        cardEl.style.width = cardW + 'px';
        if (!moveCard) return;
        const cardH = cardEl.offsetHeight || 300;
        const gap = 16;

        let left;
        let top;
        const spaceBelow = vh - (sTop + sHeight) - gap;
        const spaceAbove = sTop - gap;
        const spaceRight = vw - (sLeft + sWidth) - gap;
        const spaceLeft = sLeft - gap;

        if (spaceBelow >= cardH + 12) {
          top = sTop + sHeight + gap;
          left = sLeft + (sWidth - cardW) / 2;
        } else if (spaceAbove >= cardH + 12) {
          top = sTop - cardH - gap;
          left = sLeft + (sWidth - cardW) / 2;
        } else if (spaceRight >= cardW + 12) {
          left = sLeft + sWidth + gap;
          top = sTop + (sHeight - cardH) / 2;
        } else if (spaceLeft >= cardW + 12) {
          left = sLeft - cardW - gap;
          top = sTop + (sHeight - cardH) / 2;
        } else {
          // 目标本身占满屏幕（如双栏大工作区）：悬浮在底部中央
          left = (vw - cardW) / 2;
          top = vh - cardH - 20;
        }

        left = Math.max(12, Math.min(vw - cardW - 12, left));
        top = Math.max(12, Math.min(vh - cardH - 12, top));
        cardEl.style.left = Math.round(left) + 'px';
        cardEl.style.top = Math.round(top) + 'px';
      } else {
        spotEl.hidden = true;
        setDimPanels(-1, 0, 0, 0);
        const cardW = vw < 640 ? Math.min(390, vw - 24) : Math.min(556, vw - 24);
        cardEl.style.width = cardW + 'px';
        if (!moveCard) return;
        cardEl.style.left = Math.round((vw - cardW) / 2) + 'px';
        cardEl.style.top = Math.round(Math.max(24, (vh - (cardEl.offsetHeight || 300)) / 2)) + 'px';
      }
    }

    function setTracking(on) {
      layer.classList.toggle('is-tracking', Boolean(on));
    }

    // 平滑滚动到目标，同时逐帧同步聚光灯位置（滚动期间关闭 CSS 过渡，避免“先卡住再跳”）
    function scrollToTargetAndTrack(target, done) {
      const rect = target.getBoundingClientRect();
      const targetTop = window.scrollY + rect.top - Math.max(90, (window.innerHeight - Math.min(rect.height, window.innerHeight * 0.6)) / 2);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const from = window.scrollY;
      const to = Math.max(0, Math.min(maxScroll, targetTop));
      const distance = to - from;
      if (Math.abs(distance) < 4) { done(); return; }
      const duration = Math.min(520, Math.max(260, Math.abs(distance) * 0.4));
      const startAt = performance.now();
      setTracking(true);
      const tick = now => {
        if (!active) { setTracking(false); return; }
        const t = Math.min(1, (now - startAt) / duration);
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        window.scrollTo(0, from + distance * eased);
        // 滚动期间只让聚光灯/暗化孔洞跟随目标；气泡卡片保持在视口内不动，滚动停止后再平滑滑到新位置
        positionSpotlightAndCard({ moveCard: false });
        if (t < 1) requestAnimationFrame(tick);
        else {
          setTracking(false);
          positionSpotlightAndCard();
          done();
        }
      };
      requestAnimationFrame(tick);
    }

    function applyStepContent(step) {
      counterEl.textContent = `${currentIdx + 1} / ${steps.length}`;
      titleEl.textContent = step.title;
      whatEl.textContent = step.what;
      tipEl.textContent = step.tip;
      if (mooEl) {
        const mood = step.mood || (currentIdx === steps.length - 1 ? 'cheer' : currentIdx === 0 ? 'wave' : 'thinking');
        mooEl.src = MASCOT_IMG[mood] || MASCOT_IMG.wave;
      }

      prevBtn.disabled = currentIdx === 0;
      nextBtn.textContent = currentIdx === steps.length - 1 ? '完成引导 ✓' : '下一步 ↗';

      dotsEl.innerHTML = steps.map((s, i) => `
        <button type="button" class="guide-dot${i === currentIdx ? ' is-active' : ''}" data-guide-jump="${i}" aria-label="第 ${i + 1} 步：${s.title}"></button>
      `).join('');
    }

    let stepTimer = 0;
    function renderStep(idx, { immediate = false } = {}) {
      if (!steps.length) return;
      clearTimeout(stepTimer);
      currentIdx = Math.max(0, Math.min(steps.length - 1, idx));
      const step = steps[currentIdx];

      if (typeof step.beforeShow === 'function') {
        try { step.beforeShow(); } catch {}
      }

      activeTarget = document.querySelector(step.selector);
      applyStepContent(step);

      if (!activeTarget) {
        positionSpotlightAndCard();
        return;
      }
      const rect = activeTarget.getBoundingClientRect();
      const inView = rect.top >= 78 && rect.bottom <= window.innerHeight - 28;
      if (inView) {
        // 目标已在视口内：直接按 CSS 过渡平滑滑到新位置
        setTracking(false);
        requestAnimationFrame(positionSpotlightAndCard);
      } else {
        // 需要滚动：逐帧跟踪目标位置，滚动结束即就位
        scrollToTargetAndTrack(activeTarget, () => {});
      }
    }

    function startTour(startIndex = 0) {
      dismissNudge(true);
      // 过滤出当前页面存在的步骤（有 beforeShow 的步骤默认保留）
      steps = config.steps.filter(s => typeof s.beforeShow === 'function' || document.querySelector(s.selector));
      if (!steps.length) return;
      active = true;
      layer.hidden = false;
      renderStep(startIndex, { immediate: true });
      nextBtn.focus({ preventScroll: true });
    }

    function closeTour() {
      if (!active) return;
      active = false;
      activeTarget = null;
      layer.hidden = true;
      markSeen(pageKey);
      fab.classList.remove('has-badge');
    }

    fab.addEventListener('click', () => startTour(0));

    layer.addEventListener('click', event => {
      if (event.target.closest('[data-guide-close]')) { closeTour(); return; }
      if (event.target.closest('[data-guide-prev]')) { renderStep(currentIdx - 1); return; }
      if (event.target.closest('[data-guide-next]')) {
        if (currentIdx >= steps.length - 1) closeTour();
        else renderStep(currentIdx + 1);
        return;
      }
      const jump = event.target.closest('[data-guide-jump]');
      if (jump) renderStep(Number(jump.dataset.guideJump));
    });

    window.addEventListener('keydown', event => {
      if (!active) return;
      if (event.key === 'Escape') { event.preventDefault(); closeTour(); }
      else if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (currentIdx >= steps.length - 1) closeTour();
        else renderStep(currentIdx + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (currentIdx > 0) renderStep(currentIdx - 1);
      }
    });

    let rafPos = 0;
    let scrollIdleTimer = 0;
    const scheduleReposition = (event) => {
      if (!active) return;
      const isScroll = !event || event.type === 'scroll';
      if (isScroll) {
        setTracking(true);
        clearTimeout(scrollIdleTimer);
        scrollIdleTimer = setTimeout(() => {
          setTracking(false);
          positionSpotlightAndCard();
        }, 130);
      }
      cancelAnimationFrame(rafPos);
      rafPos = requestAnimationFrame(() => positionSpotlightAndCard({ moveCard: !isScroll }));
    };
    window.addEventListener('resize', scheduleReposition);
    window.addEventListener('scroll', scheduleReposition, { passive: true });

    // 首次访问本页时，延迟 700ms 在右下角温和弹出非阻塞欢迎提示（不强行遮挡页面）
    if (isUnseen) {
      setTimeout(() => {
        if (active) return;
        nudgeEl = document.createElement('aside');
        nudgeEl.className = 'guide-nudge';
        nudgeEl.setAttribute('aria-label', `${config.name}新手引导提示`);
        nudgeEl.innerHTML = `
          <img class="guide-nudge-moo" src="${MASCOT_IMG.wave}" alt="" width="88" height="88">
          <div class="guide-nudge-top">
            <span class="guide-page-pill">初次来到「${config.name}」</span>
            <button type="button" class="guide-close-btn" data-nudge-dismiss aria-label="关闭提示">×</button>
          </div>
          <p class="guide-nudge-text">${config.welcome}</p>
          <div class="guide-nudge-actions">
            <button type="button" class="guide-skip-btn" data-nudge-dismiss>暂不需要</button>
            <button type="button" class="guide-btn guide-btn--primary" data-nudge-start>跟着哞工逛一圈 ↗</button>
          </div>
        `;
        nudgeEl.addEventListener('click', e => {
          if (e.target.closest('[data-nudge-start]')) startTour(0);
          else if (e.target.closest('[data-nudge-dismiss]')) dismissNudge(true);
        });
        document.body.appendChild(nudgeEl);
        refreshMascot();
      }, 700);
    }

    window.MooworkGuide = { start: startTour, close: closeTour };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPageGuide, { once: true });
  } else {
    initPageGuide();
  }
})();
