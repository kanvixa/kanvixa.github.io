'use strict';

/* ---------- Options ---------- */
const CANVAS_SELECTOR = 'canvas[data-fluid]';
const DEFAULT_VARIANT = 'dark';
const MAX_DPR = 2;
const MAX_PIXELS = 2000000;      // hard cap on the drawing buffer for very large screens
const HERO_RENDER_SCALE = 0.85;  // fraction of device pixels rendered on the stage
const TILE_RENDER_SCALE = 0.7;   // fraction of device pixels rendered on the gallery cards
const FLOW_SPEED = 1;            // multiplier on shader time
const START_TIME = 36;           // shader time of the first frame, also the reduced-motion still
const TILE_TIME_STEP = 9;        // each card starts further along the flow
const VARIANT_EASE = 3.2;        // per second; how fast uniforms glide to a new variant
const POINTER_EASE = 7;          // per second; how closely the stir point follows the pointer
const STIR_DRAG = 0.9;           // how far pointer travel drags the fluid
const STIR_SWIRL = 5;            // swirl (radians) added per unit of pointer travel
const STIR_MAX_PUSH = 0.22;
const STIR_MAX_SWIRL = 1.4;
const STIR_DECAY = 1.6;          // per second; how quickly a stir settles
const FPS_STALL = 0.25;          // seconds; a longer frame gap (throttled iframe, busy thread) restarts the fps sample
const OFFSCREEN_MARGIN = '64px';

// ink: how much of the surface opens up to the base tone (0 = mostly pools, higher = more deep water)
const VARIANTS = {
  pastel:   { base: '#F4F1FF', colors: ['#9BF6FF', '#FFC6FF', '#CAFFBF', '#BDB2FF'], film: 0.6,  filmFreq: 7,    depth: 0.22, ink: 0,    grain: 0.018 },
  dark:     { base: '#0E0B1F', colors: ['#9BF6FF', '#FFC6FF', '#CAFFBF', '#BDB2FF'], film: 0.95, filmFreq: 8,    depth: 0.86, ink: 0.15, grain: 0.03 },
  contrast: { base: '#05030E', colors: ['#00E1FF', '#FF3BD4', '#8DFF3C', '#6A4DFF'], film: 1,    filmFreq: 10.5, depth: 0.7,  ink: 0.08, grain: 0.025 },
};

const CONTEXT_ATTRS = {
  alpha: false, antialias: false, depth: false, stencil: false,
  premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'low-power',
};

