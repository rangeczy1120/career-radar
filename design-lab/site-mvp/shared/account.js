/* MOOWORK · 我的账号：基本资料、生日与年龄、头像、用户名、退出登录 */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const form = $('[data-account-form]');
  const msgEl = $('[data-account-msg]');
  const saveBtn = $('[data-account-save]');
  const fileInput = $('[data-account-avatar-file]');
  const pickBtn = $('[data-account-avatar-pick]');
  const removeBtn = $('[data-account-avatar-remove]');
  const birthdayInput = $('[data-account-birthday]');
  const ageInput = $('[data-account-age-input]');
  const ageCard = $('[data-account-age-card]');
  const avatarImg = $('[data-account-avatar-img]');
  const DEFAULT_AVATAR = 'assets/default-avatar.svg';
  const nameEl = $('[data-account-name]');
  const metaEl = $('[data-account-meta]');
  const joinedEl = $('[data-account-joined]');
  const idEl = $('[data-account-id]');
  const logoutBtn = $('[data-account-logout]');

  let user = null;
  let saving = false;
  let uploading = false;
  let msgTimer = 0;

  function ageFromBirthday(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return null;
    const now = new Date();
    let age = now.getFullYear() - Number(m[1]);
    const todayMd = (now.getMonth() + 1) * 100 + now.getDate();
    if (todayMd < Number(m[2]) * 100 + Number(m[3])) age -= 1;
    return age >= 0 && age < 130 ? age : null;
  }

  function updateAge() {
    const age = ageFromBirthday(birthdayInput?.value);
    if (ageInput) ageInput.value = age === null ? '' : `${age} 岁`;
    if (ageCard) ageCard.textContent = age === null ? '未填写' : `${age} 岁`;
  }

  function showMsg(text, kind = '') {
    if (!msgEl) return;
    clearTimeout(msgTimer);
    msgEl.textContent = text || '';
    msgEl.className = 'account-msg' + (kind ? ' is-' + kind : '');
    msgEl.hidden = !text;
    if (text && kind === 'ok') {
      msgTimer = setTimeout(() => {
        if (msgEl.textContent === text) { msgEl.hidden = true; msgEl.textContent = ''; }
      }, 4000);
    }
  }

  function formatDate(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    return m ? `${m[1]} 年 ${Number(m[2])} 月 ${Number(m[3])} 日` : '';
  }

  function renderAvatar(u) {
    if (u?.avatarUpdatedAt) {
      avatarImg.onerror = () => {
        if (avatarImg.src.indexOf(DEFAULT_AVATAR) === -1) {
          avatarImg.onerror = null;
          avatarImg.src = DEFAULT_AVATAR;
          avatarImg.alt = '默认头像';
        }
      };
      avatarImg.src = '/api/auth/avatar?v=' + encodeURIComponent(u.avatarUpdatedAt);
      avatarImg.alt = '当前头像';
      removeBtn.hidden = false;
    } else {
      avatarImg.onerror = null;
      avatarImg.src = DEFAULT_AVATAR;
      avatarImg.alt = '默认头像';
      removeBtn.hidden = true;
    }
  }

  function renderUser(u) {
    user = u;
    nameEl.textContent = u.username || '—';
    const parts = [u.email || '未填写邮箱', u.avatarUpdatedAt ? '已设置头像' : '默认头像'];
    metaEl.textContent = parts.join(' · ');
    joinedEl.textContent = formatDate(u.createdAt) || '—';
    if (idEl) {
      idEl.textContent = u.id ? String(u.id).slice(0, 8) : '—';
      if (u.id) idEl.title = '账号 ID：' + u.id;
    }
    renderAvatar(u);
    document.dispatchEvent(new CustomEvent('moowork:user-updated', { detail: u }));
  }

  function fillForm(u) {
    form.elements.username.value = u.username || '';
    form.elements.email.value = u.email || '';
    form.elements.gender.value = u.gender || '';
    form.elements.birthday.value = u.birthday || '';
    form.elements.city.value = u.city || '';
    form.elements.school.value = u.school || '';
    updateAge();
  }

  async function request(path, options = {}) {
    const res = await fetch('/api/auth/' + path, options);
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      if (res.status === 401) {
        try { sessionStorage.removeItem('moowork:authed'); } catch {}
        location.replace('login.html?redirect=' + encodeURIComponent('account.html'));
        throw new Error('登录已失效，请重新登录。');
      }
      const err = new Error(data?.error || '操作失败，请稍后重试。');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function validate(values) {
    const username = values.username.trim();
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(username)) {
      return { field: 'username', message: '用户名需为 3–32 位字母、数字、下划线或连字符。' };
    }
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      return { field: 'email', message: '邮箱格式看起来不对，可以留空。' };
    }
    if (values.birthday) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(values.birthday)) {
        return { field: 'birthday', message: '生日格式不正确。' };
      }
      if (values.birthday > new Date().toISOString().slice(0, 10)) {
        return { field: 'birthday', message: '生日不能晚于今天。' };
      }
      if (values.birthday < '1940-01-01') {
        return { field: 'birthday', message: '请填写有效的生日日期。' };
      }
    }
    return null;
  }

  function markInvalid(field) {
    for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
    if (!field) return;
    const input = form.elements[field];
    input?.setAttribute('aria-invalid', 'true');
    input?.focus();
  }

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving) return;
    const values = {
      username: form.elements.username.value || '',
      email: form.elements.email.value.trim() || '',
      gender: form.elements.gender.value || '',
      birthday: form.elements.birthday.value || '',
      city: form.elements.city.value.trim() || '',
      school: form.elements.school.value.trim() || '',
    };
    const invalid = validate(values);
    if (invalid) { markInvalid(invalid.field); showMsg(invalid.message, 'err'); return; }
    markInvalid(null);
    const previousName = user?.username || '';
    saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = '保存中…';
    try {
      const data = await request('profile', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(values),
      });
      renderUser(data.user);
      fillForm(data.user);
      const renamed = previousName && data.user.username !== previousName;
      showMsg(renamed ? '已保存；下次登录请使用新用户名。' : '资料已保存。', 'ok');
    } catch (err) {
      if (err.status === 409) {
        markInvalid('username');
        showMsg(err.message, 'err');
      } else {
        showMsg(err.message || '保存失败，请稍后重试。', 'err');
      }
    } finally {
      saving = false;
      saveBtn.disabled = false;
      saveBtn.textContent = '保存修改';
    }
  });

  birthdayInput?.addEventListener('input', updateAge);
  birthdayInput?.addEventListener('change', updateAge);

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('读取图片失败。'));
      reader.readAsDataURL(file);
    });
  }

  async function uploadAvatar(file) {
    if (uploading) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      showMsg('请选择 JPG、PNG 或 WebP 图片。', 'err');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showMsg('头像图片不能超过 2 MB。', 'err');
      return;
    }
    uploading = true;
    if (pickBtn) { pickBtn.disabled = true; pickBtn.textContent = '上传中…'; }
    try {
      const dataUrl = await readAsDataUrl(file);
      const data = await request('avatar', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      renderUser(data.user);
      showMsg('头像已更新。', 'ok');
    } catch (err) {
      showMsg(err.message || '头像上传失败，请稍后重试。', 'err');
    } finally {
      uploading = false;
      if (pickBtn) { pickBtn.disabled = false; pickBtn.textContent = '更换头像'; }
    }
  }

  pickBtn?.addEventListener('click', () => fileInput?.click());
  fileInput?.addEventListener('change', () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (file) uploadAvatar(file);
  });

  removeBtn?.addEventListener('click', async () => {
    if (uploading) return;
    uploading = true;
    removeBtn.disabled = true;
    try {
      const data = await request('avatar', { method: 'DELETE' });
      renderUser(data.user);
      showMsg('已恢复默认头像。', 'ok');
    } catch (err) {
      showMsg(err.message || '移除头像失败，请稍后重试。', 'err');
    } finally {
      uploading = false;
      removeBtn.disabled = false;
    }
  });

  // 清空本机数据缓存：与服务器端 reset-device 同步，移除所有作用域下的数据键与 AI 对话记录
  function clearLocalAccountData() {
    const bases = ['career-radar-saved', 'moowork-resume-versions-v1', 'moowork-applications-v1', 'moowork-todos-v1',
      'moowork-resume-drafts-v1', 'moowork-resume-draft-history-v1', 'moowork-discover-task', 'moowork-discover-memory-v1'];
    try {
      const keys = [];
      for (let i = 0; i < localStorage.length; i++) keys.push(localStorage.key(i));
      for (const key of keys) {
        if (key && bases.some(base => key === base || key.startsWith(base + '-'))) localStorage.removeItem(key);
      }
    } catch {}
    try {
      const keys = [];
      for (let i = 0; i < sessionStorage.length; i++) keys.push(sessionStorage.key(i));
      for (const key of keys) {
        if (key && key.startsWith('moowork-resume-chat-v1')) sessionStorage.removeItem(key);
      }
    } catch {}
  }

  $('[data-account-reset]')?.addEventListener('click', async event => {
    if (!confirm('确定要清空全部数据吗？\n\n将删除已上传简历、经历库、简历版本、申请记录、草稿与 AI 对话记录，操作不可恢复。')) return;
    const btn = event.currentTarget;
    btn.disabled = true;
    btn.textContent = '正在清空…';
    try {
      const res = await fetch('/api/reset-device', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ confirm: true }),
      });
      let data = null;
      try { data = await res.json(); } catch {}
      if (!res.ok) throw new Error(data?.error || '清空失败，请稍后重试。');
      clearLocalAccountData();
      showMsg('已清空，即将刷新…', 'ok');
      setTimeout(() => location.reload(), 600);
    } catch (err) {
      showMsg(err.message || '清空失败，请稍后重试。', 'err');
      btn.disabled = false;
      btn.textContent = '清空本机数据（不可恢复）';
    }
  });

  logoutBtn?.addEventListener('click', async () => {
    logoutBtn.disabled = true;
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: '{}',
      });
    } catch {}
    try { sessionStorage.removeItem('moowork:authed'); } catch {}
    location.replace('login.html');
  });

  async function init() {
    try {
      const res = await fetch('/api/auth/session', { headers: { accept: 'application/json' }, cache: 'no-store' });
      const data = await res.json();
      if (!data?.authenticated || !data.user) {
        location.replace('login.html?redirect=' + encodeURIComponent('account.html'));
        return;
      }
      renderUser(data.user);
      fillForm(data.user);
    } catch {
      showMsg('账号信息读取失败，请刷新重试。', 'err');
    }
  }

  init();
})();
