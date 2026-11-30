'use strict';

(() => {
  /* ---------- Options ---------- */
  const DPR_CAP = 2;
  const PRICE = 379;
  const QTY_MIN = 1;
  const QTY_MAX = 5;
  const ADD_DELAY = 800;          // simulated request time for "Add to bag" (ms)
  const ADDED_HOLD = 2200;        // how long the confirmed label stays (ms)

  const ANC_AMBIENT_DB = 68;      // readout with noise cancelling off
  const ANC_REDUCTION_DB = 42;    // subtracted when it is on
  const ANC_EASE = 0.0032;        // per-millisecond easing of the waveform amplitude
  const ANC_RESIDUAL = 0.035;     // ripple that stays on the flat line

  const EQ_DB_RANGE = 6;          // the canvas spans -6 to +6 dB (labels in the markup)
  const EQ_BARS = 56;
  const EQ_EASE = 0.006;

  const EXPLODE_DWELL = 0.06;     // share of the scroll held assembled at the start and exploded at the end
  const CHIP_AT = 0.92;           // part progress at which its label chip appears
  const LEADER_FROM = 0.72;       // part progress at which its leader line starts drawing (the part is ~90% there)
  const EXPLODE_STEPS = [0, 0.1, 0.32, 0.56]; // progress where each caption step becomes active
  // dx/dy are offsets in SVG units at full explosion; from/to are the slice of scroll progress the part moves in.
  const EXPLODE_PARTS = [
    { id: 'band',     dx: 0,   dy: -80, from: 0.04, to: 0.34 },
    { id: 'cushion',  dx: 0,   dy: -36, from: 0.08, to: 0.38 },
    { id: 'slider-l', dx: -40, dy: -46, from: 0.10, to: 0.40 },
    { id: 'slider-r', dx: 40,  dy: -46, from: 0.10, to: 0.40 },
    { id: 'cup-l',    dx: -96, dy: 20,  from: 0.30, to: 0.62 },
    { id: 'cup-r',    dx: 96,  dy: 20,  from: 0.30, to: 0.62 },
    { id: 'pad-l',    dx: 44,  dy: 20,  from: 0.36, to: 0.68 },
    { id: 'pad-r',    dx: -44, dy: 20,  from: 0.36, to: 0.68 },
    { id: 'driver-l', dx: -24, dy: 20,  from: 0.42, to: 0.72 },
    { id: 'driver-r', dx: 24,  dy: 20,  from: 0.42, to: 0.72 },
    { id: 'board-r',  dx: 40,  dy: 20,  from: 0.56, to: 0.86 },
  ];

  // Battery chart geometry, must match the paths in the markup.
  const BATTERY = { x0: 56, x1: 616, y0: 24, y1: 244, hours: 60, ancOn: 48, ancOff: 60 };

  const PRESETS = [
    { id: 'reference', title: 'Reference', gains: [1, 1, 0.5, 0, 0, 0, 0.5, 1.5, 1.5, 0.5],
      desc: 'Our studio target: flat through the mids with a touch of air above 4 kHz. What the engineer heard, you hear.',
      tags: ['Mixing', 'Classical', 'Jazz'] },
    { id: 'bass', title: 'Bass Lift', gains: [6, 5, 3.5, 1.5, 0, -0.5, 0, 0.5, 1, 1],
      desc: 'Adds up to 6 dB below 100 Hz without smearing the kick drum into the vocals.',
      tags: ['Hip-hop', 'Electronic', 'Workouts'] },
    { id: 'vocal', title: 'Vocal', gains: [-2, -1.5, -1, 0, 1.5, 3, 4, 3, 1, 0],
      desc: 'Pushes 1 to 4 kHz forward so voices cut through a train carriage or a busy café.',
      tags: ['Podcasts', 'Calls', 'Audiobooks'] },
    { id: 'night', title: 'Night', gains: [-4, -3, -1.5, 0, 0.5, 1, 0.5, -1, -2.5, -4],
      desc: 'Rolls off the extremes and tames sibilance for long, low-volume listening.',
      tags: ['Late nights', 'Flights', 'Focus'] },
  ];

  const FINISHES = {
    bone: { name: 'Bone', desc: 'Warm off-white aluminum with a soft-touch matte finish and amber trim.',
      vars: { '--hp-band': '#D6CFC2', '--hp-band-hi': '#F6F1E8', '--hp-band-lo': '#9E9585', '--hp-cup': '#E9E4DA', '--hp-cup-hi': '#FFFFFF', '--hp-cup-lo': '#AEA595', '--hp-pad': '#2A2622', '--hp-pad-hi': '#4A443D', '--hp-trim': '#D97706' } },
    obsidian: { name: 'Obsidian', desc: 'Deep black anodizing that hides fingerprints and swallows stage lights.',
      vars: { '--hp-band': '#262628', '--hp-band-hi': '#57575C', '--hp-band-lo': '#0C0C0D', '--hp-cup': '#1E1E21', '--hp-cup-hi': '#5A5A60', '--hp-cup-lo': '#09090A', '--hp-pad': '#141414', '--hp-pad-hi': '#2E2E2E', '--hp-trim': '#D97706' } },
    ember: { name: 'Ember', desc: 'Burnt-amber shells over a smoked band. Loud color, quiet ride.',
      vars: { '--hp-band': '#8A4205', '--hp-band-hi': '#E08A1E', '--hp-band-lo': '#4A2202', '--hp-cup': '#D97706', '--hp-cup-hi': '#F8B24A', '--hp-cup-lo': '#7A3B03', '--hp-pad': '#241A12', '--hp-pad-hi': '#47352A', '--hp-trim': '#0A0A0A' } },
    slate: { name: 'Slate', desc: 'Cool blue-gray with bone stitching, built for desks and departure gates.',
      vars: { '--hp-band': '#39414E', '--hp-band-hi': '#7A8597', '--hp-band-lo': '#1C222B', '--hp-cup': '#4B5563', '--hp-cup-hi': '#8E9AAD', '--hp-cup-lo': '#262D37', '--hp-pad': '#1A1D22', '--hp-pad-hi': '#363B44', '--hp-trim': '#E9E4DA' } },
  };

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const RM = matchMedia('(prefers-reduced-motion: reduce)');
  const PHONE = matchMedia('(max-width: 720px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const onChange = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn));
  // Prices are in US dollars; the Portuguese page writes them the Brazilian way (US$ 1.137).
  const money = n => (window.KX_LANG === 'pt' ? 'US$ ' + n.toLocaleString('pt-BR') : '$' + n.toLocaleString('en-US'));

  function observeResize(el, cb) {
    if ('ResizeObserver' in window) new ResizeObserver(cb).observe(el);
    else addEventListener('resize', cb);
  }

  // Sizes the backing store to the CSS box times devicePixelRatio (capped).
  function fitCanvas(canvas) {
    const d = Math.min(DPR_CAP, window.devicePixelRatio || 1);
    const w = Math.max(1, canvas.clientWidth);
    const h = Math.max(1, canvas.clientHeight);
    const bw = Math.round(w * d), bh = Math.round(h * d);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
    return { w, h, d };
  }

  // rAF loop that only runs while the target is on screen, the tab is visible,
  // motion is allowed and the caller has not paused it.
  function makeLoop(target, frame) {
    const hasIO = 'IntersectionObserver' in window;
    let raf = 0, last = 0, inView = !hasIO, paused = false;
    const canRun = () => inView && !paused && !document.hidden && !RM.matches;
    const tick = now => {
      raf = 0;
      const dt = last ? Math.min(64, now - last) : 16;
      last = now;
      frame(dt);
      if (canRun()) raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      if (canRun()) { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } }
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    };
    if (hasIO) new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting; sync(); }).observe(target);
    document.addEventListener('visibilitychange', sync);
    onChange(RM, sync);
    sync();
    return { get running() { return raf !== 0; }, setPaused(v) { paused = v; sync(); } };
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = document.querySelector('[data-nav]');
    const toggle = nav?.querySelector('[data-nav-toggle]');
    const links = document.getElementById('nav-links');
    if (!nav || !toggle || !links) return;

    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    links.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });

    // Marks the link of the section in the middle of the viewport.
    if (!('IntersectionObserver' in window)) return;
    const map = new Map([...links.querySelectorAll('a')].map(a => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const link = map.get(entry.target.id);
        if (link) entry.isIntersecting ? link.setAttribute('aria-current', 'true') : link.removeAttribute('aria-current');
      }
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
  }

  /* ---------- Hero: noise-cancel toggle and waveform ---------- */
  function initAnc() {
    const root = document.querySelector('[data-anc]');
    const canvas = root?.querySelector('[data-anc-wave]');
    const ctx = canvas?.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const toggle = root.querySelector('[data-anc-toggle]');
    const stateText = root.querySelector('[data-anc-state]');
    const dbOut = root.querySelector('[data-anc-db]');
    const hero = document.querySelector('.hero');

    let size = fitCanvas(canvas);
    let amp = 1, target = 1, time = 0, shownDb = '';

    const wave = (u, ph) =>
      0.5 * Math.sin(u * 22 + time * 0.004 + ph) +
      0.28 * Math.sin(u * 57 - time * 0.0071 + ph * 2) +
      0.18 * Math.sin(u * 131 + time * 0.013 + ph) +
      0.14 * Math.sin(u * 8 + time * 0.0018);

    function stroke(scale, phase) {
      const { w, h } = size;
      const mid = h / 2;
      const a = h * 0.4 * Math.max(amp, ANC_RESIDUAL) * scale;
      ctx.beginPath();
      for (let x = 0; x <= w + 1; x += 2) {
        const px = Math.min(x, w);
        const u = px / w;
        const env = 0.3 + 0.7 * Math.sin(Math.PI * u);
        const y = mid + a * env * wave(u, phase);
        x === 0 ? ctx.moveTo(px, y) : ctx.lineTo(px, y);
      }
      ctx.stroke();
    }

    function draw() {
      const { w, h, d } = size;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(156,163,175,.35)';
      stroke(0.75, 1.9);

      const calm = 1 - amp;
      // middle color moves from bone (noisy) to amber (quiet)
      const r = Math.round(233 + (245 - 233) * calm), g = Math.round(228 + (158 - 228) * calm), b = Math.round(218 + (11 - 218) * calm);
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'rgba(217,119,6,.2)');
      grad.addColorStop(0.5, `rgb(${r},${g},${b})`);
      grad.addColorStop(1, 'rgba(217,119,6,.2)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.shadowColor = 'rgba(245,158,11,.75)';
      ctx.shadowBlur = 12 * calm;
      stroke(1, 0);
    }

    function showDb() {
      const v = `${Math.round(ANC_AMBIENT_DB - ANC_REDUCTION_DB * (1 - amp))} dB`;
      if (v !== shownDb) { shownDb = v; dbOut.textContent = v; }
    }

    function settle() { amp = target; draw(); showDb(); }

    const loop = makeLoop(canvas, dt => {
      time += dt;
      amp += (target - amp) * (1 - Math.exp(-dt * ANC_EASE));
      draw();
      showDb();
    });

    toggle.addEventListener('click', () => {
      const on = toggle.getAttribute('aria-checked') !== 'true';
      toggle.setAttribute('aria-checked', String(on));
      stateText.textContent = T(on ? 'On' : 'Off');
      hero?.classList.toggle('is-anc', on);
      target = on ? 0 : 1;
      if (!loop.running) settle();
    });

    observeResize(canvas, () => { size = fitCanvas(canvas); draw(); });
    onChange(RM, () => { if (RM.matches) settle(); });
    draw();
  }

  /* ---------- Exploded view, driven by scroll position ---------- */
  function initExplode() {
    const section = document.querySelector('[data-explode]');
    if (!section) return;
    const sticky = section.querySelector('.explode__sticky');
    const bar = section.querySelector('[data-explode-bar]');
    const steps = [...section.querySelectorAll('[data-step]')];
    const parts = EXPLODE_PARTS.map(p => {
      const leader = section.querySelector(`[data-leader="${p.id}"]`);
      return {
        ...p,
        el: section.querySelector(`[data-part="${p.id}"]`),
        chip: section.querySelector(`[data-chip="${p.id}"]`),
        leader,
        leaderPath: leader ? leader.querySelector('path') : null,
      };
    }).filter(p => p.el);

    const isStatic = () => RM.matches || PHONE.matches;
    let near = !('IntersectionObserver' in window);
    let queued = false;

    function progress() {
      const r = section.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(sticky).top) || 0;
      const travel = r.height - sticky.offsetHeight;
      if (travel <= 0) return 1;
      const raw = clamp((top - r.top) / travel);
      return clamp((raw - EXPLODE_DWELL) / (1 - 2 * EXPLODE_DWELL));
    }

    function render(p) {
      for (const part of parts) {
        const t = easeInOut(clamp((p - part.from) / (part.to - part.from)));
        part.el.setAttribute('transform', `translate(${(part.dx * t).toFixed(2)} ${(part.dy * t).toFixed(2)})`);
        if (part.leader) {
          const lt = clamp((t - LEADER_FROM) / (1 - LEADER_FROM));
          // The anchor dot fades in with the line, so it never floats ahead of a part that is still moving.
          part.leader.style.opacity = clamp(lt * 2.5).toFixed(3);
          part.leaderPath.style.strokeDashoffset = String(1 - lt);
        }
        if (part.chip) part.chip.classList.toggle('is-on', t >= CHIP_AT);
      }
      let active = 0;
      EXPLODE_STEPS.forEach((stop, i) => { if (p >= stop) active = i; });
      steps.forEach((s, i) => s.classList.toggle('is-active', i === active));
      if (bar) bar.style.transform = `scaleX(${p.toFixed(3)})`;
    }

    const update = () => { queued = false; render(isStatic() ? 1 : progress()); };
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    const onScroll = () => { if (near && !isStatic()) request(); };

    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', request);
    onChange(RM, request);
    onChange(PHONE, request);
    if (!near) {
      new IntersectionObserver(entries => {
        near = entries[entries.length - 1].isIntersecting;
        if (near) request();
      }, { rootMargin: '25% 0px' }).observe(section);
    }
    update();
  }

  /* ---------- Sound profile: presets, curve and live spectrum ---------- */
  function initEq() {
    const root = document.querySelector('[data-eq]');
    const canvas = root?.querySelector('[data-eq-canvas]');
    const ctx = canvas?.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panel = root.querySelector('[role="tabpanel"]');
    const titleEl = root.querySelector('[data-eq-title]');
    const descEl = root.querySelector('[data-eq-desc]');
    const tagsEl = root.querySelector('[data-eq-tags]');
    const pauseBtn = root.querySelector('[data-eq-pause]');

    let size = fitCanvas(canvas);
    let time = 0, paused = false;
    let gains = PRESETS[0].gains.slice();
    let goal = gains.slice();
    // Deterministic per-bar speeds and phases so the spectrum looks organic but repeatable.
    const seeds = Array.from({ length: EQ_BARS }, (_, i) => ({ a: 0.8 + ((i * 37) % 11) / 10, b: 1.3 + ((i * 53) % 7) / 6, p: i * 1.7, q: i * 0.9 }));

    function gainAt(u) {
      const pos = u * (gains.length - 1);
      const i = Math.min(gains.length - 2, Math.floor(pos));
      const mu = (1 - Math.cos((pos - i) * Math.PI)) / 2;
      return gains[i] * (1 - mu) + gains[i + 1] * mu;
    }

    function draw() {
      const { w, h, d } = size;
      ctx.setTransform(d, 0, 0, d, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const top = h * 0.12, bottom = h * 0.88, mid = h / 2, span = (bottom - top) / 2;
      const yOf = db => mid - (db / EQ_DB_RANGE) * span;

      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(233,228,218,.09)';
      for (const db of [-6, -3, 0, 3, 6]) {
        ctx.setLineDash(db === 0 ? [] : [2, 6]);
        ctx.beginPath(); ctx.moveTo(0, yOf(db)); ctx.lineTo(w, yOf(db)); ctx.stroke();
      }
      ctx.setLineDash([]);

      // spectrum bars, shaped by the curve
      const bw = w / EQ_BARS;
      const barGrad = ctx.createLinearGradient(0, top, 0, h);
      barGrad.addColorStop(0, 'rgba(245,158,11,.75)');
      barGrad.addColorStop(1, 'rgba(217,119,6,.04)');
      ctx.fillStyle = barGrad;
      for (let i = 0; i < EQ_BARS; i++) {
        const u = (i + 0.5) / EQ_BARS;
        const s = seeds[i];
        const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(time * 0.0035 * s.a + s.p)) * (0.6 + 0.4 * Math.sin(time * 0.0021 * s.b + s.q));
        const energy = clamp(0.72 - 0.32 * u + gainAt(u) / 16, 0.08, 1);
        const bh = energy * pulse * (h - top) * 0.85;
        const x = i * bw + bw * 0.2;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, h - bh, bw * 0.6, bh, [3, 3, 0, 0]);
        else ctx.rect(x, h - bh, bw * 0.6, bh);
        ctx.fill();
      }

      // curve with a soft fill toward 0 dB
      ctx.beginPath();
      ctx.moveTo(0, mid);
      for (let x = 0; x <= w; x += 3) ctx.lineTo(x, yOf(gainAt(x / w)));
      ctx.lineTo(w, yOf(gainAt(1)));
      ctx.lineTo(w, mid);
      ctx.closePath();
      ctx.fillStyle = 'rgba(233,228,218,.08)';
      ctx.fill();

      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) { const y = yOf(gainAt(x / w)); x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.lineTo(w, yOf(gainAt(1)));
      ctx.strokeStyle = '#E9E4DA';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = 'rgba(245,158,11,.6)';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.shadowBlur = 0;

      for (let i = 0; i < gains.length; i++) {
        const x = (w * (i + 0.5)) / gains.length;
        const y = yOf(gainAt(x / w));
        ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#0A0A0A'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#F59E0B'; ctx.stroke();
      }
    }

    function settle() { gains = goal.slice(); draw(); }

    const loop = makeLoop(canvas, dt => {
      time += dt;
      const k = 1 - Math.exp(-dt * EQ_EASE);
      for (let i = 0; i < gains.length; i++) gains[i] += (goal[i] - gains[i]) * k;
      draw();
    });

    function select(index, focus) {
      const preset = PRESETS[index];
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
      });
      if (focus) tabs[index].focus();
      panel.setAttribute('aria-labelledby', tabs[index].id);
      titleEl.textContent = T(preset.title);
      descEl.textContent = T(preset.desc);
      tagsEl.replaceChildren(...preset.tags.map(t => { const li = document.createElement('li'); li.textContent = T(t); return li; }));
      goal = preset.gains.slice();
      if (!loop.running) settle();
    }

    tabs.forEach((tab, i) => tab.addEventListener('click', () => select(i, false)));
    root.querySelector('[role="tablist"]').addEventListener('keydown', e => {
      const current = tabs.findIndex(t => t.getAttribute('aria-selected') === 'true');
      let next = null;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (current + 1) % tabs.length;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (current - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      select(next, true);
    });

    pauseBtn?.addEventListener('click', () => {
      paused = !paused;
      loop.setPaused(paused);
      pauseBtn.textContent = T(paused ? 'Resume visualizer' : 'Pause visualizer');
      if (paused) settle();
    });

    observeResize(canvas, () => { size = fitCanvas(canvas); draw(); });
    onChange(RM, () => { if (RM.matches) settle(); });
    draw();
  }

  /* ---------- Battery chart ---------- */
  function initBattery() {
    const root = document.querySelector('[data-battery]');
    if (!root) return;
    const range = root.querySelector('[data-bat-range]');
    const hOut = root.querySelector('[data-bat-h]');
    const onOut = root.querySelector('[data-bat-on]');
    const offOut = root.querySelector('[data-bat-off]');
    const cursor = root.querySelector('[data-bat-cursor]');
    const dotOn = root.querySelector('[data-bat-dot-on]');
    const dotOff = root.querySelector('[data-bat-dot-off]');

    const xOf = h => BATTERY.x0 + (h / BATTERY.hours) * (BATTERY.x1 - BATTERY.x0);
    const yOf = pct => BATTERY.y1 - (pct / 100) * (BATTERY.y1 - BATTERY.y0);
    const left = (h, life) => Math.max(0, Math.round(100 - (h / life) * 100));

    function update() {
      const h = Number(range.value);
      const on = left(h, BATTERY.ancOn);
      const off = left(h, BATTERY.ancOff);
      const x = xOf(h).toFixed(1);
      cursor.setAttribute('x1', x);
      cursor.setAttribute('x2', x);
      dotOn.setAttribute('cx', x); dotOn.setAttribute('cy', yOf(on).toFixed(1));
      dotOff.setAttribute('cx', x); dotOff.setAttribute('cy', yOf(off).toFixed(1));
      hOut.textContent = `${h} h`;
      onOut.textContent = `${on}%`;
      offOut.textContent = `${off}%`;
      range.setAttribute('aria-valuetext', `${h} h`);
      range.style.setProperty('--fill', `${(h / BATTERY.hours) * 100}%`);
    }
    range.addEventListener('input', update);
    update();

    // Draw the lines in once when the chart enters the viewport.
    if ('IntersectionObserver' in window && !RM.matches) {
      root.classList.add('is-armed');
      const io = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting)) { root.classList.add('is-in'); io.disconnect(); }
      }, { threshold: 0.3 });
      io.observe(root.querySelector('.chart'));
    }
  }

  /* ---------- Finishes: swatches repaint every headphone on the page ---------- */
  function initFinishes() {
    const radios = [...document.querySelectorAll('input[data-finish]')];
    const names = document.querySelectorAll('[data-finish-name]');
    const descs = document.querySelectorAll('[data-finish-desc]');
    const rootStyle = document.documentElement.style;

    function apply(id) {
      const finish = FINISHES[id];
      if (!finish) return;
      for (const [prop, value] of Object.entries(finish.vars)) rootStyle.setProperty(prop, value);
      radios.forEach(r => { r.checked = r.value === id; });
      names.forEach(n => { n.textContent = T(finish.name); });
      descs.forEach(n => { n.textContent = T(finish.desc); });
    }
    radios.forEach(r => r.addEventListener('change', () => { if (r.checked) apply(r.value); }));
  }

  /* ---------- Specs: show all ---------- */
  function initSpecs() {
    const btn = document.querySelector('[data-specs-toggle]');
    const more = document.getElementById('specs-more');
    const label = btn?.querySelector('[data-specs-label]');
    if (!btn || !more || !label) return;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      more.hidden = !open;
      label.textContent = T(open ? 'Show fewer specs' : 'Show all specs');
    });
  }

  /* ---------- Reviews carousel ---------- */
  function initReviews() {
    const root = document.querySelector('[data-carousel]');
    const track = root?.querySelector('[data-track]');
    if (!track) return;
    const prev = root.querySelector('[data-prev]');
    const next = root.querySelector('[data-next]');

    const step = () => {
      const card = track.querySelector('li');
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
    };
    const sync = () => {
      const max = track.scrollWidth - track.clientWidth;
      prev.setAttribute('aria-disabled', String(track.scrollLeft <= 4));
      next.setAttribute('aria-disabled', String(track.scrollLeft >= max - 4));
    };
    const go = (btn, dir) => {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      track.scrollBy({ left: dir * step(), behavior: RM.matches ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', () => go(prev, -1));
    next.addEventListener('click', () => go(next, 1));

    let queued = false;
    track.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; sync(); });
    }, { passive: true });
    observeResize(track, sync);
    sync();
  }

  /* ---------- Buy box ---------- */
  function initBuy() {
    const form = document.querySelector('[data-buy]');
    if (!form) return;
    const qtyOut = form.querySelector('[data-qty-val]');
    const totalOut = form.querySelector('[data-total]');
    const minus = form.querySelector('[data-qty="-1"]');
    const plus = form.querySelector('[data-qty="1"]');
    const addBtn = form.querySelector('[data-add]');
    const addLabel = form.querySelector('[data-add-label]');
    const status = form.querySelector('[data-buy-status]');
    const bag = document.querySelector('[data-bag]');
    const bagCount = document.querySelector('[data-bag-count]');
    let qty = QTY_MIN, inBag = 0, busy = false;

    function setQty(n) {
      qty = clamp(n, QTY_MIN, QTY_MAX);
      qtyOut.textContent = String(qty);
      totalOut.textContent = money(PRICE * qty);
      minus.setAttribute('aria-disabled', String(qty <= QTY_MIN));
      plus.setAttribute('aria-disabled', String(qty >= QTY_MAX));
    }
    form.querySelectorAll('[data-qty]').forEach(btn => btn.addEventListener('click', () => {
      if (btn.getAttribute('aria-disabled') !== 'true') setQty(qty + Number(btn.dataset.qty));
    }));

    bag?.addEventListener('animationend', () => bag.classList.remove('is-bump'));

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (busy) return;
      busy = true;
      addBtn.classList.add('is-loading');
      addBtn.setAttribute('aria-busy', 'true');
      addLabel.textContent = T('Adding…');
      setTimeout(() => {
        inBag += qty;
        if (bagCount) { bagCount.textContent = String(inBag); bagCount.hidden = false; }
        bag?.classList.add('is-bump');
        addBtn.classList.remove('is-loading');
        addBtn.classList.add('is-done');
        addBtn.removeAttribute('aria-busy');
        addLabel.textContent = T('Added to bag');
        status.textContent = '';
        status.textContent = T('Added to your bag.');
        setTimeout(() => {
          addBtn.classList.remove('is-done');
          addLabel.textContent = T('Add to bag');
          busy = false;
        }, ADDED_HOLD);
      }, ADD_DELAY);
    });
    setQty(QTY_MIN);
  }

  /* ---------- Newsletter ---------- */
  function initNewsletter() {
    const form = document.querySelector('[data-news]');
    if (!form) return;
    const input = form.querySelector('input[type="email"]');
    const status = form.querySelector('[data-news-status]');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const ok = input.value.trim() !== '' && input.checkValidity();
      status.textContent = T(ok ? 'Thanks. Check your inbox to confirm.' : 'Enter a valid email address.');
      status.classList.toggle('is-error', !ok);
      input.setAttribute('aria-invalid', String(!ok));
      if (ok) form.reset();
      else input.focus();
    });
  }

  initNav();
  initAnc();
  initExplode();
  initEq();
  initBattery();
  initFinishes();
  initSpecs();
  initReviews();
  initBuy();
  initNewsletter();
})();
