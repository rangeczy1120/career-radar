const cities = ['广州', '深圳', '上海', '北京', '武汉'];
const $ = id => document.getElementById(id);
const controls = { query: $('query'), track: $('track'), scope: $('scope'), sort: $('sort') };
const workspace = document.querySelector('.workspace');
const state = { city: '', selected: '', feed: window.INITIAL_FEED, offline: window.OFFLINE };
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', dateStyle: 'short' }).format(new Date());
let saved = new Set();

try {
  saved = new Set(JSON.parse(localStorage.getItem('career-radar-saved') || '[]'));
} catch {}

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const score = job => job.scores.reduce((sum, part) => sum + part, 0);
const project = job => job.type === '招聘项目';
const closed = job => job.status === 'closed' || Boolean(job.deadline && job.deadline < today);
const status = job => job.status === 'closed' ? '来源显示已关闭'
  : closed(job) ? '已过截止日' : project(job) ? '招聘项目入口' : job.status === 'unknown' ? '状态待核' : '公开列出';
const watch = job => ['门槛不符', '届别待核'].includes(job.eligibility);
const available = job => !project(job) && !closed(job) && job.status === 'listed' && !watch(job);
const listItems = (items, ordered = false) => {
  if (!items?.length) return '';
  const tag = ordered ? 'ol' : 'ul';
  return '<' + tag + '>' + items.map(item => '<li>' + escape(item) + '</li>').join('') + '</' + tag + '>';
};
const section = (title, items) => items?.length ? '<h4>' + title + '</h4>' + listItems(items) : '';
const link = value => {
  try {
    const url = new URL(value);
    if (['https:', 'mailto:'].includes(url.protocol)) return escape(url.href);
  } catch {}
  return '#';
};

function loadTracks() {
  const selected = controls.track.value;
  const tracks = [...new Set(state.feed.jobs.flatMap(job => job.tracks))].sort((a, b) => (b === '四大') - (a === '四大'));
  controls.track.replaceChildren(new Option('所有方向', ''));
  for (const track of tracks) controls.track.add(new Option(track, track));
  controls.track.value = tracks.includes(selected) ? selected : '';
}

function render() {
  const jobs = state.feed.jobs;
  const scope = controls.scope.value;
  const query = controls.query.value.trim().toLowerCase();
  const visible = jobs.filter(job => {
    const haystack = [job.title, job.company, ...job.cities, ...job.tracks, ...job.jd, job.requirement,
      ...(job.detail?.requirements || []), ...(job.detail?.duties || [])].join(' ').toLowerCase();
    return (!state.city || job.cities.includes(state.city))
      && (!controls.track.value || job.tracks.includes(controls.track.value))
      && (!query || query.split(/\s+/).every(word => haystack.includes(word)))
      && (scope === 'all' || (scope === 'open' && available(job))
        || (scope === 'watch' && !project(job) && !closed(job) && (watch(job) || job.status === 'unknown'))
        || (scope === 'closed' && closed(job)) || (scope === 'project' && project(job))
        || (scope === 'saved' && saved.has(job.id)));
  });
  visible.sort((a, b) => {
    if (controls.sort.value === 'checked') return b.checked.localeCompare(a.checked) || score(b) - score(a);
    if (controls.sort.value === 'deadline') return (a.deadline || '9999').localeCompare(b.deadline || '9999') || score(b) - score(a);
    return score(b) - score(a);
  });

  if (!visible.some(job => job.id === state.selected)) state.selected = visible[0]?.id || '';
  $('active-count').textContent = jobs.filter(available).length;
  $('saved-count').textContent = jobs.filter(job => saved.has(job.id)).length;
  $('last-update').textContent = state.feed.updated;
  $('result-count').textContent = visible.length + ' 条结果';
  $('source-counts').textContent = '目录收录 ' + jobs.filter(job => !project(job)).length + ' 个具体岗位和 '
    + jobs.filter(project).length + ' 个招聘项目入口。';
  $('feed-note').textContent = state.offline
    ? '本地版 · ' + state.feed.note
    : state.feed.note + (state.feedUnavailable ? ' 暂时无法读取线上更新。' : '');
  $('cities').innerHTML = ['', ...cities].map(city =>
    '<button class="city" type="button" data-city="' + city + '" aria-pressed="' + (city === state.city) + '">' + (city || '五城') + '</button>'
  ).join('');
  $('jobs').innerHTML = visible.length ? visible.map(job => `
    <li><button class="job-row" type="button" data-job="${escape(job.id)}" aria-current="${job.id === state.selected}">
      <span class="job-name">${escape(job.title)}</span>
      <span class="job-meta">${escape(job.company)} · ${escape(job.cities.join(' / '))} · ${escape(job.tracks[0])}</span>
      <span class="job-score" aria-label="匹配度 ${score(job)} 分">${score(job)}</span>
    </button></li>`).join('') : '<li class="empty">没有符合条件的岗位。试试更换城市、方向或岗位状态。</li>';
  renderDetail(visible.find(job => job.id === state.selected));
}

