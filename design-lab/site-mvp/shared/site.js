/* MOOWORK 全站视觉 MVP — 轻量交互
 * 纯静态预览：不调用业务 API、不写生产数据。
 */
(() => {
  const current = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.site-nav a').forEach(link => {
    const href = link.getAttribute('href') || '';
    if (href === current || (current === '' && href === 'index.html')) link.setAttribute('aria-current', 'page');
  });

  // Tabs
  document.querySelectorAll('[data-tabs]').forEach(group => {
    const buttons = [...group.querySelectorAll('[role="tab"]')];
    buttons.forEach(btn => {
      btn.addEventListener('click', () => {
        buttons.forEach(b => {
          const selected = b === btn;
          b.setAttribute('aria-selected', String(selected));
          const panel = document.getElementById(b.getAttribute('aria-controls'));
          if (panel) {
            panel.hidden = !selected;
            if (selected) panel.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
          }
        });
      });
    });
  });

  // Selectable cards / rows
  document.querySelectorAll('[data-select-group]').forEach(group => {
    const items = [...group.querySelectorAll('[data-title]')];
    items.forEach(item => {
      item.addEventListener('click', () => {
        items.forEach(x => x.removeAttribute('aria-current'));
        item.setAttribute('aria-current', 'true');
        const title = item.getAttribute('data-title');
        document.querySelectorAll('[data-selected-title]').forEach(el => el.textContent = title || '');
        const company = item.getAttribute('data-company');
        document.querySelectorAll('[data-selected-company]').forEach(el => el.textContent = company || '');
      });
    });
  });

  // Hotspot toast
  const toast = document.createElement('div');
  toast.setAttribute('role', 'status');
  toast.style.cssText = 'position:fixed;left:50%;bottom:28px;transform:translateX(-50%) translateY(10px);z-index:120;max-width:min(520px,90vw);padding:10px 18px;border:1px solid rgb(242 239 230 / 16%);border-radius:0;background:#14352A;color:#F2EFE6;font:13px/1.5 "Source Han Sans SC","PingFang SC",sans-serif;letter-spacing:.02em;opacity:0;pointer-events:none;transition:opacity .18s ease,transform .18s ease;box-shadow:0 8px 22px rgb(20 53 42 / 22%)';
  document.body.append(toast);
  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(10px)';
    }, 2600);
  }
  document.querySelectorAll('[data-toast]').forEach(el => {
    el.addEventListener('click', event => {
      if (el.tagName === 'A' && el.getAttribute('href')?.startsWith('http')) return;
      event.preventDefault();
      showToast(el.getAttribute('data-toast') || '视觉预览：此操作不写入数据。');
    });
  });
  document.querySelectorAll('.hotspot').forEach(el => {
    el.addEventListener('click', () => showToast(el.getAttribute('data-info') || el.getAttribute('data-label') || '热点信息'));
  });

  // Reveal on scroll
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .06 });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  }

  // Removed the old `--scroll` parallax: its only consumers were the retired
  // .home-visual layers, while it added a second scroll listener and a style
  // recalc on every frame.
})();
