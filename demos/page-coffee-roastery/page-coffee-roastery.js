'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROAST_START = 48;                       // used when the slider has no value
  const ROAST_STOPS = [[0, '#E9D3A6'], [20, '#D29A55'], [42, '#9A5527'], [65, '#5E2E18'], [85, '#3A1D11'], [100, '#1D110B']];
  const DROP_TEMP = { base: 196, perPoint: 0.3 }; // °C at roast 0 and per slider point
  const TICKER_MS = 2600;
  const TICKER_ORDER = ['mirador', 'gedeo', 'gatanga', 'ceiba', 'tres', 'gayo'];
  const ORIGIN_ORDER = ['ceiba', 'mirador', 'tres', 'gatanga', 'gedeo', 'gayo'];
  const ORIGIN_START = 'mirador';
  const ROASTERY = { lon: 11, lat: 59 };
  const MAP_DOT_STEP = 2.4;                     // map units between land dots
  const FREE_SHIPPING_AT = 40;
  const CAFE_CUP_PRICE = 4.75;
  const COMMODITY_PER_KG = 3.6;
  const PAY_SCALE_MAX = 10;                     // $/kg that fills the farm price bar
  const WEEKS_PER_MONTH = 52 / 12;
  const CUPS_MIN = 1;
  const CUPS_MAX = 8;
  const TOAST_MS = 2800;
  const ADDED_MS = 1400;
  const FLIP_MS = 460;
  const PRICE_TWEEN_MS = 420;
  const SPOT_MS = 1800;
  const TILT = { y: 14, x: 10 };                // max degrees of hero bag tilt
  const BAG_WORDMARK = 'KESTROVA';              // brand line printed on every bag label

  const LEVELS = [
    { max: 19, name: 'Light', notes: 'Florals, citrus and a tea-like body.' },
    { max: 39, name: 'Medium-light', notes: 'Red fruit, honey and a bright, juicy finish.' },
    { max: 59, name: 'Medium', notes: 'Caramel, milk chocolate and a rounded body.' },
    { max: 79, name: 'Medium-dark', notes: 'Hazelnut, cocoa and a syrupy body.' },
    { max: 100, name: 'Dark', notes: 'Dark chocolate, spice and a heavy body.' },
  ];

  const CATEGORIES = [
    { name: 'Floral', color: '#A3405F', notes: [['jasmine', 'Jasmine'], ['bergamot', 'Bergamot'], ['black-tea', 'Black tea']] },
    { name: 'Fruity', color: '#A63A2A', notes: [['blueberry', 'Blueberry'], ['blackcurrant', 'Blackcurrant'], ['citrus', 'Citrus']] },
    { name: 'Sweet', color: '#93560F', notes: [['honey', 'Honey'], ['caramel', 'Caramel'], ['brown-sugar', 'Brown sugar']] },
    { name: 'Roasty', color: '#5A2E17', notes: [['hazelnut', 'Hazelnut'], ['dark-cocoa', 'Dark cocoa'], ['spice', 'Spice']] },
  ];

  const PRODUCTS = [
    { id: 'gedeo', name: 'Gedeo Bloom', roast: 18, price: 21, notes: ['bergamot', 'blueberry', 'jasmine'], region: 'Gedeo', country: 'Ethiopia', process: 'Washed',
      farm: { name: 'Hirkoo Washing Station', producer: 'Abebe Dinku', since: 2019, lon: 38.3, lat: 6.1, altitude: 2150, variety: 'Ethiopian landraces', harvest: 'Nov to Jan', paid: 8.6,
        story: "Around 800 smallholders deliver ripe cherry to Abebe's station. Every lot is floated twice before washing, which is where that clean, tea-like cup comes from." } },
    { id: 'gatanga', name: 'Gatanga Red', roast: 28, price: 23, notes: ['blackcurrant', 'citrus', 'brown-sugar'], region: "Murang'a", country: 'Kenya', process: 'Double fermented',
      farm: { name: 'Kiriti Hill Factory', producer: 'Wanjiru Kamau', since: 2020, lon: 37.0, lat: -0.9, altitude: 1800, variety: 'SL28, SL34', harvest: 'Oct to Dec', paid: 9.2,
        story: 'Wanjiru ferments every lot twice: a day dry, then a second soak in clean river water. It turns the blackcurrant up and keeps the acidity bright.' } },
    { id: 'ceiba', name: 'Ceiba Sunrise', roast: 38, price: 18, notes: ['honey', 'black-tea', 'hazelnut'], region: 'Huehuetenango', country: 'Guatemala', process: 'Washed',
      farm: { name: 'Finca Las Ceibas', producer: 'Rosa Ixcoy', since: 2018, lon: -91.5, lat: 15.3, altitude: 1650, variety: 'Bourbon, Caturra', harvest: 'Dec to Mar', paid: 7.2,
        story: "Rosa's family grows under the shade of old ceiba trees on a steep ridge. Cherries are picked in five passes, so only the ripest ones make the lot." } },
    { id: 'mirador', name: 'Mirador', roast: 52, price: 17, notes: ['caramel', 'hazelnut', 'citrus'], region: 'Huila', country: 'Colombia', process: 'Washed',
      farm: { name: 'Finca El Mirador', producer: 'Luz Marina Ortega', since: 2017, lon: -75.6, lat: 2.2, altitude: 1750, variety: 'Caturra, Castillo', harvest: 'Oct to Jan', paid: 7.9,
        story: 'Luz Marina dries every lot on raised beds under a canopy she built with our first season premium. Her coffee was the very first bag Kestrova ever roasted.' } },
    { id: 'tres', name: 'Três Pedras', roast: 66, price: 16, notes: ['hazelnut', 'dark-cocoa', 'caramel'], region: 'Sul de Minas', country: 'Brazil', process: 'Pulped natural',
      farm: { name: 'Sítio Três Pedras', producer: 'Paulo and Ana Rezende', since: 2021, lon: -45.4, lat: -21.5, altitude: 1150, variety: 'Yellow Catuaí', harvest: 'May to Aug', paid: 6.4,
        story: 'Paulo and Ana moved half their land to cover crops and stopped spraying. The pulped cherries dry slowly on patios, which builds that hazelnut sweetness.' } },
    { id: 'gayo', name: 'Gayo Ember', roast: 84, price: 19, notes: ['dark-cocoa', 'spice', 'brown-sugar'], region: 'Aceh', country: 'Sumatra', process: 'Wet-hulled',
      farm: { name: 'Bener Highlands Collective', producer: 'Sari Rahmah', since: 2022, lon: 96.8, lat: 4.6, altitude: 1500, variety: 'Tim Tim, Ateng', harvest: 'Mar to Jun', paid: 7.4,
        story: 'Forty families farm the slopes above a crater lake and hull the beans while still damp, the local way. It gives the deep, spicy body Gayo Ember is known for.' } },
  ];

  const GRINDS = [
    { id: 'whole', name: 'Whole bean' }, { id: 'espresso', name: 'Espresso' }, { id: 'moka', name: 'Moka pot' },
    { id: 'pourover', name: 'Pour-over' }, { id: 'french', name: 'French press' }, { id: 'cold', name: 'Cold brew' },
  ];

  // Prices per 250 g; larger bags get a volume multiplier. Coupled with the option labels in index.html.
  const PLANS = { house: { name: 'House blend', base: 16 }, rotation: { name: 'Origin rotation', base: 19 }, rare: { name: 'Rare lots', base: 26 } };
  const SIZES = { 250: { label: '250 g', mult: 1, cups: 16 }, 500: { label: '500 g', mult: 1.85, cups: 33 }, 1000: { label: '1 kg', mult: 3.4, cups: 66 } };
  const FREQ_SAVE = { 1: 0.15, 2: 0.12, 3: 0.10, 4: 0.08 };

  // Rough coastlines as [lon, lat] rings, sampled into a dot grid. Stylized, not cartographic.
  const LAND = [
    [[-168,66],[-140,70],[-120,70],[-96,70],[-82,66],[-78,62],[-64,60],[-56,52],[-66,44],[-70,42],[-76,38],[-76,35],[-81,31],[-80,26],[-82,26],[-83,29],[-89,30],[-95,29],[-97,26],[-97,22],[-95,19],[-91,19],[-90,21],[-87,21],[-88,16],[-84,15],[-83,11],[-80,8],[-78,9],[-82,8],[-86,12],[-92,14],[-96,16],[-101,17],[-106,22],[-110,24],[-112,29],[-115,30],[-117,33],[-121,35],[-124,40],[-124,46],[-126,50],[-133,56],[-140,60],[-150,61],[-158,58],[-162,60],[-166,63]],
    [[-55,60],[-43,60],[-35,65],[-22,70],[-20,76],[-60,78],[-55,70],[-53,66]],
    [[-78,8],[-72,12],[-62,11],[-60,8],[-52,5],[-50,0],[-44,-2],[-35,-6],[-37,-12],[-39,-16],[-41,-22],[-48,-26],[-53,-33],[-58,-35],[-57,-38],[-62,-39],[-65,-42],[-66,-48],[-69,-52],[-72,-52],[-75,-48],[-74,-40],[-72,-30],[-70,-18],[-76,-14],[-80,-7],[-81,-3],[-80,1],[-78,4]],
    [[-10,36],[-9,43],[-2,44],[-1,46],[-5,48],[2,51],[5,53],[8,54],[8,57],[10,59],[5,59],[5,62],[12,66],[30,70],[42,68],[44,62],[48,55],[50,47],[46,43],[40,45],[36,45],[30,46],[28,42],[26,40],[24,38],[22,37],[20,40],[19,42],[16,42],[18,40],[15,38],[12,42],[8,44],[4,43],[0,40],[-2,37],[-6,36]],
    [[-5,50],[1,51],[2,53],[-1,55],[-2,58],[-5,58],[-6,56],[-3,54],[-5,52]],
    [[-10,52],[-6,52],[-6,55],[-8,55],[-10,54]],
    [[-17,21],[-17,15],[-12,10],[-8,5],[-4,5],[2,6],[8,4],[10,2],[9,-1],[12,-5],[13,-12],[12,-18],[15,-27],[18,-33],[20,-35],[26,-34],[31,-29],[33,-25],[35,-22],[35,-18],[40,-15],[40,-10],[39,-5],[42,-1],[46,2],[51,10],[51,12],[44,11],[42,13],[39,17],[37,22],[35,25],[33,28],[32,31],[25,32],[20,31],[15,32],[10,34],[10,37],[3,37],[-2,35],[-6,36],[-10,30],[-13,27],[-15,24]],
    [[44,-25],[47,-25],[50,-16],[49,-12],[46,-16],[44,-20]],
    [[35,28],[39,22],[43,14],[45,13],[52,16],[57,19],[59,22],[56,26],[52,24],[50,27],[48,30],[44,30],[38,32],[35,32]],
    [[26,40],[30,40],[36,36],[36,33],[44,37],[48,30],[52,28],[57,26],[62,25],[67,24],[70,21],[73,17],[77,8],[80,13],[80,16],[87,21],[91,22],[94,17],[98,16],[99,8],[101,3],[104,1],[103,6],[101,13],[105,10],[109,12],[108,17],[106,20],[110,21],[117,23],[121,28],[122,31],[121,37],[118,38],[121,40],[126,37],[126,35],[129,35],[130,43],[135,44],[141,48],[140,54],[136,55],[142,59],[155,60],[163,62],[170,66],[40,66],[44,62],[48,55],[50,47],[46,43],[40,45],[42,41],[36,41],[30,41]],
    [[130,31],[132,34],[136,34],[140,35],[141,38],[142,41],[141,45],[143,44],[140,41],[136,37],[132,35],[130,33]],
    [[95,5],[98,4],[101,1],[104,-2],[106,-6],[104,-5],[101,-3],[98,0],[96,3]],
    [[105,-6],[110,-6.5],[114,-7],[114,-8.5],[109,-8],[105,-7]],
    [[109,1],[110,-2],[114,-4],[117,-3],[119,1],[118,5],[117,7],[115,5],[111,2]],
    [[120,18],[122,18],[124,13],[126,9],[125,6],[122,7],[121,12],[120,15]],
    [[131,-1],[137,-2],[141,-3],[146,-6],[150,-10],[147,-10],[143,-9],[138,-8],[135,-4],[132,-2]],
    [[114,-22],[117,-20],[122,-17],[126,-14],[130,-12],[136,-12],[137,-15],[140,-17],[142,-11],[144,-14],[146,-19],[150,-22],[153,-26],[153,-31],[150,-37],[146,-39],[141,-38],[138,-35],[135,-34],[132,-32],[126,-32],[118,-35],[115,-34],[115,-29],[113,-26]],
  ];

  /* ---------- Helpers ---------- */
  const T = (text, vars) => {
    let out = typeof window.kxT === 'function' ? window.kxT(text) : text;
    if (vars) for (const key of Object.keys(vars)) out = out.split(`{${key}}`).join(String(vars[key]));
    return out;
  };
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const moneyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD' });
  const money = n => moneyFormat.format(n);
  const num = (n, digits = 0) => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const f2 = n => n.toFixed(2);

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motionQuery.matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const canAnimate = () => !reduced && typeof Element.prototype.animate === 'function';
  const scrollMode = () => (reduced ? 'auto' : 'smooth');

  const NOTES = CATEGORIES.flatMap(cat => cat.notes.map(([id, name]) => ({ id, name, cat })));
  const NOTE_BY_ID = Object.fromEntries(NOTES.map(n => [n.id, n]));
  const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
  const pName = p => T(p.name);                 // product names are localized like any other copy
  const originLabel = p => `${p.region}, ${T(p.country)}`;

  /* ---------- Roast color ---------- */
  const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgbToHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const A = hexToRgb(a); const B = hexToRgb(b); return rgbToHex(A.map((v, i) => v + (B[i] - v) * t)); };
  const luminance = h => {
    const [r, g, b] = hexToRgb(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  function roastColor(v) {
    for (let i = 1; i < ROAST_STOPS.length; i++) {
      const [p1, c1] = ROAST_STOPS[i - 1];
      const [p2, c2] = ROAST_STOPS[i];
      if (v <= p2) return mix(c1, c2, (v - p1) / (p2 - p1));
    }
    return ROAST_STOPS[ROAST_STOPS.length - 1][1];
  }
  function bagVars(v) {
    const body = roastColor(v);
    return {
      '--bag-body': body,
      '--bag-shade': mix(body, '#000000', 0.32),
      '--bag-hi': mix(body, '#ffffff', 0.2),
      '--bag-ink': luminance(body) > 0.28 ? '#2A1A12' : '#F6EBDD',
      '--bean': roastColor(Math.min(100, v + 10)),
    };
  }
  const applyVars = (el, vars) => { for (const k of Object.keys(vars)) el.style.setProperty(k, vars[k]); };
  const varsToStyle = vars => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
  const levelIndex = v => LEVELS.findIndex(l => v <= l.max);
  const closestProduct = v => PRODUCTS.reduce((best, p) => (Math.abs(p.roast - v) < Math.abs(best.roast - v) ? p : best));

  /* ---------- Bag artwork ---------- */
  const DOT_ON = '#B8692A';
  const DOT_OFF = '#EADCCB';
  const CRIMP = (() => {
    let d = 'M24 30';
    for (let x = 24; x < 216; x += 8) d += `L${x + 4} 22L${x + 8} 30`;
    return d + 'L216 54L24 54Z';
  })();
  const nameSize = name => (name.length > 9 ? 17 : 21);
  let bagUid = 0;

  function bagMarkup(p, roast) {
    const uid = `bag-grad-${++bagUid}`;
    const li = levelIndex(roast);
    const name = pName(p);
    const dots = [0, 1, 2, 3, 4].map(i => `<circle class="bag__dot" cx="${88 + i * 16}" cy="236" r="4.6" fill="${i <= li ? DOT_ON : DOT_OFF}"/>`).join('');
    return `<svg class="bag" viewBox="0 0 240 330" aria-hidden="true" focusable="false">
<defs><linearGradient id="${uid}" x1="0" x2="1" y1="0" y2="0"><stop offset="0" style="stop-color:var(--bag-shade)"/><stop offset=".3" style="stop-color:var(--bag-body)"/><stop offset=".64" style="stop-color:var(--bag-hi)"/><stop offset="1" style="stop-color:var(--bag-shade)"/></linearGradient></defs>
<ellipse cx="120" cy="318" rx="96" ry="8" fill="#000" opacity=".22"/>
<path d="M28 50H212L223 294Q224 312 206 312H34Q16 312 17 294Z" fill="url(#${uid})"/>
<path d="${CRIMP}" style="fill:var(--bag-shade)"/>
<path d="M28 62H212" style="stroke:var(--bag-ink)" stroke-opacity=".25" stroke-width="1.5" stroke-dasharray="3 4"/>
<path d="M46 66L38 300M194 66L202 300" stroke="#000" stroke-opacity=".12" stroke-width="2"/>
<circle cx="186" cy="90" r="9" style="fill:var(--bag-shade)"/><circle cx="186" cy="90" r="4" style="fill:var(--bag-hi)"/>
<rect x="52" y="112" width="136" height="160" rx="12" fill="#FBF4EA"/>
<ellipse cx="120" cy="138" rx="6" ry="9" transform="rotate(28 120 138)" fill="#2A1A12"/>
<text x="120" y="164" text-anchor="middle" font-size="9" letter-spacing="4.2" font-weight="700" fill="#7A5A44" font-family="system-ui, sans-serif">${BAG_WORDMARK}</text>
<text class="bag__name" x="120" y="196" text-anchor="middle" font-size="${nameSize(name)}" font-weight="600" fill="#2A1A12" font-family="Fraunces, Georgia, serif">${esc(name)}</text>
<text class="bag__origin" x="120" y="214" text-anchor="middle" font-size="9.5" fill="#6B5546" font-family="system-ui, sans-serif">${esc(T(p.country))}</text>
${dots}
<text class="bag__level" x="120" y="258" text-anchor="middle" font-size="8.5" letter-spacing="1.6" font-weight="700" fill="#7A5A44" font-family="system-ui, sans-serif">${esc(T(LEVELS[li].name).toUpperCase())}</text>
<text x="120" y="298" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="1" opacity=".85" style="fill:var(--bag-ink)" font-family="system-ui, sans-serif">250 g</text>
<path d="M150 70Q170 180 158 300" stroke="#fff" stroke-opacity=".1" stroke-width="16" fill="none" stroke-linecap="round"/>
</svg>`;
  }

  /* ---------- Toast ---------- */
  const toastEl = $('[data-toast]');
  let toastTimer = 0;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), TOAST_MS);
  }

  /* ---------- Navigation ---------- */
  const nav = $('[data-nav]');
  const menuBtn = $('[data-menu-btn]');
  const navLinks = $('#nav-links');
  const setMenu = open => {
    menuBtn.setAttribute('aria-expanded', String(open));
    navLinks.classList.toggle('is-open', open);
    nav.classList.toggle('is-menu-open', open);
  };
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  navLinks.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  nav.addEventListener('keydown', e => {
    if (e.key === 'Escape' && navLinks.classList.contains('is-open')) { setMenu(false); menuBtn.focus(); }
  });
  const wideNav = window.matchMedia('(min-width: 861px)');
  const onWideNav = () => { if (wideNav.matches) setMenu(false); };
  if (wideNav.addEventListener) wideNav.addEventListener('change', onWideNav);
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 12);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Hero: roast slider recolors the bag ---------- */
  const hero = $('[data-hero]');
  const heroArt = $('[data-hero-art]');
  const heroTilt = $('[data-hero-tilt]');
  const heroBag = $('[data-hero-bag]');
  const range = $('[data-roast-range]');
  const roastOut = $('[data-roast-out]');
  const roastNotes = $('[data-roast-notes]');
  const roastTemp = $('[data-roast-temp]');
  const matchBtn = $('[data-roast-match]');
  const matchName = $('[data-roast-match-name]');

  const startRoast = Number.isFinite(parseInt(range.value, 10)) ? parseInt(range.value, 10) : ROAST_START;
  heroBag.innerHTML = bagMarkup(closestProduct(startRoast), startRoast);
  const heroRefs = {
    name: $('.bag__name', heroBag),
    origin: $('.bag__origin', heroBag),
    level: $('.bag__level', heroBag),
    dots: $$('.bag__dot', heroBag),
  };
  let heroProduct = null;
  let heroLevel = -1;

  function setRoast(v) {
    const li = levelIndex(v);
    const level = LEVELS[li];
    const p = closestProduct(v);
    applyVars(heroArt, bagVars(v));
    hero.style.setProperty('--roast', roastColor(v));
    range.setAttribute('aria-valuetext', T('{level}, {n} of 100', { level: T(level.name), n: v }));
    roastTemp.textContent = `${Math.round(DROP_TEMP.base + v * DROP_TEMP.perPoint)} °C`;

    if (li !== heroLevel) {
      heroLevel = li;
      roastOut.textContent = T(level.name);
      roastNotes.textContent = T(level.notes);
      heroRefs.level.textContent = T(level.name).toUpperCase();
      heroRefs.dots.forEach((dot, i) => dot.setAttribute('fill', i <= li ? DOT_ON : DOT_OFF));
    }
    if (p !== heroProduct) {
      const first = heroProduct === null;
      heroProduct = p;
      const name = pName(p);
      matchName.textContent = name;
      matchBtn.dataset.product = p.id;
      heroRefs.name.textContent = name;
      heroRefs.name.setAttribute('font-size', nameSize(name));
      heroRefs.origin.textContent = T(p.country);
      if (!first && !reduced) {
        heroBag.classList.remove('is-swap');
        void heroBag.offsetWidth;
        heroBag.classList.add('is-swap');
      }
    }
  }
  range.addEventListener('input', () => setRoast(parseInt(range.value, 10)));
  setRoast(startRoast);

  matchBtn.addEventListener('click', () => spotlight(matchBtn.dataset.product));

  const resetTilt = () => { heroTilt.style.setProperty('--rx', '0deg'); heroTilt.style.setProperty('--ry', '0deg'); };
  heroArt.addEventListener('pointermove', e => {
    if (reduced || !finePointer.matches || e.target.closest('.roast-card')) { resetTilt(); return; }
    const r = heroArt.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    heroTilt.style.setProperty('--ry', `${(x * TILT.y).toFixed(2)}deg`);
    heroTilt.style.setProperty('--rx', `${(-y * TILT.x).toFixed(2)}deg`);
  });
  heroArt.addEventListener('pointerleave', resetTilt);

  /* ---------- Hero: rotating origin label ---------- */
  const ticker = $('[data-ticker]');
  let tickIndex = 0;
  let tickTimer = 0;
  let heroVisible = true;

  function tick() {
    tickIndex = (tickIndex + 1) % TICKER_ORDER.length;
    $$('.is-out', ticker).forEach(el => el.remove());
    const current = ticker.lastElementChild;
    if (current) {
      current.className = 'is-out';
      setTimeout(() => { if (current.isConnected) current.remove(); }, 500);
    }
    const next = document.createElement('span');
    next.className = 'is-in';
    next.textContent = originLabel(PRODUCT_BY_ID[TICKER_ORDER[tickIndex]]);
    ticker.append(next);
  }
  function syncTicker() {
    const run = !reduced && heroVisible && !document.hidden;
    if (run && !tickTimer) tickTimer = setInterval(tick, TICKER_MS);
    else if (!run && tickTimer) { clearInterval(tickTimer); tickTimer = 0; }
  }

  /* ---------- Shop: flavor wheel, chips and the grid ---------- */
  const wheel = $('[data-wheel]');
  const chipsBox = $('[data-chips]');
  const grid = $('[data-grid]');
  const emptyBox = $('[data-empty]');
  const countEl = $('[data-result-count]');
  const activeBox = $('[data-active-notes]');
  const selected = new Set();
  let matchMode = $('[data-match-mode]:checked') ? $('[data-match-mode]:checked').value : 'any';
  countEl.setAttribute('tabindex', '-1');

  const W = { hub: 50, catIn: 56, catOut: 100, catText: 78, noteIn: 104, noteOut: 194, label: 149, push: 6, inset: 0.6 };
  const polar = (r, deg) => { const t = (deg * Math.PI) / 180; return [r * Math.cos(t), r * Math.sin(t)]; };
  const norm = deg => ((deg % 360) + 360) % 360;
  function sector(r0, r1, a0, a1) {
    const [x0, y0] = polar(r1, a0); const [x1, y1] = polar(r1, a1);
    const [x2, y2] = polar(r0, a1); const [x3, y3] = polar(r0, a0);
    return `M${f2(x0)} ${f2(y0)}A${r1} ${r1} 0 0 1 ${f2(x1)} ${f2(y1)}L${f2(x2)} ${f2(y2)}A${r0} ${r0} 0 0 0 ${f2(x3)} ${f2(y3)}Z`;
  }

  function buildWheel() {
    const step = 360 / NOTES.length;
    const start = -90;
    let defs = '';
    let cats = '';
    CATEGORIES.forEach((cat, i) => {
      const a0 = start + i * cat.notes.length * step;
      const a1 = a0 + cat.notes.length * step;
      const mid = norm((a0 + a1) / 2);
      const bottom = mid > 0 && mid < 180;
      const [sx, sy] = polar(W.catText, bottom ? a1 : a0);
      const [ex, ey] = polar(W.catText, bottom ? a0 : a1);
      defs += `<path id="wheel-cat-${i}" d="M${f2(sx)} ${f2(sy)}A${W.catText} ${W.catText} 0 0 ${bottom ? 0 : 1} ${f2(ex)} ${f2(ey)}"/>`;
      cats += `<path class="wheel__cat" d="${sector(W.catIn, W.catOut, a0 + W.inset, a1 - W.inset)}" fill="${cat.color}"/>`;
      cats += `<text class="wheel__cat-label" dominant-baseline="central"><textPath href="#wheel-cat-${i}" startOffset="50%" text-anchor="middle">${esc(T(cat.name))}</textPath></text>`;
    });
    const notes = NOTES.map((n, i) => {
      const a0 = start + i * step;
      const a1 = a0 + step;
      const mid = (a0 + a1) / 2;
      const [lx, ly] = polar(W.label, mid);
      const [dx, dy] = polar(W.push, mid);
      const m = norm(mid);
      const rot = m > 90 && m < 270 ? mid + 180 : mid;
      const style = `--c:${n.cat.color};--tint:${mix(n.cat.color, '#ffffff', 0.82)};--hover:${mix(n.cat.color, '#ffffff', 0.64)};--dx:${f2(dx)}px;--dy:${f2(dy)}px`;
      return `<g class="wheel__note" role="checkbox" tabindex="0" aria-checked="false" aria-label="${esc(T(n.name))}" data-note="${n.id}" style="${style}">
<path class="wheel__seg" d="${sector(W.noteIn, W.noteOut, a0 + W.inset, a1 - W.inset)}"/>
<text class="wheel__label" transform="translate(${f2(lx)} ${f2(ly)}) rotate(${f2(rot)})" text-anchor="middle" dominant-baseline="central">${esc(T(n.name))}</text></g>`;
    }).join('');
    const hub = `<circle class="wheel__hub" r="${W.hub}"/><text class="wheel__hub-num" y="-4" text-anchor="middle" data-hub-num>${PRODUCTS.length}</text><text class="wheel__hub-label" y="20" text-anchor="middle" data-hub-label>${esc(T('coffees'))}</text>`;
    wheel.innerHTML = `<defs>${defs}</defs>${cats}${notes}${hub}`;
  }

  function buildChips() {
    chipsBox.innerHTML = NOTES.map(n => `<button type="button" class="chip" aria-pressed="false" data-note="${n.id}" style="--c:${n.cat.color}"><span class="chip__dot" aria-hidden="true"></span>${esc(T(n.name))}</button>`).join('');
  }

  function cardMarkup(p) {
    const level = T(LEVELS[levelIndex(p.roast)].name);
    const name = pName(p);
    return `<li class="card" data-id="${p.id}" style="${varsToStyle(bagVars(p.roast))}">
<div class="card__art">${bagMarkup(p, p.roast)}<span class="card__badge">${esc(level)}</span></div>
<div class="card__body">
<div class="card__top"><h3 class="card__name">${esc(name)}</h3><p class="card__price">${money(p.price)} <span>/ 250 g</span></p></div>
<p class="card__origin">${esc(originLabel(p))} · ${esc(T(p.process))}</p>
<div class="card__roast" role="img" aria-label="${esc(T('Roast level: {level}, {n} of 100', { level, n: p.roast }))}"><span class="card__meter"><i style="left:${p.roast}%"></i></span></div>
<ul class="card__notes" aria-label="${esc(T('Flavor notes'))}">${p.notes.map(id => `<li class="note-tag" data-tag="${id}">${esc(T(NOTE_BY_ID[id].name))}</li>`).join('')}</ul>
<div class="card__buy">
<label class="card__label" for="grind-${p.id}">${esc(T('Grind'))}</label>
<span class="select"><select class="select__el" id="grind-${p.id}" data-grind>${GRINDS.map(g => `<option value="${g.id}">${esc(T(g.name))}</option>`).join('')}</select><svg aria-hidden="true"><use href="#i-chev"/></svg></span>
<button class="btn btn--dark card__add" type="button" data-add="${p.id}" aria-label="${esc(T('Add to cart: {name}', { name }))}"><svg aria-hidden="true"><use href="#i-plus"/></svg><span data-add-label>${esc(T('Add to cart'))}</span></button>
</div>
</div>
</li>`;
  }

  grid.innerHTML = [...PRODUCTS].sort((a, b) => a.roast - b.roast).map(cardMarkup).join('');
  const cardEls = Object.fromEntries($$('.card', grid).map(el => [el.dataset.id, el]));
  buildWheel();
  buildChips();
  const hubNum = $('[data-hub-num]', wheel);
  const hubLabel = $('[data-hub-label]', wheel);

  const hits = p => p.notes.filter(n => selected.has(n)).length;
  const matches = p => {
    if (!selected.size) return true;
    const h = hits(p);
    return matchMode === 'all' ? h === selected.size : h > 0;
  };

  // FLIP: measure, mutate, then play each card from where it was.
  function flip(elements, mutate) {
    const animate = canAnimate();
    const before = new Map();
    if (animate) {
      elements.forEach(el => {
        if (el.getAnimations) el.getAnimations().forEach(a => a.cancel());
        if (!el.hidden) before.set(el, el.getBoundingClientRect());
      });
    }
    mutate();
    if (!animate) return;
    const timing = { duration: FLIP_MS, easing: 'cubic-bezier(.22,1,.36,1)' };
    elements.forEach(el => {
      if (el.hidden) return;
      const was = before.get(el);
      if (!was) { el.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], timing); return; }
      const now = el.getBoundingClientRect();
      const dx = was.left - now.left;
      const dy = was.top - now.top;
      if (Math.abs(dx) + Math.abs(dy) > 1) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], timing);
    });
  }

  function syncNoteControls() {
    $$('[data-note]', wheel).forEach(g => {
      const on = selected.has(g.dataset.note);
      g.classList.toggle('is-on', on);
      g.setAttribute('aria-checked', String(on));
    });
    $$('[data-note]', chipsBox).forEach(b => b.setAttribute('aria-pressed', String(selected.has(b.dataset.note))));
    activeBox.innerHTML = [...selected].map(id => {
      const name = T(NOTE_BY_ID[id].name);
      return `<button type="button" class="tag-btn" data-remove-note="${id}" aria-label="${esc(T('Remove {note}', { note: name }))}"><span>${esc(name)}</span><svg aria-hidden="true"><use href="#i-close"/></svg></button>`;
    }).join('');
  }

  function applyFilter(animate = true) {
    const ranked = [...PRODUCTS].sort((a, b) => hits(b) - hits(a) || a.roast - b.roast);
    const visible = ranked.filter(matches);
    const order = [...visible, ...ranked.filter(p => !matches(p))];
    const mutate = () => order.forEach(p => {
      const el = cardEls[p.id];
      el.hidden = !matches(p);
      grid.append(el);
      $$('.note-tag', el).forEach(tag => tag.classList.toggle('is-hit', selected.has(tag.dataset.tag)));
    });
    if (animate) flip(Object.values(cardEls), mutate); else mutate();

    const n = visible.length;
    if (!selected.size) countEl.textContent = T('All {n} coffees', { n: PRODUCTS.length });
    else if (n === 0) countEl.textContent = T('No coffees match');
    else if (n === 1) countEl.textContent = T('1 coffee matches');
    else countEl.textContent = T('{n} coffees match', { n });
    emptyBox.hidden = n !== 0;
    grid.hidden = n === 0;
    hubNum.textContent = String(n);
    hubLabel.textContent = T(n === 1 ? 'coffee' : 'coffees');
    syncNoteControls();
  }

  function toggleNote(id) {
    if (!NOTE_BY_ID[id]) return;
    if (selected.has(id)) selected.delete(id); else selected.add(id);
    applyFilter();
  }
  function setMode(mode) {
    matchMode = mode;
    const radio = $(`[data-match-mode][value="${mode}"]`);
    if (radio) radio.checked = true;
    applyFilter();
  }

  wheel.addEventListener('click', e => { const g = e.target.closest('[data-note]'); if (g) toggleNote(g.dataset.note); });
  wheel.addEventListener('keydown', e => {
    const g = e.target.closest('[data-note]');
    if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleNote(g.dataset.note); }
  });
  chipsBox.addEventListener('click', e => { const b = e.target.closest('[data-note]'); if (b) toggleNote(b.dataset.note); });
  activeBox.addEventListener('click', e => {
    const b = e.target.closest('[data-remove-note]');
    if (!b) return;
    selected.delete(b.dataset.removeNote);
    applyFilter();
    const next = $('.tag-btn', activeBox);
    (next || countEl).focus({ preventScroll: true });
  });
  $$('[data-match-mode]').forEach(r => r.addEventListener('change', () => { if (r.checked) setMode(r.value); }));
  $$('[data-clear-notes]').forEach(b => b.addEventListener('click', () => {
    const fromEmpty = !!b.closest('[data-empty]');
    selected.clear();
    applyFilter();
    if (fromEmpty) countEl.focus({ preventScroll: true });
  }));
  $('[data-mode-any]').addEventListener('click', () => { setMode('any'); countEl.focus({ preventScroll: true }); });

  grid.addEventListener('click', e => {
    const btn = e.target.closest('[data-add]');
    if (!btn) return;
    const card = btn.closest('.card');
    addToCart(btn.dataset.add, $('[data-grind]', card).value);
    const label = $('[data-add-label]', btn);
    btn.classList.add('is-added');
    label.textContent = T('Added');
    clearTimeout(btn._addedTimer);
    btn._addedTimer = setTimeout(() => { btn.classList.remove('is-added'); label.textContent = T('Add to cart'); }, ADDED_MS);
  });

  function spotlight(id) {
    const el = cardEls[id];
    if (!el) return;
    if (el.hidden) { selected.clear(); applyFilter(false); }
    el.scrollIntoView({ behavior: scrollMode(), block: 'center' });
    el.classList.remove('is-spot');
    void el.offsetWidth;
    el.classList.add('is-spot');
    setTimeout(() => el.classList.remove('is-spot'), SPOT_MS);
    $('[data-grind]', el).focus({ preventScroll: true });
  }

  applyFilter(false);

  /* ---------- Cart ---------- */
  const drawer = $('[data-cart]');
  const cartOpen = $('[data-cart-open]');
  const cartClose = $('[data-cart-close]');
  const cartCount = $('[data-cart-count]');
  const cartList = $('[data-cart-list]');
  const cartEmpty = $('[data-cart-empty]');
  const cartFoot = $('.drawer__foot', drawer);
  const subtotalEl = $('[data-cart-subtotal]');
  const shipMsg = $('[data-ship-msg]');
  const shipBar = $('[data-ship-bar]');
  const checkoutNote = $('[data-checkout-note]');
  const cart = [];
  const grindName = id => T((GRINDS.find(g => g.id === id) || GRINDS[0]).name);

  function addToCart(id, grind) {
    const key = `${id}|${grind}`;
    const line = cart.find(l => l.key === key);
    if (line) line.qty += 1; else cart.push({ key, id, grind, qty: 1 });
    renderCart();
    cartCount.classList.remove('is-bump');
    void cartCount.offsetWidth;
    cartCount.classList.add('is-bump');
    toast(T('{name} added to your cart', { name: pName(PRODUCT_BY_ID[id]) }));
  }

  function renderCart(focusKey, focusDir) {
    const count = cart.reduce((s, l) => s + l.qty, 0);
    const subtotal = cart.reduce((s, l) => s + l.qty * PRODUCT_BY_ID[l.id].price, 0);
    cartCount.textContent = String(count);
    cartList.innerHTML = cart.map(l => {
      const p = PRODUCT_BY_ID[l.id];
      const name = pName(p);
      return `<li class="line" data-key="${l.key}">
<div class="line__art" style="${varsToStyle(bagVars(p.roast))}">${bagMarkup(p, p.roast)}</div>
<div class="line__info"><p class="line__name">${esc(name)}</p><p class="line__meta">${esc(grindName(l.grind))} · 250 g</p><p class="line__price">${money(p.price * l.qty)}</p></div>
<div class="qty" role="group" aria-label="${esc(T('Quantity'))}">
<button class="qty__btn" type="button" data-qty="-1" aria-label="${esc(T('Remove one {name}', { name }))}"><svg aria-hidden="true"><use href="#i-minus"/></svg></button>
<span class="qty__n">${l.qty}</span>
<button class="qty__btn" type="button" data-qty="1" aria-label="${esc(T('Add one {name}', { name }))}"><svg aria-hidden="true"><use href="#i-plus"/></svg></button>
</div></li>`;
    }).join('');
    const empty = cart.length === 0;
    cartList.hidden = empty;
    cartEmpty.hidden = !empty;
    cartFoot.hidden = empty;
    subtotalEl.textContent = money(subtotal);
    const remaining = Math.max(0, FREE_SHIPPING_AT - subtotal);
    shipMsg.textContent = remaining > 0 ? T('Add {amount} more for free shipping', { amount: money(remaining) }) : T("You've unlocked free shipping");
    shipBar.style.width = `${Math.min(100, (subtotal / FREE_SHIPPING_AT) * 100)}%`;
    checkoutNote.textContent = '';
    if (focusKey) {
      const target = $(`[data-key="${focusKey}"] [data-qty="${focusDir}"]`, cartList);
      (target || (empty ? $('[data-cart-browse]') : cartClose)).focus();
    }
  }

  cartList.addEventListener('click', e => {
    const btn = e.target.closest('[data-qty]');
    if (!btn) return;
    const key = btn.closest('[data-key]').dataset.key;
    const line = cart.find(l => l.key === key);
    if (!line) return;
    line.qty += Number(btn.dataset.qty);
    if (line.qty <= 0) cart.splice(cart.indexOf(line), 1);
    renderCart(key, btn.dataset.qty);
  });

  const openCart = () => {
    if (typeof drawer.showModal === 'function') { if (!drawer.open) drawer.showModal(); }
    else drawer.setAttribute('open', '');
    document.body.classList.add('is-locked');
    setMenu(false);
  };
  const closeCart = () => {
    if (typeof drawer.close === 'function') { if (drawer.open) drawer.close(); }
    else { drawer.removeAttribute('open'); onCartClosed(); }
  };
  const onCartClosed = () => { document.body.classList.remove('is-locked'); cartOpen.focus({ preventScroll: true }); };
  cartOpen.addEventListener('click', openCart);
  cartClose.addEventListener('click', closeCart);
  drawer.addEventListener('close', onCartClosed);
  drawer.addEventListener('click', e => { if (e.target === drawer) closeCart(); });
  $('[data-cart-browse]').addEventListener('click', () => {
    closeCart();
    $('#shop').scrollIntoView({ behavior: scrollMode(), block: 'start' });
  });
  $('[data-checkout]').addEventListener('click', () => {
    checkoutNote.textContent = T('Demo store: checkout ends here and nothing was charged.');
  });
  renderCart();

  /* ---------- Subscription builder ---------- */
  const subForm = $('[data-sub-form]');
  const sub = {
    summary: $('[data-sub-summary]'), perCup: $('[data-sub-percup]'), perCupSmall: $('[data-sub-percup-small]'),
    bar: $('[data-sub-bar]'), was: $('[data-sub-was]'), delivery: $('[data-sub-delivery]'), save: $('[data-sub-save]'),
    covers: $('[data-sub-covers]'), monthly: $('[data-sub-monthly]'), cta: $('[data-sub-cta]'),
    ctaLabel: $('[data-sub-cta-label]'), status: $('[data-sub-status]'),
  };
  let shownPerCup = null;
  let tweenRaf = 0;
  let summaryText = '';

  function tweenPrice(to) {
    cancelAnimationFrame(tweenRaf);
    if (reduced || shownPerCup === null) { shownPerCup = to; sub.perCup.textContent = money(to); return; }
    const from = shownPerCup;
    const t0 = performance.now();
    shownPerCup = to;
    const step = now => {
      const k = Math.min(1, (now - t0) / PRICE_TWEEN_MS);
      const eased = 1 - (1 - k) ** 3;
      sub.perCup.textContent = money(from + (to - from) * eased);
      if (k < 1) tweenRaf = requestAnimationFrame(step);
    };
    tweenRaf = requestAnimationFrame(step);
  }

  function updateSub() {
    const plan = PLANS[subForm.elements.plan.value] || PLANS.rotation;
    const size = SIZES[subForm.elements.size.value] || SIZES[500];
    const freq = Number(subForm.elements.freq.value) || 2;
    const discount = FREQ_SAVE[freq];
    const was = plan.base * size.mult;
    const now = was * (1 - discount);
    const perCup = now / size.cups;
    const perDay = size.cups / (freq * 7);
    const monthly = (now * WEEKS_PER_MONTH) / freq;
    const freqLabel = freq === 1 ? T('every week') : T('every {n} weeks', { n: freq });
    summaryText = `${T(plan.name)} · ${size.label} · ${freqLabel}`;

    sub.summary.textContent = summaryText;
    tweenPrice(perCup);
    sub.perCupSmall.textContent = money(perCup);
    sub.bar.style.width = `${Math.min(100, (perCup / CAFE_CUP_PRICE) * 100).toFixed(1)}%`;
    sub.was.textContent = money(was);
    sub.delivery.textContent = money(now);
    sub.save.textContent = `${money(was - now)} · ${Math.round(discount * 100)}%`;
    sub.covers.textContent = T('About {n} cups a day', { n: num(perDay, 1) });
    sub.monthly.textContent = money(monthly);
    sub.cta.classList.remove('is-done');
    sub.ctaLabel.textContent = T('Start my subscription');
    sub.status.textContent = T('Free shipping on every delivery. Cancel anytime.');
  }
  subForm.addEventListener('change', updateSub);
  subForm.addEventListener('submit', e => e.preventDefault());
  sub.cta.addEventListener('click', () => {
    sub.cta.classList.add('is-done');
    sub.ctaLabel.textContent = T('Plan saved');
    sub.status.textContent = T('Saved: {summary}. Your first bag roasts on Tuesday.', { summary: summaryText });
  });
  updateSub();

  /* ---------- Origins map ---------- */
  const map = $('[data-map]');
  const mapCard = $('[data-map-card]');
  const originTabs = $('[data-origin-tabs]');
  const originPanel = $('[data-origin-panel]');
  const origins = ORIGIN_ORDER.map(id => PRODUCT_BY_ID[id]);
  const project = (lon, lat) => [lon + 180, 90 - lat];

  function inPolygon(x, y, ring) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }

  function buildMap() {
    const [vx, vy, vw, vh] = map.getAttribute('viewBox').split(/\s+/).map(Number);
    let dots = '';
    let row = 0;
    for (let y = vy + 1; y < vy + vh; y += MAP_DOT_STEP, row++) {
      for (let x = vx + 1 + (row % 2) * (MAP_DOT_STEP / 2); x < vx + vw; x += MAP_DOT_STEP) {
        if (LAND.some(ring => inPolygon(x - 180, 90 - y, ring))) dots += `M${x.toFixed(1)} ${y.toFixed(1)}h0`;
      }
    }
    const [rx, ry] = project(ROASTERY.lon, ROASTERY.lat);
    const routes = origins.map((p, i) => {
      const [x, y] = project(p.farm.lon, p.farm.lat);
      return `<path class="map__route" data-route="${i}" d="M${f2(x)} ${f2(y)}Q${f2((x + rx) / 2)} ${f2(Math.min(y, ry) - 18)} ${f2(rx)} ${f2(ry)}"/>`;
    }).join('');
    const pins = origins.map((p, i) => {
      const [x, y] = project(p.farm.lon, p.farm.lat);
      return `<g class="map__pin" data-pin="${i}" transform="translate(${f2(x)} ${f2(y)})"><circle class="map__pulse" r="2.6"/><circle class="map__dot" r="2.4"/></g>`;
    }).join('');
    map.innerHTML = `<defs><linearGradient id="map-belt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8A25B" stop-opacity="0"/><stop offset=".5" stop-color="#E8A25B" stop-opacity=".18"/><stop offset="1" stop-color="#E8A25B" stop-opacity="0"/></linearGradient></defs>
<rect x="${vx}" y="66.5" width="${vw}" height="47" fill="url(#map-belt)"/>
<path class="map__tropic" d="M${vx} 66.5H${vx + vw}M${vx} 113.5H${vx + vw}"/>
<path class="map__land" d="${dots}"/>
<g>${routes}</g>
<rect class="map__roastery" x="${f2(rx - 2.2)}" y="${f2(ry - 2.2)}" width="4.4" height="4.4" transform="rotate(45 ${f2(rx)} ${f2(ry)})"/>
<text class="map__roastery-label" x="${f2(rx + 5)}" y="${f2(ry + 1.5)}">${esc(T('Roastery'))}</text>
<g>${pins}</g>
<text class="map__label" text-anchor="middle" data-map-label></text>`;
  }

  function originMarkup(p) {
    const f = p.farm;
    return `<p class="origin-panel__eyebrow">${esc(originLabel(p))}</p>
<h3 class="origin-panel__title">${esc(T(f.name))}</h3>
<p class="origin-panel__who">${esc(T('{name} · partner since {year}', { name: T(f.producer), year: f.since }))}</p>
<p class="origin-panel__story">${esc(T(f.story))}</p>
<dl class="origin-panel__facts">
<div><dt>${esc(T('Altitude'))}</dt><dd>${num(f.altitude)} m</dd></div>
<div><dt>${esc(T('Variety'))}</dt><dd>${esc(T(f.variety))}</dd></div>
<div><dt>${esc(T('Process'))}</dt><dd>${esc(T(p.process))}</dd></div>
<div><dt>${esc(T('Harvest'))}</dt><dd>${esc(T(f.harvest))}</dd></div>
</dl>
<div class="pay">
<p class="pay__title">${esc(T('Green coffee price per kg'))}</p>
<div class="pay__row"><span>${esc(T('Kestrova paid'))}</span><span class="pay__bar" aria-hidden="true"><i style="width:${((f.paid / PAY_SCALE_MAX) * 100).toFixed(1)}%"></i></span><b>${money(f.paid)}</b></div>
<div class="pay__row pay__row--market"><span>${esc(T('Commodity market'))}</span><span class="pay__bar" aria-hidden="true"><i style="width:${((COMMODITY_PER_KG / PAY_SCALE_MAX) * 100).toFixed(1)}%"></i></span><b>${money(COMMODITY_PER_KG)}</b></div>
<p class="pay__x">${esc(T('{x}× the commodity price', { x: num(f.paid / COMMODITY_PER_KG, 1) }))}</p>
</div>
<button class="btn btn--primary origin-panel__cta" type="button" data-shop-coffee="${p.id}">${esc(T('Shop {name}', { name: pName(p) }))}<svg aria-hidden="true"><use href="#i-arrow"/></svg></button>`;
  }

  buildMap();
  const mapLabel = $('[data-map-label]', map);
  originTabs.innerHTML = origins.map((p, i) => `<button class="origin-tab" type="button" role="tab" id="origin-tab-${p.id}" aria-controls="origin-panel" aria-selected="false" tabindex="-1" data-tab="${i}"><span class="origin-tab__dot" style="background:${roastColor(p.roast)}" aria-hidden="true"></span>${esc(T(p.country))}</button>`).join('');
  const tabs = $$('[role="tab"]', originTabs);
  let originIndex = -1;

  function selectOrigin(i, moveFocus = false) {
    if (i === originIndex) { if (moveFocus) tabs[i].focus(); return; }
    const first = originIndex === -1;
    originIndex = i;
    const p = origins[i];
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    if (moveFocus) tabs[i].focus();
    $$('[data-pin]', map).forEach(pin => pin.classList.toggle('is-active', Number(pin.dataset.pin) === i));
    $$('[data-route]', map).forEach(r => r.classList.toggle('is-active', Number(r.dataset.route) === i));
    const [x, y] = project(p.farm.lon, p.farm.lat);
    mapLabel.setAttribute('x', f2(x));
    mapLabel.setAttribute('y', f2(y - 5));
    mapLabel.textContent = originLabel(p);
    originPanel.setAttribute('aria-labelledby', tabs[i].id);
    originPanel.innerHTML = originMarkup(p);
    if (!first && !reduced) {
      originPanel.classList.remove('is-swap');
      void originPanel.offsetWidth;
      originPanel.classList.add('is-swap');
    }
  }

  originTabs.addEventListener('click', e => { const t = e.target.closest('[role="tab"]'); if (t) selectOrigin(Number(t.dataset.tab)); });
  originTabs.addEventListener('keydown', e => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = null;
    if (e.key in keys) next = (originIndex + keys[e.key] + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next === null) return;
    e.preventDefault();
    selectOrigin(next, true);
  });
  map.addEventListener('click', e => { const pin = e.target.closest('[data-pin]'); if (pin) selectOrigin(Number(pin.dataset.pin)); });
  originPanel.addEventListener('click', e => { const b = e.target.closest('[data-shop-coffee]'); if (b) spotlight(b.dataset.shopCoffee); });
  selectOrigin(Math.max(0, ORIGIN_ORDER.indexOf(ORIGIN_START)));

  /* ---------- Brew guide ---------- */
  $$('.acc__btn').forEach(btn => btn.addEventListener('click', () => {
    const open = btn.getAttribute('aria-expanded') !== 'true';
    btn.setAttribute('aria-expanded', String(open));
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    if (panel) panel.dataset.open = String(open);
  }));

  const cupsOut = $('[data-brew-cups]');
  const cupsDec = $('[data-brew-dec]');
  const cupsInc = $('[data-brew-inc]');
  let cups = parseInt(cupsOut.textContent, 10) || 2;

  function renderCups(flash) {
    cupsOut.textContent = cups === 1 ? T('1 cup') : T('{n} cups', { n: cups });
    cupsDec.disabled = cups <= CUPS_MIN;
    cupsInc.disabled = cups >= CUPS_MAX;
    $$('[data-method]').forEach(m => {
      const grams = Number(m.dataset.g) * cups;
      const coffee = $('[data-coffee]', m);
      const water = $('[data-water]', m);
      coffee.textContent = `${num(grams)} g`;
      water.textContent = `${num(grams * Number(m.dataset.ratio))} ${m.dataset.unit}`;
      if (flash && !reduced) [coffee, water].forEach(dd => { dd.classList.remove('is-tick'); void dd.offsetWidth; dd.classList.add('is-tick'); });
    });
  }
  // When a button disables itself at a limit, keyboard focus moves to the other one instead of being lost.
  const changeCups = delta => {
    cups = Math.min(CUPS_MAX, Math.max(CUPS_MIN, cups + delta));
    renderCups(true);
    const pressed = delta < 0 ? cupsDec : cupsInc;
    const other = delta < 0 ? cupsInc : cupsDec;
    if (pressed.disabled) other.focus();
  };
  cupsDec.addEventListener('click', () => changeCups(-1));
  cupsInc.addEventListener('click', () => changeCups(1));
  renderCups(false);

  /* ---------- Reviews carousel ---------- */
  const track = $('[data-rev-track]');
  const revPrev = $('[data-rev-prev]');
  const revNext = $('[data-rev-next]');
  const revStep = () => {
    const card = track.firstElementChild;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
  };
  let revRaf = 0;
  function syncRev() {
    revRaf = 0;
    const max = track.scrollWidth - track.clientWidth - 2;
    revPrev.disabled = track.scrollLeft <= 2;
    revNext.disabled = track.scrollLeft >= max;
  }
  const queueRev = () => { if (!revRaf) revRaf = requestAnimationFrame(syncRev); };
  revPrev.addEventListener('click', () => {
    track.scrollBy({ left: -revStep(), behavior: scrollMode() });
    if (track.scrollLeft - revStep() <= 2) revNext.focus();
  });
  revNext.addEventListener('click', () => {
    track.scrollBy({ left: revStep(), behavior: scrollMode() });
    if (track.scrollLeft + revStep() >= track.scrollWidth - track.clientWidth - 2) revPrev.focus();
  });
  track.addEventListener('scroll', queueRev, { passive: true });
  window.addEventListener('resize', queueRev);
  syncRev();

  /* ---------- Newsletter ---------- */
  const news = $('[data-news]');
  const newsInput = $('#news-email');
  const newsMsg = $('[data-news-msg]');
  const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
  news.addEventListener('submit', e => {
    e.preventDefault();
    const value = newsInput.value.trim();
    let error = '';
    if (!value) error = T('Enter your email so we know where to send it.');
    else if (!EMAIL_RE.test(value)) error = T('That email looks incomplete. Check for a typo?');
    newsMsg.classList.toggle('is-error', !!error);
    newsMsg.classList.toggle('is-ok', !error);
    if (error) {
      newsInput.setAttribute('aria-invalid', 'true');
      newsMsg.textContent = error;
      newsInput.focus();
      return;
    }
    newsInput.removeAttribute('aria-invalid');
    newsMsg.textContent = T("You're on the list. The next Roast Letter lands on the first Monday of the month.");
    news.reset();
  });
  newsInput.addEventListener('input', () => { if (newsInput.hasAttribute('aria-invalid')) newsInput.removeAttribute('aria-invalid'); });

  /* ---------- Reveal, visibility and motion preference ---------- */
  const revealEls = $$('[data-reveal]');
  if ('IntersectionObserver' in window) {
    if (!reduced) {
      document.body.classList.add('js-reveal');
      const revealIO = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('is-in'); revealIO.unobserve(entry.target); }
      }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      revealEls.forEach(el => revealIO.observe(el));
    }
    new IntersectionObserver(entries => entries.forEach(entry => {
      heroVisible = entry.isIntersecting;
      hero.classList.toggle('is-paused', !heroVisible);
      syncTicker();
    })).observe(hero);
    new IntersectionObserver(entries => entries.forEach(entry => {
      mapCard.classList.toggle('is-paused', !entry.isIntersecting);
    })).observe(mapCard);
  }

  document.addEventListener('visibilitychange', syncTicker);
  const onMotionChange = e => {
    reduced = e.matches;
    if (reduced) { revealEls.forEach(el => el.classList.add('is-in')); resetTilt(); }
    syncTicker();
  };
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', onMotionChange);
  syncTicker();
})();
