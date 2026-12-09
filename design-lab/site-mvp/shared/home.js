/* MOOWORK 首页滚动与揭示
 * GSAP ScrollTrigger 只在桌面且未减少动态时启用。
 * 无 GSAP / 移动端 / reduced-motion：纵向或自然横滑 fallback，内容完整可用。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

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

  // Industry keyboard access; desktop gets scroll-driven pin, mobile keeps native swipe.
  const stripEl = document.querySelector('.industry-strip');
  const panels = stripEl ? [...stripEl.querySelectorAll('.industry-panel')] : [];
  let industryIndex = 0;
  let industryST = null;
  let industryDistance = 0;

  const scrollNativeTo = index => {
    if (!stripEl) return;
    const panel = panels[Math.max(0, Math.min(panels.length - 1, index))];
    if (!panel) return;
    stripEl.scrollTo({
      left: panel.offsetLeft + panel.offsetWidth / 2 - stripEl.clientWidth / 2,
      behavior: 'smooth'
    });
  };

  if (stripEl) {
    stripEl.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const direction = event.key === 'ArrowRight' ? 1 : -1;
      if (industryST) {
        const total = industryST.end - industryST.start;
        const target = Math.max(0, Math.min(panels.length - 1, industryIndex + direction));
        const progress = (target / Math.max(1, panels.length - 1)) * 0.84;
        window.scrollTo({ top: industryST.start + total * progress, behavior: 'smooth' });
      } else {
        scrollNativeTo(industryIndex + direction);
      }
    });
  }

  if (!gsap || !ScrollTrigger || reduce.matches) return;
  gsap.registerPlugin(ScrollTrigger);

  const mm = gsap.matchMedia();

  mm.add('(min-width: 901px) and (prefers-reduced-motion: no-preference)', () => {
    document.body.classList.add('gsap-ready');

    // Hero: staggered photo collage, then scroll-linked scale/translation.
    gsap.from('.shot', {
      autoAlpha: 0,
      y: 24,
      clipPath: 'inset(0 0 100% 0)',
      duration: .8,
      stagger: .06,
      ease: 'power3.out',
      delay: .1
    });

    // Camera push into the wordmark: the type stays the subject and keeps
    // growing beyond the viewport; the collage only drifts underneath.
    gsap.set('.hero-wordmark', { transformOrigin: '42% 38%' });
    const heroTl = gsap.timeline({
      scrollTrigger: {
        trigger: '.hero', start: 'top top', end: '+=100%', scrub: 1,
        pin: true, anticipatePin: 1, invalidateOnRefresh: true
      }
    });
    heroTl
      .to('.hero-wordmark', { scale: 4.4, yPercent: -6, ease: 'none' }, 0)
      .to('.hero-collage', { scale: 1.07, y: -28, opacity: .55, ease: 'none' }, 0)
      .to('.hero-bg', { scale: 1.05, ease: 'none' }, 0)
      .to('.hero-statement, .hero-top, .hero-foot', { opacity: 0, y: -18, ease: 'none', duration: .35 }, 0);

    // Industry: vertical scroll drives horizontal art strip while pinned.
    const pin = document.querySelector('#industry-pin');
    const progressBar = document.querySelector('.industry-progress i');
    const countEl = document.querySelector('.industry-count');
    const travel = .84;
    let industryRefreshInit = null;

    if (pin && stripEl && panels.length) {
      const setCount = index => {
        if (countEl) countEl.textContent = String(index + 1).padStart(2, '0') + ' / ' + String(panels.length).padStart(2, '0');
      };
      const measure = () => {
        gsap.set(stripEl, { x: 0 });
        industryDistance = Math.max(0, stripEl.scrollWidth - innerWidth);
      };
      const onRefreshInit = () => measure();
      industryRefreshInit = onRefreshInit;
      measure();

      industryST = ScrollTrigger.create({
        trigger: pin,
        start: 'top top',
        end: () => '+=' + (industryDistance + innerHeight * .3),
        pin: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: measure,
        onUpdate: self => {
          const p = Math.min(1, self.progress / travel);
          gsap.set(stripEl, { x: -industryDistance * p, force3D: true });
          if (progressBar) progressBar.style.transform = 'scaleX(' + p + ')';
          const index = Math.min(panels.length - 1, Math.round(p * (panels.length - 1)));
          if (index !== industryIndex) {
            industryIndex = index;
            setCount(index);
          }
        }
      });

      ScrollTrigger.addEventListener('refreshInit', onRefreshInit);
      setCount(0);
    }

    // Works: sticky product showcase with three stable stages.
    const wrap = document.querySelector('.works-showcase-wrap');
    const steps = [...document.querySelectorAll('.works-step')];
    const frames = [...document.querySelectorAll('.works-frame')];
    const dots = [...document.querySelectorAll('.works-dots i')];
    let active = 0;

    const setActive = index => {
      const i = Math.max(0, Math.min(2, index));
      if (i === active) return;
      active = i;
      steps.forEach((el, j) => el.classList.toggle('is-active', j === i));
      frames.forEach((el, j) => el.classList.toggle('is-active', j === i));
      dots.forEach((el, j) => el.classList.toggle('is-active', j === i));
    };

    if (wrap && steps.length === 3 && frames.length === 3) {
      ScrollTrigger.create({
        trigger: wrap,
        start: 'top 66px',
        end: 'bottom bottom',
        onUpdate: self => {
          const index = Math.min(2, Math.floor(self.progress * 3 * .9999));
          setActive(index);
        }
      });
    }

    // Value: stepped text and document comparison reveal.
    gsap.from('.value-head h2', {
      y: 30, opacity: 0, duration: .7, ease: 'power3.out',
      scrollTrigger: { trigger: '.value', start: 'top 74%', once: true }
    });
    gsap.from('.value-item', {
      y: 22, opacity: 0, duration: .55, stagger: .08, ease: 'power2.out',
      scrollTrigger: { trigger: '.value-grid', start: 'top 84%', once: true }
    });
    gsap.from('.compare-card', {
      y: 26, opacity: 0, duration: .6, stagger: .12, ease: 'power2.out',
      scrollTrigger: { trigger: '.value-compare', start: 'top 84%', once: true }
    });

    // Final: gentle background scale and line-by-line title reveal.
    gsap.to('.final-bg img', {
      scale: 1.08, yPercent: 4, ease: 'none',
      scrollTrigger: { trigger: '.final-cta', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.from('.final-title .line > span', {
      yPercent: 105, duration: .8, stagger: .1, ease: 'power3.out',
      scrollTrigger: { trigger: '.final-cta', start: 'top 72%', once: true }
    });
    gsap.from('.final-actions', {
      y: 16, opacity: 0, duration: .5, ease: 'power2.out',
      scrollTrigger: { trigger: '.final-cta', start: 'top 58%', once: true }
    });

    return () => {
      if (industryRefreshInit) ScrollTrigger.removeEventListener('refreshInit', industryRefreshInit);
      document.body.classList.remove('gsap-ready');
    };
  });
})();
