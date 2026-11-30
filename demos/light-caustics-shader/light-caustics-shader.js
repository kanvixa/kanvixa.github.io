'use strict';

/* Light caustics shader: pool-floor caustics in WebGL with a chromatic split on the bright lines.
   createCaustics(root, options) drives one [data-caustics] element; the block at the bottom wires the demo controls. */
(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-caustics]';
  const MAX_DPR = 2;              // devicePixelRatio cap
  const MAX_PIXELS = 1.6e6;       // render budget; larger canvases are scaled down
  const QUALITY_MIN = 0.6;        // lowest render scale the adaptive step may reach
  const QUALITY_STEP = 0.8;       // factor applied each time frames are too slow
  const SLOW_FRAME_MS = 28;       // average frame time that lowers the render scale
  const SLOW_FRAME_WINDOW = 45;   // frames averaged before deciding
  const VARIANT_FADE_MS = 700;    // color and density crossfade between variants
  const FOCUS_EASE = 4;           // how fast the glint follows the pointer, per second
  const STILL_TIME = 7.3;         // shader time of the first frame and of the reduced-motion still
  const CHROMA_OFFSET = 0.028;    // RGB sample offset in pattern units at --lc-chroma: 1
  const DEFAULT_SPEED = 1;
  const SPEED_MAX = 2;
  const DEFAULTS = {
    deep: '#012A36', shallow: '#0A4F5C', light: '#14B8C4', hot: '#BFF7FF',
    intensity: 1, chroma: 1, scale: 4, glint: 1, focusX: 0.72, focusY: 0.3,
  };

  const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uShallow;
uniform vec3 uLight;
uniform vec3 uHot;
uniform float uIntensity;
uniform float uChroma;
uniform float uScale;
uniform float uGlint;
uniform vec2 uFocus;

vec2 hash2(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(p) * 43758.5453);
}

// Distance to the nearest border of an animated Voronoi field (F2 - F1): zero on the borders.
float cellEdge(vec2 p, float t) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 r = g + 0.5 + 0.42 * sin(t + 6.2831853 * hash2(i + g)) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(d2) - sqrt(d1);
}

