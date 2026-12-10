/* MOOWORK 首页：原生滚动、独立行业转盘、作品集
 * 首页无长 sticky opening；只有行业区使用独立短 sticky。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  const industryLayer = document.querySelector('.industry-section');
  const industryEnv = document.querySelector('.ind-env');
  const industryCarry = document.querySelector('.ind-carry');
  const industryPrelude = document.querySelector('.ind-prelude');
  const industryLeft = document.querySelector('.industry-left');
  const industryWheelStage = document.querySelector('.industry-wheel-stage');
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
    const progress = .24 + .64 * (target / Math.max(1, items.length - 1));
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

  // Works gallery: drag / inertia / buttons / keyboard share one state.
  const workGallery = document.querySelector('#work-gallery');
  const workTrack = document.querySelector('#work-track');
  if (workGallery && workTrack) {
    const workCards = [...workTrack.querySelectorAll('.work-card')];
    const workChip = document.querySelector('#work-chip');
    const workCount = document.querySelector('#work-pagecount');
    const workPrev = document.querySelector('.work-prev');
    const workNext = document.querySelector('.work-next');
    const workDotsWrap = document.querySelector('#work-dots');
    if (workDotsWrap && workCards.length) {
      workDotsWrap.innerHTML = workCards.map((card, i) => {
        const title = card.querySelector('.work-feature-copy h3')?.textContent.trim() || `作品 ${i + 1}`;
        return `<button type="button" class="work-dot${i === 0 ? ' is-active' : ''}" data-page="${i}" role="tab" aria-label="作品 ${i + 1}：${title}" aria-selected="${i === 0}"></button>`;
      }).join('');
    }
    const workDots = [...document.querySelectorAll('.work-dot')];
    let x = 0, startX = 0, startTrack = 0, pressed = false, dragging = false, moved = 0, lastX = 0, lastT = 0, velocity = 0, raf = 0, nudgeRaf = 0, nudgeActive = false, userInteracted = false, activePointer = null;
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
      const page = nearestPage();
      workGallery.dataset.active = String(page);
      if (workCount) workCount.textContent = String(page + 1).padStart(2, '0') + ' / ' + String(workCards.length).padStart(2, '0');
      workDots.forEach((dot, i) => {
        const on = i === page;
        dot.classList.toggle('is-active', on);
        dot.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      if (workPrev) workPrev.disabled = page <= 0;
      if (workNext) workNext.disabled = page >= workCards.length - 1;
    };
    const render = () => {
      workTrack.style.transform = 'translate3d(' + x + 'px,0,0)';
    };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    const animateTo = target => {
      stop();
      const from = x, delta = clamp(target) - from, t0 = performance.now(), dur = 460;
      if (Math.abs(delta) < .5) { render(); updateCount(); return; }
      const step = now => {
        const p = Math.min(1, (now - t0) / dur);
        const e = 1 - Math.pow(1 - p, 3);
        x = from + delta * e;
        render(); updateCount();
        raf = p < 1 ? requestAnimationFrame(step) : 0;
      };
      raf = requestAnimationFrame(step);
    };
    const goToPage = i => animateTo(pageX(i));
    const cancelNudge = () => {
      if (!nudgeActive) return;
      nudgeActive = false;
      cancelAnimationFrame(nudgeRaf); nudgeRaf = 0;
      x = 0; render(); updateCount();
    };
    const runNudge = () => {
      if (reduce.matches || userInteracted || nearestPage() !== 0) return;
      nudgeActive = true;
      const amp = innerWidth <= 900 ? -26 : -52;
      const t0 = performance.now(), dur = 1500;
      const step = now => {
        if (!nudgeActive || userInteracted) { nudgeActive = false; nudgeRaf = 0; return; }
        const p = Math.min(1, (now - t0) / dur);
        const e = p < .45
          ? amp * (1 - Math.pow(1 - p / .45, 2))
          : amp * (1 - Math.pow((p - .45) / .55, 2));
        x = e; render();
        if (p < 1) nudgeRaf = requestAnimationFrame(step);
        else { nudgeActive = false; nudgeRaf = 0; x = 0; render(); updateCount(); }
      };
      nudgeRaf = requestAnimationFrame(step);
    };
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
      userInteracted = true; cancelNudge();
      pressed = true; dragging = false; moved = 0; startX = lastX = e.clientX; startTrack = x; lastT = performance.now(); velocity = 0; activePointer = e.pointerId;
      placeChip(e); if (workChip) workChip.textContent = '拖动中'; stop();
    });
    workGallery.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse') placeChip(e);
      if (!pressed) return;
      const dx = e.clientX - startX;
      if (!dragging) {
        if (Math.abs(dx) < 5) return;
        dragging = true; workGallery.classList.add('dragging');
        if (activePointer !== null) workGallery.setPointerCapture?.(activePointer);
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
      if (activePointer !== null) { try { workGallery.releasePointerCapture?.(activePointer); } catch (e) {} activePointer = null; }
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
      userInteracted = true; cancelNudge();
      goToPage(nearestPage() + (e.key === 'ArrowRight' ? 1 : -1));
    });
    if (workPrev) workPrev.addEventListener('click', () => { userInteracted = true; cancelNudge(); goToPage(nearestPage() - 1); });
    if (workNext) workNext.addEventListener('click', () => { userInteracted = true; cancelNudge(); goToPage(nearestPage() + 1); });
    workDots.forEach(dot => dot.addEventListener('click', () => {
      userInteracted = true; cancelNudge();
      goToPage(Number(dot.dataset.page));
    }));
    if (!reduce.matches && 'IntersectionObserver' in window) {
      const nudgeIO = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) { nudgeIO.disconnect(); setTimeout(runNudge, 400); }
        });
      }, { threshold: .35 });
      nudgeIO.observe(workGallery);
    }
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
      // Page 2 -> 3 handoff stretched to ~0-24% of the section (was ~0-12%):
      // the carry photo, green wash and prelude stay readable longer before
      // the wheel takes over, so the scene change no longer jumps in one flick.
      const env = Math.min(1, progress / .22);
      const content = Math.max(0, Math.min(1, (progress - .06) / .18));
      if (industryEnv) industryEnv.style.opacity = String(1 - env);
      const preludeOut = Math.min(1, progress / .08);
      const carryOut = Math.min(1, progress / .14);
      const carryMove = Math.min(1, progress / .20);
      if (industryCarry) {
        industryCarry.style.opacity = String(1 - carryOut);
        industryCarry.style.transform = `translate3d(${-carryMove * 13}vw, ${carryMove * 1.2}vh, 0) scale(${1 - carryMove * .38})`;
      }
      if (industryPrelude) {
        industryPrelude.style.opacity = String(1 - preludeOut);
        industryPrelude.style.transform = `translateY(calc(-50% - ${preludeOut * 18}px))`;
      }
      if (industryLeft) {
        industryLeft.style.opacity = String(content);
        industryLeft.style.transform = `translateY(calc(-50% + ${(1 - content) * 18}px))`;
      }
      if (industryWheelStage) {
        industryWheelStage.style.opacity = String(content);
        industryWheelStage.style.transform = `translate3d(${(1 - content) * 5}vw, 0, 0) scale(${.97 + content * .03})`;
      }
      const rotP = Math.max(0, Math.min(1, (progress - .24) / .64));
      const tintPos = Math.max(0, Math.min(4, rotP * 4));
      const ti = Math.floor(tintPos), tj = Math.min(4, ti + 1), tt = tintPos - ti;
      const tintColors = [[28,43,36],[28,36,45],[31,34,32],[42,35,29],[32,38,34]];
      const tc = tintColors[ti].map((v, k) => Math.round(v + (tintColors[tj][k] - v) * tt));
      if (industryLayer) industryLayer.style.setProperty('--ind-tint', `rgb(${tc[0]} ${tc[1]} ${tc[2]})`);
      const rotation = -288 * rotP;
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

    // Bridge: tall sticky photograph; lines auto-reveal, hold, reset offscreen and replay.
    gsap.fromTo('.bridge-bg img',
      { yPercent: -7, scale: 1.1 },
      {
        yPercent: 7,
        scale: 1.02,
        ease: 'none',
        scrollTrigger: { trigger: '.photo-bridge', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    gsap.set('.bridge-eyebrow', { y: 14, opacity: 0 });
    gsap.set('.bridge-caption', { y: 10, opacity: 0 });
    gsap.set('.bridge-inner .line > span', { yPercent: 110 });
    const bridgeTL = gsap.timeline({ paused: true })
      .to('.bridge-eyebrow', { y: 0, opacity: 1, duration: .5, ease: 'power2.out' }, 0)
      .to('.bridge-inner .line > span', { yPercent: 0, duration: 1.05, stagger: .16, ease: 'power3.out' }, .1)
      .to('.bridge-caption', { y: 0, opacity: 1, duration: .5, ease: 'power2.out' }, .7);
    const bridgeST = ScrollTrigger.create({
      trigger: '.photo-bridge',
      start: 'top 55%',
      end: 'bottom 40%',
      onEnter: () => bridgeTL.restart(),
      onEnterBack: () => bridgeTL.restart()
    });
    const bridgeResetST = ScrollTrigger.create({
      trigger: '.photo-bridge',
      start: 'top bottom',
      end: 'bottom top',
      onLeave: () => bridgeTL.pause(0),
      onLeaveBack: () => bridgeTL.pause(0)
    });
    if (bridgeST.isActive) bridgeTL.restart();

    const bridgeExit = document.querySelector('.bridge-exit');
    const bridgeInner = document.querySelector('.bridge-inner');
    const bridgeExitST = ScrollTrigger.create({
      trigger: '.photo-bridge',
      start: 'top bottom',
      end: 'bottom top',
      onUpdate: self => {
        const p = self.progress;
        const forward = self.direction === 1;
        const exit = forward ? Math.max(0, Math.min(1, (p - .60) / .12)) : 0;
        if (bridgeExit) bridgeExit.style.opacity = String(exit);
        if (bridgeInner) bridgeInner.style.opacity = String(forward ? 1 - Math.max(0, Math.min(1, (p - .64) / .06)) : 1);
      }
    });

    // Works gallery is drag-driven (see below); no scroll-triggered clip reveals.

    // Final: slow camera push, masked line reveal, then note and actions.
    gsap.fromTo('.final-bg img',
      { scale: 1.03, yPercent: 0 },
      {
        scale: 1.1,
        yPercent: 3,
        ease: 'none',
        scrollTrigger: { trigger: '.final-cta', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    gsap.set('.final-title .line > span', { yPercent: 110 });
    gsap.set('.final-note, .final-actions', { y: 16, opacity: 0 });
    const finalTL = gsap.timeline({ paused: true })
      .to('.final-title .line > span', { yPercent: 0, duration: .95, stagger: .15, ease: 'power3.out' }, 0)
      .to('.final-note', { y: 0, opacity: 1, duration: .6, ease: 'power2.out' }, .55)
      .to('.final-actions', { y: 0, opacity: 1, duration: .6, ease: 'power2.out' }, .75);
    // Drive the reveal from the title's live rect instead of a ScrollTrigger:
    // the trigger started as soon as the tall final section touched the
    // viewport edge, so the timeline could finish while the text was still
    // offscreen (the reported "text appears without animation"), and
    // ScrollTrigger's cached positions can become stale after a viewport
    // resize while scrolled near the bottom, leaving the title stuck hidden.
    // A rect check is always current and handles entry, reverse entry,
    // fast jumps and resize through the same branch.
    const finalTitleEl = document.querySelector('.final-title');
    let finalVisible = null;
    let finalResizeTimer = 0;
    const syncFinal = force => {
      if (!finalTitleEl) return;
      const rect = finalTitleEl.getBoundingClientRect();
      const visible = rect.top < innerHeight && rect.bottom > 0;
      if (visible) {
        if (force || finalVisible !== true) finalTL.restart();
      } else if (force || finalVisible !== false) {
        finalTL.pause(0);
      }
      finalVisible = visible;
    };
    const onFinalScroll = () => syncFinal(false);
    const onFinalResize = () => {
      clearTimeout(finalResizeTimer);
      finalResizeTimer = setTimeout(() => syncFinal(true), 180);
    };
    addEventListener('scroll', onFinalScroll, { passive: true });
    addEventListener('resize', onFinalResize);
    syncFinal(false);

    const onPageShow = () => {
      ScrollTrigger.refresh();
      const br = document.querySelector('.photo-bridge');
      const brRect = br ? br.getBoundingClientRect() : null;
      if (brRect) {
        if (brRect.bottom <= 0 || brRect.top >= innerHeight) bridgeTL.pause(0);
        else if (bridgeTL.progress() === 0) bridgeTL.restart();
      }
      syncFinal(true);
    };
    addEventListener('pageshow', onPageShow);

    return () => {
      industryST?.kill();
      bridgeST.kill();
      bridgeResetST.kill();
      bridgeExitST.kill();
      removeEventListener('pageshow', onPageShow);
      removeEventListener('scroll', onFinalScroll);
      removeEventListener('resize', onFinalResize);
      clearTimeout(finalResizeTimer);
      industryST = null;
      document.body.classList.remove('gsap-ready');
    };
  });
})();
