const resumeDialog = $('profile');
const resumeForm = $('resume-form');
const materialForm = $('material-form');
const materialList = $('material-list');
const resumeDate = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', dateStyle: 'medium', timeStyle: 'short',
});
let resumeRecord = null;
let resumeJob = null;
let selectedMaterials = new Set();
let editingMaterial = null;
let resumeSaving = false;
let resumeLoad = 0;
const automaticSyncs = new Set();

function resumeStatus(message, error = false) {
  const status = $('resume-status');
  status.textContent = message;
  status.classList.toggle('error', error);
}

function resumeTab(tab) {
  for (const name of ['resume', 'materials', 'career-profile']) {
    $(name + '-tab').setAttribute('aria-pressed', String(tab === name));
    $(name + '-panel').hidden = tab !== name;
  }
}

function resumeControls() {
  const disabled = resumeSaving || !resumeRecord;
  for (const id of ['resume-fields', 'material-fields', 'material-category', 'material-query', 'material-add']) {
    $(id).disabled = disabled;
  }
  $('close-profile').disabled = resumeSaving;
  $('resume-sync').disabled = disabled;
  $('material-selection-save').disabled = disabled;
  $('material-copy').disabled = disabled || !selectedMaterials.size;
  materialList.querySelectorAll('button,input').forEach(control => control.disabled = disabled);
}

function renderResumeFile() {
  const file = resumeRecord?.file;
  $('resume-current').textContent = file
    ? file.name + ' · ' + Math.ceil(file.size / 1024) + ' KB · ' + resumeDate.format(new Date(file.updated))
    : '尚未上传 PDF';
  $('resume-download').hidden = !file;
}

function renderResumeBasics() {
  const { name, contact, education, campus = [], skills = [] } = resumeRecord.basics || {};
  $('resume-basics-name').value = name || '';
  $('resume-basics-contact').value = contact || '';
  $('resume-basics-education').textContent = education?.length ? education.map(item =>
    [item.school, item.period, item.details].filter(Boolean).join(' · ')).join('\n') : '还没有同步到教育背景。';
  const extras = [['学工／校园活动', campus], ['技能与证书', skills]].filter(([, items]) => items.length);
  $('resume-basics-extra').hidden = !extras.length;
  $('resume-basics-extra-summary').textContent = extras.map(([label, items]) => label + '（' + items.length + ' 条）').join(' · ');
  $('resume-basics-extra-list').innerHTML = extras.map(([label, items]) => '<div><strong>' + escape(label) + '</strong><ul>' +
    items.map(item => '<li>' + escape(item) + '</li>').join('') + '</ul></div>').join('');
  $('resume-sync').hidden = !resumeRecord.file;
  const sync = resumeRecord.resumeSync;
  $('resume-sync-status').textContent = sync && !resumeRecord.needsResumeSync && sync.fileUpdated === resumeRecord.file?.updated
    ? '简历已同步。识别 ' + (sync.detected - (sync.competitions || 0)) + ' 个项目、' + (sync.competitions || 0) + ' 个比赛，新建 ' + sync.created + ' 个，关联 ' + sync.linked +
      ' 个，待复核 ' + sync.pending.length + ' 个。' : '';
  $('resume-sync-status').classList.remove('error');
}

function categoryOptions(select, values, blankLabel) {
  select.replaceChildren(...(blankLabel ? [new Option(blankLabel, '')] : []), ...values.map(name => new Option(name, name)));
}

