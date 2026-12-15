/* MOOWORK · lightweight white fluid cursor
 * WebGL2 stable-fluids approximation: velocity + dye advection, pressure solve.
 * No Three.js, no external assets, no rainbow particles.
 * Runs only on pointer:fine, non-reduced-motion; pointer-events:none.
 */
(() => {
  const inkMode = document.body.dataset.fluid === 'ink';
  // 五个工作页以列表、表单交互为主，不创建全屏绘制层。
  if (document.body.matches('[data-v2-page], [data-ws-page]')) return;
  if (!document.body.classList.contains('home') && !inkMode) return;
  if (new URLSearchParams(location.search).has('nofluid')) return;
  const motion = matchMedia('(pointer: fine) and (prefers-reduced-motion: no-preference)');
  const hero = document.querySelector('.hero');
  let visible = !hero || !('IntersectionObserver' in window);
  const pointer = { x: null, y: null, dx: 0, dy: 0, moved: false };
  const trailDuration = 540;
  let canvas, gl, renderer;
  let raf = 0, idle = 0, warmup = 0, lastTime = 0, lastMove = 0, pauseUntil = 0;
  let needsResize = true;

  const simRes = 112;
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
    return s;
  }

  function program(vs, fs) {
    const p = gl.createProgram();
    const fragment = compile(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(p, vs);
    gl.attachShader(p, fragment);
    gl.bindAttribLocation(p, 0, 'aPosition');
    gl.linkProgram(p);
    gl.deleteShader(fragment);
    return p;
  }

  const programs = {};
  const uniforms = {};
  function setupGL() {
    // 共享顶点着色器，先提交所有链接任务，再检查结果，避免逐个同步等待。
    const vertex = compile(gl.VERTEX_SHADER, shaders.vertex);
    for (const [name, source] of Object.entries(shaders)) {
        if (name !== 'vertex') programs[name] = program(vertex, source);
    }
    gl.deleteShader(vertex);
    for (const [name, p] of Object.entries(programs)) {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
        uniforms[name] = {};
        const count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < count; i++) {
            const info = gl.getActiveUniform(p, i);
            uniforms[name][info.name] = gl.getUniformLocation(p, info.name);
        }
    }
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return { draw: drawGL, clear: clearAll, resize };
  }

  function blit(target) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  function createFBO(w, h, internal, format, type) {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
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
    simH = simRes; simW = Math.max(1, Math.round(simRes * aspect));
    dyeH = Math.round(simRes * 1.6); dyeW = Math.round(simW * 1.6);
    velocity = doubleFBO(simW, simH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    dye = doubleFBO(dyeW, dyeH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
    divergence = createFBO(simW, simH, gl.R16F, gl.RED, gl.HALF_FLOAT);
    pressure = doubleFBO(simW, simH, gl.R16F, gl.RED, gl.HALF_FLOAT);
  }

  function resize() {
    createTargets();
    // 邻域采样步长只随渲染尺寸变化。
    for (const name of ['divergence', 'pressure', 'gradient']) {
        gl.useProgram(programs[name]);
        gl.uniform2f(uniforms[name].texelSize, 1 / simW, 1 / simH);
    }
  }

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

  function drawGL(dt, opacity) {
    gl.disable(gl.BLEND);
    advect(velocity.write, velocity.read, 1.25, dt); velocity.swap();
    advect(dye.write, dye.read, 1.25, dt); dye.swap();
    if (pointer.moved) {
        velocitySplat(pointer.x, 1 - pointer.y, pointer.dx * 6, -pointer.dy * 6);
    }

    divergenceStep();
    for (let i = 0; i < 5; i++) pressureStep();
    gradientStep();

    gl.enable(gl.BLEND);
    gl.useProgram(programs.display);
    gl.uniform1i(uniforms.display.uTexture, 0);
    gl.uniform1f(uniforms.display.uOpacity, (inkMode ? 0.17 : 0.22) * opacity);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, dye.read.texture);
    blit(null);
  }

  function clearAll() {
    if (!velocity || gl.isContextLost()) return;
    gl.clearColor(0, 0, 0, 0);
    // 下一帧会完整覆盖写缓冲，只清空会被重新读取的状态。
    for (const f of [velocity.read, dye.read, pressure.read]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, f.fbo);
        gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  function fallbackCanvas2D() {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // 将一枚柔边笔触缓存下来，移动时每帧只采样一次鼠标位置。
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 96;
    const brush = stamp.getContext('2d');
    if (!brush) return null;
    const gradient = brush.createRadialGradient(48, 48, 0, 48, 48, 48);
    gradient.addColorStop(0, inkMode ? 'rgba(92,112,97,.085)' : 'rgba(250,252,244,.1)');
    gradient.addColorStop(1, 'transparent');
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 96, 96);
    const points = [];
    function clear() {
        points.length = 0;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    function draw(dt, opacity) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        if (pointer.moved) {
            points.push({ x: pointer.x * canvas.width, y: pointer.y * canvas.height, life: 1 });
            if (points.length > 12) points.shift();
        }
        for (const point of points) {
            const r = (38 + (1 - point.life) * 48) * canvas.width / innerWidth;
            ctx.globalAlpha = point.life * opacity;
            ctx.drawImage(stamp, point.x - r, point.y - r, 2 * r, 2 * r);
            point.life *= Math.exp(-6 * dt);
        }
    }
    return { clear, draw };
  }

  function canDraw(now) {
    return visible && motion.matches && !document.hidden && now >= pauseUntil;
  }

  // 两种绘制路径共用生命周期。中断时清空轨迹，恢复时从新的鼠标位置开始。
  function pause() {
    clearTimeout(warmup);
    warmup = 0;
    if (idle) {
        if (window.cancelIdleCallback) cancelIdleCallback(idle);
        else clearTimeout(idle);
        idle = 0;
    }
    if (raf) cancelAnimationFrame(raf);
    raf = lastTime = 0;
    pointer.x = pointer.y = null;
    pointer.dx = pointer.dy = 0;
    pointer.moved = false;
    if (renderer && !canvas.hidden) {
        renderer.clear();
        canvas.hidden = true;
        canvas.dataset.active = '0';
    }
  }

  function frame(now) {
    raf = 0;
    const age = Math.max(0, now - lastMove);
    if (!canDraw(now) || age >= trailDuration) {
        pause();
        return;
    }
    if (needsResize) {
        // 柔边光迹无需全分辨率，缩放和调整窗口结束后才重新分配缓冲。
        const scale = Math.min((devicePixelRatio || 1) * 0.4, 0.5, 960 / innerWidth);
        canvas.width = Math.max(1, Math.round(innerWidth * scale));
        canvas.height = Math.max(1, Math.round(innerHeight * scale));
        renderer.resize?.();
        needsResize = false;
    }
    if (canvas.hidden) {
        canvas.hidden = false;
        canvas.dataset.active = '1';
    }
    const dt = lastTime ? Math.min(0.033, (now - lastTime) / 1000) : 1 / 60;
    lastTime = now;
    const fade = Math.min(1, (trailDuration - age) / 400);
    renderer.draw(dt, fade * fade * (3 - 2 * fade));
    pointer.dx = pointer.dy = 0;
    pointer.moved = false;
    raf = requestAnimationFrame(frame);
  }

  function initialize() {
    idle = 0;
    const now = performance.now();
    if (!canDraw(now) || now - lastMove >= trailDuration) {
        pause();
        return;
    }
    canvas = document.createElement('canvas');
    gl = canvas.getContext('webgl2', {
        alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: false
    });
    if (gl && gl.getExtension('EXT_color_buffer_float')) renderer = setupGL();
    if (!renderer) {
        // WebGL 不可用时只挂载一个 2D 画布。
        canvas = document.createElement('canvas');
        renderer = fallbackCanvas2D();
        if (!renderer) return;
    }
    canvas.className = 'fluid-cursor';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.hidden = true;
    document.body.append(canvas);
    raf = requestAnimationFrame(frame);
  }

  function onPointer(event) {
    const now = performance.now();
    if (event.pointerType !== 'mouse' || !canDraw(now)) return;
    const x = event.clientX / innerWidth;
    const y = event.clientY / innerHeight;
    const click = event.type === 'pointerdown';
    if (click && !renderer) return;
    const dx = click ? 0.004 : x - (pointer.x ?? x);
    const dy = click ? -0.004 : y - (pointer.y ?? y);
    pointer.x = x;
    pointer.y = y;
    if (!dx && !dy) return;
    pointer.dx += dx;
    pointer.dy += dy;
    pointer.moved = true;
    lastMove = now;
    if (raf || idle || warmup) return;
    if (renderer) {
        raf = requestAnimationFrame(frame);
    } else if (!canvas) {
        // 触控板开始滚动时可能先发出鼠标移动。给滚动事件留出取消初始化的时间。
        warmup = setTimeout(() => {
            warmup = 0;
            if (window.requestIdleCallback) idle = requestIdleCallback(initialize, { timeout: 200 });
            else initialize();
        }, 75);
    }
  }

  if (hero && 'IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].isIntersecting;
        if (!visible) pause();
    }).observe(hero);
  }
  addEventListener('pointermove', onPointer, { passive: true });
  addEventListener('pointerdown', onPointer, { passive: true });
  addEventListener('scroll', () => {
    pauseUntil = performance.now() + 110;
    if (raf || idle || warmup || pointer.x !== null) pause();
  }, { passive: true });
  addEventListener('resize', () => {
    pauseUntil = performance.now() + 150;
    needsResize = true;
    pause();
  }, { passive: true });
  addEventListener('pagehide', pause);
  document.addEventListener('visibilitychange', pause);
  motion.addEventListener('change', pause);
})();
