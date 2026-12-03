(() => {
  const dialog = $('resume-builder');
  const route = '/api/resume-builder';
  const jobInput = $('builder-job');
  const templateInput = $('builder-template');
  const preview = $('builder-preview');
  const bodyInput = $('builder-body');
  const keyInput = $('builder-key');
  const choose = id => [...$(id).querySelectorAll('input:checked')].map(input => input.value);
  let library;
  let templates = [];
  let configured = false;
  let busy = false;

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

  function templateFields() {
    const picked = templates.find(template => template.id === templateInput.value);
    $('builder-remove').hidden = !picked || picked.id === 'standard';
    preview.querySelectorAll('[data-builder-field]').forEach(label => {
      label.hidden = !picked?.fields.includes(label.dataset.builderField);
    });
  }

  function renderTemplates(items, selection = 'standard') {
    templates = items;
    templateInput.replaceChildren(...items.map(item => new Option(item.name, item.id)));
    templateInput.value = selection;
    templateFields();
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
    preview.hidden = true;
    bodyInput.value = '';
    countMaterials();
  }

  async function open(jobId) {
    if (state.offline || dialog.open || busy) return;
    library = null;
    preview.hidden = true;
    bodyInput.value = '';
    keyInput.value = '';
    $('builder-file').value = '';
    $('builder-deepseek').open = false;
    dialog.showModal();
    await run('正在读取岗位、模板和素材…', async () => {
      const [data, record] = await Promise.all([api('').then(response => response.json()), resumeRequest()]);
      library = record;
      configured = data.deepseekReady;
      $('builder-key-field').hidden = configured;
      $('builder-key-note').textContent = (configured ? '服务器已配置密钥。' : '临时密钥不会保存在网站。') +
        ' AI 改写会把岗位 JD、所选建议和素材发给 DeepSeek。下方抬头和 Word 文件在网站内处理。';
      const jobs = state.feed.jobs;
      jobInput.replaceChildren(...jobs.map(job => new Option(job.company + ' / ' + job.title, job.id)));
      jobInput.value = jobs.some(job => job.id === jobId) ? jobId : jobs[0]?.id || '';
      renderTemplates(data.templates);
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
  jobInput.addEventListener('change', showJob);
  templateInput.addEventListener('change', templateFields);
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

  function generate(mode) {
    const materials = choose('builder-materials');
    if (!jobInput.value || !materials.length) {
      status('请选择岗位，并勾选要使用的素材。', true);
      return;
    }
    const key = mode === 'deepseek' ? keyInput.value.trim() : '';
    if (mode === 'deepseek' && !configured && !key) {
      $('builder-deepseek').open = true;
      keyInput.focus();
      status('请输入本次使用的 DeepSeek API Key。', true);
      return;
    }
    keyInput.value = '';
    const message = mode === 'deepseek' ? 'DeepSeek 正在改写所选素材…' : '正在整理初稿…';
    run(message, async () => {
      const response = await api('/draft', {
        job: jobInput.value, materials, mode, suggestions: choose('builder-tips').map(Number), ...(key ? { key } : {}),
      });
      const result = await response.json();
      bodyInput.value = result.body;
      preview.hidden = false;
      const restored = result.restored ? '有 ' + result.restored + ' 条素材回退到了原始表述。' : '';
      $('builder-draft-note').textContent = result.mode === 'deepseek'
        ? 'DeepSeek 初稿。' + restored + '请逐条核对事实再下载。'
        : '由所选素材整理。你可以删减内容、调整顺序和措辞。';
      status('初稿已生成，可在下方编辑。');
      preview.scrollIntoView({ block: 'nearest' });
    });
  }
  $('builder-generate').addEventListener('click', () => generate('basic'));
  $('builder-ai').addEventListener('click', () => generate('deepseek'));
  preview.addEventListener('submit', event => {
    event.preventDefault();
    run('正在套入 Word 模板…', async () => {
      const response = await api('/export', {
        template: templateInput.value, name: $('builder-name').value,
        contact: $('builder-contact').value, target: $('builder-target').value, body: bodyInput.value,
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