function renderMaterials() {
  const source = resumeRecord?.materials ?? [];
  const category = $('material-category').value;
  const query = $('material-query').value.trim().toLowerCase();
  const items = source.filter(item => (!category || item.category === category)
    && (!query || [item.title, item.tags, item.text, item.result].join(' ').toLowerCase().includes(query)));
  $('materials-context').textContent = resumeJob
    ? resumeJob.company + ' · ' + resumeJob.title + '，已勾选 ' + selectedMaterials.size + ' 条素材'
    : '共 ' + source.length + ' 条素材';
  $('material-selection-actions').hidden = !resumeJob;
  materialList.innerHTML = items.length ? items.map(item => `
    <li class="material-card" data-material="${escape(item.id)}">
      <div class="material-title">
        ${resumeJob ? '<input type="checkbox" aria-label="选择 ' + escape(item.title) + '"' +
          (selectedMaterials.has(item.id) ? ' checked' : '') + '>' : ''}
        <h3>${escape(item.title)}</h3>
      </div>
      <p class="caption-2 muted">${escape(item.category)}${item.tags ? ' · ' + escape(item.tags) : ''}</p>
      <p class="material-copy">${escape(item.text)}</p>
      ${item.result ? '<p class="material-copy"><strong>成果　</strong>' + escape(item.result) + '</p>' : ''}
      <div class="resume-actions">
        <button class="secondary button-sm" type="button" data-edit-material>编辑</button>
        <button class="secondary button-sm" type="button" data-delete-material>删除</button>
      </div>
    </li>`).join('') : '<li class="muted">没有符合条件的素材。</li>';
  resumeControls();
}

async function resumeRequest(form) {
  const response = await fetch('/api/resume', form
    ? { method: 'PUT', body: form, cache: 'no-store' } : { cache: 'no-store' });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.revision) throw new Error(data?.error || '无法连接简历存储，请重新打开后重试。');
  return data;
}

async function openResume(tab, job = null) {
  resumeDialog.showModal();
  resumeTab(tab);
  $('resume-nav').hidden = state.offline;
  resumeForm.hidden = state.offline;
  if (state.offline) {
    $('resume-default').open = true;
    resumeStatus('上传和素材库可在在线私人网站使用。');
    return;
  }
  await loadResumeRecord(job);
}

async function loadResumeRecord(job) {
  const loadId = ++resumeLoad;
  resumeJob = job;
  selectedMaterials = new Set();
  resumeRecord = null;
  resumeForm.reset();
  $('resume-current').textContent = '';
  $('resume-download').hidden = true;
  $('material-form').hidden = true;
  $('material-selection-actions').hidden = true;
  $('material-query').value = '';
  $('material-category').value = '';
  $('materials-context').textContent = '';
  materialList.replaceChildren();
  resumeControls();
  $('resume-loading').hidden = false;
  $('resume-retry').hidden = true;
  resumeDialog.setAttribute('aria-busy', 'true');
  resumeStatus('正在读取简历与素材…');
  try {
    const record = await resumeRequest();
    if (loadId !== resumeLoad || !resumeDialog.open) return;
    resumeRecord = record;
    if (job && Object.hasOwn(record.selections, job.id)) selectedMaterials = new Set(record.selections[job.id]);
    $('resume-summary').value = record.summary;
    categoryOptions($('material-category'), record.categories, '全部类别');
    categoryOptions($('material-kind'), record.categories);
    renderResumeFile();
    renderResumeBasics();
    renderMaterials();
    resumeStatus('');
  } catch (error) {
    if (loadId === resumeLoad && resumeDialog.open) {
      resumeStatus(error.message, true);
      $('resume-retry').hidden = false;
    }
  } finally {
    if (loadId === resumeLoad) {
      $('resume-loading').hidden = true;
      resumeDialog.removeAttribute('aria-busy');
    }
  }
  const file = resumeRecord?.file;
  if (loadId === resumeLoad && resumeDialog.open && file && resumeRecord.needsResumeSync &&
      !automaticSyncs.has(file.updated)) {
    automaticSyncs.add(file.updated);
    void synchronizeSavedResume();
  }
}

async function synchronizeSavedResume(selectedFile, force = false) {
  const file = resumeRecord?.file;
  if (!file || resumeSaving || (!force && !resumeRecord.needsResumeSync)) return;
  const message = $('resume-sync-status');
  resumeSaving = true;
  resumeControls();
  message.classList.remove('error');
  message.textContent = '正在读取已上传的简历…';
  try {
    let original = selectedFile;
    if (!original) {
      const response = await fetch('/api/resume/file', { cache: 'no-store' });
      if (!response.ok) throw new Error('无法读取已上传的 PDF。');
      original = await response.blob();
    }
    const snapshot = await ProjectMaterials.readResumeSnapshot(original);
    if (selectedFile || !resumeRecord.summary) snapshot.updateSummary = true;
    const form = new FormData();
    form.set('action', 'sync-resume');
    form.set('revision', resumeRecord.revision);
    form.set('fileUpdated', file.updated);
    form.set('force', String(force));
    form.set('snapshot', JSON.stringify(snapshot));
    resumeRecord = await resumeRequest(form);
    $('resume-summary').value = resumeRecord.summary || '';
    renderResumeBasics();
    renderMaterials();
    document.dispatchEvent(new Event('career:resume-synced'));
  } catch (error) {
    message.textContent = 'PDF 原件已保留。' + (error.message || '暂时无法同步，可以重试。');
    message.classList.add('error');
  } finally {
    resumeSaving = false;
    resumeControls();
  }
}

