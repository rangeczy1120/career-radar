/* MOOWORK · 功能页登录守卫：未登录时跳转到登录页，登录后回到当前页 */
(() => {
  'use strict';
  const root = document.documentElement;
  root.style.visibility = 'hidden';
  const page = (location.pathname.split('/').pop() || 'index.html') + location.search;
  const unlock = () => { root.style.visibility = ''; };
  fetch('/api/auth/session', { headers: { accept: 'application/json' }, cache: 'no-store' })
    .then(res => res.json())
    .catch(() => null)
    .then(data => {
      if (data && data.authenticated === true) { unlock(); return; }
      if (data && data.authenticated === false) {
        location.replace('login.html?redirect=' + encodeURIComponent(page));
        return;
      }
      unlock(); // 网络异常时放行，避免整站不可用
    });
})();
