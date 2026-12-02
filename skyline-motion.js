(() => {
  const canvas = document.getElementById('scene-particles');
  const toggle = document.getElementById('motion-toggle');
  const scene = canvas.closest('.hero-visual');
  const welcome = scene.closest('#welcome');
  const photo = scene.querySelector('img');
  const context = canvas.getContext('2d');
  if (!context) return;

  const colors = ['#8fceff', '#c9f5ff', '#ffe0a1'];
  const sample = document.createElement('canvas');
  const sampler = sample.getContext('2d', { willReadFrequently: true });
  if (!sampler) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const hover = matchMedia('(hover: hover) and (pointer: fine)');

  let width = 0;
  let height = 0;
  let groups = [];
  let visible = false;
  let paused = false;
  let frame = 0;
  let previousFrame = 0;
  let formedAt = 0;
  let pointer = null;
  try { paused = localStorage.getItem('career-radar-motion') === 'paused'; } catch {}

  function sampleScene(w, h) {
    const step = Math.max(7, Math.sqrt(w * h / 5600));
    const columns = Math.ceil(w / step);
    const rows = Math.ceil(h / step);
    const scale = Math.max(w / photo.naturalWidth, h / photo.naturalHeight);
    const cropWidth = w / scale;
    const cropHeight = h / scale;
    sample.width = columns;
    sample.height = rows;
    // Match the cover crop used by the image layer below the particles.
    sampler.drawImage(photo, (photo.naturalWidth - cropWidth) * .64, (photo.naturalHeight - cropHeight) * .5,
      cropWidth, cropHeight, 0, 0, columns, rows);
    const pixels = sampler.getImageData(0, 0, columns, rows).data;
    const brightness = index => .2126 * pixels[index] + .7152 * pixels[index + 1] + .0722 * pixels[index + 2];
    const points = colors.map(() => []);

    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < columns - 1; column++) {
        const index = (row * columns + column) * 4;
        const light = brightness(index);
        const contrast = Math.max(Math.abs(light - brightness(index + 4)),
          Math.abs(light - brightness(index + columns * 4)));
        const density = contrast > 23 ? .68 : contrast > 10 ? .33 : light > 150 ? .09 : .028;
        if (light < 36 || Math.random() > density) continue;
        const warm = pixels[index] > pixels[index + 2] + 17;
        points[warm ? 2 : light > 155 ? 1 : 0].push({
          x: (column + .5) * w / columns,
          y: (row + .5) * h / rows,
          opacity: Math.min(.8, .18 + light / 420 + contrast / 480),
          radius: .5 + Math.random() * (contrast > 23 ? 1.45 : .8),
          phase: Math.random() * Math.PI * 2,
          drift: 1.2 + Math.random() * 4.5,
          fromX: (Math.random() - .5) * 90,
          fromY: (Math.random() - .5) * 56,
        });
      }
    }
    return points;
  }

  function paint(now, assembling) {
    context.clearRect(0, 0, width, height);
    const settling = assembling ? Math.max(0, 1 - (now - formedAt) / 1800) ** 2 : 0;
    const time = now * .001;
    for (const [index, points] of groups.entries()) {
      context.fillStyle = colors[index];
      for (const point of points) {
        const wave = time * .74 + point.phase;
        let x = point.x + Math.sin(wave) * point.drift + point.fromX * settling;
        let y = point.y + Math.cos(wave * .8) * point.drift * .72 + point.fromY * settling;
        if (pointer) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const repel = Math.max(0, 1 - Math.hypot(dx, dy) / 112) * .62;
          x += dx * repel;
          y += dy * repel;
        }
        context.globalAlpha = point.opacity * (.68 + .32 * Math.sin(wave * 1.3));
        const size = point.radius * 1.55;
        context.fillRect(x - size / 2, y - size / 2, size, size);
      }
    }
    context.globalAlpha = 1;
  }

  function draw(now) {
    frame = 0;
    if (!shouldPlay()) return;
    if (now - previousFrame >= 1000 / 32) {
      previousFrame = now;
      paint(now, true);
    }
    frame = requestAnimationFrame(draw);
  }

  function shouldPlay() {
    return groups.length > 0 && visible && !document.hidden && !welcome.hidden && !paused && !motion.matches;
  }

  function syncPlayback() {
    const enabled = groups.length > 0 && !motion.matches;
    canvas.hidden = !enabled;
    toggle.hidden = !enabled;
    if (enabled) scene.dataset.particles = 'ready';
    else delete scene.dataset.particles;
    toggle.textContent = paused ? '播放动效' : '暂停动效';
    scene.classList.toggle('motion-paused', paused);
    if (shouldPlay() && !frame) frame = requestAnimationFrame(draw);
    else if (!shouldPlay() && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function populate() {
    const w = scene.clientWidth;
    const h = scene.clientHeight;
    if (!w || !h || !photo.naturalWidth || motion.matches || (w === width && h === height)) return;
    try {
      const sampled = sampleScene(w, h);
      if (!sampled.some(points => points.length)) return;
      groups = sampled;
    } catch {
      return;
    }
    width = w;
    height = h;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    formedAt = performance.now();
    paint(formedAt, !paused);
    syncPlayback();
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('career-radar-motion', paused ? 'paused' : 'playing'); } catch {}
    syncPlayback();
  });
  scene.addEventListener('pointermove', event => {
    if (!hover.matches || event.pointerType !== 'mouse' || !shouldPlay()) return;
    const bounds = scene.getBoundingClientRect();
    pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  });
  scene.addEventListener('pointerleave', () => { pointer = null; });
  motion.addEventListener('change', () => {
    if (!motion.matches) populate();
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(scene);
  new ResizeObserver(populate).observe(scene);
  photo.addEventListener('load', populate);
  populate();
})();