/* ---------- Shaders ---------- */
const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform vec2 uPush;
uniform float uSwirl;
uniform vec3 uBase;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform float uFilm;
uniform float uFilmFreq;
uniform float uDepth;
uniform float uInk;
uniform float uGrain;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
const mat2 ROT = mat2(0.8, 0.6, -0.6, 0.8);
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = ROT * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

  // pointer stir: a soft swirl around the pointer plus a drag along its motion
  vec2 d = p - uPointer;
  float fall = exp(-dot(d, d) * 7.0);
  float ang = uSwirl * fall;
  float s = sin(ang);
  float c = cos(ang);
  p = uPointer + mat2(c, s, -s, c) * d;
  p -= uPush * fall;

  // two passes of domain warping give the slow, folding oil currents
  float t = uTime * 0.055;
  vec2 q = p * 1.35;
  vec2 w1 = vec2(fbm(q + vec2(0.0, t)), fbm(q + vec2(5.2, 1.3) - t * 0.8));
  vec2 w2 = vec2(fbm(q + 2.8 * w1 + vec2(1.7, 9.2) + t * 1.2), fbm(q + 2.8 * w1 + vec2(8.3, 2.8) - t));
  float f = fbm(q + 2.4 * w2 + vec2(t * 0.4, 0.0));

  // pools of palette color carried by the warp
  vec3 col = mix(uC0, uC1, smoothstep(0.36, 0.64, w2.x));
  col = mix(col, uC2, smoothstep(0.45, 0.68, f));
  col = mix(col, uC3, smoothstep(0.48, 0.7, w1.y) * 0.9);

  // thin areas of the film let the base show through like deep water; uInk widens those areas
  float body = smoothstep(0.3 + uInk, 0.62 + uInk, f + 0.3 * (w2.y - 0.5));
  col = mix(col, uBase, uDepth * (1.0 - body));

  // thin-film interference: phase per channel scaled by 650 nm over the R, G and B wavelengths
  float thick = f * uFilmFreq + length(w2 - w1) * 3.0 + t * 0.5;
  vec3 film = 0.5 + 0.5 * cos(6.28318 * (thick * vec3(1.0, 1.22, 1.44) + vec3(0.0, 0.1, 0.2)));

  // the fringes sit on the edges of the flow, where two pools meet
  float e1 = 1.0 - smoothstep(0.0, 0.05, abs(f - 0.56));
  float e2 = 1.0 - smoothstep(0.0, 0.045, abs(w2.x - 0.5));
  float edge = max(e1, e2 * 0.8);
  vec3 filmTint = mix(film, film * col * 1.4, 0.3);
  col = mix(col, filmTint, edge * uFilm);
  col += (film - 0.5) * 0.06 * uFilm;

  col += pow(smoothstep(0.55, 0.8, f), 3.0) * 0.15;
  float vig = smoothstep(0.2, 0.95, length(vUv - 0.5) * 1.25);
  col = mix(col, uBase, vig * 0.4 * uDepth);
  col += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 91.0) - 0.5) * uGrain;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const UNIFORMS = ['uRes', 'uTime', 'uPointer', 'uPush', 'uSwirl', 'uBase', 'uC0', 'uC1', 'uC2', 'uC3', 'uFilm', 'uFilmFreq', 'uDepth', 'uInk', 'uGrain'];

/* ---------- Helpers ---------- */
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

function uniformsFor(name) {
  const v = VARIANTS[name];
  return {
    base: rgb(v.base), c0: rgb(v.colors[0]), c1: rgb(v.colors[1]), c2: rgb(v.colors[2]), c3: rgb(v.colors[3]),
    film: v.film, filmFreq: v.filmFreq, depth: v.depth, ink: v.ink, grain: v.grain,
  };
}

function mixInto(current, target, k) {
  for (const key of Object.keys(target)) {
    const to = target[key];
    if (Array.isArray(to)) to.forEach((value, i) => { current[key][i] += (value - current[key][i]) * k; });
    else current[key] += (to - current[key]) * k;
  }
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { gl.deleteShader(shader); return null; }
  return shader;
}

/* ---------- Renderer: one canvas, one context, one full-screen triangle ---------- */
class IridescentFluid {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.host = canvas.parentElement;
    this.renderScale = options.renderScale || 1;
    this.pointerTarget = options.pointerTarget || this.host;
    this.onChange = options.onChange || null;
    this.onFps = options.onFps || null;
    this.variant = VARIANTS[options.variant] ? options.variant : DEFAULT_VARIANT;
    this.current = uniformsFor(this.variant);
    this.target = uniformsFor(this.variant);
    this.time = START_TIME + (options.timeOffset || 0);
    this.playing = options.autoplay !== false;
    this.stir = options.stir !== false;
    this.visible = true;
    this.forced = false;
    this.raf = 0;
    this.last = 0;
    this.frames = 0;
    this.fpsTime = 0;
    this.pointer = { x: 0, y: 0, tx: 0, ty: 0, lastX: null, lastY: null };
    this.push = [0, 0];
    this.swirl = 0;
    this.cleanups = [];
    this.tick = this.tick.bind(this);

