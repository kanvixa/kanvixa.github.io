'use strict';

/* Velmiro Roasters · Altamira Lot 17 · sales page behavior */
(() => {
  /* ---------- Options ---------- */
  const BASE_PRICE = { 250: 19, 500: 34, 1000: 62 };   // one-time price per size, USD
  const SUB_DISCOUNT = 0.15;                             // subscribe-and-save discount
  const FREE_SHIP_AT = 40;                               // free shipping threshold, USD
  const DOSE = { whole: 15, espresso: 18, filter: 15, french: 16 }; // grams per cup, by grind
  const BAG_SCALE = { 250: 0.9, 500: 1, 1000: 1.08 };    // bag size on the stage, by weight
  const GRIND_NAME = { whole: 'Whole bean', espresso: 'Espresso', filter: 'Filter', french: 'French press' };
  const GRIND_HINT = {
    whole: 'Grind fresh for the most aroma',
    espresso: 'Fine, for machines and moka pots',
    filter: 'Medium, for pour-over and drip',
    french: 'Coarse, for immersion and cold brew',
  };
  const SIZE_LABEL = { 250: '250 g', 500: '500 g', 1000: '1 kg' };
  const BUY_LOADING_MS = 700;
  const BUY_DONE_MS = 1800;
  const TOAST_MS = 2800;
  const LIVE_DEBOUNCE_MS = 450;
  const ROLL_STAGGER_MS = 70;
  const BUYBAR_QUERY = '(max-width: 899px)';
  const TIMER_TICK_MS = 200;

  /* Particle cascade inside the bag window (viewBox units of the bag SVG) */
  const WIN_L = 74, WIN_R = 246, WIN_B = 382;
  const BED_FLOOR = 400;              // the bed path closes below the window
  const PARTICLE_COUNT = 48;
  const BEANS_PER_ROW = 8;
  const PARTICLE_MS = 760;            // duration of one particle's morph
  const CASCADE_MS = 420;             // delay spread from the left edge to the right edge
  const PARTICLE_JITTER_MS = 140;
  const PARTICLE_HOP = 16;            // how far a particle lifts while it morphs
  const GRIND_LOOK = {
    whole:    { rx: 10.5, ry: 7,   crease: 1, bed: BED_FLOOR, tex: null },
    espresso: { rx: 1.7,  ry: 1.7, crease: 0, bed: 314, tex: 'tex-espresso' },
    filter:   { rx: 2.8,  ry: 2.6, crease: 0, bed: 318, tex: 'tex-filter' },
    french:   { rx: 4.4,  ry: 3.8, crease: 0, bed: 322, tex: 'tex-french' },
  };
  const BEAN_COLORS = ['#3E2314', '#4A2A18', '#5A341F', '#2F1A0F'];
  const GROUND_COLORS = ['#6B4027', '#8A5734', '#4B2C1A', '#7A4B2E'];

  /* Flavor wheel */
  const WHEEL = [
    { family: 'Fruity', color: '#E8562A', ink: '#1C1410', notes: [['apple', 'Red apple'], ['orange', 'Orange zest'], [null, 'Berry']] },
    { family: 'Sweet', color: '#F2B544', ink: '#1C1410', notes: [['panela', 'Panela'], ['caramel', 'Caramel'], [null, 'Honey']] },
    { family: 'Cocoa & nut', color: '#8A5433', ink: '#F4EDE4', notes: [['chocolate', 'Milk chocolate'], ['hazelnut', 'Hazelnut'], [null, 'Almond']] },
    { family: 'Floral & spice', color: '#7A9E7E', ink: '#1C1410', notes: [[null, 'Jasmine'], [null, 'Black tea'], [null, 'Cinnamon']] },
  ];
  const WHEEL_C = 180, WHEEL_R0 = 54, WHEEL_R1 = 98, WHEEL_R2 = 100, WHEEL_R3 = 176;
  const LABEL_MAX = 10;           // largest label size, viewBox units
  const LABEL_CHAR_W = 0.6;       // average glyph width as a fraction of the font size
  const LABEL_SPLIT_BELOW = 9.6;  // a label that would shrink below this size wraps onto two lines (keeps phone labels legible)
  const INNER_LABEL_W = 96;       // room for a family name along the inner ring
  const OUTER_LABEL_W = WHEEL_R3 - WHEEL_R2 - 6; // room for a note name across the outer ring

  /* ---------- Helpers ---------- */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fmt = (key, vars) => T(key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const IS_PT = window.KX_LANG === 'pt';
  const moneyFmt = new Intl.NumberFormat(IS_PT ? 'pt-BR' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const money = n => (IS_PT ? 'US$ ' : '$') + moneyFmt.format(n);
  const round2 = n => Math.round(n * 100) / 100;
  const clamp01 = n => (n < 0 ? 0 : n > 1 ? 1 : n);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const svgEl = (tag, attrs = {}) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  };
  const htmlEl = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const mq = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
  const onMq = (m, fn) => {
    if (typeof m.addEventListener === 'function') m.addEventListener('change', fn);
    else if (typeof m.addListener === 'function') m.addListener(fn);
  };
  const reduceMq = mq('(prefers-reduced-motion: reduce)');
  const reduced = () => reduceMq.matches;
  const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const seeded = seed => () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  /* ---------- Toast ---------- */
  const toastEl = $('#toast');
  let toastTimer = 0;
  function toast(text) {
    clearTimeout(toastTimer);
    toastEl.textContent = text;
    void toastEl.offsetWidth;
    toastEl.classList.add('is-visible');
    toastTimer = setTimeout(() => {
      toastEl.classList.remove('is-visible');
      toastTimer = setTimeout(() => { toastEl.textContent = ''; }, 400);
    }, TOAST_MS);
  }

  /* ---------- Navigation ---------- */
  const navToggle = $('.nav__toggle');
  const navMenu = $('#nav-menu');
  function setMenu(open) {
    navMenu.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
  }
  navToggle.addEventListener('click', () => setMenu(navToggle.getAttribute('aria-expanded') !== 'true'));
  navMenu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });

  /* ---------- Cart ---------- */
  const cartBtn = $('#cart-btn');
  const cartPanel = $('#cart-panel');
  const cartCount = $('#cart-count');
  const cartLines = $('#cart-lines');
  const cartEmpty = $('#cart-empty');
  const cartFoot = $('#cart-foot');
  const cartSubtotal = $('#cart-subtotal');
  const cart = [];

  function setCart(open) {
    cartPanel.hidden = !open;
    cartBtn.setAttribute('aria-expanded', String(open));
  }
  function renderCart(bump) {
    const qty = cart.reduce((s, l) => s + l.qty, 0);
    const total = cart.reduce((s, l) => s + l.qty * l.price, 0);
    cartCount.textContent = String(qty);
    cartBtn.setAttribute('aria-label', qty === 1 ? T('Cart, 1 item') : fmt('Cart, {n} items', { n: qty }));
    cartEmpty.hidden = qty > 0;
    cartFoot.hidden = qty === 0;
    cartSubtotal.textContent = money(total);
    cartLines.textContent = '';
    for (const l of cart) {
      const li = htmlEl('li');
      li.append(htmlEl('span', null, l.qty > 1 ? `${l.name} × ${l.qty}` : l.name), htmlEl('strong', null, money(l.qty * l.price)), htmlEl('small', null, l.detail));
      cartLines.append(li);
    }
    if (bump && !reduced()) {
      cartCount.classList.remove('is-bump');
      void cartCount.offsetWidth;
      cartCount.classList.add('is-bump');
    }
  }
  function addToCart(key, name, detail, price) {
    const found = cart.find(l => l.key === key);
    if (found) found.qty += 1;
    else cart.push({ key, name, detail, price, qty: 1 });
    renderCart(true);
    toast(fmt('{name} added to your cart.', { name }));
  }
  cartBtn.addEventListener('click', e => { e.stopPropagation(); setCart(cartPanel.hidden); });
  $('#checkout-btn').addEventListener('click', () => { setCart(false); cartBtn.focus(); toast(T('This is a demo store, so checkout stops here.')); });

  document.addEventListener('click', e => {
    if (!cartPanel.hidden && !e.target.closest('.cart-wrap')) setCart(false);
    if (navMenu.classList.contains('is-open') && !e.target.closest('.nav__nav')) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!cartPanel.hidden) { setCart(false); cartBtn.focus(); }
    if (navMenu.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
  });

  /* ---------- Bag particles: whole beans to powder ---------- */
  const particleLayer = $('#bag-particles');
  const bedPath = $('#bag-bed');
  const targets = {};
  const nodes = [];
  let current = [];
  let bedY = BED_FLOOR;
  let morphRaf = 0;

  const surface = (x, top) => top + Math.sin(x * 0.055) * 3 + Math.sin(x * 0.021 + 1.3) * 2;

  function buildTargets() {
    Object.keys(GRIND_LOOK).forEach((g, gi) => {
      const look = GRIND_LOOK[g];
      const rnd = seeded(1709 + gi * 97);
      const list = [];
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        let x, y, rot;
        if (g === 'whole') {
          const row = Math.floor(i / BEANS_PER_ROW), col = i % BEANS_PER_ROW;
          x = 82 + col * 21.5 + (row % 2) * 10 + (rnd() - 0.5) * 4;
          y = WIN_B - 10 - row * 13 + (rnd() - 0.5) * 4;
          rot = (rnd() - 0.5) * 80;
        } else {
          x = WIN_L + 4 + rnd() * (WIN_R - WIN_L - 8);
          y = surface(x, look.bed) - look.ry * 0.4 + rnd() * 26;
          rot = rnd() * 180;
        }
        const palette = g === 'whole' ? BEAN_COLORS : GROUND_COLORS;
        const c = hexRgb(palette[g === 'whole' ? i % palette.length : Math.floor(rnd() * palette.length)]);
        list.push({ x, y, rot, rx: look.rx, ry: look.ry, cr: look.crease, c });
      }
      targets[g] = list;
    });
  }

  function buildParticles() {
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const g = svgEl('g');
      const body = svgEl('ellipse', { cx: 0, cy: 0 });
      const crease = svgEl('path', { class: 'bean-crease', d: 'M-.8 .25C-.3-.3.3.3.8-.25', 'vector-effect': 'non-scaling-stroke' });
      g.append(body, crease);
      particleLayer.append(g);
      nodes.push({ g, body, crease });
    }
  }

  function drawParticle(i, p) {
    const n = nodes[i];
    n.g.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.rot.toFixed(1)})`);
    n.body.setAttribute('rx', p.rx.toFixed(2));
    n.body.setAttribute('ry', p.ry.toFixed(2));
    n.body.setAttribute('fill', `rgb(${p.c.map(Math.round).join(',')})`);
    n.crease.setAttribute('transform', `scale(${(p.rx * 0.95).toFixed(2)} ${(p.ry * 0.7).toFixed(2)})`);
    n.crease.setAttribute('opacity', p.cr.toFixed(2));
  }

  function drawBed(top) {
    let d = `M70 ${surface(70, top).toFixed(1)}`;
    for (let x = 82; x <= 250; x += 12) d += `L${x} ${surface(x, top).toFixed(1)}`;
    bedPath.setAttribute('d', `${d}L250 ${BED_FLOOR}L70 ${BED_FLOOR}Z`);
  }

  const copy = p => ({ x: p.x, y: p.y, rot: p.rot, rx: p.rx, ry: p.ry, cr: p.cr, c: p.c.slice() });

  function morphTo(grind, instant) {
    const look = GRIND_LOOK[grind];
    const to = targets[grind];
    if (look.tex) bedPath.setAttribute('fill', `url(#${look.tex})`);
    cancelAnimationFrame(morphRaf);

    if (instant || reduced() || !current.length) {
      current = to.map(copy);
      current.forEach((p, i) => drawParticle(i, p));
      bedY = look.bed;
      drawBed(bedY);
      return;
    }

    const from = current.map(copy);
    const bedFrom = bedY;
    const delays = to.map(p => ((p.x - WIN_L) / (WIN_R - WIN_L)) * CASCADE_MS + Math.random() * PARTICLE_JITTER_MS);
    const total = Math.max(...delays) + PARTICLE_MS;
    const start = performance.now();

    const frame = now => {
      const elapsed = now - start;
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const t = clamp01((elapsed - delays[i]) / PARTICLE_MS);
        if (t === 0) continue;
        const a = from[i], b = to[i], s = easeInOut(t), m = easeOut(t), p = current[i];
        p.x = lerp(a.x, b.x, m);
        p.y = lerp(a.y, b.y, m) - PARTICLE_HOP * Math.sin(Math.PI * t);
        p.rot = lerp(a.rot, b.rot, m);
        p.rx = lerp(a.rx, b.rx, s);
        p.ry = lerp(a.ry, b.ry, s);
        p.cr = lerp(a.cr, b.cr, s);
        p.c = a.c.map((v, k) => lerp(v, b.c[k], s));
        drawParticle(i, p);
      }
      bedY = lerp(bedFrom, look.bed, easeOut(clamp01(elapsed / total)));
      drawBed(bedY);
      if (elapsed < total) morphRaf = requestAnimationFrame(frame);
      else morphRaf = 0;
    };
    morphRaf = requestAnimationFrame(frame);
  }

  /* ---------- Rolling per-cup counter ---------- */
  const roll = $('#cup-roll');
  const cupSr = htmlEl('span', 'sr-only');
  roll.before(cupSr);

  function rollTo(text) {
    const chars = Array.from(text);
    const isDigit = c => c >= '0' && c <= '9';
    const sig = chars.map(c => (isDigit(c) ? '#' : c)).join('');
    const rebuilt = roll.dataset.sig !== sig;
    if (rebuilt) {
      roll.textContent = '';
      for (const c of chars) {
        if (isDigit(c)) {
          const col = htmlEl('span', 'roll__col');
          const strip = htmlEl('span', 'roll__strip');
          for (let d = 0; d < 10; d++) strip.append(htmlEl('span', null, String(d)));
          col.append(strip);
          roll.append(col);
        } else roll.append(htmlEl('span', 'roll__sym', c));
      }
      roll.dataset.sig = sig;
      roll.classList.add('is-instant');
    }
    const digits = chars.filter(isDigit);
    $$('.roll__strip', roll).forEach((s, i) => {
      s.style.setProperty('--d', digits[i]);
      s.style.setProperty('--delay', `${i * ROLL_STAGGER_MS}ms`);
    });
    if (rebuilt) { void roll.offsetWidth; roll.classList.remove('is-instant'); }
  }

  /* ---------- Buy box ---------- */
  const form = $('#buy-form');
  const cadence = $('#cadence');
  const cadenceRow = $('#cadence-row');
  const priceNow = $('#price-now');
  const priceWas = $('#price-was');
  const cupCount = $('#cup-count');
  const bagWrap = $('#bag-wrap');
  const bagGrind = $('#bag-grind');
  const bagWeight = $('#bag-weight');
  const bagSub = $('#bag-sub');
  const grindHint = $('#grind-hint');
  const buyBtn = $('#buy-btn');
  const buyLabel = $('#buy-label');
  const shipHint = $('#ship-hint');
  const buyLive = $('#buy-live');
  let lastGrind = null;
  let buyBusy = false;
  let liveTimer = 0;

  function readState() {
    const val = n => form.querySelector(`input[name="${n}"]:checked`).value;
    const grind = val('grind'), size = Number(val('size')), plan = val('plan');
    const unit = BASE_PRICE[size];
    const sub = round2(unit * (1 - SUB_DISCOUNT));
    const price = plan === 'subscribe' ? sub : unit;
    const cups = Math.floor(size / DOSE[grind]);
    return { grind, size, plan, weeks: cadence.value, unit, sub, price, cups, perCup: price / cups };
  }

  function summaryText(s) {
    const plan = s.plan === 'subscribe' ? fmt('Every {n} weeks', { n: s.weeks }) : T('One-time');
    return `${SIZE_LABEL[s.size]} · ${T(GRIND_NAME[s.grind])} · ${plan}`;
  }

  // Shrinks long grind names (Portuguese) so they never collide with the weight on the label.
  function fitGrindLabel() {
    bagGrind.removeAttribute('textLength');
    bagGrind.removeAttribute('lengthAdjust');
    try {
      const max = 148 - bagWeight.getComputedTextLength() - 12;
      if (bagGrind.getComputedTextLength() > max) {
        bagGrind.setAttribute('textLength', String(max));
        bagGrind.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
    } catch (err) { /* text not rendered yet */ }
  }

  function update(opts = {}) {
    const s = readState();
    const subscribed = s.plan === 'subscribe';

    priceNow.textContent = money(s.price);
    priceWas.textContent = money(s.unit);
    priceWas.hidden = !subscribed;
    $$('[data-size-price]').forEach(n => {
      const u = BASE_PRICE[n.dataset.sizePrice];
      n.textContent = money(subscribed ? round2(u * (1 - SUB_DISCOUNT)) : u);
    });
    $('[data-plan-price="once"]').textContent = money(s.unit);
    $('[data-plan-price="subscribe"]').textContent = money(s.sub);

    rollTo(money(s.perCup));
    cupSr.textContent = `${money(s.perCup)} `;
    cupCount.textContent = fmt('{n} cups', { n: s.cups });

    bagGrind.textContent = T(GRIND_NAME[s.grind]);
    bagWeight.textContent = SIZE_LABEL[s.size];
    fitGrindLabel();
    bagSub.classList.toggle('is-on', subscribed);
    bagWrap.style.setProperty('--bag-scale', String(BAG_SCALE[s.size]));
    grindHint.textContent = T(GRIND_HINT[s.grind]);

    cadence.disabled = !subscribed;
    cadenceRow.classList.toggle('is-disabled', !subscribed);
    if (!buyBusy) buyLabel.textContent = T(subscribed ? 'Start subscription' : 'Add to cart');

    shipHint.textContent = s.price >= FREE_SHIP_AT
      ? T('Free shipping on this order')
      : fmt('{amount} away from free shipping', { amount: money(round2(FREE_SHIP_AT - s.price)) });

    $$('[data-summary]').forEach(n => { n.textContent = summaryText(s); });
    $$('[data-summary-price]').forEach(n => { n.textContent = money(s.price); });

    if (s.grind !== lastGrind) {
      morphTo(s.grind, opts.instant);
      lastGrind = s.grind;
    }

    if (!opts.instant) {
      clearTimeout(liveTimer);
      liveTimer = setTimeout(() => {
        buyLive.textContent = `${summaryText(s)}. ${money(s.price)}, ${money(s.perCup)} ${T('per cup')}.`;
      }, LIVE_DEBOUNCE_MS);
    }
  }

  form.addEventListener('change', () => update());

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (buyBusy) return;
    buyBusy = true;
    const s = readState();
    buyBtn.classList.add('is-loading');
    buyBtn.setAttribute('aria-busy', 'true');
    setTimeout(() => {
      buyBtn.classList.remove('is-loading');
      buyBtn.removeAttribute('aria-busy');
      buyBtn.classList.add('is-done');
      buyLabel.textContent = T('Added to cart');
      addToCart(`lot17-${s.grind}-${s.size}-${s.plan}-${s.weeks}`, T('Altamira Lot 17'), summaryText(s), s.price);
      setTimeout(() => {
        buyBtn.classList.remove('is-done');
        buyBusy = false;
        update({ instant: true });
      }, BUY_DONE_MS);
    }, BUY_LOADING_MS);
  });

  function setGrind(value) {
    const input = form.querySelector(`input[name="grind"][value="${value}"]`);
    if (!input) return;
    input.checked = true;
    update();
    const msg = fmt('Bag set to {grind}.', { grind: T(GRIND_NAME[value]) });
    $('#brew-live').textContent = msg;
    toast(msg);
  }
  $$('[data-set-grind]').forEach(b => b.addEventListener('click', () => setGrind(b.dataset.setGrind)));

  function goToBuy() {
    const title = $('#product-title');
    $('#buy').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    title.focus({ preventScroll: true });
  }
  $$('[data-go-buy]').forEach(b => b.addEventListener('click', goToBuy));

  /* ---------- Sticky buy bar (phones) ---------- */
  const buybar = $('#buybar');
  const barMq = mq(BUYBAR_QUERY);
  let buyPassed = false;
  function syncBar() {
    const show = barMq.matches && buyPassed;
    buybar.classList.toggle('is-visible', show);
    buybar.setAttribute('aria-hidden', String(!show));
    buybar.inert = !show;
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      buyPassed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
      syncBar();
    }).observe($('#buy'));
  }
  onMq(barMq, syncBar);

  /* ---------- Flavor wheel and tasting notes ---------- */
  const wheel = $('#wheel');
  const segByNote = {};

  function sector(r0, r1, a0, a1) {
    const rad = Math.PI / 180;
    const pt = (r, a) => `${(WHEEL_C + r * Math.cos(a * rad)).toFixed(2)} ${(WHEEL_C + r * Math.sin(a * rad)).toFixed(2)}`;
    return `M${pt(r1, a0)}A${r1} ${r1} 0 0 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0} ${r0} 0 0 0 ${pt(r0, a0)}Z`;
  }
  // Splits a label at the word break that keeps both lines as even as possible.
  function splitBalanced(text) {
    const words = text.split(' ');
    let best = [text], bestLen = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const len = Math.max(a.length, b.length);
      if (len < bestLen) { bestLen = len; best = [a, b]; }
    }
    return best;
  }
  function label(text, r, a, tangential, maxW, fill) {
    const rad = a * Math.PI / 180;
    const x = WHEEL_C + r * Math.cos(rad), y = WHEEL_C + r * Math.sin(rad);
    let rot = tangential ? a + 90 : a;
    if (tangential ? Math.sin(rad) > 0.01 : Math.cos(rad) < -0.01) rot += 180;
    const sizeFor = len => Math.min(LABEL_MAX, maxW / (len * LABEL_CHAR_W));
    let lines = [text];
    let size = sizeFor(text.length);
    if (size < LABEL_SPLIT_BELOW && text.includes(' ')) {
      lines = splitBalanced(text);
      size = sizeFor(Math.max(...lines.map(l => l.length)));
    }
    const t = svgEl('text', {
      class: 'wheel__label', x: x.toFixed(2), y: y.toFixed(2), 'text-anchor': 'middle', 'dominant-baseline': 'central',
      transform: `rotate(${rot.toFixed(1)} ${x.toFixed(2)} ${y.toFixed(2)})`, 'font-size': size.toFixed(2), fill,
    });
    lines.forEach((line, i) => {
      const dy = i === 0 ? `${(-(lines.length - 1) * 0.55).toFixed(2)}em` : '1.1em';
      const span = svgEl('tspan', { x: x.toFixed(2), dy });
      span.textContent = line;
      t.append(span);
    });
    return t;
  }

  function buildWheel() {
    WHEEL.forEach((fam, fi) => {
      const start = -90 + fi * 90;
      const famG = svgEl('g');
      famG.append(svgEl('path', { d: sector(WHEEL_R0, WHEEL_R1, start, start + 90), fill: fam.color, stroke: '#FBF7F1', 'stroke-width': '1.5' }));
      famG.append(label(T(fam.family), (WHEEL_R0 + WHEEL_R1) / 2, start + 45, true, INNER_LABEL_W, fam.ink));
      wheel.append(famG);
      fam.notes.forEach(([id, name], ni) => {
        const a0 = start + ni * 30;
        const g = svgEl('g', { class: id ? 'wheel__seg' : 'wheel__seg is-off' });
        g.append(svgEl('path', { d: sector(WHEEL_R2, WHEEL_R3, a0, a0 + 30), fill: fam.color }));
        g.append(label(T(name), (WHEEL_R2 + WHEEL_R3) / 2, a0 + 15, false, OUTER_LABEL_W, fam.ink));
        if (id) {
          g.style.cursor = 'pointer';
          g.addEventListener('click', () => selectNote(id));
          segByNote[id] = g;
        }
        wheel.append(g);
      });
    });
    wheel.append(svgEl('circle', { cx: WHEEL_C, cy: WHEEL_C, r: WHEEL_R0 - 2, fill: '#1C1410' }));
    const num = svgEl('text', { class: 'wheel__num', x: WHEEL_C, y: WHEEL_C + 4, 'text-anchor': 'middle' });
    num.textContent = '6';
    const cap = svgEl('text', { class: 'wheel__cap', x: WHEEL_C, y: WHEEL_C + 20, 'text-anchor': 'middle' });
    cap.textContent = T('In this cup');
    wheel.append(num, cap);
  }

  function selectNote(id) {
    $$('.note-pick').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.note === id)));
    $$('[data-note-detail]').forEach(d => { d.hidden = d.dataset.noteDetail !== id; });
    Object.entries(segByNote).forEach(([k, g]) => { if (k !== id) g.classList.remove('is-active'); });
    const seg = segByNote[id];
    if (seg && !seg.classList.contains('is-active')) {
      // SVG paints in document order: move the segment last so its enlarged edge sits over its neighbours.
      // It never reaches the hub, so drawing after the hub is safe. The reflow lets the scale transition start from rest.
      wheel.append(seg);
      void seg.getBoundingClientRect();
      seg.classList.add('is-active');
    }
  }
  $$('.note-pick').forEach(b => b.addEventListener('click', () => selectNote(b.dataset.note)));

  /* ---------- Brew guide tabs ---------- */
  const tabs = $$('.tab');
  function selectTab(tab, focus) {
    tabs.forEach(t => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', e => {
      const map = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (!(e.key in map)) return;
      e.preventDefault();
      selectTab(tabs[(map[e.key] + tabs.length) % tabs.length], true);
    });
  });

  /* ---------- Brew timers ---------- */
  const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $$('[data-timer]').forEach(root => {
    const total = Number(root.dataset.seconds);
    const time = $('.timer__time', root);
    const toggle = $('[data-timer-toggle]', root);
    const reset = $('[data-timer-reset]', root);
    const done = $('.timer__done', root);
    let remainingMs = total * 1000, endAt = 0, interval = 0;

    const paint = () => {
      time.textContent = clock(Math.ceil(remainingMs / 1000));
      root.style.setProperty('--p', String(1 - remainingMs / (total * 1000)));
    };
    const stop = () => { clearInterval(interval); interval = 0; };
    const tick = () => {
      remainingMs = Math.max(0, endAt - Date.now());
      paint();
      if (remainingMs === 0) {
        stop();
        root.classList.add('is-done');
        done.hidden = false;
        toggle.textContent = T('Start timer');
        $('#brew-live').textContent = done.textContent;
      }
    };
    const restart = () => {
      stop();
      remainingMs = total * 1000;
      root.classList.remove('is-done');
      done.hidden = true;
      toggle.textContent = T('Start timer');
      paint();
    };
    toggle.addEventListener('click', () => {
      if (interval) {
        stop();
        remainingMs = Math.max(0, endAt - Date.now());
        toggle.textContent = T('Resume');
        return;
      }
      if (remainingMs === 0) restart();
      endAt = Date.now() + remainingMs;
      interval = setInterval(tick, TIMER_TICK_MS);
      toggle.textContent = T('Pause');
    });
    reset.addEventListener('click', restart);
    paint();
  });

  /* ---------- Reviews ---------- */
  const reviews = $$('.review');
  const filter = { stars: 'all', brew: 'all' };
  const reviewCount = $('#review-count');
  const reviewEmpty = $('#review-empty');
  const reviewList = $('#review-list');

  function applyFilters() {
    let shown = 0;
    reviews.forEach(r => {
      const stars = Number(r.dataset.stars);
      const okStars = filter.stars === 'all' || (filter.stars === 'low' ? stars <= 3 : stars === Number(filter.stars));
      const okBrew = filter.brew === 'all' || r.dataset.brew === filter.brew;
      r.hidden = !(okStars && okBrew);
      if (!r.hidden) shown++;
    });
    reviewList.hidden = shown === 0;
    reviewEmpty.hidden = shown !== 0;
    reviewCount.textContent = fmt('Showing {n} of {total} reviews', { n: shown, total: reviews.length });
  }
  function setChip(group, value) {
    filter[group] = value;
    $$(`.chip[data-filter="${group}"]`).forEach(c => c.setAttribute('aria-pressed', String(c.dataset.value === value)));
  }
  $$('.chip').forEach(c => c.addEventListener('click', () => { setChip(c.dataset.filter, c.dataset.value); applyFilters(); }));
  $('#review-clear').addEventListener('click', () => {
    setChip('stars', 'all');
    setChip('brew', 'all');
    applyFilters();
    $('.chip[data-filter="stars"]').focus();
  });
  $$('.helpful').forEach(b => b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    $('.helpful__n', b).textContent = String(Number(b.dataset.count) + (on ? 1 : 0));
  }));

  /* ---------- Bundles ---------- */
  $$('[data-add]').forEach(b => b.addEventListener('click', () => {
    const card = b.closest('.bundle');
    const name = $('.bundle__name', card).textContent.trim();
    addToCart(`bundle-${name}`, name, T('Bundle'), Number(b.dataset.price));
  }));

  /* ---------- Newsletter ---------- */
  const news = $('#news-form');
  const newsEmail = $('#news-email');
  const newsMsg = $('#news-msg');
  news.addEventListener('submit', e => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newsEmail.value.trim());
    newsEmail.setAttribute('aria-invalid', String(!ok));
    newsMsg.textContent = T(ok ? "You're on the list. Roast notes arrive on the first of the month." : 'Enter a valid email address.');
    if (ok) news.reset(); else newsEmail.focus();
  });
  newsEmail.addEventListener('input', () => newsEmail.removeAttribute('aria-invalid'));

  /* ---------- Scroll reveal ---------- */
  const revealEls = $$('[data-reveal]');
  if (!reduced() && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      io.unobserve(en.target);
    }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else revealEls.forEach(el => el.classList.add('is-in'));

  /* ---------- Init ---------- */
  buildTargets();
  buildParticles();
  buildWheel();
  selectNote('apple');
  renderCart(false);
  update({ instant: true });
  applyFilters();
  syncBar();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitGrindLabel).catch(() => {});
})();
