'use strict';

(() => {
  /* ---------- Options ---------- */
  const TRACK_SELECTOR = '[data-szr]';
  const GROW_START = 0.06;          // scroll progress where the window starts to open
  const GROW_END = 0.78;            // progress where the scene fills the pin
  const TEXT_END = 0.5;             // circle and rectangle: progress where the headline has faded out
  const TEXT_SCALE = 2.4;           // circle and rectangle: extra headline scale at TEXT_END
  const LETTER_COVER = 2.6;         // letter: final stroke width of the O, in longest viewport sides
  const LETTER_FADE_SCALE = 8;      // letter: headline zoom factor at which the type is fully faded
  const PAN_END = 0.4;              // eased grow at which the scene has slid from the window back to the pin center
  const REVEAL_START = 0.8;         // caption fade-in window
  const REVEAL_END = 0.94;
  const MAX_DPR = 2;
  const STATIC_TIME = 7.5;          // scene clock used for the first frame and under reduced motion
  const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
  const LIVE_CLASS = 'is-live';
  const STATE_LABELS = { idle: 'Scroll to open', opening: 'Opening', open: 'Revealed' };

  /* ---------- Scene palette ---------- */
  const C = { ink: '#0C0C0C', paper: '#F2F2F2', orange: '#FF6B00', teal: '#2EC4B6', gold: '#FFC857', pink: '#FF3D6E' };
  const DUNE_COLORS = ['#C94A12', '#7A2A10', '#2EC4B6', '#127A72', '#082624']; // far to near
  const EMBER_COUNT = 48;
  const RIBBON_COUNT = 26;
  const RIBBON_PINCH = 0.24;        // width of the waist where ribbons converge, share of the scene width
  const BLOOM_LAYERS = [
    { count: 14, length: 0.95, width: 0.2, color: C.teal, spin: 0.035, alpha: 0.55 },
    { count: 11, length: 0.7, width: 0.22, color: C.orange, spin: -0.05, alpha: 0.8 },
    { count: 9, length: 0.46, width: 0.24, color: C.gold, spin: 0.08, alpha: 0.75 },
    { count: 7, length: 0.24, width: 0.26, color: C.pink, spin: -0.11, alpha: 0.7 },
  ];

  const TAU = Math.PI * 2;
  const say = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const range = (v, a, b) => clamp01((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const smoothstep = t => t * t * (3 - 2 * t);
  const n2 = v => Math.round(v * 100) / 100;
  const hexA = (hex, a) => {
    const v = parseInt(hex.slice(1), 16);
    return `rgba(${v >> 16},${(v >> 8) & 255},${v & 255},${a})`;
  };
  const ellipsePath = (cx, cy, rx, ry) =>
    `M${n2(cx - rx)},${n2(cy)}a${n2(rx)},${n2(ry)} 0 1,0 ${n2(2 * rx)},0a${n2(rx)},${n2(ry)} 0 1,0 ${n2(-2 * rx)},0Z`;

  // Deterministic random numbers, so the reduced-motion frame always looks the same.
  function mulberry32(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = mulberry32(20260);
  const EMBERS = Array.from({ length: EMBER_COUNT }, () => ({ x: rand(), y: rand(), v: 0.4 + rand() * 0.8, r: 0.6 + rand() * 1.8, ph: rand() * TAU }));

  /* ---------- Scenes ---------- */
  function paintDunes(ctx, W, H, time) {
    const hz = H * 0.58;
    const m = Math.min(W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, hz);
    sky.addColorStop(0, '#160A12');
    sky.addColorStop(0.45, '#5A1A08');
    sky.addColorStop(0.8, '#E0520A');
    sky.addColorStop(1, '#FF8A2A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const sx = W * 0.5;
    const sy = hz - m * 0.04 + Math.sin(time * 0.35) * m * 0.012;
    const sr = m * 0.19;
    const glow = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 3.2);
    glow.addColorStop(0, 'rgba(255,200,87,.55)');
    glow.addColorStop(1, 'rgba(255,107,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    const sun = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
    sun.addColorStop(0, '#FFE6B0');
    sun.addColorStop(0.5, C.gold);
    sun.addColorStop(1, C.orange);
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = hexA(C.teal, 0.6);
    ctx.lineWidth = Math.max(1.5, m * 0.004);
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr * 1.9, sr * 0.42, -0.18 + Math.sin(time * 0.2) * 0.04, 0, TAU);
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,.14)';
    DUNE_COLORS.forEach((color, i) => {
      const base = hz + (H - hz) * (0.05 + i * 0.22);
      const amp = H * (0.05 + i * 0.012);
      const speed = 0.12 + i * 0.05;
      ctx.beginPath();
      ctx.moveTo(-10, H + 10);
      for (let x = -10; x <= W + 10; x += 10) {
        const u = x / W;
        const y = base - amp * (0.6 * Math.sin(u * (3 + i) * 1.3 + time * speed + i * 1.7) + 0.4 * Math.sin(u * (7 + i * 2) - time * speed * 1.4 + i));
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W + 10, H + 10);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
      ctx.stroke();
    });

    ctx.fillStyle = C.gold;
    for (const e of EMBERS) {
      const y = (((e.y - time * e.v * 0.03) % 1) + 1) % 1;
      ctx.globalAlpha = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(time * 1.4 + e.ph));
      ctx.beginPath();
      ctx.arc(e.x * W + Math.sin(time * 0.5 + e.ph) * 12, y * H, e.r, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function paintRibbons(ctx, W, H, time) {
    const cx = W / 2;
    const cy = H / 2;
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#04221F');
    bg.addColorStop(0.55, C.ink);
    bg.addColorStop(1, '#2A1003');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.5);
    glow.addColorStop(0, 'rgba(255,107,0,.42)');
    glow.addColorStop(1, 'rgba(255,107,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const stroke = ctx.createLinearGradient(0, 0, W, 0);
    stroke.addColorStop(0, C.teal);
    stroke.addColorStop(0.38, C.gold);
    stroke.addColorStop(0.5, '#FFF1DB');
    stroke.addColorStop(0.62, C.orange);
    stroke.addColorStop(1, C.teal);
    ctx.strokeStyle = stroke;
    ctx.lineCap = 'round';
    const spread = W * RIBBON_PINCH;
    for (let i = 0; i < RIBBON_COUNT; i++) {
      const y0 = (H * (i + 0.5)) / RIBBON_COUNT;
      ctx.globalAlpha = 0.25 + 0.6 * (0.5 + 0.5 * Math.sin(i * 1.7 + time * 0.6));
      ctx.lineWidth = 1 + (i % 3) * 0.9;
      ctx.beginPath();
      for (let x = -20; x <= W + 20; x += 14) {
        const bell = Math.exp(-(((x - cx) / spread) ** 2));
        const wave = Math.sin(x * 0.0045 + time * 0.55 + i * 0.42) * H * 0.07 + Math.sin(x * 0.012 - time * 0.4 + i * 1.3) * H * 0.02;
        const y = y0 + (cy - y0) * 0.78 * bell + wave * (1 - bell * 0.5);
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const r = Math.min(W, H) * (0.08 + 0.006 * Math.sin(time * 1.2));
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.2);
    core.addColorStop(0, '#FFF6E8');
    core.addColorStop(0.35, hexA(C.gold, 0.85));
    core.addColorStop(1, hexA(C.orange, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.2, 0, TAU);
    ctx.fill();
  }

  function paintBloom(ctx, W, H, time) {
    const cx = W / 2;
    const cy = H / 2;
    const R = Math.hypot(W, H) / 2;
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
    bg.addColorStop(0, '#3A1206');
    bg.addColorStop(0.5, '#160806');
    bg.addColorStop(1, C.ink);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'screen';
    BLOOM_LAYERS.forEach((layer, li) => {
      for (let k = 0; k < layer.count; k++) {
        const angle = (k / layer.count) * TAU + time * layer.spin + li * 0.3;
        const len = R * layer.length * (1 + 0.05 * Math.sin(time * 0.9 + k * 1.7));
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(angle);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, hexA(layer.color, 0));
        g.addColorStop(0.55, hexA(layer.color, layer.alpha));
        g.addColorStop(1, hexA(layer.color, layer.alpha * 0.2));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(len / 2, 0, len / 2, len * layer.width * 0.5, 0, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    });
    ctx.globalCompositeOperation = 'source-over';

    ctx.strokeStyle = 'rgba(242,242,242,.12)';
    ctx.lineWidth = 1;
    for (const f of [0.18, 0.32, 0.5, 0.7]) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * f * (1 + 0.02 * Math.sin(time * 0.7 + f * 9)), 0, TAU);
      ctx.stroke();
    }
    const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.12);
    core.addColorStop(0, '#FFF4E0');
    core.addColorStop(0.5, hexA(C.gold, 0.6));
    core.addColorStop(1, hexA(C.gold, 0));
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.12, 0, TAU);
    ctx.fill();
  }

  const PAINTERS = { dunes: paintDunes, ribbons: paintRibbons, bloom: paintBloom };

  /* ---------- Effect ---------- */
  function initScrollZoomReveal(root) {
    const tracks = [...root.querySelectorAll(TRACK_SELECTOR)].map(createTrack).filter(Boolean);
    if (!tracks.length) return () => {};

    const mq = typeof window.matchMedia === 'function' ? window.matchMedia(REDUCED_QUERY) : null;
    let reduced = !!(mq && mq.matches);
    let rafScroll = 0;
    let rafMeasure = 0;
    let rafScene = 0;
    let lastNow = 0;
    let clock = STATIC_TIME;

    function createTrack(el) {
      const q = s => el.querySelector(s);
      const canvas = q('canvas');
      const parts = { pin: q('.szr__pin'), copy: q('.szr__copy'), title: q('.szr__title'), slot: q('[data-szr-slot]'), scene: q('.szr__scene'), caption: q('.szr__caption') };
      if (Object.values(parts).some(p => !p)) return null;
      return {
        el, ...parts, canvas,
        ctx: canvas && canvas.getContext ? canvas.getContext('2d') : null,
        shape: el.dataset.szr,
        painter: PAINTERS[el.dataset.scene] || paintDunes,
        bar: q('[data-szr-bar]'), pct: q('[data-szr-pct]'), stateEl: q('[data-szr-state]'),
        geom: null, progress: -1, state: '', visible: false, W: 0, H: 0, dpr: 1,
      };
    }

    function sizeCanvas(tr) {
      if (!tr.ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      const W = tr.scene.clientWidth;
      const H = tr.scene.clientHeight;
      if (W === tr.W && H === tr.H && dpr === tr.dpr) return;
      tr.W = W; tr.H = H; tr.dpr = dpr;
      tr.canvas.width = Math.max(1, Math.round(W * dpr));
      tr.canvas.height = Math.max(1, Math.round(H * dpr));
    }

    function paint(tr, time) {
      if (!tr.ctx || !tr.W || !tr.H) return;
      tr.ctx.setTransform(tr.dpr, 0, 0, tr.dpr, 0, 0);
      tr.painter(tr.ctx, tr.W, tr.H, time);
    }

    // Slot geometry in pin coordinates, read with the headline transform removed.
    function measure(tr) {
      const prev = tr.copy.style.transform;
      tr.copy.style.transform = 'none';
      const pr = tr.pin.getBoundingClientRect();
      const sr = tr.slot.getBoundingClientRect();
      tr.copy.style.transform = prev;
      const cs = getComputedStyle(tr.slot);
      const ring = parseFloat(cs.getPropertyValue('--szr-ring')) || 0.21;
      tr.geom = {
        W: tr.pin.clientWidth, H: tr.pin.clientHeight,
        x: sr.left - pr.left, y: sr.top - pr.top, w: sr.width, h: sr.height,
        r: parseFloat(cs.borderTopLeftRadius) || 0,
        ring: sr.width * ring,
      };
      tr.el.classList.add(LIVE_CLASS);
    }

    function progressOf(tr) {
      const travel = tr.el.offsetHeight - tr.pin.offsetHeight;
      return travel > 0 ? clamp01(-tr.el.getBoundingClientRect().top / travel) : 1;
    }

    function apply(tr, p, force) {
      const g = tr.geom;
      if (!g || (!force && p === tr.progress)) return;
      tr.progress = p;
      const e = easeInOut(range(p, GROW_START, GROW_END));
      const copy = tr.copy.style;
      let clip;
      let opacity;

      if (tr.shape === 'letter') {
        // Zoom through the left stroke of the O while that point drifts to the pin center.
        const t = g.ring;
        const ax = g.x + t / 2;
        const ay = g.y + g.h / 2;
        const s = Math.pow((LETTER_COVER * Math.max(g.W, g.H)) / t, e);
        const dx = (g.W / 2 - ax) * e;
        const dy = (g.H / 2 - ay) * e;
        const cx = ax + dx + (g.w / 2 - t / 2) * s;
        const cy = ay + dy;
        const rx = (g.w / 2) * s;
        const ry = (g.h / 2) * s;
        clip = `path(evenodd, "${ellipsePath(cx, cy, rx, ry)}${ellipsePath(cx, cy, rx - t * s, ry - t * s)}")`;
        copy.transformOrigin = `${n2(ax)}px ${n2(ay)}px`;
        copy.transform = `translate(${n2(dx)}px, ${n2(dy)}px) scale(${s.toFixed(4)})`;
        opacity = 1 - easeOut(range(s, 1, LETTER_FADE_SCALE));
      } else {
        const fade = range(p, GROW_START, TEXT_END);
        const cx0 = g.x + g.w / 2;
        const cy0 = g.y + g.h / 2;
        copy.transformOrigin = `${n2(cx0)}px ${n2(cy0)}px`;
        copy.transform = `scale(${(1 + TEXT_SCALE * fade * fade).toFixed(4)})`;
        opacity = 1 - easeInOut(fade);
        if (tr.shape === 'circle') {
          const r = lerp(g.h / 2, Math.hypot(g.W, g.H) / 2 + 1, e);
          clip = `circle(${n2(r)}px at ${n2(lerp(cx0, g.W / 2, e))}px ${n2(lerp(cy0, g.H / 2, e))}px)`;
        } else {
          const top = lerp(g.y, 0, e);
          const right = lerp(g.W - g.x - g.w, 0, e);
          const bottom = lerp(g.H - g.y - g.h, 0, e);
          const left = lerp(g.x, 0, e);
          clip = `inset(${n2(top)}px ${n2(right)}px ${n2(bottom)}px ${n2(left)}px round ${n2(lerp(g.r, 0, e))}px)`;
        }
      }

      tr.scene.style.clipPath = e >= 1 ? 'none' : clip;
      // The scene starts centered on the window, so the small slot frames its focal point,
      // then slides back to the pin center while the mask is still far from the pin edges.
      if (tr.canvas) {
        const pan = 1 - smoothstep(range(e, 0, PAN_END));
        tr.canvas.style.transform = pan > 0
          ? `translate(${n2((g.x + g.w / 2 - g.W / 2) * pan)}px, ${n2((g.y + g.h / 2 - g.H / 2) * pan)}px)`
          : '';
      }
      copy.opacity = opacity.toFixed(3);
      copy.visibility = opacity <= 0.001 ? 'hidden' : '';

      const c = easeOut(range(p, REVEAL_START, REVEAL_END));
      tr.caption.style.opacity = c.toFixed(3);
      tr.caption.style.transform = `translateY(${n2((1 - c) * 16)}px)`;

      if (tr.bar) tr.bar.style.transform = `scaleX(${p.toFixed(4)})`;
      if (tr.pct) {
        const v = `${Math.round(p * 100)}%`;
        if (tr.pct.textContent !== v) tr.pct.textContent = v;
      }
      const state = p <= GROW_START ? 'idle' : p < GROW_END ? 'opening' : 'open';
      if (state !== tr.state) {
        tr.state = state;
        tr.pin.dataset.state = state;
        if (tr.stateEl) tr.stateEl.textContent = say(STATE_LABELS[state]);
      }
    }

    function clearInline(tr) {
      for (const s of [tr.scene.style, tr.copy.style, tr.caption.style]) {
        s.clipPath = ''; s.transform = ''; s.transformOrigin = ''; s.opacity = ''; s.visibility = '';
      }
      if (tr.canvas) tr.canvas.style.transform = '';
      if (tr.bar) tr.bar.style.transform = '';
      tr.el.classList.remove(LIVE_CLASS);
      tr.progress = -1;
    }

    function updateScroll(force) {
      rafScroll = 0;
      if (reduced) return;
      const values = tracks.map(progressOf); // read everything before writing
      tracks.forEach((tr, i) => apply(tr, values[i], force === true));
    }

    function refresh() {
      rafMeasure = 0;
      tracks.forEach(sizeCanvas);
      if (reduced) {
        tracks.forEach(tr => paint(tr, STATIC_TIME));
        return;
      }
      tracks.forEach(measure);
      updateScroll(true);
      tracks.forEach(tr => paint(tr, clock));
    }

    function frame(now) {
      rafScene = 0;
      const dt = lastNow ? Math.min((now - lastNow) / 1000, 0.05) : 0;
      lastNow = now;
      clock += dt;
      let any = false;
      for (const tr of tracks) if (tr.visible) { paint(tr, clock); any = true; }
      if (any && !reduced && !document.hidden) rafScene = requestAnimationFrame(frame);
      else lastNow = 0;
    }

    function startLoop() {
      if (rafScene || reduced || document.hidden || !tracks.some(tr => tr.visible)) return;
      rafScene = requestAnimationFrame(frame);
    }

    function stopLoop() {
      if (rafScene) cancelAnimationFrame(rafScene);
      rafScene = 0;
      lastNow = 0;
    }

    const onScroll = () => { if (!rafScroll) rafScroll = requestAnimationFrame(updateScroll); };
    const onResize = () => { if (!rafMeasure) rafMeasure = requestAnimationFrame(refresh); };
    const onVisibility = () => { if (!document.hidden) startLoop(); };
    const onMotionChange = () => {
      reduced = !!(mq && mq.matches);
      if (reduced) {
        stopLoop();
        tracks.forEach(clearInline);
      }
      refresh();
      startLoop();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    if (mq) {
      if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onMotionChange);
      else if (typeof mq.addListener === 'function') mq.addListener(onMotionChange);
    }

    // Font loading and translation change the headline size, so the slot is re-measured.
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;
    if (ro) tracks.forEach(tr => { ro.observe(tr.pin); ro.observe(tr.title); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize, () => {});

    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => {
          for (const entry of entries) {
            const tr = tracks.find(item => item.el === entry.target);
            if (tr) tr.visible = entry.isIntersecting;
          }
          startLoop();
        })
      : null;
    if (io) tracks.forEach(tr => io.observe(tr.el));
    else tracks.forEach(tr => { tr.visible = true; });

    refresh();
    startLoop();

    return function destroy() {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (mq) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onMotionChange);
        else if (typeof mq.removeListener === 'function') mq.removeListener(onMotionChange);
      }
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      if (rafScroll) cancelAnimationFrame(rafScroll);
      if (rafMeasure) cancelAnimationFrame(rafMeasure);
      stopLoop();
      tracks.forEach(clearInline);
    };
  }

  window.scrollZoomReveal = { destroy: initScrollZoomReveal(document) };
})();
