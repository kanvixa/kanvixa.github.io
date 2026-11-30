'use strict';

/* Nimbrae landing page: drawn bottles with a scroll-tilted liquid surface, skin quiz,
   routine builder, ingredient glossary, hydration chart, review filters and bundle offer. */
(() => {
  /* ---------- Options ---------- */
  const BRAND_WORD = 'nimbrae';    // wordmark printed on the drawn bottle labels
  const MAX_TILT = 8;              // degrees, strongest tilt of the liquid surface
  const TILT_PER_PX = 0.2;         // degrees of tilt per pixel scrolled in one frame
  const SPRING_K = 0.09;           // how fast the liquid follows the scroll
  const SPRING_DAMP = 0.8;         // lower values settle faster, higher values slosh longer
  const WAVE_LEN = 40;             // wavelength of the surface ripple, in SVG units
  const WAVE_AMP = 2.2;            // ripple height, in SVG units
  const WAVE_DRIFT_PER_PX = 0.3;   // sideways ripple travel per pixel scrolled
  const NAV_SCROLLED_AT = 8;       // px of scroll before the nav gets its shadow
  const REVEAL_MARGIN = '0px 0px -4% 0px';
  const TOAST_MS = 3200;
  const CHART_TWEEN_MS = 900;
  const CHART_COMPACT_BELOW = 520; // chart container width that switches to the compact layout
  const QTY_MAX = 9;
  const SUBSCRIBE_OFF = 0.1;
  const CURRENCY = '$';

  /* ---------- Helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fmt = (s, vars) => T(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const locale = () => (window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US');
  const num = n => n.toLocaleString(locale());
  const money = n => CURRENCY + n;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduceMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const rm = () => !!(reduceMQ && reduceMQ.matches);
  const hasIO = 'IntersectionObserver' in window;
  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  function mix(hex, toward, t) {
    const a = parseInt(hex.slice(1), 16);
    const b = toward === 'white' ? 0xFFFFFF : 0x2E2A27;
    return '#' + [16, 8, 0].map(sh => {
      const x = (a >> sh) & 255, y = (b >> sh) & 255;
      return Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
    }).join('');
  }

  /* ---------- Catalog ---------- */
  const PRODUCTS = {
    cleanser: { name: 'Cloud Cleanser', shape: 'toner', tint: '#CFE2DC', price: 24, sec: 60, note: 'Gel-to-milk wash that never leaves skin tight' },
    toner:    { name: 'Mist Toner', shape: 'toner', tint: '#A3C4BC', price: 26, sec: 20, note: 'Polyglutamic acid and panthenol mist' },
    dew:      { name: 'Dew Serum', shape: 'dew', tint: '#E7B8A6', price: 38, sec: 30, note: '3% polyglutamic acid, three hyaluronic weights' },
    clear:    { name: 'Clear Serum', shape: 'dew', tint: '#A9CFC3', price: 36, sec: 30, note: '5% niacinamide with zinc PCA' },
    calm:     { name: 'Calm Serum', shape: 'dew', tint: '#C9D9AE', price: 36, sec: 30, note: 'Centella and ceramides for reactive skin' },
    renew:    { name: 'Night Renew', shape: 'dew', tint: '#E9A27A', price: 44, sec: 30, note: '0.05% retinal in squalane' },
    cream:    { name: 'Cloud Cream', shape: 'cream', tint: '#F6E7C8', price: 30, sec: 30, note: 'Ceramides 3:1:1 with squalane' },
    spf:      { name: 'Veil SPF 50', shape: 'toner', tint: '#F0CF95', price: 32, sec: 30, note: 'Sheer mineral-hybrid SPF 50, no white cast' },
  };
  const productName = key => T(PRODUCTS[key].name);

  /* ---------- Bottles drawn in SVG ---------- */
  const ridges = (xs, y1, y2) => xs.map(x => `<path d="M${x} ${y1}V${y2}" stroke="#fff" stroke-opacity=".14" stroke-width="2"/>`).join('');

  const SHAPES = {
    dew: {
      vb: '0 0 100 200', level: 112, bottom: 192, weight: 1,
      body: 'M26 80H74Q86 80 86 94V180Q86 196 70 196H30Q14 196 14 180V94Q14 80 26 80Z',
      inner: 'M27 84H73Q82 84 82 96V179Q82 192 69 192H31Q18 192 18 179V96Q18 84 27 84Z',
      inside: '<rect x="46" y="70" width="8" height="98" rx="4" fill="#fff" fill-opacity=".42" stroke="#fff" stroke-opacity=".75"/><path d="M46.5 166 50 178l3.5-12Z" fill="#fff" fill-opacity=".55"/>',
      shine: '<rect x="21" y="92" width="5" height="78" rx="2.5" fill="#fff" fill-opacity=".7"/>',
      top: tint => `<rect x="38" y="66" width="24" height="16" rx="3" fill="#fff" fill-opacity=".45" stroke="#fff" stroke-opacity=".85"/>
        <path d="M37 46V24C37 6 63 6 63 24V46Z" fill="${mix(tint, 'ink', .55)}"/>
        <path d="M43 40V25c0-8 3-11 7-12" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
        <rect x="31" y="44" width="38" height="26" rx="6" fill="#2E2A27"/>${ridges([42, 48, 54, 60], 49, 65)}
        <rect x="34" y="47" width="3" height="20" rx="1.5" fill="#fff" fill-opacity=".22"/>`,
      label: { x: 26, y: 132, w: 48, h: 38, ty: 151, fs: 11, bar: 158 },
    },
    toner: {
      vb: '0 0 100 200', level: 98, bottom: 192, weight: .85,
      body: 'M32 60H68Q84 64 84 82V182Q84 196 70 196H30Q16 196 16 182V82Q16 64 32 60Z',
      inner: 'M33 64H67Q80 68 80 83V181Q80 192 69 192H31Q20 192 20 181V83Q20 68 33 64Z',
      inside: '<rect x="48.5" y="60" width="3" height="126" rx="1.5" fill="#fff" fill-opacity=".55"/>',
      shine: '<rect x="22" y="88" width="5" height="84" rx="2.5" fill="#fff" fill-opacity=".7"/>',
      top: tint => `<rect x="58" y="19" width="24" height="8" rx="4" fill="${mix(tint, 'ink', .5)}"/>
        <rect x="36" y="12" width="28" height="26" rx="8" fill="${mix(tint, 'ink', .5)}"/>
        <rect x="40" y="15" width="16" height="3" rx="1.5" fill="#fff" fill-opacity=".3"/>
        <rect x="33" y="34" width="34" height="28" rx="6" fill="#2E2A27"/>${ridges([42, 48, 54, 60], 39, 57)}
        <rect x="36" y="37" width="3" height="22" rx="1.5" fill="#fff" fill-opacity=".22"/>`,
      label: { x: 24, y: 124, w: 52, h: 46, ty: 146, fs: 12, bar: 155 },
    },
    cream: {
      vb: '0 0 100 100', level: 58, bottom: 90, weight: .45,
      body: 'M14 42H86V80Q86 94 72 94H28Q14 94 14 80Z',
      inner: 'M18 45H82V79Q82 90 71 90H29Q18 90 18 79Z',
      inside: '',
      shine: '<rect x="19" y="48" width="4" height="34" rx="2" fill="#fff" fill-opacity=".7"/>',
      top: () => `<rect x="8" y="16" width="84" height="28" rx="9" fill="#2E2A27"/>
        <rect x="10" y="38" width="80" height="6" rx="3" fill="#463E3A"/>
        <rect x="16" y="20" width="68" height="4" rx="2" fill="#fff" fill-opacity=".2"/>${ridges([22, 32, 42, 52, 62, 72], 28, 36)}`,
      label: { x: 28, y: 62, w: 44, h: 20, ty: 75.5, fs: 9.5, bar: 0 },
    },
  };

  function wavePath(level) {
    let d = `M-80 ${level}`;
    for (let x = -80; x < 180; x += WAVE_LEN) d += ` q${WAVE_LEN / 4} ${-WAVE_AMP} ${WAVE_LEN / 2} 0 t${WAVE_LEN / 2} 0`;
    return d;
  }

  function bottleSVG(key, uid) {
    const p = PRODUCTS[key], s = SHAPES[p.shape], L = s.label, w = wavePath(s.level);
    return `<svg viewBox="${s.vb}" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="${uid}-glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".35" stop-color="#fff" stop-opacity=".16"/><stop offset=".8" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></linearGradient>
        <linearGradient id="${uid}-liq" gradientUnits="userSpaceOnUse" x1="0" y1="${s.level - 4}" x2="0" y2="${s.bottom}"><stop offset="0" stop-color="${mix(p.tint, 'white', .25)}"/><stop offset="1" stop-color="${mix(p.tint, 'ink', .15)}"/></linearGradient>
        <clipPath id="${uid}-clip"><path d="${s.inner}"/></clipPath>
      </defs>
      <path d="${s.body}" fill="${mix(p.tint, 'white', .75)}" fill-opacity=".55"/>
      <g clip-path="url(#${uid}-clip)"><g data-liq><g data-wave>
        <path d="${w} V${s.level + 300} H-80 Z" fill="url(#${uid}-liq)"/>
        <path d="${w}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="1.6"/>
      </g></g></g>
      ${s.inside}
      <path d="${s.body}" fill="url(#${uid}-glass)" stroke="#fff" stroke-opacity=".85" stroke-width="1.5"/>
      ${s.shine}
      ${s.top(p.tint)}
      <rect x="${L.x}" y="${L.y}" width="${L.w}" height="${L.h}" rx="6" fill="#fff" fill-opacity=".82"/>
      <text x="50" y="${L.ty}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-style="italic" font-size="${L.fs}" fill="#2E2A27">${BRAND_WORD}</text>
      ${L.bar ? `<rect x="38" y="${L.bar}" width="24" height="3" rx="1.5" fill="${mix(p.tint, 'ink', .2)}"/>` : ''}
    </svg>`;
  }

  /* ---------- Liquid tilt: a damped spring driven by scroll speed ---------- */
  const bottles = new Map();
  let uidCount = 0, rafId = 0, lastY = window.scrollY, angle = 0, angVel = 0, drift = 0;

  const bottleIO = hasIO ? new IntersectionObserver(entries => entries.forEach(e => {
    const b = bottles.get(e.target);
    if (!b) return;
    b.visible = e.isIntersecting;
    if (b.visible) applyBottle(b);
  }), { rootMargin: '80px' }) : null;

  function applyBottle(b) {
    if (!b.liq) return;
    const a = rm() ? 0 : angle * b.weight;
    const off = ((drift % WAVE_LEN) + WAVE_LEN) % WAVE_LEN;
    b.liq.setAttribute('transform', `rotate(${a.toFixed(2)} 50 ${b.level})`);
    b.wave.setAttribute('transform', `translate(${(-off).toFixed(2)} 0)`);
  }

  function mountBottle(host, key) {
    const s = SHAPES[PRODUCTS[key].shape];
    host.innerHTML = bottleSVG(key, 'dl' + (++uidCount));
    let b = bottles.get(host);
    if (!b) {
      b = { visible: !bottleIO };
      bottles.set(host, b);
      if (bottleIO) bottleIO.observe(host);
    }
    b.liq = host.querySelector('[data-liq]');
    b.wave = host.querySelector('[data-wave]');
    b.level = s.level;
    b.weight = s.weight;
    applyBottle(b);
  }

  function tick() {
    rafId = 0;
    const y = window.scrollY, dy = y - lastY;
    lastY = y;
    const target = clamp(-dy * TILT_PER_PX, -MAX_TILT, MAX_TILT);
    angVel = (angVel + (target - angle) * SPRING_K) * SPRING_DAMP;
    angle += angVel;
    drift += dy * WAVE_DRIFT_PER_PX;
    const settled = dy === 0 && Math.abs(angle) < .02 && Math.abs(angVel) < .02;
    if (settled) { angle = 0; angVel = 0; }
    bottles.forEach(b => { if (b.visible) applyBottle(b); });
    if (!settled) rafId = requestAnimationFrame(tick);
  }
  function kickLiquid() { if (!rafId && !document.hidden && !rm()) rafId = requestAnimationFrame(tick); }
  function stopLiquid() { if (rafId) cancelAnimationFrame(rafId); rafId = 0; }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopLiquid();
    else { lastY = window.scrollY; kickLiquid(); }
  });
  if (reduceMQ && typeof reduceMQ.addEventListener === 'function') {
    reduceMQ.addEventListener('change', () => {
      stopLiquid(); angle = 0; angVel = 0; lastY = window.scrollY;
      bottles.forEach(applyBottle);
    });
  }

  $$('[data-bottle]').forEach(el => mountBottle(el, el.dataset.bottle));

  // The hero float is a CSS animation; pause it while the hero is off screen.
  const trio = $('.trio');
  if (trio && hasIO) {
    new IntersectionObserver(([e]) => {
      $$('.trio__float', trio).forEach(f => { f.style.animationPlayState = e.isIntersecting ? 'running' : 'paused'; });
    }).observe(trio);
  }

  /* ---------- Toast and bag ---------- */
  const toastEl = $('[data-toast]');
  let toastTimer = 0;
  function toast(msg) {
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), TOAST_MS);
  }

  const bag = $('[data-bag]'), bagCount = $('[data-bag-count]');
  let bagItems = 0;
  function addToBag(n) {
    bagItems += n;
    bagCount.textContent = String(bagItems);
    bag.setAttribute('aria-label', bagItems === 1 ? T('Bag, 1 item') : fmt('Bag, {n} items', { n: bagItems }));
    if (!rm()) restart(bag, 'is-bump');
  }
  bag.addEventListener('click', () => toast(bagItems ? fmt('Bag, {n} items', { n: bagItems }) : T('Bag, 0 items')));

  /* ---------- Navigation ---------- */
  const nav = $('[data-nav]'), navToggle = $('[data-nav-toggle]');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
  }
  navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $$('.nav__links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
  });
  document.addEventListener('click', e => {
    if (nav.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false);
  });
  window.addEventListener('resize', () => { if (window.innerWidth > 960 && nav.classList.contains('is-open')) setMenu(false); });

  function onScroll() {
    nav.classList.toggle('is-scrolled', window.scrollY > NAV_SCROLLED_AT);
    kickLiquid();
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Scroll reveal (skipped in reduced motion) ---------- */
  if (!rm() && hasIO) {
    // Once the fade ends, drop .is-in so the element's own transitions (shadows, hovers) apply again.
    const settle = ev => {
      const el = ev.currentTarget;
      if (ev.target !== el || ev.propertyName !== 'opacity') return;
      el.classList.remove('is-in');
      el.removeEventListener('transitionend', settle);
    };
    const revealIO = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target;
      el.addEventListener('transitionend', settle);
      el.classList.add('is-in');
      el.classList.remove('is-pending');
      revealIO.unobserve(el);
    }), { rootMargin: REVEAL_MARGIN, threshold: 0 });
    $$('[data-reveal]').forEach(el => { el.classList.add('is-pending'); revealIO.observe(el); });
  }

  /* ---------- Routine builder ---------- */
  const STEPS = {
    am: [
      { id: 'cleanse', kicker: 'Cleanse', product: 'cleanser' },
      { id: 'tone', kicker: 'Tone', product: 'toner' },
      { id: 'treat', kicker: 'Treat', options: ['dew', 'clear', 'calm'] },
      { id: 'moisturize', kicker: 'Moisturize', product: 'cream' },
      { id: 'protect', kicker: 'Protect', product: 'spf' },
    ],
    pm: [
      { id: 'cleanse', kicker: 'Cleanse', product: 'cleanser' },
      { id: 'tone', kicker: 'Tone', product: 'toner' },
      { id: 'treat', kicker: 'Treat', options: ['dew', 'clear', 'calm', 'renew'] },
      { id: 'moisturize', kicker: 'Moisturize', product: 'cream' },
    ],
  };
  const onMap = (time, ids) => Object.fromEntries(STEPS[time].map(s => [s.id, ids ? ids.includes(s.id) : true]));
  const DEFAULT_ROUTINE = { am: { on: onMap('am'), treat: 'dew' }, pm: { on: onMap('pm'), treat: 'renew' } };
  const cloneRoutine = r => ({ am: { on: { ...r.am.on }, treat: r.am.treat }, pm: { on: { ...r.pm.on }, treat: r.pm.treat } });

  let state = cloneRoutine(DEFAULT_ROUTINE);
  const stepRefs = { am: [], pm: [] };
  const productOf = (time, step) => (step.options ? state[time].treat : step.product);

  function buildStep(time, step) {
    const timeLabel = T(time === 'am' ? 'Morning' : 'Evening');
    const li = document.createElement('li');
    li.className = 'step';
    li.dataset.step = step.id;

    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'switch';
    sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-label', fmt('{time}: include the {step} step', { time: timeLabel, step: T(step.kicker) }));
    sw.innerHTML = '<span class="switch__knob"></span>';

    const bottle = document.createElement('div');
    bottle.className = 'step__bottle';
    bottle.setAttribute('aria-hidden', 'true');

    const info = document.createElement('div');
    info.className = 'step__info';
    const kicker = document.createElement('span');
    kicker.className = 'step__kicker';
    kicker.textContent = T(step.kicker);
    info.append(kicker);

    let name = null, select = null;
    if (step.options) {
      const wrap = document.createElement('span');
      wrap.className = 'select';
      select = document.createElement('select');
      select.setAttribute('aria-label', fmt('{time}: choose your treat serum', { time: timeLabel }));
      step.options.forEach(k => select.add(new Option(productName(k), k)));
      select.addEventListener('change', () => { state[time].treat = select.value; refreshStep(time, ref); refreshSummary(); });
      wrap.append(select);
      info.append(wrap);
    } else {
      name = document.createElement('span');
      name.className = 'step__name';
      info.append(name);
    }
    const note = document.createElement('span');
    note.className = 'step__note';
    info.append(note);

    const price = document.createElement('span');
    price.className = 'step__price';

    li.append(sw, bottle, info, price);
    const ref = { li, step, sw, bottle, name, select, note, price };
    sw.addEventListener('click', () => { state[time].on[step.id] = !state[time].on[step.id]; refreshStep(time, ref); refreshSummary(); });
    return ref;
  }

  function refreshStep(time, ref) {
    const on = !!state[time].on[ref.step.id];
    const key = productOf(time, ref.step);
    const p = PRODUCTS[key];
    ref.li.classList.toggle('is-off', !on);
    ref.sw.setAttribute('aria-checked', String(on));
    if (ref.li.dataset.product !== key) { mountBottle(ref.bottle, key); ref.li.dataset.product = key; }
    if (ref.name) ref.name.textContent = productName(key);
    if (ref.select) ref.select.value = key;
    ref.note.textContent = T(p.note);
    ref.price.textContent = money(p.price);
  }

  function routineStats(r) {
    const out = { products: new Set() };
    ['am', 'pm'].forEach(time => {
      const active = STEPS[time].filter(s => r[time].on[s.id]);
      const keys = active.map(s => (s.options ? r[time].treat : s.product));
      keys.forEach(k => out.products.add(k));
      out[time] = { steps: active.length, sec: keys.reduce((t, k) => t + PRODUCTS[k].sec, 0), keys };
    });
    out.total = [...out.products].reduce((t, k) => t + PRODUCTS[k].price, 0);
    return out;
  }

  const stepsText = n => (n === 1 ? T('1 step') : fmt('{n} steps', { n }));
  const minutesText = sec => fmt('{n} min', { n: num(Math.round(sec / 30) / 2) });

  function refreshSummary() {
    const st = routineStats(state);
    ['am', 'pm'].forEach(time => {
      $(`[data-sum-steps="${time}"]`).textContent = stepsText(st[time].steps);
      $(`[data-sum-time="${time}"]`).textContent = minutesText(st[time].sec);
    });
    const n = st.products.size;
    $('[data-sum-count]').textContent = n === 1 ? T('1 product') : fmt('{n} products', { n });
    $('[data-sum-total]').textContent = money(st.total);
  }

  function applyRoutine(r) {
    state = cloneRoutine(r);
    ['am', 'pm'].forEach(time => stepRefs[time].forEach(ref => refreshStep(time, ref)));
    refreshSummary();
  }

  ['am', 'pm'].forEach(time => {
    const ol = $(`[data-steps="${time}"]`);
    STEPS[time].forEach(step => { const ref = buildStep(time, step); stepRefs[time].push(ref); ol.append(ref.li); });
  });
  applyRoutine(DEFAULT_ROUTINE);

  // Tabs
  const tabs = $('[data-tabs]'), tabBtns = $$('.tab', tabs);
  function selectTab(time, focus) {
    tabs.dataset.active = time;
    tabBtns.forEach(b => {
      const on = b.dataset.time === time;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      document.getElementById(b.getAttribute('aria-controls')).hidden = !on;
      if (on && focus) b.focus();
    });
  }
  tabBtns.forEach((b, i) => {
    b.addEventListener('click', () => selectTab(b.dataset.time));
    b.addEventListener('keydown', e => {
      let j = null;
      if (e.key === 'ArrowRight') j = (i + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft') j = (i - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') j = 0;
      else if (e.key === 'End') j = tabBtns.length - 1;
      if (j === null) return;
      e.preventDefault();
      selectTab(tabBtns[j].dataset.time, true);
    });
  });

  const badge = $('[data-routine-badge]'), badgeName = $('[data-routine-name]');
  $('[data-routine-reset]').addEventListener('click', () => {
    applyRoutine(DEFAULT_ROUTINE);
    badge.hidden = true;
    $('#routine-title').focus({ preventScroll: true });
    toast(T('Routine reset to our default.'));
  });

  $('[data-routine-add]').addEventListener('click', () => {
    const n = routineStats(state).products.size;
    if (!n) { toast(T('Switch on at least one step first.')); return; }
    addToBag(n);
    toast(n === 1 ? T('1 product from your routine added to your bag') : fmt('{n} products from your routine added to your bag', { n }));
  });

  function flashSteps(time) {
    if (rm()) return;
    stepRefs[time].forEach((ref, i) => {
      ref.li.style.setProperty('--i', i);
      restart(ref.li, 'is-flash');
      ref.li.addEventListener('animationend', () => ref.li.classList.remove('is-flash'), { once: true });
    });
  }

  function loadRoutine(rec) {
    applyRoutine(rec.routine);
    badgeName.textContent = rec.name;
    badge.hidden = false;
    selectTab('am');
    $('#routine').scrollIntoView({ behavior: rm() ? 'auto' : 'smooth', block: 'start' });
    $('#routine-title').focus({ preventScroll: true });
    flashSteps('am');
    toast(fmt('Your {name} routine is loaded.', { name: rec.name }));
  }

  /* ---------- Skin quiz ---------- */
  const ROUTINES = {
    drink:  { name: 'Deep Drink', am: 'dew', pm: 'dew', why: 'Dew Serum pulls water in with polyglutamic and hyaluronic acid, and Cloud Cream keeps it there all day.' },
    glow:   { name: 'Daylight Glow', am: 'dew', pm: 'clear', why: 'Dew Serum plumps for instant radiance by day, and Clear Serum works on uneven tone overnight with 5% niacinamide.' },
    clear:  { name: 'Clear Balance', am: 'clear', pm: 'dew', why: 'Clear Serum keeps oil and pores in check by day, and Dew Serum hydrates at night without adding shine.' },
    calm:   { name: 'Calm Shield', am: 'calm', pm: 'calm', why: 'Centella and ceramides calm visible redness, and every step is fragrance-free and tested on reactive skin.' },
    bounce: { name: 'Bounce Back', am: 'dew', pm: 'renew', why: 'Dew Serum plumps by day, and 0.05% retinal in Night Renew smooths texture and fine lines while you sleep.' },
  };
  const CONCERN_TO_ROUTINE = { dehydration: 'drink', dullness: 'glow', breakouts: 'clear', lines: 'bounce' };
  const SIZES = {
    minimal: { am: ['treat', 'moisturize', 'protect'], pm: ['cleanse', 'treat', 'moisturize'] },
    balanced: { am: ['cleanse', 'treat', 'moisturize', 'protect'], pm: ['cleanse', 'tone', 'treat', 'moisturize'] },
    full: { am: STEPS.am.map(s => s.id), pm: STEPS.pm.map(s => s.id) },
  };
  const CLIMATE_NOTES = {
    humid: 'For humid air we swapped the morning cream for Mist Toner, so nothing feels heavy under SPF.',
    dry: 'Dry air pulls water out of skin, so Cloud Cream seals every layer, morning and night.',
    mixed: 'On hot, sticky days you can skip the morning cream; keep it in at night all year.',
    city: 'Veil SPF 50 stays in every morning: city days mean more sun and pollution than you think.',
  };

  function recommend(a) {
    const key = a.type === 'sensitive' ? 'calm' : (CONCERN_TO_ROUTINE[a.concern] || 'drink');
    const base = ROUTINES[key];
    const size = SIZES[a.size] || SIZES.balanced;
    let am = size.am.slice();
    if (a.climate === 'humid') {
      am = am.filter(id => id !== 'moisturize');
      if (!am.includes('tone')) am.push('tone');
    }
    return {
      name: T(base.name),
      why: base.why,
      note: CLIMATE_NOTES[a.climate] || '',
      routine: { am: { on: onMap('am', am), treat: base.am }, pm: { on: onMap('pm', size.pm), treat: base.pm } },
    };
  }

  const quiz = $('[data-quiz]'), form = $('[data-quiz-form]', quiz);
  const qSteps = $$('.quiz__step', form), qDots = $$('[data-quiz-dot]', quiz);
  const qBar = $('[data-quiz-bar]'), qCount = $('[data-quiz-count]');
  const qBack = $('[data-quiz-back]'), qNext = $('[data-quiz-next]'), qResult = $('[data-quiz-result]');
  let qi = 0, lastRec = null;

  const answered = i => !!qSteps[i].querySelector('input:checked');

  function showStep(i, focus) {
    qi = i;
    qSteps.forEach((s, k) => { s.hidden = k !== i; });
    const s = qSteps[i];
    if (!rm()) {
      restart(s, 'is-entering');
      s.addEventListener('animationend', () => s.classList.remove('is-entering'), { once: true });
    }
    qCount.textContent = fmt('Step {n} of {total}', { n: i + 1, total: qSteps.length });
    qBar.style.setProperty('--p', ((i + 1) / qSteps.length * 100) + '%');
    qDots.forEach((d, k) => {
      d.classList.toggle('is-done', k < i);
      if (k === i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current');
    });
    qBack.disabled = i === 0;
    qNext.disabled = !answered(i);
    qNext.textContent = T(i === qSteps.length - 1 ? 'See my routine' : 'Next');
    if (focus) {
      const target = s.querySelector('input:checked') || s.querySelector('input');
      if (target) target.focus({ preventScroll: true });
    }
  }

  function resultList(r, time) {
    return STEPS[time].filter(s => r[time].on[s.id]).map(s => {
      const key = s.options ? r[time].treat : s.product;
      return `<li><span class="dot" style="--c:${PRODUCTS[key].tint}" aria-hidden="true"></span>${productName(key)}</li>`;
    }).join('');
  }

  function finish() {
    const answers = Object.fromEntries(new FormData(form));
    lastRec = recommend(answers);
    const st = routineStats(lastRec.routine);
    qResult.innerHTML = `
      <p class="eyebrow">${T('Your match')}</p>
      <h3 class="result__title">${fmt('The {name} routine', { name: lastRec.name })}</h3>
      <p class="result__why"><span>${T(lastRec.why)}</span> <span>${T(lastRec.note)}</span></p>
      <div class="result__cols">
        <div class="result__col"><h4>${T('Morning')}</h4><ol>${resultList(lastRec.routine, 'am')}</ol></div>
        <div class="result__col result__col--pm"><h4>${T('Evening')}</h4><ol>${resultList(lastRec.routine, 'pm')}</ol></div>
      </div>
      <p class="result__meta">${fmt('{am} morning steps · {pm} evening steps · {price} in total', { am: st.am.steps, pm: st.pm.steps, price: money(st.total) })}</p>
      <div class="result__actions">
        <button class="btn btn--primary" type="button" data-quiz-load>${T('Load into routine builder')}</button>
        <button class="btn btn--ghost" type="button" data-quiz-restart>${T('Retake quiz')}</button>
      </div>`;
    form.hidden = true;
    qResult.hidden = false;
    qCount.textContent = T('Your routine is ready');
    qBar.style.setProperty('--p', '100%');
    qDots.forEach(d => { d.classList.add('is-done'); d.removeAttribute('aria-current'); });
    qResult.focus({ preventScroll: true });
  }

  form.addEventListener('change', () => { qNext.disabled = !answered(qi); });
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!answered(qi)) return;
    if (qi < qSteps.length - 1) showStep(qi + 1, true);
    else finish();
  });
  qBack.addEventListener('click', () => { if (qi > 0) showStep(qi - 1, true); });
  qResult.addEventListener('click', e => {
    if (e.target.closest('[data-quiz-load]') && lastRec) loadRoutine(lastRec);
    if (e.target.closest('[data-quiz-restart]')) {
      form.reset();
      qResult.hidden = true;
      qResult.innerHTML = '';
      form.hidden = false;
      showStep(0, true);
    }
  });
  showStep(0, false);

  /* ---------- Ingredient glossary ---------- */
  const ingItems = $$('.ing'), ingCount = $('[data-ing-count]'), ingExpand = $('[data-ing-expand]');
  const filterBtns = $$('[data-filter]');

  function setOpen(li, open) {
    li.classList.toggle('is-open', open);
    $('.ing__btn', li).setAttribute('aria-expanded', String(open));
  }
  function refreshGlossaryTools() {
    const visible = ingItems.filter(li => !li.hidden);
    ingCount.textContent = visible.length === ingItems.length
      ? fmt('Showing all {total} ingredients', { total: ingItems.length })
      : fmt('Showing {n} of {total} ingredients', { n: visible.length, total: ingItems.length });
    const allOpen = visible.length > 0 && visible.every(li => li.classList.contains('is-open'));
    ingExpand.textContent = T(allOpen ? 'Collapse all' : 'Expand all');
  }
  ingItems.forEach(li => $('.ing__btn', li).addEventListener('click', () => {
    setOpen(li, !li.classList.contains('is-open'));
    refreshGlossaryTools();
  }));
  filterBtns.forEach(btn => btn.addEventListener('click', () => {
    const f = btn.dataset.filter;
    filterBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    ingItems.forEach(li => { li.hidden = f !== 'all' && !li.dataset.tags.split(' ').includes(f); });
    refreshGlossaryTools();
  }));
  ingExpand.addEventListener('click', () => {
    const visible = ingItems.filter(li => !li.hidden);
    const open = !visible.every(li => li.classList.contains('is-open'));
    visible.forEach(li => setOpen(li, open));
    refreshGlossaryTools();
  });
  refreshGlossaryTools();

  /* ---------- Hydration chart ---------- */
  const ZONES = ['Forehead', 'Cheeks', 'Chin', 'Under-eye'];
  const BEFORE = [41, 33, 38, 30];
  const RANGES = {
    h1:  { label: 'After 1 hour', after: [57, 49, 53, 44], tewl: 12, plump: 64 },
    d7:  { label: 'After 7 days', after: [63, 53, 58, 48], tewl: 22, plump: 83 },
    d28: { label: 'After 28 days', after: [68, 58, 63, 52], tewl: 31, plump: 91 },
  };
  const CHART_MAX = 80, CHART_TICKS = [0, 20, 40, 60, 80];
  const chartEl = $('[data-chart]'), chartTable = $('[data-chart-table]');
  const rangeBtns = $$('[data-range]');
  let range = 'd28', shown = { before: [0, 0, 0, 0], after: [0, 0, 0, 0] };
  let chartRefs = null, chartCompact = null, chartStarted = false, tweenId = 0;

  const pct = (a, b) => Math.round((a / b - 1) * 100);

  function chartGeom(compact) {
    return compact
      ? { w: 400, h: 280, top: 32, right: 8, bottom: 40, left: 34, bar: 26, gap: 6 }
      : { w: 640, h: 300, top: 32, right: 12, bottom: 44, left: 40, bar: 34, gap: 8 };
  }

  function buildChart() {
    chartCompact = chartEl.clientWidth > 0 && chartEl.clientWidth < CHART_COMPACT_BELOW;
    const G = chartGeom(chartCompact);
    const plotH = G.h - G.top - G.bottom, groupW = (G.w - G.left - G.right) / ZONES.length;
    const yOf = v => G.top + plotH * (1 - v / CHART_MAX);
    let s = `<svg viewBox="0 0 ${G.w} ${G.h}" aria-hidden="true" focusable="false"><defs>
      <linearGradient id="dl-chart-before" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFE2DC"/><stop offset="1" stop-color="#A3C4BC"/></linearGradient>
      <linearGradient id="dl-chart-after" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F2C9B8"/><stop offset="1" stop-color="#D9876D"/></linearGradient></defs>`;
    CHART_TICKS.forEach(v => {
      const y = yOf(v);
      s += `<line x1="${G.left}" x2="${G.w - G.right}" y1="${y}" y2="${y}" stroke="#EADFD8" stroke-width="1"${v ? ' stroke-dasharray="4 6"' : ''}/>`;
      s += `<text x="${G.left - 10}" y="${y + 4}" text-anchor="end" font-size="12" fill="#6A605A">${v}</text>`;
    });
    ZONES.forEach((z, i) => {
      const cx = G.left + groupW * (i + .5);
      s += `<rect data-b="${i}" x="${cx - G.bar - G.gap / 2}" width="${G.bar}" fill="url(#dl-chart-before)"/>`;
      s += `<rect data-a="${i}" x="${cx + G.gap / 2}" width="${G.bar}" fill="url(#dl-chart-after)"/>`;
      s += `<text data-l="${i}" x="${cx + G.gap / 2 + G.bar / 2}" text-anchor="middle" font-size="14" font-weight="700" fill="#9E4F3A"></text>`;
      s += `<text x="${cx}" y="${G.h - 14}" text-anchor="middle" font-size="13" font-weight="600" fill="#2E2A27">${T(z)}</text>`;
    });
    chartEl.innerHTML = s + '</svg>';
    chartRefs = {
      G, plotH, yOf,
      b: $$('[data-b]', chartEl), a: $$('[data-a]', chartEl), l: $$('[data-l]', chartEl),
    };
    drawChart(shown);
  }

  function setBar(rect, v) {
    const h = chartRefs.plotH * v / CHART_MAX;
    rect.setAttribute('y', chartRefs.yOf(v).toFixed(2));
    rect.setAttribute('height', Math.max(0, h).toFixed(2));
    rect.setAttribute('rx', Math.min(8, h / 2).toFixed(2));
  }

  function drawChart(vals) {
    ZONES.forEach((z, i) => {
      setBar(chartRefs.b[i], vals.before[i]);
      setBar(chartRefs.a[i], vals.after[i]);
      const label = chartRefs.l[i];
      label.setAttribute('y', (chartRefs.yOf(vals.after[i]) - 10).toFixed(2));
      label.textContent = vals.before[i] > .5 ? `+${pct(vals.after[i], vals.before[i])}%` : '';
    });
  }

  function tweenTo(target) {
    cancelAnimationFrame(tweenId);
    if (rm() || !chartStarted) { shown = target; drawChart(shown); return; }
    const from = { before: shown.before.slice(), after: shown.after.slice() };
    const t0 = performance.now();
    const frame = now => {
      const t = Math.min(1, (now - t0) / CHART_TWEEN_MS), e = 1 - Math.pow(1 - t, 3);
      shown = {
        before: from.before.map((v, i) => v + (target.before[i] - v) * e),
        after: from.after.map((v, i) => v + (target.after[i] - v) * e),
      };
      drawChart(shown);
      if (t < 1) tweenId = requestAnimationFrame(frame);
    };
    tweenId = requestAnimationFrame(frame);
  }

  function setRange(key) {
    range = key;
    const r = RANGES[key];
    rangeBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.range === key)));
    $('[data-legend-after]').textContent = T(r.label);
    const gains = r.after.map((a, i) => a / BEFORE[i] - 1);
    $('[data-stat="avg"]').textContent = `+${Math.round(gains.reduce((t, g) => t + g, 0) / gains.length * 100)}%`;
    $('[data-stat="tewl"]').textContent = `\u2212${r.tewl}%`;
    $('[data-stat="plump"]').textContent = `${r.plump}%`;
    chartTable.innerHTML = ZONES.map((z, i) =>
      `<tr><th scope="row">${T(z)}</th><td>${BEFORE[i]}</td><td>${r.after[i]}</td><td>+${pct(r.after[i], BEFORE[i])}%</td></tr>`).join('');
    tweenTo({ before: BEFORE.slice(), after: r.after.slice() });
  }

  rangeBtns.forEach(b => b.addEventListener('click', () => setRange(b.dataset.range)));
  buildChart();
  if (!rm() && hasIO) {
    const chartIO = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      chartIO.disconnect();
      chartStarted = true;
      setRange(range);
    }, { threshold: .35 });
    chartIO.observe(chartEl);
    setRange(range); // fills the table and stats; bars stay at zero until the chart is seen
  } else {
    chartStarted = true;
    setRange(range);
  }
  window.addEventListener('resize', () => {
    const compact = chartEl.clientWidth > 0 && chartEl.clientWidth < CHART_COMPACT_BELOW;
    if (compact !== chartCompact) buildChart();
  });

  /* ---------- Reviews ---------- */
  const reviews = $$('.review'), starBtns = $$('[data-star]');
  const reviewStatus = $('[data-review-status]'), reviewEmpty = $('[data-review-empty]'), reviewEmptyText = $('[data-review-empty-text]');
  let starFilter = null;

  function refreshReviews() {
    let n = 0;
    reviews.forEach(r => {
      const show = !starFilter || r.dataset.stars === starFilter;
      r.hidden = !show;
      if (show) n++;
    });
    starBtns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.star === starFilter)));
    reviewEmpty.hidden = n > 0;
    if (!starFilter) reviewStatus.textContent = fmt('{n} recent reviews from verified buyers', { n });
    else if (n === 0) {
      reviewStatus.textContent = '';
      reviewEmptyText.textContent = starFilter === '1'
        ? T('No 1-star reviews among the latest ones.')
        : fmt('No {s}-star reviews among the latest ones.', { s: starFilter });
    } else {
      reviewStatus.textContent = n === 1
        ? fmt('1 review with {s} stars', { s: starFilter })
        : fmt('{n} reviews with {s} stars', { n, s: starFilter });
    }
  }
  starBtns.forEach(b => b.addEventListener('click', () => {
    starFilter = starFilter === b.dataset.star ? null : b.dataset.star;
    refreshReviews();
  }));
  $('[data-review-reset]').addEventListener('click', () => {
    starFilter = null;
    refreshReviews();
    starBtns[0].focus();
  });
  $$('.helpful').forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    $('[data-helpful-n]', b).textContent = String(Number(b.dataset.count) + (on ? 1 : 0));
  }));
  refreshReviews();

  /* ---------- Bundle ---------- */
  const BUNDLE = {
    full: { was: 94, now: 76, sizes: { toner: '120 ml', dew: '30 ml', cream: '50 ml' } },
    travel: { was: 47, now: 38, sizes: { toner: '30 ml', dew: '10 ml', cream: '15 ml' } },
  };
  const bundleForm = $('[data-bundle]'), subscribe = $('[data-subscribe]'), qtyOut = $('[data-qty-value]');
  const qtyBtns = $$('[data-qty]');
  let qty = 1;

  function refreshBundle() {
    const sizeKey = (bundleForm.querySelector('input[name="bundle-size"]:checked') || {}).value || 'full';
    const b = BUNDLE[sizeKey];
    const now = subscribe.checked ? Math.round(b.now * (1 - SUBSCRIBE_OFF)) : b.now;
    const save = fmt('Save {n}%', { n: Math.round((1 - now / b.was) * 100) });
    $('[data-price-now]').textContent = money(now);
    $('[data-price-was]').textContent = money(b.was);
    $('[data-price-save]').textContent = save;
    $('[data-bundle-badge]').textContent = save;
    Object.entries(b.sizes).forEach(([k, v]) => { $(`[data-size="${k}"]`).textContent = v; });
    qtyOut.textContent = String(qty);
    qtyBtns.forEach(btn => { btn.disabled = btn.dataset.qty === '-1' ? qty <= 1 : qty >= QTY_MAX; });
  }
  bundleForm.addEventListener('change', refreshBundle);
  qtyBtns.forEach(btn => btn.addEventListener('click', () => {
    qty = clamp(qty + Number(btn.dataset.qty), 1, QTY_MAX);
    refreshBundle();
  }));
  bundleForm.addEventListener('submit', e => {
    e.preventDefault();
    addToBag(qty);
    toast(fmt('{qty} × Dew Trio added to your bag', { qty }));
  });
  refreshBundle();

  /* ---------- Newsletter ---------- */
  const nl = $('[data-newsletter]'), nlMsg = $('[data-newsletter-msg]'), nlInput = $('#nl-email');
  nl.addEventListener('submit', e => {
    e.preventDefault();
    const v = nlInput.value.trim();
    let msg, ok = false;
    if (!v) msg = 'Enter your email address first.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = 'That email looks incomplete. Check the @ and the domain.';
    else { msg = 'You are in. Your 15% code is on its way.'; ok = true; }
    nlMsg.textContent = T(msg);
    nlMsg.classList.toggle('is-ok', ok);
    nlMsg.classList.toggle('is-error', !ok);
    if (ok) { nlInput.removeAttribute('aria-invalid'); nl.reset(); }
    else { nlInput.setAttribute('aria-invalid', 'true'); nlInput.focus(); }
  });
  nlInput.addEventListener('input', () => nlInput.removeAttribute('aria-invalid'));
})();
