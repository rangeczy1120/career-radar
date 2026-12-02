(() => {
  const canvas = document.getElementById('scene-particles');
  const toggle = document.getElementById('motion-toggle');
  const scene = canvas.closest('.hero-visual');
  const welcome = scene.closest('#welcome');
  const photo = scene.querySelector('img');
  const context = canvas.getContext('2d');
  const sample = document.createElement('canvas');
  const sampler = sample.getContext('2d', { willReadFrequently: true });
  if (!context || !sampler) {
    photo.hidden = false;
    return;
  }
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  let width = 0;
  let height = 0;
  let groups = new Map();
  let visible = false;
  let paused = false;
  let frame = 0;
  let previousFrame = 0;
  let formedAt = 0;
  const pointer = { x: 0, y: 0, active: false, strength: 0 };
  try { paused = localStorage.getItem('career-radar-motion') === 'paused'; } catch {}

  function sampleScene(w, h) {
    const step = Math.max(3.65, Math.sqrt(w * h / 22_000));
    const columns = Math.ceil(w / step);
    const rows = Math.ceil(h / step);
    const pitch = Math.min(w / columns, h / rows);
    const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
    const cropWidth = w / scale;
    const cropHeight = h / scale;
    sample.width = columns;
    sample.height = rows;
    // Keep the source framing and rebuild the entire visible crop as particles.
    sampler.drawImage(photo, (photo.naturalWidth - cropWidth) * .64, (photo.naturalHeight - cropHeight) * .5,
      cropWidth, cropHeight, 0, 0, columns, rows);
    const pixels = sampler.getImageData(0, 0, columns, rows).data;
    const quantize = value => Math.min(255, Math.round(value / 16) * 16);
    const points = new Map();

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const i = (row * columns + column) * 4;
        const light = (.2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2]) / 255;
        const color = 'rgb(' + quantize(pixels[i] + 5) + ' ' + quantize(pixels[i + 1] + 6) + ' ' + quantize(pixels[i + 2] + 8) + ')';
        const x = (column + .5) * w / columns;
        const y = (row + .5) * h / rows;
        if (!points.has(color)) points.set(color, []);
        points.get(color).push({
          x, y,
          size: pitch * (.61 + .27 * light + Math.random() * .08),
          phase: 5 * column / columns + 4 * row / rows + Math.random(),
          drift: .7 + Math.random() * 2,
          fromX: (Math.random() - .5) * w * .21 + (x - w / 2) * .13,
          fromY: (Math.random() - .5) * h * .24 + (y - h / 2) * .12,
        });
      }
    }
    return points;
  }

  function paint(now, animate) {
    context.clearRect(0, 0, width, height);
    const settling = animate ? Math.max(0, 1 - (now - formedAt) / 1900) ** 2.4 : 0;
    const time = now * .001;
    const radius = Math.min(150, width * .29);
    if (animate) pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * .21;
    else pointer.strength = 0;
    for (const [color, points] of groups) {
      context.fillStyle = color;
      for (const point of points) {
        let { x, y } = point;
        if (animate) {
          const wave = time * .83 + point.phase;
          x += Math.sin(wave) * point.drift + point.fromX * settling;
          y += Math.cos(wave * .84) * point.drift + point.fromY * settling;
        }
        if (pointer.strength > .015) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          if (Math.abs(dx) < radius && Math.abs(dy) < radius) {
            const spread = Math.max(0, 1 - Math.hypot(dx, dy) / radius) * 1.42 * pointer.strength;
            x += dx * spread;
            y += dy * spread;
          }
        }
        context.fillRect(x - point.size / 2, y - point.size / 2, point.size, point.size);
      }
    }
  }

  function draw(now) {
    frame = 0;
    if (!shouldPlay()) return;
    if (now - previousFrame >= 1000 / 30) {
      previousFrame = now;
      paint(now, true);
    }
    frame = requestAnimationFrame(draw);
  }

  function shouldPlay() {
    return groups.size > 0 && visible && !document.hidden && !welcome.hidden && !paused && !motion.matches;
  }

  function syncPlayback() {
    toggle.hidden = !groups.size || motion.matches;
    toggle.textContent = paused ? '播放动效' : '暂停动效';
    if (groups.size && (paused || motion.matches)) paint(performance.now(), false);
    if (shouldPlay() && !frame) frame = requestAnimationFrame(draw);
    else if (!shouldPlay() && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function populate() {
    const w = scene.clientWidth;
    const h = scene.clientHeight;
    if (!w || !h || !photo.naturalWidth || (w === width && h === height)) return;
    try {
      groups = sampleScene(w, h);
    } catch {
      groups.clear();
      canvas.hidden = true;
      photo.hidden = false;
      syncPlayback();
      return;
    }
    width = w;
    height = h;
    const ratio = Math.min(devicePixelRatio || 1, 1.3);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    formedAt = performance.now();
    paint(formedAt, !paused && !motion.matches);
    photo.hidden = true;
    canvas.hidden = false;
    syncPlayback();
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('career-radar-motion', paused ? 'paused' : 'playing'); } catch {}
    syncPlayback();
  });
  function moveParticles(event) {
    if (!shouldPlay() || event.target.closest('.hero-controls')) {
      pointer.active = false;
      return;
    }
    const bounds = scene.getBoundingClientRect();
    pointer.x = event.clientX - bounds.left;
    pointer.y = event.clientY - bounds.top;
    pointer.active = true;
  }
  scene.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse' || pointer.active) moveParticles(event);
  });
  scene.addEventListener('pointerdown', moveParticles);
  scene.addEventListener('pointerleave', () => { pointer.active = false; });
  scene.addEventListener('pointerup', event => {
    if (event.pointerType !== 'mouse') pointer.active = false;
  });
  scene.addEventListener('pointercancel', () => { pointer.active = false; });
  motion.addEventListener('change', syncPlayback);
  document.addEventListener('visibilitychange', syncPlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) pointer.active = false;
    syncPlayback();
  }).observe(scene);
  new ResizeObserver(populate).observe(scene);
  photo.addEventListener('load', populate);
  populate();
})();
