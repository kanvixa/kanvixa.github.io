'use strict';

(() => {
  /* ---------- Engine options ---------- */
  const DEFAULT_PRESET = 'ember';
  const BG_COLOR = '#0B0C10';
  const DPR_CAP = 2;
  const STEP_MS = 1000 / 60;          // one simulation step per 60 Hz frame, at any refresh rate
  const MAX_STEPS_PER_FRAME = 2;
  const MAX_FRAME_GAP = 100;          // ms; longer gaps (tab switch, jank) do not trigger catch-up
  const MIN_PARTICLES = 220;
  const MAX_PARTICLES = 2400;
  const LIFE_MIN = 90;                // steps
  const LIFE_MAX = 300;
  const SPEED_SPREAD_MIN = 0.6;       // per-particle speed multiplier range
  const SPEED_SPREAD_MAX = 1.4;
  const INERTIA = 0.8;                // 0 = snaps to the field, closer to 1 = longer, smoother curves
  const EDGE = 24;                    // px a particle may leave the canvas before it respawns
  const TRAIL_FADE = 0.07;            // alpha erased from the live trail layer per step
  const WEAVE_TARGET = 60;            // accumulated silk alpha that counts as a fully woven texture
  const SILK_FADE = 0.05;             // once woven, alpha erased from the silk layer...
  const SILK_FADE_EVERY = 20;         // ...every this many steps, so the texture keeps renewing
  const PREWARM_STEPS = 140;          // steps simulated before the first visible frame
  const SWAP_PREWARM_STEPS = 36;      // steps simulated right after a preset change or reseed
  const CROSSFADE_STEPS = 48;         // old frame fades out over this many steps
  const STILL_STEPS = 420;            // steps woven into a still frame
  const STILL_CHUNK = 60;             // steps per task while weaving a still frame
  const STILL_SILK_BOOST = 3.2;       // silk alpha multiplier for still frames
  const RESIZE_DEBOUNCE = 140;        // ms
  const REPORT_EVERY = 10;            // steps between stats callbacks
  const TAU = Math.PI * 2;

  // density: particles per CSS px². scale: noise frequency. twist: how far the noise turns the flow.
  // drift: field evolution per step. speed: px per step. silkAlpha / trailAlpha: stroke opacity per layer.
  const PRESETS = {
    ember: {
      accent: '#F5A623',
      colors: ['#F5A623', '#F76C6C', '#FFD08A', '#F8F8F2'],
      weights: [0.48, 0.22, 0.2, 0.1],
      density: 0.0011, scale: 0.0015, octaves: 2, twist: 1.5, drift: 0.0006,
      speed: 1.5, width: 1.2, silkWidth: 0.7, trailAlpha: 0.6, silkAlpha: 0.045,
    },
    coral: {
      accent: '#F76C6C',
      colors: ['#F76C6C', '#F5A623', '#FF9F8E', '#D9467A'],
      weights: [0.42, 0.26, 0.2, 0.12],
      density: 0.0017, scale: 0.0022, octaves: 2, twist: 2.0, drift: 0.0008,
      speed: 1.4, width: 1.1, silkWidth: 0.6, trailAlpha: 0.55, silkAlpha: 0.035,
    },
    tide: {
      accent: '#A0E7E5',
      colors: ['#A0E7E5', '#5FBFC4', '#F8F8F2', '#F5A623'],
      weights: [0.46, 0.28, 0.18, 0.08],
      density: 0.0009, scale: 0.0013, octaves: 3, twist: 2.6, drift: 0.0012,
      speed: 1.8, width: 1.2, silkWidth: 0.7, trailAlpha: 0.6, silkAlpha: 0.05,
    },
    moon: {
      accent: '#F8F8F2',
      colors: ['#F8F8F2', '#A0E7E5', '#C9C6E8'],
      weights: [0.6, 0.28, 0.12],
      density: 0.0006, scale: 0.0009, octaves: 1, twist: 1.1, drift: 0.0004,
      speed: 1.1, width: 1.3, silkWidth: 0.8, trailAlpha: 0.65, silkAlpha: 0.06,
    },
  };
  for (const preset of Object.values(PRESETS)) {
    const total = preset.weights.reduce((a, b) => a + b, 0);
    let run = 0;
    preset.cdf = preset.weights.map(weight => (run += weight / total));
  }

  const randomSeed = () => 10000 + Math.floor(Math.random() * 90000);

  function mulberry32(seed) {
    let a = seed | 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Seeded 3D gradient noise (improved Perlin), output roughly in -1..1.
  function createNoise(rand) {
    const base = new Uint8Array(256);
    for (let i = 0; i < 256; i++) base[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = base[i]; base[i] = base[j]; base[j] = tmp;
    }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = base[i & 255];

    const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
    const lerp = (a, b, t) => a + t * (b - a);
    const grad = (hash, x, y, z) => {
      const h = hash & 15;
      const u = h < 8 ? x : y;
      const v = h < 4 ? y : (h === 12 || h === 14 ? x : z);
      return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
    };

    return (x, y, z) => {
      const fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z);
      const X = fx & 255, Y = fy & 255, Z = fz & 255;
      x -= fx; y -= fy; z -= fz;
      const u = fade(x), v = fade(y), w = fade(z);
      const A = perm[X] + Y, AA = perm[A] + Z, AB = perm[A + 1] + Z;
      const B = perm[X + 1] + Y, BA = perm[B] + Z, BB = perm[B + 1] + Z;
      return lerp(
        lerp(
          lerp(grad(perm[AA], x, y, z), grad(perm[BA], x - 1, y, z), u),
          lerp(grad(perm[AB], x, y - 1, z), grad(perm[BB], x - 1, y - 1, z), u), v),
        lerp(
          lerp(grad(perm[AA + 1], x, y, z - 1), grad(perm[BA + 1], x - 1, y, z - 1), u),
          lerp(grad(perm[AB + 1], x, y - 1, z - 1), grad(perm[BB + 1], x - 1, y - 1, z - 1), u), v),
        w);
    };
  }

  /**
   * Draws the flow field on `canvas`. Three offscreen layers:
   * silk (slow accumulation, the woven texture), trail (fast-fading strokes) and ghost (previous frame during a crossfade).
   * Returns null when 2D canvas is unavailable.
   */
  function createFlowField(canvas, options = {}) {
    const ctx = canvas.getContext('2d');
    const [silk, trail, ghost] = [0, 1, 2].map(() => document.createElement('canvas'));
    const silkCtx = silk.getContext('2d');
    const trailCtx = trail.getContext('2d');
    const ghostCtx = ghost.getContext('2d');
    if (!ctx || !silkCtx || !trailCtx || !ghostCtx || typeof Path2D !== 'function') return null;

    const onStats = typeof options.onStats === 'function' ? options.onStats : () => {};
    let cfg = PRESETS[options.preset] || PRESETS[DEFAULT_PRESET];
    let seed = Number.isFinite(options.seed) ? options.seed : randomSeed();
    let playing = options.playing !== false;

    let w = 0, h = 0, dpr = 1;
    let noise = null, bias = 0, z = 0;
    let count = 0, px, py, vx, vy, life, speedMul, col;
    let weaveInk = 0, sinceSilkFade = 0, ghostLeft = 0, stepCount = 0, lastReport = 0;
    let raf = 0, last = 0, acc = 0;
    let visible = !document.hidden, inView = true, weaving = false;
    let stillToken = 0, stillTimer = 0, resizeTimer = 0;

    function setField(nextSeed) {
      seed = nextSeed;
      const rand = mulberry32(seed);
      noise = createNoise(rand);
      bias = rand() * TAU;      // dominant flow direction changes with every seed
      z = rand() * 64;
    }

    function angleAt(x, y) {
      let sum = 0, amp = 1, norm = 0, f = cfg.scale;
      for (let o = 0; o < cfg.octaves; o++) {
        sum += amp * noise(x * f, y * f, z + o * 17.3);
        norm += amp; amp *= 0.5; f *= 2.07;
      }
      return bias + (sum / norm) * TAU * cfg.twist;
    }

    function pickColor() {
      const r = Math.random();
      const cdf = cfg.cdf;
      for (let k = 0; k < cdf.length; k++) if (r <= cdf[k]) return k;
      return cdf.length - 1;
    }

    function spawn(i) {
      px[i] = Math.random() * w;
      py[i] = Math.random() * h;
      const a = angleAt(px[i], py[i]);
      const s = cfg.speed * speedMul[i];
      vx[i] = Math.cos(a) * s;
      vy[i] = Math.sin(a) * s;
      life[i] = LIFE_MIN + Math.random() * (LIFE_MAX - LIFE_MIN);
      col[i] = pickColor();
    }

    function allocate() {
      count = Math.round(Math.min(MAX_PARTICLES, Math.max(MIN_PARTICLES, w * h * cfg.density)));
      px = new Float32Array(count); py = new Float32Array(count);
      vx = new Float32Array(count); vy = new Float32Array(count);
      life = new Float32Array(count); speedMul = new Float32Array(count);
      col = new Uint8Array(count);
      for (let i = 0; i < count; i++) {
        speedMul[i] = SPEED_SPREAD_MIN + Math.random() * (SPEED_SPREAD_MAX - SPEED_SPREAD_MIN);
        spawn(i);
        life[i] *= Math.random(); // stagger respawns
      }
    }

    function erase(layer, alpha) {
      layer.globalCompositeOperation = 'destination-out';
      layer.globalAlpha = alpha;
      layer.fillStyle = '#000';
      layer.fillRect(0, 0, w, h);
      layer.globalCompositeOperation = 'source-over';
    }

    function strokeAll(layer, paths, alpha, width) {
      layer.globalAlpha = alpha;
      layer.lineWidth = width;
      for (let k = 0; k < paths.length; k++) {
        layer.strokeStyle = cfg.colors[k];
        layer.stroke(paths[k]);
      }
    }

    function step(silkBoost = 1) {
      z += cfg.drift;
      const paths = cfg.colors.map(() => new Path2D());
      const keep = 1 - INERTIA;
      for (let i = 0; i < count; i++) {
        const a = angleAt(px[i], py[i]);
        const s = cfg.speed * speedMul[i];
        vx[i] = vx[i] * INERTIA + Math.cos(a) * s * keep;
        vy[i] = vy[i] * INERTIA + Math.sin(a) * s * keep;
        const nx = px[i] + vx[i];
        const ny = py[i] + vy[i];
        if (--life[i] <= 0 || nx < -EDGE || nx > w + EDGE || ny < -EDGE || ny > h + EDGE) { spawn(i); continue; }
        const path = paths[col[i]];
        path.moveTo(px[i], py[i]);
        path.lineTo(nx, ny);
        px[i] = nx; py[i] = ny;
      }

      erase(trailCtx, TRAIL_FADE);
      strokeAll(trailCtx, paths, cfg.trailAlpha, cfg.width);

      if (weaveInk >= WEAVE_TARGET && ++sinceSilkFade >= SILK_FADE_EVERY) {
        sinceSilkFade = 0;
        erase(silkCtx, SILK_FADE);
      }
      const silkAlpha = Math.min(1, cfg.silkAlpha * silkBoost);
      strokeAll(silkCtx, paths, silkAlpha, cfg.silkWidth);
      weaveInk += silkAlpha;

      if (ghostLeft > 0) ghostLeft--;
      stepCount++;
    }

    function prewarm(steps) { for (let i = 0; i < steps; i++) step(); }

    function composite() {
      const cw = canvas.width, ch = canvas.height;
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.fillStyle = BG_COLOR;
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(silk, 0, 0);
      if (ghostLeft > 0) {
        const t = ghostLeft / CROSSFADE_STEPS;
        ctx.globalAlpha = t * t * (3 - 2 * t);
        ctx.drawImage(ghost, 0, 0);
        ctx.globalAlpha = 1;
      }
      ctx.globalCompositeOperation = 'lighter'; // live trails brighten the silk they cross
      ctx.drawImage(trail, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
    }

    function clearLayers() {
      silkCtx.clearRect(0, 0, w, h);
      trailCtx.clearRect(0, 0, w, h);
      weaveInk = 0;
      sinceSilkFade = 0;
    }

    function report() {
      lastReport = stepCount;
      onStats({ seed, count, weave: Math.min(1, weaveInk / WEAVE_TARGET), running: raf !== 0, weaving, playing });
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const nw = Math.max(1, Math.round(rect.width));
      const nh = Math.max(1, Math.round(rect.height));
      const ndpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      if (nw === w && nh === h && ndpr === dpr && count) return false;
      w = nw; h = nh; dpr = ndpr;
      const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
      for (const c of [canvas, silk, trail, ghost]) { c.width = pw; c.height = ph; }
      for (const layer of [silkCtx, trailCtx]) {
        layer.setTransform(dpr, 0, 0, dpr, 0, 0);
        layer.lineCap = 'round';
        layer.lineJoin = 'round';
      }
      return true;
    }

    // Weaves a finished frame in chunks; the canvas keeps the previous image until the last chunk is done.
    function renderStill() {
      const token = ++stillToken;
      clearTimeout(stillTimer);
      weaving = true;
      sync();
      report();
      clearLayers();
      ghostLeft = 0;
      let done = 0;
      const chunk = () => {
        if (token !== stillToken) return;
        const n = Math.min(STILL_CHUNK, STILL_STEPS - done);
        for (let i = 0; i < n; i++) step(STILL_SILK_BOOST);
        done += n;
        if (done < STILL_STEPS) { stillTimer = setTimeout(chunk, 0); return; }
        weaving = false;
        composite();
        sync();
        report();
      };
      stillTimer = setTimeout(chunk, 0);
    }

    function rebuild() {
      allocate();
      clearLayers();
      ghostLeft = 0;
      if (playing) { prewarm(PREWARM_STEPS); composite(); report(); }
      else renderStill();
    }

    // Live: crossfade from the current frame. Stopped: weave a new still frame.
    function transition(apply) {
      if (playing) ghostCtx.drawImage(canvas, 0, 0);
      apply();
      if (playing) {
        clearLayers();
        prewarm(SWAP_PREWARM_STEPS);
        ghostLeft = CROSSFADE_STEPS;
        composite();
        report();
      } else {
        renderStill();
      }
    }

    function frame(time) {
      raf = requestAnimationFrame(frame);
      const dt = last ? Math.min(time - last, MAX_FRAME_GAP) : STEP_MS;
      last = time;
      acc += dt;
      let n = 0;
      while (acc >= STEP_MS && n < MAX_STEPS_PER_FRAME) { step(); acc -= STEP_MS; n++; }
      if (acc >= STEP_MS) acc = 0;
      if (n) {
        composite();
        if (stepCount - lastReport >= REPORT_EVERY) report();
      }
    }

    function sync() {
      const run = playing && visible && inView && !weaving;
      if (run && !raf) { last = 0; acc = 0; raf = requestAnimationFrame(frame); }
      else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    const scheduleResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (resize()) rebuild(); }, RESIZE_DEBOUNCE);
    };
    const onVisibility = () => { visible = !document.hidden; sync(); report(); };

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleResize) : null;
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting; sync(); })
      : null;

    setField(seed);
    resize();
    rebuild();
    if (ro) ro.observe(canvas);
    if (io) io.observe(canvas);
    window.addEventListener('resize', scheduleResize);
    document.addEventListener('visibilitychange', onVisibility);
    sync();
    report();

    return {
      get seed() { return seed; },
      setPreset(name) {
        const next = PRESETS[name];
        if (!next || next === cfg) return;
        transition(() => { cfg = next; allocate(); });
      },
      reseed(nextSeed = randomSeed()) {
        transition(() => setField(nextSeed));
        return seed;
      },
      setPlaying(value) {
        playing = Boolean(value);
        if (playing && weaving) { stillToken++; clearTimeout(stillTimer); weaving = false; }
        sync();
        report();
      },
      destroy() {
        stillToken++;
        clearTimeout(stillTimer);
        clearTimeout(resizeTimer);
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        window.removeEventListener('resize', scheduleResize);
        document.removeEventListener('visibilitychange', onVisibility);
      },
    };
  }

  /* ---------- Demo wiring ---------- */
  const INITIAL_SEED = 48213;   // fixed so the first view is always the same composition
  const RIPPLE_MS = 900;        // matches the ff-ripple animation duration
  const ANNOUNCE_DELAY = 60;
  const IGNORE_CLICKS = '.ff-dock, a, button, input, label';
  const t = typeof window.kxT === 'function' ? window.kxT : s => s;

  function mountDemo() {
    const stage = document.querySelector('[data-flow-field]');
    if (!stage) return;
    const canvas = stage.querySelector('.ff-canvas');
    const els = {
      seed: stage.querySelector('#ff-seed'),
      count: stage.querySelector('#ff-count'),
      weave: stage.querySelector('#ff-weave'),
      weaveFill: stage.querySelector('#ff-weave-fill'),
      state: stage.querySelector('#ff-state'),
      status: stage.querySelector('#ff-status'),
      toggle: stage.querySelector('#ff-toggle'),
      toggleLabel: stage.querySelector('#ff-toggle-label'),
      reseed: stage.querySelector('#ff-reseed'),
    };
    const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
    const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = Boolean(motionQuery && motionQuery.matches);
    let playing = !reduced;
    let announceTimer = 0;
    let stateLabel = '';   // English key of the run state currently shown

    // Card swatches and the stage accent come from PRESETS, the single source of preset colors.
    for (const card of stage.querySelectorAll('.ff-preset')) {
      const preset = PRESETS[card.dataset.preset];
      if (!preset) continue;
      card.style.setProperty('--pc', preset.accent);
      card.style.setProperty('--sw', `linear-gradient(120deg, ${preset.colors.join(', ')})`);
    }
    const applyAccent = name => { if (PRESETS[name]) stage.style.setProperty('--ff-accent', PRESETS[name].accent); };

    const checked = stage.querySelector('input[name="ff-preset"]:checked');
    const startPreset = checked ? checked.value : DEFAULT_PRESET;
    applyAccent(startPreset);

    function showStats(s) {
      els.seed.textContent = '#' + String(s.seed).padStart(5, '0');
      els.count.textContent = s.count.toLocaleString(locale);
      els.weave.textContent = Math.round(s.weave * 100) + '%';
      els.weaveFill.style.transform = `scaleX(${s.weave.toFixed(3)})`;
      const run = s.weaving ? 'weaving' : s.running ? 'live' : 'stopped';
      const label = s.weaving ? 'Weaving…' : s.running ? 'Live' : (!s.playing && reduced ? 'Still frame' : 'Paused');
      stage.dataset.run = run;
      if (stateLabel !== label) {
        stateLabel = label;
        els.state.textContent = t(label);
      }
    }

    function announce(message) {
      clearTimeout(announceTimer);
      els.status.textContent = '';
      announceTimer = setTimeout(() => { els.status.textContent = message; }, ANNOUNCE_DELAY);
    }

    // The stage mirrors the play state so CSS can retire the reduced-motion note once Play is pressed.
    function updateToggle() {
      els.toggle.dataset.playing = String(playing);
      stage.dataset.playing = String(playing);
      els.toggleLabel.textContent = t(playing ? 'Pause' : 'Play');
    }

    function ripple(x, y) {
      if (reduced) return;
      const el = document.createElement('span');
      el.className = 'ff-ripple';
      el.setAttribute('aria-hidden', 'true');
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      stage.appendChild(el);
      setTimeout(() => el.remove(), RIPPLE_MS);
    }

    const field = createFlowField(canvas, { preset: startPreset, seed: INITIAL_SEED, playing, onStats: showStats });
    if (!field) {
      stage.classList.add('is-fallback');
      stage.dataset.run = 'stopped';
      for (const control of stage.querySelectorAll('.ff-dock button, .ff-dock input')) control.disabled = true;
      return;
    }
    updateToggle();

    function reseed(x, y) {
      ripple(x, y);
      const seed = field.reseed();
      announce(`${t('Field reseeded')}. ${t('Seed')} ${seed}`);
    }

    stage.addEventListener('click', event => {
      if (event.target.closest(IGNORE_CLICKS)) return;
      const selection = window.getSelection ? String(window.getSelection()) : '';
      if (selection) return; // finishing a text selection is not a reseed
      const rect = stage.getBoundingClientRect();
      reseed(event.clientX - rect.left, event.clientY - rect.top);
    });

    els.reseed.addEventListener('click', () => {
      const rect = stage.getBoundingClientRect();
      reseed(rect.width / 2, rect.height / 2);
    });

    els.toggle.addEventListener('click', () => {
      playing = !playing;
      field.setPlaying(playing);
      updateToggle();
    });

    stage.addEventListener('change', event => {
      const input = event.target;
      if (input.name !== 'ff-preset') return;
      applyAccent(input.value);
      field.setPreset(input.value);
      const name = input.closest('.ff-preset').querySelector('.ff-preset__name').textContent.trim();
      announce(`${t('Preset applied:')} ${name}`);
    });

    const onMotionChange = event => {
      reduced = event.matches;
      playing = !reduced;
      field.setPlaying(playing);
      updateToggle();
    };
    if (motionQuery) {
      if (typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', onMotionChange);
      else if (typeof motionQuery.addListener === 'function') motionQuery.addListener(onMotionChange);
    }

    window.addEventListener('pagehide', event => { if (!event.persisted) field.destroy(); });
  }

  mountDemo();
})();
