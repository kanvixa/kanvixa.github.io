'use strict';

/* Dithered Gradient Shader.
   One WebGL context renders every [data-dither] view. Each view owns a 2D canvas sized to its
   cell grid; the shader output is copied into it and CSS scales it up with image-rendering: pixelated,
   so one dither cell is exactly one buffer pixel at any device pixel ratio. */
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-dither]';
  const MAX_DPR = 2;
  const MAX_LEVEL = 4;               // 0 = no dither, 1..4 = 2×2, 4×4, 8×8, 16×16 Bayer
  const DEFAULT_COLORS = ['#0D0D0D', '#4A4AFF', '#FF4800', '#E8E8E8'];
  const DEFAULT_LEVEL = 2;
  const DEFAULT_PIXEL = 4;           // CSS px per dither cell
  const MIN_PIXEL = 1;
  const MAX_PIXEL = 12;
  const TIME_SCALE = 1;              // shader seconds per real second
  const FOCUS_RESPONSE = 3.2;        // how quickly the glow catches its target, per second
  const DRIFT_X = 0.34;              // idle path of the glow, in view heights
  const DRIFT_Y = 0.22;
  const DRIFT_SPEED_X = 0.21;
  const DRIFT_SPEED_Y = 0.16;
  const WIPE_MS = 520;               // duration of the scan line when the matrix size changes
  const FORCE_FALLBACK = new URLSearchParams(location.search).has('nogl'); // ?nogl shows the CSS fallback

  /* ---------- Shaders ---------- */
  const VERT = 'attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}';
  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform float uSeed;
uniform vec2 uFocus;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uCount;
uniform float uLevels;
uniform float uPrevLevels;
uniform float uWipe;

