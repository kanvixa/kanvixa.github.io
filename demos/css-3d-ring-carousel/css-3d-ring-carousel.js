'use strict';

/* 3D Ring Carousel: cards on a CSS 3D ring, driven by a single rotation value. */
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-ring-carousel]';
  const DEFAULT_PRESET = 'gallery';
  // count: cards on the ring. cardVw / cardVwPhone: card width as a share of the stage width.
  // cardMax: width cap in px. tilt: camera pitch in degrees (negative looks down on the ring).
  // scaleBack: scale of cards away from the front. dimMax: darkest overlay on the far side.
  const PRESETS = {
    gallery:   { count: 8,  cardVw: 0.19, cardVwPhone: 0.54, cardMax: 260, tilt: -7,  scaleBack: 0.82, dimMax: 0.62 },
    panorama:  { count: 12, cardVw: 0.15, cardVwPhone: 0.44, cardMax: 210, tilt: -15, scaleBack: 0.86, dimMax: 0.66 },
    spotlight: { count: 5,  cardVw: 0.21, cardVwPhone: 0.58, cardMax: 290, tilt: -4,  scaleBack: 0.74, dimMax: 0.8 },
  };
  const PHONE_MAX = 600;           // stage width (px) at or below which cardVwPhone applies
  const CARD_RATIO = 1.42;         // card height / width
  const CARD_MIN = 132;            // px
  const HEIGHT_SHARE = 0.64;       // max card height as a share of the stage height
  const REFLECTION_SHARE = 0.36;   // reflection height reserved under the card, in card heights
  const GAP_RATIO = 0.14;          // space between neighbours, in card widths
  const LIFT_RATIO = 0.14;         // how far the front card steps out of the ring, in card widths
  const FLOOR_MARGIN = 0.7;        // floor radius beyond the ring, in card widths
  const PERSPECTIVE_FACTOR = 3.6;  // perspective distance in ring radii
  const MIN_PERSPECTIVE = 900;     // px
  const SETTLE_TAU = 120;          // ms, easing time constant after input
  const DRAG_TAU = 28;             // ms, how tightly the ring follows the pointer
  const INTRO_TAU = 340;           // ms, opening spin
  const INTRO_SPIN = 1.25;         // steps the ring turns on load and on layout change
  const DRAG_THRESHOLD = 6;        // px before a press becomes a drag
  const FLING_MS = 260;            // how far release velocity carries the ring
  const MAX_FLING_STEPS = 3;
  const VELOCITY_STALE_MS = 90;    // a pause longer than this before release cancels the fling
  const WHEEL_PX_PER_STEP = 120;   // sideways wheel distance (trackpad swipe or Shift + wheel) for one card
  const WHEEL_IDLE_MS = 140;       // snap to the nearest card after the wheel stops
  const AUTOPLAY_MS = 3200;
  const ANNOUNCE_DELAY = 450;      // ms of calm before the live region speaks

  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mod = (a, n) => ((a % n) + n) % n;
  const wrap180 = a => ((a % 360) + 540) % 360 - 180;

  /* ---------- Content (fictional streaming brand "Ondaro") ---------- */
  const MIXES = [
    { title: 'Deep Focus', mood: 'Ambient', tracks: 42, minutes: 171, saves: 48200, updates: 'Weekly', seed: 11, motif: 'rings',
      desc: 'Long, wordless textures that keep your attention on the task.',
      c1: '#4C1D95', c2: '#0F0B2E', c3: '#0E7490', hl: '#A78BFA', art: { line: '#C4B5FD', accent: '#22D3EE' } },
    { title: 'Neon Night Drive', mood: 'Synthwave', tracks: 36, minutes: 148, saves: 91400, updates: 'Weekly', seed: 23, motif: 'sun',
      desc: 'Analog synths and gated drums for empty highways after midnight.',
      c1: '#581C87', c2: '#9D174D', c3: '#F472B6', hl: '#F472B6', art: { base: '#160A2C', accent: '#F9A8D4', line: '#22D3EE' } },
    { title: 'Sunday Slow Start', mood: 'Acoustic', tracks: 28, minutes: 102, saves: 22700, updates: 'Weekly', seed: 37, motif: 'arcs',
      desc: 'Warm guitars and soft vocals for a morning with nowhere to be.',
      c1: '#FBCFE8', c2: '#C4B5FD', c3: '#FFFFFF', hl: '#F9A8D4', art: { accent: '#F472B6', line: '#8B5CF6', glow: '#22D3EE' } },
    { title: 'Late Shift Lo-fi', mood: 'Lo-fi beats', tracks: 60, minutes: 186, saves: 130500, updates: 'Daily', seed: 41, motif: 'bars',
      desc: 'Dusty loops and mellow keys that hold a steady pace until dawn.',
      c1: '#155E75', c2: '#1E1B4B', c3: '#22D3EE', hl: '#22D3EE', art: { accent: '#F472B6', line: '#A5F3FC', glow: '#E0E0FF' } },
    { title: 'Tempo Run', mood: 'Electronic', tracks: 32, minutes: 118, saves: 37900, updates: 'Weekly', seed: 53, motif: 'track',
      desc: 'Steady 165 BPM tracks tuned for intervals and long tempo runs.',
      c1: '#22D3EE', c2: '#6366F1', c3: '#E0E0FF', hl: '#67E8F9', art: { line: '#0A0A14', accent: '#F472B6' } },
    { title: 'Rain on Glass', mood: 'Ambient piano', tracks: 24, minutes: 96, saves: 15300, updates: 'Monthly', seed: 67, motif: 'waves',
      desc: 'Sparse piano and soft field recordings for a slow grey afternoon.',
      c1: '#312E81', c2: '#0A0A14', c3: '#6366F1', hl: '#A5B4FC', art: { line: '#A5F3FC', accent: '#E0E0FF' } },
    { title: 'Rooftop Golden Hour', mood: 'House', tracks: 40, minutes: 165, saves: 58800, updates: 'Weekly', seed: 71, motif: 'dots',
      desc: 'Sun-warmed house grooves for the last hour of daylight.',
      c1: '#F472B6', c2: '#7C3AED', c3: '#FDE2F3', hl: '#F9A8D4', art: { line: '#FFF1F7', accent: '#FDE2F3' } },
    { title: 'Afterglow', mood: 'Dream pop', tracks: 30, minutes: 121, saves: 26400, updates: 'Weekly', seed: 83, motif: 'blobs',
      desc: 'Hazy guitars and echoing voices for the long drive home.',
      c1: '#DDD6FE', c2: '#FBCFE8', c3: '#FFFFFF', hl: '#C4B5FD', art: { accent: '#8B5CF6', line: '#22D3EE', glow: '#F472B6' } },
    { title: 'Night Bloom', mood: 'R&B', tracks: 34, minutes: 129, saves: 44100, updates: 'Weekly', seed: 97, motif: 'petals',
      desc: 'Slow-burning grooves and velvet harmonies for late conversations.',
      c1: '#4C1D95', c2: '#0A0A14', c3: '#BE185D', hl: '#F472B6', art: { accent: '#F472B6', line: '#FBCFE8', glow: '#8B5CF6' } },
    { title: 'Strobe Grid', mood: 'Techno', tracks: 48, minutes: 210, saves: 67500, updates: 'Weekly', seed: 101, motif: 'pulse',
      desc: 'Relentless four-on-the-floor sets built for peak hour.',
      c1: '#111133', c2: '#0A0A14', c3: '#4C1D95', hl: '#22D3EE', art: { accent: '#F472B6', line: '#22D3EE', glow: '#E0E0FF' } },
    { title: 'Blue Static', mood: 'Indie', tracks: 38, minutes: 140, saves: 19800, updates: 'Weekly', seed: 113, motif: 'scan',
      desc: 'Fuzzy guitars, loose drums and lyrics worth reading twice.',
      c1: '#0891B2', c2: '#312E81', c3: '#22D3EE', hl: '#67E8F9', art: { line: '#E0E0FF', accent: '#F472B6' } },
    { title: 'Morning Brew Jazz', mood: 'Jazz', tracks: 26, minutes: 98, saves: 31200, updates: 'Monthly', seed: 127, motif: 'arcs',
      desc: 'Brushed drums and walking bass to go with the first coffee.',
      c1: '#E0E0FF', c2: '#A5F3FC', c3: '#FFFFFF', hl: '#A5F3FC', art: { accent: '#8B5CF6', line: '#0A0A14', glow: '#F472B6' } },
  ];

  /* ---------- Cover art, drawn in SVG (viewBox 200 x 184) ---------- */
  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let r = Math.imul(s ^ (s >>> 15), 1 | s);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  const MOTIFS = {
    rings(c) {
      let s = '';
      for (let r = 12, k = 0; r < 240; r += 14, k++) {
        s += `<circle cx="150" cy="40" r="${r}" fill="none" stroke="${c.line}" stroke-width="1.4" stroke-opacity="${Math.max(0.08, 0.6 - k * 0.035).toFixed(2)}"/>`;
      }
      return s + `<circle cx="150" cy="40" r="24" fill="${c.accent}"/><circle cx="150" cy="40" r="24" fill="none" stroke="#fff" stroke-opacity=".5"/>`;
    },
    sun(c) {
      const h = 118;
      let s = `<circle cx="100" cy="${h - 8}" r="54" fill="${c.accent}"/>`;
      for (let k = 0; k < 6; k++) s += `<rect x="40" y="${h - 44 + k * 8}" width="120" height="${(1 + k * 1.2).toFixed(1)}" fill="${c.base}"/>`;
      s += `<rect x="0" y="${h}" width="200" height="${184 - h}" fill="${c.base}"/>`;
      for (let k = 1; k < 9; k++) {
        const y = (h + k * k * 0.85).toFixed(1);
        s += `<line x1="0" x2="200" y1="${y}" y2="${y}" stroke="${c.line}" stroke-opacity="${(0.25 + k * 0.07).toFixed(2)}"/>`;
      }
      for (let j = -6; j <= 6; j++) s += `<line x1="${100 + j * 5}" y1="${h}" x2="${100 + j * 42}" y2="184" stroke="${c.line}" stroke-opacity=".6"/>`;
      return s + `<line x1="0" x2="200" y1="${h}" y2="${h}" stroke="${c.line}" stroke-width="1.6"/>`;
    },
    arcs(c) {
      const colors = [c.accent, c.line, c.glow];
      let s = '';
      for (let k = 7; k >= 0; k--) {
        const r = 30 + k * 22;
        s += `<path d="M0 ${184 - r}A${r} ${r} 0 0 1 ${r} 184" fill="none" stroke="${colors[k % 3]}" stroke-width="10" stroke-opacity=".9"/>`;
      }
      return s + `<circle cx="150" cy="44" r="16" fill="${c.accent}"/>`;
    },
    bars(c, rand) {
      let s = `<circle cx="160" cy="36" r="14" fill="${c.glow}" fill-opacity=".9"/>`;
      for (let i = 0; i < 13; i++) {
        const h = 24 + rand() * 96;
        const hot = i % 4 === 1;
        s += `<rect x="${(14 + i * 13.6).toFixed(1)}" y="${(152 - h).toFixed(1)}" width="8" height="${h.toFixed(1)}" rx="4" fill="${hot ? c.accent : c.line}" fill-opacity="${hot ? 1 : 0.75}"/>`;
      }
      return s + `<rect x="10" y="158" width="180" height="2" rx="1" fill="${c.line}" fill-opacity=".5"/>`;
    },
    track(c) {
      let s = '';
      for (let k = 0; k < 6; k++) {
        s += `<ellipse cx="100" cy="100" rx="${94 - k * 13}" ry="${58 - k * 8}" fill="none" stroke="${c.line}" stroke-width="2.2" stroke-opacity="${(0.55 - k * 0.06).toFixed(2)}"/>`;
      }
      const x = (100 + 94 * Math.cos(-0.7)).toFixed(1);
      const y = (100 + 58 * Math.sin(-0.7)).toFixed(1);
      return s + `<circle cx="${x}" cy="${y}" r="7" fill="${c.accent}"/><circle cx="${x}" cy="${y}" r="13" fill="none" stroke="${c.accent}" stroke-opacity=".55"/>`;
    },
    waves(c, rand) {
      let s = '';
      for (let k = 0; k < 9; k++) {
        let d = '';
        for (let x = 0; x <= 200; x += 10) {
          const y = 36 + k * 15 + Math.sin(x * 0.045 + k * 0.8) * (5 + k * 1.1);
          d += `${x ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
        }
        s += `<path d="${d}" fill="none" stroke="${c.line}" stroke-width="1.6" stroke-opacity="${(0.2 + k * 0.08).toFixed(2)}"/>`;
      }
      for (let i = 0; i < 14; i++) {
        s += `<rect x="${(rand() * 200).toFixed(1)}" y="${(rand() * 150).toFixed(1)}" width="1.6" height="${(6 + rand() * 10).toFixed(1)}" rx=".8" fill="${c.accent}" fill-opacity=".55"/>`;
      }
      return s;
    },
    dots(c) {
      let s = `<circle cx="150" cy="44" r="24" fill="${c.accent}"/>`;
      for (let gx = 0; gx < 14; gx++) {
        for (let gy = 0; gy < 13; gy++) {
          const x = gx * 15 + 7, y = gy * 15 + 7, d = Math.hypot(x - 150, y - 44);
          const r = 5.4 - d / 34;
          if (r > 0.5 && d > 30) s += `<circle cx="${x}" cy="${y}" r="${r.toFixed(2)}" fill="${c.line}" fill-opacity=".8"/>`;
        }
      }
      return s;
    },
    blobs(c) {
      return `<circle cx="72" cy="86" r="60" fill="${c.accent}" fill-opacity=".75"/>` +
        `<circle cx="132" cy="112" r="56" fill="${c.line}" fill-opacity=".7"/>` +
        `<circle cx="118" cy="52" r="40" fill="${c.glow}" fill-opacity=".75"/>`;
    },
    petals(c) {
      let s = '';
      for (let k = 0; k < 8; k++) s += `<ellipse cx="100" cy="50" rx="17" ry="42" transform="rotate(${k * 45} 100 92)" fill="${c.accent}" fill-opacity=".42"/>`;
      for (let k = 0; k < 8; k++) s += `<ellipse cx="100" cy="64" rx="10" ry="28" transform="rotate(${k * 45 + 22.5} 100 92)" fill="${c.glow}" fill-opacity=".6"/>`;
      return s + `<circle cx="100" cy="92" r="13" fill="${c.line}"/>`;
    },
    pulse(c, rand) {
      let s = '';
      for (let col = 0; col < 8; col++) {
        for (let row = 0; row < 7; row++) {
          const on = rand() < 0.3;
          const fill = on ? (rand() < 0.5 ? c.accent : c.line) : c.glow;
          s += `<rect x="${10 + col * 23}" y="${12 + row * 23}" width="18" height="18" rx="4" fill="${fill}" fill-opacity="${on ? 0.95 : 0.08}"/>`;
        }
      }
      return s;
    },
    scan(c, rand) {
      let s = '';
      for (let k = 0; k < 21; k++) {
        const hot = k === 12;
        s += `<rect x="${(rand() * 110).toFixed(1)}" y="${8 + k * 8}" width="${(24 + rand() * 120).toFixed(1)}" height="3" rx="1.5" fill="${hot ? c.accent : c.line}" fill-opacity="${hot ? 1 : (0.15 + rand() * 0.6).toFixed(2)}"/>`;
      }
      return s;
    },
  };

  const ICON_LOGO = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="9" r="4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12.6" cy="3.6" r="2" fill="currentColor"/></svg>';
  const ICON_FLIP = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.5h9L9 4"/><path d="M13.5 9.5h-9L7 12"/></svg>';

  function waveSvg(seed) {
    const rand = rng(seed * 7 + 3);
    let s = '';
    for (let i = 0; i < 36; i++) {
      const h = 4 + Math.abs(Math.sin(i * 0.42)) * 14 + rand() * 12;
      s += `<rect x="${(i * 5.5).toFixed(1)}" y="${(16 - h / 2).toFixed(1)}" width="3" height="${h.toFixed(1)}" rx="1.5"/>`;
    }
    return `<svg class="wave" viewBox="0 0 198 32" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${s}</svg>`;
  }

  /* ---------- Text helpers ---------- */
  const compact = (() => {
    try {
      const fmt = new Intl.NumberFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US', { notation: 'compact', maximumFractionDigits: 1 });
      return n => fmt.format(n);
    } catch { return n => String(n); }
  })();
  const runtimeLong = m => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`);
  const runtimeShort = m => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
  const metaLine = m => `${t(m.mood)} · ${m.tracks} ${t('tracks')} · ${runtimeLong(m.minutes)}`;
  // Caption version of the meta line: the track count is its own span so narrow layouts can drop it.
  const metaMarkup = m =>
    `<span>${esc(t(m.mood))}</span><span class="caption__tracks"> · ${m.tracks} ${esc(t('tracks'))}</span><span> · ${runtimeLong(m.minutes)}</span>`;

  function cardMarkup(m, i, step) {
    const art = `<svg class="art__motif" viewBox="0 0 200 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${MOTIFS[m.motif](m.art, rng(m.seed))}</svg>`;
    const title = esc(t(m.title));
    const front = `
      <div class="art">${art}
        <span class="chip art__brand">${ICON_LOGO}${esc(t('Ondaro Mix'))}</span>
        <span class="chip art__hint">${ICON_FLIP}${esc(t('Details'))}</span>
        <span class="chip art__mood">${esc(t(m.mood))}</span>
      </div>
      <div class="card__text">
        <p class="card__title">${title}</p>
        <p class="card__meta">${esc(metaLine(m))}</p>
      </div>`;
    const back = `
      <p class="back__head">${ICON_LOGO}${esc(t('About this mix'))}</p>
      <p class="card__title">${title}</p>
      <p class="back__desc">${esc(t(m.desc))}</p>
      <dl class="stats">
        <div><dt>${esc(t('Tracks'))}</dt><dd>${m.tracks}</dd></div>
        <div><dt>${esc(t('Runtime'))}</dt><dd>${runtimeShort(m.minutes)}</dd></div>
        <div><dt>${esc(t('Saves'))}</dt><dd>${esc(compact(m.saves))}</dd></div>
        <div><dt>${esc(t('Updates'))}</dt><dd>${esc(t(m.updates))}</dd></div>
      </dl>
      ${waveSvg(m.seed)}
      <p class="back__foot">${ICON_FLIP}${esc(t('Back to cover'))}</p>`;
    const face = (side, inner) =>
      `<div class="face face--${side}" aria-hidden="true"><div class="face__inner">${inner}</div>` +
      `<div class="face__mirror" aria-hidden="true"><div class="face__inner">${inner}</div></div></div>`;
    const vars = `--a:${(i * step).toFixed(3)}deg;--c1:${m.c1};--c2:${m.c2};--c3:${m.c3};--hl:${m.hl}`;
    return `<li class="card" data-index="${i}" style="${vars}"><button type="button" class="card__hit" tabindex="-1"></button>${face('front', front)}${face('back', back)}</li>`;
  }

  // Only keyboard focus pauses autoplay; a mouse click or a tap on a card must not stop it for good.
  const isKeyboardFocus = el => {
    try { return el.matches(':focus-visible'); } catch { return true; }
  };

  /* ---------- Carousel ---------- */
  function createRingCarousel(root) {
    const viewport = root.querySelector('[data-ring-viewport]');
    const ring = root.querySelector('[data-ring]');
    const list = root.querySelector('[data-ring-list]');
    const prevBtn = root.querySelector('[data-ring-prev]');
    const nextBtn = root.querySelector('[data-ring-next]');
    const autoBtn = root.querySelector('[data-ring-autoplay]');
    const rmNote = root.querySelector('[data-ring-rm-note]');
    const live = root.querySelector('[data-ring-live]');
    const ticksEl = root.querySelector('[data-ring-ticks]');
    const capIndex = root.querySelector('[data-caption-index]');
    const capTotal = root.querySelector('[data-caption-total]');
    const capTitle = root.querySelector('[data-caption-title]');
    const capMeta = root.querySelector('[data-caption-meta]');
    const presetButtons = [...root.querySelectorAll('[data-preset]')];
    if (!viewport || !ring || !list) return null;

    const ac = new AbortController();
    const on = (el, type, fn, opts = {}) => el && el.addEventListener(type, fn, { ...opts, signal: ac.signal });
    const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

    const state = {
      preset: DEFAULT_PRESET, count: 0, step: 45, radius: 300, lift: 30,
      rot: 0, target: 0, tau: SETTLE_TAU,
      active: -1, flipped: -1,
      dragging: false, suppressClick: false,
      autoplay: false, hovered: false, focusWithin: false, visible: true,
      reduced: !!(motionQuery && motionQuery.matches),
    };
    let cards = [], hits = [], backs = [], ticks = [];
    let raf = 0, last = 0, drag = null;
    let wheelTimer = 0, autoTimer = 0, announceTimer = 0;

    viewport.setAttribute('aria-roledescription', t('carousel'));

    /* Layout: card size from the stage, ring radius so neighbours never overlap. */
    function measure() {
      const p = PRESETS[state.preset];
      const vw = viewport.clientWidth;
      const vh = viewport.clientHeight;
      const share = vw <= PHONE_MAX ? p.cardVwPhone : p.cardVw;
      const w = Math.round(clamp(Math.min(vw * share, (vh * HEIGHT_SHARE) / CARD_RATIO), CARD_MIN, p.cardMax));
      const h = Math.round(w * CARD_RATIO);
      const r = w / 2 / Math.tan(Math.PI / state.count) + w * GAP_RATIO;
      const floorRadius = r + w * FLOOR_MARGIN;
      const top = Math.max(8, (vh - h * (1 + REFLECTION_SHARE)) / 2 + h * 0.04);
      state.radius = r;
      state.lift = w * LIFT_RATIO;
      const vars = {
        '--card-w': `${w}px`, '--card-h': `${h}px`, '--r': `${r.toFixed(1)}px`,
        '--persp': `${Math.round(Math.max(MIN_PERSPECTIVE, r * PERSPECTIVE_FACTOR))}px`,
        '--tilt': `${p.tilt}deg`, '--ring-top': `${top.toFixed(1)}px`,
        '--floor-d': `${(floorRadius * 2).toFixed(1)}px`,
        '--ring-frac': `${((r / floorRadius) * 100).toFixed(2)}%`,
        '--lift-max': `${state.lift.toFixed(1)}px`,
      };
      for (const k in vars) viewport.style.setProperty(k, vars[k]);
    }

    function build() {
      const mixes = MIXES.slice(0, state.count);
      list.innerHTML = mixes.map((m, i) => cardMarkup(m, i, state.step)).join('');
      cards = [...list.children];
      hits = cards.map(c => c.querySelector('.card__hit'));
      backs = cards.map(c => c.querySelector('.face--back'));
      if (ticksEl) {
        ticksEl.innerHTML = mixes.map(() => '<i></i>').join('');
        ticks = [...ticksEl.children];
      }
    }

    /* Per-frame: one rotation for the ring, then scale, lift, dim and focus per card from its angle. */
    function render() {
      const p = PRESETS[state.preset];
      ring.style.setProperty('--rot', `${state.rot.toFixed(3)}deg`);
      for (let i = 0; i < cards.length; i++) {
        const a = wrap180(state.rot + i * state.step);
        const f = Math.max(0, 1 - Math.abs(a) / state.step);
        const focus = f * f * (3 - 2 * f);
        const depth = (1 - Math.cos((a * Math.PI) / 180)) / 2;
        const style = cards[i].style;
        style.setProperty('--s', (p.scaleBack + (1 - p.scaleBack) * focus).toFixed(4));
        style.setProperty('--lift', `${(state.lift * focus).toFixed(2)}px`);
        style.setProperty('--dim', (p.dimMax * (1 - focus) * (0.35 + 0.65 * depth)).toFixed(3));
        style.setProperty('--focus', focus.toFixed(3));
      }
    }

    function tick(now) {
      raf = 0;
      const dt = Math.min(64, now - last || 16);
      last = now;
      const diff = state.target - state.rot;
      if (state.reduced || !state.visible || Math.abs(diff) < 0.01) state.rot = state.target;
      else state.rot += diff * (1 - Math.exp(-dt / state.tau));
      render();
      if (state.rot !== state.target) raf = requestAnimationFrame(tick);
      else state.tau = SETTLE_TAU;
    }
    function kick() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }

    /* ---------- Active card, labels, caption ---------- */
    const position = i => t('{i} of {n}').replace('{i}', i + 1).replace('{n}', state.count);
    function labelFor(i) {
      const m = MIXES[i];
      const action = i !== state.active ? t('Bring to front') : state.flipped === i ? t('Show cover') : t('Show details');
      return `${t(m.title)}, ${t(m.mood)}. ${position(i)}. ${action}`;
    }

    function setFlipped(i) {
      if (state.flipped === i) return;
      const old = state.flipped;
      state.flipped = i;
      if (old >= 0 && cards[old]) {
        cards[old].classList.remove('is-flipped');
        backs[old].setAttribute('aria-hidden', 'true');
        hits[old].setAttribute('aria-label', labelFor(old));
      }
      if (i >= 0 && cards[i]) {
        cards[i].classList.add('is-flipped');
        backs[i].removeAttribute('aria-hidden');
        hits[i].setAttribute('aria-label', labelFor(i));
      }
      scheduleAutoplay();
    }

    function setActive(idx, announce = true) {
      if (state.flipped >= 0 && state.flipped !== idx) setFlipped(-1);
      state.active = idx;
      cards.forEach((card, i) => {
        const isActive = i === idx;
        card.classList.toggle('is-active', isActive);
        hits[i].tabIndex = isActive ? 0 : -1;
        if (isActive) hits[i].setAttribute('aria-current', 'true');
        else hits[i].removeAttribute('aria-current');
        hits[i].setAttribute('aria-label', labelFor(i));
      });
      const m = MIXES[idx];
      if (capIndex) capIndex.textContent = String(idx + 1).padStart(2, '0');
      if (capTotal) capTotal.textContent = `/ ${String(state.count).padStart(2, '0')}`;
      if (capTitle) capTitle.textContent = t(m.title);
      if (capMeta) capMeta.innerHTML = metaMarkup(m);
      ticks.forEach((el, i) => el.classList.toggle('is-on', i === idx));
      clearTimeout(announceTimer);
      if (announce && live) {
        announceTimer = setTimeout(() => { live.textContent = `${t(m.title)}. ${position(idx)}`; }, ANNOUNCE_DELAY);
      }
    }

    /* ---------- Movement ---------- */
    const nearestK = v => Math.round(-v / state.step);
    function setTarget(v, tau = SETTLE_TAU) {
      state.target = v;
      state.tau = tau;
      const idx = mod(nearestK(v), state.count);
      if (idx !== state.active) setActive(idx);
      kick();
    }
    function focusActive() {
      const h = hits[state.active];
      if (h) h.focus({ preventScroll: true });
    }
    function go(delta, moveFocus) {
      setTarget(-(nearestK(state.target) + delta) * state.step);
      if (moveFocus) focusActive();
      scheduleAutoplay();
    }
    function goTo(i, moveFocus) {
      const k = nearestK(state.target);
      const n = state.count;
      let diff = i - mod(k, n);
      if (diff > n / 2) diff -= n;
      if (diff < -n / 2) diff += n;
      setTarget(-(k + diff) * state.step);
      if (moveFocus) focusActive();
      scheduleAutoplay();
    }
    function snap() { setTarget(-nearestK(state.target) * state.step); }

    /* ---------- Autoplay ---------- */
    const canAutoplay = () => state.autoplay && !state.reduced && !state.hovered && !state.focusWithin &&
      !drag && state.visible && !document.hidden && state.flipped < 0;
    function scheduleAutoplay() {
      clearTimeout(autoTimer);
      if (canAutoplay()) autoTimer = setTimeout(() => { go(1); }, AUTOPLAY_MS);
    }
    function setAutoplay(enabled) {
      state.autoplay = enabled && !state.reduced;
      if (autoBtn) autoBtn.setAttribute('aria-checked', String(state.autoplay));
      // The rotation is not announced while it runs on its own.
      if (live) live.setAttribute('aria-live', state.autoplay ? 'off' : 'polite');
      scheduleAutoplay();
    }
    function syncMotionPreference() {
      state.reduced = !!(motionQuery && motionQuery.matches);
      if (autoBtn) autoBtn.disabled = state.reduced;
      if (rmNote) rmNote.hidden = !state.reduced;
      if (state.reduced) setAutoplay(false);
      kick();
    }

    /* ---------- Presets ---------- */
    function applyPreset(name) {
      const p = PRESETS[name];
      if (!p) return;
      const keep = state.active >= 0 && state.active < p.count ? state.active : 0;
      clearTimeout(wheelTimer);
      state.preset = name;
      state.count = p.count;
      state.step = 360 / p.count;
      state.active = -1;
      state.flipped = -1;
      build();
      measure();
      state.target = -keep * state.step;
      state.rot = state.reduced ? state.target : state.target + state.step * INTRO_SPIN;
      state.tau = INTRO_TAU;
      setActive(keep, false);
      presetButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.preset === name)));
      render();
      kick();
      scheduleAutoplay();
    }

    /* ---------- Input ---------- */
    on(list, 'click', e => {
      if (state.suppressClick) return;
      const card = e.target.closest('.card');
      if (!card) return;
      const i = Number(card.dataset.index);
      const settled = Math.abs(state.rot - state.target) < state.step * 0.5;
      if (i === state.active && settled) setFlipped(state.flipped === i ? -1 : i);
      else goTo(i, false);
    });

    on(list, 'keydown', e => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') go(-1, true);
      else if (e.key === 'ArrowRight') go(1, true);
      else if (e.key === 'Home') goTo(0, true);
      else if (e.key === 'End') goTo(state.count - 1, true);
      else if (e.key === 'Escape' && state.flipped >= 0) setFlipped(-1);
      else return;
      e.preventDefault();
    });

    on(prevBtn, 'click', () => go(-1, false));
    on(nextBtn, 'click', () => go(1, false));
    presetButtons.forEach(b => on(b, 'click', () => { if (b.dataset.preset !== state.preset) applyPreset(b.dataset.preset); }));
    on(autoBtn, 'click', () => setAutoplay(!state.autoplay));

    // Drag: capture only once the press has become a horizontal drag, so plain clicks still reach the cards.
    on(viewport, 'pointerdown', e => {
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, start: state.target, lastX: e.clientX, lastT: e.timeStamp, v: 0, active: false };
    });
    on(viewport, 'pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(dy) > DRAG_THRESHOLD * 2 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        if (Math.abs(dx) < DRAG_THRESHOLD) return;
        drag.active = true;
        state.dragging = true;
        viewport.classList.add('is-dragging');
        try { viewport.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
        setFlipped(-1);
        clearTimeout(autoTimer);
      }
      const degPerPx = 180 / (Math.PI * state.radius);
      const dt = Math.max(1, e.timeStamp - drag.lastT);
      drag.v = drag.v * 0.7 + (((e.clientX - drag.lastX) * degPerPx) / dt) * 0.3;
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
      setTarget(drag.start + dx * degPerPx, DRAG_TAU);
    });
    const endDrag = e => {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.active) {
        state.dragging = false;
        viewport.classList.remove('is-dragging');
        const stale = e.timeStamp - drag.lastT > VELOCITY_STALE_MS;
        const maxFling = MAX_FLING_STEPS * state.step;
        const fling = state.reduced || stale || e.type === 'pointercancel' ? 0 : clamp(drag.v * FLING_MS, -maxFling, maxFling);
        setTarget(-nearestK(state.target + fling) * state.step);
        state.suppressClick = true;
        setTimeout(() => { state.suppressClick = false; }, 0);
        try { if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId); } catch { /* already released */ }
      }
      drag = null;
      scheduleAutoplay();
    };
    on(viewport, 'pointerup', endDrag);
    on(viewport, 'pointercancel', endDrag);

    // Only sideways wheel input turns the ring (trackpad swipe, or Shift + wheel);
    // a plain vertical wheel is left alone so the page keeps scrolling past the carousel.
    on(viewport, 'wheel', e => {
      if (e.ctrlKey) return;
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!sideways && !e.shiftKey) return;
      let d = sideways ? e.deltaX : e.deltaY;
      if (!d) return;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= viewport.clientWidth;
      d = clamp(d, -WHEEL_PX_PER_STEP * 2, WHEEL_PX_PER_STEP * 2);
      e.preventDefault();
      setFlipped(-1);
      setTarget(state.target - (d * state.step) / WHEEL_PX_PER_STEP);
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(snap, WHEEL_IDLE_MS);
      scheduleAutoplay();
    }, { passive: false });

    on(viewport, 'pointerenter', () => { state.hovered = true; scheduleAutoplay(); });
    on(viewport, 'pointerleave', e => {
      state.hovered = false;
      // A press that leaves the stage before it became a drag never gets its pointerup here.
      if (drag && !drag.active && e.pointerId === drag.id) drag = null;
      scheduleAutoplay();
    });
    on(list, 'focusin', e => { state.focusWithin = isKeyboardFocus(e.target); scheduleAutoplay(); });
    on(list, 'focusout', e => {
      // Focus moving between cards is followed by a focusin that sets the new value.
      if (!e.relatedTarget || !list.contains(e.relatedTarget)) state.focusWithin = false;
      scheduleAutoplay();
    });
    on(document, 'visibilitychange', scheduleAutoplay);
    if (motionQuery && typeof motionQuery.addEventListener === 'function') on(motionQuery, 'change', syncMotionPreference);

    /* ---------- Observers ---------- */
    let resizeObserver = null;
    let intersectionObserver = null;
    const relayout = () => { measure(); render(); };
    if (typeof ResizeObserver === 'function') {
      resizeObserver = new ResizeObserver(relayout);
      resizeObserver.observe(viewport);
    } else {
      on(window, 'resize', relayout);
    }
    if (typeof IntersectionObserver === 'function') {
      intersectionObserver = new IntersectionObserver(entries => {
        state.visible = entries[entries.length - 1].isIntersecting;
        if (!state.visible) kick();   // the next frame snaps to the target and the loop stops
        scheduleAutoplay();
      });
      intersectionObserver.observe(viewport);
    }

    syncMotionPreference();
    applyPreset(DEFAULT_PRESET);

    // Teardown for single-page apps: removes listeners, observers, timers and the frame loop.
    return {
      destroy() {
        ac.abort();
        if (resizeObserver) resizeObserver.disconnect();
        if (intersectionObserver) intersectionObserver.disconnect();
        cancelAnimationFrame(raf);
        clearTimeout(wheelTimer);
        clearTimeout(autoTimer);
        clearTimeout(announceTimer);
      },
    };
  }

  document.querySelectorAll(SELECTOR).forEach(createRingCarousel);
})();
