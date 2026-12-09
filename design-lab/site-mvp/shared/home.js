/* MOOWORK 首页 · 编辑式自然档案
 * 一次标题揭示、视口内轻揭示、装饰标本微小错层。
 * 不锁滚动、不做固定长场景；脚本失败时内容仍完整可见。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const revealItems = [...document.querySelectorAll('.reveal')];

  if (!reduce.matches && 'IntersectionObserver' in window) {
    document.body.classList.add('js-reveal');
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      }
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    revealItems.forEach(el => io.observe(el));
  } else {
    revealItems.forEach(el => el.classList.add('in'));
  }

  if (!reduce.matches) {
    let ticking = false;
    const update = () => {
      const drift = Math.min(window.scrollY * 0.018, 8);
      document.documentElement.style.setProperty('--drift', drift.toFixed(2));
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    }, { passive: true });
    update();
  }
})();
