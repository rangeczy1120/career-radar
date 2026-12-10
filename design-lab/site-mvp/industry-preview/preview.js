(() => {
  const story = document.querySelector('.pv-story');
  const wheel = document.getElementById('wheel');
  const items = [...document.querySelectorAll('.pv-item')];
  const cards = [...document.querySelectorAll('.pv-card')];
  const count = document.querySelector('.pv-count');
  const bar = document.querySelector('.pv-progress i');
  const stage = document.querySelector('.pv-sticky');
  const theme = document.body.dataset.theme;
  const envColors = [[28,43,36],[28,36,45],[31,34,32],[42,35,29],[32,38,34]];
  let current = 0, p = 0, sp = 0, last = performance.now();

  const clamp = v => Math.max(0, Math.min(1, v));
  function setActive(i) {
    i = Math.max(0, Math.min(items.length - 1, i));
    if (i === current) return;
    current = i;
    items.forEach((el, j) => el.classList.toggle('on', j === i));
    cards.forEach((el, j) => el.classList.toggle('on', j === i));
    if (count) count.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
  }
  function measure() {
    const r = story.getBoundingClientRect();
    p = clamp(-r.top / Math.max(1, story.offsetHeight - innerHeight));
  }
  function envAt(rotProg) {
    if (theme !== 'c') return;
    const pos = Math.max(0, Math.min(4, rotProg * 4));
    const i = Math.floor(pos), j = Math.min(4, i + 1), t = pos - i;
    const a = envColors[i], b = envColors[j];
    const c = a.map((v, k) => Math.round(v + (b[k] - v) * t));
    stage.style.setProperty('--env', `rgb(${c[0]} ${c[1]} ${c[2]})`);
    stage.style.setProperty('--env-a', '1');
  }
  function render() {
    const rotProg = clamp(sp / .85);
    const rot = -288 * rotProg;
    if (wheel) {
      wheel.style.setProperty('--rot', rot + 'deg');
      wheel.style.transform = `rotate(${rot}deg)`;
    }
    setActive(Math.round(-rot / 72));
    envAt(rotProg);
    if (bar) bar.style.transform = `scaleX(${sp})`;
  }
  function loop(now) {
    const dt = Math.min(64, now - last); last = now;
    measure();
    sp += (p - sp) * (1 - Math.pow(.86, dt / 16.7));
    if (Math.abs(p - sp) < .0002) sp = p;
    render();
    requestAnimationFrame(loop);
  }
  const go = i => {
    const target = Math.max(0, Math.min(items.length - 1, i));
    const range = story.offsetHeight - innerHeight;
    const y = story.offsetTop + (target / (items.length - 1)) * .85 * range;
    window.scrollTo({ top: y, behavior: 'smooth' });
  };
  document.querySelector('.pv-prev')?.addEventListener('click', () => go(current - 1));
  document.querySelector('.pv-next')?.addEventListener('click', () => go(current + 1));
  addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
  });
  setActive(0);
  requestAnimationFrame(loop);
})();
