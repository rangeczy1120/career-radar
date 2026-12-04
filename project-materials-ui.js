function bindProjectSources({ api, render }) {
  const find = name => $('project-materials-' + name);
  const panel = $('project-materials');
  const reader = find('reader');
  const renameForm = find('rename-form');
  const renameInput = find('rename-input');
  const labels = { overview: '项目背景', contribution: '我的工作', methods: '技术与方法', outcomes: '成果与交付', notes: '我的补充' };
  let state;
  let project = '';
  let sources = [];
  let busy = false;
  let previewButton = null;

  function status(message, failed = false, target = 'status') {
    find(target).textContent = message;
    find(target).classList.toggle('error', failed);
  }

  const route = (id = '') => '/project-sources?project=' + encodeURIComponent(project) + (id ? '&source=' + encodeURIComponent(id) : '');
  const current = () => state?.profile.experiences.find(item => item.id === project);

  function showView(name) {
    if (name !== 'originals') closeSource();
    if (name !== 'originals') closeSource();
    panel.querySelectorAll('[data-project-pane]').forEach(section => { section.hidden = section.dataset.projectPane !== name; });
    panel.querySelectorAll('[data-project-view]').forEach(button => { button.setAttribute('aria-pressed', String(button.dataset.projectView === name)); });
  }

  function markProject() {
    find('project').value = project;
    find('current').textContent = current()?.title || '';
    for (const button of find('index').querySelectorAll('[data-project-id]')) {
      button.setAttribute('aria-pressed', String(button.dataset.projectId === project));
    }
  }

  function markFileCount() {
    find('file-count').textContent = sources.length + ' 份原始资料';
  }

  function showRename(open) {
    renameForm.hidden = !open;
    find('rename').setAttribute('aria-expanded', String(open));
    if (open) {
      renameInput.value = current().title;
      renameInput.focus();
      renameInput.select();
    }
  }

  async function run(message, task, target = 'status') {
    if (busy) return;
    busy = true;
    panel.setAttribute('aria-busy', 'true');
    find('create').inert = true;
    find('project').disabled = true;
    find('content').inert = true;
    status(message, false, target);
    try { await task(); } catch (error) { status(error.message || '操作失败，请重试。', true, target); }
    finally {
      busy = false;
      panel.removeAttribute('aria-busy');
      find('create').inert = false;
      find('project').disabled = false;
      find('content').inert = false;
    }
  }

  function showBrief() {
    const item = current();
    if (!item) return;
    const brief = item.brief || {};
    const sections = Object.entries(labels).filter(([key]) => brief[key]);
    const hasLegacy = item.facts.some(fact => ['user_confirmed', 'evidence_checked'].includes(fact.verification.status));
    find('use').disabled = !sections.length && !hasLegacy;
    find('rebuild').disabled = !sources.some(source => Number(source.sections) > 0);
    find('brief-status').textContent = sections.length ? '生成简历时会使用这份简介及与目标岗位相关的原文。' :
      '上传资料后会自动整理。也可以直接填写简介。';
    find('brief').innerHTML = sections.length ? sections.map(([key, label]) =>
      '<div><dt>' + escape(label) + '</dt><dd>' + escape(brief[key]) + '</dd></div>').join('') : '';
  }

  function sync(updated) {
    state = updated;
    const projects = state.profile.experiences.filter(item => ['project', 'competition'].includes(item.type) && item.state === 'active');
    const select = find('project');
    const kind = item => item.type === 'competition' ? '比赛' : '项目';
    select.replaceChildren(new Option('选择项目或比赛', ''), ...projects.map(item => new Option(kind(item) + ' · ' + item.title, item.id)));
    find('count').textContent = String(projects.length);
    find('index').innerHTML = projects.length ? projects.map(item =>
      '<button type="button" class="project-index-item" data-project-id="' + escape(item.id) + '" aria-pressed="false">' +
      '<span>' + escape(item.title) + '</span><small>' + kind(item) + ' · ' + (item.brief && Object.keys(labels).some(key => item.brief[key]) ? '已有简介' : '待整理') +
      '</small></button>').join('') : '<p class="caption-2 muted">暂无项目</p>';
    if (project && !projects.some(item => item.id === project)) {
      project = '';
      sources = [];
      closeSource();
      showRename(false);
      find('content').hidden = true;
      status('请选择或创建项目。');
    }
    markProject();
    markFileCount();
    showBrief();
  }

  async function loadSources() {
    ({ sources } = await api(route()));
    const read = new Set(current().brief?.sourceIds || []);
    closeSource();
    markFileCount();
    find('list').innerHTML = sources.length ? sources.map(item =>
      '<article class="project-source"><div class="project-materials-source-row"><div class="project-source-info">' +
      '<span class="project-source-format">' + escape(item.format?.toUpperCase()) + '</span><div><strong>' + escape(item.name) + '</strong>' +
      '<p class="caption-2 muted">' + (read.has(item.id) ? '已整理' : Number(item.sections) ? '可整理' : '仅保留原件') + '</p></div></div>' +
      '<div class="resume-actions"><button type="button" class="button-sm secondary" data-source="' + escape(item.id) +
      '" aria-controls="project-materials-reader" aria-expanded="false">查看原文</button>' +
      '<a class="button-sm secondary" href="' + escape('/api/career-profile' + route(item.id) + '&download=1') + '">下载原件</a></div></div></article>').join('') :
      '<p class="caption-2 muted">这个项目还没有保存资料。</p>';
    showBrief();
  }

  function closeSource(restoreFocus = false) {
    if (!previewButton) return;
    const button = previewButton;
    previewButton = null;
    button.setAttribute('aria-expanded', 'false');
    button.textContent = '查看原文';
    if (restoreFocus) button.focus({ preventScroll: true });
    reader.hidden = true;
    find('reader-home').append(reader);
    find('passages').replaceChildren();
  }

  async function readSource(button) {
    const { source } = await api(route(button.dataset.source));
    closeSource();
    previewButton = button;
    button.setAttribute('aria-expanded', 'true');
    button.textContent = '收起原文';
    button.closest('.project-source').append(reader);
    find('source-name').textContent = source.name + ' · 原文';
    const empty = source.format === 'pdf' ? '这份 PDF 没有可预览的文字。扫描页可以先做文字识别，再上传可读版本。' :
      '这份文件暂时没有可预览的文字，可以下载原件查看。';
    find('passages').innerHTML = source.sections.length ? source.sections.map(part =>
      '<details><summary>' + escape(part.label) + '</summary><pre>' + escape(part.text) + '</pre></details>').join('') :
      '<p class="caption-2 muted">' + empty + '</p>';
    if (source.sections.length === 1) find('passages').querySelector('details').open = true;
    reader.hidden = false;
  }

  async function select(id) {
    const changed = id !== project;
    project = id;
    markProject();
    find('content').hidden = !id;
    if (changed) {
      sources = [];
      closeSource();
      showRename(false);
      markFileCount();
      find('editor').hidden = true;
      find('list').replaceChildren();
      find('repo').value = '';
      find('path').value = '';
      find('files').value = '';
      status('私有仓库的资料可以下载后从上方上传。', false, 'github-status');
      showView('originals');
    }
    if (id) {
      await loadSources();
      if (changed) find('add-files').open = !sources.length;
    }
    status(id ? '' : '请选择或创建项目。');
  }

  async function summarize(ids, target = 'status') {
    for (let index = 0; index < ids.length; index += 12) {
      status('原件已保存，DeepSeek 正在更新项目简介…', false, target);
      const updated = await api('/project-sources/brief/auto', { project, sourceIds: ids.slice(index, index + 12),
        revision: state.revision, authorized: true });
      render(updated, '项目简介已更新。');
    }
    await loadSources();
  }

  const open = id => run('正在读取项目…', () => select(id));
  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-project-view]');
    if (button && !busy) showView(button.dataset.projectView);
  });
  find('project').addEventListener('change', () => open(find('project').value));
  find('index').addEventListener('click', event => {
    const button = event.target.closest('[data-project-id]');
    if (button && button.dataset.projectId !== project) open(button.dataset.projectId);
  });
  find('rename').addEventListener('click', () => showRename(renameForm.hidden));
  find('rename-cancel').addEventListener('click', () => {
    showRename(false);
    find('rename').focus();
  });
  renameForm.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    find('rename-cancel').click();
  });
  renameForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || !current()) return;
    await run('正在保存名称…', async () => {
      const title = renameInput.value.trim();
      const item = current();
      if (!title) throw new Error('请输入新名称。');
      if (title !== item.title) {
        render(await api('/edit', { revision: state.revision, experience: { ...item, title } }));
      }
      showRename(false);
      status('名称已保存。');
    });
    (renameForm.hidden ? find('rename') : renameInput).focus({ preventScroll: true });
  });
  find('create').addEventListener('submit', event => {
    event.preventDefault();
    run('正在创建项目…', async () => {
      const title = find('name').value.trim();
      if (!title) throw new Error('请输入项目名称。');
      const id = crypto.randomUUID();
      const type = find('kind').value;
      render(await api('/edit', { revision: state.revision, experience: { id, title, type, state: 'active', facts: [] } }), '资料已创建。');
      find('name').value = '';
      find('add').open = false;
      await select(id);
    });
  });

  find('upload').addEventListener('submit', event => {
    event.preventDefault();
    run('正在保存原始资料…', async () => {
      const failures = [];
      const unreadable = [];
      const pending = new Set();
      const read = new Set(current().brief?.sourceIds || []);
      let saved = 0;
      let existing = 0;
      for (const file of find('files').files) {
        try {
          if (!file.size || file.size > 8 * 1024 * 1024) throw new Error('单个文件须大于 0 B 且不超过 8 MiB。');
          let sections = [];
          try { sections = await ProjectMaterials.readMaterials(file); }
          catch { unreadable.push(file.name); }
          const body = new FormData();
          body.set('file', file);
          body.set('sections', JSON.stringify(sections));
          const response = await fetch('/api/career-profile/project-sources/upload?project=' + encodeURIComponent(project), { method: 'POST', body });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || '保存失败。');
          if (result.existing) existing++;
          else saved++;
          if (result.source.sections.length && !read.has(result.source.id)) pending.add(result.source.id);
        } catch (error) { failures.push(file.name + '：' + error.message); }
      }
      find('files').value = '';
      await loadSources();
      if ((saved || existing) && !failures.length) find('add-files').open = false;
      const summary = '保存 ' + saved + ' 份原件' + (existing ? '，复用 ' + existing + ' 份已有文件' : '') + '。';
      const parsing = unreadable.length ? '未能读取文字的文件可在原始资料中下载。' : '';
      if (pending.size) {
        try { await summarize([...pending]); }
        catch (error) { throw new Error(summary + '简介暂未完成更新。' + error.message + (failures.length ? ' ' + failures.join('；') : '')); }
      }
      status(summary + (pending.size ? '项目简介已更新。' : '') + parsing + (failures.length ? ' ' + failures.join('；') : ''), Boolean(failures.length));
    });
  });

  find('github').addEventListener('submit', event => {
    event.preventDefault();
    run('正在读取公开 GitHub 文件…', async () => {
      const repository = find('repo').value;
      const path = find('path').value;
      let result;
      try { result = await api('/project-sources/github', { project, repository, path }); }
      catch (error) {
        if (error.status !== 502 && error.status !== 429) throw error;
        const snapshot = await ProjectMaterials.readPublicGithub(repository, path);
        result = await api('/project-sources/github-copy', { project, snapshot });
      }
      await loadSources();
      const { source } = result;
      const pending = source.sections.length && !current().brief?.sourceIds.includes(source.id);
      if (pending) {
        try { await summarize([source.id], 'github-status'); }
        catch (error) { throw new Error('仓库文件已保存。简介暂未完成更新。' + error.message); }
      }
      status('已保存 ' + source.name + (pending ? '，项目简介已更新。' : '。'), false, 'github-status');
    }, 'github-status');
  });

  find('list').addEventListener('click', async event => {
    const button = event.target.closest('[data-source]');
    if (!button || busy) return;
    if (button === previewButton) {
      closeSource();
      return;
    }
    await run('正在读取原文…', async () => {
      await readSource(button);
      status('');
    });
    if (button.isConnected) button.focus({ preventScroll: true });
  });
  find('close-reader').addEventListener('click', () => closeSource(true));
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !previewButton || (!reader.contains(event.target) && event.target !== previewButton)) return;
    event.preventDefault();
    closeSource(true);
  });
  find('rebuild').addEventListener('click', () => run('正在更新项目简介…', async () => {
    const read = new Set(current().brief?.sourceIds || []);
    const ids = sources.filter(source => Number(source.sections) > 0).map(source => source.id);
    const newIds = ids.filter(id => !read.has(id));
    await summarize(newIds.length ? newIds : ids.slice(0, 12));
    status('项目简介已更新，可以直接用于简历。');
  }));
  find('edit').addEventListener('click', () => {
    const brief = current()?.brief || {};
    const editor = find('editor');
    for (const key of Object.keys(labels)) editor.elements.namedItem(key).value = brief[key] || '';
    editor.hidden = false;
    editor.elements.namedItem('overview').focus();
  });
  find('cancel').addEventListener('click', () => { find('editor').hidden = true; });
  find('editor').addEventListener('submit', event => {
    event.preventDefault();
    run('正在保存简介…', async () => {
      const brief = Object.fromEntries(new FormData(find('editor')));
      render(await api('/project-sources/brief/edit', { project, brief, revision: state.revision }), '项目简介已保存。');
      find('editor').hidden = true;
      status('项目简介已保存。');
    });
  });
  find('use').addEventListener('click', () => document.dispatchEvent(new CustomEvent('career:use-project', { detail: project })));
  find('export').addEventListener('click', () => run('正在打包项目笔记…', async () => {
    const entry = current();
    const output = ProjectMaterials.exportProject(entry, state.profile.evidence, sources);
    const url = URL.createObjectURL(new Blob([output], { type: 'application/zip' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = entry.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_') + ' · 项目笔记.zip';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    status('已导出项目笔记与 JSON。');
  }));
  return { sync, open };
}
