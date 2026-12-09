/* MOOWORK 首页：连续开场、半圆行业转盘、摄影桥段与作品集
 * GSAP ScrollTrigger 只在桌面且未减少动态时启用。
 * 无 GSAP / 移动端 / reduced-motion：完整纵向内容。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  const industryLayer = document.querySelector('.industry-layer');
  const wheel = document.querySelector('#industry-wheel');
  const items = [...document.querySelectorAll('.industry-item')];
  const cards = [...document.querySelectorAll('.wheel-card')];
  const countEl = document.querySelector('.industry-count');
  let currentIndustry = 0;
  let openingST = null;
  let openingTl = null;

  const setIndustry = index => {
    const i = Math.max(0, Math.min(items.length - 1, index));
    if (i === currentIndustry && countEl.textContent.includes(String(i + 1).padStart(2, '0'))) return;
    currentIndustry = i;
    items.forEach((el, j) => el.classList.toggle('is-active', j === i));
    cards.forEach((el, j) => el.classList.toggle('is-active', j === i));
    if (countEl) countEl.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
  };

  const jumpIndustry = direction => {
    if (!openingTl || !openingST) return;
    const target = Math.max(0, Math.min(items.length - 1, currentIndustry + direction));
    if (target === currentIndustry) return;
    const times = [1.6, 2.25, 2.9, 3.55, 3.95];
    const time = times[target];
    const progress = Math.max(0, Math.min(1, time / openingTl.duration()));
    const y = openingST.start + (openingST.end - openingST.start) * progress;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };

  if (industryLayer) {
    industryLayer.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      jumpIndustry(event.key === 'ArrowRight' ? 1 : -1);
    });
  }
  const prev = document.querySelector('.industry-prev');
  const next = document.querySelector('.industry-next');
  if (prev) prev.addEventListener('click', () => jumpIndustry(-1));
  if (next) next.addEventListener('click', () => jumpIndustry(1));

  // Baseline reveal that does not depend on GSAP.
  if (!reduce.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    document.querySelectorAll('.reveal').forEach(el => io.observe(el));
  }

  if (!gsap || !ScrollTrigger || reduce.matches) return;
  gsap.registerPlugin(ScrollTrigger);

  const mm = gsap.matchMedia();

  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    document.body.classList.add('gsap-ready');

    gsap.from('.shot', {
      autoAlpha: 0,
      y: 24,
      clipPath: 'inset(0 0 100% 0)',
      duration: .8,
      stagger: .06,
      ease: 'power3.out',
      delay: .1
    });

    gsap.set('.hero-wordmark', { transformOrigin: '42% 38%' });
    if (wheel) gsap.set(wheel, { rotation: 0, transformOrigin: '50% 50%' });
    if (industryLayer) gsap.set(industryLayer, { clipPath: 'circle(0% at 64% 50%)' });

    const syncIndustry = () => {
      const rot = wheel ? Number(gsap.getProperty(wheel, 'rotation')) || 0 : 0;
      if (wheel) wheel.style.setProperty('--wheel-rot', rot + 'deg');
      setIndustry(Math.round(-rot / 72));
    };

    // One pinned timeline: wordmark push → circular reveal → wheel rotation.
    openingTl = gsap.timeline({
      scrollTrigger: {
        trigger: '.opening',
        start: 'top 66px',
        end: '+=330%',
        scrub: 1,
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: syncIndustry,
        onRefresh: syncIndustry
      }
    });

    openingTl
      .to('.hero-wordmark', { scale: 4.4, yPercent: -6, ease: 'none', duration: 1 }, 0)
      .to('.hero-collage', { scale: 1.07, y: -28, opacity: .55, ease: 'none', duration: 1 }, 0)
      .to('.hero-bg', { scale: 1.05, ease: 'none', duration: 1 }, 0)
      .to('.hero-statement, .hero-top, .hero-foot', { opacity: 0, y: -18, ease: 'none', duration: .35 }, 0)
      .to(industryLayer, { clipPath: 'circle(150% at 50% 50%)', duration: .75, ease: 'power2.inOut' }, .7)
      .to('.hero', { opacity: 0, duration: .25 }, 1.2)
      .to('.ind-bg', { opacity: 0, duration: .45 }, 1.15)
      .to(wheel, { rotation: -72, duration: .4, ease: 'power2.inOut' }, 1.55)
      .to(wheel, { rotation: -144, duration: .4, ease: 'power2.inOut' }, 2.2)
      .to(wheel, { rotation: -216, duration: .4, ease: 'power2.inOut' }, 2.85)
      .to(wheel, { rotation: -288, duration: .4, ease: 'power2.inOut' }, 3.5)
      .to({}, { duration: .7 }, 3.9);

    openingTl.eventCallback('onUpdate', syncIndustry);
    openingST = openingTl.scrollTrigger;
    setIndustry(0);
    syncIndustry();

    // Portfolio: each project image reveals normally in vertical flow.
    gsap.utils.toArray('.project-media').forEach(el => {
      gsap.from(el, {
        clipPath: 'inset(0 0 100% 0)',
        y: 34,
        duration: .8,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 82%', once: true }
      });
    });

    // Full-bleed photo bridge.
    gsap.to('.bridge-bg img', {
      yPercent: 8,
      scale: 1.04,
      ease: 'none',
      scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.to('.bridge-inner', {
      y: -90,
      ease: 'none',
      scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from('.bridge-inner h2', {
      y: 40,
      opacity: 0,
      duration: .8,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.photo-bridge', start: 'top 70%', once: true }
    });

    // Final.
    gsap.to('.final-bg img', {
      scale: 1.08,
      yPercent: 4,
      ease: 'none',
      scrollTrigger: { trigger: '.final-cta', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from('.final-title .line > span', {
      yPercent: 105,
      duration: .8,
      stagger: .1,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.final-cta', start: 'top 72%', once: true }
    });
    gsap.from('.final-actions', {
      y: 16,
      opacity: 0,
      duration: .5,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.final-cta', start: 'top 58%', once: true }
    });

    return () => {
      openingST = null;
      openingTl = null;
      document.body.classList.remove('gsap-ready');
    };
  });
})();
