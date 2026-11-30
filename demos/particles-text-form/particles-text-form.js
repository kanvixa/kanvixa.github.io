'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-particle-text]';
const DEFAULT_WORD = 'Hello';
const MAX_CHARS = 10;                    // keep in sync with maxlength on the input
const FONT_FAMILY = '"Unbounded", ui-sans-serif, system-ui, sans-serif';
const FONT_WEIGHT = 800;
const FONT_TIMEOUT = 1200;               // ms to wait for the web font before sampling with the fallback
const UPPERCASE = true;

// Layout of the word inside the canvas (shares of width and height)
const TEXT_MAX_WIDTH = 0.84;
const TEXT_MAX_HEIGHT = 0.46;            // height share of a single-line word
const TEXT_CENTER_Y = 0.53;
const STACK_HEIGHT = 0.5;                // height share of a word split over two lines
const STACK_GAIN = 1.3;                  // split only when the two-line layout is this much larger
const LINE_GAP = 0.16;                   // gap between the two lines, as a share of the font size

// Particle budget
const AREA_PER_PARTICLE = 120;           // CSS px² of canvas per particle
const MIN_PARTICLES = 1600;
const MAX_PARTICLES = 5200;
const FILL_RATIO = 0.85;                 // share of particles that form the word; the rest drift as dust
const MIN_GAP = 2;                       // smallest sampling gap in CSS px
const GAP_REFERENCE = 4.5;               // gap at which dots keep their base size
const ALPHA_THRESHOLD = 128;
const JITTER = 0.18;                     // random offset of each sample, as a share of the gap
const DOT_SIZE = [1.4, 2.6];             // CSS px

// Motion
const FRAME_MS = 1000 / 60;
const MAX_STEP_MS = 34;
const SPRING = [0.035, 0.075];
const DAMPING = [0.8, 0.88];
const DUST_DAMPING = 0.965;
const DUST_DRIFT = 0.03;
const DUST_KICK = 3;
const WRAP_MARGIN = 24;
const SHIMMER = 0.7;                     // px of idle wobble around each target
const SHIMMER_RATE = 0.0017;
const STAGGER_MS = 520;                  // left-to-right release sweep when the word changes
const STAGGER_JITTER = 90;
const SETTLED_SPEED = 0.6;
const SETTLED_DISTANCE = 2;

// Pointer and bursts
const REPEL_RADIUS = 110;                // scaled down on narrow canvases
const REPEL_FORCE = 5;
const POINTER_WIND = 0.3;
const POINTER_MAX_SPEED = 30;
const BURST_RADIUS = 170;
const BURST_FORCE = 18;
const SCATTER_SPEED = [6, 22];
const SCATTER_RECOVER_MS = 900;
const SCATTER_MIN_PULL = 0.08;

// Color by travel speed: resting gradient -> cyan -> white
const SPEED_FULL = 16;                   // px per frame that reaches white
const SPEED_GROW = 0.6;                  // dots grow by this share at full speed
const COLOR_REST = ['#6E63E8', '#FF6EC7'];
const COLOR_RUSH = '#7DF9FF';
const COLOR_PEAK = '#FFFFFF';
const DUST_ALPHA = 0.22;
const HALO_ALPHA = 0.2;
const HALO_SCALE = 3.2;
const HALO_FROM = 0.35;                  // speed share from which a soft halo is drawn
const TRAIL_FADE = 0.32;                 // share of the previous frame erased per frame
const GRADIENT_STEPS = 6;
const SPEED_STEPS = 14;

const HUD_INTERVAL = 250;
const MAX_DPR = 2;
const TAU = Math.PI * 2;

const HINTS = {
  idle: 'Move through the word to scatter it. Click or tap for a burst.',
  paused: 'Motion is paused. Pick a word to redraw it as still dots.',
  reduced: 'Reduced motion is on, so the word is drawn as still dots.',
};
const ERROR_EMPTY = 'Type at least one letter or number.';

