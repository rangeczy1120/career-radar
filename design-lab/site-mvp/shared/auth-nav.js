/* MOOWORK · 顶栏账号入口：未登录保持「登录」，已登录换成头像 + 用户名（进入「我的账号」） */
(() => {
  'use strict';

  const link = document.querySelector('.site-nav a[href="login.html"]');
  if (!link) return;

  const onAccountPage = /account\.html$/i.test(location.pathname);
  const initialOf = name => {
    const ch = String(name || '').trim().charAt(0);
    return ch ? ch.toUpperCase() : '我';
  };

  let meEl = null;
  let avatarEl = null;
  let nameEl = null;

  function paint(user) {
    const uname = user?.username || '';
    if (!meEl) {
      meEl = document.createElement('a');
      meEl.className = 'site-nav-me';
      meEl.href = 'account.html';
      meEl.title = '我的账号';
      if (onAccountPage) meEl.setAttribute('aria-current', 'page');
      avatarEl = document.createElement('span');
      avatarEl.className = 'nav-avatar';
      avatarEl.setAttribute('aria-hidden', 'true');
      nameEl = document.createElement('span');
      nameEl.className = 'nav-name';
      meEl.append(avatarEl, nameEl);
      link.replaceWith(meEl);
    }
    meEl.setAttribute('aria-label', '我的账号：' + uname);
    nameEl.textContent = uname || '我';
    avatarEl.textContent = initialOf(uname);
    if (user?.avatarUpdatedAt) {
      avatarEl.textContent = '';
      const img = document.createElement('img');
      img.alt = '';
      img.addEventListener('error', () => {
        img.remove();
        avatarEl.textContent = initialOf(uname);
      });
      img.src = '/api/auth/avatar?v=' + encodeURIComponent(user.avatarUpdatedAt);
      avatarEl.append(img);
    }
  }

  // 资料/头像保存后由 account.js 广播，实时更新顶栏
  document.addEventListener('moowork:user-updated', event => {
    if (event.detail) paint(event.detail);
  });

  fetch('/api/auth/session', { headers: { accept: 'application/json' }, cache: 'no-store' })
    .then(res => res.json())
    .catch(() => null)
    .then(data => {
      if (!data || data.authenticated !== true || !data.user) return;
      paint(data.user);
    });
})();
