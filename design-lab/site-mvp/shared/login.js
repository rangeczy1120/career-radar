/* MOOWORK · 登录 / 注册页（对接 /api/auth/login、/register、/logout、/session） */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const form = $('[data-auth-form]');
  const tabs = $$('[data-auth-tab]');
  const tabLinks = $$('[data-auth-tab-link]');
  const noteEl = $('[data-auth-note]');
  const emailField = $('[data-auth-email]');
  const confirmField = $('[data-auth-confirm]');
  const errorEl = $('[data-auth-error]');
  const submitBtn = $('[data-auth-submit]');
  const hintLogin = $('[data-auth-hint-login]');
  const hintRegister = $('[data-auth-hint-register]');
  const titleEl = $('.login-title');
  const subEl = $('.login-sub');
  let mode = 'login';
  let busy = false;

  const usernameInput = form?.elements.username;
  const passwordInput = form?.elements.password;
  const confirmInput = form?.elements.confirm;
  const emailInput = form?.elements.email;
  const eyeButtons = $$('[data-password-toggle]');

  function redirectTarget() {
    const param = new URLSearchParams(location.search).get('redirect') || '';
    return /^[a-z0-9_-]+\.html(?:\?[^\s#]*)?$/i.test(param) && !/^(?:login|index)\.html/i.test(param)
      ? param
      : 'experience.html';
  }

  function clearError() {
    if (!errorEl) return;
    errorEl.hidden = true;
    errorEl.textContent = '';
    for (const input of [usernameInput, passwordInput, confirmInput, emailInput]) input?.removeAttribute('aria-invalid');
  }

  function showError(message, field) {
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = false;
    }
    if (field) {
      const targets = { username: usernameInput, password: passwordInput, confirm: confirmInput, email: emailInput };
      const target = targets[field];
      target?.setAttribute('aria-invalid', 'true');
      target?.focus();
    }
  }

  function setMode(next) {
    mode = next === 'register' ? 'register' : 'login';
    tabs.forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.authTab === mode)));
    form?.setAttribute('aria-labelledby', mode === 'register' ? 'tab-register' : 'tab-login');
    if (emailField) emailField.hidden = mode !== 'register';
    if (emailInput) emailInput.required = false;
    if (confirmField) confirmField.hidden = mode !== 'register';
    if (confirmInput) { confirmInput.required = mode === 'register'; confirmInput.value = ''; }
    // 切换登录/注册时，密码框恢复为隐藏状态
    eyeButtons.forEach(btn => {
      const input = form?.elements[btn.dataset.passwordToggle];
      if (input && input.type !== 'password') input.type = 'password';
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', '显示密码');
      btn.title = '显示密码';
    });
    if (noteEl) noteEl.textContent = mode === 'register'
      ? '注册成功后会自动登录；用户名不区分大小写，之后可在「我的账号」里修改。'
      : '用已注册的用户名登录。';
    if (submitBtn) submitBtn.textContent = mode === 'register' ? '注册并登录' : '登录';
    if (passwordInput) passwordInput.setAttribute('autocomplete', mode === 'register' ? 'new-password' : 'current-password');
    if (hintLogin) hintLogin.hidden = mode !== 'login';
    if (hintRegister) hintRegister.hidden = mode !== 'register';
    if (titleEl) titleEl.textContent = mode === 'register' ? '注册哞工' : '登录哞工';
    if (subEl) subEl.textContent = (mode === 'register' ? '注册' : '登录') + '后即可开始整理经历、生成简历、管理版本与追踪申请。';
    document.title = (mode === 'register' ? '注册' : '登录') + ' · MOOWORK';
    clearError();
  }

  function validate(values) {
    const username = values.username.trim();
    if (!/^[A-Za-z0-9_-]{3,32}$/.test(username)) {
      return { field: 'username', message: '用户名需为 3–32 位字母、数字、下划线或连字符。' };
    }
    if (values.password.length < 6 || values.password.length > 128) {
      return { field: 'password', message: '密码长度需为 6–128 位。' };
    }
    if (mode === 'register') {
      if (!values.confirm) return { field: 'confirm', message: '请再次输入密码。' };
      if (values.confirm !== values.password) return { field: 'confirm', message: '两次输入的密码不一致。' };
    }
    if (mode === 'register' && values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      return { field: 'email', message: '邮箱格式看起来不对，可以留空。' };
    }
    return null;
  }

  async function postAuth(path, payload) {
    const res = await fetch('/api/auth/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    let data = null;
    try { data = await res.json(); } catch {}
    if (!res.ok) {
      const err = new Error(data?.error || '请求失败，请稍后重试。');
      err.status = res.status;
      err.code = data?.code;
      throw err;
    }
    return data;
  }

  function setBusy(on) {
    busy = on;
    if (!submitBtn) return;
    submitBtn.disabled = on;
    submitBtn.textContent = on
      ? (mode === 'register' ? '注册中…' : '登录中…')
      : (mode === 'register' ? '注册并登录' : '登录');
  }

  form?.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    clearError();
    const values = {
      username: usernameInput?.value || '',
      password: passwordInput?.value || '',
      confirm: confirmInput?.value || '',
      email: emailInput?.value.trim() || '',
    };
    const invalid = validate(values);
    if (invalid) { showError(invalid.message, invalid.field); return; }
    setBusy(true);
    try {
      const payload = { username: values.username.trim(), password: values.password };
      if (mode === 'register' && values.email) payload.email = values.email;
      await postAuth(mode === 'register' ? 'register' : 'login', payload);
      try { sessionStorage.setItem('moowork:authed', '1'); } catch {}
      location.href = redirectTarget();
    } catch (err) {
      showError(err.message || '操作失败，请稍后重试。', err.status === 409 ? 'username' : null);
      setBusy(false);
    }
  });

  eyeButtons.forEach(btn => btn.addEventListener('click', () => {
    const input = form?.elements[btn.dataset.passwordToggle];
    if (!input) return;
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.setAttribute('aria-pressed', String(show));
    btn.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
    btn.title = show ? '隐藏密码' : '显示密码';
  }));

  tabs.forEach(tab => tab.addEventListener('click', () => setMode(tab.dataset.authTab)));
  tabLinks.forEach(link => link.addEventListener('click', () => {
    setMode(link.dataset.authTabLink);
    usernameInput?.focus();
  }));

  // 登录页只出现一次：已登录用户再次访问 login.html 时直接回到目标页
  async function checkSession() {
    try {
      const res = await fetch('/api/auth/session', { headers: { accept: 'application/json' }, cache: 'no-store' });
      const data = await res.json();
      if (data?.authenticated === true && data.user) {
        try { sessionStorage.setItem('moowork:authed', '1'); } catch {}
        location.replace(redirectTarget());
        return;
      }
    } catch {}
    setMode('login');
  }

  setMode('login');
  checkSession();
})();
