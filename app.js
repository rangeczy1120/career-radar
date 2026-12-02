const cities = ['广州', '深圳', '上海', '北京'];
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
const status = job => job.status === 'closed' || (job.deadline && job.deadline < today)
  ? '已截止' : job.status === 'unknown' ? '状态待核' : '公开列出';
const watch = job => ['门槛不符', '届别待核'].includes(job.eligibility);
const link = value => {
  try {
    const url = new URL(value);
    if (['https:', 'mailto:'].includes(url.protocol)) return escape(url.href);
  } catch {}
  return '#';
};

function loadTracks() {
  const selected = controls.track.value;
  const tracks = [...new Set(state.feed.jobs.flatMap(job => job.tracks))];
  controls.track.replaceChildren(new Option('所有方向', ''));
  for (const track of tracks) controls.track.add(new Option(track, track));
  controls.track.value = tracks.includes(selected) ? selected : '';
}

function render() {
  const jobs = state.feed.jobs;
  const scope = controls.scope.value;
  const query = controls.query.value.trim().toLowerCase();
  const available = job => status(job) === '公开列出' && !watch(job);
  const visible = jobs.filter(job => {
    const haystack = [job.title, job.company, ...job.cities, ...job.tracks, ...job.jd, job.requirement].join(' ').toLowerCase();
    return (!state.city || job.cities.includes(state.city))
      && (!controls.track.value || job.tracks.includes(controls.track.value))
      && (!query || query.split(/\s+/).every(word => haystack.includes(word)))
      && (scope === 'all' || (scope === 'open' && available(job))
        || (scope === 'watch' && watch(job)) || (scope === 'saved' && saved.has(job.id)));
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
  $('result-count').textContent = visible.length + ' 个岗位';
  $('feed-note').textContent = state.offline
    ? '本地版 · ' + state.feed.note
    : state.feed.note + (state.feedUnavailable ? ' 暂时无法读取线上更新。' : '');
  $('cities').innerHTML = ['', ...cities].map(city =>
    '<button class="city" type="button" data-city="' + city + '" aria-pressed="' + (city === state.city) + '">' + (city || '四城') + '</button>'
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
  if (job.apply.startsWith('mailto:')) applicationLabel = '打开邮件投递';
  if (watch(job) || status(job) !== '公开列出') applicationLabel = '查看招聘原页';
  const applicationHref = status(job) === '公开列出' && !watch(job) ? job.apply : job.url;
  const warning = watch(job) || status(job) !== '公开列出';
  $('detail').innerHTML = `
    <div class="detail-top">
      <button type="button" class="back">返回岗位目录</button>
      <p class="detail-kicker">${escape(job.company)} · ${escape(job.tracks.join(' / '))}</p>
      <h2 class="detail-title" tabindex="-1">${escape(job.title)}</h2>
      <p class="detail-meta">${escape(job.cities.join(' / '))} · ${escape(job.type)} · ${status(job)} · ${job.deadline ? '截止 ' + escape(job.deadline) : '截止未公布'}</p>
      <div class="detail-actions">
        <a class="apply" href="${link(applicationHref)}" target="_blank" rel="noopener noreferrer">${applicationLabel}</a>
        <button class="save" type="button" aria-pressed="${saved.has(job.id)}">${saved.has(job.id) ? '取消收藏' : '收藏岗位'}</button>
        <a class="source" href="${link(job.url)}" target="_blank" rel="noopener noreferrer">${escape(job.source)} JD · ${escape(job.checked)} 核验</a>
      </div>
    </div>
    <div class="match">
      <div class="match-value"><strong>${score(job)}</strong><span>匹配度 / 100</span></div>
      <div class="match-parts">${metrics}</div>
    </div>
    <p class="eligibility${warning ? ' warning' : ''}"><strong>投递资格 · ${escape(job.eligibility)}</strong> ${escape(job.requirement)}</p>
    <div class="analysis">
      <section><h3>JD 要点</h3><ul>${job.jd.map(item => '<li>' + escape(item) + '</li>').join('')}</ul></section>
      <section><h3>简历匹配</h3><p>${escape(job.evidence)}</p><p class="gap"><strong>待补证据　</strong>${escape(job.gaps)}</p></section>
      <section><h3>简历修改建议</h3><p>${escape(job.resume)}</p></section>
      <section><h3>技能练习</h3><p>${escape(job.study)}</p></section>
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