    this.gl = null;
    this.ok = this.setupGL();
    this.bindEvents();
    this.syncFallback();
    this.resize();
    this.update();
  }

  setupGL() {
    let gl = this.gl;
    if (!gl) {
      try { gl = this.canvas.getContext('webgl', CONTEXT_ATTRS); } catch { gl = null; }
    }
    if (!gl || gl.isContextLost()) return false;
    this.gl = gl;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return false;
    const program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.bindAttribLocation(program, 0, 'aPos');
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl.deleteProgram(program); return false; }

    this.program = program;
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.loc = {};
    for (const name of UNIFORMS) this.loc[name] = gl.getUniformLocation(program, name);
    return true;
  }

  listen(target, type, handler, opts) {
    target.addEventListener(type, handler, opts);
    this.cleanups.push(() => target.removeEventListener(type, handler, opts));
  }

  bindEvents() {
    this.listen(this.canvas, 'webglcontextlost', event => {
      event.preventDefault();
      this.ok = false;
      this.syncFallback();
      this.update();
    });
    this.listen(this.canvas, 'webglcontextrestored', () => {
      this.ok = this.setupGL();
      this.syncFallback();
      this.resize();
      this.update();
    });
    this.listen(document, 'visibilitychange', () => this.update());
    this.listen(this.pointerTarget, 'pointermove', event => this.onPointer(event), { passive: true });
    this.listen(this.pointerTarget, 'pointerleave', () => { this.pointer.lastX = null; });

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.host);
    } else {
      this.listen(window, 'resize', () => this.resize());
    }
    if ('IntersectionObserver' in window) {
      this.visibilityObserver = new IntersectionObserver(entries => {
        this.visible = entries[entries.length - 1].isIntersecting;
        this.update();
      }, { rootMargin: OFFSCREEN_MARGIN });
      this.visibilityObserver.observe(this.host);
    }
  }

  get isFallback() { return !this.ok || this.forced; }

  syncFallback() { this.host.classList.toggle('is-fallback', this.isFallback); }

  resize() {
    if (!this.ok) return;
    const rect = this.host.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR) * this.renderScale;
    let w = Math.max(1, Math.round(rect.width * ratio));
    let h = Math.max(1, Math.round(rect.height * ratio));
    const over = (w * h) / MAX_PIXELS;
    if (over > 1) { const s = Math.sqrt(over); w = Math.round(w / s); h = Math.round(h / s); }
    if (w !== this.canvas.width || h !== this.canvas.height) { this.canvas.width = w; this.canvas.height = h; }
    this.draw();
  }

  onPointer(event) {
    if (!this.stir || !this.raf) return;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * (rect.width / rect.height);
    const y = 0.5 - (event.clientY - rect.top) / rect.height;
    const p = this.pointer;
    if (p.lastX === null) {
      p.x = x; p.y = y;
    } else {
      const dx = x - p.lastX;
      const dy = y - p.lastY;
      this.push[0] += dx * STIR_DRAG;
      this.push[1] += dy * STIR_DRAG;
      const len = Math.hypot(this.push[0], this.push[1]);
      if (len > STIR_MAX_PUSH) { this.push[0] *= STIR_MAX_PUSH / len; this.push[1] *= STIR_MAX_PUSH / len; }
      this.swirl = Math.min(STIR_MAX_SWIRL, this.swirl + Math.hypot(dx, dy) * STIR_SWIRL);
    }
    p.tx = x; p.ty = y; p.lastX = x; p.lastY = y;
  }

  update() {
    const run = !this.isFallback && this.playing && this.visible && !document.hidden;
    if (run && !this.raf) {
      this.last = performance.now();
      this.frames = 0;
      this.fpsTime = 0;
      this.raf = requestAnimationFrame(this.tick);
    } else if (!run) {
      this.stopLoop();
    }
    if (this.onChange) this.onChange(this);
  }

  stopLoop() {
    if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
    if (this.onFps) this.onFps(null);
  }

  tick(now) {
    const elapsed = Math.max(0, (now - this.last) / 1000);
    const dt = Math.min(elapsed, 0.05);
    this.last = now;
    this.time += dt * FLOW_SPEED;

    mixInto(this.current, this.target, 1 - Math.exp(-dt * VARIANT_EASE));
    const pk = 1 - Math.exp(-dt * POINTER_EASE);
    this.pointer.x += (this.pointer.tx - this.pointer.x) * pk;
    this.pointer.y += (this.pointer.ty - this.pointer.y) * pk;
    const decay = Math.exp(-dt * STIR_DECAY);
    this.push[0] *= decay;
    this.push[1] *= decay;
    this.swirl *= decay;

    this.draw();

    if (this.onFps) {
      // a stalled frame says nothing about render speed, so the sample starts over instead of reporting near zero
      if (elapsed > FPS_STALL) {
        this.frames = 0;
        this.fpsTime = 0;
      } else {
        this.frames += 1;
        this.fpsTime += elapsed;
        if (this.fpsTime >= 1) {
          this.onFps(Math.round(this.frames / this.fpsTime));
          this.frames = 0;
          this.fpsTime = 0;
        }
      }
    }
    this.raf = requestAnimationFrame(this.tick);
  }

  draw() {
    const gl = this.gl;
    if (this.isFallback || !gl || gl.isContextLost()) return;
    const u = this.loc;
    const c = this.current;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(this.program);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform2f(u.uPointer, this.pointer.x, this.pointer.y);
    gl.uniform2f(u.uPush, this.push[0], this.push[1]);
    gl.uniform1f(u.uSwirl, this.swirl);
    gl.uniform3fv(u.uBase, c.base);
    gl.uniform3fv(u.uC0, c.c0);
    gl.uniform3fv(u.uC1, c.c1);
    gl.uniform3fv(u.uC2, c.c2);
    gl.uniform3fv(u.uC3, c.c3);
    gl.uniform1f(u.uFilm, c.film);
    gl.uniform1f(u.uFilmFreq, c.filmFreq);
    gl.uniform1f(u.uDepth, c.depth);
    gl.uniform1f(u.uInk, c.ink);
    gl.uniform1f(u.uGrain, c.grain);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  setVariant(name) {
    if (!VARIANTS[name]) return;
    this.variant = name;
    this.host.dataset.variant = name;
    this.target = uniformsFor(name);
    if (!this.raf) { this.current = uniformsFor(name); this.draw(); }
  }

  setPlaying(on) { this.playing = Boolean(on); this.update(); }

  setStir(on) {
    this.stir = Boolean(on);
    if (!this.stir) { this.push = [0, 0]; this.swirl = 0; this.pointer.lastX = null; }
  }

  setForcedFallback(on) {
    this.forced = Boolean(on);
    this.syncFallback();
    this.update();
    if (!this.forced) this.resize();
  }

  destroy() {
    this.stopLoop();
    if (this.resizeObserver) this.resizeObserver.disconnect();
    if (this.visibilityObserver) this.visibilityObserver.disconnect();
    this.cleanups.forEach(fn => fn());
    this.cleanups = [];
    const gl = this.gl;
    if (gl && !gl.isContextLost()) {
      gl.deleteBuffer(this.buffer);
      gl.deleteProgram(this.program);
      const ext = gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
    }
    this.ok = false;
  }
}

