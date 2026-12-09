/* MOOWORK 首页滚动与揭示
 * GSAP ScrollTrigger 只在桌面且未减少动态时启用。
 * 无 GSAP / 移动端 / reduced-motion：CSS 纵向 fallback，内容完整可用。
 */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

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

    // Hero title: scroll-linked scale/translation; text remains static until exit.
    gsap.timeline({
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true }
    })
      .to('.hero-wordmark', { scale: 1.055, y: -70, opacity: .32, ease: 'none' }, 0)
      .to('.hero-statement', { y: -22, opacity: .5, ease: 'none' }, 0)
      .to('.hero-top, .hero-foot', { opacity: .2, ease: 'none' }, 0);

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
        const inner = panel.querySelector('.paper-stack, .job-table, .resume-paper');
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
        if (inner) {
          gsap.to(inner, {
            y: -18,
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

    // Text reveals for story and archive (not pinned, ordinary scroll).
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
    gsap.from('.archive-row', {
      y: 14,
      opacity: 0,
      stagger: .04,
      duration: .4,
      ease: 'power2.out',
      scrollTrigger: { trigger: '.archive-list', start: 'top 84%', once: true }
    });

    return () => {
      document.body.classList.remove('gsap-ready');
    };
  });
})();
