'use strict';

(() => {
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-GB';
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReduced = () => Boolean(motionQuery && motionQuery.matches);
  const canAnimate = el => Boolean(el) && typeof el.animate === 'function' && !prefersReduced();
  const HAS_IO = 'IntersectionObserver' in window;

  /* ---------- Options ---------- */
  const DRIVE_IN = {
    distance: 160,          // user units the car travels while braking into place
    duration: 1800,         // ms
    turns: 2.75,            // wheel revolutions during the drive-in
    easing: 'cubic-bezier(.16,1,.3,1)',
    lightDelay: 1150,       // ms before the headlight strip sweeps on
    lightDuration: 800,
    threshold: 0.35,        // share of the car that must be visible to start
  };
  const WHEEL_SWAP = { duration: 700, easing: 'cubic-bezier(.65,0,.35,1)' };
  const REVEAL = { threshold: 0, rootMargin: '0px 0px -10% 0px' }; // starts as soon as the top edge is 10% inside the viewport
  const COUNT_MS = 650;       // range number tween
  const LIVE_DEBOUNCE_MS = 500;
  const FORM_DELAY_MS = 1400; // simulated network time for the reservation
  const NAV_BREAKPOINT = 860;
  const REF_PREFIX = 'AX-26-';

  // The hero car keeps room for its headlight beam; cars framed on a card are cropped to the body and drop the beam.
  const CAR_VIEWBOX = { full: '0 0 880 300', tight: '22 18 764 280' };
  const TIGHT_FRAME = new Set(['config', 'summary']);

  const RANGE_MODEL = {
    optimalTemp: 21,      // °C with no thermal loss
    tempLoss: 0.00018,    // loss per squared degree away from optimal
    refSpeed: 90,         // km/h where the WLTP figure roughly holds
    aeroShare: 0.3,       // share of consumption that grows with speed²
    climateMild: 0.97,
    climateHarsh: 0.92,
    harshBelow: 10,
    harshAbove: 28,
    tripKm: 1000,
    firstLeg: 0.9,        // 100% to 10% on departure
    chargeLeg: 0.7,       // 10% to 80% per fast-charge stop
    barScale: 1.3,        // full battery bar = WLTP range × barScale
    lowShare: 0.6,        // below this share of WLTP the bar turns rose
  };

  const COLORS = { tire: '#0B1220', sidewall: '#273449', rim: '#D5DCE6', rimEdge: '#AEB8C6', rimDark: '#0B1220', caliper: '#E11D48', light: '#BFF3FF', lightGlow: '#00C2FF', tail: '#E11D48', accent: '#00C2FF' };

  const TRIMS = {
    standard: { name: 'Standard', price: 34900, monthly: 349, range: 410, battery: 58, accel: 7.4 },
    long: { name: 'Long Range', price: 39900, monthly: 399, range: 512, battery: 77, accel: 5.9 },
    dual: { name: 'Dual Motor', price: 46500, monthly: 469, range: 478, battery: 77, accel: 4.4 },
  };
  const PAINTS = {
    cyan: { name: 'Spark Cyan', hex: '#00C2FF', price: 0, note: 'Launch colour with a pearl that leans teal in the shade.' },
    frost: { name: 'Arctic Frost', hex: '#E6EAF0', price: 0, note: 'Bright solid white under a satin clear coat.' },
    rose: { name: 'Signal Rose', hex: '#E11D48', price: 1200, note: 'Three-layer red that glows under city lights.' },
    navy: { name: 'Midnight Navy', hex: '#1E2A44', price: 900, note: 'Deep metallic blue that reads black at night.' },
    lunar: { name: 'Lunar Grey', hex: '#94A3B8', price: 700, note: 'Cool grey with a fine metallic flake.' },
  };
  const WHEELS = {
    aero: { name: 'Aero 18″', price: 0, factor: 1 },
    turbine: { name: 'Turbine 19″', price: 800, factor: 0.97 },
    split: { name: 'Split 20″', price: 1400, factor: 0.94 },
  };
  const CAR_LABELS = {
    hero: 'Arvesk Ixen electric hatchback, side view',
    config: 'Your configured Arvesk Ixen',
    summary: 'Arvesk Ixen in your chosen build',
  };

  const state = { trim: 'long', paint: 'cyan', wheels: 'aero', temp: 12, speed: 110, climate: true, billing: 'cash' };

  /* ---------- Helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const setText = (sel, text) => $$(sel).forEach(el => { if (el.textContent !== text) el.textContent = text; });
  const eur = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
  const int = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
  const dec = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const extra = price => (price === 0 ? T('Included') : `+${eur.format(price)}`);
  const NBSP = '\u00a0';

  // Writes a figure followed by a smaller unit that never splits across lines.
  function setWithUnit(el, value, unit) {
    const span = document.createElement('span');
    span.className = 'unit';
    span.textContent = unit;
    el.textContent = value;
    el.append(span);
  }

  /* ---------- Car drawing ---------- */
  // Side view, nose to the right, ground at y=276. Wheels sit at x=180 and x=610 (y=222, tyre r=54); the body leaves an r=62 arch around each.
  // Tall body side, slim glass band, long wheelbase, short overhangs, fast roof: the proportions of a compact electric crossover.
  // An original shape, not a tracing of any production car.
  const BODY_D = 'M60 234C50 231 44 214 44 194L46 150C47 134 54 122 68 110L100 76C150 54 262 38 368 38C418 38 452 46 480 62L556 108C628 112 696 124 732 140C750 148 762 162 764 180L764 212C764 228 756 236 742 236L670.4 236A62 62 0 0 0 549.6 236L240.4 236A62 62 0 0 0 119.6 236L68 236C63 236 61 235 60 234Z';
  const WINDOW_D = 'M138 104C150 82 172 68 204 60C270 48 338 46 382 47C424 48 446 55 464 68L524 108L152 106C142 106 134 109 138 104Z';
  const MIRROR_D = 'M520 101L552 96C561 95 564 102 560 109L555 114H526Z';
  const LIGHT_D = 'M698 135C720 139 740 147 754 161';
  const TAIL_D = 'M47 150C50 134 58 122 72 110';
  const CLADDING_D = 'M60 234C52 231 48 222 46 212L119 212L119.6 236L68 236C63 236 61 235 60 234ZM240.4 236L241 214L549 214L549.6 236ZM670.4 236L671 213L764 208L764 212C764 228 756 236 742 236Z';
  const ARCHES_D = 'M119.6 236A62 62 0 0 1 240.4 236M549.6 236A62 62 0 0 1 670.4 236';

  // Every rim is centred on 0,0 with an invisible r=36 circle so its bounding box stays centred while it rotates.
  function rimSVG(type) {
    const ring = '<circle r="36" fill="none"/>';
    const repeat = (n, make) => Array.from({ length: n }, (_, i) => make((360 / n) * i)).join('');
    if (type === 'turbine') {
      return ring
        + repeat(10, a => `<path transform="rotate(${a})" d="M-3 -10C6 -16 8 -27 3 -35L-4 -34C0 -26 -2 -18 -9 -12Z" fill="${COLORS.rim}"/>`)
        + `<circle r="34" fill="none" stroke="${COLORS.rim}" stroke-width="3"/><circle r="10" fill="${COLORS.rim}"/><circle r="4" fill="${COLORS.rimDark}"/>`;
    }
    if (type === 'split') {
      return ring
        + repeat(5, a => `<g transform="rotate(${a})"><path d="M-8 -33L-2.5 -9H2.5L8 -33Z" fill="${COLORS.rim}"/><path d="M-1.4 -32L-.6 -12H.6L1.4 -32Z" fill="${COLORS.rimDark}"/></g>`)
        + `<circle r="34" fill="none" stroke="${COLORS.rim}" stroke-width="4"/><circle r="11" fill="${COLORS.rim}"/><circle r="4.5" fill="${COLORS.rimDark}"/>`;
    }
    return `<circle r="36" fill="${COLORS.rim}"/><circle r="34.6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.2"/><circle r="30" fill="none" stroke="${COLORS.rimEdge}" stroke-width="1.2"/><circle r="20" fill="${COLORS.rimEdge}" opacity=".45"/>`
      + repeat(5, a => `<rect transform="rotate(${a})" x="-5" y="-30" width="10" height="16" rx="5" fill="${COLORS.rimDark}"/>`)
      + `<circle r="10" fill="#93A1B5"/><circle r="4" fill="${COLORS.rimDark}"/><circle r="1.8" fill="${COLORS.accent}"/>`;
  }

  // A low-profile tyre with a lit edge and a brake disc behind the rim. The rim art is drawn at r=36 and scaled up to fill it.
  function wheelSVG(x) {
    return `<g class="car__wheel" transform="translate(${x} 222)">
      <circle r="54" fill="${COLORS.tire}"/>
      <path d="M-50 -20A54 54 0 0 1 20 -50" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="2.5" stroke-linecap="round"/>
      <circle r="49" fill="none" stroke="${COLORS.sidewall}" stroke-width="1.5"/>
      <circle r="43" fill="#070B14"/>
      <g transform="scale(1.14)">
        <circle r="27" fill="#2B3445"/><circle r="27" fill="none" stroke="#465066" stroke-width="1.2"/>
        <path d="M14 -27A31 31 0 0 1 30 -8" fill="none" stroke="${COLORS.caliper}" stroke-width="7" stroke-linecap="round"/>
        <g class="car__rim">${rimSVG(state.wheels)}</g>
      </g>
    </g>`;
  }

  function carSVG(id, label, tight) {
    const beam = tight ? '' : `<polygon class="car__beam" points="752,160 880,112 880,214" fill="url(#${id}-beam)"/>`;
    return `<svg class="car" viewBox="${tight ? CAR_VIEWBOX.tight : CAR_VIEWBOX.full}" role="img" aria-label="${label}" focusable="false">
      <defs>
        <linearGradient id="${id}-shade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".3" stop-color="#fff" stop-opacity=".08"/>
          <stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".42"/>
        </linearGradient>
        <linearGradient id="${id}-glass" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#2A3A5A"/><stop offset="1" stop-color="#070C18"/></linearGradient>
        <linearGradient id="${id}-beam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8BE9FF" stop-opacity=".7"/><stop offset="1" stop-color="#00C2FF" stop-opacity="0"/></linearGradient>
        <radialGradient id="${id}-shadow"><stop offset="0" stop-color="#020617" stop-opacity=".55"/><stop offset="1" stop-color="#020617" stop-opacity="0"/></radialGradient>
        <filter id="${id}-glow" x="-30%" y="-300%" width="160%" height="700%"><feGaussianBlur stdDeviation="4"/></filter>
      </defs>
      ${beam}
      <g class="car__drive">
        <ellipse cx="404" cy="278" rx="372" ry="16" fill="url(#${id}-shadow)"/>
        <ellipse cx="180" cy="276" rx="56" ry="6" fill="#020617" opacity=".55"/><ellipse cx="610" cy="276" rx="56" ry="6" fill="#020617" opacity=".55"/>
        <path d="${ARCHES_D}" fill="#05080F"/>
        <path class="car__paint" d="${BODY_D}"/>
        <path d="${BODY_D}" fill="url(#${id}-shade)"/>
        <!-- Sculpting: the sky on the shoulder, the ground in the lower doors, a sharp crease between them -->
        <path d="M48 144C240 126 520 124 746 148L758 166C520 144 240 146 46 162Z" fill="#fff" opacity=".14"/>
        <path d="M45 184C240 168 520 168 763 186L764 212C764 228 756 236 742 236L68 236C63 236 61 235 60 234C50 231 44 214 44 194Z" fill="#000" opacity=".17"/>
        <path d="M47 146C240 128 520 126 748 150" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.6"/>
        <path d="M102 76C160 54 262 40 368 40C418 40 452 48 478 63" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/>
        <path d="${CLADDING_D}" fill="#0B1220"/>
        <path d="${ARCHES_D}" fill="none" stroke="#0B1220" stroke-width="9"/>
        <path d="M254 224H536" stroke="#fff" stroke-opacity=".16" stroke-width="1.5"/>
        <!-- Glass: one dark band with the pillars blacked out -->
        <path d="${WINDOW_D}" fill="url(#${id}-glass)"/>
        <path d="M214 58C272 50 330 47 382 48L330 106H250Z" fill="#fff" opacity=".08"/>
        <path d="M398 48C424 49 444 55 462 66L472 72L432 106H372Z" fill="#fff" opacity=".05"/>
        <path d="M328 47L338 47L342 107L330 107Z" fill="#060A14"/>
        <path d="M196 62L207 59L232 106L216 106Z" fill="#060A14"/>
        <path d="M138 104C150 82 172 68 204 60C270 48 338 46 382 47C424 48 446 55 464 68L524 108" fill="none" stroke="#0B1220" stroke-opacity=".5" stroke-width="2"/>
        <path d="M152 106L524 108" stroke="#C9D3E0" stroke-opacity=".55" stroke-width="1.6"/>
        <path d="M146 60L162 50C166 48 169 50 168 54L166 60Z" fill="#0B1220"/>
        <!-- Shut lines, flush handles, charge door -->
        <path d="M222 108C238 140 246 172 246 206M336 108L340 214M528 110C540 144 546 180 544 214" fill="none" stroke="#0B1220" stroke-opacity=".34" stroke-width="1.4"/>
        <path d="M556 108C628 112 696 124 732 140" fill="none" stroke="#0B1220" stroke-opacity=".22" stroke-width="1.2"/>
        <rect x="286" y="126" width="36" height="6" rx="3" fill="#0B1220" opacity=".42"/><rect x="286" y="126" width="36" height="1.6" rx=".8" fill="#fff" opacity=".35"/>
        <rect x="472" y="128" width="36" height="6" rx="3" fill="#0B1220" opacity=".42"/><rect x="472" y="128" width="36" height="1.6" rx=".8" fill="#fff" opacity=".35"/>
        <rect x="90" y="132" width="22" height="14" rx="4" fill="none" stroke="#0B1220" stroke-opacity=".32" stroke-width="1.4"/>
        <path class="car__paint" d="${MIRROR_D}"/>
        <path d="${MIRROR_D}" fill="url(#${id}-shade)"/>
        <path d="M526 114H555" stroke="#0B1220" stroke-opacity=".6" stroke-width="2.4"/>
        <!-- Lamps and lower intake -->
        <path d="M712 218H756" stroke="${COLORS.accent}" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M690 130C716 134 742 144 758 162L752 168C736 154 714 146 688 140Z" fill="#060A14"/>
        <path d="M44 156C47 136 56 122 72 108L78 114C64 126 56 140 53 156Z" fill="#1A0710"/>
        <path d="${TAIL_D}" fill="none" stroke="${COLORS.tail}" stroke-width="10" stroke-linecap="round" filter="url(#${id}-glow)" opacity=".7"/>
        <path d="${TAIL_D}" fill="none" stroke="${COLORS.tail}" stroke-width="3.5" stroke-linecap="round"/>
        <path class="car__light-glow" d="${LIGHT_D}" fill="none" stroke="${COLORS.lightGlow}" stroke-width="12" stroke-linecap="round" filter="url(#${id}-glow)"/>
        <path class="car__light" d="${LIGHT_D}" pathLength="100" fill="none" stroke="${COLORS.light}" stroke-width="3.5" stroke-linecap="round"/>
        ${wheelSVG(180)}${wheelSVG(610)}
      </g>
    </svg>`;
  }

  function mountCars() {
    $$('[data-car]').forEach(mount => {
      const key = mount.dataset.car;
      mount.innerHTML = carSVG(`car-${key}`, T(CAR_LABELS[key] || CAR_LABELS.hero), TIGHT_FRAME.has(key));
    });
    $$('[data-rim]').forEach(slot => {
      slot.innerHTML = `<svg viewBox="-52 -52 104 104" focusable="false"><circle r="50" fill="${COLORS.tire}"/><circle r="44" fill="none" stroke="${COLORS.sidewall}" stroke-width="2"/>${rimSVG(slot.dataset.rim)}</svg>`;
    });
  }

  /* ---------- Signature: drive-in, wheel spin, headlight sweep ---------- */
  function driveIn(svg) {
    if (!canAnimate(svg)) return;
    const drive = $('.car__drive', svg);
    const timing = { duration: DRIVE_IN.duration, easing: DRIVE_IN.easing, fill: 'backwards' };
    drive.animate([{ transform: `translateX(${-DRIVE_IN.distance}px)` }, { transform: 'translateX(0px)' }], timing);
    $$('.car__rim', svg).forEach(rim => rim.animate(
      [{ transform: `rotate(${-360 * DRIVE_IN.turns}deg)` }, { transform: 'rotate(0deg)' }], timing));

    const lightTiming = { delay: DRIVE_IN.lightDelay, duration: DRIVE_IN.lightDuration, easing: 'cubic-bezier(.65,0,.35,1)', fill: 'backwards' };
    $('.car__light', svg).animate([{ strokeDashoffset: 100 }, { strokeDashoffset: 0 }], lightTiming);
    $$('.car__light-glow, .car__beam', svg).forEach(el => {
      const rest = parseFloat(getComputedStyle(el).opacity) || 1;
      el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.65 }, { opacity: rest }],
        { ...lightTiming, duration: DRIVE_IN.lightDuration * 1.6 });
    });
  }

  function watchEntrances() {
    const cars = $$('[data-entrance]').map(mount => $('svg', mount)).filter(Boolean);
    if (!HAS_IO) { cars.forEach(driveIn); return; }
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      io.unobserve(entry.target);
      driveIn(entry.target);
    }), { threshold: DRIVE_IN.threshold });
    cars.forEach(svg => io.observe(svg));
  }

  /* ---------- Configurator ---------- */
  function setPaint(key) {
    const paint = PAINTS[key];
    if (!paint) return;
    state.paint = key;
    document.body.style.setProperty('--paint', paint.hex);
    setText('[data-paint-name]', T(paint.name));
    setText('[data-paint-note]', T(paint.note));
    setText('[data-paint-price]', extra(paint.price));
    updatePrices();
  }

  function setWheels(key, spin) {
    if (!WHEELS[key]) return;
    state.wheels = key;
    $$('.car__rim').forEach(rim => {
      rim.innerHTML = rimSVG(key);
      if (spin && canAnimate(rim)) rim.animate([{ transform: 'rotate(-360deg)' }, { transform: 'rotate(0deg)' }], WHEEL_SWAP);
    });
    setText('[data-wheel-name]', T(WHEELS[key].name));
    setText('[data-wheel-price]', extra(WHEELS[key].price));
    updatePrices();
    updateRange();
  }

  function renderWheelDeltas() {
    Object.entries(WHEELS).forEach(([key, wheel]) => {
      const pct = Math.round((1 - wheel.factor) * 100);
      setText(`[data-wheel-delta="${key}"]`, pct === 0 ? T('Best range') : T('{n}% range').replace('{n}', `−${pct}`));
    });
  }

  /* ---------- Prices and the stage read-outs ---------- */
  function updatePrices() {
    const trim = TRIMS[state.trim];
    const paint = PAINTS[state.paint];
    const wheels = WHEELS[state.wheels];
    const monthly = state.billing === 'monthly';

    Object.entries(TRIMS).forEach(([key, t]) => setText(`[data-trim-price="${key}"]`, eur.format(monthly ? t.monthly : t.price)));
    setText('[data-trim-per]', monthly ? T('/month') : '');
    $$('[data-billing-note]').forEach(note => { note.hidden = note.dataset.billingNote !== state.billing; });

    setText('[data-sum="trim"]', T(trim.name));
    setText('[data-sum="trim-price"]', eur.format(trim.price));
    setText('[data-sum="paint-price"]', extra(paint.price));
    setText('[data-sum="wheel-price"]', extra(wheels.price));
    setText('[data-sum="total"]', eur.format(trim.price + paint.price + wheels.price));

    setText('[data-sum="wltp"]', `${int.format(Math.round(trim.range * wheels.factor))}${NBSP}km`);
    setText('[data-sum="accel"]', `${dec.format(trim.accel)}${NBSP}s`);
    $$('[data-sum="monthly"]').forEach(el => setWithUnit(el, eur.format(trim.monthly), T('/month')));
  }

  function setTrim(key) {
    if (!TRIMS[key]) return;
    state.trim = key;
    $$('input[name="range-trim"]').forEach(input => { input.checked = input.value === key; });
    const select = $('#res-trim');
    if (select) select.value = key;
    $$('[data-trim-card]').forEach(card => card.classList.toggle('is-picked', card.dataset.trimCard === key));
    updatePrices();
    updateRange();
  }

  /* ---------- Range estimator ---------- */
  const rangeEls = {
    km: $('#range-km'), share: $('#range-share'), battery: $('#battery'), fill: $('#battery-fill'),
    time: $('#range-time'), use: $('#range-use'), stops: $('#range-stops'), live: $('#range-live'),
    temp: $('#temp'), speed: $('#speed'), tempOut: $('#temp-out'), speedOut: $('#speed-out'), climate: $('#climate'),
  };
  let tweenFrame = 0;
  let liveTimer = 0;

  function estimateKm() {
    const m = RANGE_MODEL;
    const speedFactor = 1 / ((1 - m.aeroShare) + m.aeroShare * (state.speed / m.refSpeed) ** 2);
    const tempFactor = 1 - m.tempLoss * (state.temp - m.optimalTemp) ** 2;
    const harsh = state.temp < m.harshBelow || state.temp > m.harshAbove;
    const climateFactor = state.climate ? (harsh ? m.climateHarsh : m.climateMild) : 1;
    return Math.max(0, Math.round(TRIMS[state.trim].range * speedFactor * tempFactor * climateFactor * WHEELS[state.wheels].factor));
  }

  function countTo(el, to) {
    cancelAnimationFrame(tweenFrame);
    const from = Number(el.dataset.value || 0);
    el.dataset.value = String(to);
    if (prefersReduced() || document.hidden || from === to) { el.textContent = int.format(to); return; }
    const start = performance.now();
    const step = now => {
      const p = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - (1 - p) ** 3;
      el.textContent = int.format(Math.round(from + (to - from) * eased));
      if (p < 1) tweenFrame = requestAnimationFrame(step);
    };
    tweenFrame = requestAnimationFrame(step);
  }

  function setFill(input) {
    const min = Number(input.min), max = Number(input.max);
    input.style.setProperty('--fill', `${((Number(input.value) - min) / (max - min)) * 100}%`);
  }

  function updateRange() {
    const e = rangeEls;
    if (!e.km) return;
    const m = RANGE_MODEL;
    const trim = TRIMS[state.trim];
    const km = estimateKm();

    countTo(e.km, km);
    e.fill.style.transform = `scaleX(${Math.min(1, km / (trim.range * m.barScale)).toFixed(3)})`;
    e.battery.classList.toggle('is-low', km < trim.range * m.lowShare);
    e.share.textContent = T('{n}% of the WLTP rating').replace('{n}', int.format(Math.round((km / trim.range) * 100)));

    const minutes = Math.round((km / state.speed) * 60);
    e.time.textContent = `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
    setWithUnit(e.use, dec.format((trim.battery / Math.max(km, 1)) * 100), `kWh/100${NBSP}km`);
    e.stops.textContent = int.format(Math.max(0, Math.ceil((m.tripKm - km * m.firstLeg) / (km * m.chargeLeg))));

    e.tempOut.textContent = `${int.format(state.temp)} °C`;
    e.speedOut.textContent = `${int.format(state.speed)} km/h`;

    clearTimeout(liveTimer);
    liveTimer = setTimeout(() => { e.live.textContent = `${T('Estimated range')}: ${int.format(km)} km`; }, LIVE_DEBOUNCE_MS);
  }

  function bindRange() {
    const e = rangeEls;
    if (!e.temp) return;
    e.battery.style.setProperty('--wltp-share', (1 / RANGE_MODEL.barScale).toFixed(3));
    state.temp = Number(e.temp.value);
    state.speed = Number(e.speed.value);
    state.climate = e.climate.checked;
    [e.temp, e.speed].forEach(input => {
      setFill(input);
      input.addEventListener('input', () => {
        state[input.id === 'temp' ? 'temp' : 'speed'] = Number(input.value);
        setFill(input);
        updateRange();
      });
    });
    e.climate.addEventListener('change', () => { state.climate = e.climate.checked; updateRange(); });
    $$('input[name="range-trim"]').forEach(input => input.addEventListener('change', () => setTrim(input.value)));
  }

  /* ---------- Charging tabs ---------- */
  function bindTabs() {
    const tabs = $$('[role="tab"]');
    const select = tab => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (!(event.key in keys)) return;
        event.preventDefault();
        const next = tabs[(keys[event.key] + tabs.length) % tabs.length];
        select(next);
        next.focus();
      });
    });
  }

  /* ---------- Navigation ---------- */
  function bindNav() {
    const toggle = $('.nav__toggle');
    const menu = $('#nav-menu');
    if (!toggle || !menu) return;
    const setOpen = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
      menu.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', event => { if (event.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    window.addEventListener('resize', () => { if (window.innerWidth > NAV_BREAKPOINT) setOpen(false); });

    if (!HAS_IO) return;
    const links = $$('a[href^="#"]', menu);
    // The hero is observed too: it matches no link, so scrolling back to the top clears the highlight.
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const hash = entry.target.id ? `#${entry.target.id}` : '';
      links.forEach(link => {
        if (hash && link.getAttribute('href') === hash) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
    }), { rootMargin: '-45% 0px -50% 0px' });
    const hero = $('.hero');
    if (hero) io.observe(hero);
    links.forEach(link => { const target = document.querySelector(link.getAttribute('href')); if (target) io.observe(target); });
  }

  /* ---------- Reveals and the live map ---------- */
  function bindReveals() {
    if (!HAS_IO || prefersReduced()) return;
    document.documentElement.classList.add('has-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      if (entry.target.id === 'charge-map') entry.target.classList.add('is-drawn');
      io.unobserve(entry.target);
    }), REVEAL);
    $$('[data-reveal]').forEach(el => io.observe(el));
  }

  // Pin pulses only run while the map is on screen and the tab is visible.
  function bindMap() {
    const map = $('#charge-map');
    if (!map || prefersReduced()) return;
    let onScreen = !HAS_IO;
    const sync = () => map.classList.toggle('is-live', onScreen && !document.hidden);
    if (HAS_IO) new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); }).observe(map);
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  /* ---------- Trims ---------- */
  function bindTrims() {
    $$('input[name="billing"]').forEach(input => input.addEventListener('change', () => { state.billing = input.value; updatePrices(); }));
    $$('[data-pick-trim]').forEach(link => link.addEventListener('click', () => setTrim(link.dataset.pickTrim)));
  }

  /* ---------- Reservation form ---------- */
  function bindForm() {
    const form = $('#res-form');
    if (!form) return;
    const success = $('#res-success');
    const submit = $('#res-submit');
    const fields = {
      name: { input: $('#res-name'), error: $('#res-name-error'), valid: v => v.trim().length >= 2, message: 'Enter your full name.' },
      email: { input: $('#res-email'), error: $('#res-email-error'), valid: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), message: 'Enter a valid email address.' },
      terms: { input: $('#res-terms'), error: $('#res-terms-error'), valid: (_, el) => el.checked, message: 'Accept the reservation terms to continue.' },
    };
    let pending = 0;

    const check = field => {
      const ok = field.valid(field.input.value, field.input);
      field.input.setAttribute('aria-invalid', String(!ok));
      field.error.textContent = ok ? '' : T(field.message);
      return ok;
    };
    Object.values(fields).forEach(field => {
      const evt = field.input.type === 'checkbox' ? 'change' : 'input';
      field.input.addEventListener(evt, () => { if (field.input.getAttribute('aria-invalid') === 'true') check(field); });
    });

    $('#res-trim').addEventListener('change', event => setTrim(event.target.value));

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (submit.classList.contains('is-loading')) return;
      const invalid = Object.values(fields).filter(field => !check(field));
      if (invalid.length) { invalid[0].input.focus(); return; }
      submit.classList.add('is-loading');
      submit.setAttribute('aria-busy', 'true');
      pending = window.setTimeout(() => {
        submit.classList.remove('is-loading');
        submit.removeAttribute('aria-busy');
        const ref = `${REF_PREFIX}${String(Math.floor(1000 + Math.random() * 9000))}`;
        setText('[data-ref]', ref);
        form.hidden = true;
        success.hidden = false;
        success.focus();
      }, FORM_DELAY_MS);
    });

    $('#res-again').addEventListener('click', () => {
      clearTimeout(pending);
      form.reset();
      $('#res-trim').value = state.trim;
      Object.values(fields).forEach(field => { field.input.removeAttribute('aria-invalid'); field.error.textContent = ''; });
      success.hidden = true;
      form.hidden = false;
      fields.name.input.focus();
    });
  }

  /* ---------- Init ---------- */
  mountCars();
  renderWheelDeltas();
  bindRange();
  setPaint(state.paint);
  setWheels(state.wheels, false);
  setTrim(state.trim);
  $$('input[name="paint"]').forEach(input => input.addEventListener('change', () => setPaint(input.value)));
  $$('input[name="wheels"]').forEach(input => input.addEventListener('change', () => setWheels(input.value, true)));
  bindTabs();
  bindNav();
  bindTrims();
  bindForm();
  bindReveals();
  bindMap();
  watchEntrances();
})();
