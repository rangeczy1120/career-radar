(() => {
  const dialog = $('resume-builder');
  const route = '/api/resume-builder';
  const jobInput = $('builder-job');
  const templateInput = $('builder-template');
  const preview = $('builder-preview');
  const layout = $('builder-layout');
  const keyInput = $('builder-key');
  const choose = id => [...$(id).querySelectorAll('input:checked')].map(input => input.value);
  let library;
  let templates = [];
  let deepseek = { canSave: false, source: null };
  let busy = false;
  let generatedItems = [];
  let draftProfileRevision;
  let draftBasicsRevision;
  let preferredProject;

  function status(message, error = false) {
    const notice = $('builder-status');
    notice.textContent = message;
    notice.classList.toggle('error', error);
  }

  function controls() {
    $('builder-fields').disabled = busy || !library;
    $('builder-preview-fields').disabled = busy;
    $('builder-close').disabled = busy;
  }

  async function api(path, input, request) {
    const options = request || (input && {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(input),
    });
    const response = await fetch(route + path, options);
    if (!response.ok) {
      let error;
      try { error = (await response.json()).error; } catch {}
      throw new Error(error || '简历生成器暂不可用，请稍后重试。');
    }
    return response;
  }

  async function run(message, operation) {
    if (busy) return;
    busy = true;
    controls();
    status(message);
    try { await operation(); }
    catch (error) { status(error.message || '操作暂时失败。', true); }
    finally {
      busy = false;
      controls();
    }
  }

  function checkbox(value, line, caption, checked) {
    return '<label class="builder-choice"><input type="checkbox" value="' + escape(value) + '"' +
      (checked ? ' checked' : '') + '><span>' + escape(line) +
      (caption ? '<small>' + escape(caption) + '</small>' : '') + '</span></label>';
  }

  function previewFields(fields) {
    preview.querySelectorAll('[data-builder-field]').forEach(label => {
      label.hidden = !fields.includes(label.dataset.builderField);
    });
  }

  function resetDraft() {
    preview.hidden = true;
    layout.replaceChildren();
    generatedItems = [];
    draftProfileRevision = undefined;
    draftBasicsRevision = undefined;
    $('builder-fact-review').hidden = true;
    $('builder-fact-reviewed').checked = false;
  }

  function showDeepSeek(settings) {
    deepseek = settings;
    const personal = settings.source === 'personal';
    $('builder-key-state').textContent = personal ? '· 已保存' : settings.source === 'site' ? '· 站点已配置' : '· 未配置';
    $('builder-key-field').hidden = !settings.canSave;
    $('builder-key-remove').hidden = !personal;
    $('builder-key-save').textContent = personal ? '验证并更换密钥' : '验证并保存';
    $('builder-key-note').textContent = personal
      ? '密钥已加密保存在你的账号下，生成时会自动使用。'
      : settings.source === 'site'
        ? '生成时会自动使用站点密钥。保存个人密钥后，将优先使用个人密钥。'
        : settings.canSave ? '验证并保存一次，即可在登录同一账号时自动使用。' : '密钥设置暂不可用。';
  }

  function templateChanged() {
    const picked = templates.find(template => template.id === templateInput.value);
    const isBuiltin = !picked || picked.builtin === true;
    $('builder-remove').hidden = isBuiltin;
    const sampleLink = document.querySelector('a[href^="/api/resume-builder/sample"]');
    if (sampleLink) {
      sampleLink.href = '/api/resume-builder/sample?template=' + encodeURIComponent(picked?.id || 'standard');
    }
    resetDraft();
  }

  function renderTemplates(items, selection = 'standard') {
    templates = items;
    templateInput.replaceChildren(...items.map(item => new Option(item.name, item.id)));
    templateInput.value = selection;
    templateChanged();
  }

  function currentJob() {
    return state.feed.jobs.find(job => job.id === jobInput.value);
  }

  function alternatives(job, item) {
    const context = (job.title + ' ' + job.tracks.join(' ')).toLowerCase();
    return item.tags.toLowerCase().split(/[、,，\n；;]+/).some(tag => tag.trim().length >= 2 && context.includes(tag.trim()));
  }

  function countMaterials() {
    $('builder-count').textContent = '已选 ' + choose('builder-materials').length + ' / 12';
  }

  function showJob() {
    const job = currentJob();
    if (!job) return;
    const notes = job.detail?.rewrite?.length ? job.detail.rewrite : [job.resume];
    const counts = library.confirmedFactCounts;
    const projectIds = new Set(library.projectBriefIds || []);
    const usable = library.materials.filter(item => !counts || counts[item.id] > 0 || projectIds.has(item.id));
    const eligibleIds = new Set(usable.map(item => item.id));
    const saved = new Set([...new Set([preferredProject, ...(library.selections[job.id] || [])])].filter(id => eligibleIds.has(id)).slice(0, 12));
    const records = usable.map(item => ({ item, relevant: alternatives(job, item) }));
    records.sort((a, b) => Number(saved.has(b.item.id)) - Number(saved.has(a.item.id)) || Number(b.relevant) - Number(a.relevant));
    if (!saved.size && records.length) {
      for (const entry of records.slice(0, 4)) saved.add(entry.item.id);
    }
    const jdGroups = [
      ['岗位职责', job.detail?.duties],
      ['任职要求', job.detail?.requirements],
      ['优先条件', job.detail?.extras],
      ['工作及投递条件', job.detail?.conditions],
      ['已收录的岗位信息', job.jd],
      ['资格说明', [job.requirement]],
    ];
    $('builder-jd-note').textContent = job.detail?.duties?.length
      ? 'DeepSeek 会先读本站已收录的岗位职责和要求，再用素材里的证据改写经历。'
      : '本岗位暂只有公开摘要。DeepSeek 会根据已收录的内容和所选素材改写经历。';
    $('builder-jd').innerHTML = jdGroups.filter(([, lines]) => lines?.some(Boolean))
      .map(([title, lines]) => '<p class="title-4">' + escape(title) + '</p>' + listItems(lines.filter(Boolean))).join('');
    $('builder-tips').innerHTML = notes.map((note, index) => checkbox(String(index), note, '', false)).join('');
    $('builder-materials').innerHTML = records.map(({ item, relevant }) => checkbox(
      item.id, item.title, [item.category, projectIds.has(item.id) ? '项目简介与原文' : counts ? counts[item.id] + ' 条历史素材' : '', relevant ? '方向相关' : ''].filter(Boolean).join(' · '), saved.has(item.id)
    )).join('') || '<p class="caption-2 muted">' + (counts ? '先在「项目资料库」添加资料或填写项目简介。' : '先在「我的简历」的素材库中添加经历。') + '</p>';
    $('builder-target').value = (job.company + '  /  ' + job.title).slice(0, 220);
    resetDraft();
    countMaterials();
  }

  async function open(jobId, projectId) {
    if (state.offline) {
      dialog.showModal();
      status('离线本地页面仅提供岗位浏览与收藏；简历生成需要本地预览服务。请在仓库根目录运行 node scripts/preview-career-profile.mjs，然后访问 http://127.0.0.1:18777。', true);
      return;
    }
    if (dialog.open || busy) return;
    library = null;
    preferredProject = projectId;
    resetDraft();
    keyInput.value = '';
    $('builder-file').value = '';
    $('builder-deepseek').open = false;
    dialog.showModal();
    await run('正在读取岗位、模板和素材…', async () => {
      const [data, record] = await Promise.all([api('').then(response => response.json()), resumeRequest()]);
      library = record;
      $('builder-name').value = record.basics?.name || '';
      $('builder-contact').value = record.basics?.contact || '';
      const basics = record.basics || {};
      const defaults = [[basics.name, '姓名'], [basics.contact, '联系方式'], [basics.education?.length, '教育背景'],
        [basics.campus?.length, '学工／校园活动'], [basics.skills?.length, '技能与证书']];
      const labels = defaults.filter(([value]) => value).map(([, label]) => label);
      $('builder-basics-note').textContent = labels.length ? '自动带入：' + labels.join('、') : '';
      $('builder-basics-note').hidden = !labels.length;
      showDeepSeek(data.deepseek);
      const jobs = state.feed.jobs.slice().sort((a, b) => score(b) - score(a));
      jobInput.replaceChildren(...jobs.map(job =>
        new Option('匹配 ' + score(job) + ' 分 · ' + job.company + ' / ' + job.title, job.id)));
      jobInput.value = jobs.some(job => job.id === jobId) ? jobId : jobs[0]?.id || '';
      renderTemplates(data.templates, data.templates.at(-1)?.id);
      showJob();
      status('请选择模板和要写进简历的素材。');
    });
  }

  $('profile-builder').addEventListener('click', () => {
    $('profile').close();
    open(state.selected);
  });
  document.addEventListener('career:use-project', event => {
    $('profile').close();
    open(state.selected, event.detail);
  });
  $('detail').addEventListener('click', event => {
    if (event.target.closest('[data-build-resume]')) open(state.selected);
  });
  $('builder-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  dialog.addEventListener('close', () => { keyInput.value = ''; });
  $('builder-key-save').addEventListener('click', () => {
    const key = keyInput.value.trim();
    if (!key) {
      keyInput.focus();
      status('请输入 DeepSeek API Key。', true);
      return;
    }
    run('正在向 DeepSeek 验证密钥…', async () => {
      const result = await (await api('/settings/deepseek', { key })).json();
      keyInput.value = '';
      showDeepSeek(result.deepseek);
      status(result.balanceAvailable
        ? 'DeepSeek 密钥已保存，可以生成简历。'
        : 'DeepSeek 密钥已保存。账户余额不足，充值后可生成。');
    });
  });
  $('builder-key-remove').addEventListener('click', () => {
    if (!confirm('移除此账号保存的 DeepSeek API Key？')) return;
    run('正在移除 DeepSeek 密钥…', async () => {
      const result = await (await api('/settings/deepseek', { key: null })).json();
      keyInput.value = '';
      showDeepSeek(result.deepseek);
      status('已移除个人 DeepSeek 密钥。');
    });
  });
  jobInput.addEventListener('change', showJob);
  templateInput.addEventListener('change', templateChanged);
  $('builder-materials').addEventListener('change', event => {
    if (choose('builder-materials').length > 12) {
      event.target.checked = false;
      status('最多选择 12 条素材。', true);
    }
    countMaterials();
  });

  $('builder-upload').addEventListener('click', () => {
    const input = $('builder-file');
    const file = input.files[0];
    if (!file || !/\.docx$/i.test(file.name) || file.size > 2 * 1024 * 1024) {
      status('请选择 2 MB 以内的 .docx 模板。', true);
      return;
    }
    run('正在检查并保存模板…', async () => {
      const suffix = '/upload?name=' + encodeURIComponent(file.name);
      const data = await (await api(suffix, null, { method: 'POST', body: file })).json();
      renderTemplates(data.templates, data.selected);
      input.value = '';
      status('模板已保存并选中。');
    });
  });
  $('builder-remove').addEventListener('click', () => {
    const choice = templates.find(template => template.id === templateInput.value);
    if (!choice || !confirm('移除模板「' + choice.name + '」？')) return;
    run('正在移除模板…', async () => {
      const data = await (await api('/remove', { template: choice.id })).json();
      renderTemplates(data.templates);
      status('模板已移除，已切回内置模板。');
    });
  });

  function pointHtml(point) {
    const { keyword, text } = splitResumePoint(point);
    return '<li>' + (keyword ? '<strong>' + escape(keyword) + '：</strong>' : '') + escape(text) + '</li>';
  }

  function showDraft(result) {
    generatedItems = result.sections.flatMap(section => section.items);
    draftProfileRevision = result.profileRevision;
    draftBasicsRevision = result.basicsRevision;
    $('builder-fact-review').hidden = draftProfileRevision === undefined;
    $('builder-fact-reviewed').checked = false;
    const names = { name: '姓名', contact: '联系方式', target: '目标岗位' };
    previewFields(result.fields.map(field => names[field] || field));
    let index = 0;
    layout.innerHTML = result.sections.map(({ title, items }) =>
      '<section class="draft-section"><h4 class="title-3">' + escape(title) + '</h4>' +
      items.map(item => {
        const metadata = [item.role, item.period].filter(Boolean).join(' · ');
        return '<article class="draft-item" data-item="' + index++ + '">' +
          '<div class="draft-item-head"><h5 class="title-4" data-draft-title>' + escape(item.title) + '</h5>' +
          '<span class="caption-2 muted" data-draft-metadata>' + escape(metadata) + '</span></div>' +
          '<ul data-draft-points>' + item.bullets.map(pointHtml).join('') + '</ul>' +
          (item.citations ? '<details><summary class="button-sm">查看改写参考的资料</summary><ol>' +
            item.citations.map(group => '<li>' + group.map(ref => (ref.label ? '<strong>' + escape(ref.label) + '</strong> ' : '') + escape(ref.text)).join(' · ') + '</li>').join('') +
            '</ol></details>' : '') +
          (item.thin ? '<p class="caption-2 muted">这条素材记录较简略，补充具体分工或产出后可重新生成。</p>' : '') +
          '<details class="draft-edit"><summary class="button-sm">编辑这段</summary>' +
          '<label>经历标题<input data-edit-title maxlength="120" value="' + escape(item.title) + '"></label>' +
          (item.role ? '<label>分工<input data-edit-role maxlength="50" value="' + escape(item.role) + '"></label>' : '') +
          (item.period ? '<label>时间<input data-edit-period maxlength="50" value="' + escape(item.period) + '"></label>' : '') +
          '<label>经历正文 · 每行一个要点<textarea data-edit-points rows="5" maxlength="3600">' +
          escape(item.bullets.join('\n')) + '</textarea></label></details></article>';
      }).join('') + '</section>'
    ).join('');
    preview.hidden = false;
    const focus = result.focus || [];
    $('builder-focus').open = false;
    $('builder-focus').hidden = !focus.length;
    $('builder-focus-items').innerHTML = focus.map(item =>
      '<li><strong>' + escape(item.keyword) + '：</strong>' + escape(item.task) + '</li>').join('');
    const missing = result.missing || [];
    const draftNote = missing.length
      ? '本次未生成 ' + missing.length + ' 条素材（' + missing.join('、') + '）。已生成的经历可以编辑和下载。'
      : '经历已按岗位整理，每条要点的开头是能力或动作关键词。';
    const omitted = result.omittedPoints || 0;
    const ranked = result.sections.some(section => ['项目经历', '比赛经历'].includes(section.title));
    const orderNote = ranked ? ' 项目经历在比赛经历之前。各栏按岗位匹配度和可核对成果排序。' : '';
    $('builder-draft-note').textContent = draftNote + orderNote +
      (omitted ? ' 有 ' + omitted + ' 个要点未通过资料校验，已从草稿中移除。' : '');
    status(missing.length || omitted ? '已保留能够核对的经历初稿。' : 'DeepSeek 已写好岗位定制稿。');
    preview.scrollIntoView({ block: 'nearest' });
  }

  layout.addEventListener('input', event => {
    const row = event.target.closest('[data-item]');
    if (!row) return;
    const item = generatedItems[Number(row.dataset.item)];
    $('builder-fact-reviewed').checked = false;
    item.title = row.querySelector('[data-edit-title]').value.trim();
    item.role = row.querySelector('[data-edit-role]')?.value.trim() || '';
    item.period = row.querySelector('[data-edit-period]')?.value.trim() || '';
    item.bullets = row.querySelector('[data-edit-points]').value.split('\n').map(line => line.trim()).filter(Boolean);
    row.querySelector('[data-draft-title]').textContent = item.title;
    row.querySelector('[data-draft-metadata]').textContent = [item.role, item.period].filter(Boolean).join(' · ');
    row.querySelector('[data-draft-points]').innerHTML = item.bullets.map(pointHtml).join('');
  });

  function generate() {
    const materials = choose('builder-materials');
    if (!jobInput.value || !materials.length) {
      status('请选择岗位，并勾选要使用的素材。', true);
      return;
    }
    if (!deepseek.source) {
      $('builder-deepseek').open = true;
      if (deepseek.canSave) keyInput.focus();
      status(deepseek.canSave ? '请先验证并保存 DeepSeek API Key。' : 'DeepSeek 设置暂不可用。', true);
      return;
    }
    run('DeepSeek 正在分析 JD，并按岗位重点改写经历…', async () => {
      const response = await api('/draft', {
        job: jobInput.value, template: templateInput.value, materials, mode: 'deepseek',
        suggestions: choose('builder-tips').map(Number),
      });
      showDraft(await response.json());
    });
  }
  $('builder-ai').addEventListener('click', generate);
  preview.addEventListener('submit', event => {
    event.preventDefault();
    if (!generatedItems.length) {
      status('还没有可下载的投递草稿，请先点「用 DeepSeek 生成简历」。', true);
      return;
    }
    if (draftProfileRevision !== undefined && !$('builder-fact-reviewed').checked) {
      status('请先核对这一份投递草稿。', true);
      $('builder-fact-reviewed').focus();
      return;
    }
    run('正在导出 Word 简历…', async () => {
      const response = await api('/export', {
        template: templateInput.value, name: $('builder-name').value,
        contact: $('builder-contact').value, target: $('builder-target').value, items: generatedItems,
        ...(draftBasicsRevision !== undefined && { basicsRevision: draftBasicsRevision }),
        ...(draftProfileRevision !== undefined && { profileRevision: draftProfileRevision, factReviewAccepted: true }),
      });
      const href = URL.createObjectURL(await response.blob());
      const encoded = response.headers.get('content-disposition')?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const anchor = document.createElement('a');
      anchor.href = href;
      anchor.download = encoded ? decodeURIComponent(encoded) : '投递简历.docx';
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(href), 30_000);
      status('Word 简历已生成并开始下载。');
    });
  });
})();