async function saveResumeData(form, action, message, done) {
  if (!resumeRecord || resumeSaving) return;
  resumeSaving = true;
  resumeControls();
  resumeStatus('正在保存…');
  form.set('action', action);
  form.set('revision', resumeRecord.revision);
  try {
    resumeRecord = await resumeRequest(form);
    done?.();
    if (action !== 'resume') renderMaterials();
    resumeStatus(message);
    return true;
  } catch (error) {
    resumeStatus(error.message, true);
  } finally {
    resumeSaving = false;
    resumeControls();
  }
}

function editMaterial(item) {
  materialForm.reset();
  editingMaterial = item?.id ?? null;
  $('material-form-title').textContent = item ? '编辑素材' : '添加素材';
  if (item) {
    for (const field of ['category', 'title', 'tags', 'text', 'result']) materialForm.elements[field].value = item[field];
  } else if ($('material-category').value) {
    $('material-kind').value = $('material-category').value;
  }
  materialForm.hidden = false;
  $('material-title').focus();
}

$('profile-button').addEventListener('click', () => openResume('resume'));
$('close-profile').addEventListener('click', () => resumeDialog.close());
resumeDialog.addEventListener('cancel', event => {
  if (resumeSaving) event.preventDefault();
});
$('detail').addEventListener('click', event => {
  if (!event.target.closest('[data-resume-job]')) return;
  const job = state.feed.jobs.find(item => item.id === state.selected);
  if (job) openResume('materials', job);
});
$('resume-tab').addEventListener('click', () => resumeTab('resume'));
$('materials-tab').addEventListener('click', () => resumeTab('materials'));
document.addEventListener('career:profile-replaced', () => {
  if (resumeDialog.open) loadResumeRecord(resumeJob);
});
$('resume-retry').addEventListener('click', () => loadResumeRecord(resumeJob));

const drop = $('resume-drop');
const fileInput = $('resume-file');
$('resume-sync').addEventListener('click', () => synchronizeSavedResume(undefined, true));
const validResumeFile = file => /\.pdf$/i.test(file.name) && file.size <= 5 * 1024 * 1024;
drop.addEventListener('dragover', event => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  if (fileInput.disabled || !resumeRecord || resumeSaving) return;
  event.dataTransfer.dropEffect = 'copy';
  drop.classList.add('dragging');
});
drop.addEventListener('dragleave', event => {
  if (!drop.contains(event.relatedTarget)) drop.classList.remove('dragging');
});
drop.addEventListener('drop', event => {
  event.preventDefault();
  drop.classList.remove('dragging');
  if (!resumeRecord || resumeSaving) return;
  const files = event.dataTransfer.files;
  if (files.length !== 1 || !validResumeFile(files[0])) {
    resumeStatus('请拖入一个 5 MB 以内的 PDF。', true);
    return;
  }
  fileInput.files = files;
  resumeStatus('已选择「' + files[0].name + '」，点击保存简历上传。');
});
resumeForm.addEventListener('submit', async event => {
  event.preventDefault();
  const file = fileInput.files[0];
  if (file && !validResumeFile(file)) {
    resumeStatus('请选择 5 MB 以内的 PDF。', true);
    return;
  }
  const form = new FormData(resumeForm);
  if (!file) form.delete('file');
  const saved = await saveResumeData(form, 'resume', '简历已保存。', () => {
    fileInput.value = '';
    $('resume-summary').value = resumeRecord.summary;
    renderResumeFile();
    renderResumeBasics();
  });
  if (saved && file) await synchronizeSavedResume(file);
  if (saved && $('resume-auto-discover')?.checked && typeof window.runAiJobDiscovery === 'function') {
    resumeSaving = true;
    resumeControls();
    try {
      const result = await window.runAiJobDiscovery({
        replaceSeed: true,
        onProgress: msg => resumeStatus(msg),
      });
      resumeRecord = await resumeRequest();
      $('resume-summary').value = resumeRecord.summary || '';
      renderResumeBasics();
      renderMaterials();
      resumeStatus('同步完成！已整理项目资料库并全网匹配到 ' + result.discoveredCount + ' 个真实岗位。');
    } catch (error) {
      resumeStatus('简历与项目库已同步；全网搜岗提示：' + (error.message || '请稍后重试'), true);
    } finally {
      resumeSaving = false;
      resumeControls();
    }
  }
});

