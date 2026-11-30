'use strict';

(() => {
  /* ---------- Options ---------- */
  const SIZE_MIN = 7;
  const SIZE_MAX = 13;
  const SIZE_STEP = 0.5;
  const DEFAULT_SIZE = 9;
  const SOLD_OUT = { standard: [12.5], wide: [7, 13], xwide: [7, 7.5, 12.5, 13] };
  const MIXED_TRAIL_PACE = 345;           // s/km: on mixed terrain, slower easy runs tip toward the Trail model
  const TOAST_MS = 2800;
  const STRIDE_MS = 1900;                 // length of "Play one stride"
  const SPRING_STRIKE = { k: 170, c: 26 }; // close to critical damping: an ease-out glide with no overshoot
  const SPRING_FOAM = { k: 320, c: 14 };   // underdamped: cells overshoot slightly as they spring back
  const STATE_RANGE = [0.06, 0.94];       // data-state 0..1 maps onto the heel-strike and toe-off presets
  const REVEAL_MARGIN = '0px 0px -40px 0px'; // reveal blocks as soon as they clear the bottom 40 px of the viewport

  /* Cross-section geometry, in units of the 800 x 350 viewBox of #xsFig */
  const SOLE = { x0: 40, x1: 760, ground: 304, topHeel: 122, topFore: 169, rocker: 0.7, toeRise: 44, heelBevel: 8, outsole: 10 };
  const STRIKE_X = [76, 716];
  const TOE_TAPER_X = 560;
  const COLS = 36;
  const ROWS = 5;
  const PLATE_ROW = 2;                    // the plate sits above this many rows of foam
  const PLATE_GAP = 7;
  const CELL_GAP = 1.6;
  const STACK_HEEL = 38;
  const STACK_FORE = 30;
  const PX_PER_MM = (SOLE.ground - SOLE.topHeel) / STACK_HEEL;
  const COMP_MAX = 0.3;                   // peak compression as a share of the local stack
  const FLEX_MAX = 14;                    // plate flex at toe-off, degrees
  const LC = { x0: 16, x1: 304, base: 104, h: 80 };
  const COLOR_REST = { fill: [239, 252, 248], stroke: [127, 224, 203] };
  const COLOR_LOAD = { fill: [207, 221, 255], stroke: [46, 107, 255] };

  const COLORWAYS = { glacier: 'Glacier', ember: 'Ember', midnight: 'Midnight' };
  const WIDTHS = { standard: 'Standard', wide: 'Wide', xwide: 'Extra wide' };
  const WIDTHS_LONG = { standard: 'Standard width', wide: 'Wide (2E)', xwide: 'Extra wide (4E)' };
  const SPECS = { road: ['248 g', '38/30 mm', 'Road rubber'], trail: ['276 g', '36/28 mm', '4 mm lugs', 'Rock-guard film'] };

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const tpl = (key, vars) => T(key).replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const nf = (v, d = 1) => Number(v).toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
  const sizeLabel = v => nf(v, v % 1 ? 1 : 0);
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const gauss = (x, m, s) => Math.exp(-(((x - m) / s) ** 2));
  const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  const hasIO = 'IntersectionObserver' in window;

  const reduceMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduced = !!(reduceMQ && reduceMQ.matches);
  const reducedHandlers = [];
  if (reduceMQ) {
    const onChange = () => { reduced = reduceMQ.matches; reducedHandlers.forEach(fn => fn()); };
    if (reduceMQ.addEventListener) reduceMQ.addEventListener('change', onChange);
    else if (reduceMQ.addListener) reduceMQ.addListener(onChange);
  }
  const scrollToEl = el => { if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); };

  /* ---------- Shared state ---------- */
  const state = { colorway: 'glacier', width: 'standard', size: DEFAULT_SIZE, cart: 0 };
  const sizeAvailable = () => state.size != null && !SOLD_OUT[state.width].includes(state.size);

  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), TOAST_MS);
  }

  const cartCount = $('#cartCount');
  function addToCart(qty, msg) {
    state.cart += qty;
    cartCount.textContent = String(state.cart);
    cartCount.classList.remove('is-bump');
    void cartCount.offsetWidth;
    cartCount.classList.add('is-bump');
    toast(msg);
  }

  function addMain(trail) {
    if (!sizeAvailable()) { toast(T('Pick an available size first.')); scrollToEl($('#fitPicker')); return; }
    const key = trail ? 'Added to cart: Plumacell 3 Trail, {color}, US M {size}' : 'Added to cart: Plumacell 3, {color}, US M {size}';
    addToCart(1, tpl(key, { color: T(COLORWAYS[state.colorway]), size: sizeLabel(state.size) }));
  }

  function pairMix() {
    const a = ($('input[name="pairA"]:checked') || {}).value || 'glacier';
    const b = ($('input[name="pairB"]:checked') || {}).value || 'ember';
    return `${T(COLORWAYS[a])} + ${T(COLORWAYS[b])}`;
  }

  function refreshSummaries() {
    const ok = sizeAvailable();
    const size = sizeLabel(state.size);
    const color = T(COLORWAYS[state.colorway]);
    setText($('#fitSummary'), ok
      ? tpl('US M {size} · {width} · In stock, ships in 24 hours', { size, width: T(WIDTHS_LONG[state.width]) })
      : tpl('{width} · Pick a size', { width: T(WIDTHS_LONG[state.width]) }));
    $('#fitWarn').hidden = ok;
    setText($('#buybarMeta'), ok
      ? tpl('{color} · US M {size} · {width}', { color, size, width: T(WIDTHS[state.width]) })
      : tpl('{color} · Pick a size', { color }));
    setText($('#bundleSize'), ok ? tpl('US M {size}, {width}', { size, width: T(WIDTHS_LONG[state.width]) }) : T('the size you pick above'));
    setText($('#bundleMix'), pairMix());
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = $('#nav'), toggle = $('#navToggle'), links = $('#navLinks');
    const close = () => { links.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); };
    toggle.addEventListener('click', () => {
      const open = !links.classList.contains('is-open');
      links.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });
    links.addEventListener('click', e => { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && links.classList.contains('is-open')) { close(); toggle.focus(); }
    });
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    $('#cartBtn').addEventListener('click', () => {
      const n = state.cart;
      toast(n === 0 ? T('Your cart is empty.') : n === 1 ? T('Your cart has 1 item.') : tpl('Your cart has {n} items.', { n }));
    });
  }

  /* ---------- Colorway ---------- */
  function initColorway() {
    const heroShoe = $('.hero__shoe');
    const name = $('#cwName');
    $$('input[name="colorway"]').forEach(input => input.addEventListener('change', () => {
      if (!input.checked) return;
      state.colorway = input.value;
      document.body.dataset.colorway = input.value;
      name.textContent = T(COLORWAYS[input.value]);
      if (heroShoe && !reduced) {
        heroShoe.classList.remove('is-swap');
        void heroShoe.getBoundingClientRect();
        heroShoe.classList.add('is-swap');
      }
      refreshSummaries();
    }));
    ['#heroBuy', '#ctaBuy', '#buybarAdd'].forEach(sel => { const b = $(sel); if (b) b.addEventListener('click', () => addMain(false)); });
  }

  /* ---------- Ranges ---------- */
  function paintRange(r) {
    const min = +r.min || 0, max = +r.max || 100;
    r.style.setProperty('--p', `${((+r.value - min) / (max - min)) * 100}%`);
  }
  function initRanges() {
    $$('.range').forEach(r => { paintRange(r); r.addEventListener('input', () => paintRange(r)); });
  }

  /* ---------- Cross-section model ---------- */
  const loadRaw = s => (0.35 + 0.55 * gauss(s, 0.08, 0.08) + 0.6 * gauss(s, 0.82, 0.12)) * (1 - 0.85 * smooth(0.94, 1, s));
  let LOAD_NORM = 0;
  for (let i = 0; i <= 200; i++) LOAD_NORM = Math.max(LOAD_NORM, loadRaw(i / 200));
  const loadAt = s => loadRaw(s) / LOAD_NORM;
  const stackAt = s => STACK_HEEL - (STACK_HEEL - STACK_FORE) * smooth(0.15, 0.75, s);
  const compAt = s => loadAt(s) * COMP_MAX * stackAt(s);
  const flexAt = s => FLEX_MAX * smooth(0.5, 0.9, s) * (1 - 0.6 * smooth(0.96, 1, s));
  const strikeX = s => lerp(STRIKE_X[0], STRIKE_X[1], s);
  const spreadAt = s => 46 + 70 * gauss(s, 0.45, 0.2); // the load spreads wider when the foot is flat
  const phaseAt = s => (s < 0.18 ? 'Heel strike' : s < 0.38 ? 'Loading' : s < 0.66 ? 'Midstance' : s < 0.86 ? 'Push-off' : 'Toe-off');

  const ROCKER_X = lerp(SOLE.x0, SOLE.x1, SOLE.rocker);
  function bottomY(x) {
    let y = SOLE.ground;
    if (x > ROCKER_X) { const t = (x - ROCKER_X) / (SOLE.x1 - ROCKER_X); y -= SOLE.toeRise * t * t; }
    const bevelEnd = SOLE.x0 + 30;
    if (x < bevelEnd) { const t = (bevelEnd - x) / 30; y -= SOLE.heelBevel * t * t; }
    return y;
  }
  function topY(x) {
    if (x <= TOE_TAPER_X) return lerp(SOLE.topHeel, SOLE.topFore, smooth(150, TOE_TAPER_X, x));
    const t = (x - TOE_TAPER_X) / (SOLE.x1 - TOE_TAPER_X);
    return bottomY(x) - (SOLE.ground - SOLE.topFore) * (1 - 0.42 * t ** 1.4);
  }
  const COL_W = (SOLE.x1 - SOLE.x0) / COLS;
  const GEO = Array.from({ length: COLS }, (_, i) => {
    const cx = SOLE.x0 + (i + 0.5) * COL_W;
    const bot = bottomY(cx) - SOLE.outsole;
    const top = topY(cx);
    return { cx, bot, top, rest: bot - top };
  });
  const f1 = v => v.toFixed(1);

  const BODY_BOTTOM = (() => {
    let d = '';
    for (let x = SOLE.x1; x >= SOLE.x0; x -= 20) d += `L${f1(x)} ${f1(bottomY(x) - SOLE.outsole)}`;
    return d;
  })();
  const SOLE_PATH = (() => {
    let top = '', bottom = '';
    for (let x = SOLE.x0; x <= SOLE.x1; x += 20) top += `${top ? 'L' : 'M'}${f1(x)} ${f1(bottomY(x) - SOLE.outsole)}`;
    for (let x = SOLE.x1; x >= SOLE.x0; x -= 20) bottom += `L${f1(x)} ${f1(bottomY(x))}`;
    return `${top}${bottom}Z`;
  })();

  function compTargets(s, out) {
    const x = strikeX(s), sd = spreadAt(s), depthPx = compAt(s) * PX_PER_MM;
    for (let i = 0; i < COLS; i++) out[i] = Math.min(GEO[i].rest * 0.34, depthPx * gauss(GEO[i].cx, x, sd));
    return out;
  }

  const SVGNS = 'http://www.w3.org/2000/svg';
  function mk(tag, attrs, parent) {
    const el = document.createElementNS(SVGNS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    parent.appendChild(el);
    return el;
  }
  function buildFig(group) {
    const body = mk('path', { class: 'xs-body' }, group);
    const cellsG = mk('g', { class: 'xs-cells' }, group);
    const cells = [];
    for (let i = 0; i < COLS; i++) {
      const col = [];
      for (let r = 0; r < ROWS; r++) col.push(mk('rect', { class: 'xs-cell' }, cellsG));
      cells.push(col);
    }
    const plate = mk('path', { class: 'xs-plate' }, group);
    mk('path', { class: 'xs-sole', d: SOLE_PATH }, group);
    return { body, cells, plate };
  }
  const mixRGB = (a, b, t) => `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;

  function renderFig(fig, comps) {
    let top = '';
    const plate = [];
    for (let i = 0; i < COLS; i++) {
      const g = GEO[i], c = comps[i];
      const colTop = g.top + c;
      const rowH = (g.bot - colTop - PLATE_GAP) / ROWS;
      const squash = c / g.rest;
      const q = clamp(squash / 0.22, 0, 1);
      const w = COL_W - CELL_GAP * 2 + Math.max(0, squash) * 8; // squashed cells bulge sideways
      const fill = mixRGB(COLOR_REST.fill, COLOR_LOAD.fill, q);
      const stroke = mixRGB(COLOR_REST.stroke, COLOR_LOAD.stroke, q);
      const rx = f1(Math.min(4, rowH / 3));
      for (let r = 0; r < ROWS; r++) {
        const yBottom = g.bot - r * rowH - (r >= PLATE_ROW ? PLATE_GAP : 0);
        const rect = fig.cells[i][r];
        rect.setAttribute('x', f1(g.cx - w / 2));
        rect.setAttribute('y', f1(yBottom - rowH + CELL_GAP));
        rect.setAttribute('width', f1(w));
        rect.setAttribute('height', f1(Math.max(0, rowH - CELL_GAP * 2)));
        rect.setAttribute('rx', rx);
        rect.setAttribute('fill', fill);
        rect.setAttribute('stroke', stroke);
      }
      plate.push([g.cx, g.bot - PLATE_ROW * rowH - PLATE_GAP / 2]);
      top += `L${f1(g.cx)} ${f1(colTop)}`;
    }
    const tl = SOLE.topHeel + comps[0], bl = bottomY(SOLE.x0) - SOLE.outsole;
    const tr = topY(SOLE.x1) + comps[COLS - 1], br = bottomY(SOLE.x1) - SOLE.outsole;
    fig.body.setAttribute('d',
      `M${SOLE.x0} ${f1(bl)}Q${SOLE.x0 - 10} ${f1(bl)} ${SOLE.x0 - 10} ${f1((tl + bl) / 2)}Q${SOLE.x0 - 10} ${f1(tl)} ${SOLE.x0} ${f1(tl)}` +
      `${top}L${SOLE.x1} ${f1(tr)}Q${SOLE.x1 + 10} ${f1(tr)} ${SOLE.x1 + 10} ${f1((tr + br) / 2)}Q${SOLE.x1 + 10} ${f1(br)} ${SOLE.x1} ${f1(br)}${BODY_BOTTOM}Z`);
    let pd = `M${SOLE.x0 + 8} ${f1(plate[0][1])}`;
    plate.forEach(p => { pd += `L${f1(p[0])} ${f1(p[1])}`; });
    pd += `L${SOLE.x1 - 14} ${f1(plate[COLS - 1][1])}`;
    fig.plate.setAttribute('d', pd);
  }

  function surfaceAt(x, comps) {
    const i = clamp(Math.floor((x - SOLE.x0) / COL_W), 0, COLS - 1);
    return topY(x) + comps[i];
  }

  function initCrossSection() {
    const fig = $('#xsFig');
    if (!fig) return;
    const main = buildFig(fig.querySelector('[data-fig]'));
    const glow = $('#xsGlow'), arrow = $('#xsArrow'), head = $('#xsHead'), loadLbl = $('#xsLoadLbl');
    const slider = $('#strike'), strikeNum = $('#strikeNum'), phaseEl = $('#xsPhase'), playBtn = $('#xsPlay');
    const presets = $$('.preset');
    const ro = { stack: $('#roStack'), comp: $('#roComp'), compBar: $('#roCompBar'), compPct: $('#roCompPct'), flex: $('#roFlex') };
    const lcDot = $('#lcDot');

    // Load curve, drawn once
    let d = '';
    for (let i = 0; i <= 80; i++) {
      const s = i / 80;
      d += `${i ? 'L' : 'M'}${f1(lerp(LC.x0, LC.x1, s))} ${f1(LC.base - loadAt(s) * LC.h)}`;
    }
    $('#lcLine').setAttribute('d', d);
    $('#lcArea').setAttribute('d', `${d}L${LC.x1} ${LC.base}L${LC.x0} ${LC.base}Z`);

    const st = {
      s: +slider.value / 100, v: 0, target: +slider.value / 100,
      comps: new Float32Array(COLS), vels: new Float32Array(COLS), tgt: new Float32Array(COLS),
      raf: 0, last: 0, onScreen: true, play: null,
    };

    function renderMain() {
      renderFig(main, st.comps);
      const s = st.s, x = strikeX(s), L = loadAt(s);
      const surf = surfaceAt(x, st.comps);
      arrow.setAttribute('x1', f1(x));
      arrow.setAttribute('x2', f1(x));
      arrow.setAttribute('y2', f1(surf - 16));
      arrow.style.opacity = f1(0.45 + 0.55 * L);
      head.setAttribute('d', `M${f1(x - 9)} ${f1(surf - 26)}L${f1(x)} ${f1(surf - 10)}L${f1(x + 9)} ${f1(surf - 26)}Z`);
      loadLbl.setAttribute('x', f1(x));
      glow.setAttribute('cx', f1(x));
      glow.setAttribute('cy', f1(surf));
      glow.setAttribute('rx', f1(spreadAt(s) * 1.1));
      glow.style.opacity = (0.2 + 0.8 * L).toFixed(2);
      const stack = stackAt(s), comp = compAt(s), pct = (comp / stack) * 100;
      setText(ro.stack, nf(stack));
      setText(ro.comp, nf(comp));
      setText(ro.compPct, nf(pct, 0));
      ro.compBar.style.width = `${clamp(pct / (COMP_MAX * 100), 0, 1) * 100}%`;
      setText(ro.flex, nf(flexAt(s)));
      lcDot.setAttribute('cx', f1(lerp(LC.x0, LC.x1, s)));
      lcDot.setAttribute('cy', f1(LC.base - L * LC.h));
      setText(phaseEl, T(phaseAt(s)));
    }

    function syncSlider() {
      const v = +slider.value;
      paintRange(slider);
      setText(strikeNum, String(v));
      slider.setAttribute('aria-valuetext', tpl('{phase}, {n}% of stride', { phase: T(phaseAt(v / 100)), n: v }));
      presets.forEach(b => b.classList.toggle('is-current', Math.abs(+b.dataset.strike - v) <= 6));
    }

    function snap() {
      st.s = st.target; st.v = 0;
      compTargets(st.s, st.comps);
      st.vels.fill(0);
      renderMain();
    }

    function stop() { if (st.raf) cancelAnimationFrame(st.raf); st.raf = 0; }

    function step(now) {
      st.raf = 0;
      const dt = clamp((now - st.last) / 1000, 0, 0.05);
      st.last = now;
      if (st.play) {
        const p = clamp((now - st.play.t0) / STRIDE_MS, 0, 1);
        st.target = p;
        slider.value = String(Math.round(p * 100));
        syncSlider();
        if (p >= 1) stopPlay();
      }
      const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
      for (let k = 0; k < n; k++) {
        const a = SPRING_STRIKE.k * (st.target - st.s) - SPRING_STRIKE.c * st.v;
        st.v += a * h;
        st.s += st.v * h;
      }
      compTargets(st.s, st.tgt);
      let moving = Math.abs(st.target - st.s) > 1e-4 || Math.abs(st.v) > 1e-3;
      for (let i = 0; i < COLS; i++) {
        let c = st.comps[i], vel = st.vels[i];
        const t = st.tgt[i];
        for (let k = 0; k < n; k++) {
          vel += (SPRING_FOAM.k * (t - c) - SPRING_FOAM.c * vel) * h;
          c += vel * h;
        }
        st.comps[i] = Math.max(-3, c);
        st.vels[i] = vel;
        if (Math.abs(t - c) > 0.02 || Math.abs(vel) > 0.05) moving = true;
      }
      if (!moving && !st.play) { snap(); return; }
      renderMain();
      if (st.onScreen && !document.hidden) st.raf = requestAnimationFrame(step);
    }

    function kick() {
      if (reduced) { snap(); return; }
      if (st.raf || !st.onScreen || document.hidden) return;
      st.last = performance.now();
      st.raf = requestAnimationFrame(step);
    }

    // The label is the button's last text node; the CSS swaps the play icon for a stop square while playing
    function setPlaying(on) {
      playBtn.classList.toggle('is-playing', on);
      if (playBtn.lastChild && playBtn.lastChild.nodeType === 3) playBtn.lastChild.nodeValue = T(on ? 'Stop' : 'Play one stride');
    }
    function stopPlay() { st.play = null; setPlaying(false); }
    function startPlay() {
      if (reduced) return;
      st.play = { t0: performance.now() };
      st.target = 0;
      slider.value = '0';
      syncSlider();
      setPlaying(true);
      kick();
    }

    slider.addEventListener('input', () => {
      if (st.play) stopPlay();
      st.target = +slider.value / 100;
      syncSlider();
      kick();
    });
    presets.forEach(b => b.addEventListener('click', () => {
      if (st.play) stopPlay();
      slider.value = b.dataset.strike;
      st.target = +slider.value / 100;
      syncSlider();
      kick();
    }));
    playBtn.addEventListener('click', () => (st.play ? stopPlay() : startPlay()));

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { stop(); if (st.play) stopPlay(); } else kick();
    });
    if (hasIO) {
      new IntersectionObserver(entries => {
        st.onScreen = entries[entries.length - 1].isIntersecting;
        if (st.onScreen) kick(); else { stop(); if (st.play) stopPlay(); }
      }, { threshold: 0 }).observe(fig);
    }
    reducedHandlers.push(() => { if (reduced) { stop(); if (st.play) stopPlay(); snap(); } });

    compTargets(st.s, st.comps);
    syncSlider();
    renderMain();

    // Three static compression states (shown with reduced motion)
    $$('.xsec__states [data-fig]').forEach(g => {
      const figState = buildFig(g);
      const s = lerp(STATE_RANGE[0], STATE_RANGE[1], clamp(+g.dataset.state || 0, 0, 1));
      const comps = compTargets(s, new Float32Array(COLS));
      renderFig(figState, comps);
      const x = strikeX(s), surf = surfaceAt(x, comps);
      mk('path', { class: 'xs-head', d: `M${f1(x - 10)} ${f1(surf - 24)}L${f1(x)} ${f1(surf - 6)}L${f1(x + 10)} ${f1(surf - 24)}Z` }, g);
      const out = g.closest('figure').querySelector('[data-state-out]');
      const cm = compAt(s);
      out.textContent = tpl('{c} mm compression, {p}% of stack', { c: nf(cm), p: nf((cm / stackAt(s)) * 100, 0) });
    });
  }

  /* ---------- Upper tabs ---------- */
  function initUpper() {
    const tabs = $$('#upperTabs [role="tab"]');
    const spots = $$('.hotspot');
    function select(tab, focus) {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      spots.forEach(s => s.classList.toggle('is-active', s.dataset.part === tab.dataset.part));
      if (focus) tab.focus();
    }
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', e => {
        const len = tabs.length;
        let j = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % len;
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + len) % len;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = len - 1;
        if (j !== null) { e.preventDefault(); select(tabs[j], true); }
      });
    });
    spots.forEach(s => s.addEventListener('click', () => {
      const t = tabs.find(x => x.dataset.part === s.dataset.part);
      if (t) select(t);
    }));
  }

  /* ---------- Terrain and pace ---------- */
  const fmtPace = sec => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
  function initTerrain() {
    const form = $('#terrainForm'), pace = $('#pace'), rec = $('#rec'), compare = $('#compare');
    let lastPick = null, trailPick = false;
    function update() {
      const terrain = ($('input[name="terrain"]:checked', form) || {}).value || 'road';
      const sec = +pace.value;
      const t = (sec - 210) / 270;
      let road, trail;
      if (terrain === 'road') { road = 98 - 6 * t; trail = 36 + 8 * t; }
      else if (terrain === 'trail') { road = 34 + 4 * t; trail = 97 - 3 * t; }
      else { const k = 30 / 270; road = 65 - k * (sec - MIXED_TRAIL_PACE); trail = 65 + k * (sec - MIXED_TRAIL_PACE); }
      trailPick = trail > road;
      const pick = trailPick ? 'trail' : 'road';
      const paceKm = fmtPace(sec);
      setText($('#paceKm'), paceKm);
      setText($('#paceMi'), fmtPace(sec * 1.609344));
      rec.classList.toggle('rec--trail', trailPick);
      setText($('#recName'), trailPick ? 'Plumacell 3 Trail' : 'Plumacell 3');
      $('#recLugs').setAttribute('visibility', trailPick ? 'visible' : 'hidden');
      $('#barRoad').style.width = `${Math.round(road)}%`;
      $('#barTrail').style.width = `${Math.round(trail)}%`;
      setText($('#pctRoad'), `${Math.round(road)}%`);
      setText($('#pctTrail'), `${Math.round(trail)}%`);
      $$('.rec__bar', rec).forEach(b => b.classList.toggle('is-pick', b.dataset.model === pick));
      if (compare) {
        compare.dataset.pick = pick;
        $$('[data-col]', compare).forEach(c => c.classList.toggle('is-pick', c.dataset.col === pick));
      }
      const specs = $('#recSpecs');
      specs.textContent = '';
      SPECS[pick].forEach(s => { const li = document.createElement('li'); li.textContent = T(s); specs.appendChild(li); });
      let why;
      if (terrain === 'trail') why = T("Roots, rocks and mud call for 4 mm lugs and a rock-guard film at any pace.");
      else if (terrain === 'road') why = tpl('Smooth pavement gets the most from 38 mm of foam and the 70% rocker. At {pace} per kilometer this is your everyday shoe.', { pace: paceKm });
      else if (trailPick) why = tpl('At {pace} per kilometer you spend more time on loose ground, where the 4 mm lugs and rock-guard film earn their keep.', { pace: paceKm });
      else why = tpl('At {pace} per kilometer you move over packed gravel quickly, and the road outsole grips fine on firm paths.', { pace: paceKm });
      setText($('#recWhy'), why);
      setText($('#recBuy'), T(trailPick ? 'Add to cart · $158' : 'Add to cart · $148'));
      if (lastPick !== null && lastPick !== trailPick) {
        setText($('#recLive'), tpl('Recommended: {name}', { name: trailPick ? 'Plumacell 3 Trail' : 'Plumacell 3' }));
        const shoe = $('.rec__shoe .shoe');
        if (shoe && !reduced) { shoe.style.animation = 'none'; void shoe.getBoundingClientRect(); shoe.style.animation = ''; }
      }
      lastPick = trailPick;
    }
    form.addEventListener('input', update);
    form.addEventListener('change', update);
    form.addEventListener('submit', e => e.preventDefault());
    $('#recBuy').addEventListener('click', () => addMain(trailPick));
    update();
  }

  /* ---------- Size picker and fit finder ---------- */
  function initFit() {
    const grid = $('#sizeGrid'), picker = $('#fitPicker');
    const sizes = [];
    for (let v = SIZE_MIN; v <= SIZE_MAX + 1e-9; v += SIZE_STEP) sizes.push(Math.round(v * 2) / 2);
    const items = sizes.map(v => {
      const label = document.createElement('label');
      label.className = 'size';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'size';
      input.value = String(v);
      const n = document.createElement('span');
      n.className = 'size__n';
      n.textContent = sizeLabel(v);
      const out = document.createElement('span');
      out.className = 'sr-only';
      out.textContent = `, ${T('sold out')}`;
      label.append(input, n, out);
      grid.appendChild(label);
      return { v, label, input, out };
    });

    function render() {
      const soldOut = SOLD_OUT[state.width];
      items.forEach(it => {
        const isOut = soldOut.includes(it.v);
        it.label.classList.toggle('is-out', isOut);
        it.input.disabled = isOut;
        it.out.hidden = !isOut;
        it.input.checked = !isOut && it.v === state.size;
      });
      refreshSummaries();
    }

    $$('input[name="width"]').forEach(r => r.addEventListener('change', () => { if (r.checked) { state.width = r.value; render(); } }));
    grid.addEventListener('change', e => { if (e.target.name === 'size') { state.size = +e.target.value; render(); } });
    $('#fitAdd').addEventListener('click', () => {
      if (!sizeAvailable()) {
        $('#fitWarn').hidden = false;
        const first = items.find(it => !it.input.disabled);
        if (first) first.input.focus();
        return;
      }
      addMain(false);
    });

    // Fit finder
    const footLen = $('#footLen'), swell = $('#swell');
    function calc() {
      const cm = +footLen.value;
      const raw = 3 * (cm / 2.54) - 22;            // Brannock-style length to US men's size
      const base = Math.round(raw * 2) / 2;
      const want = base + (swell.checked ? 0.5 : 0);
      const feel = ($('input[name="feel"]:checked') || {}).value || 'average';
      return { cm, base: clamp(base, SIZE_MIN, SIZE_MAX), size: clamp(want, SIZE_MIN, SIZE_MAX), low: want < SIZE_MIN, high: want > SIZE_MAX, width: feel === 'average' ? 'standard' : feel };
    }
    function show() {
      const r = calc();
      setText($('#footVal'), nf(r.cm));
      setText($('#finderV'), tpl('US M {size} · {width}', { size: sizeLabel(r.size), width: T(WIDTHS[r.width]) }));
      let note;
      if (r.low) note = T('Below our smallest size, so a 7 is the closest fit.');
      else if (r.high) note = T('Above our largest size, so a 13 is the closest fit.');
      else if (swell.checked) note = tpl('A {len} cm foot measures a {base}. We added half a size for swelling on long runs.', { len: nf(r.cm), base: sizeLabel(r.base) });
      else note = tpl('A {len} cm foot measures a {base}. Snug enough for tempo days.', { len: nf(r.cm), base: sizeLabel(r.base) });
      if (SOLD_OUT[r.width].includes(r.size)) note += ` ${T('That size is sold out in this width right now.')}`;
      setText($('#finderNote'), note);
    }
    [footLen, swell, ...$$('input[name="feel"]')].forEach(el => el.addEventListener(el === footLen ? 'input' : 'change', show));
    $('#finderApply').addEventListener('click', () => {
      const r = calc();
      state.width = r.width;
      state.size = r.size;
      const w = $(`input[name="width"][value="${r.width}"]`);
      if (w) w.checked = true;
      render();
      toast(tpl('Fit applied: US M {size}, {width}', { size: sizeLabel(r.size), width: T(WIDTHS[r.width]) }));
      scrollToEl(picker);
      if (!reduced) { picker.classList.remove('is-flash'); void picker.offsetWidth; picker.classList.add('is-flash'); }
    });

    render();
    show();
  }

  /* ---------- Reviews ---------- */
  function starsEl(value) {
    const wrap = document.createElement('span');
    wrap.className = 'stars';
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', tpl('{n} out of 5 stars', { n: nf(value, value % 1 ? 1 : 0) }));
    const row = '<svg viewBox="0 0 20 20" aria-hidden="true"><use href="#star"/></svg>'.repeat(5);
    wrap.innerHTML = `<span class="stars__base">${row}</span><span class="stars__fill" style="width:${(value / 5) * 100}%">${row}</span>`;
    return wrap;
  }
  function initReviews() {
    const reviews = $$('#reviewList .review');
    const filters = $$('.filters .filter');
    reviews.forEach(r => { const slot = $('[data-stars]', r); if (slot) slot.replaceWith(starsEl(+r.dataset.rating)); });
    filters.forEach(f => {
      const key = f.dataset.filter;
      const n = key === 'all' ? reviews.length : reviews.filter(r => r.dataset.distance === key).length;
      setText($('.filter__n', f), String(n));
    });
    function apply(key, animate) {
      const shown = reviews.filter(r => key === 'all' || r.dataset.distance === key);
      reviews.forEach(r => { r.hidden = !shown.includes(r); r.classList.remove('is-enter'); });
      if (animate && !reduced) shown.forEach((r, i) => { r.style.setProperty('--i', i); void r.offsetWidth; r.classList.add('is-enter'); });
      filters.forEach(f => f.setAttribute('aria-pressed', String(f.dataset.filter === key)));
      const avg = shown.reduce((sum, r) => sum + +r.dataset.rating, 0) / Math.max(1, shown.length);
      setText($('#rsumAvg'), nf(avg));
      const starsSlot = $('#rsumStars');
      starsSlot.textContent = '';
      starsSlot.appendChild(starsEl(Math.round(avg * 10) / 10));
      setText($('#rsumCount'), String(shown.length));
      const counts = [0, 0, 0, 0, 0, 0];
      shown.forEach(r => { counts[+r.dataset.rating] += 1; });
      const max = Math.max(1, ...counts);
      for (let s = 1; s <= 5; s++) {
        $(`#rsumDist [data-bar="${s}"]`).style.width = `${(counts[s] / max) * 100}%`;
        setText($(`#rsumDist [data-count="${s}"]`), String(counts[s]));
      }
    }
    filters.forEach(f => f.addEventListener('click', () => apply(f.dataset.filter, true)));
    apply('all', false);
  }

  /* ---------- Bundle ---------- */
  function initBundle() {
    [['pairA', '#pairAShoe'], ['pairB', '#pairBShoe']].forEach(([name, sel]) => {
      const shoe = $(sel);
      $$(`input[name="${name}"]`).forEach(r => r.addEventListener('change', () => {
        if (!r.checked) return;
        shoe.dataset.colorway = r.value;
        refreshSummaries();
      }));
    });
    $('#bundleAdd').addEventListener('click', () => {
      if (!sizeAvailable()) { toast(T('Pick an available size first.')); scrollToEl($('#fitPicker')); return; }
      addToCart(2, tpl('Added 2 pairs to cart: {mix}, US M {size}', { mix: pairMix(), size: sizeLabel(state.size) }));
    });
  }

  /* ---------- Newsletter ---------- */
  function initNews() {
    const form = $('#newsForm'), input = $('#newsEmail'), msg = $('#newsMsg');
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim())) {
        msg.textContent = T('Enter a valid email address.');
        msg.classList.add('is-error');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      msg.classList.remove('is-error');
      msg.textContent = T("You're in. The first plan lands next week.");
      form.reset();
    });
  }

  /* ---------- Sticky buy bar (phones) ---------- */
  function initBuybar() {
    const bar = $('#buybar'), heroBuy = $('#heroBuy'), final = $('#final');
    if ('inert' in bar) bar.inert = true;
    if (!hasIO) return;
    // The hero button counts as "seen" while it is still below the fold; the final CTA hides the bar once it appears.
    let heroSeen = true, finalSeen = false;
    const sync = () => {
      const show = !heroSeen && !finalSeen;
      bar.classList.toggle('is-visible', show);
      if ('inert' in bar) bar.inert = !show;
    };
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.target === heroBuy) heroSeen = e.isIntersecting || e.boundingClientRect.top > window.innerHeight;
        else finalSeen = e.isIntersecting;
      });
      sync();
    }, { threshold: 0 });
    io.observe(heroBuy);
    io.observe(final);
  }

  /* ---------- Reveal and off-screen pausing ---------- */
  function initReveal() {
    const els = $$('.reveal');
    els.forEach(el => { if (el.getBoundingClientRect().top < window.innerHeight) el.classList.add('is-in'); });
    document.documentElement.classList.add('js');
    if (!hasIO) { els.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { rootMargin: REVEAL_MARGIN, threshold: 0 });
    els.forEach(el => { if (!el.classList.contains('is-in')) io.observe(el); });

    const pauseIO = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('is-off', !e.isIntersecting)), { threshold: 0 });
    $$('.hero, .xsec, .upper').forEach(el => pauseIO.observe(el));
  }

  initReveal();
  initNav();
  initColorway();
  initRanges();
  initCrossSection();
  initUpper();
  initTerrain();
  initFit();
  initReviews();
  initBundle();
  initNews();
  initBuybar();
  refreshSummaries();
})();