/* ---------- Demo controller ---------- */
const kx = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const reduceQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduced = Boolean(reduceQuery && reduceQuery.matches);
let heroPausedByUser = false;

const stage = document.querySelector('[data-stage]');
const statusEl = stage.querySelector('[data-status]');
const fpsEl = stage.querySelector('[data-fps]');
const playBtn = stage.querySelector('[data-toggle-play]');
const playLabel = playBtn.querySelector('[data-play-label]');
const fallbackToggle = stage.querySelector('[data-toggle-fallback]');
const radios = [...stage.querySelectorAll('input[name="variant"]')];
const applyButtons = [...document.querySelectorAll('[data-apply]')];
const previewBtn = document.querySelector('[data-preview-fallback]');
const fallbackCard = document.querySelector('[data-fallback-card]');

function setText(el, text) { if (el.textContent !== text) el.textContent = text; }

function renderUI(inst) {
  let state = 'live';
  let label = 'Live';
  if (inst.forced) { state = 'static'; label = 'Static fallback'; }
  else if (!inst.ok) { state = 'static'; label = 'WebGL unavailable · static fallback'; }
  else if (!inst.playing) { state = 'paused'; label = reduced ? 'Still frame · reduced motion' : 'Paused'; }
  stage.dataset.state = state;
  setText(statusEl, kx(label));
  playBtn.disabled = inst.isFallback;
  playBtn.dataset.playing = String(inst.playing);
  setText(playLabel, kx(inst.playing ? 'Pause' : 'Play'));
}

