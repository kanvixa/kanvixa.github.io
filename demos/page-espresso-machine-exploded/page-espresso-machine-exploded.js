'use strict';

(() => {
  /* ---------- Options ---------- */
  const PRICE = 888;
  const FINISHES = { graphite: 'Graphite', chalk: 'Chalk', ember: 'Ember' };
  const TOAST_MS = 3600;

  const XP_SCROLL_QUERY = '(min-width: 900px) and (min-height: 600px)'; // below this the exploded view uses the step slider
  const PHONE_QUERY = '(max-width: 760px)';                              // sticky buy bar breakpoint, matches the CSS
  const XP_RANGE = [0.06, 0.9];  // share of the pinned scroll that maps to step 0 and step 6
  const XP_LERP = 0.14;          // smoothing per frame toward the target step
  const XP_HOTSPOT_AT = 0.85;    // a part's hotspot appears once it is this far out
  const XP_CASING_FADE = 0.72;   // how much the casing fades as it lifts away
  const XP_FLIP_X = 560;         // hotspots right of this SVG x put their label on the left
  const XP_VIEWBOX = { x: 60, y: -40, w: 900, h: 700 };

  const SHOT_SPEED = 4;          // demo playback speed
  const SHOT_T_MAX = 40;         // seconds on the chart's x axis
  const SHOT_P_MAX = 12;         // bar on the chart's y axis
  const SHOT_DT = 0.1;
  const SHOT_PLOT = { x0: 48, x1: 620, y0: 20, y1: 296 };

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // Exploded view parts, in list order. dx/dy is the travel in SVG units, ax/ay the hotspot anchor when assembled.
  // Travels are chosen so no two exploded parts overlap and no two hotspot labels share a row.
  const PARTS = [
    { key: 'casing', name: 'Brushed steel casing', spec: '1.2 mm 304 stainless · 3 finishes', dx: 0, dy: -170, ax: 410, ay: 250,
      text: 'Folded from a single sheet of 1.2 mm stainless steel with a bead-blasted finish that hides fingerprints. Two bolts at the back release it for servicing.' },
    { key: 'tank', name: '2.5 L water tank', spec: 'BPA-free copolyester · top fill', dx: -190, dy: 60, ax: 304, ay: 320,
      text: 'Lifts straight out of the top for filling, with a level window on the side you can read from across the kitchen. Holds about 40 doubles.' },
    { key: 'pid', name: 'PID controller', spec: '±0.5 °C · 88–96 °C range', dx: 150, dy: -100, ax: 524, ay: 242,
      text: 'Reads the brew boiler ten times a second and trims the element to keep water within half a degree. Set the target from the front display.' },
    { key: 'wand', name: 'Cool-touch steam wand', spec: '2-hole tip · 360° swivel', dx: 170, dy: -70, ax: 698, ay: 330,
      text: 'Double-walled so the outside stays cool enough to touch. The two-hole tip textures 200 ml of milk in about 25 seconds.' },
    { key: 'group', name: '58 mm group head', spec: 'Commercial standard · thermosiphon', dx: 110, dy: 130, ax: 612, ay: 350,
      text: 'Commercial 58 mm standard, heated by a thermosiphon loop from the steam boiler so the metal is as hot as the water passing through it.' },
    { key: 'boilers', name: 'Twin boilers', spec: '0.45 L brew · 1.2 L steam', dx: -50, dy: 30, ax: 400, ay: 445,
      text: 'A 0.45 L brew boiler and a 1.2 L steam boiler, each with its own element. Pull a shot and steam milk at the same time with no waiting.' },
  ];

  const XP_LEADS = {
    scroll: 'Scroll to take Caldrin Duo apart. Select a numbered hotspot or a part in the list to read what it does.',
    step: 'Drag the slider to take Caldrin Duo apart one part at a time. Tap a numbered hotspot or a part in the list to read what it does.',
    static: 'Every part of Caldrin Duo, laid out and labeled. Select a numbered hotspot or a part in the list to read what it does.',
  };

  // Pressure profiles: [seconds, bar] keypoints, linearly interpolated.
  const SHOT_PROFILES = {
    classic: { points: [[0, 0], [1.5, 3], [7, 3], [9, 9], [27, 9], [30, 8.2]], pre: 7, target: 9, yield: 36, temp: 93.5,
      note: '7 s of pre-infusion at 3 bar, then a steady 9 bar extraction. The everyday espresso: 18 g in, 36 g out.' },
    bloom: { points: [[0, 0], [2, 2.5], [15, 2.5], [17.5, 9], [24, 9], [36, 6]], pre: 15, target: 9, yield: 45, temp: 94,
      note: 'A 15 s bloom at 2.5 bar, then 9 bar easing down to 6. Sweeter, clearer light roasts: 18 g in, 45 g out.' },
    turbo: { points: [[0, 0], [1.5, 6], [13, 6], [15, 5]], pre: 0, target: 6, yield: 54, temp: 93,
      note: 'No pre-infusion, a coarser grind and a flat 6 bar for 15 s. Bright and fast: 18 g in, 54 g out.' },
  };

  const FIN_PLANS = {
    0: { months: 0, note: 'One payment of {amount} at checkout. Same free shipping and 60-day trial.' },
    6: { months: 6, note: '{n} payments of {amount}, the first one 30 days after delivery.' },
    12: { months: 12, note: '{n} payments of {amount}, the first one 30 days after delivery.' },
  };

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fill = (tpl, values) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in values ? String(values[k]) : m));
  const decimal = (v, digits = 1) => { const s = v.toFixed(digits); return window.KX_LANG === 'pt' ? s.replace('.', ',') : s; };
  const money = v => '$' + Math.round(v).toLocaleString('en-US');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const onMediaChange = (mq, fn) => (mq.addEventListener ? mq.addEventListener('change', fn) : mq.addListener(fn));
  const hasIO = 'IntersectionObserver' in window;
  const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
  const watch = (el, fn, rootMargin = '0px') => {
    if (!el) return;
    if (!hasIO) { fn(true); return; }
    new IntersectionObserver(entries => entries.forEach(e => fn(e.isIntersecting)), { rootMargin }).observe(el);
  };
  const svgEl = (tag, attrs) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };
  const scrollHandlers = [];
  const escapeHandlers = [];

  /* ---------- Toast ---------- */
  const toastEl = document.querySelector('[data-toast]');
  let toastTimer = 0;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), TOAST_MS);
  }

  /* ---------- Navigation ---------- */
  const nav = document.querySelector('[data-nav]');
  if (nav) {
    const toggle = nav.querySelector('[data-nav-toggle]');
    const setMenu = open => {
      nav.classList.toggle('is-open', open);
      if (!toggle) return;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
    };
    if (toggle) toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
    nav.querySelectorAll('.nav__links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
    escapeHandlers.push(() => {
      if (!nav.classList.contains('is-open')) return false;
      setMenu(false);
      if (toggle) toggle.focus();
      return true;
    });
    scrollHandlers.push(() => nav.classList.toggle('is-scrolled', window.scrollY > 8));
  }

  /* ---------- Finish swatches ---------- */
  const finishInputs = [...document.querySelectorAll('[data-finish-input]')];
  const finishName = document.querySelector('[data-finish-name]');
  let finish = document.documentElement.dataset.finish || 'graphite';
  function setFinish(value) {
    if (!FINISHES[value]) return;
    finish = value;
    document.documentElement.dataset.finish = value;
    finishInputs.forEach(input => { input.checked = input.value === value; });
    if (finishName) finishName.textContent = T(FINISHES[value]);
  }
  finishInputs.forEach(input => input.addEventListener('change', () => { if (input.checked) setFinish(input.value); }));

  /* ---------- Cart ---------- */
  const cart = document.querySelector('[data-cart]');
  const cartCount = document.querySelector('[data-cart-count]');
  let items = 0;
  document.querySelectorAll('[data-add]').forEach(button => button.addEventListener('click', () => {
    items += 1;
    if (cartCount) { cartCount.textContent = String(items); cartCount.hidden = false; }
    if (cart) {
      cart.setAttribute('aria-label', items === 1 ? T('Cart, 1 item') : fill(T('Cart, {n} items'), { n: items }));
      cart.classList.remove('is-bump');
      void cart.offsetWidth; // restart the bump animation
      cart.classList.add('is-bump');
    }
    toast(fill(T('Caldrin Duo in {finish} is in your cart, free grinder included.'), { finish: T(FINISHES[finish]) }));
  }));

  /* ---------- Hero: pause the pour when off screen ---------- */
  const hero = document.querySelector('[data-hero]');
  watch(hero, inView => hero.classList.toggle('is-paused', !inView));

  /* ---------- Exploded view ---------- */
  const xpRoot = document.querySelector('[data-xp]');
  if (xpRoot) initExploded(xpRoot);

  function initExploded(root) {
    const scrollMQ = window.matchMedia(XP_SCROLL_QUERY);
    const groups = PARTS.map(p => root.querySelector(`[data-part="${p.key}"]`));
    const hotspots = PARTS.map((p, i) => root.querySelector(`[data-hs="${i}"]`));
    const listButtons = PARTS.map((p, i) => root.querySelector(`[data-part-btn="${i}"]`));
    const guidesG = root.querySelector('[data-guides]');
    const bar = root.querySelector('[data-xp-bar]');
    const range = root.querySelector('[data-xp-step]');
    const out = root.querySelector('[data-xp-out]');
    const lead = root.querySelector('[data-xp-lead]');
    const detail = root.querySelector('[data-xp-detail]');
    const dNum = root.querySelector('[data-xp-dnum]');
    const dName = root.querySelector('[data-xp-dname]');
    const dSpec = root.querySelector('[data-xp-dspec]');
    const dText = root.querySelector('[data-xp-dtext]');
    const closeBtn = root.querySelector('[data-xp-close]');
    const total = PARTS.length;

    let mode = '';
    let current = 0;
    let target = 0;
    let raf = 0;
    let visible = !hasIO;
    let active = -1;
    let opener = null;
    let shownStep = -1;
    let rangeLockUntil = 0;

    const guides = PARTS.map(p => {
      const g = svgEl('g', { opacity: '0' });
      const path = svgEl('path', { d: `M${p.ax} ${p.ay}` });
      g.append(path, svgEl('circle', { cx: p.ax, cy: p.ay, r: '3' }));
      if (guidesG) guidesG.append(g);
      return { g, path };
    });
    hotspots.forEach((hs, i) => { if (hs) hs.classList.toggle('is-left', PARTS[i].ax + PARTS[i].dx > XP_FLIP_X); });

    function stepLabel(n) {
      if (n <= 0) return T('Fully assembled');
      if (n >= total) return T('All six parts apart');
      return fill(T('{n} of 6 parts out: {part}'), { n, part: T(PARTS[n - 1].name) });
    }
    function showStep(n) {
      shownStep = n;
      const label = stepLabel(n);
      if (out) out.textContent = label;
      if (range) range.setAttribute('aria-valuetext', label);
    }

    function render(s) {
      PARTS.forEach((p, i) => {
        const t = easeInOut(clamp(s - i, 0, 1));
        const x = p.dx * t;
        const y = p.dy * t;
        const g = groups[i];
        if (g) {
          g.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`; // px in SVG = user units
          if (p.key === 'casing') g.style.setProperty('--casing-op', (1 - XP_CASING_FADE * t).toFixed(3));
        }
        const guide = guides[i];
        guide.path.setAttribute('d', `M${p.ax} ${p.ay}L${(p.ax + x).toFixed(1)} ${(p.ay + y).toFixed(1)}`);
        guide.g.setAttribute('opacity', t > 0.02 ? '1' : '0');
        const isOut = t >= XP_HOTSPOT_AT;
        const hs = hotspots[i];
        if (hs) {
          if (hs.hidden === isOut) hs.hidden = !isOut;
          hs.style.left = `${((p.ax + x - XP_VIEWBOX.x) / XP_VIEWBOX.w) * 100}%`;
          hs.style.top = `${((p.ay + y - XP_VIEWBOX.y) / XP_VIEWBOX.h) * 100}%`;
        }
        if (listButtons[i]) listButtons[i].classList.toggle('is-out', isOut);
      });
      if (bar) bar.style.transform = `scaleX(${(s / total).toFixed(4)})`;
      if (mode === 'scroll') {
        const step = clamp(Math.round(s), 0, total);
        if (step !== shownStep && performance.now() > rangeLockUntil) {
          if (range) range.value = String(step);
          showStep(step);
        }
      }
    }

    function tick() {
      raf = 0;
      const d = target - current;
      if (Math.abs(d) < 0.001) { current = target; render(current); return; }
      current += d * XP_LERP;
      render(current);
      if (visible && !document.hidden) raf = requestAnimationFrame(tick);
    }
    function kick() {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(tick);
    }

    function scrollTarget() {
      const r = root.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      if (span <= 0) return 0;
      const p = clamp(-r.top / span, 0, 1);
      return total * clamp((p - XP_RANGE[0]) / (XP_RANGE[1] - XP_RANGE[0]), 0, 1);
    }

    function setMode() {
      const next = reduceMQ.matches ? 'static' : scrollMQ.matches ? 'scroll' : 'step';
      if (next === mode) return;
      mode = next;
      root.classList.toggle('xp--scroll', mode === 'scroll');
      root.classList.toggle('xp--step', mode === 'step');
      root.classList.toggle('xp--static', mode === 'static');
      if (lead) lead.textContent = T(XP_LEADS[mode]);
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (mode === 'static') target = total;
      else if (mode === 'scroll') target = scrollTarget();
      else target = range ? Number(range.value) : 0;
      current = target;
      shownStep = -1;
      render(current);
      showStep(clamp(Math.round(current), 0, total));
    }

    function openPart(i, from) {
      if (active === i) { closePart(); return; }
      active = i;
      opener = from || null;
      const p = PARTS[i];
      if (dNum) dNum.textContent = fill(T('Part {n} of 6'), { n: i + 1 });
      if (dName) dName.textContent = T(p.name);
      if (dSpec) dSpec.textContent = T(p.spec);
      if (dText) dText.textContent = T(p.text);
      if (detail) detail.hidden = false;
      [...hotspots, ...listButtons].forEach(el => {
        if (!el) return;
        const idx = Number(el.dataset.hs ?? el.dataset.partBtn);
        el.setAttribute('aria-expanded', String(idx === i));
      });
      groups.forEach((g, idx) => {
        if (!g) return;
        g.classList.toggle('is-active', idx === i);
        g.classList.toggle('is-dim', idx !== i);
      });
      // In step mode make sure the chosen part is out, so its hotspot and guide are visible.
      if (mode === 'step' && range && Number(range.value) < i + 1) {
        range.value = String(i + 1);
        target = i + 1;
        showStep(i + 1);
        kick();
      }
    }
    function closePart(returnFocus = false) {
      if (active < 0) return;
      const last = active;
      active = -1;
      if (detail) detail.hidden = true;
      [...hotspots, ...listButtons].forEach(el => el && el.setAttribute('aria-expanded', 'false'));
      groups.forEach(g => g && g.classList.remove('is-active', 'is-dim'));
      if (returnFocus) {
        const back = opener && !opener.hidden ? opener : listButtons[last];
        if (back) back.focus();
      }
      opener = null;
    }

    hotspots.forEach((hs, i) => hs && hs.addEventListener('click', () => openPart(i, hs)));
    listButtons.forEach((btn, i) => btn && btn.addEventListener('click', () => openPart(i, btn)));
    if (closeBtn) closeBtn.addEventListener('click', () => closePart(true));
    escapeHandlers.unshift(() => {
      if (active < 0) return false;
      closePart(true);
      return true;
    });

    if (range) range.addEventListener('input', () => {
      const v = Number(range.value);
      showStep(v);
      if (mode === 'scroll') {
        rangeLockUntil = performance.now() + 900;
        const span = root.offsetHeight - window.innerHeight;
        const p = XP_RANGE[0] + (v / total) * (XP_RANGE[1] - XP_RANGE[0]);
        const top = window.scrollY + root.getBoundingClientRect().top + p * span;
        window.scrollTo({ top, behavior: 'smooth' });
      } else if (mode === 'step') {
        target = v;
        kick();
      }
    });

    scrollHandlers.push(() => {
      if (mode !== 'scroll' || !visible) return;
      target = scrollTarget();
      kick();
    });
    window.addEventListener('resize', () => {
      if (mode === 'scroll') { target = scrollTarget(); kick(); }
    }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
    watch(root, inView => {
      visible = inView;
      if (!inView) { if (raf) { cancelAnimationFrame(raf); raf = 0; } return; }
      if (mode === 'scroll') target = scrollTarget();
      kick();
    }, '120px');

    onMediaChange(scrollMQ, setMode);
    onMediaChange(reduceMQ, setMode);
    setMode();
  }

  /* ---------- Shot timer ---------- */
  const shotRoot = document.querySelector('[data-shot]');
  if (shotRoot) initShot(shotRoot);

  function initShot(root) {
    const $ = s => root.querySelector(s);
    const gridG = $('[data-shot-grid]');
    const band = $('[data-shot-band]');
    const pre = $('[data-shot-pre]');
    const preLabel = $('.shot__pre-label');
    const preview = $('[data-shot-preview]');
    const line = $('[data-shot-line]');
    const dot = $('[data-shot-dot]');
    const status = $('[data-shot-status]');
    const note = $('[data-shot-note]');
    const btn = $('[data-shot-pull]');
    const reads = {};
    root.querySelectorAll('[data-read]').forEach(el => { reads[el.dataset.read] = el; });
    const radios = [...root.querySelectorAll('input[name="profile"]')];
    const { x0, x1, y0, y1 } = SHOT_PLOT;
    const X = t => x0 + (t / SHOT_T_MAX) * (x1 - x0);
    const Y = p => y1 - (p / SHOT_P_MAX) * (y1 - y0);

    const pressureAt = (pts, t) => {
      if (t <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) {
        const [t1, p1] = pts[i];
        if (t <= t1) { const [t0, p0] = pts[i - 1]; return p0 + ((p1 - p0) * (t - t0)) / (t1 - t0); }
      }
      return pts[pts.length - 1][1];
    };

    // Cumulative yield: flow grows with pressure above a threshold, normalized to the profile's target yield.
    Object.values(SHOT_PROFILES).forEach(prof => {
      prof.end = prof.points[prof.points.length - 1][0];
      const table = [0];
      let acc = 0;
      for (let t = SHOT_DT; t <= prof.end + 1e-6; t += SHOT_DT) {
        acc += Math.max(0, pressureAt(prof.points, t) - (t < prof.pre ? 2 : 1)) * SHOT_DT;
        table.push(acc);
      }
      prof.flow = table.map(v => (v / acc) * prof.yield);
    });
    const yieldAt = (prof, t) => prof.flow[clamp(Math.round(t / SHOT_DT), 0, prof.flow.length - 1)];
    const pathTo = (prof, t) => {
      const pts = [];
      for (let s = 0; s < t; s += 0.2) pts.push(`${X(s).toFixed(1)} ${Y(pressureAt(prof.points, s)).toFixed(1)}`);
      pts.push(`${X(t).toFixed(1)} ${Y(pressureAt(prof.points, t)).toFixed(1)}`);
      return 'M' + pts.join('L');
    };

    // Grid and axis labels, drawn once.
    if (gridG) {
      [0, 3, 6, 9, 12].forEach(p => {
        gridG.append(svgEl('line', { class: 'shot__gl', x1: x0, x2: x1, y1: Y(p), y2: Y(p) }));
        const label = svgEl('text', { class: 'shot__gt', x: x0 - 8, y: Y(p) + 4, 'text-anchor': 'end' });
        label.textContent = String(p);
        gridG.append(label);
      });
      const unit = svgEl('text', { class: 'shot__gt', x: x0 - 8, y: 10, 'text-anchor': 'end' });
      unit.textContent = 'bar';
      gridG.append(unit);
      [0, 10, 20, 30, 40].forEach(t => {
        gridG.append(svgEl('line', { class: 'shot__gl', x1: X(t), x2: X(t), y1: y0, y2: y1 }));
        const label = svgEl('text', { class: 'shot__gt', x: X(t), y: y1 + 20, 'text-anchor': 'middle' });
        label.textContent = `${t} s`;
        gridG.append(label);
      });
    }

    let profile = SHOT_PROFILES.classic;
    let running = false;
    let elapsed = 0;
    let last = 0;
    let raf = 0;
    let visible = !hasIO;
    let phase = '';

    const setStatus = text => { if (status && status.textContent !== text) status.textContent = text; };
    const setBtn = key => { if (btn) btn.textContent = T(key); };

    function drawAt(t) {
      const p = pressureAt(profile.points, t);
      if (line) line.setAttribute('d', pathTo(profile, t));
      if (dot) { dot.setAttribute('cx', X(t).toFixed(1)); dot.setAttribute('cy', Y(p).toFixed(1)); }
      if (reads.time) reads.time.textContent = `${decimal(t)} s`;
      if (reads.pressure) reads.pressure.textContent = `${decimal(p)} bar`;
      if (reads.yield) reads.yield.textContent = `${decimal(yieldAt(profile, t))} g`;
      if (reads.temp) reads.temp.textContent = `${decimal(profile.temp + (t > 0 ? Math.sin(t * 1.3) * 0.15 : 0))} °C`;
    }

    function applyProfile() {
      if (preview) preview.setAttribute('d', pathTo(profile, profile.end));
      if (pre) pre.setAttribute('width', (X(profile.pre) - x0).toFixed(1));
      if (preLabel) preLabel.setAttribute('visibility', profile.pre > 0 ? 'visible' : 'hidden');
      if (band) {
        band.setAttribute('x', x0);
        band.setAttribute('width', x1 - x0);
        band.setAttribute('y', Y(profile.target + 0.5));
        band.setAttribute('height', (Y(profile.target - 0.5) - Y(profile.target + 0.5)).toFixed(1));
      }
      if (note) note.textContent = T(profile.note);
    }

    function reset() {
      stop(false);
      elapsed = 0;
      phase = '';
      drawAt(0);
      setBtn('Pull a shot');
      setStatus(T('Ready. Lock in the portafilter and pull.'));
    }

    function finish() {
      running = false;
      elapsed = profile.end;
      drawAt(profile.end);
      setBtn('Pull again');
      setStatus(fill(T('Shot done: {y} g in {t} s.'), { y: decimal(profile.yield, 0), t: decimal(profile.end, 0) }));
    }

    function stop(announce) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (!running) return;
      running = false;
      if (announce) {
        setBtn('Pull again');
        setStatus(fill(T('Stopped at {t} s.'), { t: decimal(elapsed) }));
      }
    }

    function frame(ts) {
      raf = 0;
      if (!running) return;
      const dt = Math.min(0.05, Math.max(0, (ts - last) / 1000));
      last = ts;
      elapsed += dt * SHOT_SPEED;
      if (elapsed >= profile.end) { finish(); return; }
      drawAt(elapsed);
      const nextPhase = elapsed < profile.pre ? 'pre' : 'extract';
      if (nextPhase !== phase) {
        phase = nextPhase;
        setStatus(T(phase === 'pre' ? 'Pre-infusing at low pressure…' : 'Extracting…'));
      }
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function resume() {
      if (running && !raf && visible && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    }

    function start() {
      elapsed = 0;
      phase = '';
      if (reduceMQ.matches) { running = false; finish(); return; } // no playback: show the finished graph
      running = true;
      setBtn('Stop shot');
      resume();
    }

    if (btn) btn.addEventListener('click', () => { if (running) stop(true); else start(); });
    radios.forEach(r => r.addEventListener('change', () => {
      if (!r.checked || !SHOT_PROFILES[r.value]) return;
      profile = SHOT_PROFILES[r.value];
      applyProfile();
      reset();
    }));
    watch(root, inView => {
      visible = inView;
      if (!inView && raf) { cancelAnimationFrame(raf); raf = 0; }
      else resume();
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) resume(); });

    const checked = radios.find(r => r.checked);
    if (checked && SHOT_PROFILES[checked.value]) profile = SHOT_PROFILES[checked.value];
    applyProfile();
    drawAt(0);
  }

  /* ---------- Comparison switches ---------- */
  document.querySelectorAll('[data-switch]').forEach(sw => {
    const table = document.getElementById(sw.getAttribute('aria-controls'));
    const cls = sw.dataset.switch;
    if (!table || !cls) return;
    const sync = () => table.classList.toggle(cls, sw.getAttribute('aria-checked') === 'true');
    sw.addEventListener('click', () => {
      sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true'));
      sync();
    });
    sync();
  });

  /* ---------- Review filter ---------- */
  const hist = document.querySelector('[data-hist]');
  if (hist) {
    const rows = [...hist.querySelectorAll('[data-rating]')];
    const cards = [...document.querySelectorAll('[data-rcards] [data-rating]')];
    const empty = document.querySelector('[data-reviews-empty]');
    const reset = document.querySelector('[data-reviews-reset]');
    const status = document.querySelector('[data-reviews-status]');
    let rating = null;

    const apply = () => {
      let shown = 0;
      rows.forEach(row => row.setAttribute('aria-pressed', String(row.dataset.rating === rating)));
      cards.forEach(card => {
        const show = rating === null || card.dataset.rating === rating;
        card.hidden = !show;
        if (show) shown += 1;
      });
      if (empty) empty.hidden = shown > 0;
      if (reset) reset.hidden = rating === null;
      if (!status) return;
      if (rating === null) { status.textContent = T('Showing all reviews.'); return; }
      const row = rows.find(r => r.dataset.rating === rating);
      const label = row ? row.querySelector('.hist__k').textContent : rating;
      const count = shown === 1 ? T('1 review shown') : fill(T('{n} reviews shown'), { n: shown });
      status.textContent = fill(T('{label}: {count}.'), { label, count });
    };

    rows.forEach(row => row.addEventListener('click', () => {
      rating = rating === row.dataset.rating ? null : row.dataset.rating;
      apply();
    }));
    if (reset) reset.addEventListener('click', () => {
      rating = null;
      apply();
      if (rows[0]) rows[0].focus();
    });
  }

  /* ---------- Financing ---------- */
  const finance = document.querySelector('[data-finance]');
  if (finance) {
    const radios = [...finance.querySelectorAll('input[name="plan"]')];
    const today = finance.querySelector('[data-fin="today"]');
    const monthly = finance.querySelector('[data-fin="monthly"]');
    const totalEl = finance.querySelector('[data-fin="total"]');
    const sched = finance.querySelector('[data-fin-sched]');
    const note = finance.querySelector('[data-fin-note]');

    const update = key => {
      const plan = FIN_PLANS[key];
      if (!plan) return;
      const per = plan.months ? PRICE / plan.months : 0;
      if (today) today.textContent = plan.months ? money(0) : money(PRICE);
      if (monthly) monthly.textContent = plan.months ? money(per) : '—';
      if (totalEl) totalEl.textContent = money(PRICE);
      if (note) note.textContent = fill(T(plan.note), { n: plan.months, amount: money(plan.months ? per : PRICE) });
      if (sched) {
        const bars = Math.max(1, plan.months);
        sched.style.setProperty('--n', String(bars));
        sched.replaceChildren(...Array.from({ length: bars }, (_, i) => {
          const bar = document.createElement('i');
          bar.style.setProperty('--i', String(i));
          return bar;
        }));
      }
    };
    radios.forEach(r => r.addEventListener('change', () => { if (r.checked) update(r.value); }));
    const checked = radios.find(r => r.checked);
    update(checked ? checked.value : '12');

    const rate = finance.querySelector('[data-rate]');
    if (rate) rate.addEventListener('click', () => toast(T('This demo runs no credit check. Real buyers get a decision in about 30 seconds.')));
  }

  /* ---------- Sticky buy bar (phones) ---------- */
  // Appears only after the hero's buy controls have scrolled up out of view, and hides again over the final call to action.
  const buybar = document.querySelector('[data-buybar]');
  if (buybar) {
    const phoneMQ = window.matchMedia(PHONE_QUERY);
    const heroBuy = document.querySelector('.hero__buy');
    const finalEl = document.querySelector('[data-final]');
    let heroPassed = false;
    let finalIn = false;
    const sync = () => {
      const on = phoneMQ.matches && heroPassed && !finalIn;
      buybar.classList.toggle('is-on', on);
      if (on) buybar.removeAttribute('inert');
      else buybar.setAttribute('inert', '');
    };
    if (hasIO) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(e => {
          if (e.target === heroBuy) heroPassed = !e.isIntersecting && e.boundingClientRect.top < 0;
          else if (e.target === finalEl) finalIn = e.isIntersecting;
        });
        sync();
      });
      if (heroBuy) io.observe(heroBuy);
      if (finalEl) io.observe(finalEl);
    } else {
      heroPassed = true;
    }
    onMediaChange(phoneMQ, sync);
    sync();
  }

  /* ---------- Global listeners ---------- */
  let scrollQueued = false;
  window.addEventListener('scroll', () => {
    if (scrollQueued) return;
    scrollQueued = true;
    requestAnimationFrame(() => { scrollQueued = false; scrollHandlers.forEach(fn => fn()); });
  }, { passive: true });
  scrollHandlers.forEach(fn => fn());

  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    for (const handler of escapeHandlers) if (handler()) break;
  });
})();