function renderDetail(job) {
  if (!job) {
    $('detail').innerHTML = '<p class="empty">选择一个岗位查看 JD 和匹配分析。</p>';
    workspace.classList.remove('detail-open');
    return;
  }

  const metrics = ['JD 技能', '简历证据', '可迁移性'].map((name, index) => {
    const max = [40, 35, 25][index];
    return `<div class="metric"><strong>${name}</strong><span>${job.scores[index]} / ${max}</span><progress aria-label="${name}" max="${max}" value="${job.scores[index]}"></progress></div>`;
  }).join('');
  let applicationLabel = job.source === '企业官网' ? '前往官方投递' : '前往平台投递';
  if (job.source === '高校就业网') applicationLabel = '查看公告投递方式';
  if (job.apply.startsWith('mailto:')) applicationLabel = '打开邮件投递';
  if (!available(job)) applicationLabel = '查看招聘原页';
  if (project(job)) applicationLabel = '进入官方招聘系统';
  if (!project(job) && job.status === 'unknown' && !closed(job) && !watch(job)) applicationLabel = '核对投递入口';
  const applicationHref = project(job) || (!closed(job) && !watch(job)) ? job.apply : job.url;
  const warning = !available(job);
  const d = job.detail;
  const sourceLink = '<a href="' + link(job.url) + '" target="_blank" rel="noopener noreferrer">'
    + (project(job) ? '查看官方项目说明' : job.source.includes('索引') ? '查看完整 JD 索引' : '查看发布方完整 JD 原文') + '</a>';
  $('detail').innerHTML = `
    <div class="detail-top">
      <button type="button" class="back">返回岗位目录</button>
      <p class="detail-kicker">${escape(job.company)} · ${escape(job.tracks.join(' / '))}</p>
      <h2 class="detail-title" tabindex="-1">${escape(job.title)}</h2>
      <p class="detail-meta">${escape(job.cities.join(' / '))} · ${escape(job.type)} · ${status(job)} · ${job.deadline ? '截止 ' + escape(job.deadline) : '截止未公布'}</p>
      <div class="detail-actions">
        <a class="apply" href="${link(applicationHref)}" target="_blank" rel="noopener noreferrer">${applicationLabel}</a>
        <button class="save" type="button" aria-pressed="${saved.has(job.id)}">${saved.has(job.id) ? '取消收藏' : '收藏岗位'}</button>
        <span class="source">${escape(job.source)} · ${escape(job.checked)} 核验</span>
      </div>
    </div>
    <div class="match">
      <div class="match-value"><strong>${score(job)}</strong><span>匹配度 / 100</span></div>
      <div class="match-parts">${metrics}</div>
    </div>
    <p class="eligibility${warning ? ' warning' : ''}"><strong>投递资格 · ${escape(job.eligibility)}</strong> ${escape(job.requirement)}</p>
    <nav class="detail-nav" aria-label="详情导航">
      <a href="#posting">${project(job) ? '项目说明' : '岗位 JD'}</a><a href="#fit">匹配分析</a><a href="#rewrite">简历改写</a><a href="#practice">技能计划</a>
    </nav>
    <div class="analysis">
      <section id="posting"><h3>${project(job) ? '官方项目说明' : '岗位 JD'}</h3>
        <p class="caption">${project(job) ? '公开项目资料整理' : d ? '按发布方公开内容逐项转述' : '公开 JD 摘要'} · ${sourceLink}</p>
        ${d ? section(project(job) ? '项目内容' : '工作职责', d.duties) + section('任职资格', d.requirements)
          + section('优先条件与其他信息', d.extras) + section('地点与投递条件', d.conditions) : listItems(job.jd)}
      </section>
      <section id="fit"><h3>简历匹配分析</h3><p>${escape(job.evidence)}</p>${listItems(d?.match)}<p class="gap"><strong>待补证据　</strong>${escape(job.gaps)}</p></section>
      <section id="rewrite"><h3>简历修改建议</h3>${d?.rewrite?.length ? listItems(d.rewrite, true) : '<p>' + escape(job.resume) + '</p>'}</section>
      <section id="practice"><h3>技能学习与练习</h3><p>${escape(job.study)}</p>${listItems(d?.plan, true)}
        ${d?.deliverable ? '<p class="gap"><strong>作品交付　</strong>' + escape(d.deliverable) + '</p>' : ''}
        ${d?.interview ? '<p><strong>面试自检　</strong>' + escape(d.interview) + '</p>' : ''}
      </section>
    </div>`;
}

