const cities = ['广州', '深圳', '上海', '北京', '武汉'];
const $ = id => document.getElementById(id);
const controls = { query: $('query'), track: $('track'), scope: $('scope'), sort: $('sort') };
const workspace = document.querySelector('.workspace');
const state = { city: '', selected: '', tab: 'posting', feed: window.INITIAL_FEED, offline: window.OFFLINE, loading: false };
const detailTabs = [['posting', '岗位 JD'], ['fit', '简历匹配'], ['rewrite', '简历改写'], ['practice', '技能计划']];
const narrow = matchMedia('(max-width:760px)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', dateStyle: 'short' }).format(new Date());
let saved = new Set();
let mobileListPosition = 0;
let noticeTimer;

try {
  saved = new Set(JSON.parse(localStorage.getItem('career-radar-saved') || '[]'));
} catch {}

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);
const score = job => job.scores.reduce((sum, part) => sum + part, 0);
const scoreTier = job => { const value = score(job); return value >= 82 ? 'high' : value < 65 ? 'low' : 'mid'; };
const project = job => job.type === '招聘项目';
const boss = job => job.source === 'BOSS直聘';
const closed = job => job.status === 'closed' || Boolean(job.deadline && job.deadline < today);
const status = job => job.status === 'closed' ? '来源显示已关闭'
  : closed(job) ? '已过截止日' : project(job) ? '招聘项目入口' : job.status === 'unknown' ? '状态待核' : '公开列出';
const watch = job => ['门槛不符', '届别待核'].includes(job.eligibility);
const available = job => !project(job) && !closed(job) && job.status === 'listed' && !watch(job);
const salaryTag = job => job.salary ? ' <span class="row-pay">· ' + escape(job.salary.label) + '</span>' : '';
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

function renderShortlist(jobs) {
  const ranked = jobs.filter(job => available(job) && (!state.city || job.cities.includes(state.city)))
    .sort((a, b) => score(b) - score(a)).slice(0, 3);
  $('picks-filter').textContent = state.city ? state.city + ' · 按匹配分排序' : '按匹配分排序';
  $('shortlist').innerHTML = ranked.length ? ranked.map((job, index) => `
    <li class="pick-item${index === 2 ? ' pick-third' : ''}">
      <button type="button" class="pick-row" data-pick="${escape(job.id)}">
        <span class="pick-copy"><span class="pick-rank">TOP ${index + 1} · ${escape(job.source)}</span><span class="title-4">${escape(job.title)}</span>
          <span class="caption-2 muted">${escape(job.company)} · ${escape(job.cities.join(' / '))}${salaryTag(job)}</span></span>
        <strong class="heading-5 job-score" data-tier="${scoreTier(job)}" aria-label="匹配度 ${score(job)} 分">${score(job)}</strong>
      </button>
    </li>`).join('') : '<li class="empty-picks">当前城市暂无符合默认投递条件的岗位。可浏览待核条目。</li>';
}

function renderFilters() {
  const filters = [
    ['city', state.city], ['track', controls.track.value],
    ['query', controls.query.value.trim()],
    ['scope', controls.scope.value === 'open' ? '' : controls.scope.selectedOptions[0]?.textContent],
  ].filter(([, label]) => label);
  const bar = $('active-filters');
  bar.hidden = filters.length === 0;
  bar.innerHTML = filters.map(([key, label]) =>
    '<button class="filter-chip button-sm" type="button" data-filter="' + key
    + '" aria-label="移除筛选 ' + escape(label) + '"><span>' + escape(label) + '</span><span aria-hidden="true">×</span></button>'
  ).join('') + (filters.length > 1 ? '<button class="clear-filters button-sm" type="button" data-filter="all">清除全部</button>' : '');
}

const skeletonRows = count => '<li class="skeleton-row" aria-hidden="true"><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i></li>'.repeat(count);

