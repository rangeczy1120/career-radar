/* MOOWORK 首页滚动与揭示
 * GSAP ScrollTrigger 只在桌面且未减少动态时启用。
 * 无 GSAP / 移动端 / reduced-motion：CSS 纵向 fallback，内容完整可用。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  // Industry strip: native scroll + pointer drag + keyboard, independent of GSAP.
  const strip = document.querySelector('.industry-strip');
  if (strip) {
    const panels = [...strip.querySelectorAll('.industry-panel')];
    let down = false;
    let startX = 0;
    let startScroll = 0;
    let startIndex = 0;
    let moved = 0;

    const indexAtScroll = () => {
      let best = 0;
      let bestDistance = Infinity;
      panels.forEach((panel, index) => {
        const left = panel.offsetLeft + panel.offsetWidth / 2 - innerWidth / 2;
        const distance = Math.abs(strip.scrollLeft - left);
        if (distance < bestDistance) {
          best = index;
          bestDistance = distance;
        }
      });
      return best;
    };

    const snapTo = index => {
      const target = panels[Math.max(0, Math.min(panels.length - 1, index))];
      if (!target) return;
      strip.scrollTo({
        left: target.offsetLeft + target.offsetWidth / 2 - innerWidth / 2,
        behavior: 'smooth'
      });
    };

    strip.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      down = true;
      moved = 0;
      startX = event.clientX;
      startScroll = strip.scrollLeft;
      startIndex = indexAtScroll();
      strip.classList.add('dragging');
      strip.setPointerCapture?.(event.pointerId);
    });

    strip.addEventListener('pointermove', event => {
      if (!down) return;
      const delta = event.clientX - startX;
      moved = Math.max(moved, Math.abs(delta));
      if (moved > 4) {
        event.preventDefault();
        strip.scrollLeft = startScroll - delta;
      }
    });

    const endDrag = event => {
      if (!down) return;
      down = false;
      strip.classList.remove('dragging');
      if (moved > 70) {
        snapTo(startIndex + (event.clientX < startX ? 1 : -1));
      }
    };
    strip.addEventListener('pointerup', endDrag);
    strip.addEventListener('pointercancel', endDrag);

    strip.addEventListener('click', event => {
      if (moved > 6) {
        event.preventDefault();
        event.stopPropagation();
        moved = 0;
      }
    }, true);

    strip.addEventListener('keydown', event => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      snapTo(indexAtScroll() + (event.key === 'ArrowRight' ? 1 : -1));
    });
  }

  // Baseline text/row reveal that does not depend on GSAP.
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

    // Hero: staggered photo matrix, then scroll-linked scale/translation.
    gsap.from('.tile', {
      clipPath: 'inset(0 0 100% 0)',
      y: 26,
      opacity: 0,
      duration: .85,
      stagger: .065,
      ease: 'power3.out',
      delay: .12
    });

    gsap.timeline({
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    })
      .to('.hero-wordmark', { scale: 1.055, y: -70, opacity: .32, ease: 'none' }, 0)
      .to('.hero-statement', { y: -22, opacity: .5, ease: 'none' }, 0)
      .to('.hero-matrix', { y: 70, opacity: .45, ease: 'none' }, 0)
      .to('.hero-top, .hero-foot', { opacity: .2, ease: 'none' }, 0);

    // Industry strip: mask reveal + slow image drift on entry.
    gsap.utils.toArray('.industry-panel').forEach((panel, i) => {
      gsap.from(panel, {
        clipPath: 'inset(0 0 0 100%)',
        duration: .9,
        delay: i * .07,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.industries', start: 'top 78%', once: true }
      });
    });

    // Horizontal portfolio: pin the section and scrub the track.
    const pin = document.querySelector('.works-pin');
    const track = document.querySelector('.works-track');
    const panels = gsap.utils.toArray('.work-panel');
    if (pin && track && panels.length) {
      const distance = () => Math.max(0, track.scrollWidth - window.innerWidth);
      const scrollTween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: pin,
          start: 'top top',
          end: () => '+=' + distance(),
          scrub: 1,
          pin: true,
          anticipatePin: 1,
          invalidateOnRefresh: true
        }
      });

      panels.forEach(panel => {
        const cover = panel.querySelector('.work-cover');
        const layer = panel.querySelector('.cover-layer');
        const caption = panel.querySelector('.cover-caption');
        if (cover) {
          gsap.fromTo(cover,
            { clipPath: 'inset(0 100% 0 0)' },
            {
              clipPath: 'inset(0 0% 0 0)',
              ease: 'none',
              scrollTrigger: {
                trigger: panel,
                containerAnimation: scrollTween,
                start: 'left 88%',
                end: 'left 42%',
                scrub: true
              }
            });
        }
        if (layer) {
          gsap.to(layer, {
            x: -36,
            ease: 'none',
            scrollTrigger: {
              trigger: panel,
              containerAnimation: scrollTween,
              start: 'left right',
              end: 'right left',
              scrub: true
            }
          });
        }
        if (caption) {
          gsap.to(caption, {
            y: -10,
            ease: 'none',
            scrollTrigger: {
              trigger: panel,
              containerAnimation: scrollTween,
              start: 'left right',
              end: 'right left',
              scrub: true
            }
          });
        }
      });
    }

    // Story: background drift and stepped text reveal on ordinary scroll.
    gsap.to('.story-bg img', {
      yPercent: 8,
      scale: 1.06,
      ease: 'none',
      scrollTrigger: { trigger: '.story', start: 'top bottom', end: 'bottom top', scrub: true }
    });
    gsap.utils.toArray('.story-step').forEach((el, i) => {
      gsap.from(el, {
        y: 24,
        opacity: 0,
        duration: .55,
        delay: i * .06,
        ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top 84%', once: true }
      });
    });

    // Final CTA: line-by-line entrance.
    gsap.from('.final-cta h2, .final-cta .final-actions', {
      y: 28,
      opacity: 0,
      duration: .7,
      stagger: .1,
      ease: 'power3.out',
      scrollTrigger: { trigger: '.final-cta', start: 'top 80%', once: true }
    });

    return () => {
      document.body.classList.remove('gsap-ready');
    };
  });
})();
