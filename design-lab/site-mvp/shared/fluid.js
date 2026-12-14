/* MOOWORK · lightweight white fluid cursor
 * WebGL2 stable-fluids approximation: velocity + dye advection, pressure solve.
 * No Three.js, no external assets, no rainbow particles.
 * Runs only on pointer:fine, non-reduced-motion; pointer-events:none.
 */
(() => {
  const inkMode = document.body.dataset.fluid === 'ink';
  if (!document.body.classList.contains('home') && !inkMode) return;
  if (new URLSearchParams(location.search).has('nofluid')) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(pointer: fine)').matches) return;

  const dpr = Math.min(devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.className = 'fluid-cursor';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  canvas.style.width = '100%';
  canvas.style.height = '100%';

  const pointer = {
    x: innerWidth * 0.5, y: innerHeight * 0.5,
    dx: 0, dy: 0, moved: false, lastMove: 0
  };
  const fine = matchMedia('(pointer: fine)');
  if (!fine.matches) return;

  let gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) {
    if (gl) { canvas.remove(); }
    gl = null;
    fallbackCanvas2D();
    return;
  }

  const simRes = 140;
  let aspect = 1;
  let simW = 256, simH = 176, dyeW = 384, dyeH = 264;
  let quad, velocity, dye, divergence, pressure;

  const INK_TINT = inkMode ? 'vec3(0.36, 0.44, 0.38)' : 'vec3(0.96, 0.98, 0.93)';
  const INK_SMOOTH = inkMode ? 'smoothstep(0.003, 0.14, energy) * 0.85' : 'smoothstep(0.006, 0.24, energy)';
  const shaders = {
    vertex: `#version 300 es
      in vec2 aPosition;
      out vec2 vUv; out vec2 vL; out vec2 vR; out vec2 vT; out vec2 vB;
      uniform vec2 texelSize;
      void main(){
        vUv = aPosition * .5 + .5;
        vL = vUv - vec2(texelSize.x, 0.0);
        vR = vUv + vec2(texelSize.x, 0.0);
        vT = vUv + vec2(0.0, texelSize.y);
        vB = vUv - vec2(0.0, texelSize.y);
        gl_Position = vec4(aPosition, 0.0, 1.0);
      }`,
    advection: `#version 300 es
      precision highp float;
      in vec2 vUv; out vec4 fragColor;
      uniform sampler2D uVelocity; uniform sampler2D uSource;
      uniform float uDt; uniform float uDissipation;
      void main(){
        vec2 coord = vUv - uDt * texture(uVelocity, vUv).xy;
        vec4 result = texture(uSource, clamp(coord, 0.001, 0.999));
        float decay = 1.0 + uDissipation * uDt;
        fragColor = result / decay;
      }`,
    splat: `#version 300 es
      precision highp float;
      in vec2 vUv; out vec4 fragColor;
      uniform sampler2D uTarget; uniform float uAspect;
      uniform vec3 uColor; uniform vec2 uPoint; uniform float uRadius;
      void main(){
        vec2 p = uPoint - vUv; p.x *= uAspect;
        vec3 splat = exp(-dot(p, p) / uRadius) * uColor;
        vec3 base = texture(uTarget, vUv).xyz;
        fragColor = vec4(base + splat, 1.0);
      }`,
    divergence: `#version 300 es
      precision highp float;
      in vec2 vUv; in vec2 vL; in vec2 vR; in vec2 vT; in vec2 vB;
      out vec4 fragColor; uniform sampler2D uVelocity;
      void main(){
        float L = texture(uVelocity, vL).x;
        float R = texture(uVelocity, vR).x;
        float T = texture(uVelocity, vT).y;
        float B = texture(uVelocity, vB).y;
        vec2 C = texture(uVelocity, vUv).xy;
        if (vL.x < 0.0) L = -C.x;
        if (vR.x > 1.0) R = -C.x;
        if (vT.y > 1.0) T = -C.y;
        if (vB.y < 0.0) B = -C.y;
        float div = 0.5 * (R - L + T - B);
        fragColor = vec4(div, 0.0, 0.0, 1.0);
      }`,
    pressure: `#version 300 es
      precision highp float;
      in vec2 vUv; in vec2 vL; in vec2 vR; in vec2 vT; in vec2 vB;
      out vec4 fragColor; uniform sampler2D uPressure; uniform sampler2D uDivergence;
      void main(){
        float L = texture(uPressure, vL).x;
        float R = texture(uPressure, vR).x;
        float T = texture(uPressure, vT).x;
        float B = texture(uPressure, vB).x;
        float divergence = texture(uDivergence, vUv).x;
        float pressure = (L + R + B + T - divergence) * 0.25;
        fragColor = vec4(pressure, 0.0, 0.0, 1.0);
      }`,
    gradient: `#version 300 es
      precision highp float;
      in vec2 vUv; in vec2 vL; in vec2 vR; in vec2 vT; in vec2 vB;
      out vec4 fragColor; uniform sampler2D uPressure; uniform sampler2D uVelocity;
      void main(){
        float L = texture(uPressure, vL).x;
        float R = texture(uPressure, vR).x;
        float T = texture(uPressure, vT).x;
        float B = texture(uPressure, vB).x;
        vec2 velocity = texture(uVelocity, vUv).xy;
        velocity.xy -= vec2(R - L, T - B);
        fragColor = vec4(velocity, 0.0, 1.0);
      }`,
    display: `#version 300 es
      precision highp float;
      in vec2 vUv; out vec4 fragColor; uniform sampler2D uTexture; uniform float uOpacity;
      void main(){
        vec3 c = texture(uTexture, vUv).rgb;
        float energy = clamp(max(c.r, max(c.g, c.b)), 0.0, 1.0);
        float alpha = ${INK_SMOOTH} * uOpacity;
        vec3 tint = ${INK_TINT};
        fragColor = vec4(tint, alpha);
      }`
  };

  function compile(type, source) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('fluid shader', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function program(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPosition');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.warn('fluid link', gl.getProgramInfoLog(p));
    return p;
  }

  const programs = {
    advection: program(shaders.vertex, shaders.advection),
    splat: program(shaders.vertex, shaders.splat),
    divergence: program(shaders.vertex, shaders.divergence),
    pressure: program(shaders.vertex, shaders.pressure),
    gradient: program(shaders.vertex, shaders.gradient),
    display: program(shaders.vertex, shaders.display)
  };

  const uniforms = {};
  Object.entries(programs).forEach(([name, p]) => {
    uniforms[name] = {};
    const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(p, i);
      uniforms[name][info.name] = gl.getUniformLocation(p, info.name);
    }
  });

  function blit(target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const filter = gl.LINEAR;
  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  function createFBO(w, h, internal, format, type) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, fbo, width: w, height: h, texelSizeX: 1 / w, texelSizeY: 1 / h };
  }

  function doubleFBO(w, h, internal, format, type) {
    let a = createFBO(w, h, internal, format, type);
    let b = createFBO(w, h, internal, format, type);
    return {
      width: w, height: h, texelSizeX: 1 / w, texelSizeY: 1 / h,
      get read() { return a; }, get write() { return b; },
      swap() { const t = a; a = b; b = t; }
    };
  }

  function destroyTargets() {
    const seen = new Set();
    for (const f of [velocity && velocity.read, velocity && velocity.write, dye && dye.read, dye && dye.write, divergence, pressure && pressure.read, pressure && pressure.write]) {
      if (!f || seen.has(f)) continue;
      seen.add(f);
      if (f.texture) gl.deleteTexture(f.texture);
      if (f.fbo) gl.deleteFramebuffer(f.fbo);
    }
  }

  function createTargets() {
    destroyTargets();
    aspect = innerWidth / Math.max(1, innerHeight);
    simH = simRes; simW = Math.round(simRes * aspect);
    dyeH = Math.round(simRes * 1.6); dyeW = Math.round(simW * 1.6);
    velocity = doubleFBO(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    dye = doubleFBO(dyeW, dyeH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    divergence = createFBO(simW, simH, gl.R16F, gl.RED, gl.HALF_FLOAT);
    pressure = doubleFBO(simW, simH, gl.R16F, gl.RED, gl.HALF_FLOAT);
  }

  function resize() {
    const w = Math.max(1, Math.round(innerWidth * dpr * 0.4));
    const h = Math.max(1, Math.round(innerHeight * dpr * 0.4));
    canvas.width = w; canvas.height = h;
    createTargets();
  }
  resize();
  warmup();

  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 200);
  }, { passive: true });

  function advect(target, source, dissipation, dt) {
    gl.useProgram(programs.advection);
    gl.uniform1i(uniforms.advection.uVelocity, 0);
    gl.uniform1i(uniforms.advection.uSource, 1);
    gl.uniform1f(uniforms.advection.uDt, dt);
    gl.uniform1f(uniforms.advection.uDissipation, dissipation);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, velocity.read.texture);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, source.texture);
    blit(target);
  }

  function velocitySplat(x, y, dx, dy) {
    gl.useProgram(programs.splat);
    gl.uniform1i(uniforms.splat.uTarget, 0);
    gl.uniform1f(uniforms.splat.uAspect, aspect);
    gl.uniform3f(uniforms.splat.uColor, dx, dy, 0);
    gl.uniform2f(uniforms.splat.uPoint, x, y);
    gl.uniform1f(uniforms.splat.uRadius, 0.0011);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, velocity.read.texture);
    blit(velocity.write); velocity.swap();
    gl.uniform3f(uniforms.splat.uColor, 0.52, 0.55, 0.46);
    gl.uniform1f(uniforms.splat.uRadius, 0.0005);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dye.read.texture);
    blit(dye.write); dye.swap();
  }

  function divergenceStep() {
    gl.useProgram(programs.divergence);
    gl.uniform1i(uniforms.divergence.uVelocity, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, velocity.read.texture);
    blit(divergence);
  }

  function pressureStep() {
    gl.useProgram(programs.pressure);
    gl.uniform1i(uniforms.pressure.uPressure, 0);
    gl.uniform1i(uniforms.pressure.uDivergence, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pressure.read.texture);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, divergence.texture);
    blit(pressure.write); pressure.swap();
  }

  function gradientStep() {
    gl.useProgram(programs.gradient);
    gl.uniform1i(uniforms.gradient.uPressure, 0);
    gl.uniform1i(uniforms.gradient.uVelocity, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pressure.read.texture);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, velocity.read.texture);
    blit(velocity.write); velocity.swap();
  }

  function display() {
    gl.useProgram(programs.display);
    gl.uniform1i(uniforms.display.uTexture, 0);
    gl.uniform1f(uniforms.display.uOpacity, inkMode ? 0.17 : 0.22);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, dye.read.texture);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function warmup() {
    try {
      gl.disable(gl.BLEND);
      gl.useProgram(programs.advection);
      gl.uniform2f(uniforms.advection.texelSize, 1 / simW, 1 / simH);
      advect(velocity.write, velocity.read, 1.25, .016); velocity.swap();
      gl.uniform2f(uniforms.advection.texelSize, 1 / dyeW, 1 / dyeH);
      advect(dye.write, dye.read, 1.25, .016); dye.swap();
      gl.useProgram(programs.divergence);
      gl.uniform2f(uniforms.divergence.texelSize, 1 / simW, 1 / simH);
      divergenceStep();
      gl.useProgram(programs.pressure);
      gl.uniform2f(uniforms.pressure.texelSize, 1 / simW, 1 / simH);
      for (let i = 0; i < 2; i++) pressureStep();
      gl.useProgram(programs.gradient);
      gl.uniform2f(uniforms.gradient.texelSize, 1 / simW, 1 / simH);
      gradientStep();
      gl.enable(gl.BLEND);
      display();
      clearAll();
    } catch (_) {}
  }

  let lastTime = performance.now();
  let active = false;
  let enabled = false;
  let stopAt = 0;
  let raf = 0;

  function frame(now) {
    if (!active) return;
    const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    gl.disable(gl.BLEND);
    gl.useProgram(programs.advection);
    gl.uniform2f(uniforms.advection.texelSize, 1 / simW, 1 / simH);
    advect(velocity.write, velocity.read, 1.25, dt); velocity.swap();
    gl.uniform2f(uniforms.advection.texelSize, 1 / dyeW, 1 / dyeH);
    advect(dye.write, dye.read, 1.25, dt); dye.swap();

    if (pointer.moved) {
      pointer.moved = false;
      const dx = pointer.dx * 6.0;
      const dy = pointer.dy * 6.0;
      pointer.dx = pointer.dy = 0;
      if (Math.abs(dx) + Math.abs(dy) > 0.0008) {
        velocitySplat(pointer.x / innerWidth, 1 - pointer.y / innerHeight, dx, dy);
      }
    }

    gl.useProgram(programs.divergence);
    gl.uniform2f(uniforms.divergence.texelSize, 1 / simW, 1 / simH);
    divergenceStep();
    gl.useProgram(programs.pressure);
    gl.uniform2f(uniforms.pressure.texelSize, 1 / simW, 1 / simH);
    for (let i = 0; i < 10; i++) pressureStep();
    gl.useProgram(programs.gradient);
    gl.uniform2f(uniforms.gradient.texelSize, 1 / simW, 1 / simH);
    gradientStep();

    gl.enable(gl.BLEND);
    display();

    if (now > stopAt) { active = false; canvas.dataset.active = '0'; clearAll(); return; }
    raf = requestAnimationFrame(frame);
  }

  function clearAll() {
    if (!velocity || !dye) return;
    for (const f of [velocity.read, velocity.write, dye.read, dye.write]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function start() {
    if (active || !enabled) return;
    active = true;
    canvas.dataset.active = '1';
    lastTime = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // Fluid is restricted to the hero this round.
  const hero = document.querySelector('.hero');
  if ('IntersectionObserver' in window && hero) {
    new IntersectionObserver(entries => {
      const next = entries.some(e => e.isIntersecting);
      if (next === enabled) return;
      enabled = next;
      if (!enabled) {
        active = false;
        cancelAnimationFrame(raf);
        canvas.dataset.active = '0';
        clearAll();
      }
    }, { threshold: 0 }).observe(hero);
  } else {
    enabled = true;
  }

  let lastX = null, lastY = null;
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const now = performance.now();
    if (lastX === null) { lastX = e.clientX; lastY = e.clientY; return; }
    const dx = (e.clientX - lastX) / innerWidth;
    const dy = (e.clientY - lastY) / innerHeight;
    lastX = e.clientX; lastY = e.clientY;
    if (!enabled) return;
    pointer.x = e.clientX; pointer.y = e.clientY;
    pointer.dx += dx; pointer.dy += dy;
    pointer.moved = true;
    pointer.lastMove = now;
    stopAt = now + 1400;
    start();
  }, { passive: true });

  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || !enabled) return;
    pointer.moved = true;
    pointer.dx += 0.004; pointer.dy += 0.004;
    stopAt = performance.now() + 1400;
    start();
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { active = false; canvas.dataset.active = '0'; cancelAnimationFrame(raf); clearAll(); }
  });

  function fallbackCanvas2D() {
    const c = document.createElement('canvas');
    c.className = 'fluid-cursor';
    c.setAttribute('aria-hidden', 'true');
    document.body.append(c);
    c.style.width = '100%'; c.style.height = '100%';
    const ctx = c.getContext('2d');
    if (!ctx) { c.remove(); return; }
    c.style.mixBlendMode = 'screen';
    const points = [];
    let running = false;
    let heroVisible = true;
    const heroEl = document.querySelector('.hero');
    if ('IntersectionObserver' in window && heroEl) {
      new IntersectionObserver(entries => {
        heroVisible = entries.some(e => e.isIntersecting);
        if (!heroVisible) {
          points.length = 0;
          ctx.clearRect(0, 0, c.width, c.height);
        }
      }, { threshold: 0 }).observe(heroEl);
    }
    const resize2 = () => { c.width = Math.round(innerWidth * 0.7); c.height = Math.round(innerHeight * 0.7); };
    resize2(); addEventListener('resize', resize2, { passive: true });
    function draw() {
      if (!heroVisible) { running = false; return; }
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,.055)';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'lighter';
      let alive = false;
      for (const p of points) {
        p.life *= .94;
        if (p.life > .02) alive = true;
        const r = 34 + 46 * (1 - p.life);
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        g.addColorStop(0, `rgba(255,255,248,${.10 * p.life})`);
        g.addColorStop(1, 'rgba(255,255,248,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
      if (alive) requestAnimationFrame(draw); else running = false;
    }
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse' || !heroVisible) return;
      const p = { x: e.clientX * .7, y: e.clientY * .7, life: 1 };
      points.push(p); if (points.length > 24) points.shift();
      if (!running) { running = true; requestAnimationFrame(draw); }
    }, { passive: true });
  }
})();
