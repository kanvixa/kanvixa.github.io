'use strict';

(() => {
  /* ===================== Options ===================== */
  const DEFAULT_SURFACE = 'indoor';
  const DEFAULT_SIZE = 7;
  const SIZES = {
    5: { price: 59, inches: 27.5, cm: 70, grams: 470, scale: 0.932 },
    6: { price: 64, inches: 28.5, cm: 72.4, grams: 540, scale: 0.966 },
    7: { price: 69, inches: 29.5, cm: 75, grams: 620, scale: 1 },
  };
  const BUNDLE = { balls: 6, pump: 29, bag: 49, price: { 5: 309, 6: 329, 7: 349 }, minQty: 1, maxQty: 20 };
  const BOUNCE = {
    gravity: 2600,                                  // px/s²
    restitution: { indoor: 0.6, outdoor: 0.52 },    // velocity kept per bounce
    minSpeed: 170,                                  // below this the ball settles
    dropRatio: 0.42,                                // drop height as a share of stage height
    riseMs: 380,
    squashMax: 0.26, squashDecay: 13, squashFreq: 30,
    stretchMax: 0.1,
    spinPerSpeed: 0.08,                             // deg/s of spin added per px/s of impact
  };
  const LENS = { zoom: 4, ease: 0.22, keyStep: 0.04, start: [0.62, 0.46], artWidth: 480 };
  const CHART = {
    days: 30, yMin: 90, yMax: 140, yStep: 10, xStep: 5, tableStep: 5, narrow: 560,
    // Top padding leaves room for the "cm" unit above the highest tick label.
    pad: { l: 52, r: 20, t: 30, b: 40 },
    padNarrow: { l: 40, r: 12, t: 28, b: 36 },
  };
  // Reveal starts as soon as an element edges into view, so sections never look empty mid-scroll.
  const REVEAL = { rootMargin: '0px 0px -6% 0px', threshold: 0 };
  // Rebound height in cm per day; the sine terms are zero on day 0 and day 30.
  const SERIES = {
    indoor: {
      pro: d => 133 - 0.12 * d + 0.6 * Math.sin(d * Math.PI / 10),
      gen: d => 131 - 24 * (1 - Math.exp(-d / 12)) + 0.8 * Math.sin(d * Math.PI * 2 / 15),
    },
    outdoor: {
      pro: d => 128 - 0.16 * d + 0.7 * Math.sin(d * Math.PI / 7.5),
      gen: d => 127 - 33 * (1 - Math.exp(-d / 10)) + 0.9 * Math.sin(d * Math.PI / 6),
    },
  };
  const ADD_DELAY_MS = 650;
  const ADDED_MS = 1600;
  const TOAST_MS = 3200;

  /* ===================== Helpers ===================== */
  document.documentElement.classList.add('js');
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const T = (s, vars) => {
    let out = typeof window.kxT === 'function' ? window.kxT(s) : s;
    if (vars) for (const k of Object.keys(vars)) out = out.split('{' + k + '}').join(String(vars[k]));
    return out;
  };
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const moneyFmt = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', maximumFractionDigits: 0, minimumFractionDigits: 0 });
  const money = n => moneyFmt.format(n);
  const num = (n, d = 0) => n.toLocaleString(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const reduceMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(reduceMQ && reduceMQ.matches);
  const canAnimate = typeof Element.prototype.animate === 'function';
  const hasIO = 'IntersectionObserver' in window;

  const state = { surface: DEFAULT_SURFACE, size: DEFAULT_SIZE, cart: 0 };
  const surfaceListeners = [];
  const srStatus = $('[data-sr-status]');
  const say = msg => { if (srStatus) { srStatus.textContent = ''; srStatus.textContent = msg; } };

  /* ===================== Toast ===================== */
  const toastEl = $('[data-toast]');
  let toastTimer = 0;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), TOAST_MS);
  }

  /* ===================== Surface ===================== */
  function setSurface(value, announce) {
    if (!SERIES[value]) return;
    state.surface = value;
    document.body.dataset.surface = value;
    $$('[data-surface-value]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.surfaceValue === value)));
    surfaceListeners.forEach(fn => fn(value));
    if (announce) say(T(value === 'indoor' ? 'Showing indoor grip and durability' : 'Showing outdoor grip and durability'));
  }
  $$('[data-surface-value]').forEach(b => b.addEventListener('click', () => setSurface(b.dataset.surfaceValue, true)));

  /* ===================== Size ===================== */
  function setSize(value, announce) {
    const s = Number(value);
    const spec = SIZES[s];
    if (!spec) return;
    state.size = s;
    $$('input[name="size"]').forEach(r => {
      r.checked = Number(r.value) === s;
      const card = r.closest('.size-card');
      if (card) card.classList.toggle('is-checked', r.checked);
    });
    $$('[data-size-select]').forEach(sel => { sel.value = String(s); });
    $$('[data-price-current]').forEach(el => { el.textContent = money(spec.price); });
    $$('[data-size-row]').forEach(row => row.classList.toggle('is-current', Number(row.dataset.sizeRow) === s));
    $$('[data-buy-label]').forEach(el => { el.textContent = T('Buy size {s}', { s }) + ' · ' + money(spec.price); });
    const ball = $('[data-size-ball]');
    if (ball) ball.style.setProperty('--scale', spec.scale);
    const name = $('[data-size-name]');
    if (name) name.textContent = T('Size {s}', { s });
    const dims = $('[data-size-dims]');
    if (dims) dims.textContent = `${num(spec.inches, 1)} ${T('in')} · ${num(spec.cm, spec.cm % 1 ? 1 : 0)} cm · ${spec.grams} g`;
    if (announce) say(T('Size {s} selected.', { s }));
  }
  $$('[data-price]').forEach(el => { const spec = SIZES[el.dataset.price]; if (spec) el.textContent = money(spec.price); });
  $$('input[name="size"]').forEach(r => r.addEventListener('change', () => setSize(r.value)));
  $$('[data-size-select]').forEach(sel => sel.addEventListener('change', () => setSize(sel.value, true)));

  /* ===================== Size finder ===================== */
  (function initFinder() {
    const age = $('[data-finder-age]'), league = $('[data-finder-league]'), out = $('[data-finder-result]'), apply = $('[data-finder-apply]');
    if (!age || !league || !out || !apply) return;
    let rec = DEFAULT_SIZE;
    const render = () => {
      let reason;
      if (age.value === 'u9') { rec = 5; reason = 'Size 5 is the smallest Pro we make and the right start for young players.'; }
      else if (age.value === '9-11') { rec = 5; reason = 'Size 5 fits smaller hands, ages 9 to 11.'; }
      else if (age.value === '12-14') { rec = 6; reason = 'Size 6 fits every player aged 12 to 14.'; }
      else if (league.value === 'women') { rec = 6; reason = "Size 6 is the standard ball for girls' and women's games from age 12."; }
      else if (league.value === 'mixed') { rec = 7; reason = 'Mixed games from age 15 usually use the full-size ball.'; }
      else { rec = 7; reason = "Size 7 is the full-size ball for boys' and men's games from age 15."; }
      out.innerHTML = '';
      const strong = document.createElement('strong');
      strong.textContent = T('We recommend size {s}.', { s: rec });
      out.append(strong, ' ' + T(reason));
    };
    age.addEventListener('change', render);
    league.addEventListener('change', render);
    apply.addEventListener('click', () => setSize(rec, true));
    render();
  })();

  /* ===================== Cart ===================== */
  const cartBtn = $('[data-cart-btn]');
  function renderCart(bump) {
    $$('[data-cart-count]').forEach(el => { el.textContent = String(state.cart); });
    if (cartBtn) {
      cartBtn.setAttribute('aria-label', state.cart === 1 ? T('Cart, 1 item') : T('Cart, {n} items', { n: state.cart }));
      if (bump && !reduced()) {
        cartBtn.classList.remove('is-bump');
        void cartBtn.offsetWidth;
        cartBtn.classList.add('is-bump');
      }
    }
  }
  if (cartBtn) cartBtn.addEventListener('click', () => {
    if (!state.cart) toast(T('Your cart is empty. Pick a size to get started.'));
    else toast(state.cart === 1 ? T('Your cart has 1 item. Checkout is not part of this demo.') : T('Your cart has {n} items. Checkout is not part of this demo.', { n: state.cart }));
  });

  function addToCart(btn, qty, message) {
    if (btn.classList.contains('is-loading') || btn.classList.contains('is-done')) return;
    const label = $('.btn__label', btn);
    const original = label ? label.textContent : '';
    btn.classList.add('is-loading');
    btn.setAttribute('aria-busy', 'true');
    setTimeout(() => {
      btn.classList.remove('is-loading');
      btn.removeAttribute('aria-busy');
      state.cart += qty;
      renderCart(true);
      toast(message);
      if (label) label.textContent = T('Added');
      btn.classList.add('is-done');
      setTimeout(() => { if (label) label.textContent = original; btn.classList.remove('is-done'); }, ADDED_MS);
    }, reduced() ? 150 : ADD_DELAY_MS);
  }
  $$('[data-add="single"]').forEach(btn => btn.addEventListener('click', () =>
    addToCart(btn, 1, T('Courtgrain Pro, size {s}, added to your cart.', { s: state.size }))));

  /* ===================== Bundle ===================== */
  (function initBundle() {
    const sizeSel = $('[data-bundle-size]'), qtyInput = $('[data-qty]'), addBtn = $('[data-add="bundle"]');
    if (!sizeSel || !qtyInput || !addBtn) return;
    const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
    const qty = () => clamp(parseInt(qtyInput.value, 10) || BUNDLE.minQty, BUNDLE.minQty, BUNDLE.maxQty);
    const render = () => {
      const s = Number(sizeSel.value);
      const price = BUNDLE.price[s];
      const balls = SIZES[s].price * BUNDLE.balls;
      const separate = balls + BUNDLE.pump + BUNDLE.bag;
      const q = qty();
      qtyInput.value = String(q);
      set('[data-b-balls-label]', T('6 × Courtgrain Pro, size {s}', { s }));
      set('[data-b-balls]', money(balls));
      set('[data-b-pump]', money(BUNDLE.pump));
      set('[data-b-bag]', money(BUNDLE.bag));
      set('[data-b-separate]', money(separate));
      set('[data-b-price]', money(price));
      set('[data-b-save]', T('Save {p}', { p: money(separate - price) }));
      set('[data-b-per]', T('Works out to {p} a ball, pump and bag included.', { p: money(Math.round(price / BUNDLE.balls)) }));
      set('[data-b-total]', money(price * q));
      $$('[data-qty-step]').forEach(b => { b.disabled = Number(b.dataset.qtyStep) < 0 ? q <= BUNDLE.minQty : q >= BUNDLE.maxQty; });
    };
    sizeSel.addEventListener('change', render);
    qtyInput.addEventListener('change', render);
    $$('[data-qty-step]').forEach(b => b.addEventListener('click', () => {
      qtyInput.value = String(clamp(qty() + Number(b.dataset.qtyStep), BUNDLE.minQty, BUNDLE.maxQty));
      render();
    }));
    addBtn.addEventListener('click', () => {
      const q = qty(), s = Number(sizeSel.value);
      addToCart(addBtn, q, q === 1 ? T('Team bundle, size {s}, added to your cart.', { s }) : T('{q} team bundles, size {s}, added to your cart.', { q, s }));
    });
    render();
  })();

  /* ===================== Hero ball: drop, bounce, squash and ripple ===================== */
  (function initBall() {
    const btn = $('[data-ball]'), stage = $('[data-stage]');
    if (!btn || !stage) return;
    const body = $('[data-ball-body]'), spinEl = $('[data-ball-spin]'), shadow = $('[data-ball-shadow]');
    const layer = $('[data-ripples]'), readout = $('[data-ball-readout]');
    let raf = 0, sim = null, angle = 0;

    function spawn(cls) {
      const el = document.createElement('span');
      el.className = cls;
      layer.appendChild(el);
      return el;
    }
    function play(el, frames, opts) {
      const anim = el.animate(frames, opts);
      anim.onfinish = anim.oncancel = () => el.remove();
    }
    // Floor-specific ripple: varnish rings on hardwood, dust and grit on asphalt.
    function ripple(strength, still) {
      if (!layer || !canAnimate) return;
      const wood = state.surface === 'indoor';
      if (still) {
        play(spawn('ripple ' + (wood ? 'ripple--wood' : 'ripple--concrete')),
          [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 1400, easing: 'ease-out' });
        return;
      }
      const s = 0.45 + 0.55 * strength;
      const ease = 'cubic-bezier(.22,1,.36,1)';
      if (wood) {
        [0, 140, 300].forEach((delay, i) => {
          play(spawn('ripple ripple--wood'), [
            { transform: 'scale(.3)', opacity: 0 },
            { transform: 'scale(.4)', opacity: 0.95 * s, offset: 0.06 },
            { transform: `scale(${(1.6 + i * 0.5) * s + 0.4})`, opacity: 0 },
          ], { duration: 900 + i * 180, delay, easing: ease, fill: 'both' });
        });
        return;
      }
      play(spawn('ripple ripple--dust'), [
        { transform: 'scale(.4)', opacity: 0.9 * s },
        { transform: `scale(${1.4 + s})`, opacity: 0 },
      ], { duration: 1100, easing: ease });
      play(spawn('ripple ripple--concrete'), [
        { transform: 'scale(.3)', opacity: 0.9 * s },
        { transform: `scale(${1.2 + s * 1.2})`, opacity: 0 },
      ], { duration: 700, easing: ease });
      const k = btn.offsetWidth / 240;
      for (let i = 0; i < 9; i++) {
        const side = i % 2 ? 1 : -1;
        const dx = side * (20 + Math.random() * 60) * s * k;
        const up = -(14 + Math.random() * 34) * s * k;
        play(spawn('grit'), [
          { transform: 'translate(0,0) rotate(0deg)', opacity: 1 },
          { transform: `translate(${dx * 0.7}px,${up}px) rotate(${side * 120}deg)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${dx}px,${up * 0.2}px) rotate(${side * 220}deg)`, opacity: 0 },
        ], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.7,.4,1)' });
      }
    }

    function render(y, sx, sy, H) {
      body.style.transform = `translate3d(0,${(-y).toFixed(2)}px,0) scale(${sx.toFixed(4)},${sy.toFixed(4)})`;
      spinEl.style.transform = `rotate(${angle.toFixed(2)}deg)`;
      const k = Math.min(1, y / H);
      shadow.style.transform = `translateX(-50%) scale(${(1 - 0.55 * k).toFixed(3)})`;
      shadow.style.opacity = (1 - 0.65 * k).toFixed(3);
    }
    function report(n) {
      const indoor = state.surface === 'indoor';
      readout.textContent = n === 1
        ? T(indoor ? 'Dropped on hardwood: 1 bounce' : 'Dropped on asphalt: 1 bounce')
        : T(indoor ? 'Dropped on hardwood: {n} bounces' : 'Dropped on asphalt: {n} bounces', { n });
    }
    function stop(announce) {
      cancelAnimationFrame(raf);
      raf = 0;
      if (!sim) return;
      const n = sim.bounces;
      sim = null;
      body.style.transform = '';
      shadow.style.transform = '';
      shadow.style.opacity = '';
      btn.classList.remove('is-dropping');
      if (announce) report(n);
    }
    function step(now) {
      const s = sim;
      if (!s) return;
      const dt = Math.min(0.032, (now - s.last) / 1000);
      s.last = now;
      s.time += dt;
      let stretch = 0;
      if (s.phase === 'rise') {
        const p = Math.min(1, (s.time * 1000) / BOUNCE.riseMs);
        s.y = s.H * (1 - Math.pow(1 - p, 3));
        stretch = BOUNCE.stretchMax * (1 - p) * 0.8;
        if (p >= 1) { s.phase = 'fall'; s.v = 0; }
      } else if (s.phase === 'fall') {
        s.v -= BOUNCE.gravity * dt;
        s.y += s.v * dt;
        if (s.y <= 0) {
          s.y = 0;
          const speed = -s.v;
          s.bounces += 1;
          s.squash0 = Math.min(BOUNCE.squashMax, speed / 4200);
          s.squashT = 0;
          ripple(Math.min(1, speed / s.vMax), false);
          s.spinRate = s.spinRate * 0.6 + speed * BOUNCE.spinPerSpeed * s.dir;
          s.v = speed * s.e;
          if (s.v < BOUNCE.minSpeed) { s.v = 0; s.phase = 'settle'; }
        } else {
          stretch = Math.min(BOUNCE.stretchMax, Math.abs(s.v) / 9000);
        }
      }
      s.squashT += dt;
      const sq = s.squash0 * Math.exp(-s.squashT * BOUNCE.squashDecay) * Math.cos(s.squashT * BOUNCE.squashFreq);
      angle = (angle + s.spinRate * dt) % 360;
      s.spinRate *= Math.exp(-dt * 1.5);
      render(s.y, (1 + sq * 0.8) * (1 - stretch * 0.5), (1 - sq) * (1 + stretch), s.H);
      if (s.phase === 'settle' && s.squashT > 0.5) { stop(true); return; }
      raf = requestAnimationFrame(step);
    }

    btn.addEventListener('click', () => {
      if (reduced()) {
        ripple(1, true);
        readout.textContent = T('Motion is reduced, so the ball stays put and only the ripple shows.');
        return;
      }
      if (sim) return;
      const H = Math.max(60, stage.clientHeight * BOUNCE.dropRatio);
      sim = {
        phase: 'rise', time: 0, y: 0, v: 0, H, vMax: Math.sqrt(2 * BOUNCE.gravity * H),
        e: BOUNCE.restitution[state.surface], bounces: 0, squash0: 0.14, squashT: 0,
        spinRate: 0, dir: Math.random() < 0.5 ? -1 : 1, last: performance.now(),
      };
      btn.classList.add('is-dropping');
      readout.textContent = '';
      raf = requestAnimationFrame(step);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(true); });
    if (hasIO) new IntersectionObserver(entries => entries.forEach(e => { if (!e.isIntersecting) stop(true); })).observe(stage);
    surfaceListeners.push(() => stop(false));
  })();

  /* ===================== Grip lens ===================== */
  (function initLens() {
    const panel = $('[data-grip-panel]'), lens = $('[data-lens]'), lensSvg = $('[data-lens-svg]'), field = $('[data-grip-field]');
    if (!panel || !lens || !lensSvg) return;
    const target = { x: LENS.start[0], y: LENS.start[1] };
    const cur = { x: target.x, y: target.y };
    let raf = 0;

    function place() {
      const w = panel.clientWidth, h = panel.clientHeight, d = lens.offsetWidth;
      if (!w || !h) return;
      const px = cur.x * w, py = cur.y * h;
      lens.style.transform = `translate3d(${(px - d / 2).toFixed(1)}px,${(py - d / 2).toFixed(1)}px,0)`;
      const u = LENS.artWidth / w;                 // art units per CSS pixel
      const span = (d * u) / LENS.zoom;
      lensSvg.setAttribute('viewBox', `${(px * u - span / 2).toFixed(2)} ${(py * u - span / 2).toFixed(2)} ${span.toFixed(2)} ${span.toFixed(2)}`);
    }
    function tick() {
      raf = 0;
      const k = reduced() ? 1 : LENS.ease;
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      if (Math.abs(target.x - cur.x) < 0.0005 && Math.abs(target.y - cur.y) < 0.0005) { cur.x = target.x; cur.y = target.y; }
      place();
      if (cur.x !== target.x || cur.y !== target.y) raf = requestAnimationFrame(tick);
    }
    const schedule = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const fromEvent = e => {
      const r = panel.getBoundingClientRect();
      target.x = clamp((e.clientX - r.left) / r.width, 0, 1);
      target.y = clamp((e.clientY - r.top) / r.height, 0, 1);
      schedule();
    };
    panel.addEventListener('pointermove', fromEvent);
    panel.addEventListener('pointerdown', fromEvent);
    panel.addEventListener('keydown', e => {
      const step = LENS.keyStep;
      const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) {
        e.preventDefault();
        target.x = clamp(target.x + moves[e.key][0], 0, 1);
        target.y = clamp(target.y + moves[e.key][1], 0, 1);
        schedule();
      } else if (e.key === 'Home') {
        e.preventDefault();
        target.x = 0.5; target.y = 0.5;
        schedule();
      }
    });
    if ('ResizeObserver' in window) new ResizeObserver(place).observe(panel);
    else window.addEventListener('resize', place);
    const applyTexture = s => { if (field) field.setAttribute('fill', `url(#grip-pebble-${s})`); };
    surfaceListeners.push(applyTexture);
    applyTexture(state.surface);
    place();
  })();

  /* ===================== Anatomy tabs ===================== */
  (function initAnatomy() {
    const tabs = $$('[data-layer-tabs] [role="tab"]');
    const fig = $('[data-anatomy-fig]');
    if (!tabs.length) return;
    function select(i, focus) {
      tabs.forEach((t, j) => {
        const on = i === j;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (fig) fig.dataset.active = tabs[i].dataset.layer;
      if (focus) tabs[i].focus();
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i));
      tab.addEventListener('keydown', e => {
        const n = tabs.length;
        let j = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = (i + 1) % n;
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') j = (i - 1 + n) % n;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = n - 1;
        if (j !== null) { e.preventDefault(); select(j, true); }
      });
    });
    if (fig) {
      $$('.ana-layer', fig).forEach(g => g.addEventListener('click', () => {
        const i = tabs.findIndex(t => t.dataset.layer === g.dataset.layer);
        if (i >= 0) select(i);
      }));
      if (hasIO && !reduced()) {
        const io = new IntersectionObserver(entries => entries.forEach(e => {
          if (e.isIntersecting) { fig.classList.add('is-exploded'); io.disconnect(); }
        }), { threshold: 0.4 });
        io.observe(fig);
      } else fig.classList.add('is-exploded');
    }
  })();

  /* ===================== Bounce chart ===================== */
  (function initChart() {
    const svg = $('[data-chart]'), box = $('[data-chart-box]'), range = $('[data-scrub]');
    if (!svg || !box || !range) return;
    const NS = 'http://www.w3.org/2000/svg';
    const grid = $('[data-chart-grid]', svg), area = $('[data-chart-area]', svg);
    const linePro = $('[data-chart-pro]', svg), lineGen = $('[data-chart-gen]', svg);
    const scrubLine = $('[data-chart-scrub]', svg), dotPro = $('[data-chart-dot-pro]', svg), dotGen = $('[data-chart-dot-gen]', svg);
    const readout = $('[data-chart-readout]'), desc = $('[data-chart-desc]'), tableHost = $('[data-chart-table]');
    const supportsD = !!(window.CSS && CSS.supports && CSS.supports('d', 'path("M0 0")'));
    let W = 720, H = 340, pad = CHART.pad, data = null;

    const el = (tag, attrs, text) => {
      const n = document.createElementNS(NS, tag);
      for (const k of Object.keys(attrs)) n.setAttribute(k, attrs[k]);
      if (text != null) n.textContent = text;
      return n;
    };
    const xOf = d => pad.l + (d / CHART.days) * (W - pad.l - pad.r);
    const yOf = v => pad.t + ((CHART.yMax - v) / (CHART.yMax - CHART.yMin)) * (H - pad.t - pad.b);
    const series = s => {
      const f = SERIES[s], pro = [], gen = [];
      for (let d = 0; d <= CHART.days; d++) { pro.push(Math.round(f.pro(d) * 10) / 10); gen.push(Math.round(f.gen(d) * 10) / 10); }
      return { pro, gen };
    };
    const toPath = arr => arr.map((v, d) => (d ? 'L' : 'M') + xOf(d).toFixed(1) + ' ' + yOf(v).toFixed(1)).join(' ');
    const setD = (p, d) => { p.setAttribute('d', d); if (supportsD) p.style.d = `path("${d}")`; };

    function layout() {
      W = Math.max(280, Math.round(box.clientWidth) || 720);
      H = W < CHART.narrow ? 280 : 340;
      pad = W < CHART.narrow ? CHART.padNarrow : CHART.pad;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.setAttribute('width', W);
      svg.setAttribute('height', H);
      grid.replaceChildren();
      for (let v = CHART.yMin; v <= CHART.yMax; v += CHART.yStep) {
        grid.appendChild(el('line', { class: 'grid-line', x1: pad.l, x2: W - pad.r, y1: yOf(v), y2: yOf(v) }));
        grid.appendChild(el('text', { x: pad.l - 8, y: yOf(v) + 4, 'text-anchor': 'end' }, num(v)));
      }
      // Unit label sits in the tick column, a clear line above the top tick.
      grid.appendChild(el('text', { x: pad.l - 8, y: pad.t - 14, 'text-anchor': 'end' }, 'cm'));
      for (let d = 0; d <= CHART.days; d += CHART.xStep) {
        grid.appendChild(el('text', { x: xOf(d), y: H - pad.b + 20, 'text-anchor': 'middle' }, num(d)));
      }
      grid.appendChild(el('text', { x: W - pad.r, y: H - 4, 'text-anchor': 'end' }, T('Day')));
    }

    function scrub(day) {
      if (!data) return;
      const d = clamp(Math.round(day), 0, CHART.days);
      const x = xOf(d);
      scrubLine.setAttribute('x1', x); scrubLine.setAttribute('x2', x);
      scrubLine.setAttribute('y1', pad.t); scrubLine.setAttribute('y2', H - pad.b);
      dotPro.setAttribute('cx', x); dotPro.setAttribute('cy', yOf(data.pro[d]));
      dotGen.setAttribute('cx', x); dotGen.setAttribute('cy', yOf(data.gen[d]));
      const p = num(data.pro[d], 1), g = num(data.gen[d], 1);
      if (readout) {
        readout.innerHTML = '';
        const b1 = document.createElement('b'); b1.textContent = T('Day {d}', { d });
        const b2 = document.createElement('b'); b2.textContent = p + ' cm';
        const b3 = document.createElement('b'); b3.textContent = g + ' cm';
        readout.append(b1, ' · Pro ', b2, ' · ' + T('Generic') + ' ', b3);
      }
      range.setAttribute('aria-valuetext', T('Day {d}: Courtgrain Pro {p} cm, generic ball {g} cm', { d, p, g }));
    }

    function buildTable() {
      if (!tableHost) return;
      const table = document.createElement('table');
      const cap = document.createElement('caption');
      cap.textContent = T('Rebound height by day, in centimeters');
      const thead = document.createElement('thead');
      const hr = document.createElement('tr');
      [T('Day'), T('Pro ball'), T('Generic ball')].forEach(t => { const th = document.createElement('th'); th.scope = 'col'; th.textContent = t; hr.appendChild(th); });
      thead.appendChild(hr);
      const tbody = document.createElement('tbody');
      for (let d = 0; d <= CHART.days; d += CHART.tableStep) {
        const tr = document.createElement('tr');
        const th = document.createElement('th'); th.scope = 'row'; th.textContent = num(d);
        const a = document.createElement('td'); a.textContent = num(data.pro[d], 1);
        const b = document.createElement('td'); b.textContent = num(data.gen[d], 1);
        tr.append(th, a, b);
        tbody.appendChild(tr);
      }
      table.append(cap, thead, tbody);
      tableHost.replaceChildren(table);
    }

    function update() {
      data = series(state.surface);
      const last = CHART.days;
      setD(linePro, toPath(data.pro));
      setD(lineGen, toPath(data.gen));
      setD(area, toPath(data.pro) + ` L${xOf(last).toFixed(1)} ${yOf(CHART.yMin).toFixed(1)} L${xOf(0).toFixed(1)} ${yOf(CHART.yMin).toFixed(1)} Z`);
      const proKeep = Math.round((data.pro[last] / data.pro[0]) * 100);
      const genKeep = Math.round((data.gen[last] / data.gen[0]) * 100);
      $$('[data-stat="pro-keep"]').forEach(e => { e.textContent = num(proKeep); });
      $$('[data-stat="gen-keep"]').forEach(e => { e.textContent = num(genKeep); });
      $$('[data-stat="gap"]').forEach(e => { e.textContent = num(data.pro[last] - data.gen[last], 1); });
      const floor = T(state.surface === 'indoor' ? 'hardwood' : 'asphalt');
      if (desc) desc.textContent = T('On {floor}, the Courtgrain Pro goes from {p0} cm to {p30} cm over 30 days; the generic ball goes from {g0} cm to {g30} cm.', {
        floor, p0: num(data.pro[0], 1), p30: num(data.pro[last], 1), g0: num(data.gen[0], 1), g30: num(data.gen[last], 1),
      });
      buildTable();
      scrub(range.value);
    }

    function redrawStatic() {
      svg.classList.add('no-tween');
      layout();
      update();
      requestAnimationFrame(() => svg.classList.remove('no-tween'));
    }

    const fromPointer = e => {
      const r = svg.getBoundingClientRect();
      if (!r.width) return;
      const x = ((e.clientX - r.left) / r.width) * W;
      const day = clamp(Math.round(((x - pad.l) / (W - pad.l - pad.r)) * CHART.days), 0, CHART.days);
      range.value = String(day);
      scrub(day);
    };
    svg.addEventListener('pointermove', fromPointer);
    svg.addEventListener('pointerdown', fromPointer);
    range.addEventListener('input', () => scrub(range.value));

    let lastWidth = 0;
    const onResize = () => {
      const w = Math.round(box.clientWidth);
      if (w && w !== lastWidth) { lastWidth = w; redrawStatic(); }
    };
    if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(box);
    else window.addEventListener('resize', onResize);
    surfaceListeners.push(update);
    layout();
    update();
  })();

  /* ===================== Ratings and avatars ===================== */
  $$('[data-rating]').forEach(host => {
    const n = Number(host.dataset.rating) || 0;
    for (let i = 0; i < 5; i++) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      if (i >= n) svg.setAttribute('class', 'is-off');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', '#i-star');
      svg.appendChild(use);
      host.appendChild(svg);
    }
  });
  // Abstract avatars: two arcs and a dot, colors picked from the seed.
  const AVATAR_COLORS = ['#E2661E', '#F2C14E', '#2F4858', '#A8440E', '#4C6B80', '#D88A31'];
  $$('.avatar[data-seed]').forEach(host => {
    const s = Number(host.dataset.seed) || 1;
    const c = i => AVATAR_COLORS[(s * (i + 3)) % AVATAR_COLORS.length];
    host.innerHTML = `<svg viewBox="0 0 44 44" focusable="false"><rect width="44" height="44" fill="${c(0)}"/>` +
      `<circle cx="${10 + (s % 5) * 5}" cy="44" r="${18 + (s % 3) * 3}" fill="${c(1)}"/>` +
      `<circle cx="${30 - (s % 4) * 3}" cy="${12 + (s % 3) * 3}" r="6" fill="${c(2)}"/></svg>`;
  });

  /* ===================== Review filter ===================== */
  (function initReviews() {
    const buttons = $$('[data-review-filter] [data-filter]');
    const cards = $$('[data-review-grid] .review');
    const count = $('[data-review-count]');
    buttons.forEach(b => b.addEventListener('click', () => {
      const f = b.dataset.filter;
      buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      let shown = 0;
      cards.forEach(card => {
        const on = f === 'all' || card.dataset.role === f;
        card.hidden = !on;
        if (on) { shown += 1; card.classList.add('is-in'); }
      });
      if (count) count.textContent = T('Showing {n} reviews', { n: shown });
    }));
  })();

  /* ===================== FAQ accordion ===================== */
  $$('[data-accordion] .acc').forEach(item => {
    const btn = $('button', item);
    if (!btn) return;
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      item.classList.toggle('is-open', open);
    });
  });

  /* ===================== Navigation menu ===================== */
  (function initNav() {
    const nav = $('[data-nav]'), btn = $('[data-menu-btn]');
    if (!nav || !btn) return;
    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
    };
    btn.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    $$('.nav__links a', nav).forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); btn.focus(); }
    });
  })();

  /* ===================== Sticky buy bar (phones) ===================== */
  (function initBuybar() {
    const bar = $('[data-buybar]'), hero = $('[data-hero]');
    if (!bar || !hero) return;
    if (!hasIO) { bar.classList.add('is-visible'); return; }
    new IntersectionObserver(entries => entries.forEach(e => {
      bar.classList.toggle('is-visible', !e.isIntersecting && e.boundingClientRect.top < 0);
    })).observe(hero);
  })();

  /* ===================== Reveal on scroll ===================== */
  (function initReveal() {
    const items = $$('[data-reveal]');
    const chartCard = $('[data-chart-card]');
    if (!hasIO || reduced()) {
      items.forEach(i => i.classList.add('is-in'));
      if (chartCard) chartCard.classList.add('is-in');
      return;
    }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), REVEAL);
    items.forEach(i => io.observe(i));
  })();

  /* ===================== Newsletter ===================== */
  (function initNews() {
    const form = $('[data-news]'), input = $('[data-news-input]'), msg = $('[data-news-msg]');
    if (!form || !input || !msg) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.value.trim());
      input.setAttribute('aria-invalid', String(!ok));
      msg.textContent = ok ? T("You're on the list. The next issue lands on Thursday.") : T('Enter a valid email address.');
      if (ok) form.reset();
      else input.focus();
    });
  })();

  /* ===================== Start ===================== */
  setSurface(document.body.dataset.surface || DEFAULT_SURFACE, false);
  setSize(DEFAULT_SIZE, false);
  renderCart(false);
})();