$('resume-discover-now')?.addEventListener('click', async () => {
  if (resumeSaving || !resumeRecord || typeof window.runAiJobDiscovery !== 'function') return;
  resumeSaving = true;
  resumeControls();
  try {
    const result = await window.runAiJobDiscovery({
      replaceSeed: true,
      onProgress: msg => resumeStatus(msg),
    });
    resumeStatus('已全网匹配到 ' + result.discoveredCount + ' 个真实岗位，工作台与简历生成器已更新。');
  } catch (error) {
    resumeStatus(error.message || '全网搜岗失败，请先上传简历或填写简历文字。', true);
  } finally {
    resumeSaving = false;
    resumeControls();
  }
});

$('material-query').addEventListener('input', renderMaterials);
$('material-category').addEventListener('change', renderMaterials);
$('material-add').addEventListener('click', () => editMaterial(null));
$('material-cancel').addEventListener('click', () => {
  materialForm.hidden = true;
  $('material-add').focus();
});
materialForm.addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(materialForm);
  if (editingMaterial) form.set('id', editingMaterial);
  saveResumeData(form, 'material', '素材已保存。', () => {
    materialForm.hidden = true;
    $('material-category').value = '';
    $('material-query').value = '';
  });
});
materialList.addEventListener('click', event => {
  const card = event.target.closest('[data-material]');
  if (!card || !resumeRecord || resumeSaving) return;
  const item = resumeRecord.materials.find(entry => entry.id === card.dataset.material);
  if (event.target.closest('[data-edit-material]')) editMaterial(item);
  if (event.target.closest('[data-delete-material]') && confirm('删除「' + item.title + '」？它也会从已保存的岗位组合中移除。')) {
    const form = new FormData();
    form.set('id', item.id);
    saveResumeData(form, 'remove-material', '素材已删除。', () => {
      selectedMaterials.delete(item.id);
      if (editingMaterial === item.id) materialForm.hidden = true;
    });
  }
});
materialList.addEventListener('change', event => {
  if (event.target.type !== 'checkbox') return;
  const id = event.target.closest('[data-material]').dataset.material;
  if (event.target.checked && selectedMaterials.size >= 30) {
    event.target.checked = false;
    resumeStatus('每个岗位最多选择 30 条素材。', true);
    return;
  }
  if (event.target.checked) selectedMaterials.add(id);
  else selectedMaterials.delete(id);
  $('materials-context').textContent = resumeJob.company + ' · ' + resumeJob.title + '，已勾选 ' + selectedMaterials.size + ' 条素材';
  resumeControls();
});
$('material-selection-save').addEventListener('click', () => {
  if (!resumeJob) return;
  const form = new FormData();
  form.set('job', resumeJob.id);
  for (const id of selectedMaterials) form.append('material', id);
  saveResumeData(form, 'selection', '这个岗位的素材组合已保存。');
});
$('material-copy').addEventListener('click', async () => {
  const items = [...selectedMaterials].map(id => resumeRecord.materials.find(item => item.id === id)).filter(Boolean);
  const copy = items.map(item => [item.title, item.text, item.result].filter(Boolean).join('\n')).join('\n\n');
  try {
    await navigator.clipboard.writeText(copy);
    resumeStatus('所选素材已复制。');
  } catch {
    resumeStatus('复制失败，请允许浏览器访问剪贴板。', true);
  }
});
