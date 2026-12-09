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

  // Works gallery: drag / inertia / keyboard, ported from prototype B.
  const workGallery = document.querySelector('#work-gallery');
  const workTrack = document.querySelector('#work-track');
  if (workGallery && workTrack) {
    const workCards = [...workTrack.querySelectorAll('.work-card')];
    const workChip = document.querySelector('#work-chip');
    const workCount = document.querySelector('#work-pagecount');
    let x = 0, startX = 0, startTrack = 0, pressed = false, dragging = false, moved = 0, lastX = 0, lastT = 0, velocity = 0, raf = 0;
    const maxX = () => Math.min(0, -(workTrack.scrollWidth - workGallery.clientWidth));
    const clamp = v => Math.max(maxX(), Math.min(0, v));
    const pageX = i => {
      const card = workCards[Math.max(0, Math.min(workCards.length - 1, i))];
      return clamp(-(card.offsetLeft + card.offsetWidth / 2 - workGallery.clientWidth / 2));
    };
    const nearestPage = () => {
      let best = 0, dist = Infinity;
      workCards.forEach((_, i) => { const d = Math.abs(x - pageX(i)); if (d < dist) { dist = d; best = i; } });
      return best;
    };
    const updateCount = () => {
      if (workCount) workCount.textContent = String(nearestPage() + 1).padStart(2, '0') + ' / ' + String(workCards.length).padStart(2, '0');
    };
    const render = () => {
      workTrack.style.transform = 'translate3d(' + x + 'px,0,0)';
      workCards.forEach(card => {
        const img = card.querySelector('img');
        if (img) img.style.transform = 'translate3d(' + (-x * .025) + 'px,0,0)';
      });
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const momentum = () => {
      x = clamp(x + velocity);
      velocity *= .94;
      render(); updateCount();
      raf = Math.abs(velocity) > .1 ? requestAnimationFrame(momentum) : 0;
    };
    const placeChip = e => {
      if (!workChip) return;
      workChip.style.left = e.clientX + 'px';
      workChip.style.top = e.clientY + 'px';
      workChip.classList.add('visible');
    };
    workGallery.addEventListener('dragstart', e => e.preventDefault());
    workGallery.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pressed = true; dragging = false; moved = 0; startX = lastX = e.clientX; startTrack = x; lastT = performance.now(); velocity = 0;
      placeChip(e); if (workChip) workChip.textContent = '拖动中'; workGallery.setPointerCapture?.(e.pointerId); stop();
    });
    workGallery.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') placeChip(e);
      if (!pressed) return;
      const dx = e.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) < 5) return;
        dragging = true; workGallery.classList.add('dragging');
      }
      const now = performance.now();
      moved = Math.max(moved, Math.abs(dx));
      x = clamp(startTrack + dx);
      velocity = (e.clientX - lastX) / Math.max(1, now - lastT) * 16;
      lastX = e.clientX; lastT = now;
      placeChip(e); render(); updateCount();
    });
    const end = () => {
      if (!pressed) return;
      pressed = false;
      if (!dragging) return;
      dragging = false; workGallery.classList.remove('dragging');
      if (workChip) workChip.textContent = '按住拖拽';
      if (!reduce.matches && Math.abs(velocity) > .5) momentum();
    };
    workGallery.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') placeChip(e); });
    workGallery.addEventListener('pointerleave', () => { if (!pressed && workChip) workChip.classList.remove('visible'); });
    workGallery.addEventListener('pointerup', end);
    workGallery.addEventListener('pointercancel', end);
    workGallery.addEventListener('click', e => { if (moved > 6) { e.preventDefault(); e.stopPropagation(); moved = 0; } }, true);
    workGallery.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const step = workCards[0].getBoundingClientRect().width + innerWidth * .03;
      x = clamp(x + (e.key === 'ArrowRight' ? -step : step));
      stop(); render(); updateCount();
    });
    addEventListener('resize', () => { x = clamp(x); render(); updateCount(); });
    render(); updateCount();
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

    // Hero: prototype A's camera push, then the next scene pushes up with resistance.
    gsap.set('.hero-next', { yPercent: 100, visibility: 'visible' });
    gsap.timeline({
      scrollTrigger: { trigger: '.hero', start: 'top 66px', end: 'bottom bottom', scrub: true }
    })
      .to('.hero-wordmark', { scale: 2.6, yPercent: -4, ease: 'none', duration: 1.4 }, 0)
      .to('.hero-collage', { yPercent: -6, ease: 'none', duration: 1.4 }, 0)
      .to('.hero-top, .hero-statement', { y: -30, opacity: 0, ease: 'none', duration: .22 }, 0)
      .to('.hero-main', { yPercent: -24, ease: 'power2.inOut', duration: 1.0 }, .55)
      .to('.hero-foot', { opacity: .2, ease: 'none', duration: .4 }, .8)
      .fromTo('.hero-next', { yPercent: 100 }, { yPercent: 0, ease: 'power2.inOut', duration: 1.0 }, .55)
      .fromTo('.hero-next-copy', { y: 24, opacity: 0 }, { y: 0, opacity: 1, ease: 'power2.out', duration: .25 }, 1.25)
      .to({}, { duration: .2 }, 1.55);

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

    // Works gallery is drag-driven (see below); no scroll-triggered clip reveals.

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