function showFps(value) { setText(fpsEl, value == null ? '—' : String(value)); }

stage.classList.toggle('is-reduced', reduced);

const hero = new IridescentFluid(stage.querySelector(CANVAS_SELECTOR), {
  variant: stage.dataset.variant,
  renderScale: HERO_RENDER_SCALE,
  pointerTarget: stage,
  autoplay: !reduced,
  stir: !reduced,
  onChange: renderUI,
  onFps: showFps,
});

const tiles = [...document.querySelectorAll(`[data-tile] ${CANVAS_SELECTOR}`)].map((canvas, i) =>
  new IridescentFluid(canvas, {
    variant: canvas.parentElement.dataset.variant,
    renderScale: TILE_RENDER_SCALE,
    autoplay: !reduced,
    stir: !reduced,
    timeOffset: (i + 1) * TILE_TIME_STEP,
  }));
const renderers = [hero, ...tiles];

if (!hero.ok) {
  fallbackToggle.checked = true;
  fallbackToggle.disabled = true;
  previewBtn.disabled = true;
}

function applyVariant(name) {
  if (!VARIANTS[name]) return;
  stage.dataset.variant = name;
  hero.setVariant(name);
  fallbackCard.dataset.variant = name;
  radios.forEach(radio => { radio.checked = radio.value === name; });
  applyButtons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.apply === name)));
}

// Scrolls this document only, so an embedding page is never moved.
function scrollToStage() {
  const top = stage.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
}

function setForcedFallback(on) {
  fallbackToggle.checked = on;
  hero.setForcedFallback(on);
  previewBtn.setAttribute('aria-pressed', String(on));
}

radios.forEach(radio => radio.addEventListener('change', () => { if (radio.checked) applyVariant(radio.value); }));

applyButtons.forEach(btn => btn.addEventListener('click', () => {
  applyVariant(btn.dataset.apply);
  scrollToStage();
  const checked = radios.find(radio => radio.checked);
  if (checked) checked.focus({ preventScroll: true });
}));

playBtn.addEventListener('click', () => {
  heroPausedByUser = hero.playing;
  hero.setPlaying(!hero.playing);
});

fallbackToggle.addEventListener('change', () => setForcedFallback(fallbackToggle.checked));

previewBtn.addEventListener('click', () => {
  setForcedFallback(!fallbackToggle.checked);
  scrollToStage();
  fallbackToggle.focus({ preventScroll: true });
});

function onReducedChange(event) {
  reduced = event.matches;
  stage.classList.toggle('is-reduced', reduced);
  renderers.forEach(r => {
    r.setStir(!reduced);
    r.setPlaying(!reduced && !(r === hero && heroPausedByUser));
  });
  renderUI(hero);
}
if (reduceQuery) {
  if (typeof reduceQuery.addEventListener === 'function') reduceQuery.addEventListener('change', onReducedChange);
  else if (typeof reduceQuery.addListener === 'function') reduceQuery.addListener(onReducedChange);
}

window.addEventListener('pagehide', event => {
  if (!event.persisted) renderers.forEach(r => r.destroy());
});

renderUI(hero);
