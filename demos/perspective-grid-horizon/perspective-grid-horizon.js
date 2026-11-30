'use strict';

(() => {
  /* ---------- Options ---------- */
  const PANEL_SELECTOR = '[data-pgh]';
  const ANCHOR_SELECTOR = '[data-pgh-anchor]';   // content the horizon and the sun stay clear of
  const STAGE_SELECTOR = '[data-pgh-stage]';
  const PAUSE_SELECTOR = '[data-pgh-pause]';
  const PAUSE_LABEL_SELECTOR = '[data-pgh-pause-label]';
  const FOG_SELECTOR = '[data-pgh-fog]';
  const FOG_OUTPUT_SELECTOR = '[data-pgh-fog-out]';
  const MOTION_NOTE_SELECTOR = '[data-pgh-motion-note]';
  const PAUSED_CLASS = 'is-paused';

  const DPR_CAP = 2;
  const MAX_DT = 0.05;              // seconds; longer gaps between frames are clamped
  const DEFAULT_PALETTE = 'neon';
  const DEFAULT_SPEED = 0.9;        // grid rows that pass under the viewer per second
  const DEFAULT_HORIZON = 0.6;      // lowest horizon position, fraction of panel height
  const DEFAULT_SUN_X = 0.5;        // sun position on the horizon, fraction of panel width
  const DEFAULT_FOG = 0.6;          // 0 to 1, overridden by the fog slider when present
  const HORIZON_GAP = 64;           // px between the lowest content block and the horizon
  const MIN_FLOOR = 120;            // px of floor that always stays visible
  const NARROW_WIDTH = 520;         // panels narrower than this center the sun
  const CELL_RATIO = 0.1;           // width of the nearest grid cell, fraction of panel width
  const CELL_MIN = 56;
  const CELL_MAX = 140;
  const LINE_WIDTH = 1.3;
  const GLOW_SCALE = 4;             // glow stroke = line width * GLOW_SCALE
  const MAX_ROWS = 220;
  const MAX_COLUMNS = 80;
  const TILT_X = 0.06;              // largest sideways shift of the vanishing point, fraction of width
  const TILT_Y = 14;                // largest vertical shift of the horizon, px
  const TILT_EASE = 4;              // higher follows the pointer faster
  const TILT_EPSILON = 0.0015;
  const SUN_SINK = 0.12;            // part of the sun radius hidden under the horizon
  const SUN_MIN_R = 18;
  const SUN_CLEARANCE = 12;         // px between the top of the sun and the content above it
  const SUN_BAND_SPEED = 0.25;      // band spacings per second
  const FOG_BELOW = [0.06, 0.34];   // fog depth under the horizon: minimum and range, fraction of floor height
  const FOG_ABOVE = [0.025, 0.08];  // fog height over the horizon: minimum and range, fraction of panel height
  const FOG_ALPHA_MIN = 0.45;       // fog opacity at density 0, relative to the palette's fogAlpha
  const FOG_STEPS = 6;              // gradient stops per side of the fog band
  const WISP_COUNT = 4;
  const WISP_WRAP = 2.2;            // drift loop length, fraction of width
  const WISP_OFFSET = 0.6;

  // blend 'lighter' adds the glow on dark palettes; light palettes paint over with 'source-over'.
  const PALETTES = {
    neon: {
      skyTop: '#05010F', skyMid: '#13062e', skyHorizon: '#3b0c55',
      floorFar: '#25083a', floorNear: '#06020f',
      line: '#FF2FD1', lineAlpha: 0.95, glowAlpha: 0.22, blend: 'lighter',
      fog: '#3f1160', fogAlpha: 0.97, wisp: '#9b37c4', wispAlpha: 0.28,
      haze: '#FF2FD1', hazeAlpha: 0.42, horizonLine: '#2FE6FF',
      sunTop: '#FFE45E', sunBottom: '#FF2FD1', sunSize: 0.2, sunBands: true,
      sunGlow: '#FF2FD1', sunGlowAlpha: 0.45, reflectAlpha: 0.22,
      star: '#e9f6ff', stars: 80, seed: 7,
    },
    mono: {
      skyTop: '#050506', skyMid: '#0f0f12', skyHorizon: '#2a2a31',
      floorFar: '#1c1c21', floorNear: '#040405',
      line: '#f2f2f6', lineAlpha: 0.6, glowAlpha: 0.1, blend: 'lighter',
      fog: '#34343c', fogAlpha: 0.97, wisp: '#5c5c66', wispAlpha: 0.3,
      haze: '#ffffff', hazeAlpha: 0.16, horizonLine: '#ffffff',
      sunTop: '#f6f6f8', sunBottom: '#8a8a94', sunSize: 0.11, sunBands: false,
      sunGlow: '#ffffff', sunGlowAlpha: 0.16, reflectAlpha: 0.08,
      star: '#ffffff', stars: 45, seed: 3,
    },
    // The sun is a saturated amber so it still reads through the pale fog band that sits on the horizon.
    daylight: {
      skyTop: '#78c2ff', skyMid: '#bde0ff', skyHorizon: '#ffe6cc',
      floorFar: '#fff1e4', floorNear: '#e4d7ff',
      line: '#5a2fe0', lineAlpha: 0.62, glowAlpha: 0.08, blend: 'source-over',
      fog: '#fff3e8', fogAlpha: 0.97, wisp: '#ffffff', wispAlpha: 0.55,
      haze: '#FFE45E', hazeAlpha: 0.35, horizonLine: '#ffffff',
      sunTop: '#ffc94d', sunBottom: '#ff7f57', sunSize: 0.13, sunBands: false,
      sunGlow: '#ffb648', sunGlowAlpha: 0.5, reflectAlpha: 0.25,
      star: '#ffffff', stars: 0, seed: 11,
    },
  };

  /* ---------- Helpers ---------- */
  const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mod = (v, m) => ((v % m) + m) % m;
  const num = (v, fallback) => { const n = parseFloat(v); return Number.isFinite(n) ? n : fallback; };
  const smooth = u => u * u * (3 - 2 * u);

  const RGB = new Map();
  function rgba(hex, alpha) {
    let rgb = RGB.get(hex);
    if (!rgb) {
      const n = parseInt(hex.slice(1), 16);
      rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
      RGB.set(hex, rgb);
    }
    return `rgba(${rgb},${clamp(alpha, 0, 1).toFixed(3)})`;
  }

  // Small seeded generator so stars and wisps sit in the same place on every load.
  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Shared state and loop ---------- */
  const state = { fog: DEFAULT_FOG, paused: false, reduced: false };
  const grids = new Set();
  let frameId = 0;
  let lastTime = 0;

  function frame(now) {
    frameId = 0;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, MAX_DT) : 0;
    lastTime = now;
    for (const grid of grids) {
      if (!grid.wantsFrame()) continue;
      grid.step(dt);
      grid.draw();
      grid.dirty = false;
    }
    requestFrame();
  }

  function requestFrame() {
    if (frameId || document.hidden) return;
    for (const grid of grids) {
      if (grid.wantsFrame()) { frameId = requestAnimationFrame(frame); return; }
    }
    lastTime = 0;
  }

  function invalidateAll() {
    grids.forEach(grid => { grid.dirty = true; });
    requestFrame();
  }

  /* ---------- One canvas background ---------- */
  class GridHorizon {
    constructor(panel, ctx) {
      this.panel = panel;
      this.ctx = ctx;
      this.canvas = ctx.canvas;
      const d = panel.dataset;
      this.palette = PALETTES[d.palette] || PALETTES[DEFAULT_PALETTE];
      this.speed = num(d.speed, DEFAULT_SPEED);
      this.horizonRatio = clamp(num(d.horizon, DEFAULT_HORIZON), 0.2, 0.9);
      this.sunRatio = clamp(num(d.sunX, DEFAULT_SUN_X), 0, 1);
      this.anchors = [...panel.querySelectorAll(ANCHOR_SELECTOR)];
      this.time = 0;
      this.tilt = { x: 0, y: 0 };
      this.target = { x: 0, y: 0 };
      this.w = 0; this.h = 0; this.dpr = 1;
      this.horizon = 0; this.sunX = DEFAULT_SUN_X; this.sunR = 0;
      this.visible = !('IntersectionObserver' in window);
      this.dirty = true;

      const rnd = seeded(this.palette.seed);
      this.stars = Array.from({ length: this.palette.stars }, () => ({
        x: rnd(), y: rnd() ** 1.5, size: rnd() < 0.86 ? 1 : 1.8,
        a: 0.25 + rnd() * 0.6, tw: 0.5 + rnd() * 1.8, ph: rnd() * Math.PI * 2,
      }));
      this.wisps = Array.from({ length: WISP_COUNT }, () => ({
        x: rnd(), y: -0.15 + rnd() * 0.5, rx: 0.18 + rnd() * 0.22, ry: 0.3 + rnd() * 0.4,
        a: 0.5 + rnd() * 0.5, v: (rnd() < 0.5 ? -1 : 1) * (0.01 + rnd() * 0.015),
      }));

      this.onMove = this.onMove.bind(this);
      this.onLeave = this.onLeave.bind(this);
      panel.addEventListener('pointermove', this.onMove);
      panel.addEventListener('pointerleave', this.onLeave);

      if ('ResizeObserver' in window) {
        this.resizeObserver = new ResizeObserver(() => this.refresh());
        this.resizeObserver.observe(panel);
        this.anchors.forEach(el => this.resizeObserver.observe(el));
      }
      if ('IntersectionObserver' in window) {
        this.viewObserver = new IntersectionObserver(entries => {
          this.visible = entries[entries.length - 1].isIntersecting;
          requestFrame();
        }, { rootMargin: '64px' });
        this.viewObserver.observe(panel);
      }
      this.refresh();
    }

    // Resizing clears the canvas, so the frame is redrawn right away.
    refresh() {
      this.layout();
      this.draw();
      this.dirty = false;
    }

    tilting() {
      return Math.abs(this.target.x - this.tilt.x) > TILT_EPSILON || Math.abs(this.target.y - this.tilt.y) > TILT_EPSILON;
    }

    wantsFrame() {
      return this.visible && (this.dirty || (!state.reduced && (!state.paused || this.tilting())));
    }

    step(dt) {
      if (state.reduced) return;
      if (!state.paused) this.time += dt;
      const k = 1 - Math.exp(-dt * TILT_EASE);
      for (const axis of ['x', 'y']) {
        this.tilt[axis] += (this.target[axis] - this.tilt[axis]) * k;
        if (Math.abs(this.target[axis] - this.tilt[axis]) <= TILT_EPSILON) this.tilt[axis] = this.target[axis];
      }
    }

    onMove(event) {
      if (state.reduced) return;
      const box = this.panel.getBoundingClientRect();
      if (!box.width || !box.height) return;
      this.target.x = clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1);
      this.target.y = clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1);
      requestFrame();
    }

    onLeave() {
      this.target.x = 0;
      this.target.y = 0;
      requestFrame();
    }

    layout() {
      const { canvas } = this;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
      const bw = Math.max(1, Math.round(w * dpr));
      const bh = Math.max(1, Math.round(h * dpr));
      if (canvas.width !== bw) canvas.width = bw;
      if (canvas.height !== bh) canvas.height = bh;
      this.w = w; this.h = h; this.dpr = dpr;

      // The horizon sits under the lowest content block; the sun shrinks if it would rise into a block above it.
      const box = canvas.getBoundingClientRect();
      const blocks = [];
      for (const el of this.anchors) {
        const rect = el.getBoundingClientRect();
        if (rect.height > 0) blocks.push({ left: rect.left - box.left, right: rect.right - box.left, bottom: rect.bottom - box.top });
      }
      const contentBottom = blocks.reduce((m, b) => Math.max(m, b.bottom), 0);
      const horizon = Math.min(Math.max(h * this.horizonRatio, contentBottom + HORIZON_GAP), h - MIN_FLOOR);
      this.horizon = Math.max(0, Math.round(horizon));

      this.sunX = w < NARROW_WIDTH ? 0.5 : this.sunRatio;
      const cx = this.sunX * w;
      let radius = this.palette.sunSize * Math.min(w, h * 1.2);
      for (const b of blocks) {
        if (cx + radius > b.left && cx - radius < b.right) {
          radius = Math.min(radius, (this.horizon - TILT_Y - b.bottom - SUN_CLEARANCE) / (1 - SUN_SINK));
        }
      }
      this.sunR = Math.max(SUN_MIN_R, radius);
    }

    draw() {
      const { ctx, w, h, palette: p } = this;
      if (w < 2 || h < 2) return;
      const t = this.time;
      const shiftX = this.tilt.x * TILT_X * w;
      const hy = this.horizon + this.tilt.y * TILT_Y;
      const vpX = w / 2 + shiftX;
      const floorH = Math.max(1, h - hy);
      const fogBelow = floorH * (FOG_BELOW[0] + FOG_BELOW[1] * state.fog);
      const fogAbove = h * (FOG_ABOVE[0] + FOG_ABOVE[1] * state.fog);

      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      const sky = ctx.createLinearGradient(0, 0, 0, hy);
      sky.addColorStop(0, p.skyTop);
      sky.addColorStop(0.55, p.skyMid);
      sky.addColorStop(1, p.skyHorizon);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, hy + 1);

      this.drawStars(t, shiftX, hy - fogAbove);
      const cx = this.sunX * w + shiftX;
      this.drawSun(t, cx, hy, sky);

      const floor = ctx.createLinearGradient(0, hy, 0, h);
      floor.addColorStop(0, p.floorFar);
      floor.addColorStop(1, p.floorNear);
      ctx.fillStyle = floor;
      ctx.fillRect(0, hy, w, floorH);
      this.drawReflection(cx, hy, floorH);

      this.drawGrid(t, vpX, hy, floorH, fogBelow);
      this.drawFog(t, shiftX, hy, fogAbove, fogBelow);
      this.drawHorizon(vpX, hy, fogAbove, fogBelow);
    }

    drawStars(t, shiftX, limit) {
      const { ctx, w, palette: p } = this;
      if (!this.stars.length || limit <= 0) return;
      ctx.fillStyle = p.star;
      for (const s of this.stars) {
        ctx.globalAlpha = s.a * (0.7 + 0.3 * Math.sin(t * s.tw + s.ph));
        ctx.fillRect(mod(s.x * w + shiftX, w), s.y * limit, s.size, s.size);
      }
      ctx.globalAlpha = 1;
    }

    drawSun(t, cx, hy, sky) {
      const { ctx, palette: p } = this;
      const r = this.sunR;
      const cy = hy + r * SUN_SINK;
      const reach = r * 2.8;

      ctx.globalCompositeOperation = p.blend;
      const glow = ctx.createRadialGradient(cx, hy, r * 0.3, cx, hy, reach);
      glow.addColorStop(0, rgba(p.sunGlow, p.sunGlowAlpha));
      glow.addColorStop(1, rgba(p.sunGlow, 0));
      ctx.fillStyle = glow;
      ctx.fillRect(cx - reach, hy - reach, reach * 2, reach);
      ctx.globalCompositeOperation = 'source-over';

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const disc = ctx.createLinearGradient(0, cy - r, 0, hy);
      disc.addColorStop(0, p.sunTop);
      disc.addColorStop(1, p.sunBottom);
      ctx.fillStyle = disc;
      ctx.fillRect(cx - r, cy - r, r * 2, hy - (cy - r) + 1);
      if (p.sunBands) {
        // Slits are painted with the sky gradient itself, so they read as cut-outs that drift downward.
        const top = cy - r * 0.55;
        const gap = r * 0.14;
        const offset = mod(t * SUN_BAND_SPEED, 1) * gap;
        ctx.fillStyle = sky;
        for (let y = top - gap + offset; y < hy; y += gap) {
          const k = (y - top) / Math.max(1, hy - top);
          if (k > 0) ctx.fillRect(cx - r, y, r * 2, gap * (0.1 + 0.55 * k));
        }
      }
      ctx.restore();
    }

    drawReflection(cx, hy, floorH) {
      const { ctx, palette: p } = this;
      ctx.globalCompositeOperation = p.blend;
      ctx.save();
      ctx.translate(cx, hy);
      ctx.scale(this.sunR * 1.4, floorH * 0.75);
      const shine = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      shine.addColorStop(0, rgba(p.sunGlow, p.reflectAlpha));
      shine.addColorStop(1, rgba(p.sunGlow, 0));
      ctx.fillStyle = shine;
      ctx.fillRect(-1, 0, 2, 1);
      ctx.restore();
      ctx.globalCompositeOperation = 'source-over';
    }

    drawGrid(t, vpX, hy, floorH, fogBelow) {
      const { ctx, w, h, palette: p } = this;
      const cell = clamp(w * CELL_RATIO, CELL_MIN, CELL_MAX);
      const depth = cell / floorH;   // world size of one cell; the nearest row (z = 1) sits on the bottom edge
      ctx.globalCompositeOperation = p.blend;

      // Columns: a point at world x lies at screen offset x * (y - horizon) from the vanishing point.
      // Columns flatter than minRise are buried in the fog, so they are not drawn.
      const half = Math.max(vpX, w - vpX);
      const minRise = Math.max(4, fogBelow * 0.35);
      const columns = Math.min(MAX_COLUMNS, Math.ceil(half / minRise / depth));
      const yEnd = h + 4;
      const fall = yEnd - hy;
      ctx.beginPath();
      for (let i = -columns; i <= columns; i++) {
        ctx.moveTo(vpX + i * depth * fall, yEnd);
        ctx.lineTo(vpX, hy);
      }
      const fade = ctx.createLinearGradient(0, hy, 0, h);
      fade.addColorStop(0, rgba(p.line, 0));
      fade.addColorStop(0.3, rgba(p.line, p.lineAlpha * 0.55));
      fade.addColorStop(1, rgba(p.line, p.lineAlpha));
      ctx.strokeStyle = fade;
      ctx.globalAlpha = p.glowAlpha;
      ctx.lineWidth = LINE_WIDTH * GLOW_SCALE;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = LINE_WIDTH;
      ctx.stroke();

      // Rows at depth z = k * depth - phase; a growing phase brings them toward the viewer.
      const phase = mod(t * this.speed, 1) * depth;
      const zMax = floorH / Math.max(2, fogBelow * 0.22);
      const first = Math.max(1, Math.floor(1 / depth));
      for (let k = first, n = 0; n < MAX_ROWS; k++, n++) {
        const z = k * depth - phase;
        if (z <= 0) continue;
        if (z > zMax) break;
        const y = hy + floorH / z;
        if (y > h + LINE_WIDTH * GLOW_SCALE) continue;
        const near = Math.min(1, 1 / z);
        const width = LINE_WIDTH * (0.55 + 0.9 * near);
        ctx.strokeStyle = rgba(p.line, p.lineAlpha * (0.3 + 0.7 * near));
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.globalAlpha = p.glowAlpha;
        ctx.lineWidth = width * GLOW_SCALE;
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.lineWidth = width;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }

    // The signature detail: an opaque band that hides the far rows, eased on both sides, with slow wisps inside it.
    drawFog(t, shiftX, hy, fogAbove, fogBelow) {
      const { ctx, w, palette: p } = this;
      const top = hy - fogAbove;
      const mid = fogAbove / (fogAbove + fogBelow);
      const alpha = p.fogAlpha * (FOG_ALPHA_MIN + (1 - FOG_ALPHA_MIN) * state.fog);
      const band = ctx.createLinearGradient(0, top, 0, hy + fogBelow);
      for (let i = 0; i <= FOG_STEPS; i++) {
        const u = i / FOG_STEPS;
        band.addColorStop(mid * u, rgba(p.fog, alpha * smooth(u)));
      }
      for (let i = 1; i <= FOG_STEPS; i++) {
        const u = i / FOG_STEPS;
        band.addColorStop(mid + (1 - mid) * u, rgba(p.fog, alpha * (1 - smooth(u))));
      }
      ctx.fillStyle = band;
      ctx.fillRect(0, top, w, fogAbove + fogBelow);

      for (const s of this.wisps) {
        const x = (mod(s.x * WISP_WRAP + t * s.v, WISP_WRAP) - WISP_OFFSET) * w + shiftX;
        const y = hy + s.y * fogBelow;
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(s.rx * w, Math.max(4, s.ry * fogBelow));
        const puff = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        puff.addColorStop(0, rgba(p.wisp, p.wispAlpha * s.a * state.fog));
        puff.addColorStop(1, rgba(p.wisp, 0));
        ctx.fillStyle = puff;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      }
    }

    drawHorizon(vpX, hy, fogAbove, fogBelow) {
      const { ctx, w, palette: p } = this;
      ctx.globalCompositeOperation = p.blend;
      const top = hy - fogAbove * 1.6;
      const bottom = hy + fogBelow * 0.5;
      const peak = (hy - top) / (bottom - top);
      const haze = ctx.createLinearGradient(0, top, 0, bottom);
      haze.addColorStop(0, rgba(p.haze, 0));
      haze.addColorStop(peak * 0.6, rgba(p.haze, p.hazeAlpha * 0.35));
      haze.addColorStop(peak, rgba(p.haze, p.hazeAlpha));
      haze.addColorStop(1, rgba(p.haze, 0));
      ctx.fillStyle = haze;
      ctx.fillRect(0, top, w, bottom - top);

      const line = ctx.createLinearGradient(0, 0, w, 0);
      line.addColorStop(0, rgba(p.horizonLine, 0.12));
      line.addColorStop(clamp(vpX / w, 0.05, 0.95), rgba(p.horizonLine, 0.95));
      line.addColorStop(1, rgba(p.horizonLine, 0.12));
      ctx.fillStyle = line;
      ctx.globalAlpha = 0.3;
      ctx.fillRect(0, hy - 3, w, 6);
      ctx.globalAlpha = 1;
      ctx.fillRect(0, hy - 0.75, w, 1.5);
      ctx.globalCompositeOperation = 'source-over';
    }

    destroy() {
      this.panel.removeEventListener('pointermove', this.onMove);
      this.panel.removeEventListener('pointerleave', this.onLeave);
      if (this.resizeObserver) this.resizeObserver.disconnect();
      if (this.viewObserver) this.viewObserver.disconnect();
      grids.delete(this);
    }
  }

  /* ---------- Controls ---------- */
  const stage = document.querySelector(STAGE_SELECTOR) || document.body;
  const pauseButton = document.querySelector(PAUSE_SELECTOR);
  const pauseLabel = pauseButton && pauseButton.querySelector(PAUSE_LABEL_SELECTOR);
  const fogInput = document.querySelector(FOG_SELECTOR);
  const fogOutput = document.querySelector(FOG_OUTPUT_SELECTOR);
  const motionNote = document.querySelector(MOTION_NOTE_SELECTOR);
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function syncMotionUi() {
    stage.classList.toggle(PAUSED_CLASS, state.paused && !state.reduced);
    if (motionNote) motionNote.hidden = !state.reduced;
    if (!pauseButton) return;
    pauseButton.disabled = state.reduced;
    pauseButton.dataset.paused = String(state.paused || state.reduced);
    const text = state.reduced ? 'Still by system setting' : state.paused ? 'Play motion' : 'Pause motion';
    if (pauseLabel) pauseLabel.textContent = tr(text);
  }

  function applyMotionPreference() {
    state.reduced = !!(motionQuery && motionQuery.matches);
    if (state.reduced) {
      grids.forEach(grid => { grid.tilt.x = grid.tilt.y = grid.target.x = grid.target.y = 0; });
    }
    syncMotionUi();
    invalidateAll();
  }

  function applyFog() {
    const value = clamp(Math.round(num(fogInput.value, DEFAULT_FOG * 100)), 0, 100);
    state.fog = value / 100;
    fogInput.style.setProperty('--fill', `${value}%`);
    if (fogOutput) fogOutput.textContent = `${value}%`;
    invalidateAll();
  }

  function onPauseClick() {
    state.paused = !state.paused;
    syncMotionUi();
    requestFrame();
  }

  /* ---------- Demo content interactions ---------- */
  function bindWaitlist(form) {
    const input = form.querySelector('input[type="email"]');
    const status = form.querySelector('[data-waitlist-status]');
    form.addEventListener('submit', event => {
      event.preventDefault();
      const ok = input.value.trim() !== '' && input.checkValidity();
      input.setAttribute('aria-invalid', String(!ok));
      status.dataset.state = ok ? 'ok' : 'error';
      status.textContent = tr(ok ? "You're on the list. Watch your inbox for the invite." : 'Enter an email address like name@example.com.');
      if (!ok) input.focus();
    });
  }

  function bindReminder(button) {
    button.addEventListener('click', () => {
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(on));
      button.textContent = tr(on ? 'Reminder set' : 'Remind me');
    });
  }

  /* ---------- Page-level listeners ---------- */
  function onVisibility() {
    if (document.hidden) {
      if (frameId) cancelAnimationFrame(frameId);
      frameId = 0;
      lastTime = 0;
    } else {
      requestFrame();
    }
  }

  // ResizeObserver covers size changes; this catches a devicePixelRatio change (zoom, moving screens).
  function onWindowResize() {
    const dpr = Math.min(DPR_CAP, window.devicePixelRatio || 1);
    grids.forEach(grid => { if (grid.dpr !== dpr || !grid.resizeObserver) grid.refresh(); });
  }

  function teardown(event) {
    if (event && event.persisted) return;
    [...grids].forEach(grid => grid.destroy());
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('pagehide', teardown);
    if (motionQuery && typeof motionQuery.removeEventListener === 'function') motionQuery.removeEventListener('change', applyMotionPreference);
    if (pauseButton) pauseButton.removeEventListener('click', onPauseClick);
    if (fogInput) fogInput.removeEventListener('input', applyFog);
  }

  /* ---------- Init ---------- */
  state.reduced = !!(motionQuery && motionQuery.matches);
  if (fogInput) applyFog();

  document.querySelectorAll(PANEL_SELECTOR).forEach(panel => {
    const canvas = panel.querySelector('canvas');
    const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    if (ctx) grids.add(new GridHorizon(panel, ctx));   // without a 2D context the CSS gradient on the panel stays
  });

  if (motionQuery && typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', applyMotionPreference);
  if (pauseButton) pauseButton.addEventListener('click', onPauseClick);
  if (fogInput) fogInput.addEventListener('input', applyFog);
  document.querySelectorAll('[data-waitlist]').forEach(bindWaitlist);
  document.querySelectorAll('[data-remind]').forEach(bindReminder);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('pagehide', teardown);

  applyMotionPreference();
})();
