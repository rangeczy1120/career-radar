/* MOOWORK 首页滚动叙事
 * 原生滚动 + rAF 进度变量；不劫持滚动。
 * 调试标签只在 ?debug=1 时显示。
 */
(() => {
  const debug = new URLSearchParams(location.search).has('debug');
  if (debug) document.body.classList.add('debug');

  const header = document.querySelector('.home-header');
  const hero = document.querySelector('.scene-hero');
  const scenes = [...document.querySelectorAll('.scroll-scene')];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = matchMedia('(max-width: 900px)');
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  let raf = 0;

  function update() {
    raf = 0;
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
    if (reduce.matches || narrow.matches) return;

    const vh = window.innerHeight;
    if (hero) {
      hero.style.setProperty('--hero-p', clamp(window.scrollY / Math.max(vh, 1), 0, 1).toFixed(4));
    }
    for (const scene of scenes) {
      const rect = scene.getBoundingClientRect();
      const distance = Math.max(scene.offsetHeight - vh, 1);
      const p = clamp(-rect.top / distance, 0, 1);
      scene.style.setProperty('--p', p.toFixed(4));
    }
  }

  function schedule() {
    if (!raf) raf = requestAnimationFrame(update);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduce.addEventListener?.('change', schedule);
  narrow.addEventListener?.('change', schedule);
  update();
})();