$('cities').addEventListener('click', event => {
  const button = event.target.closest('[data-city]');
  if (!button) return;
  state.city = button.dataset.city;
  render();
  [...$('cities').children].find(item => item.dataset.city === state.city)?.focus();
});

$('jobs').addEventListener('click', event => {
  const row = event.target.closest('[data-job]');
  if (!row) return;
  state.selected = row.dataset.job;
  workspace.classList.add('detail-open');
  for (const button of $('jobs').querySelectorAll('[data-job]')) button.setAttribute('aria-current', button === row);
  renderDetail(state.feed.jobs.find(job => job.id === state.selected));
  if (matchMedia('(max-width:640px)').matches) $('detail').querySelector('.detail-title')?.focus();
});

$('detail').addEventListener('click', event => {
  if (event.target.closest('.back')) {
    workspace.classList.remove('detail-open');
    $('jobs').querySelector('[aria-current="true"]')?.focus();
  }
  if (event.target.closest('.save')) {
    if (saved.has(state.selected)) saved.delete(state.selected);
    else saved.add(state.selected);
    try { localStorage.setItem('career-radar-saved', JSON.stringify([...saved])); } catch {}
    render();
    $('detail').querySelector('.save')?.focus();
  }
});
for (const control of Object.values(controls)) control.addEventListener(control === controls.query ? 'input' : 'change', render);
$('profile-button').addEventListener('click', () => $('profile').showModal());
$('close-profile').addEventListener('click', () => $('profile').close());
$('sources-button').addEventListener('click', () => $('sources').showModal());
$('close-sources').addEventListener('click', () => $('sources').close());

loadTracks();
render();

if (!state.offline) {
  fetch('/api/jobs', { cache: 'no-store' }).then(response => {
    if (!response.ok) throw new Error('岗位更新读取失败');
    return response.json();
  }).then(feed => {
    if (!Array.isArray(feed.jobs)) throw new Error('无有效岗位目录');
    state.feed = feed;
    loadTracks();
    render();
  }).catch(() => {
    state.feedUnavailable = true;
    render();
  });
}