float hash(vec2 p){
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p){
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.02 + vec2(3.1, 1.7); a *= 0.5; }
  return v;
}
float bayer2(vec2 p){
  vec2 a = mod(floor(p), 2.0);
  return fract(a.x * 0.5 + a.y * 0.75);
}
// Recursive Bayer threshold: level n builds a 2^n square matrix from nested 2x2 tiles.
float threshold(vec2 cell, float levels){
  if (levels < 0.5) return 0.5;
  float v = 0.0;
  float s = 1.0;
  for (int i = 0; i < 4; i++) {
    if (float(i) >= levels) break;
    v += bayer2(cell / s) / (s * s);
    s *= 2.0;
  }
  return v + 0.5 / (s * s);
}
vec3 palette(float i){
  if (i < 0.5) return uC0;
  if (i < 1.5) return uC1;
  if (i < 2.5) return uC2;
  return uC3;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  float t = uTime + uSeed * 17.0;
  vec2 q = uv + 0.16 * vec2(sin(uv.y * 2.4 + t * 0.5), cos(uv.x * 2.0 - t * 0.4));
  float n = fbm(q * 1.7 + vec2(t * 0.07, -t * 0.05) + uSeed * 5.0);
  q += (n - 0.47) * 0.55;
  vec2 d1 = q - uFocus;
  vec2 echo = vec2(-uFocus.y, uFocus.x) * 0.9 + 0.25 * vec2(sin(t * 0.23), cos(t * 0.19));
  vec2 d2 = q - echo;
  float v = exp(-dot(d1, d1) * 2.4) * 0.74
          + exp(-dot(d2, d2) * 4.0) * 0.32
          + (0.5 + 0.5 * sin(dot(q, vec2(1.4, 0.9)) - t * 0.33)) * 0.34
          + (n - 0.47) * 0.3 - 0.1;
  v = clamp(v, 0.0, 1.0);

  float steps = uCount - 1.0;
  float s = v * steps;
  float idx = min(floor(s), steps - 1.0);
  float f = s - idx;
  float levels = gl_FragCoord.x < uWipe * uRes.x ? uLevels : uPrevLevels;
  idx += step(threshold(gl_FragCoord.xy, levels), f);
  vec3 col = palette(idx);
  float scan = (1.0 - step(1.0, uWipe)) * (1.0 - step(1.5, abs(gl_FragCoord.x - uWipe * uRes.x)));
  gl_FragColor = vec4(mix(col, palette(steps), scan), 1.0);
}`;
  const UNIFORMS = ['uRes', 'uTime', 'uSeed', 'uFocus', 'uC0', 'uC1', 'uC2', 'uC3', 'uCount', 'uLevels', 'uPrevLevels', 'uWipe'];

  /* ---------- Helpers ---------- */
  const reduceQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReduced = () => !!(reduceQuery && reduceQuery.matches);
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const clampLevel = n => clamp(Math.round(Number.isFinite(+n) ? +n : DEFAULT_LEVEL), 0, MAX_LEVEL);
  const clampPixel = n => clamp(Math.round(Number.isFinite(+n) && +n > 0 ? +n : DEFAULT_PIXEL), MIN_PIXEL, MAX_PIXEL);

  function parseColors(value) {
    const list = String(value || '').split(',').map(s => s.trim()).filter(s => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s));
    return list.length >= 2 ? list.slice(0, 4) : DEFAULT_COLORS.slice();
  }
  function hexToRgb(hex) {
    let h = hex.slice(1);
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  // Same threshold as the shader, used to draw the matrix preview.
  function bayerThreshold(x, y, level) {
    if (!level) return 0.5;
    let v = 0;
    let s = 1;
    for (let i = 0; i < level; i++) {
      v += (((Math.floor(x / s) % 2) * 0.5 + (Math.floor(y / s) % 2) * 0.75) % 1) / (s * s);
      s *= 2;
    }
    return v + 0.5 / (s * s);
  }

  /* ---------- Engine ---------- */
  function createEngine(hooks = {}) {
    const views = new Map();
    const glCanvas = document.createElement('canvas');
    const cleanups = [];
    let gl = null;
    let loc = {};
    let maxDims = [4096, 4096];
    let fallback = true;
    let playing = !prefersReduced();
    let time = 0;
    let lastNow = 0;
    let raf = 0;

    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    };

    function compile(type, src) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    }

    function setupGL() {
      if (FORCE_FALLBACK) return false;
      try {
        gl = glCanvas.getContext('webgl', {
          alpha: false, antialias: false, depth: false, stencil: false,
          premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'low-power',
        });
      } catch (e) { gl = null; }
      if (!gl || gl.isContextLost()) return false;
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return false;
      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); // one oversized triangle
      const aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      loc = {};
      for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(prog, name);
      const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
      if (dims) maxDims = [dims[0], dims[1]];
      return true;
    }

    function applyMode(v) {
      v.el.classList.toggle('is-fallback', fallback);
      if (fallback) { v.live = false; v.el.classList.remove('is-live'); }
    }

    function setFallback(state) {
      fallback = state;
      for (const v of views.values()) applyMode(v);
      if (hooks.onMode) hooks.onMode(fallback);
    }

    function ensureGLSize(w, h) {
      if (glCanvas.width < w) glCanvas.width = w;
      if (glCanvas.height < h) glCanvas.height = h;
    }

    function info(v) {
      return { cols: v.cols, rows: v.rows, count: v.count, level: v.level, pixel: v.pixel, colors: v.hexes.slice() };
    }

    function render(v) {
      if (!gl || fallback || !v.ctx || !v.cols) return;
      gl.viewport(0, 0, v.cols, v.rows);
      gl.uniform2f(loc.uRes, v.cols, v.rows);
      gl.uniform1f(loc.uTime, time);
      gl.uniform1f(loc.uSeed, v.seed);
      gl.uniform2f(loc.uFocus, v.focus.x, v.focus.y);
      gl.uniform3fv(loc.uC0, v.rgb[0]);
      gl.uniform3fv(loc.uC1, v.rgb[1]);
      gl.uniform3fv(loc.uC2, v.rgb[2]);
      gl.uniform3fv(loc.uC3, v.rgb[3]);
      gl.uniform1f(loc.uCount, v.count);
      gl.uniform1f(loc.uLevels, v.level);
      gl.uniform1f(loc.uPrevLevels, v.prevLevel);
      gl.uniform1f(loc.uWipe, v.wipe);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // WebGL draws from the bottom-left corner; copy that region in the same task, before the buffer is cleared.
      v.ctx.drawImage(glCanvas, 0, glCanvas.height - v.rows, v.cols, v.rows, 0, 0, v.cols, v.rows);
      v.dirty = false;
      if (!v.live) { v.live = true; v.el.classList.add('is-live'); }
    }

    function measure(v) {
      const w = v.el.clientWidth;
      const h = v.el.clientHeight;
      v.el.style.setProperty('--dg-cell', v.pixel + 'px');
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const cell = Math.max(1, Math.round(v.pixel * dpr));
      const cols = Math.min(maxDims[0], Math.ceil(w * dpr / cell));
      const rows = Math.min(maxDims[1], Math.ceil(h * dpr / cell));
      if (cols === v.cols && rows === v.rows && cell === v.cell && dpr === v.dpr) return;
      Object.assign(v, { cols, rows, cell, dpr, scale: dpr / cell });
      v.canvas.width = cols;
      v.canvas.height = rows;
      v.canvas.style.width = (cols * cell / dpr) + 'px';
      v.canvas.style.height = (rows * cell / dpr) + 'px';
      ensureGLSize(cols, rows);
      render(v); // synchronous, so a resized canvas never shows an empty frame
      if (hooks.onResize) hooks.onResize(v.el, info(v));
    }

    function driftTarget(v) {
      const aspect = v.rows ? v.cols / v.rows : 1;
      return {
        x: Math.sin(time * DRIFT_SPEED_X + v.seed * 6.283) * DRIFT_X * Math.min(aspect, 1.8),
        y: Math.sin(time * DRIFT_SPEED_Y + v.seed * 4.1 + 1.3) * DRIFT_Y,
      };
    }

    // Moves the glow toward its target and advances the matrix wipe; returns true while still moving.
    function step(v, dt) {
      const target = v.pointer || driftTarget(v);
      const instant = prefersReduced();
      const k = instant ? 1 : 1 - Math.exp(-dt * FOCUS_RESPONSE);
      v.focus.x += (target.x - v.focus.x) * k;
      v.focus.y += (target.y - v.focus.y) * k;
      if (v.wipe < 1) v.wipe = instant ? 1 : Math.min(1, v.wipe + dt * 1000 / WIPE_MS);
      return Math.abs(target.x - v.focus.x) > 1e-4 || Math.abs(target.y - v.focus.y) > 1e-4 || v.wipe < 1;
    }

    function request() {
      if (!raf && gl && !fallback && !document.hidden) raf = requestAnimationFrame(frame);
    }

    function frame(now) {
      raf = 0;
      if (!gl || fallback) return;
      const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0;
      lastNow = now;
      if (playing) time += dt * TIME_SCALE;
      let anyVisible = false;
      let busy = false;
      for (const v of views.values()) {
        if (!v.visible) continue;
        anyVisible = true;
        const active = step(v, dt);
        if (playing || active || v.wasActive || v.dirty) render(v);
        v.wasActive = active;
        busy = busy || active;
      }
      if ((playing && anyVisible) || busy) request();
      else lastNow = 0;
    }

    function invalidate(v) { v.dirty = true; request(); }

    const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        const v = views.get(entry.target);
        if (!v) continue;
        v.visible = entry.isIntersecting;
        if (v.visible) invalidate(v);
      }
    }, { rootMargin: '64px' }) : null;

    const ro = 'ResizeObserver' in window ? new ResizeObserver(entries => {
      for (const entry of entries) { const v = views.get(entry.target); if (v) measure(v); }
    }) : null;

    function mount(el, { pointerTarget = el } = {}) {
      if (views.has(el)) return;
      const canvas = el.querySelector('canvas') || el.appendChild(document.createElement('canvas'));
      const v = {
        el, canvas, ctx: canvas.getContext('2d', { alpha: false }),
        hexes: [], rgb: [], count: 2,
        level: clampLevel(el.dataset.matrix), prevLevel: 0, wipe: 1,
        pixel: clampPixel(el.dataset.pixel), seed: parseFloat(el.dataset.seed) || 0,
        focus: { x: 0, y: 0 }, pointer: null,
        cols: 0, rows: 0, cell: 0, dpr: 0, scale: 1,
        visible: true, dirty: true, wasActive: false, live: false,
      };
      v.prevLevel = v.level;
      views.set(el, v);
      applyMode(v);
      setColors(el, parseColors(el.dataset.colors));

      const track = e => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || !v.rows) return;
        const x = (e.clientX - r.left) * v.scale;
        const y = (e.clientY - r.top) * v.scale;
        v.pointer = { x: (x - v.cols / 2) / v.rows, y: (v.rows / 2 - y) / v.rows };
        request();
      };
      on(pointerTarget, 'pointermove', track);
      on(pointerTarget, 'pointerdown', track);
      on(pointerTarget, 'pointerleave', () => { v.pointer = null; request(); });

      measure(v);
      Object.assign(v.focus, driftTarget(v));
      render(v);
      if (io) io.observe(el);
      if (ro) ro.observe(el);
      request();
    }

    function setColors(el, list) {
      const v = views.get(el);
      if (!v) return;
      const hexes = list.length >= 2 ? list.slice(0, 4) : DEFAULT_COLORS.slice();
      v.hexes = hexes;
      v.count = hexes.length;
      for (let i = 0; i < 4; i++) {
        const hex = hexes[Math.min(i, hexes.length - 1)];
        v.rgb[i] = hexToRgb(hex);
        el.style.setProperty('--c' + i, hex);
      }
      invalidate(v);
    }

    function setLevel(el, level) {
      const v = views.get(el);
      const next = clampLevel(level);
      if (!v || next === v.level) return;
      v.prevLevel = v.level;
      v.level = next;
      v.wipe = prefersReduced() ? 1 : 0;
      invalidate(v);
    }

    function setPixel(el, pixel) {
      const v = views.get(el);
      if (!v) return;
      v.pixel = clampPixel(pixel);
      measure(v);
    }

    function setPlaying(state) {
      playing = !!state;
      if (hooks.onPlay) hooks.onPlay(playing);
      if (playing) { lastNow = 0; request(); }
    }

    function destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      cleanups.splice(0).forEach(fn => fn());
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      views.clear();
      const ext = gl && gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      gl = null;
    }

    on(document, 'visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else { lastNow = 0; request(); }
    });
    on(window, 'resize', () => views.forEach(measure)); // also catches devicePixelRatio changes from zoom
    if (reduceQuery && typeof reduceQuery.addEventListener === 'function') {
      on(reduceQuery, 'change', () => { if (reduceQuery.matches) setPlaying(false); });
    }
    on(glCanvas, 'webglcontextlost', e => {
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
      setFallback(true);
    });
    on(glCanvas, 'webglcontextrestored', () => {
      if (!setupGL()) return;
      setFallback(false);
      for (const v of views.values()) { ensureGLSize(v.cols, v.rows); render(v); }
      lastNow = 0;
      request();
    });

    fallback = !setupGL();
    if (hooks.onMode) hooks.onMode(fallback);
    if (hooks.onPlay) hooks.onPlay(playing);

    return {
      mount, setColors, setLevel, setPixel, setPlaying, destroy,
      isPlaying: () => playing,
      isFallback: () => fallback,
      info: el => (views.has(el) ? info(views.get(el)) : null),
    };
  }

  /* ---------- Demo wiring ---------- */
  const MATRIX_CAPTIONS = [
    'No dither · hard bands', '2×2 Bayer · 4 levels', '4×4 Bayer · 16 levels', '8×8 Bayer · 64 levels', '16×16 Bayer · 256 levels',
  ];
  const MATRIX_VALUE_TEXT = [
    'Off, no dithering', '2 by 2 matrix, 4 levels', '4 by 4 matrix, 16 levels', '8 by 8 matrix, 64 levels', '16 by 16 matrix, 256 levels',
  ];
  const PREVIEW_DARK = [22, 22, 22];
  const PREVIEW_LIGHT = [255, 72, 0];
  const PREVIEW_FLASH_MS = 480;

  const $ = id => document.getElementById(id);
  const heroSection = document.querySelector('.hero');
  const heroView = $('dg-hero');
  const heroName = $('dg-preset-name');
  const heroSwatches = $('dg-hero-swatches');
  const gridOut = $('dg-grid');
  const playBtn = $('dg-play');
  const playLabel = $('dg-play-label');
  const fallbackNote = $('dg-fallback');
  const matrixInput = $('dg-matrix');
  const matrixOut = $('dg-matrix-out');
  const matrixTicks = [...$('dg-matrix-ticks').children];
  const preview = $('dg-matrix-preview');
  const previewCtx = preview.getContext('2d');
  const pixelInput = $('dg-pixel');
  const pixelOut = $('dg-pixel-out');
  const presetButtons = [...document.querySelectorAll('.preset')];
  let heroInfo = null;
  let fallbackMode = false;
  let playingState = false;

  function fillSwatches(container, hexes) {
    if (!container) return;
    container.replaceChildren(...hexes.map(hex => {
      const s = document.createElement('span');
      s.style.setProperty('--c', hex);
      return s;
    }));
  }

  function setFill(input) {
    const min = +input.min;
    const max = +input.max;
    input.style.setProperty('--fill', ((+input.value - min) / (max - min)) * 100 + '%');
  }

  function updateGrid() {
    if (fallbackMode) { gridOut.textContent = t('Static CSS fallback'); return; }
    if (!heroInfo) return;
    gridOut.textContent = `${t('Grid')} ${heroInfo.cols} × ${heroInfo.rows} · ${heroInfo.count} ${t('colors')}`;
  }

  // The engine reports play state and render mode through hooks; the button reflects both.
  function syncPlayUI() {
    const live = playingState && !fallbackMode;
    playBtn.dataset.state = live ? 'playing' : 'paused';
    playLabel.textContent = t(live ? 'Pause' : 'Play');
    heroSection.dataset.playing = String(live);
  }

  function drawPreview(level) {
    const n = 2 ** level;
    if (preview.width !== n) { preview.width = n; preview.height = n; }
    if (!previewCtx) return;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const v = bayerThreshold(x, y, level);
        const rgb = PREVIEW_DARK.map((d, i) => Math.round(d + (PREVIEW_LIGHT[i] - d) * v));
        previewCtx.fillStyle = `rgb(${rgb.join(',')})`;
        previewCtx.fillRect(x, n - 1 - y, 1, 1); // flipped to match gl_FragCoord
      }
    }
  }

  function updateMatrixUI(level, animate) {
    matrixInput.value = String(level);
    matrixOut.textContent = t(MATRIX_CAPTIONS[level]);
    matrixInput.setAttribute('aria-valuetext', t(MATRIX_VALUE_TEXT[level]));
    matrixTicks.forEach((tick, i) => tick.classList.toggle('is-on', i === level));
    setFill(matrixInput);
    drawPreview(level);
    if (animate && !prefersReduced() && typeof preview.animate === 'function') {
      preview.animate(
        [{ transform: 'scale(.84)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }],
        { duration: PREVIEW_FLASH_MS, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
    }
  }

  function updatePixelUI(pixel) {
    pixelInput.value = String(pixel);
    pixelOut.textContent = `${pixel} px`;
    pixelInput.setAttribute('aria-valuetext', `${pixel} ${t('pixels per cell')}`);
    setFill(pixelInput);
  }

  // Hooks run during createEngine(), so they must not reference the engine itself.
  const engine = createEngine({
    onResize(el, info) {
      if (el !== heroView) return;
      heroInfo = info;
      updateGrid();
    },
    onPlay(on) {
      playingState = on;
      syncPlayUI();
    },
    onMode(isFallback) {
      fallbackMode = isFallback;
      fallbackNote.hidden = !isFallback;
      playBtn.disabled = isFallback;
      syncPlayUI();
      updateGrid();
    },
  });

  engine.mount(heroView, { pointerTarget: heroSection });
  presetButtons.forEach(btn => {
    const view = btn.querySelector(SELECTOR);
    engine.mount(view, { pointerTarget: btn });
    fillSwatches(btn.querySelector('.swatches'), parseColors(view.dataset.colors));
    btn.addEventListener('click', () => loadPreset(btn));
  });

  function loadPreset(btn) {
    const view = btn.querySelector(SELECTOR);
    const hexes = parseColors(view.dataset.colors);
    const level = clampLevel(view.dataset.matrix);
    const pixel = clampPixel(view.dataset.pixel);
    engine.setColors(heroView, hexes);
    engine.setLevel(heroView, level);
    engine.setPixel(heroView, pixel);
    updateMatrixUI(level, true);
    updatePixelUI(pixel);
    heroName.textContent = btn.querySelector('.preset__name').textContent;
    fillSwatches(heroSwatches, hexes);
    presetButtons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    heroInfo = engine.info(heroView);
    updateGrid();
  }

  matrixInput.addEventListener('input', () => {
    const level = clampLevel(matrixInput.value);
    engine.setLevel(heroView, level);
    updateMatrixUI(level, true);
  });
  pixelInput.addEventListener('input', () => {
    const pixel = clampPixel(pixelInput.value);
    engine.setPixel(heroView, pixel);
    updatePixelUI(pixel);
  });
  playBtn.addEventListener('click', () => engine.setPlaying(!engine.isPlaying()));

  heroInfo = engine.info(heroView);
  fillSwatches(heroSwatches, heroInfo.colors);
  updateMatrixUI(heroInfo.level, false);
  updatePixelUI(heroInfo.pixel);
  updateGrid();

  // Exposed so a host page can tear the renderer down (engine.destroy()).
  window.DitherGradient = engine;
})();
