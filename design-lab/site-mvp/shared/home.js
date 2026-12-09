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
    const times = [1.8, 2.5, 3.15, 3.8, 4.3];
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
        end: 'bottom bottom',
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: syncIndustry,
        onRefresh: syncIndustry
      }
    });

    openingTl
      .to('.hero-wordmark', { scale: 2.8, yPercent: -4, ease: 'none', duration: 1.4 }, 0)
      .to('.hero-collage', { scale: 1.07, y: -28, opacity: .55, ease: 'none', duration: 1.4 }, 0)
      .to('.hero-bg', { scale: 1.05, ease: 'none', duration: 1.4 }, 0)
      .to('.hero-statement, .hero-top, .hero-foot', { opacity: 0, y: -18, ease: 'none', duration: .4 }, 0)
      .to(industryLayer, { clipPath: 'circle(150% at 50% 50%)', duration: .95, ease: 'power2.inOut' }, .8)
      .to('.hero', { opacity: 0, duration: .3 }, 1.35)
      .to('.ind-bg', { opacity: 0, duration: .5 }, 1.35)
      .to(wheel, { rotation: -72, duration: .4, ease: 'power2.inOut' }, 1.8)
      .to(wheel, { rotation: -144, duration: .4, ease: 'power2.inOut' }, 2.45)
      .to(wheel, { rotation: -216, duration: .4, ease: 'power2.inOut' }, 3.1)
      .to(wheel, { rotation: -288, duration: .4, ease: 'power2.inOut' }, 3.75)
      .to({}, { duration: .7 }, 4.15);

    openingTl.eventCallback('onUpdate', syncIndustry);
    openingST = openingTl.scrollTrigger;
    setIndustry(0);
    syncIndustry();

    // Project 01: document unfolding.
    gsap.from('.project-a .project-media', {
      clipPath: 'inset(0 0 100% 0)', y: 34, duration: .9, ease: 'power3.out',
      scrollTrigger: { trigger: '.project-a', start: 'top 80%', once: true }
    });
    gsap.timeline({ scrollTrigger: { trigger: '.project-a', start: 'top 74%', once: true } })
      .fromTo('.project-a .doc-stack i', { y: -40, rotate: -5, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, stagger: .12, duration: .45, ease: 'power2.out' })
      .to('.project-a .doc-stack i', { x: -36, opacity: 0, stagger: .08, duration: .42 }, .8);
    gsap.from('.project-a .frame-detail', {
      y: 26, opacity: 0, delay: .18, duration: .55, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-a', start: 'top 72%', once: true }
    });
    gsap.from('.project-a .project-meta > *', {
      y: 18, opacity: 0, stagger: .06, duration: .5, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-a', start: 'top 74%', once: true }
    });

    // Project 02: layered matching.
    gsap.from('.project-b .project-media', {
      x: 54, opacity: 0, scale: .97, duration: .85, ease: 'power3.out',
      scrollTrigger: { trigger: '.project-b', start: 'top 80%', once: true }
    });
    gsap.fromTo('.project-b .match-layer span', { x: 24, y: 18, opacity: 0 }, { x: 0, y: 0, opacity: 1, stagger: .13, duration: .5, ease: 'power2.out', scrollTrigger: { trigger: '.project-b', start: 'top 72%', once: true } });
    gsap.from('.project-b .frame-detail', {
      x: -30, opacity: 0, delay: .16, duration: .6, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-b', start: 'top 72%', once: true }
    });
    gsap.from('.project-b .project-meta > *', {
      y: 20, opacity: 0, stagger: .07, duration: .55, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-b', start: 'top 76%', once: true }
    });

    // Project 03: resume assembly.
    gsap.from('.project-c .project-media', {
      clipPath: 'inset(0 0 100% 0)', y: 40, duration: .95, ease: 'power3.out',
      scrollTrigger: { trigger: '.project-c', start: 'top 80%', once: true }
    });
    gsap.fromTo('.project-c .assemble-layer span', { y: 20, opacity: 0 }, { y: 0, opacity: 1, stagger: .13, duration: .5, ease: 'power2.out', scrollTrigger: { trigger: '.project-c', start: 'top 72%', once: true } });
    gsap.from('.project-c .frame-detail', {
      scale: .94, opacity: 0, delay: .2, duration: .6, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-c', start: 'top 72%', once: true }
    });
    gsap.from('.project-c .project-meta-row > *, .project-c .project-compare > *', {
      y: 18, opacity: 0, stagger: .07, duration: .55, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-compare', start: 'top 84%', once: true }
    });

    // Full-bleed photo bridge.
    gsap.to('.bridge-bg img', {
      yPercent: 6,
      scale: 1.04,
      ease: 'none',
      scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.fromTo('.bridge-inner', { y: '42vh' }, {
      y: '-42vh',
      ease: 'none',
      scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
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