/* ---------- Helpers ---------- */
const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const rand = (min, max) => min + Math.random() * (max - min);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mixRgb = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Fill styles are prebuilt per layer (word or dust), gradient step and speed step,
// so a frame switches fillStyle a few dozen times instead of once per particle.
function buildPalette() {
  const restFrom = hexToRgb(COLOR_REST[0]);
  const restTo = hexToRgb(COLOR_REST[1]);
  const rush = hexToRgb(COLOR_RUSH);
  const peak = hexToRgb(COLOR_PEAK);
  const core = [], halo = [], grow = [], speed = [];
  for (let layer = 0; layer < 2; layer++) {
    const floor = layer === 0 ? 1 : DUST_ALPHA;
    for (let g = 0; g < GRADIENT_STEPS; g++) {
      const rest = mixRgb(restFrom, restTo, g / (GRADIENT_STEPS - 1));
      for (let s = 0; s < SPEED_STEPS; s++) {
        const t = s / (SPEED_STEPS - 1);
        const rgb = t < 0.5 ? mixRgb(rest, rush, t * 2) : mixRgb(rush, peak, t * 2 - 1);
        core.push(`rgba(${rgb},${(floor + (1 - floor) * t).toFixed(3)})`);
        halo.push(`rgba(${rgb},${(HALO_ALPHA * t).toFixed(3)})`);
        grow.push(1 + SPEED_GROW * t);
        speed.push(t);
      }
    }
  }
  return { core, halo, grow, speed };
}

function bucketOf(p, t) {
  const g = Math.min(GRADIENT_STEPS - 1, Math.max(0, (p.u * GRADIENT_STEPS) | 0));
  const s = Math.round(t * (SPEED_STEPS - 1));
  return ((p.has ? 0 : 1) * GRADIENT_STEPS + g) * SPEED_STEPS + s;
}

function makeParticle(x, y) {
  return {
    x, y, vx: 0, vy: 0,
    tx: x, ty: y, has: false,           // current target
    ntx: x, nty: y, nu: 0, nhas: false, // next target, taken at `release`
    release: 0,
    u: Math.random(),                   // position across the word, drives the resting gradient
    k: rand(SPRING[0], SPRING[1]),
    d: rand(DAMPING[0], DAMPING[1]),
    size: rand(DOT_SIZE[0], DOT_SIZE[1]),
    phase: rand(0, TAU),
  };
}

