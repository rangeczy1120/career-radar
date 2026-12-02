(() => {
  const canvas = document.getElementById('river-scene');
  const toggle = document.getElementById('motion-toggle');
  const scene = canvas.closest('.hero-visual');
  const welcome = scene.closest('#welcome');
  const artwork = scene.querySelector('img');
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let crop;
  let visible = false;
  let paused = false;
  let frame = 0;
  let lastDraw = 0;
  try { paused = localStorage.getItem('career-radar-motion') === 'paused'; } catch {}

  function sizeScene() {
    const width = scene.clientWidth;
    const height = scene.clientHeight;
    if (!width || !height || !artwork.naturalWidth || motion.matches) return;
    if (crop?.width === width && crop.height === height) return;
    const scale = Math.max(width / artwork.naturalWidth, height / artwork.naturalHeight);
    const [alignX, alignY] = getComputedStyle(artwork).objectPosition.split(' ').map(value => parseFloat(value) / 100);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    const sourceX = (artwork.naturalWidth - sourceWidth) * alignX;
    const sourceY = (artwork.naturalHeight - sourceHeight) * alignY;
    // The shoreline is at 73% of the source artwork, below all solid buildings.
    const waterTop = Math.max(0, Math.ceil((artwork.naturalHeight * .73 - sourceY) * scale));
    crop = { width, height, scale, sourceX, sourceY, sourceWidth, sourceHeight, waterTop };

    const ratio = Math.min(window.devicePixelRatio || 1, 1.4);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.drawImage(artwork, sourceX, sourceY, sourceWidth, sourceHeight, 0, 0, width, height);
    syncPlayback();
  }

  function paintWater(now) {
    const { width, height, scale, sourceX, sourceY, sourceWidth, waterTop } = crop;
    const waterHeight = height - waterTop;
    const time = now / 1000;
    for (let y = waterTop; y < height; y += 2) {
      const depth = (y - waterTop) / waterHeight;
      const nearShore = Math.min(1, depth * 6);
      const horizontal = Math.sin(depth * 19 - time * 1.25) * .72 + Math.sin(depth * 42 + time * .9) * .28;
      const vertical = Math.sin(depth * 27 - time * .82) * nearShore * (1 - depth) * 2;
      const inset = sourceWidth * .0135 * nearShore * (.42 + depth * .58);
      const stripHeight = Math.min(2, height - y);
      const sampleHeight = stripHeight / scale;
      const sampleY = Math.min(artwork.naturalHeight - sampleHeight, sourceY + (y + vertical) / scale);
      ctx.drawImage(
        artwork,
        sourceX + inset * (1 + horizontal * .94), sampleY, sourceWidth - inset * 2, sampleHeight,
        0, y, width, stripHeight
      );
    }
  }

  function isPlayable() {
    return crop && crop.height - crop.waterTop > 10 && !motion.matches;
  }

  function shouldPlay() {
    return isPlayable() && visible && !paused && !document.hidden && !welcome.hidden;
  }

  function tick(now) {
    frame = 0;
    if (!shouldPlay()) return;
    if (now - lastDraw > 1000 / 33) {
      paintWater(now);
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    const playable = isPlayable();
    canvas.hidden = !playable;
    artwork.hidden = !!playable;
    toggle.hidden = !playable;
    toggle.textContent = paused ? '播放画面' : '暂停画面';
    const playing = shouldPlay();
    if (playing && !frame) {
      lastDraw = performance.now();
      paintWater(lastDraw);
      frame = requestAnimationFrame(tick);
    } else if (!playing && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  toggle.addEventListener('click', () => {
    paused = !paused;
    try { localStorage.setItem('career-radar-motion', paused ? 'paused' : 'playing'); } catch {}
    syncPlayback();
  });
  motion.addEventListener('change', () => {
    sizeScene();
    syncPlayback();
  });
  document.addEventListener('visibilitychange', syncPlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(scene);
  new ResizeObserver(sizeScene).observe(scene);
  artwork.addEventListener('load', sizeScene);
  sizeScene();
})();
