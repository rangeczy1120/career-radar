(() => {
  const dialog = $('resume-builder');
  const route = '/api/resume-builder';
  const jobInput = $('builder-job');
  const templateInput = $('builder-template');
  const preview = $('builder-preview');
  const bodyInput = $('builder-body');
  const layout = $('builder-layout');
  const keyInput = $('builder-key');
  const choose = id => [...$(id).querySelectorAll('input:checked')].map(input => input.value);
  let library;
  let templates = [];
  let deepseek = { canSave: false, source: null };
  let busy = false;
  let generatedMode;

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
    bodyInput.value = '';
    layout.replaceChildren();
    generatedMode = null;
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
    $('builder-remove').hidden = !picked || picked.id === 'standard';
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
    const saved = new Set((library.selections[job.id] || []).slice(0, 12));
    const records = library.materials.map(item => ({ item, relevant: alternatives(job, item) }));
    records.sort((a, b) => Number(saved.has(b.item.id)) - Number(saved.has(a.item.id)) || Number(b.relevant) - Number(a.relevant));
    $('builder-tips').innerHTML = notes.map((note, index) => checkbox(String(index), note, '', true)).join('');
    $('builder-materials').innerHTML = records.map(({ item, relevant }) => checkbox(
      item.id, item.title, [item.category, relevant ? '方向相关' : ''].filter(Boolean).join(' · '), saved.has(item.id)
    )).join('') || '<p class="caption-2 muted">先在「我的简历」的素材库中添加经历。</p>';
    $('builder-target').value = (job.company + '  /  ' + job.title).slice(0, 220);
    resetDraft();
    countMaterials();
  }

  async function open(jobId) {
    if (state.offline || dialog.open || busy) return;
    library = null;
    resetDraft();
    keyInput.value = '';
    $('builder-file').value = '';
    $('builder-deepseek').open = false;
    dialog.showModal();
    await run('正在读取岗位、模板和素材…', async () => {
      const [data, record] = await Promise.all([api('').then(response => response.json()), resumeRequest()]);
      library = record;
      showDeepSeek(data.deepseek);
      const jobs = state.feed.jobs;
      jobInput.replaceChildren(...jobs.map(job => new Option(job.company + ' / ' + job.title, job.id)));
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

  function showDraft(result) {
    generatedMode = result.mode;
    const native = result.mode === 'native';
    const names = { name: '姓名', contact: '联系方式', target: '目标岗位' };
    previewFields(native ? result.fields.map(field => names[field]) :
      templates.find(template => template.id === templateInput.value)?.fields || []);
    $('builder-body-field').hidden = native;
    bodyInput.disabled = native;
    bodyInput.value = result.body || '';
    layout.hidden = !native;
    if (native) {
      let previous;
      layout.innerHTML = result.layout.map(row => {
        const heading = (row.section || '正文') !== previous ? '<h4 class="title-3">' + escape(row.section || '正文') + '</h4>' : '';
        previous = row.section || '正文';
        const controls = row.values.map((value, index) => {
          const name = row.values.length > 1 ? '第 ' + (index + 1) + ' 栏' : '段落内容';
          return '<label><span class="sr-only">' + name + '</span><textarea rows="' + (row.values.length === 1 ? 2 : 1) +
            '" maxlength="1800">' + escape(value) + '</textarea></label>';
        }).join('');
        return heading + '<div class="builder-native-row" data-slot="' + escape(row.id) + '">' + controls + '</div>';
      }).join('');
    }
    preview.hidden = false;
    $('builder-draft-note').textContent = native
      ? '已按模板段落生成。核对各栏内容后下载，空栏会保留其版式。'
      : 'DeepSeek 已整理正文。核对内容后下载。';
    status('DeepSeek 已生成初稿，可在下方编辑。');
    preview.scrollIntoView({ block: 'nearest' });
  }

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
    run('DeepSeek 正在按原模板整理简历…', async () => {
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
    if (!generatedMode) return;
    run('正在导出 Word 简历…', async () => {
      const content = generatedMode === 'native' ? {
        layout: [...layout.querySelectorAll('[data-slot]')].map(row => ({
          id: row.dataset.slot,
          values: [...row.querySelectorAll('textarea')].map(input => input.value),
        })),
      } : { body: bodyInput.value };
      const response = await api('/export', {
        template: templateInput.value, name: $('builder-name').value,
        contact: $('builder-contact').value, target: $('builder-target').value, ...content,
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
