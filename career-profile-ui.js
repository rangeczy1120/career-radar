(() => {
  const base = '/api/career-profile';
  const panel = $('career-profile-panel');
  const find = name => $('career-profile-' + name);
  const types = {
    education: '教育', project: '项目', internship: '实习', employment: '工作', research: '科研',
    competition: '竞赛', organization: '组织经历', skill: '技能与证书', other: '其他',
  };
  const kinds = {
    background: '背景', affiliation: '单位', period: '时间', responsibility: '个人职责', method: '技术方法',
    contribution: '实际贡献', outcome: '成果', skill: '技能', credential: '证书', legacy_note: '旧素材原文',
  };
  const scopes = { individual: '个人', team: '团队', organization: '机构', unknown: '归属待定' };
  const statuses = { pending: '待确认', user_confirmed: '本人已确认', evidence_checked: '已核对证据', disputed: '有争议', rejected: '已否决' };
  let state;
  let busy = false;
  let migration;
  let importing;
  let editing;
  let collected = [];
  let sourceLabel;
  const projects = bindProjectSources({ api, render });
  const options = (values, value) => Object.entries(values).map(([key, label]) =>
    '<option value="' + escape(key) + '"' + (key === value ? ' selected' : '') + '>' + escape(label) + '</option>').join('');

  async function api(path = '', payload) {
    const result = await fetch(base + path, payload ? {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    } : { cache: 'no-store' });
    const response = await result.json();
    if (!result.ok) throw Object.assign(new Error(response.error || '经历事实库暂不可用。'), { status: result.status });
    return response;
  }

  async function run(message, operation) {
    if (busy) return;
    busy = true;
    find('status').textContent = message;
    find('status').classList.remove('error');
    panel.setAttribute('aria-busy', 'true');
    try { await operation(); } catch (error) {
      find('status').textContent = error.message || '操作失败，请重试。';
      find('status').classList.add('error');
    } finally {
      busy = false;
      panel.removeAttribute('aria-busy');
    }
  }

  function render(updated, message) {
    state = updated;
    find('setup').hidden = state.active;
    find('library').hidden = !state.active;
    find('defaults').parentElement.hidden = state.hasLegacyRecord;
    if (state.active) {
      projects.sync(state);
      renderResumeReview(updated.resumeProjectReview || []);
      const occupied = Boolean(state.profile.experiences.length || state.profile.evidence.length);
      find('reset').disabled = !occupied;
      const backups = state.backups || [];
      const select = find('backup');
      const previous = select.value;
      find('restore-area').hidden = !backups.length;
      const date = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short' });
      select.replaceChildren(...backups.map(item => new Option(date.format(new Date(item.createdAt)) + ' · ' +
        item.experiences + ' 段经历 · ' + item.facts + ' 条事实', item.id)));
      if (backups.some(item => item.id === previous)) select.value = previous;
      find('restore').disabled = occupied || !backups.length;
      find('restore-note').textContent = occupied ? '当前事实库为空时可恢复备份。' : '';
      find('audit').hidden = !state.issues.length;
      find('audit-title').textContent = '待核对事项（' + state.issues.length + '）';
      find('audit-items').innerHTML = state.issues.map(issue =>
        '<li>' + escape(issue.kind + ' · ' + issue.label) + '</li>').join('');
      renderExperiences();
    }
    find('status').textContent = message || (state.active ? '共 ' + state.profile.experiences.length + ' 段经历' : '先预览旧素材，确认后建立事实库。');
  }

  function renderResumeReview(review) {
    const details = find('resume-review');
    if (details.hidden && review.length) details.open = true;
    details.hidden = !review.length;
    find('resume-review-title').textContent = '简历项目复核（' + review.length + '）';
    find('resume-review-list').innerHTML = review.map(candidate =>
      '<article class="resume-project-review-item" data-resume-project="' + escape(candidate.key) + '">' +
      '<strong>' + escape(candidate.title) + '</strong><p class="caption-2 muted">' + (candidate.type === 'competition' ? '比赛经历' : '项目经历') + '</p>' +
      (candidate.notes ? '<details><summary>查看简历原文</summary><p>' + escape(candidate.notes) + '</p></details>' : '') +
      '<label>可能对应<select>' + candidate.matches.map(item =>
        '<option value="' + escape(item.id) + '">' + escape(item.title) +
        (candidate.type === 'competition' && item.type === 'project' ? '（关联后归入比赛）' : '') + '</option>').join('') + '</select></label>' +
      '<div class="resume-actions"><button type="button" class="button-sm primary" data-review="link">关联到该项目</button>' +
      '<button type="button" class="button-sm secondary" data-review="create">保留为独立项目</button>' +
      '<button type="button" class="button-sm" data-review="ignore">忽略</button></div></article>').join('');
  }

  function renderExperiences() {
    if (!state?.active) return;
    const query = find('search').value.trim().toLocaleLowerCase();
    const type = find('filter').value;
    const sources = new Map(state.profile.evidence.map(item => [item.id, item.label]));
    const entries = state.profile.experiences.filter(item => (!type || type === item.type) &&
      (!query || [item.title, item.organization, ...item.facts.map(fact => fact.text)].join(' ').toLocaleLowerCase().includes(query)));
    find('experiences').innerHTML = entries.length ? entries.map(entry => {
      const period = [entry.period?.start?.value, entry.period?.status === 'ongoing' ? '至今' : entry.period?.end?.value].filter(Boolean).join(' 至 ');
      const decisions = Object.entries(statuses).map(([status, label]) =>
        '<option value="' + status + '">' + escape(label) + '</option>').join('');
      return '<li class="material-card profile-experience" data-experience="' + escape(entry.id) + '">' +
        '<div class="material-title"><div><h3>' + escape(entry.title) + '</h3><p class="caption-2 muted">' +
        escape([types[entry.type], period, entry.state === 'archived' ? '已归档' : entry.organization].filter(Boolean).join(' · ')) +
        '</p></div></div><ul class="profile-fact-list">' + entry.facts.map(fact =>
          '<li><strong>' + escape(kinds[fact.kind]) + '</strong> ' + escape(fact.text) +
          '<p class="caption-2 muted">' + escape([scopes[fact.scope], statuses[fact.verification.status],
            ...fact.evidenceIds.map(id => sources.get(id)).filter(Boolean)].join(' · ')) + '</p>' +
          (entry.state === 'active' ? '<label class="sr-only" for="verify-' + escape(fact.id) + '">核验此条事实</label>' +
            '<select class="profile-verification" id="verify-' + escape(fact.id) + '" data-verify="' + escape(fact.id) + '">' +
            decisions.replace('value="' + fact.verification.status + '"', 'value="' + fact.verification.status + '" selected') + '</select>' : '') +
          '</li>').join('') + '</ul><div class="resume-actions">' +
        '<button type="button" class="secondary button-sm" data-action="edit">编辑</button>' +
        (['project', 'competition'].includes(entry.type) && entry.state === 'active' ? '<button type="button" class="secondary button-sm" data-action="sources">项目资料</button>' : '') +
        '<button type="button" class="secondary button-sm" data-action="interview">AI 追问</button>' +
        (entry.state === 'active' ? '<button type="button" class="button-sm" data-action="archive">归档</button>' :
          '<button type="button" class="button-sm" data-action="restore">恢复</button>') +
        '</div></li>';
    }).join('') : '<li class="muted">暂无符合条件的经历。</li>';
  }

  function newFact(values = {}) {
    return { id: crypto.randomUUID(), revision: 1, kind: 'contribution', text: '', scope: 'unknown',
      provenance: 'manual', evidenceIds: [], verification: { status: 'pending' }, ...values };
  }

  function addFact(fact, source) {
    const container = document.createElement('section');
    container.className = 'profile-edit-fact';
    const metric = fact.metrics?.[0];
    container.record = fact;
    container.source = source;
    container.innerHTML = '<div class="profile-edit-meta"><label>事实类型<select data-field="kind">' + options(kinds, fact.kind) +
      '</select></label><label>责任范围<select data-field="scope">' + options(scopes, fact.scope) + '</select></label></div>' +
      '<label>事实正文<textarea data-field="text" rows="2" maxlength="2000" required>' + escape(fact.text) + '</textarea></label>' +
      '<details><summary class="caption-2">补充证据或量化结果</summary><div class="profile-edit-meta">' +
      '<label>新增来源标签<input data-field="source" maxlength="160" value="' + escape(source?.label || '') + '"></label>' +
      '<label>来源类型<select data-field="source-kind">' + options({
        user_note: '本人记录', document_excerpt: '文档摘录', external_reference: '外部资料',
      }, source?.kind || 'user_note') + '</select></label>' +
      '</div><label>原文摘录<textarea data-field="quote" rows="2" maxlength="2400">' + escape(source?.excerpt || '') + '</textarea></label>' +
      '<div class="profile-edit-meta"><label>指标名称<input data-field="metric-name" maxlength="80" value="' + escape(metric?.name || '') + '"></label>' +
      '<label>数值<input data-field="metric-value" value="' + escape(metric?.value || '') + '"></label>' +
      '<label>单位<input data-field="metric-unit" maxlength="24" value="' + escape(metric?.unit || '') + '"></label>' +
      '<label>样本口径<input data-field="metric-sample" maxlength="240" value="' + escape(metric?.sample || '') + '"></label></div></details>' +
      '<button type="button" class="button-sm" data-remove-fact>移除此条事实</button>';
    find('facts').append(container);
  }

  function edit(entry, candidates) {
    find('more').open = true;
    editing = entry || { id: crypto.randomUUID(), type: 'project', title: '', state: 'active', facts: [] };
    find('editor').hidden = false;
    find('editor-title').textContent = entry ? '编辑经历' : '新增经历';
    find('type').innerHTML = options(types, editing.type);
    find('title').value = editing.title;
    find('organization').value = editing.organization || '';
    find('start').value = editing.period?.start?.value || '';
    find('end').value = editing.period?.end?.value || '';
    find('ongoing').checked = editing.period?.status === 'ongoing';
    find('tags').value = (editing.tags || []).join('、');
    find('facts').replaceChildren();
    if (candidates) {
      find('editor-title').textContent = '核对 AI 提取的经历';
      for (const item of candidates) addFact(newFact({ kind: item.kind, text: item.text, scope: item.scope,
        provenance: 'document_extraction' }), { kind: 'document_excerpt', label: sourceLabel, excerpt: item.quote });
    } else if (editing.facts.length) {
      for (const fact of editing.facts) addFact(fact);
    } else addFact(newFact());
    find('title').focus();
    find('editor').scrollIntoView({ block: 'nearest' });
  }

  function dateValue(name) {
    const value = find(name).value.trim();
    if (!value) return null;
    if (!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value)) throw new Error('时间请使用 2025、2025-05 或 2025-05-01 的格式。');
    return { value, precision: { 4: 'year', 7: 'month', 10: 'day' }[value.length] };
  }

  function draftEntry() {
    const start = dateValue('start');
    const ongoing = find('ongoing').checked;
    const end = ongoing ? null : dateValue('end');
    const status = ongoing ? 'ongoing' : end ? 'ended' : 'unknown';
    const organization = find('organization').value.trim();
    const samePeriod = (editing.period?.start?.value || '') === (start?.value || '') &&
      (editing.period?.end?.value || '') === (end?.value || '') && editing.period?.status === status;
    const sources = [];
    const facts = [...find('facts').children].map(row => {
      const get = name => row.querySelector('[data-field="' + name + '"]').value.trim();
      const fact = { ...row.record, kind: get('kind'), text: get('text'), scope: get('scope') };
      if (get('source')) {
        const id = crypto.randomUUID();
        sources.push({ id, label: get('source'), kind: get('source-kind'), visibility: 'private',
          ...(get('quote') && { excerpt: get('quote') }) });
        fact.evidenceIds = [...fact.evidenceIds, id];
      }
      const values = [get('metric-name'), get('metric-value'), get('metric-unit')];
      if (values.some(Boolean)) {
        if (!values.every(Boolean)) throw new Error('填写量化结果时，请同时提供指标名称、数值和单位。');
        const next = { ...fact.metrics?.[0], name: values[0], value: values[1], unit: values[2] };
        if (get('metric-sample')) next.sample = get('metric-sample');
        else delete next.sample;
        fact.metrics = [next, ...fact.metrics?.slice(1) || []];
      } else delete fact.metrics;
      return fact;
    });
    return { evidence: sources, experience: { ...editing, facts, type: find('type').value, title: find('title').value.trim(),
      organization: organization || undefined,
      organizationFactIds: editing.organization === organization ? editing.organizationFactIds : undefined,
      period: { start, end, status, ...(samePeriod && editing.period.factIds && { factIds: editing.period.factIds }) },
      tags: [...new Set(find('tags').value.split(/[、,，]/).map(tag => tag.trim()).filter(Boolean))],
    } };
  }

  find('filter').innerHTML = '<option value="">全部类别</option>' + options(types);
  find('search').addEventListener('input', renderExperiences);
  find('filter').addEventListener('change', renderExperiences);
  find('tab').addEventListener('click', () => {
    if (window.OFFLINE) {
      resumeTab('career-profile');
      find('setup').hidden = true;
      find('library').hidden = true;
      find('status').textContent = '离线本地页面仅提供岗位浏览与收藏；经历事实库和项目资料库需要本地预览服务。请在仓库根目录运行 node scripts/preview-career-profile.mjs，然后访问 http://127.0.0.1:18777。';
      return;
    }
    resumeTab('career-profile');
    run('正在读取经历事实库…', async () => render(await api()));
  });
  find('migrate-preview').addEventListener('click', () => run('正在检查旧素材…', async () => {
    const includeDefaults = find('defaults').checked;
    migration = { ...await api('/migration/preview', { includeDefaults }), includeDefaults };
    find('migration-notes').innerHTML = '<p class="caption-2">保留 ' + migration.materials.length + ' 条旧素材和 ' +
      Object.keys(migration.selections).length + ' 组岗位选择。迁入内容待确认。</p>' +
      '<ul>' + migration.materials.map(item => '<li>' + escape(item.title) +
        (migration.ambiguous.includes(item.id) ? ' · 待细分类型' : '') +
        '<details><summary>查看旧素材原文</summary><p>' + escape(item.text) + '</p>' +
        (item.result ? '<p>' + escape(item.result) + '</p>' : '') +
        (migration.enriched[item.id] ? '<p>旧版页面补充 · ' + escape(migration.enriched[item.id]) + '</p>' : '') +
        '</details></li>').join('') + '</ul>';
    find('migrate').hidden = false;
    find('status').textContent = '请核对迁移预览。';
  }));
  find('migrate').addEventListener('click', () => run('正在建立事实库…', async () => {
    const { revision, token, includeDefaults } = migration;
    render(await api('/migration/commit', { revision, token, includeDefaults }), '经历事实库已建立。');
  }));
  find('defaults').addEventListener('change', () => { find('migrate').hidden = true; });
  find('add').addEventListener('click', () => edit());
  find('add-fact').addEventListener('click', () => addFact(newFact()));
  find('cancel-edit').addEventListener('click', () => { find('editor').hidden = true; });
  find('facts').addEventListener('click', event => {
    if (event.target.closest('[data-remove-fact]')) event.target.closest('.profile-edit-fact').remove();
  });
  find('editor').addEventListener('submit', event => {
    event.preventDefault();
    run('正在保存经历…', async () => {
      render(await api('/edit', { revision: state.revision, ...draftEntry() }), '已保存经历。可逐条核验事实。');
      find('editor').hidden = true;
    });
  });

  find('experiences').addEventListener('change', event => {
    if (!event.target.matches('[data-verify]')) return;
    const experience = event.target.closest('[data-experience]').dataset.experience;
    const { value: status, dataset: { verify: fact } } = event.target;
    renderExperiences();
    run('正在保存核验结果…', async () => render(await api('/review', { revision: state.revision, experience, fact, status }), '已更新核验状态。'));
  });
  find('experiences').addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const id = button.closest('[data-experience]').dataset.experience;
    const entry = state.profile.experiences.find(item => item.id === id);
    if (button.dataset.action === 'edit') edit(entry);
    else if (button.dataset.action === 'sources') {
      find('more').open = false;
      projects.open(entry.id);
    }
    else if (button.dataset.action === 'restore') {
      run('正在恢复经历…', async () => render(await api('/edit', {
        revision: state.revision, experience: { ...entry, state: 'active' },
      }), '经历已恢复。'));
    }
    else if (button.dataset.action === 'archive' && confirm('归档这段经历？引用关系仍会保留。')) {
      run('正在归档…', async () => render(await api('/archive', { id, revision: state.revision }), '经历已归档。'));
    } else if (button.dataset.action === 'interview' && confirm('允许 DeepSeek 根据当前经历提出补充问题？')) {
      run('正在生成访谈问题…', async () => {
        const { questions } = await api('/interview', { id, consent: true });
        const area = find('interview');
        area.hidden = false;
        area.innerHTML = '<section class="builder-group"><h3 class="title-3">' + escape(entry.title) + '</h3>' +
          '<ul>' + questions.map(question => '<li>' + escape(question) + '</li>').join('') + '</ul>' +
          '<button type="button" class="button-sm secondary">记录回答</button></section>';
        area.querySelector('button').onclick = () => { edit(entry); addFact(newFact()); };
        area.scrollIntoView({ block: 'nearest' });
        find('status').textContent = questions.length ? '补充问题已生成。回答可作为新的待确认事实。' : '本次没有提取到补充问题。';
      });
    }
  });
  find('input-note').addEventListener('change', event => run('正在读取笔记…', async () => {
    const file = event.target.files[0];
    if (!file) return;
    if (file.size > 65536) throw new Error('请选用 64 KiB 以内的文本笔记。');
    const text = await file.text();
    if (text.length > 16000) throw new Error('请先选取一段不超过 16,000 字的内容。');
    find('text').value = text;
    find('source').value = file.name.slice(0, 120);
    find('consent').checked = false;
    find('status').textContent = '已经读取。核对文字后可授权提取。';
  }));
  find('suggest').addEventListener('click', () => run('正在识别经历并核对原文引用…', async () => {
    const result = await api('/suggest', { text: find('text').value, label: find('source').value, consent: find('consent').checked });
    collected = result.suggestions;
    sourceLabel = result.source;
    find('candidates').innerHTML = collected.map((item, index) => '<div class="resume-actions"><button type="button" class="button-sm secondary" data-candidate="' +
      index + '">' + escape(item.title) + ' · 核对 ' + item.facts.length + ' 条事实</button></div>').join('');
    find('status').textContent = collected.length ? '已提取候选内容，选择后核对并保存。' : '没有找到能在原文中定位的候选事实。';
  }));
  find('candidates').addEventListener('click', event => {
    const button = event.target.closest('[data-candidate]');
    if (!button) return;
    const { title, type, facts } = collected[Number(button.dataset.candidate)];
    edit({ id: crypto.randomUUID(), type, title, state: 'active', facts: [] }, facts);
  });
  find('import-file').addEventListener('change', () => { find('import').hidden = true; });
  find('import-preview').addEventListener('click', () => run('正在核对导入文件…', async () => {
    const file = find('import-file').files[0];
    if (!file || file.size > 1048576 || !/\.(json|md)$/i.test(file.name)) throw new Error('请选择 1 MiB 以内的 JSON 或 Markdown 文件。');
    importing = { text: await file.text(), format: /\.md$/i.test(file.name) ? 'markdown' : 'json', revision: state.revision };
    const preview = await api('/import/preview', importing);
    importing.token = preview.token;
    find('import').hidden = Boolean(preview.conflicts.length);
    find('import-notes').innerHTML = '<p class="caption-2">新增 ' + preview.created.length + '、相同 ' +
      preview.unchanged + '、冲突 ' + preview.conflicts.length + '。新增事实需要重新核验。</p><ul>' +
      [...preview.created, ...preview.conflicts].map(text => '<li>' + escape(text) + '</li>').join('') + '</ul>';
    find('status').textContent = preview.conflicts.length ? '存在同 ID 的不同内容，先在原资料里核对。' : '请核对导入预览。';
  }));
  find('import').addEventListener('click', () => run('正在导入经历…', async () => {
    render(await api('/import/commit', importing), '导入已完成。');
    find('import').hidden = true;
  }));

  document.addEventListener('career:resume-synced', () => {
    if (!panel.hidden) run('正在读取最新项目资料…', async () => render(await api()));
  });
  find('resume-review-list').addEventListener('click', event => {
    const button = event.target.closest('[data-review]');
    if (!button) return;
    run('正在保存项目复核…', async () => {
      const row = button.closest('[data-resume-project]');
      const form = new FormData();
      form.set('action', 'resolve-resume-project');
      form.set('revision', state.revision);
      form.set('projectKey', row.dataset.resumeProject);
      form.set('decision', button.dataset.review);
      form.set('target', row.querySelector('select').value);
      resumeRecord = await resumeRequest(form);
      renderResumeBasics();
      renderMaterials();
      render(await api(), '项目复核已保存。');
    });
  });

  function backupOperation(path, data, busyMessage, completed) {
    const message = find('backup-message');
    run(busyMessage, async () => {
      message.textContent = busyMessage;
      message.classList.remove('error');
      try {
        const updated = await api('/backup/' + path, { ...data, revision: state.revision });
        editing = null;
        collected = [];
        importing = null;
        find('editor').hidden = true;
        find('candidates').replaceChildren();
        find('interview').hidden = true;
        find('import').hidden = true;
        render(updated, completed);
        message.textContent = completed;
        document.dispatchEvent(new Event('career:profile-replaced'));
      } catch (error) {
        message.textContent = error.message;
        message.classList.add('error');
        throw error;
      }
    });
  }

  find('reset').addEventListener('click', () => {
    if (!confirm('备份后清空当前经历事实库？你可以在此恢复备份，上传的原件会随项目一同找回。')) return;
    backupOperation('reset', { confirm: true }, '正在创建备份…', '当前库已清空。备份与原件已保留。');
  });
  find('restore').addEventListener('click', () => {
    if (!confirm('恢复选中的经历事实库备份？')) return;
    backupOperation('restore', { id: find('backup').value }, '正在恢复事实库…', '已恢复选中的备份。');
  });
})();
