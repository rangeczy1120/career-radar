/* MOOWORK · 功能页登录守卫：未登录时跳转到登录页，登录后回到当前页 */
(() => {
  'use strict';
  const root = document.documentElement;
  const page = (location.pathname.split('/').pop() || 'index.html') + location.search;
  const AUTH_HINT_KEY = 'moowork:authed';
  let hinted = false;
  try { hinted = sessionStorage.getItem(AUTH_HINT_KEY) === '1'; } catch {}
  // 同一标签页内已确认登录过：不再隐藏页面，避免页面切换瞬间白屏
  if (!hinted) root.style.visibility = 'hidden';
  const unlock = () => { root.style.visibility = ''; };
  fetch('/api/auth/session', { headers: { accept: 'application/json' }, cache: 'no-store' })
    .then(res => res.json())
    .catch(() => null)
    .then(data => {
      if (data && data.authenticated === true) {
        try { sessionStorage.setItem(AUTH_HINT_KEY, '1'); } catch {}
        unlock();
        return;
      }
      if (data && data.authenticated === false) {
        try { sessionStorage.removeItem(AUTH_HINT_KEY); } catch {}
        location.replace('login.html?redirect=' + encodeURIComponent(page));
        return;
      }
      unlock(); // 网络异常时放行，避免整站不可用
    });
})();