function renderLoading() {
  $('hero-total').textContent = '—';
  $('hero-open').textContent = '—';
  setFeedDate('');
  $('result-count').textContent = '载入中';
  $('jobs').innerHTML = skeletonRows(5);
  $('shortlist').innerHTML = skeletonRows(3);
  $('detail').innerHTML = '<div class="detail-skeleton" aria-hidden="true"><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i><i class="skeleton"></i></div>';
  $('feed-note').textContent = '';
  $('source-counts').textContent = '正在读取岗位目录。';
}

function setFeedDate(date) {
  for (const id of ['last-update', 'job-update']) {
    const label = $(id);
    label.textContent = date || '—';
    if (date) label.dateTime = date;
    else label.removeAttribute('datetime');
  }
}

function renderWelcomeStatus() {
  const mode = $('hero-mode');
  mode.dataset.state = state.loading ? 'loading' : state.offline || state.feedUnavailable ? 'snapshot' : 'ready';
  mode.textContent = state.loading ? '正在载入岗位' : state.offline ? '本地目录快照'
    : state.feedUnavailable ? '随站目录快照' : '岗位目录已就绪';
}

function render() {
  const activeCities = [...new Set([...cities, ...(state.feed?.jobs || []).flatMap(job => job.cities || [])])];
  $('cities').innerHTML = ['', ...activeCities].map(city =>
    '<button class="city button-sm" type="button" data-city="' + city + '" aria-pressed="' + (city === state.city) + '">' + (city || '全部城市') + '</button>'
  ).join('');
  renderFilters();
  renderWelcomeStatus();
  workspace.setAttribute('aria-busy', String(state.loading));
  $('feed-feedback').hidden = !state.loading && !state.feedUnavailable;
  $('feed-state').textContent = state.loading ? '正在读取最新岗位与匹配结果…' : state.feedUnavailable ? '暂时无法读取线上更新，已显示随站快照。' : '';
  $('feed-retry').hidden = !state.feedUnavailable || state.loading;
  if (state.loading) {
    renderLoading();
    return;
  }

  const jobs = state.feed.jobs;
  const scope = controls.scope.value;
  const query = controls.query.value.trim().toLowerCase();
  const visible = jobs.filter(job => {
    const haystack = [job.title, job.company, job.source, ...job.cities, ...job.tracks, ...job.jd, job.requirement,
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

  if (!visible.some(job => job.id === state.selected)) {
    state.selected = visible[0]?.id || '';
    state.tab = 'posting';
  }
  $('saved-count').textContent = jobs.filter(job => saved.has(job.id)).length;
  $('saved-shortcut').setAttribute('aria-pressed', scope === 'saved');
  $('hero-total').textContent = jobs.length;
  $('hero-open').textContent = jobs.filter(available).length;
  setFeedDate(state.feed.updated);
  $('result-count').textContent = visible.length + (scope === 'open' ? ' 个可考虑投递' : ' 条结果');
  const bossCount = jobs.filter(boss).length;
  $('source-counts').textContent = '目录收录 ' + jobs.filter(job => !project(job) && !boss(job)).length + ' 个具体岗位、'
    + jobs.filter(project).length + ' 个项目入口' + (bossCount ? '和 ' + bossCount + ' 条 BOSS 线索。' : '。');
  $('feed-note').textContent = (state.offline ? '本地版 · ' : '') + state.feed.note;
  renderShortlist(jobs);
  const list = $('jobs');
  const position = list.scrollTop;
  list.innerHTML = visible.length ? visible.map(job => `
    <li><button class="job-row" type="button" data-job="${escape(job.id)}" aria-current="${job.id === state.selected}">
      <span class="job-name title-3">${escape(job.title)}</span>
      <span class="job-meta caption-2">${escape(job.company)} · ${escape(job.cities.join(' / '))}</span>
      <span class="job-tags"><span class="row-source">${escape(job.source)}</span><span>${escape(job.tracks[0])}</span>${job.salary ? '<span class="row-pay">' + escape(job.salary.label) + '</span>' : ''}
        ${available(job) ? '' : '<span class="row-state">' + escape(status(job)) + '</span>'}</span>
      <strong class="job-score heading-5" data-tier="${scoreTier(job)}" aria-label="匹配度 ${score(job)} 分">${score(job)}</strong>
    </button></li>`).join('') : `<li class="empty"><strong class="title-3">${scope === 'saved' ? '暂无收藏岗位' : '没有符合条件的岗位'}</strong>
      <p class="caption-2 muted">${scope === 'saved' ? '打开任一岗位详情，点击收藏岗位。' : '尝试更换城市、关键词、方向或岗位状态。'}</p>
      <button id="reset-search" class="secondary button-sm" type="button">${scope === 'saved' ? '浏览岗位' : '重置筛选'}</button></li>`;
  list.scrollTop = position;
  renderDetail(visible.find(job => job.id === state.selected));
}

function setMobileDetail(open) {
  workspace.classList.toggle('detail-open', open);
  document.body.classList.toggle('show-detail', open);
}

function renderDetail(job) {
  if (!job) {
    $('detail').innerHTML = '<div class="detail-empty"><span class="radar-mark" aria-hidden="true"></span><h2 class="heading-6">岗位详情</h2><p class="muted">选择岗位，查看 JD、匹配依据和投递入口。</p></div>';
    setMobileDetail(false);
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
  if (boss(job)) applicationLabel = job.apply === job.url ? '打开 BOSS 列表搜索' : '打开 BOSS 职位';
  const applicationHref = project(job) || (!closed(job) && !watch(job)) ? job.apply : job.url;
  const warning = job.eligibility !== '可考虑' || !available(job);
  const d = job.detail;
  const sourceLink = '<a href="' + link(job.url) + '" target="_blank" rel="noopener noreferrer">'
    + (boss(job) ? '查看 BOSS 公开列表' : project(job) ? '查看官方项目说明' : job.source.includes('索引') ? '查看完整 JD 索引' : '查看发布方完整 JD 原文') + '</a>';
  $('detail').innerHTML = `
    <div class="detail-top">
      <button type="button" class="back secondary button-sm">返回岗位目录</button>
      <p class="detail-kicker caption-1">${escape(job.company)} · ${escape(job.tracks.join(' / '))}</p>
      <h2 class="detail-title heading-4" tabindex="-1">${escape(job.title)}</h2>
      <p class="detail-meta caption-2">${escape(job.cities.join(' / '))} · ${escape(job.type)} · ${escape(job.source)}</p>
      <dl class="decision-bar${job.salary ? ' has-salary' : ''}">
        <div><dt class="caption-2">${boss(job) && job.status === 'unknown' ? '匹配初评' : '简历匹配'}</dt><dd class="title-1 score-number">${score(job)} <span class="caption-2">/ 100</span></dd></div>
        <div><dt class="caption-2">投递截止</dt><dd class="title-1">${job.deadline ? escape(job.deadline) : '未公布'}</dd></div>
        <div><dt class="caption-2">发布状态</dt><dd class="title-1">${escape(status(job))}</dd></div>
        ${job.salary ? '<div><dt class="caption-2">公开薪资</dt><dd class="title-1 salary-value">' + escape(job.salary.label) + '</dd></div>' : ''}
      </dl>
      ${job.salary?.note ? '<p class="caption-2 salary-note">' + escape(job.salary.note) + '</p>' : ''}
      <div class="eligibility${warning ? ' warning' : ''}">
        <strong class="title-3">投递资格 · ${escape(job.eligibility)}</strong>
        <p class="body-6">${escape(job.requirement)}</p>
      </div>
      <div class="match-reason">
        <h3 class="title-3">为什么匹配</h3>
        <p class="body-3 muted">${escape(job.evidence)}</p>
      </div>
      <div class="detail-actions">
        <a class="apply primary button-md" href="${link(applicationHref)}" target="_blank" rel="noopener noreferrer">${applicationLabel}</a>
        <button class="save secondary button-md" type="button" aria-pressed="${saved.has(job.id)}">${saved.has(job.id) ? '取消收藏' : '收藏岗位'}</button>
        ${state.offline ? '' : '<button class="remove-job secondary button-md" type="button" data-remove-job="' + escape(job.id) + '">移除岗位</button>'}
      </div>
    </div>
    <div class="detail-nav" role="tablist" aria-label="岗位详情">
      ${detailTabs.map(([id, label])=>'<button type="button" role="tab" class="button-sm" id="tab-' + id + '" aria-controls="' + id
        + '" aria-selected="' + (state.tab === id) + '" tabindex="' + (state.tab === id ? '0' : '-1') + '">' + (id === 'posting' ? (boss(job) ? '职位摘要' : project(job) ? '项目说明' : label) : label) + '</button>').join('')}
    </div>
    <div class="analysis">
      <section id="posting" role="tabpanel" aria-labelledby="tab-posting" tabindex="0"${state.tab !== 'posting' ? ' hidden' : ''}>
        <p class="caption-2 muted">${boss(job) ? '公开列表摘要，完整 JD 待核' : project(job) ? '公开项目资料整理' : d ? '公开 JD 逐项解读' : '公开 JD 摘要'} · ${sourceLink} · ${escape(job.checked)} 核验</p>
        ${d ? section(project(job) ? '项目内容' : '工作职责', d.duties) + section('任职资格', d.requirements)
          + section('优先条件与其他信息', d.extras) + section('地点与投递条件', d.conditions) : listItems(job.jd)}
      </section>
      <section id="fit" role="tabpanel" aria-labelledby="tab-fit" tabindex="0"${state.tab !== 'fit' ? ' hidden' : ''}>
        <h3 class="heading-6">评分依据</h3><div class="match-parts">${metrics}</div>${listItems(d?.match)}<p class="gap"><strong>待补证据　</strong>${escape(job.gaps)}</p>
      </section>
      <section id="rewrite" role="tabpanel" aria-labelledby="tab-rewrite" tabindex="0"${state.tab !== 'rewrite' ? ' hidden' : ''}>
        <h3 class="heading-6">简历修改建议</h3>${d?.rewrite?.length ? listItems(d.rewrite, true) : '<p>' + escape(job.resume) + '</p>'}
        ${state.offline ? '' : '<div class="builder-entry"><button class="secondary button-md" type="button" data-resume-job>为这个岗位选素材</button><button class="primary button-md" type="button" data-build-resume>生成投递简历</button></div>'}
      </section>
      <section id="practice" role="tabpanel" aria-labelledby="tab-practice" tabindex="0"${state.tab !== 'practice' ? ' hidden' : ''}>
        <h3 class="heading-6">技能学习与练习</h3><p>${escape(job.study)}</p>${listItems(d?.plan, true)}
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

function scrollToWorkspace() {
  workspace.focus({ preventScroll: true });
  workspace.scrollIntoView({ block: 'start', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

function resetSearch(scope = 'open') {
  controls.query.value = '';
  controls.track.value = '';
  controls.scope.value = scope;
  state.city = '';
  setMobileDetail(false);
}

function openJob(id) {
  const job = state.feed.jobs.find(item => item.id === id);
  if (!job) return;
  state.selected = id;
  state.tab = 'posting';
  if (narrow.matches && !workspace.classList.contains('detail-open')) mobileListPosition = window.scrollY;
  setMobileDetail(true);
  for (const button of $('jobs').querySelectorAll('[data-job]')) {
    button.setAttribute('aria-current', button.dataset.job === id);
  }
  renderDetail(job);
  if (!reducedMotion.matches) {
    $('detail').querySelector('.detail-top')?.animate(
      [{ opacity: .5, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' }
    );
  }
  const heading = $('detail').querySelector('.detail-title');
  if (narrow.matches) {
    window.scrollTo(0, 0);
    heading?.focus({ preventScroll: true });
  }
}

function selectTab(id) {
  const changed = state.tab !== id;
  state.tab = id;
  for (const [key] of detailTabs) {
    const selected = key === id;
    const tab = $('tab-' + key);
    tab.setAttribute('aria-selected', selected);
    tab.tabIndex = selected ? 0 : -1;
    $(key).hidden = !selected;
  }
  if (changed && !reducedMotion.matches) $(id).animate(
    [{ opacity: .5, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
    { duration: 200, easing: 'cubic-bezier(.22,1,.36,1)' }
  );
  $('tab-' + id).focus();
}

$('job-search').addEventListener('submit', event => {
  event.preventDefault();
  scrollToWorkspace();
});
$('saved-shortcut').addEventListener('click', () => {
  resetSearch(controls.scope.value === 'saved' ? 'open' : 'saved');
  render();
  scrollToWorkspace();
});
$('shortlist').addEventListener('click', event => {
  const row = event.target.closest('[data-pick]');
  if (!row) return;
  controls.track.value = '';
  controls.query.value = '';
  controls.scope.value = 'open';
  render();
  openJob(row.dataset.pick);
  if (!narrow.matches) scrollToWorkspace();
});
$('jobs').addEventListener('click', event => {
  const row = event.target.closest('[data-job]');
  if (row) openJob(row.dataset.job);
  if (event.target.closest('#reset-search')) {
    resetSearch();
    render();
    scrollToWorkspace();
  }
});

$('detail').addEventListener('click', event => {
  const tab = event.target.closest('[role=tab]');
  if (tab) selectTab(tab.getAttribute('aria-controls'));
  if (event.target.closest('.back')) {
    setMobileDetail(false);
    const selected = $('jobs').querySelector('[aria-current="true"]');
    selected?.focus({ preventScroll: true });
    window.scrollTo({ top: mobileListPosition, behavior: 'instant' });
  }
  if (event.target.closest('.save')) {
    if (saved.has(state.selected)) saved.delete(state.selected);
    else saved.add(state.selected);
    try { localStorage.setItem('career-radar-saved', JSON.stringify([...saved])); } catch {}
    showJobNotice(saved.has(state.selected) ? '已收藏岗位' : '已移除收藏');
    render();
    $('detail').querySelector('.save')?.focus();
  }
  const removeBtn = event.target.closest('[data-remove-job]');
  if (removeBtn) {
    const id = removeBtn.dataset.removeJob;
    removeBtn.disabled = true;
    fetch('/api/jobs/remove', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    }).then(r => r.json().then(d => ({ ok: r.ok, d }))).then(({ ok, d }) => {
      if (!ok || !d?.feed) throw new Error(d?.error || '移除失败');
      saved.delete(id);
      try { localStorage.setItem('career-radar-saved', JSON.stringify([...saved])); } catch {}
      document.dispatchEvent(new CustomEvent('career:jobs-updated', { detail: { feed: d.feed, message: '已移除该岗位' } }));
    }).catch(err => {
      removeBtn.disabled = false;
      showJobNotice(err.message || '移除失败');
    });
  }
});
$('detail').addEventListener('keydown', event => {
  if (event.target.getAttribute('role') !== 'tab') return;
  const pos = detailTabs.findIndex(([id]) => id === state.tab);
  let next;
  if (event.key === 'ArrowRight') next = (pos + 1) % detailTabs.length;
  else if (event.key === 'ArrowLeft') next = (pos - 1 + detailTabs.length) % detailTabs.length;
  else if (event.key === 'Home') next = 0;
  else if (event.key === 'End') next = detailTabs.length - 1;
  else return;
  event.preventDefault();
  selectTab(detailTabs[next][0]);
});
for (const control of Object.values(controls)) control.addEventListener(control === controls.query ? 'input' : 'change', () => {
  $('jobs').scrollTop = 0;
  render();
});
$('active-filters').addEventListener('click', event => {
  const key = event.target.closest('[data-filter]')?.dataset.filter;
  if (!key) return;
  if (key === 'all') resetSearch();
  else if (key === 'city') state.city = '';
  else controls[key].value = key === 'scope' ? 'open' : '';
  $('jobs').scrollTop = 0;
  render();
  $('active-filters').querySelector('button')?.focus();
  if ($('active-filters').hidden) $('scope').focus();
});
document.addEventListener('keydown', event => {
  if ($('workbench').hidden || event.key !== '/' || event.altKey || event.ctrlKey || event.metaKey || event.isComposing ||
    event.target.closest?.('input,textarea,select,[contenteditable],dialog') || document.querySelector('dialog[open]')) return;
  event.preventDefault();
  setMobileDetail(false);
  controls.query.focus();
});
$('sources-button').addEventListener('click', () => $('sources').showModal());
$('close-sources').addEventListener('click', () => $('sources').close());
$('boss-shortcut').addEventListener('click', () => {
  $('sources').close();
  resetSearch('all');
  controls.query.value = 'BOSS直聘';
  render();
  scrollToWorkspace();
});

function showJobNotice(text) {
  const notice = $('job-notice');
  clearTimeout(noticeTimer);
  notice.textContent = text;
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, 2400);
}

async function loadLiveFeed() {
  if (state.loading) return;
  state.loading = true;
  state.feedUnavailable = false;
  render();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch('/api/jobs', { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('岗位更新读取失败');
    const feed = await response.json();
    if (!Array.isArray(feed.jobs)) throw new Error('无有效岗位目录');
    state.feed = feed;
    loadTracks();
  } catch {
    state.feedUnavailable = true;
  } finally {
    clearTimeout(timeout);
    state.loading = false;
    render();
  }
}

function showPage(fromNavigation) {
  const hash = location.hash;
  const welcome = !hash || hash === '#welcome';
  const changed = $('workbench').hidden !== welcome;
  $('welcome').hidden = !welcome;
  $('workbench').hidden = welcome;
  document.body.dataset.view = welcome ? 'welcome' : 'workbench';
  if (!changed) return;

  if (welcome) {
    document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
    $('job-notice').hidden = true;
  } else {
    const illustration = $('workbench-art');
    if (!illustration.hasAttribute('src')) {
      illustration.src = document.querySelector('.hero-visual img').src;
      illustration.hidden = false;
    }
    setMobileDetail(false);
  }
  const target = !welcome && hash === '#job-workspace' ? workspace : null;
  const heading = target || $(welcome ? 'welcome-title' : 'page-title');
  requestAnimationFrame(() => {
    if (target) target.scrollIntoView({ block: 'start' });
    else window.scrollTo({ top: 0, behavior: 'instant' });
    if (fromNavigation) heading.focus({ preventScroll: true });
  });
}

$('enter-workbench').addEventListener('click', event => {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  history.pushState(null, '', '#workbench');
  showPage(true);
});
window.addEventListener('hashchange', () => showPage(true));
showPage(false);
$('feed-retry').addEventListener('click', loadLiveFeed);
loadTracks();
if (state.offline) render();
else loadLiveFeed();

document.addEventListener('career:jobs-updated', event => {
  const detail = event.detail;
  if (!detail?.feed?.jobs) return;
  state.feed = detail.feed;
  state.feedUnavailable = false;
  loadTracks();
  if (controls.scope.value !== 'open' && controls.scope.value !== 'all') controls.scope.value = 'open';
  render();
  if (detail.message) showJobNotice(detail.message);
});

(() => {
  const dialog = $('discover-dialog');
  if (!dialog) return;
  const form = $('discover-form');
  const fields = $('discover-fields');
  const statusEl = $('discover-status');
  const logEl = $('discover-log');
  let running = false;

  const setStatus = (msg, isError = false) => {
    statusEl.textContent = msg;
    statusEl.classList.toggle('error', isError);
  };

  async function runAiJobDiscovery(options = {}) {
    const { cities: targetCities = [], channels, keywords = '', replaceSeed = true, onProgress } = options;
    onProgress?.('正在用 DeepSeek 整理项目资料库…');
    try {
      const profileRes = await fetch('/api/career-profile', { cache: 'no-store' });
      const profileData = await profileRes.json().catch(() => null);
      if (profileRes.ok && profileData?.active && profileData.revision) {
        await fetch('/api/career-profile/organize-from-resume', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ revision: profileData.revision }),
        });
        document.dispatchEvent(new Event('career:resume-synced'));
      }
    } catch {}

    onProgress?.('正在并发检索多渠道招聘平台并用 DeepSeek 匹配打分（约 10–30 秒）…');
    const response = await fetch('/api/jobs/discover', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ cities: targetCities, ...(channels && { channels }), keywords, replaceSeed }),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.feed) {
      throw new Error(data?.error || '全网搜岗暂时失败，请稍后重试。');
    }
    document.dispatchEvent(new CustomEvent('career:jobs-updated', {
      detail: {
        feed: data.feed,
        message: '已全网匹配到 ' + data.discoveredCount + ' 个真实岗位，并同步更新工作台与简历生成器。',
      },
    }));
    return data;
  }

  window.runAiJobDiscovery = runAiJobDiscovery;

  const openDiscover = () => {
    if (state.offline) {
      showJobNotice('离线快照不支持全网搜岗，请在本地服务中打开。');
      return;
    }
    logEl.hidden = true;
    setStatus('');
    dialog.showModal();
  };

  $('discover-button')?.addEventListener('click', openDiscover);
  $('discover-close')?.addEventListener('click', () => { if (!running) dialog.close(); });
  $('discover-open-resume')?.addEventListener('click', () => {
    if (running) return;
    dialog.close();
    $('profile-button')?.click();
  });
  dialog.addEventListener('cancel', event => { if (running) event.preventDefault(); });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (running) return;
    running = true;
    fields.disabled = true;
    logEl.hidden = true;
    const pickedCities = [...$('discover-cities').querySelectorAll('input:checked')].map(el => el.value);
    const pickedChannels = [...($('discover-channels')?.querySelectorAll('input:checked') || [])].map(el => el.value);
    const keywords = $('discover-keywords').value.trim();
    const replaceSeed = $('discover-replace-seed').checked;
    try {
      const data = await runAiJobDiscovery({
        cities: pickedCities,
        channels: pickedChannels.length ? pickedChannels : undefined,
        keywords,
        replaceSeed,
        onProgress: msg => setStatus(msg),
      });
      setStatus('完成！共检索 ' + data.searchedCount + ' 条多渠道候选职位，匹配入库 ' + data.discoveredCount + ' 个岗位。');
      const channelChips = data.channelCounts
        ? Object.entries(data.channelCounts).map(([name, count]) => '<span class="discover-chip accent">' + escape(name) + ' · ' + count + ' 条</span>').join('')
        : '<span class="discover-chip accent">' + escape((data.enginesUsed || ['公开搜索']).join(' / ')) + '</span>';
      const queryChips = (data.queries || []).map(q => '<span class="discover-chip">' + escape(q) + '</span>').join('');
      logEl.hidden = false;
      logEl.innerHTML =
        '<div><strong>候选人画像</strong><div class="muted" style="margin-top:2px">' + escape(data.profileSummary || '已基于简历分析') + '</div></div>' +
        '<div><strong>检索关键词</strong><div class="discover-chips">' + queryChips + '</div></div>' +
        '<div><strong>渠道命中分布</strong><div class="discover-chips">' + channelChips + '</div></div>' +
        '<div class="caption-2 muted">工作台岗位目录、项目资料库与简历生成器已同步更新，关闭本窗口即可查看或生成投递简历。</div>';
    } catch (error) {
      setStatus(error.message || '全网搜岗失败，请先确认已上传简历或填写简历文字。', true);
    } finally {
      running = false;
      fields.disabled = false;
    }
  });

  $('discover-rematch')?.addEventListener('click', async () => {
    if (running) return;
    running = true;
    fields.disabled = true;
    logEl.hidden = true;
    setStatus('正在用 DeepSeek 按最新简历重算当前岗位匹配分…');
    try {
      const response = await fetch('/api/jobs/rematch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({}),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.feed) throw new Error(data?.error || '重算匹配分失败。');
      document.dispatchEvent(new CustomEvent('career:jobs-updated', {
        detail: { feed: data.feed, message: '已完成 ' + data.updatedCount + ' 个岗位的重新匹配打分。' },
      }));
      setStatus('已完成 ' + data.updatedCount + ' 个岗位的重新匹配打分与改写建议更新。');
    } catch (error) {
      setStatus(error.message || '重算匹配分失败。', true);
    } finally {
      running = false;
      fields.disabled = false;
    }
  });
})();