/* ---------- Component ---------- */
function createParticleText(root) {
  const viewport = root.querySelector('[data-viewport]');
  const canvas = root.querySelector('canvas');
  const ctx = canvas ? canvas.getContext('2d') : null;
  const sampler = document.createElement('canvas');
  const sctx = sampler.getContext('2d', { willReadFrequently: true });
  if (!viewport || !ctx || !sctx) return null; // the DOM word stays visible as the fallback

  const live = root.querySelector('[data-live]');
  const hint = root.querySelector('[data-hint]');
  const chips = [...root.querySelectorAll('[data-word]')];
  const form = root.querySelector('[data-custom]');
  const input = form ? form.querySelector('input') : null;
  const error = root.querySelector('[data-error]');
  const scatterButton = root.querySelector('[data-action="scatter"]');
  const pauseButton = root.querySelector('[data-action="pause"]');
  const pauseLabel = root.querySelector('[data-pause-label]');
  const hud = {
    count: root.querySelector('[data-hud="count"]'),
    formed: root.querySelector('[data-hud="formed"]'),
    speed: root.querySelector('[data-hud="speed"]'),
  };

  const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const numbers = new Intl.NumberFormat(locale);
  const palette = buildPalette();
  const buckets = palette.core.map(() => []);
  const controller = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: controller.signal });
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  const pressed = chips.find(c => c.getAttribute('aria-pressed') === 'true');
  let word = pressed ? pressed.dataset.word : DEFAULT_WORD;
  let translateWord = true;              // preset words are translated; words the visitor types are drawn as typed
  let particles = [];
  let w = 0, h = 0, dpr = 1;
  let dotScale = 1;
  let repelRadius = REPEL_RADIUS;
  let raf = 0, last = 0, hudAt = 0, peak = 0;
  let scatterAt = -Infinity;
  let ready = false, destroyed = false;
  let reduced = false, paused = false;
  let pageVisible = !document.hidden, onScreen = true;
  const pointer = { x: 0, y: 0, lx: 0, ly: 0, active: false };
  let resizeObserver = null, intersectionObserver = null;

  const canvasLabel = () => {
    const label = translateWord ? tr(word) : word;
    return UPPERCASE ? label.toLocaleUpperCase(locale) : label;
  };
  const fontSpec = size => `${FONT_WEIGHT} ${size}px ${FONT_FAMILY}`;

  /* ----- Layout: one line, or two balanced lines when that makes the word clearly larger ----- */
  // Measured at a 100px font set on the sampler beforehand; returns the font size that fits the box.
  function fitLines(lines, maxHeight) {
    let width = 0, ascent = 0, descent = 0;
    for (const line of lines) {
      const m = sctx.measureText(line);
      width = Math.max(width, m.width);
      ascent = Math.max(ascent, m.actualBoundingBoxAscent || 72);
      descent = Math.max(descent, m.actualBoundingBoxDescent || 0);
    }
    const box = ascent + descent;
    const total = box * lines.length + LINE_GAP * 100 * (lines.length - 1);
    const size = Math.max(8, Math.min(
      (100 * w * TEXT_MAX_WIDTH) / Math.max(1, width),
      (100 * h * maxHeight) / Math.max(1, total)
    ));
    return { lines, size, ascent, box, total };
  }

  function layoutText(label) {
    sctx.font = fontSpec(100);
    const single = fitLines([label], TEXT_MAX_HEIGHT);
    let split = null;
    for (let i = label.indexOf(' '); i > 0; i = label.indexOf(' ', i + 1)) {
      const first = label.slice(0, i).trim(), second = label.slice(i + 1).trim();
      if (!first || !second) continue;
      const option = fitLines([first, second], STACK_HEIGHT);
      if (!split || option.size > split.size) split = option;
    }
    return split && split.size > single.size * STACK_GAIN ? split : single;
  }

  /* ----- Sampling: draw the word offscreen and read back its filled pixels ----- */
  function sample(label) {
    if (w < 2 || h < 2 || !label) return [];
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.clearRect(0, 0, w, h);
    const layout = layoutText(label);
    const scale = layout.size / 100;
    sctx.font = fontSpec(layout.size.toFixed(1));
    sctx.textAlign = 'center';
    sctx.textBaseline = 'alphabetic';
    sctx.fillStyle = '#fff';
    const top = h * TEXT_CENTER_Y - (layout.total * scale) / 2;
    layout.lines.forEach((line, i) => {
      sctx.fillText(line, w / 2, top + (i * (layout.box + LINE_GAP * 100) + layout.ascent) * scale);
    });

    const data = sctx.getImageData(0, 0, w, h).data;
    let area = 0, minX = w, maxX = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0, i = y * w * 4 + 3; x < w; x++, i += 4) {
        if (data[i] > ALPHA_THRESHOLD) {
          area++;
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
        }
      }
    }
    if (!area) return [];

    // Gap chosen so roughly FILL_RATIO of the pool lands in the word, whatever its length.
    const gap = Math.max(MIN_GAP, Math.sqrt(area / (particles.length * FILL_RATIO)));
    dotScale = clamp(gap / GAP_REFERENCE, 0.7, 1.15);
    const span = Math.max(1, maxX - minX);
    const points = [];
    for (let y = gap / 2; y < h; y += gap) {
      for (let x = gap / 2; x < w; x += gap) {
        if (data[((y | 0) * w + (x | 0)) * 4 + 3] > ALPHA_THRESHOLD) {
          points.push({
            x: x + rand(-JITTER, JITTER) * gap,
            y: y + rand(-JITTER, JITTER) * gap,
            u: (x - minX) / span,
          });
        }
      }
    }
    shuffle(points);
    if (points.length > particles.length) points.length = particles.length;
    return points;
  }

  /* ----- Target assignment ----- */
  function apply(p, kick) {
    if (kick && p.has && !p.nhas) {
      p.vx += rand(-DUST_KICK, DUST_KICK);
      p.vy += rand(-DUST_KICK, DUST_KICK);
    }
    p.has = p.nhas;
    p.tx = p.ntx;
    p.ty = p.nty;
    if (p.has) p.u = p.nu;
    p.release = 0;
  }

  function assign(points, immediate) {
    const now = performance.now();
    const order = shuffle(particles.map((_, i) => i));
    order.forEach((index, n) => {
      const p = particles[index];
      const pt = points[n];
      p.nhas = Boolean(pt);
      if (pt) {
        p.ntx = pt.x; p.nty = pt.y; p.nu = pt.u;
        p.release = now + Math.max(0, pt.u) * STAGGER_MS + Math.random() * STAGGER_JITTER;
      } else {
        p.release = now + Math.random() * STAGGER_MS;
      }
      if (immediate) {
        apply(p, false);
        if (p.has) { p.x = p.tx; p.y = p.ty; }
        p.vx = 0; p.vy = 0;
      }
    });
  }

  function settleAll() {
    for (const p of particles) {
      if (p.release) apply(p, false);
      if (p.has) { p.x = p.tx; p.y = p.ty; }
      p.vx = 0; p.vy = 0;
    }
  }

  function layoutWord() {
    const immediate = reduced || paused;
    assign(sample(canvasLabel()), immediate);
    if (immediate) drawStatic();
  }

  /* ----- Drawing ----- */
  function flush() {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < buckets.length; i++) {
      const list = buckets[i];
      if (!list.length || palette.speed[i] < HALO_FROM) continue;
      const k = (palette.grow[i] * HALO_SCALE * dotScale) / 2;
      ctx.fillStyle = palette.halo[i];
      ctx.beginPath();
      for (const p of list) {
        const r = p.size * k;
        ctx.moveTo(p.x + r, p.y);
        ctx.arc(p.x, p.y, r, 0, TAU);
      }
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < buckets.length; i++) {
      const list = buckets[i];
      if (!list.length) continue;
      const k = palette.grow[i] * dotScale;
      ctx.fillStyle = palette.core[i];
      for (const p of list) {
        const r = p.size * k;
        ctx.fillRect(p.x - r / 2, p.y - r / 2, r, r);
      }
      list.length = 0;
    }
  }

  function drawStatic() {
    if (w < 2 || h < 2) return;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    for (const p of particles) buckets[bucketOf(p, 0)].push(p);
    flush();
    writeHud(100, 0);
  }

  const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
  function writeHud(formed, speed) {
    setText(hud.count, numbers.format(particles.length));
    setText(hud.formed, `${formed}%`);
    setText(hud.speed, `${numbers.format(speed)} px/s`);
  }

  function wrap(p) {
    if (p.x < -WRAP_MARGIN) p.x = w + WRAP_MARGIN; else if (p.x > w + WRAP_MARGIN) p.x = -WRAP_MARGIN;
    if (p.y < -WRAP_MARGIN) p.y = h + WRAP_MARGIN; else if (p.y > h + WRAP_MARGIN) p.y = -WRAP_MARGIN;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = last ? Math.min(MAX_STEP_MS, now - last) : FRAME_MS;
    last = now;
    const f = dt / FRAME_MS;

    // Erase part of the previous frame so fast particles leave short trails.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0,0,0,${(1 - Math.pow(1 - TRAIL_FADE, f)).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);

    // After a scatter the springs come back gradually, so particles fly out before regrouping.
    const recover = clamp((now - scatterAt) / SCATTER_RECOVER_MS, 0, 1);
    const pull = SCATTER_MIN_PULL + (1 - SCATTER_MIN_PULL) * recover * recover;

    let windX = 0, windY = 0;
    if (pointer.active) {
      windX = clamp((pointer.x - pointer.lx) / f, -POINTER_MAX_SPEED, POINTER_MAX_SPEED) * POINTER_WIND;
      windY = clamp((pointer.y - pointer.ly) / f, -POINTER_MAX_SPEED, POINTER_MAX_SPEED) * POINTER_WIND;
      pointer.lx = pointer.x;
      pointer.ly = pointer.y;
    }
    const radius2 = repelRadius * repelRadius;
    let assigned = 0, settled = 0;

    for (const p of particles) {
      if (p.release && now >= p.release) apply(p, true);
      let ax, ay, damping;
      if (p.has) {
        const sx = p.tx + Math.sin(now * SHIMMER_RATE + p.phase) * SHIMMER;
        const sy = p.ty + Math.cos(now * SHIMMER_RATE * 0.8 + p.phase * 1.7) * SHIMMER;
        ax = (sx - p.x) * p.k * pull;
        ay = (sy - p.y) * p.k * pull;
        damping = p.d;
      } else {
        ax = Math.cos(p.phase + now * 0.00031) * DUST_DRIFT;
        ay = Math.sin(p.phase * 1.3 + now * 0.00023) * DUST_DRIFT;
        damping = DUST_DAMPING;
      }
      if (pointer.active) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < radius2 && d2 > 0.01) {
          const d = Math.sqrt(d2), s = 1 - d / repelRadius, push = s * s * REPEL_FORCE;
          ax += (dx / d) * push + windX * s;
          ay += (dy / d) * push + windY * s;
        }
      }
      const keep = Math.pow(damping, f);
      p.vx = (p.vx + ax * f) * keep;
      p.vy = (p.vy + ay * f) * keep;
      p.x += p.vx * f;
      p.y += p.vy * f;
      if (!p.has) wrap(p);

      const speed = Math.hypot(p.vx, p.vy);
      if (speed > peak) peak = speed;
      if (p.has) {
        assigned++;
        if (speed < SETTLED_SPEED && Math.abs(p.x - p.tx) < SETTLED_DISTANCE && Math.abs(p.y - p.ty) < SETTLED_DISTANCE) settled++;
      }
      buckets[bucketOf(p, Math.sqrt(Math.min(1, speed / SPEED_FULL)))].push(p);
    }
    flush();

    if (now - hudAt > HUD_INTERVAL) {
      hudAt = now;
      writeHud(assigned ? Math.round((settled / assigned) * 100) : 0, Math.round(peak * 60)); // px per frame -> px/s
      peak = 0;
    }
  }

  function sync() {
    const run = ready && !destroyed && !reduced && !paused && pageVisible && onScreen;
    if (run && !raf) { last = 0; raf = requestAnimationFrame(frame); }
    else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  /* ----- Sizing ----- */
  function resize() {
    if (!ready) return;
    const nw = viewport.clientWidth, nh = viewport.clientHeight;
    const nd = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    if (nw === w && nh === h && nd === dpr) return;
    const ow = w, oh = h;
    w = nw; h = nh; dpr = nd;
    if (w < 2 || h < 2) return;
    // Stretch existing positions to the new box so the dust stays spread evenly.
    if (ow >= 2 && oh >= 2 && (ow !== w || oh !== h)) {
      const sx = w / ow, sy = h / oh;
      for (const p of particles) {
        p.x *= sx; p.y *= sy;
        p.tx *= sx; p.ty *= sy;
        p.ntx *= sx; p.nty *= sy;
      }
    }
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sampler.width = w;
    sampler.height = h;
    repelRadius = REPEL_RADIUS * clamp(w / 900, 0.6, 1);
    const pool = clamp(Math.round((w * h) / AREA_PER_PARTICLE), MIN_PARTICLES, MAX_PARTICLES);
    while (particles.length < pool) particles.push(makeParticle(rand(0, w), rand(0, h)));
    particles.length = pool;
    layoutWord();
  }

  /* ----- Interactions ----- */
  function burst(x, y) {
    for (const p of particles) {
      const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d >= BURST_RADIUS || d < 0.01) continue;
      const s = 1 - d / BURST_RADIUS;
      p.vx += (dx / d) * BURST_FORCE * s + rand(-1, 1);
      p.vy += (dy / d) * BURST_FORCE * s + rand(-1, 1);
    }
  }

  function scatter() {
    if (reduced || !ready) return;
    if (paused) setPaused(false);
    const cx = w / 2, cy = h * TEXT_CENTER_Y;
    for (const p of particles) {
      const angle = Math.atan2(p.y - cy, p.x - cx) + rand(-0.6, 0.6);
      const speed = rand(SCATTER_SPEED[0], SCATTER_SPEED[1]);
      p.vx += Math.cos(angle) * speed;
      p.vy += Math.sin(angle) * speed;
    }
    scatterAt = performance.now();
  }

  function updateHint() {
    setText(hint, tr(reduced ? HINTS.reduced : paused ? HINTS.paused : HINTS.idle));
  }

  function setPaused(value) {
    paused = value;
    if (pauseButton) pauseButton.dataset.state = value ? 'paused' : 'playing';
    setText(pauseLabel, tr(value ? 'Play' : 'Pause'));
    updateHint();
    sync();
  }

  // translate: true for the preset words (they have a Portuguese entry); words the visitor types are drawn as typed.
  function setWord(text, translate = false) {
    word = text;
    translateWord = translate;
    setText(live, translate ? tr(text) : text);
    if (!ready) return;
    layoutWord();
    // Glyphs from a font subset that is not loaded yet are sampled with the fallback; re-form once they arrive.
    const label = canvasLabel();
    if (!fontLoaded(label)) {
      loadFont(label).then(() => { if (!destroyed && canvasLabel() === label) layoutWord(); });
    }
  }

  function clearError() {
    setText(error, '');
    if (input) input.removeAttribute('aria-invalid');
  }

  function applyMotionPreference() {
    reduced = Boolean(motionQuery && motionQuery.matches);
    root.classList.toggle('is-reduced', reduced);
    updateHint();
    if (!ready) return;
    if (reduced) { settleAll(); drawStatic(); }
    sync();
  }

  const setPointer = e => {
    pointer.x = e.offsetX;
    pointer.y = e.offsetY;
    if (!pointer.active) { pointer.lx = pointer.x; pointer.ly = pointer.y; }
    pointer.active = true;
  };
  const releasePointer = () => { pointer.active = false; };

  on(canvas, 'pointermove', setPointer);
  on(canvas, 'pointerdown', e => { setPointer(e); if (raf) burst(pointer.x, pointer.y); });
  on(canvas, 'pointerup', e => { if (e.pointerType !== 'mouse') releasePointer(); });
  on(canvas, 'pointerleave', releasePointer);
  on(canvas, 'pointercancel', releasePointer);

  chips.forEach(chip => on(chip, 'click', () => {
    chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
    clearError();
    setWord(chip.dataset.word, true);
  }));

  if (form && input) {
    on(form, 'submit', e => {
      e.preventDefault();
      const value = input.value.replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
      if (!value) {
        setText(error, tr(ERROR_EMPTY));
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      clearError();
      chips.forEach(c => c.setAttribute('aria-pressed', 'false'));
      setWord(value, false);
    });
    on(input, 'input', clearError);
  }

  if (scatterButton) on(scatterButton, 'click', scatter);
  if (pauseButton) on(pauseButton, 'click', () => setPaused(!paused));

  on(document, 'visibilitychange', () => { pageVisible = !document.hidden; sync(); });

  if (motionQuery) {
    if (typeof motionQuery.addEventListener === 'function') on(motionQuery, 'change', applyMotionPreference);
    else if (typeof motionQuery.addListener === 'function') motionQuery.addListener(applyMotionPreference);
  }

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(viewport);
  } else {
    on(window, 'resize', resize);
  }

  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    });
    intersectionObserver.observe(root);
  }

  /* ----- Start once the display font is in (or the wait times out) ----- */
  function fontLoaded(text) {
    try { return !document.fonts || document.fonts.check(fontSpec(100), text); } catch { return true; }
  }
  function loadFont(text) {
    if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
    return document.fonts.load(fontSpec(100), text).catch(() => {});
  }

  applyMotionPreference();
  const firstLabel = canvasLabel();
  Promise.race([loadFont(firstLabel), new Promise(resolve => setTimeout(resolve, FONT_TIMEOUT))]).then(() => {
    if (destroyed) return;
    ready = true;
    // The DOM word stays on screen until now, then fades out while the particles form.
    root.classList.add('is-canvas');
    resize();
    sync();
    // If the timeout won, re-form the word once the real face arrives.
    if (!fontLoaded(firstLabel)) loadFont(firstLabel).then(() => { if (!destroyed && ready && canvasLabel() === firstLabel) layoutWord(); });
  });

  function destroy() {
    destroyed = true;
    controller.abort();
    if (motionQuery && typeof motionQuery.addEventListener !== 'function' && typeof motionQuery.removeListener === 'function') {
      motionQuery.removeListener(applyMotionPreference);
    }
    if (resizeObserver) resizeObserver.disconnect();
    if (intersectionObserver) intersectionObserver.disconnect();
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    particles = [];
    root.classList.remove('is-canvas', 'is-reduced');
  }

  return { setWord, scatter, destroy };
}

document.querySelectorAll(SELECTOR).forEach(createParticleText);
