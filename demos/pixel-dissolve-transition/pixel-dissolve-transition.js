'use strict';

/*
 * Pixel Dissolve Transition
 * One canvas, three generated artworks. A transition samples both panels into a grid of cells and
 * sends every cell of the current panel on a flight: it lifts off, lines up with the others by color,
 * changes to the matching color of the next panel and lands as one of its cells. Cells are written into
 * a CSS-pixel ImageData buffer that is scaled up with smoothing off, so the cost follows the frame area.
 * window.PixelDissolve.mount(root) returns a destroy() that removes every listener, observer and frame.
 */
(() => {
  /* ---------- Options ---------- */
  const DEFAULT_PIXEL_SIZE = 10;        // CSS px per cell; the demo offers 6, 10 and 16
  const DEFAULT_DIRECTION = 'right';    // 'right' | 'down' | 'diagonal' | 'center'
  const DEFAULT_COLOR_SORT = true;
  const DEFAULT_AUTOPLAY = true;
  const DURATION_MS = 2800;             // first lift-off to last landing
  const PIXELATE_MS = 240;              // sharp artwork <-> pixel blocks, at both ends of a transition
  const CROSSFADE_MS = 420;             // reduced-motion swap
  const PREVIEW_MS = 900;               // pixel-size preview after the size changes
  const AUTOPLAY_MS = 6000;
  const SCATTER = 0.2;                  // lift distance as a fraction of the shorter frame side
  const SWIRL = 0.16;                   // sideways arc on the way to the sorted field
  const BLOOM = 0.4;                    // peak opacity of the glow pass
  const BLOOM_DOWNSCALE = 8;
  const MAX_DPR = 2;
  const HUE_OFFSET = 0.1;               // shifts the spectrum so the sort starts at pink
  const NEUTRAL_SATURATION = 0.2;       // below this a cell sorts with the grays, by lightness
  const BACKDROP_COLOR = '#0c0c0c';
  const GRID_COLOR = 'rgba(244, 244, 244, 0.045)';
  const GLOW_COLOR = 'rgba(0, 255, 163, 0.07)';
  const PALETTE_COLS = 48;
  const PALETTE_ROWS = 8;

  // Flight timeline, as fractions of DURATION_MS. landStart + landSpread + landJitter + landDur must stay <= 1.
  const T = Object.freeze({
    liftSpread: 0.18, liftJitter: 0.03, liftDur: 0.17,
    sortGap: 0.1, sortJitter: 0.03, sortDur: 0.24,
    tintStart: 0.44, tintSpread: 0.12, tintDur: 0.1,
    landStart: 0.68, landSpread: 0.14, landJitter: 0.03, landDur: 0.15,
  });
  const PHASES = [[0, 0.38], [0.3, 0.66], [0.68, 1]];   // Dissolve, Sort, Reform indicator ranges
  const INV_LIFT = 1 / T.liftDur, INV_SORT = 1 / T.sortDur, INV_LAND = 1 / T.landDur, INV_TINT = 1 / T.tintDur;
  const EPS = 0.001;
  const TAU = Math.PI * 2;

  const PANELS = [
    { title: 'Signal Bloom', alt: 'Signal Bloom: a rainbow bullseye beside a row of mint equalizer bars.', seed: 11, draw: drawSignalBloom },
    { title: 'Neon Tide', alt: 'Neon Tide: a striped sun setting over layered mint and teal waves.', seed: 27, draw: drawNeonTide },
    { title: 'Tile Theory', alt: 'Tile Theory: a grid of color tiles with quarter circles, half circles and triangles.', seed: 53, draw: drawTileTheory },
  ];

  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);

  /* ---------- Math helpers ---------- */
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const outCubic = u => 1 - (1 - u) * (1 - u) * (1 - u);
  const inOutCubic = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const inOutSine = u => 0.5 - 0.5 * Math.cos(Math.PI * u);
  const pad = n => String(n).padStart(2, '0');

  const LITTLE_ENDIAN = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
  const pack = LITTLE_ENDIAN
    ? (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0
    : (r, g, b) => ((r << 24) | (g << 16) | (b << 8) | 0xff) >>> 0;

  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let x = a;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Artworks (drawn in CSS px; the context is already scaled) ---------- */
  function drawSignalBloom(c, w, h, r) {
    const m = Math.min(w, h);
    const bg = c.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#1d0c36');
    bg.addColorStop(0.6, '#12101f');
    bg.addColorStop(1, '#101010');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    const cx = w * 0.68, cy = h * 0.52, R = m * 0.66;
    const glow = c.createRadialGradient(cx, cy, R * 0.4, cx, cy, R * 1.5);
    glow.addColorStop(0, 'rgba(255, 46, 136, 0.5)');
    glow.addColorStop(1, 'rgba(255, 46, 136, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);

    const rings = ['#7B5CFF', '#2E6BFF', '#00C2FF', '#00FFA3', '#B8FF3D', '#FFD23F', '#FF8A3D', '#FF2E88', '#F4F4F4'];
    rings.forEach((col, i) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(cx, cy, R * (1 - i / rings.length), 0, TAU);
      c.fill();
    });
    c.fillStyle = '#101010';
    c.beginPath();
    c.arc(cx, cy, (R / rings.length) * 0.55, 0, TAU);
    c.fill();

    c.strokeStyle = 'rgba(16, 16, 16, 0.35)';
    c.lineWidth = Math.max(1, m * 0.004);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU;
      c.beginPath();
      c.moveTo(cx + Math.cos(a) * R * 0.12, cy + Math.sin(a) * R * 0.12);
      c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      c.stroke();
    }

    const bars = 16, left = w * 0.06, span = w * 0.4, bw = span / bars, base = h * 0.86;
    for (let i = 0; i < bars; i++) {
      const v = 0.2 + 0.8 * Math.abs(Math.sin(i * 0.55 + 0.8)) * (0.55 + 0.45 * r());
      const bh = h * 0.55 * v, x = left + i * bw + bw * 0.18;
      const g = c.createLinearGradient(0, base - bh, 0, base);
      g.addColorStop(0, '#00FFA3');
      g.addColorStop(1, '#00C2FF');
      c.fillStyle = g;
      c.fillRect(x, base - bh, bw * 0.64, bh);
      c.fillStyle = '#FF2E88';
      c.fillRect(x, base - bh - bw * 0.5, bw * 0.64, bw * 0.28);
    }
    c.fillStyle = 'rgba(244, 244, 244, 0.7)';
    c.fillRect(left, base + h * 0.02, span, Math.max(1, m * 0.004));

    for (let gx = 0; gx < 8; gx++) {
      for (let gy = 0; gy < 5; gy++) {
        c.fillStyle = (gx * gy) % 5 === 1 ? '#FF2E88' : 'rgba(244, 244, 244, 0.55)';
        c.beginPath();
        c.arc(w * 0.06 + gx * m * 0.05, h * 0.1 + gy * m * 0.05, m * 0.008, 0, TAU);
        c.fill();
      }
    }
  }

  function drawNeonTide(c, w, h, r) {
    const m = Math.min(w, h), horizon = h * 0.55;
    const sky = c.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#120a2a');
    sky.addColorStop(0.4, '#3d1466');
    sky.addColorStop(0.75, '#c21f7a');
    sky.addColorStop(0.88, '#FF2E88');
    sky.addColorStop(1, '#FF9A3D');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, horizon + 1);

    for (let i = 0; i < 70; i++) {
      const size = r() < 0.15 ? 2 : 1;
      c.fillStyle = `rgba(244, 244, 244, ${(0.3 + r() * 0.6).toFixed(2)})`;
      c.fillRect(r() * w, r() * horizon * 0.6, size, size);
    }

    const cx = w * 0.5, R = m * 0.34, cy = horizon - R * 0.2;
    c.save();
    c.beginPath();
    c.rect(0, 0, w, horizon);
    c.clip();
    const sun = c.createLinearGradient(0, cy - R, 0, cy + R);
    sun.addColorStop(0, '#FFF27A');
    sun.addColorStop(0.45, '#FFB020');
    sun.addColorStop(0.9, '#FF2E88');
    c.fillStyle = sun;
    c.beginPath();
    c.arc(cx, cy, R, 0, TAU);
    c.fill();
    c.fillStyle = sky;   // the same gradient in canvas space, so the slits show the sky behind
    for (let i = 0; i < 6; i++) c.fillRect(cx - R, cy + R * (-0.05 + i * 0.16), R * 2, R * (0.025 + i * 0.018));
    c.restore();

    const layers = ['#3a1d6e', '#24408a', '#0d6f96', '#00a7a6', '#00d9a5', '#00FFA3'];
    layers.forEach((col, i) => {
      const y0 = horizon + (h - horizon) * (i / layers.length) * 0.92;
      const amp = m * (0.01 + i * 0.008), freq = ((1.5 + i * 0.6) / w) * TAU, phase = r() * TAU;
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w + 8; x += 8) c.lineTo(x, y0 + Math.sin(x * freq + phase) * amp);
      c.lineTo(w, h);
      c.closePath();
      c.fill();
    });

    for (let j = 0; j < 10; j++) {
      const y = horizon + 6 + j * (h - horizon) * 0.06;
      const ww = R * (1.2 - j * 0.09) * (0.6 + 0.4 * r());
      c.fillStyle = j % 2 ? `rgba(255, 46, 136, ${0.7 - j * 0.05})` : `rgba(255, 228, 92, ${0.8 - j * 0.05})`;
      c.fillRect(cx - ww / 2, y, ww, Math.max(2, m * 0.008));
    }
  }

  function drawTileTheory(c, w, h, r) {
    const colors = ['#00FFA3', '#FF2E88', '#F4F4F4', '#2D2D2D', '#FFD23F', '#2E6BFF', '#7B5CFF', '#101010', '#FF8A3D'];
    const pick = () => colors[(r() * colors.length) | 0];
    const cols = w >= h ? 8 : 5, size = w / cols, rows = Math.ceil(h / size), top = (h - rows * size) / 2, s = size / 2;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * size, y = top + row * size, bg = pick();
        let fg = pick();
        while (fg === bg) fg = pick();
        c.save();
        c.beginPath();
        c.rect(x, y, size + 0.5, size + 0.5);
        c.clip();
        c.fillStyle = bg;
        c.fillRect(x, y, size + 1, size + 1);
        c.translate(x + s, y + s);
        c.rotate(((r() * 4) | 0) * (Math.PI / 2));
        c.fillStyle = fg;
        switch ((r() * 5) | 0) {
          case 0: c.beginPath(); c.moveTo(-s, -s); c.arc(-s, -s, size, 0, Math.PI / 2); c.closePath(); c.fill(); break;
          case 1: c.beginPath(); c.arc(0, -s, s, 0, Math.PI); c.fill(); break;
          case 2:
            c.beginPath(); c.arc(0, 0, s * 0.72, 0, TAU); c.fill();
            c.fillStyle = bg; c.beginPath(); c.arc(0, 0, s * 0.3, 0, TAU); c.fill();
            break;
          case 3: c.beginPath(); c.moveTo(-s, -s); c.lineTo(s, -s); c.lineTo(-s, s); c.closePath(); c.fill(); break;
          default: for (let k = 0; k < 4; k++) c.fillRect(-s, -s + k * (s / 2), size, s / 4);
        }
        c.restore();
      }
    }
  }

  /* ---------- Color ordering ---------- */
  // Cells sorted by hue (grays first, dark to light), then each run of `group` cells sorted light to dark.
  function colorOrder(data, n, group) {
    const key = new Float32Array(n), light = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const r = data[i * 4] / 255, g = data[i * 4 + 1] / 255, b = data[i * 4 + 2] / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
      const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
      light[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      if (s < NEUTRAL_SATURATION || l < 0.1 || l > 0.93) { key[i] = light[i] - 2; continue; }
      let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      hue /= 6;
      if (hue < 0) hue += 1;
      key[i] = (hue + HUE_OFFSET) % 1;
    }
    const order = new Int32Array(n);
    for (let i = 0; i < n; i++) order[i] = i;
    order.sort((a, b) => key[a] - key[b]);
    for (let c = 0; c < n; c += group) order.subarray(c, Math.min(n, c + group)).sort((a, b) => light[b] - light[a]);
    return order;
  }

  /* ---------- Mount ---------- */
  function mount(root) {
    const $ = sel => root.querySelector(sel);
    const $$ = sel => Array.from(root.querySelectorAll(sel));
    const frame = $('.pd-frame');
    const canvas = $('.pd-canvas');
    if (!frame || !canvas) return () => {};

    const viewer = $('.pd-viewer') || frame;   // hovering or keyboard-focusing anything in here pauses autoplay
    const autobar = $('.pd-autobar'), autofill = $('.pd-autobar__fill');
    const captionIndex = $('.pd-caption__index'), captionTitle = $('.pd-caption__title');
    const phases = $('.pd-phases'), phaseEls = $$('.pd-phase');
    const tabs = $$('.pd-tab'), navs = $$('.pd-nav');
    const countEl = $('.pd-count__value'), statusEl = $('.pd-status');
    const sizeInputs = $$('input[name="pd-size"]'), dirInputs = $$('input[name="pd-direction"]'), fieldsets = $$('.pd-field');
    const sortSwitch = $('[data-switch="sort"]'), autoSwitch = $('[data-switch="autoplay"]');
    const secondsEl = $('.pd-autoplay-seconds');
    const paletteCanvas = $('.pd-palette__strip'), paletteName = $('.pd-palette__name');

    const ctx = canvas.getContext('2d');
    const buf = document.createElement('canvas'), bufCtx = buf.getContext('2d');
    const bloom = document.createElement('canvas'), bloomCtx = bloom.getContext('2d');
    const backdrop = document.createElement('canvas'), backdropCtx = backdrop.getContext('2d');
    const pixelCanvas = document.createElement('canvas'), pixelCtx = pixelCanvas.getContext('2d');
    const sampler = document.createElement('canvas'), samplerCtx = sampler.getContext('2d', { willReadFrequently: true });
    const paletteCtx = paletteCanvas ? paletteCanvas.getContext('2d') : null;
    const ready = !!(ctx && bufCtx && backdropCtx && pixelCtx && samplerCtx);

    const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const numberFormat = new Intl.NumberFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US');
    const ac = new AbortController();
    const on = (target, type, fn, opts) => target.addEventListener(type, fn, Object.assign({ signal: ac.signal }, opts));

    const state = { index: 0, pixel: DEFAULT_PIXEL_SIZE, direction: DEFAULT_DIRECTION, sort: DEFAULT_COLOR_SORT, autoplay: DEFAULT_AUTOPLAY, w: 0, h: 0, dpr: 0 };
    const caches = { cells: new Map(), order: new Map(), slots: new Map() };
    let arts = [], image = null, pixels = null, backdropKey = '';
    let anim = null, queued = null, raf = 0, last = 0, resizeQueued = 0;
    let reduced = !!(motionQuery && motionQuery.matches), onscreen = true, hovered = false, keyFocused = false;

    /* ----- Sizing ----- */
    function grid() {
      const cols = Math.max(4, Math.round(state.w / state.pixel)), rows = Math.max(3, Math.round(state.h / state.pixel));
      return { cols, rows, n: cols * rows, cw: state.w / cols, ch: state.h / rows, key: `${cols}x${rows}` };
    }

    function paintArt(panel) {
      const c = document.createElement('canvas');
      c.width = canvas.width;
      c.height = canvas.height;
      const g = c.getContext('2d');
      g.setTransform(c.width / state.w, 0, 0, c.height / state.h, 0, 0);
      panel.draw(g, state.w, state.h, rng(panel.seed));
      return c;
    }

    function resize() {
      if (!ready) return;
      const rect = frame.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width)), h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
      if (w === state.w && h === state.h && dpr === state.dpr) return;
      Object.assign(state, { w, h, dpr });
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      arts = PANELS.map(paintArt);
      buf.width = w;
      buf.height = h;
      image = bufCtx.createImageData(w, h);
      pixels = new Uint32Array(image.data.buffer);
      if (bloomCtx) {
        bloom.width = Math.ceil(w / BLOOM_DOWNSCALE);
        bloom.height = Math.ceil(h / BLOOM_DOWNSCALE);
        if ('filter' in bloomCtx) bloomCtx.filter = 'blur(1px)';
      }
      caches.cells.clear(); caches.order.clear(); caches.slots.clear();
      backdropKey = '';
      if (anim) { queued = null; finish(); } else drawArt(state.index);
      drawPalette(state.index);
      updateCount();
    }
    const queueResize = () => {
      if (!resizeQueued) resizeQueued = requestAnimationFrame(() => { resizeQueued = 0; resize(); });
    };

    /* ----- Sampling ----- */
    function sampleCells(i, cols, rows) {
      const key = `${i}|${cols}x${rows}`;
      if (caches.cells.has(key)) return caches.cells.get(key);
      sampler.width = cols;
      sampler.height = rows;
      samplerCtx.imageSmoothingEnabled = true;
      samplerCtx.imageSmoothingQuality = 'high';
      samplerCtx.drawImage(arts[i], 0, 0, cols, rows);
      const data = samplerCtx.getImageData(0, 0, cols, rows).data;
      caches.cells.set(key, data);
      return data;
    }

    function cachedOrder(i, g, group) {
      const key = `${i}|${g.key}|${group}`;
      if (!caches.order.has(key)) caches.order.set(key, colorOrder(sampleCells(i, g.cols, g.rows), g.n, group));
      return caches.order.get(key);
    }

    // Where the sorted field puts rank k: columns for right, rows for down, 45-degree bands, or a color wheel.
    function slotOrder(g, dir, rev) {
      const key = `${g.key}|${dir}|${rev ? 1 : 0}`;
      if (caches.slots.has(key)) return caches.slots.get(key);
      const { cols, rows, n } = g;
      const p = new Float32Array(n), q = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const cx = i % cols, cy = (i / cols) | 0;
        const x = (cx + 0.5) * g.cw - state.w / 2, y = (cy + 0.5) * g.ch - state.h / 2;
        if (dir === 'down') { p[i] = cy; q[i] = cx; }
        else if (dir === 'diagonal') { p[i] = x + y; q[i] = y - x; }
        else if (dir === 'center') { p[i] = (Math.atan2(y, x) + Math.PI * 2.5) % TAU; q[i] = Math.hypot(x, y); }
        else { p[i] = cx; q[i] = cy; }
        if (rev) p[i] = -p[i];
      }
      const group = dir === 'down' ? cols : dir === 'center' ? Math.max(2, Math.round(Math.hypot(cols, rows) / 2)) : rows;
      const order = new Int32Array(n);
      for (let i = 0; i < n; i++) order[i] = i;
      order.sort((a, b) => p[a] - p[b] || q[a] - q[b]);
      for (let c = 0; c < n; c += group) order.subarray(c, Math.min(n, c + group)).sort((a, b) => q[a] - q[b]);
      const result = { order, group };
      caches.slots.set(key, result);
      return result;
    }

    // Position of a cell along the sweep (0..1) and the sweep direction there.
    function along(cx, cy, g, rev, out) {
      const nx = (cx + 0.5) / g.cols, ny = (cy + 0.5) / g.rows;
      let s, vx, vy;
      if (state.direction === 'down') { s = ny; vx = 0; vy = 1; }
      else if (state.direction === 'diagonal') { s = (nx + ny) / 2; vx = vy = Math.SQRT1_2; }
      else if (state.direction === 'center') {
        const dx = (nx - 0.5) * state.w, dy = (ny - 0.5) * state.h, len = Math.hypot(dx, dy);
        s = len / Math.hypot(state.w / 2, state.h / 2);
        vx = len ? dx / len : 1;
        vy = len ? dy / len : 0;
      } else { s = nx; vx = 1; vy = 0; }
      if (rev) { s = 1 - s; vx = -vx; vy = -vy; }
      out[0] = s; out[1] = vx; out[2] = vy;
    }

    /* ----- Flight ----- */
    function buildFlight(from, to, sign) {
      const g = grid(), rev = sign < 0, n = g.n;
      const slots = slotOrder(g, state.direction, rev);
      const cellsA = sampleCells(from, g.cols, g.rows), cellsB = sampleCells(to, g.cols, g.rows);
      const ordA = cachedOrder(from, g, slots.group), ordB = cachedOrder(to, g, slots.group);
      const F = Float32Array;
      const f = {
        n, cw: g.cw, ch: g.ch, maxGap: state.pixel >= 10 ? 2 : 1, rendered: -1,
        hx: new F(n), hy: new F(n), sx: new F(n), sy: new F(n), ox: new F(n), oy: new F(n), tx: new F(n), ty: new F(n),
        wx2: new F(n), wy2: new F(n), wx3: new F(n), wy3: new F(n),
        d1: new F(n), d2: new F(n), d3: new F(n), dc: new F(n),
        cA: new Uint32Array(n), cB: new Uint32Array(n), rgb: new Uint8Array(n * 6),
      };
      const minSide = Math.min(state.w, state.h), reach = minSide * SCATTER, swirl = minSide * SWIRL, v = [0, 0, 0];
      for (let k = 0; k < n; k++) {
        const a = ordA[k], b = ordB[k], slot = slots.order[k];
        const ax = a % g.cols, ay = (a / g.cols) | 0, bx = b % g.cols, by = (b / g.cols) | 0;
        const hx = ax * g.cw, hy = ay * g.ch, tx = bx * g.cw, ty = by * g.ch;

        along(ax, ay, g, rev, v);
        const lift = v[0], vx = v[1], vy = v[2];
        const dist = reach * (0.3 + 0.7 * Math.random()), side = (Math.random() - 0.5) * reach * 1.2;
        const sx = hx + vx * dist - vy * side, sy = hy + vy * dist + vx * side;
        const ox = state.sort ? (slot % g.cols) * g.cw : sx + vx * dist * 0.8 - vy * side * 0.4;
        const oy = state.sort ? ((slot / g.cols) | 0) * g.ch : sy + vy * dist * 0.8 + vx * side * 0.4;
        along(bx, by, g, rev, v);
        const land = v[0];

        f.hx[k] = hx; f.hy[k] = hy; f.sx[k] = sx; f.sy[k] = sy; f.ox[k] = ox; f.oy[k] = oy; f.tx[k] = tx; f.ty[k] = ty;

        let dx = ox - sx, dy = oy - sy, len = Math.hypot(dx, dy) || 1, amt = (Math.random() - 0.5) * 2 * swirl;
        f.wx2[k] = (-dy / len) * amt; f.wy2[k] = (dx / len) * amt;
        dx = tx - ox; dy = ty - oy; len = Math.hypot(dx, dy) || 1; amt = (Math.random() - 0.5) * swirl;
        f.wx3[k] = (-dy / len) * amt; f.wy3[k] = (dx / len) * amt;

        f.d1[k] = lift * T.liftSpread + Math.random() * T.liftJitter;
        f.d2[k] = f.d1[k] + T.sortGap + Math.random() * T.sortJitter;
        f.dc[k] = T.tintStart + (k / n) * T.tintSpread;
        f.d3[k] = T.landStart + land * T.landSpread + Math.random() * T.landJitter;

        const ia = a * 4, ib = b * 4, o = k * 6;
        f.rgb[o] = cellsA[ia]; f.rgb[o + 1] = cellsA[ia + 1]; f.rgb[o + 2] = cellsA[ia + 2];
        f.rgb[o + 3] = cellsB[ib]; f.rgb[o + 4] = cellsB[ib + 1]; f.rgb[o + 5] = cellsB[ib + 2];
        f.cA[k] = pack(cellsA[ia], cellsA[ia + 1], cellsA[ia + 2]);
        f.cB[k] = pack(cellsB[ib], cellsB[ib + 1], cellsB[ib + 2]);
      }
      return f;
    }

    // Each cell sums three eased legs (lift, to the sorted field, landing) plus two sideways arcs.
    function renderFlight(f, time) {
      const W = state.w, H = state.h, out = pixels;
      const { n, cw, ch, hx, hy, sx, sy, ox, oy, tx, ty, wx2, wy2, wx3, wy3, d1, d2, d3, dc, cA, cB, rgb } = f;
      const gap = time > 0 && time < 1 ? Math.round(f.maxGap * Math.sin(Math.PI * time)) : 0;
      out.fill(0);
      for (let i = 0; i < n; i++) {
        const e1 = outCubic(clamp01((time - d1[i]) * INV_LIFT));
        const e2 = inOutCubic(clamp01((time - d2[i]) * INV_SORT));
        const e3 = inOutCubic(clamp01((time - d3[i]) * INV_LAND));
        const arc2 = Math.sin(Math.PI * e2), arc3 = Math.sin(Math.PI * e3);
        const x = hx[i] + (sx[i] - hx[i]) * e1 + (ox[i] - sx[i]) * e2 + (tx[i] - ox[i]) * e3 + wx2[i] * arc2 + wx3[i] * arc3;
        const y = hy[i] + (sy[i] - hy[i]) * e1 + (oy[i] - sy[i]) * e2 + (ty[i] - oy[i]) * e3 + wy2[i] * arc2 + wy3[i] * arc3;
        let x0 = Math.floor(x + EPS), y0 = Math.floor(y + EPS);
        let x1 = Math.floor(x + cw + EPS) - gap, y1 = Math.floor(y + ch + EPS) - gap;
        if (x0 < 0) x0 = 0;
        if (y0 < 0) y0 = 0;
        if (x1 > W) x1 = W;
        if (y1 > H) y1 = H;
        if (x1 <= x0 || y1 <= y0) continue;

        const uc = (time - dc[i]) * INV_TINT;
        let color;
        if (uc <= 0) color = cA[i];
        else if (uc >= 1) color = cB[i];
        else {
          const m = inOutSine(uc), o = i * 6;
          color = pack(rgb[o] + (rgb[o + 3] - rgb[o]) * m, rgb[o + 1] + (rgb[o + 4] - rgb[o + 1]) * m, rgb[o + 2] + (rgb[o + 5] - rgb[o + 2]) * m);
        }
        for (let yy = y0; yy < y1; yy++) {
          const row = yy * W;
          for (let p = row + x0, end = row + x1; p < end; p++) out[p] = color;
        }
      }
      bufCtx.putImageData(image, 0, 0);
    }

    function paintFlight(f, time) {
      if (f.rendered !== time) { renderFlight(f, time); f.rendered = time; }
    }

    /* ----- Drawing ----- */
    function reset() {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
    function drawArt(i, alpha = 1) {
      if (!ready || !arts[i]) return;
      reset();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(arts[i], 0, 0);
      ctx.globalAlpha = 1;
    }
    function drawScaled(source, alpha = 1) {
      reset();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      ctx.globalAlpha = 1;
    }
    function drawBackdrop() {
      const g = grid(), key = `${g.key}|${canvas.width}x${canvas.height}`;
      if (backdropKey !== key) {
        backdrop.width = canvas.width;
        backdrop.height = canvas.height;
        const b = backdropCtx, kx = canvas.width / state.w, ky = canvas.height / state.h;
        b.fillStyle = BACKDROP_COLOR;
        b.fillRect(0, 0, backdrop.width, backdrop.height);
        b.strokeStyle = GRID_COLOR;
        b.lineWidth = 1;
        b.beginPath();
        for (let c = 1; c < g.cols; c++) { const x = Math.round(c * g.cw * kx) + 0.5; b.moveTo(x, 0); b.lineTo(x, backdrop.height); }
        for (let r = 1; r < g.rows; r++) { const y = Math.round(r * g.ch * ky) + 0.5; b.moveTo(0, y); b.lineTo(backdrop.width, y); }
        b.stroke();
        const cx = backdrop.width / 2, cy = backdrop.height / 2;
        const glow = b.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(cx, cy));
        glow.addColorStop(0, GLOW_COLOR);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        b.fillStyle = glow;
        b.fillRect(0, 0, backdrop.width, backdrop.height);
        backdropKey = key;
      }
      reset();
      ctx.drawImage(backdrop, 0, 0);
    }
    function drawBloom(strength) {
      if (!bloomCtx || strength <= 0.02) return;
      bloomCtx.clearRect(0, 0, bloom.width, bloom.height);
      bloomCtx.imageSmoothingEnabled = true;
      bloomCtx.drawImage(buf, 0, 0, bloom.width, bloom.height);
      reset();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = BLOOM * strength;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bloom, 0, 0, canvas.width, canvas.height);
      reset();
    }

    function drawPalette(i) {
      if (!paletteCtx || !arts[i]) return;
      const n = PALETTE_COLS * PALETTE_ROWS;
      const data = sampleCells(i, PALETTE_COLS, PALETTE_ROWS);
      const order = colorOrder(data, n, PALETTE_ROWS);
      const img = paletteCtx.createImageData(PALETTE_COLS, PALETTE_ROWS), out = img.data;
      for (let k = 0; k < n; k++) {
        const o = ((k % PALETTE_ROWS) * PALETTE_COLS + ((k / PALETTE_ROWS) | 0)) * 4, s = order[k] * 4;
        out[o] = data[s]; out[o + 1] = data[s + 1]; out[o + 2] = data[s + 2]; out[o + 3] = 255;
      }
      paletteCtx.putImageData(img, 0, 0);
      if (paletteName) paletteName.textContent = t(PANELS[i].title);
    }

    /* ----- UI state ----- */
    function setPanelUI(i, announce) {
      const panel = PANELS[i];
      tabs.forEach((tab, j) => (j === i ? tab.setAttribute('aria-current', 'true') : tab.removeAttribute('aria-current')));
      if (captionIndex) captionIndex.textContent = `${pad(i + 1)} / ${pad(PANELS.length)}`;
      if (captionTitle) captionTitle.textContent = t(panel.title);
      canvas.setAttribute('aria-label', t(panel.alt));
      frame.dataset.panel = String(i);
      if (announce && statusEl) {
        statusEl.textContent = t('Panel {n} of {total}: {title}')
          .replace('{n}', String(i + 1)).replace('{total}', String(PANELS.length)).replace('{title}', t(panel.title));
      }
    }
    function setPhases(time) {
      phaseEls.forEach((el, i) => {
        const [a, b] = PHASES[i], v = clamp01((time - a) / (b - a));
        el.style.setProperty('--p', v.toFixed(3));
        el.classList.toggle('is-active', v > 0 && v < 1);
      });
    }
    function updateCount() {
      if (countEl && state.w) countEl.textContent = numberFormat.format(grid().n);
    }

    /* ----- Autoplay ----- */
    function stopAutoplay() { if (autobar) autobar.classList.remove('is-running'); }
    function syncAutoplayPause() {
      if (autobar) autobar.classList.toggle('is-paused', hovered || keyFocused || document.hidden || !onscreen);
    }
    function startAutoplay() {
      stopAutoplay();
      if (!autobar || !state.autoplay || reduced || !ready) return;
      void autobar.offsetWidth;   // restart the CSS countdown from zero
      autobar.classList.add('is-running');
      syncAutoplayPause();
    }
    const isKeyboardFocus = el => {
      try { return el instanceof Element && el.matches(':focus-visible'); } catch { return false; }
    };

    /* ----- Loop ----- */
    const canRun = () => !document.hidden && onscreen;
    function halt() { if (raf) cancelAnimationFrame(raf); raf = 0; }
    function kick() { if (anim && !raf && canRun()) { last = 0; raf = requestAnimationFrame(tick); } }
    function tick(now) {
      raf = 0;
      if (!anim) return;
      const dt = last ? Math.min(now - last, 50) : 16;
      last = now;
      step(dt);
      if (anim && !raf && canRun()) raf = requestAnimationFrame(tick);
    }

    function step(dt) {
      const a = anim;
      a.elapsed += dt;
      if (a.mode === 'fade') {
        const p = Math.min(1, a.elapsed / CROSSFADE_MS);
        drawArt(a.from);
        drawArt(a.to, inOutSine(p));
        if (p >= 1) finish();
        return;
      }
      if (a.mode === 'preview') {
        const p = Math.min(1, a.elapsed / PREVIEW_MS);
        const env = p < 0.25 ? p / 0.25 : p > 0.7 ? (1 - p) / 0.3 : 1;
        drawArt(state.index);
        drawScaled(pixelCanvas, inOutSine(env));
        if (p >= 1) finish();
        return;
      }
      const e = a.elapsed;
      if (e < PIXELATE_MS) {
        paintFlight(a.flight, 0);
        drawArt(a.from);
        drawScaled(buf, inOutSine(e / PIXELATE_MS));
        return;
      }
      const time = (e - PIXELATE_MS) / DURATION_MS;
      if (time < 1) {
        paintFlight(a.flight, time);
        drawBackdrop();
        drawScaled(buf);
        drawBloom(Math.sin(Math.PI * time));
        setPhases(time);
        if (!a.paletteDone && time >= T.tintStart) { drawPalette(a.to); a.paletteDone = true; }
        return;
      }
      const p = Math.min(1, (e - PIXELATE_MS - DURATION_MS) / PIXELATE_MS);
      paintFlight(a.flight, 1);
      drawScaled(buf);
      drawArt(a.to, inOutSine(p));
      setPhases(1);
      if (p >= 1) finish();
    }

    function finish() {
      const a = anim;
      anim = null;
      halt();
      if (a && a.mode !== 'preview') state.index = a.to;
      frame.classList.remove('is-moving');
      if (a && a.mode === 'pixel') setPhases(1);
      drawArt(state.index);
      drawPalette(state.index);
      const q = queued;
      queued = null;
      if (q && q.to !== state.index) go(q.to, q.sign, q.announce);
      else startAutoplay();
    }

    /* ----- Navigation ----- */
    const destination = () => (queued ? queued.to : anim && anim.mode !== 'preview' ? anim.to : state.index);

    // announce is false for autoplay, so screen readers only hear panel changes the visitor asked for.
    function go(target, sign, announce = true) {
      const to = ((target % PANELS.length) + PANELS.length) % PANELS.length;
      if (anim && anim.mode !== 'preview') { queued = to === anim.to ? null : { to, sign, announce }; return; }
      if (to === state.index) return;
      stopAutoplay();
      setPanelUI(to, announce);
      if (!ready) { state.index = to; return; }
      const from = state.index;
      anim = reduced
        ? { mode: 'fade', from, to, elapsed: 0 }
        : { mode: 'pixel', from, to, elapsed: 0, flight: buildFlight(from, to, sign), paletteDone: false };
      frame.classList.add('is-moving');
      setPhases(0);
      if (canRun()) kick(); else finish();
    }
    const jump = i => { const d = destination(); if (i !== d) go(i, i > d ? 1 : -1); };

    function startPreview() {
      const g = grid();
      pixelCanvas.width = g.cols;
      pixelCanvas.height = g.rows;
      pixelCtx.imageSmoothingEnabled = true;
      pixelCtx.imageSmoothingQuality = 'high';
      pixelCtx.drawImage(arts[state.index], 0, 0, g.cols, g.rows);
      stopAutoplay();
      anim = { mode: 'preview', elapsed: 0 };
      if (canRun()) kick(); else finish();
    }

    /* ----- Motion preference ----- */
    function applyMotion() {
      reduced = !!(motionQuery && motionQuery.matches);
      if (anim) { queued = null; finish(); }
      fieldsets.forEach(f => { f.disabled = reduced; });
      if (sortSwitch) sortSwitch.disabled = reduced;
      if (autoSwitch) autoSwitch.disabled = reduced;
      if (phases) phases.hidden = reduced;
      if (reduced) stopAutoplay(); else startAutoplay();
    }

    /* ----- Wiring ----- */
    const pickRadio = (inputs, value) => {
      const match = inputs.find(input => input.value === String(value)) || inputs[0];
      if (match) match.checked = true;
      return match ? match.value : String(value);
    };
    state.pixel = Number(pickRadio(sizeInputs, DEFAULT_PIXEL_SIZE));
    state.direction = pickRadio(dirInputs, DEFAULT_DIRECTION);

    sizeInputs.forEach(input => on(input, 'change', () => {
      if (!input.checked) return;
      state.pixel = Number(input.value);
      updateCount();
      if (ready && !reduced && (!anim || anim.mode === 'preview')) startPreview();
    }));
    dirInputs.forEach(input => on(input, 'change', () => { if (input.checked) state.direction = input.value; }));

    function bindSwitch(btn, initial, onChange) {
      if (!btn) return;
      btn.setAttribute('aria-checked', String(initial));
      on(btn, 'click', () => {
        const value = btn.getAttribute('aria-checked') !== 'true';
        btn.setAttribute('aria-checked', String(value));
        onChange(value);
      });
    }
    bindSwitch(sortSwitch, state.sort, value => {
      state.sort = value;
      if (phaseEls[1]) phaseEls[1].toggleAttribute('data-off', !value);
    });
    bindSwitch(autoSwitch, state.autoplay, value => {
      state.autoplay = value;
      if (value && !anim) startAutoplay(); else if (!value) stopAutoplay();
    });
    if (phaseEls[1]) phaseEls[1].toggleAttribute('data-off', !state.sort);

    navs.forEach(btn => on(btn, 'click', () => {
      const dir = Number(btn.dataset.step) || 1;
      go(destination() + dir, dir);
    }));
    tabs.forEach(tab => on(tab, 'click', () => jump(Number(tab.dataset.index))));

    on(document, 'keydown', e => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key === 'ArrowRight') go(destination() + 1, 1);
      else if (e.key === 'ArrowLeft') go(destination() - 1, -1);
      else if (/^[1-9]$/.test(e.key) && Number(e.key) <= PANELS.length) jump(Number(e.key) - 1);
    });

    if (autofill) on(autofill, 'animationend', () => {
      if (state.autoplay && !anim && !reduced) go(destination() + 1, 1, false);
    });
    on(viewer, 'pointerenter', () => { hovered = true; syncAutoplayPause(); });
    on(viewer, 'pointerleave', () => { hovered = false; syncAutoplayPause(); });
    on(viewer, 'focusin', e => { keyFocused = isKeyboardFocus(e.target); syncAutoplayPause(); });
    on(viewer, 'focusout', e => {
      if (!(e.relatedTarget instanceof Node && viewer.contains(e.relatedTarget))) keyFocused = false;
      syncAutoplayPause();
    });

    on(document, 'visibilitychange', () => {
      if (document.hidden) halt(); else kick();
      syncAutoplayPause();
    });
    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        onscreen = entries[entries.length - 1].isIntersecting;
        if (onscreen) kick(); else halt();
        syncAutoplayPause();
      }, { threshold: 0.05 });
      io.observe(frame);
    }
    let ro = null;
    if ('ResizeObserver' in window) { ro = new ResizeObserver(queueResize); ro.observe(frame); }
    on(window, 'resize', queueResize);
    if (motionQuery && typeof motionQuery.addEventListener === 'function') on(motionQuery, 'change', applyMotion);

    /* ----- Start ----- */
    root.style.setProperty('--pd-autoplay', `${AUTOPLAY_MS}ms`);
    if (secondsEl) secondsEl.textContent = String(AUTOPLAY_MS / 1000);
    setPanelUI(0, false);
    resize();
    applyMotion();

    return function destroy() {
      ac.abort();
      halt();
      if (resizeQueued) cancelAnimationFrame(resizeQueued);
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      stopAutoplay();
      anim = null;
      queued = null;
    };
  }

  window.PixelDissolve = { mount };
  document.querySelectorAll('[data-pixel-dissolve]').forEach(mount);
})();