// Two drifting cell networks under a gently warped surface; where they cross, the light focuses.
float caustic(vec2 p, float t) {
  vec2 w = p + 0.24 * vec2(sin(p.y * 1.7 + t * 0.9), sin(p.x * 1.5 - t * 0.8));
  float a = exp(-cellEdge(w, t * 0.9) * 12.0);
  float b = exp(-cellEdge(w * 1.62 + vec2(4.7, 1.3), -t * 1.1) * 16.0);
  return a * 0.7 + b * 0.4 + a * b * 1.6;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  p *= uScale * (1.0 + 0.28 * uv.y); // the floor recedes: denser toward the top
  float t = uTime;

  // Chromatic split: red and blue sample the pattern slightly apart, so bright lines fringe.
  vec2 off = vec2(0.8, 0.6) * uChroma;
  vec3 c = vec3(caustic(p + off, t), caustic(p, t), caustic(p - off, t));

  vec2 fd = (uv - uFocus) * vec2(aspect, 1.0);
  float glow = exp(-dot(fd, fd) * 2.6);
  float swell = 0.62 + 0.38 * sin(p.x * 0.45 + t * 0.35) * sin(p.y * 0.55 - t * 0.3);
  float gain = uIntensity * (swell + uGlint * glow * 0.9);

  vec3 base = mix(uDeep, uShallow, clamp(uv.y * 0.85 + glow * 0.45 * uGlint, 0.0, 1.0));
  vec3 add = uLight * c * gain * 0.85 + uHot * c * c * c * gain * 1.3;
  vec3 col = base + (1.0 - exp(-add * 1.6));

  float vig = 1.0 - smoothstep(0.3, 1.3, length((uv - 0.5) * vec2(aspect * 0.75, 1.0)));
  col *= mix(0.7, 1.0, vig);
  col += (hash2(gl_FragCoord.xy).x - 0.5) / 255.0; // dither against banding
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  const UNIFORMS = ['uRes', 'uTime', 'uDeep', 'uShallow', 'uLight', 'uHot', 'uIntensity', 'uChroma', 'uScale', 'uGlint', 'uFocus'];

  function parseHex(value) {
    const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value).trim());
    if (!match) return null;
    const hex = match[1].length === 3 ? match[1].replace(/./g, ch => ch + ch) : match[1];
    const n = parseInt(hex, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function mixParams(a, b, t) {
    const out = {};
    for (const key of Object.keys(b)) {
      out[key] = Array.isArray(b[key])
        ? b[key].map((v, i) => a[key][i] + (v - a[key][i]) * t)
        : a[key] + (b[key] - a[key]) * t;
    }
    return out;
  }

  const easeInOutCubic = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function createCaustics(root, options = {}) {
    const canvas = root.querySelector('canvas');
    const pointerTarget = options.pointerTarget || root;
    const onState = options.onState || (() => {});
    const motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    const reduced = () => motionQuery.matches;

    let gl = null;
    let program = null;
    let buffer = null;
    let loc = {};
    let failure = null;            // null, 'unavailable' or 'lost'
    let forcedFallback = false;
    let raf = 0;
    let last = 0;
    let time = STILL_TIME;
    let speed = Math.min(SPEED_MAX, Math.max(0, options.speed ?? DEFAULT_SPEED));
    let playing = !reduced();
    let inView = true;
    let pageVisible = !document.hidden;
    let quality = 1;
    let slowTotal = 0;
    let slowFrames = 0;
    let params = readParams();
    let tween = null;
    let pointer = null;
    const focus = { x: params.focusX, y: 1 - params.focusY };

    function readParams() {
      const style = getComputedStyle(root);
      const raw = name => style.getPropertyValue(name).trim();
      const color = (name, def) => parseHex(raw(name)) || parseHex(def);
      const number = (name, def) => { const v = parseFloat(raw(name)); return Number.isFinite(v) ? v : def; };
      return {
        deep: color('--lc-deep', DEFAULTS.deep),
        shallow: color('--lc-shallow', DEFAULTS.shallow),
        light: color('--lc-light', DEFAULTS.light),
        hot: color('--lc-hot', DEFAULTS.hot),
        intensity: number('--lc-intensity', DEFAULTS.intensity),
        chroma: number('--lc-chroma', DEFAULTS.chroma),
        scale: number('--lc-scale', DEFAULTS.scale),
        glint: number('--lc-glint', DEFAULTS.glint),
        focusX: number('--lc-focus-x', DEFAULTS.focusX),
        focusY: number('--lc-focus-y', DEFAULTS.focusY),
      };
    }

    function compile(type, source) {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
      gl.deleteShader(shader);
      return null;
    }

    function buildProgram() {
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) {
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
        return false;
      }
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      gl.useProgram(program);
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(program, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      loc = {};
      for (const name of UNIFORMS) loc[name] = gl.getUniformLocation(program, name);
      return true;
    }

    function initGL() {
      if (!canvas) return false;
      try {
        gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
      } catch (error) {
        gl = null;
      }
      return Boolean(gl) && buildProgram();
    }

    const canRender = () => Boolean(gl) && !failure && !forcedFallback && inView && pageVisible;
    const isMoving = () => playing && speed > 0;

    function focusTarget() {
      return pointer || { x: params.focusX, y: 1 - params.focusY };
    }

    function focusMoving() {
      const target = focusTarget();
      return Math.hypot(target.x - focus.x, target.y - focus.y) > 0.001;
    }

    function stepFocus(dt) {
      const target = focusTarget();
      const k = reduced() ? 1 : 1 - Math.exp(-dt * FOCUS_EASE);
      focus.x += (target.x - focus.x) * k;
      focus.y += (target.y - focus.y) * k;
    }

    function resize() {
      if (!gl || failure) return;
      const rect = root.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR) * quality;
      let w = Math.max(1, Math.round(rect.width * dpr));
      let h = Math.max(1, Math.round(rect.height * dpr));
      const over = Math.sqrt((w * h) / MAX_PIXELS);
      if (over > 1) { w = Math.max(1, Math.round(w / over)); h = Math.max(1, Math.round(h / over)); }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      wake();
    }

    function draw() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(loc.uRes, canvas.width, canvas.height);
      gl.uniform1f(loc.uTime, time);
      gl.uniform3fv(loc.uDeep, params.deep);
      gl.uniform3fv(loc.uShallow, params.shallow);
      gl.uniform3fv(loc.uLight, params.light);
      gl.uniform3fv(loc.uHot, params.hot);
      gl.uniform1f(loc.uIntensity, params.intensity);
      gl.uniform1f(loc.uChroma, params.chroma * CHROMA_OFFSET);
      gl.uniform1f(loc.uScale, params.scale);
      gl.uniform1f(loc.uGlint, params.glint);
      gl.uniform2f(loc.uFocus, focus.x, focus.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!root.classList.contains('is-live')) { root.classList.add('is-live'); emit(); }
    }

    // Drops the render scale when the GPU cannot keep up; never raises it again.
    function watchFrameTime(dt) {
      if (quality <= QUALITY_MIN) return;
      slowTotal += dt * 1000;
      slowFrames += 1;
      if (slowFrames < SLOW_FRAME_WINDOW) return;
      const average = slowTotal / slowFrames;
      slowTotal = 0;
      slowFrames = 0;
      if (average > SLOW_FRAME_MS) { quality = Math.max(QUALITY_MIN, quality * QUALITY_STEP); resize(); }
    }

    function frame(now) {
      raf = 0;
      if (!canRender()) { last = 0; return; }
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const moving = isMoving();
      if (moving) time += dt * speed;
      if (tween) {
        const t = Math.min(1, Math.max(0, (now - tween.start) / VARIANT_FADE_MS));
        params = mixParams(tween.from, tween.to, easeInOutCubic(t));
        if (t >= 1) tween = null;
      }
      stepFocus(dt);
      draw();
      if (moving && dt > 0) watchFrameTime(dt);
      if (moving || tween || focusMoving()) requestFrame();
      else last = 0;
    }

    function requestFrame() {
      if (!raf && canRender()) raf = requestAnimationFrame(frame);
    }

    // Entry point for every outside trigger: restarts the clock so a resumed loop never jumps.
    function wake() {
      if (!raf) last = 0;
      requestFrame();
    }

    function getState() {
      return {
        mode: failure ? 'fallback-' + failure : forcedFallback ? 'fallback-preview' : 'live',
        playing,
        speed,
        reduced: reduced(),
        variant: root.dataset.variant || 'pool',
      };
    }

    function emit() { onState(getState()); }

    /* ---------- Events ---------- */
    function onPointerMove(event) {
      if (reduced()) return;
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer = {
        x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
        y: Math.min(1, Math.max(0, 1 - (event.clientY - rect.top) / rect.height)),
      };
      wake();
    }
    function onPointerLeave() { pointer = null; wake(); }
    function onVisibility() { pageVisible = !document.hidden; if (pageVisible) wake(); }
    function onMotionChange() {
      playing = !reduced();
      pointer = null;
      wake();
      emit();
    }
    function onContextLost(event) {
      event.preventDefault();
      failure = 'lost';
      cancelAnimationFrame(raf);
      raf = 0;
      root.classList.remove('is-live');
      emit();
    }
    function onContextRestored() {
      failure = buildProgram() ? null : 'unavailable';
      resize();
      emit();
    }

    const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
    const viewObserver = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
          inView = entries[entries.length - 1].isIntersecting;
          if (inView) wake();
        })
      : null;

    if (initGL()) {
      canvas.addEventListener('webglcontextlost', onContextLost);
      canvas.addEventListener('webglcontextrestored', onContextRestored);
      if (resizeObserver) resizeObserver.observe(root);
      if (viewObserver) viewObserver.observe(root);
      window.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', onVisibility);
      pointerTarget.addEventListener('pointermove', onPointerMove);
      pointerTarget.addEventListener('pointerleave', onPointerLeave);
      if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
      else if (motionQuery.addListener) motionQuery.addListener(onMotionChange);
      resize();
    } else {
      failure = 'unavailable';
    }
    emit();

    return {
      setVariant(name) {
        root.dataset.variant = name;
        const target = readParams();
        if (reduced() || !gl || failure) { params = target; tween = null; }
        else tween = { from: params, to: target, start: performance.now() };
        wake();
        emit();
      },
      setSpeed(value) {
        speed = Math.min(SPEED_MAX, Math.max(0, Number(value) || 0));
        wake();
        emit();
      },
      play() { playing = true; wake(); emit(); },
      pause() { playing = false; emit(); },
      toggle() { playing = !playing; wake(); emit(); },
      setFallback(on) {
        forcedFallback = Boolean(on);
        if (forcedFallback) {
          cancelAnimationFrame(raf);
          raf = 0;
          root.classList.remove('is-live');
        }
        wake();
        emit();
      },
      getState,
      // Public teardown for framework ports (unmount); the standalone demo keeps the item alive.
      destroy() {
        cancelAnimationFrame(raf);
        raf = 0;
        if (resizeObserver) resizeObserver.disconnect();
        if (viewObserver) viewObserver.disconnect();
        window.removeEventListener('resize', resize);
        document.removeEventListener('visibilitychange', onVisibility);
        pointerTarget.removeEventListener('pointermove', onPointerMove);
        pointerTarget.removeEventListener('pointerleave', onPointerLeave);
        if (motionQuery.removeEventListener) motionQuery.removeEventListener('change', onMotionChange);
        else if (motionQuery.removeListener) motionQuery.removeListener(onMotionChange);
        if (canvas) {
          canvas.removeEventListener('webglcontextlost', onContextLost);
          canvas.removeEventListener('webglcontextrestored', onContextRestored);
        }
        if (gl) {
          const loseContext = gl.getExtension('WEBGL_lose_context');
          gl.deleteBuffer(buffer);
          gl.deleteProgram(program);
          if (loseContext) loseContext.loseContext();
          gl = null;
        }
        root.classList.remove('is-live');
      },
    };
  }

  /* ---------- Demo wiring ---------- */
  const root = document.querySelector(ROOT_SELECTOR);
  if (!root) return;

  const t = window.kxT || (s => s);
  const page = document.querySelector('.page');
  const stage = root.closest('.stage') || root;
  const status = document.querySelector('[data-status]');
  const statusText = document.querySelector('[data-status-text]');
  const playButton = document.querySelector('[data-play]');
  const playLabel = document.querySelector('[data-play-label]');
  const speedInput = document.querySelector('[data-speed]');
  const speedOutput = document.querySelector('[data-speed-output]');
  const fallbackToggle = document.querySelector('[data-fallback-toggle]');
  const lookInputs = document.querySelectorAll('input[name="look"]');
  const samples = document.querySelectorAll('[data-sample]');
  const numberFormat = new Intl.NumberFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const STATUS = {
    'fallback-unavailable': ['fallback', 'Static fallback · WebGL unavailable'],
    'fallback-lost': ['fallback', 'Static fallback · WebGL context lost'],
    'fallback-preview': ['fallback', 'Static fallback · preview'],
  };

  function statusFor(state) {
    if (STATUS[state.mode]) return STATUS[state.mode];
    if (!state.playing) return ['paused', state.reduced ? 'Still frame · reduced motion' : 'Paused'];
    if (state.speed === 0) return ['paused', 'Holding still'];
    return ['live', 'Live WebGL shader'];
  }

  function renderState(state) {
    const [mode, text] = statusFor(state);
    status.dataset.mode = mode;
    statusText.textContent = t(text);
    const fallback = state.mode !== 'live';
    const broken = state.mode === 'fallback-unavailable' || state.mode === 'fallback-lost';
    playButton.disabled = fallback;
    playButton.dataset.state = state.playing ? 'playing' : 'paused';
    playLabel.textContent = t(state.playing ? 'Pause' : 'Play');
    speedInput.disabled = fallback;
    fallbackToggle.checked = fallback;
    fallbackToggle.disabled = broken;
  }

  function renderSpeed(value) {
    const text = numberFormat.format(value) + '×';
    speedOutput.textContent = text;
    speedInput.setAttribute('aria-valuetext', text);
    speedInput.style.setProperty('--fill', ((value - Number(speedInput.min)) / (Number(speedInput.max) - Number(speedInput.min))) * 100 + '%');
  }

  function showSample(name, animate) {
    samples.forEach(el => {
      const active = el.dataset.sample === name;
      el.hidden = !active;
      el.classList.remove('is-entering');
      if (active && animate) {
        void el.offsetWidth; // restart the entrance animation
        el.classList.add('is-entering');
      }
    });
  }

  // Sync with whatever the browser restored into the form controls.
  const initialLook = (Array.from(lookInputs).find(input => input.checked) || { value: 'pool' }).value;
  const initialSpeed = parseFloat(speedInput.value);
  root.dataset.variant = initialLook;
  page.dataset.look = initialLook;
  showSample(initialLook, false);
  renderSpeed(initialSpeed);

  const caustics = createCaustics(root, { pointerTarget: stage, speed: initialSpeed, onState: renderState });

  lookInputs.forEach(input => input.addEventListener('change', () => {
    if (!input.checked) return;
    page.dataset.look = input.value;
    caustics.setVariant(input.value);
    showSample(input.value, !caustics.getState().reduced);
  }));

  speedInput.addEventListener('input', () => {
    const value = parseFloat(speedInput.value);
    renderSpeed(value);
    caustics.setSpeed(value);
  });

  playButton.addEventListener('click', () => caustics.toggle());
  fallbackToggle.addEventListener('change', () => caustics.setFallback(fallbackToggle.checked));
})();
