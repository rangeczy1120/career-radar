/* MOOWORK 首页：原生滚动、独立行业转盘、作品集
 * 首页无长 sticky opening；只有行业区使用独立短 sticky。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  const industryLayer = document.querySelector('.industry-section');
  const wheel = document.querySelector('#industry-wheel');
  const items = [...document.querySelectorAll('.industry-item')];
  const cards = [...document.querySelectorAll('.wheel-card')];
  const countEl = document.querySelector('.industry-count');
  let currentIndustry = 0;
  let industryST = null;

  const setIndustry = index => {
    const i = Math.max(0, Math.min(items.length - 1, index));
    if (i === currentIndustry) return;
    currentIndustry = i;
    items.forEach((el, j) => el.classList.toggle('is-active', j === i));
    cards.forEach((el, j) => el.classList.toggle('is-active', j === i));
    if (countEl) countEl.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
  };

  const jumpIndustry = direction => {
    if (!industryST) return;
    const target = Math.max(0, Math.min(items.length - 1, currentIndustry + direction));
    if (target === currentIndustry) return;
    const progress = target / Math.max(1, items.length - 1);
    const y = industryST.start + (industryST.end - industryST.start) * progress;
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
      y: 22,
      duration: .75,
      stagger: .06,
      ease: 'power2.out',
      delay: .1
    });

    // Hero scrolls away normally; the wordmark grows while it leaves.
    gsap.timeline({
      scrollTrigger: { trigger: '.hero', start: 'top 66px', end: 'bottom bottom', scrub: true }
    })
      .to('.hero-wordmark', { scale: 2.2, yPercent: -3, ease: 'none' }, 0)
      .to('.hero-collage', { y: -36, scale: 1.02, ease: 'none' }, 0)
      .to('.hero-statement', { y: -24, opacity: .35, ease: 'none' }, 0)
      .to('.hero-top, .hero-foot', { opacity: .35, ease: 'none' }, 0);

    // Industry: independent short sticky, continuous direct rotation.
    function syncWheel(progress) {
      if (!wheel) return;
      const rotation = -288 * Math.min(1, progress / .85);
      gsap.set(wheel, { rotation });
      wheel.style.setProperty('--wheel-rot', rotation + 'deg');
      setIndustry(Math.round(-rotation / 72));
    }

    if (industryLayer && wheel && items.length) {
      gsap.set(wheel, { rotation: 0 });
      industryST = ScrollTrigger.create({
        trigger: industryLayer,
        start: 'top 66px',
        end: 'bottom bottom',
        scrub: true,
        onRefresh: self => syncWheel(self.progress),
        onUpdate: self => syncWheel(self.progress)
      });
      syncWheel(0);
    }

    // Bridge: normal flow; the image moves a little inside its overscan.
    gsap.fromTo('.bridge-bg img',
      { yPercent: -4 },
      {
        yPercent: 4,
        ease: 'none',
        scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    gsap.from('.bridge-inner .line > span', {
      yPercent: 105,
      duration: .9,
      stagger: .12,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.photo-bridge', start: 'top 65%', once: true }
    });
    gsap.fromTo('.bridge-inner',
      { y: '12vh' },
      {
        y: '-12vh',
        ease: 'none',
        scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
      });

    // Project 01: large UI panel reveals from the bottom; no floating labels.
    gsap.fromTo('.project-a .project-media', { clipPath: 'inset(0 0 100% 0)' }, {
      clipPath: 'inset(0 0 0% 0)', ease: 'none',
      scrollTrigger: { trigger: '.project-a', start: 'top 76%', end: 'bottom 45%', scrub: true }
    });
    gsap.fromTo('.project-a .project-media img', { scale: 1.05 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.project-a', start: 'top 76%', end: 'bottom 45%', scrub: true }
    });
    gsap.from('.project-a .project-meta > *', {
      y: 18, opacity: 0, stagger: .06, duration: .5, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-a', start: 'top 70%', once: true }
    });

    // Project 02: large UI panel reveals laterally.
    gsap.fromTo('.project-b .project-media', { clipPath: 'inset(0 100% 0 0)' }, {
      clipPath: 'inset(0 0% 0 0)', ease: 'none',
      scrollTrigger: { trigger: '.project-b', start: 'top 76%', end: 'bottom 45%', scrub: true }
    });
    gsap.fromTo('.project-b .project-media img', { x: 28, scale: 1.03 }, {
      x: 0, scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.project-b', start: 'top 76%', end: 'bottom 45%', scrub: true }
    });
    gsap.from('.project-b .project-meta > *', {
      y: 18, opacity: 0, stagger: .06, duration: .5, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-b', start: 'top 70%', once: true }
    });

    // Project 03: large document reveals; compare strip follows.
    gsap.fromTo('.project-c .project-media', { clipPath: 'inset(0 0 100% 0)' }, {
      clipPath: 'inset(0 0 0% 0)', ease: 'none',
      scrollTrigger: { trigger: '.project-c', start: 'top 76%', end: 'bottom 45%', scrub: true }
    });
    gsap.fromTo('.project-c .project-media img', { scale: 1.04 }, {
      scale: 1, ease: 'none',
      scrollTrigger: { trigger: '.project-c', start: 'top 76%', end: 'bottom 45%', scrub: true }
    });
    gsap.from('.project-c .project-meta-row > *, .project-c .project-compare > *', {
      y: 18, opacity: 0, stagger: .06, duration: .5, ease: 'power2.out',
      scrollTrigger: { trigger: '.project-c', start: 'top 70%', once: true }
    });

    // Final.
    gsap.to('.final-bg img', {
      scale: 1.08,
      yPercent: 3,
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

    return () => {
      industryST = null;
      document.body.classList.remove('gsap-ready');
    };
  });
})();
