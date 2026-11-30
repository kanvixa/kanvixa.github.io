'use strict';

(() => {
  /* ---------- Options ---------- */
  const NAME_MAX = 12;
  const QTY_MIN = 1;
  const QTY_MAX = 200;
  const YOUTH_DISCOUNT = 6;                  // USD off per youth jersey, every tier
  const YOUTH_SIZES = ['YS', 'YM', 'YL'];
  const TIERS = [                            // unit price by minimum quantity, ascending
    { min: 1, price: 64, name: 'Single' },
    { min: 5, price: 54, name: 'Squad' },
    { min: 10, price: 46, name: 'Team' },
  ];
  // Placeholder blocked-word list. Replace with your own list or a moderation service before launch.
  const BLOCKED_WORDS = ['BADWORD', 'BLOCKEDWORD', 'NOTALLOWED'];
  const NAME_PATTERN = /^\p{L}[\p{L}' .-]*$/u;
  const NUMBER_PATTERN = /^\d{1,2}$/;
  const ADD_DELAY_MS = 700;                  // simulated cart request
  const ADDED_HOLD_MS = 1800;                // how long the button shows "Added to cart"
  const TILT_MAX_DEG = 8;
  const TEAM_PRESET_QTY = 10;
  const REVEAL_THRESHOLD = 0.01;             // share of an element that must be visible before it reveals
  const REVEAL_MARGIN = '0px 0px -40px 0px';
  // Name arc: chord and rise grow with the letter count, so the arch angle widens as names get longer.
  const ARC = { chordBase: 70, chordPerLetter: 16, riseBase: 3, risePerLetter: 2.3, overscan: 1.7, fill: 0.92, minSize: 14 };
  const LAYOUT = {
    back: { nameY: 134, nameChord: 210, nameMax: 40, numberY: 332, numberSize: 168 },
    front: { teamY: 180, teamChord: 190, teamMax: 30, numberY: 322, numberSize: 116 },
  };
  const COLORS = [
    { id: 'crimson', name: 'Crimson', hex: '#E11D48' },
    { id: 'gold', name: 'Gold', hex: '#FACC15', light: true },
    { id: 'teal', name: 'Teal', hex: '#14B8A6', light: true },
    { id: 'midnight', name: 'Midnight', hex: '#0E1726' },
    { id: 'white', name: 'White', hex: '#F8FAFC', light: true },
    { id: 'royal', name: 'Royal', hex: '#2563EB' },
    { id: 'forest', name: 'Forest', hex: '#166534' },
    { id: 'orange', name: 'Orange', hex: '#F97316', light: true },
    { id: 'purple', name: 'Purple', hex: '#7C3AED' },
    { id: 'silver', name: 'Silver', hex: '#94A3B8', light: true },
  ];
  // width: average glyph advance in em, used to fit the arc; outline/gap: stroke widths as a share of font size.
  const FONTS = {
    block: { label: 'Block', cls: 'f-block', width: 0.52, outline: 0.16, gap: 0, number: 1, title: false },
    script: { label: 'Script', cls: 'f-script', width: 0.46, outline: 0.12, gap: 0, number: 0.86, title: true },
    varsity: { label: 'Varsity', cls: 'f-varsity', width: 0.7, outline: 0.26, gap: 0.07, number: 0.8, title: false },
  };
  const NECKS = {
    crew: { label: 'Crew', front: 'C166 80 234 80 250 18' },
    vneck: { label: 'V-neck', front: 'L200 108 L250 18' },
    scoop: { label: 'Scoop', front: 'C156 132 244 132 250 18' },
  };
  const BACK_NECK = 'C172 46 228 46 250 18';
  // Club names and chest lettering go through kxT, so a translation can localize the fictional clubs.
  const GALLERY = [
    { club: 'Harbor Owls', meta: 'U16 girls · 14 jerseys', team: 'Owls', number: '11', primary: 'midnight', secondary: 'gold', trim: 'white', font: 'varsity', neck: 'vneck' },
    { club: 'Ember Valley Rec', meta: 'Adult rec league · 10 jerseys', team: 'Ember', number: '3', primary: 'orange', secondary: 'midnight', trim: 'white', font: 'block', neck: 'crew' },
    { club: 'Tidewater Mavens', meta: 'College club · 18 jerseys', team: 'Mavens', number: '21', primary: 'teal', secondary: 'white', trim: 'midnight', font: 'script', neck: 'scoop' },
    { club: 'Granite Hill Monarchs', meta: 'High school varsity · 15 jerseys', team: 'Monarchs', number: '0', primary: 'purple', secondary: 'gold', trim: 'white', font: 'varsity', neck: 'vneck' },
    { club: 'Southwyn Sparks', meta: 'U12 mixed · 12 jerseys', team: 'Sparks', number: '8', primary: 'white', secondary: 'crimson', trim: 'midnight', font: 'block', neck: 'vneck' },
    { club: 'Lakewick Ravens', meta: 'Over-35 league · 9 jerseys', team: 'Ravens', number: '14', primary: 'forest', secondary: 'white', trim: 'silver', font: 'script', neck: 'crew' },
  ];

  /* ---------- Helpers ---------- */
  const mq = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
  const reduceMotion = mq('(prefers-reduced-motion: reduce)');
  const finePointer = mq('(hover: hover) and (pointer: fine)');
  const t = typeof window.kxT === 'function' ? window.kxT : s => s;
  const fill = (key, vars) => t(key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const $ = id => document.getElementById(id);
  const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const moneyCents = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const decimal = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hex = id => (COLORS.find(c => c.id === id) || COLORS[0]).hex;
  const colorName = id => t((COLORS.find(c => c.id === id) || COLORS[0]).name);
  const scrollBehavior = () => (reduceMotion.matches ? 'auto' : 'smooth');
  const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const clampQty = n => Math.min(QTY_MAX, Math.max(QTY_MIN, Number.isFinite(n) ? Math.round(n) : QTY_MIN));
  // On touch screens, focusing a text field after a jump would pop the on-screen keyboard; focus a button instead.
  const focusAfterJump = (field, touchTarget) => (finePointer.matches ? field : touchTarget).focus({ preventScroll: true });

  document.documentElement.classList.add('js');

  /* ---------- Elements and state ---------- */
  const form = $('jersey-form');
  const builder = $('builder');
  const inputs = { name: $('f-name'), number: $('f-number'), team: $('f-team') };
  const msgs = { name: $('name-msg'), number: $('number-msg'), team: $('team-msg') };
  const hints = { name: msgs.name.textContent.trim(), number: msgs.number.textContent.trim(), team: msgs.team.textContent.trim() };
  const faces = { front: $('face-front'), back: $('face-back') };
  const flipper = $('flipper');
  const flipBtn = $('flip-btn');
  const qtyInput = $('f-qty');
  const addBtn = $('add-btn');
  const addLabel = $('add-label');
  const status = $('form-status');
  const cartWrap = $('cart-wrap');
  const cartBtn = $('cart-btn');
  const cartPanel = $('cart-panel');
  const cartBody = $('cart-body');

  const state = {
    name: inputs.name.value,
    number: inputs.number.value,
    team: inputs.team.value,
    primary: 'crimson',
    secondary: 'white',
    trim: 'gold',
    font: form.elements.font.value || 'block',
    neck: form.elements.neck.value || 'vneck',
    size: form.elements.size.value || 'L',
    qty: clampQty(parseInt(qtyInput.value, 10)),
    view: 'back',
    cart: [],
  };
  const touched = new Set();

  /* ---------- Jersey drawing ---------- */
  function displayCase(text, fontKey) {
    if (!FONTS[fontKey].title) return text.toUpperCase();
    return text.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  }

  function arcGeometry(len, baseY, maxChord) {
    const chord = Math.min(maxChord, ARC.chordBase + len * ARC.chordPerLetter);
    const rise = ARC.riseBase + len * ARC.risePerLetter;
    const r = (chord * chord) / (8 * rise) + rise / 2;      // circle through both chord ends and the apex
    const half = Math.asin(Math.min(1, chord / (2 * r)));
    const span = Math.min(Math.PI / 2 - 0.01, half * ARC.overscan); // path runs past the text so glyphs never fall off
    const cy = baseY - rise + r;
    const dx = r * Math.sin(span);
    const y = cy - r * Math.cos(span);
    return {
      d: `M${(200 - dx).toFixed(1)} ${y.toFixed(1)} A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(200 + dx).toFixed(1)} ${y.toFixed(1)}`,
      deg: Math.round((half * 360) / Math.PI),
      length: 2 * r * half,
    };
  }

  function lettering(fontKey, size, inner, attrs, extra = '') {
    const f = FONTS[fontKey];
    return `<g class="${f.cls}${extra}" font-size="${size.toFixed(1)}">` +
      `<text class="j-out" stroke-width="${(size * f.outline).toFixed(1)}" ${attrs}>${inner}</text>` +
      `<text class="j-fill" stroke-width="${(size * f.gap).toFixed(1)}" ${attrs}>${inner}</text></g>`;
  }

  function arcText(uid, key, text, fontKey, baseY, maxChord, maxSize, ghost) {
    const f = FONTS[fontKey];
    const len = [...text].length;
    const geo = arcGeometry(len, baseY, maxChord);
    const size = Math.max(ARC.minSize, Math.min(maxSize, (geo.length / (len * f.width)) * ARC.fill));
    const id = `${uid}-${key}`;
    const inner = `<textPath href="#${id}" startOffset="50%">${esc(text)}</textPath>`;
    const attrs = 'text-anchor="middle"';
    const markup = ghost
      ? `<text class="j-ghost ${f.cls}" font-size="${size.toFixed(1)}" ${attrs}>${inner}</text>`
      : lettering(fontKey, size, inner, attrs);
    return { def: `<path id="${id}" d="${geo.d}" fill="none"/>`, markup, deg: geo.deg };
  }

  function numberText(num, fontKey, y, baseSize) {
    const f = FONTS[fontKey];
    const size = baseSize * f.number;
    const attrs = `x="200" y="${y}" text-anchor="middle"`;
    if (!num) return `<text class="j-ghost j-num ${f.cls}" font-size="${size.toFixed(1)}" ${attrs}>00</text>`;
    return lettering(fontKey, size, esc(num), attrs, ' j-num');
  }

  const SIDES = '<path class="j-side" d="M28 168L92 186L97 480H28Z"/><path class="j-side" d="M372 168L308 186L303 480H372Z"/>' +
    '<path class="j-pipe" d="M92 186L97 480M308 186L303 480"/>';
  const JOCK_TAG = '<g transform="translate(116 398)"><rect class="j-tag" width="40" height="26" rx="4"/><path class="j-tag-mark" d="M8 9c7 4 17 4 24 0M8 17c7-4 17-4 24 0"/></g>';

  // Returns the SVG markup of one side of a jersey. Colors come from --jp, --js and --jt on an ancestor.
  function jerseySVG(o) {
    const { uid, view, font } = o;
    const neck = view === 'front' ? NECKS[o.neck].front : BACK_NECK;
    const body = `M112 22L150 18${neck}L288 22C292 100 312 160 348 178L354 452Q200 470 46 452L52 178C88 160 108 100 112 22Z`;
    const defs = [
      `<clipPath id="${uid}-clip"><path d="${body}"/></clipPath>`,
      `<pattern id="${uid}-mesh" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="#000"/></pattern>`,
      `<linearGradient id="${uid}-shade"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".22" stop-color="#000" stop-opacity=".06"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset=".78" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></linearGradient>`,
      `<linearGradient id="${uid}-fall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".24"/></linearGradient>`,
    ];
    let art = '';
    let deg = 0;
    if (view === 'back') {
      const L = LAYOUT.back;
      const hasName = Boolean(o.name);
      const text = displayCase(hasName ? o.name : t('YOUR NAME'), font);
      const arc = arcText(uid, 'name', text, font, L.nameY, L.nameChord, L.nameMax, !hasName);
      defs.push(arc.def);
      art += arc.markup + numberText(o.number, font, L.numberY, L.numberSize);
      deg = hasName ? arc.deg : 0;
    } else {
      const L = LAYOUT.front;
      if (o.team) {
        const arc = arcText(uid, 'team', displayCase(o.team, font), font, L.teamY, L.teamChord, L.teamMax, false);
        defs.push(arc.def);
        art += arc.markup;
      }
      art += numberText(o.number, font, L.numberY, L.numberSize) + JOCK_TAG;
    }
    const trims = `<path class="j-trim" d="M150 18${neck}"/><path class="j-trim" d="M288 22C292 100 312 160 348 178M52 178C88 160 108 100 112 22"/><path class="j-hem" d="M46 452Q200 470 354 452"/>`;
    const svg = `<svg viewBox="0 0 400 480" aria-hidden="true" focusable="false"><defs>${defs.join('')}</defs>` +
      `<path class="j-body" d="${body}"/><g clip-path="url(#${uid}-clip)">${SIDES}${trims}${art}` +
      `<rect class="j-mesh" width="400" height="480" fill="url(#${uid}-mesh)"/><rect width="400" height="480" fill="url(#${uid}-shade)"/><rect width="400" height="480" fill="url(#${uid}-fall)"/></g>` +
      `<path class="j-edge" d="${body}"/></svg>`;
    return { svg, deg };
  }

  /* ---------- Validation ---------- */
  function checkName(value, required) {
    const v = value.trim();
    if (!v) return required ? { type: 'error', empty: true, msg: 'Enter a name for the back of the jersey.' } : { type: 'ok' };
    if (!NAME_PATTERN.test(v)) return { type: 'error', msg: 'Use letters, spaces, hyphens and apostrophes only.' };
    const squashed = v.toUpperCase().replace(/[^A-Z]/g, '');
    if (BLOCKED_WORDS.some(w => squashed.includes(w))) return { type: 'error', blocked: true, msg: 'That word is not allowed on a Stitchcourt jersey. Try another.' };
    return { type: 'ok' };
  }

  function checkNumber(value) {
    const v = value.trim();
    if (!v) return { type: 'error', empty: true, msg: 'Enter a number from 0 to 99.' };
    if (!NUMBER_PATTERN.test(v)) return { type: 'error', msg: 'Numbers only, from 0 to 99.' };
    return { type: 'ok' };
  }

  function validate(key) {
    const res = key === 'number' ? checkNumber(state.number) : checkName(state[key], key === 'name');
    const showError = res.type === 'error' && (!res.empty || touched.has(key));
    setText(msgs[key], showError ? t(res.msg) : t(hints[key]));
    msgs[key].dataset.state = showError ? 'error' : '';
    inputs[key].setAttribute('aria-invalid', showError ? 'true' : 'false');
    return res.type !== 'error';
  }

  function checkColors() {
    const same = state.primary === state.secondary;
    const msg = $('color-msg');
    setText(msg, same ? t('Primary and secondary match, so the lettering will not show. Pick a contrasting secondary.') : '');
    msg.dataset.state = same ? 'warn' : '';
  }

  // What the preview shows: invalid characters are dropped, blocked words are never drawn.
  function shownValues() {
    const clean = (value, required) => {
      const res = checkName(value, required);
      if (res.blocked) return '';
      return value.trim().replace(/[^\p{L}' .-]/gu, '').trim();
    };
    return {
      name: clean(state.name, true),
      team: clean(state.team, false),
      number: state.number.replace(/\D/g, '').slice(0, 2),
    };
  }

  /* ---------- Rendering ---------- */
  function applyColors() {
    for (const el of [builder, $('cta-art')]) {
      el.style.setProperty('--jp', hex(state.primary));
      el.style.setProperty('--js', hex(state.secondary));
      el.style.setProperty('--jt', hex(state.trim));
    }
    for (const group of ['primary', 'secondary', 'trim']) setText($(`sw-${group}-name`), colorName(state[group]));
  }

  function renderJersey() {
    const v = shownValues();
    const common = { neck: state.neck, font: state.font, name: v.name, number: v.number, team: v.team };
    faces.front.innerHTML = jerseySVG({ ...common, uid: 'bf', view: 'front' }).svg;
    const back = jerseySVG({ ...common, uid: 'bb', view: 'back' });
    faces.back.innerHTML = back.svg;
    $('cta-art').innerHTML = jerseySVG({ ...common, uid: 'cta', view: 'back' }).svg;

    setText($('stage-echo'), v.number || '00');
    const len = [...v.name].length;
    setText($('arc-readout'), len
      ? fill(len === 1 ? '1 letter · {deg}° arc' : '{n} letters · {deg}° arc', { n: len, deg: back.deg })
      : t('Type a name to set the arc'));
    setText($('name-count'), `${[...state.name].length}/${NAME_MAX}`);

    const numberLabel = v.number || t('no number yet');
    faces.back.setAttribute('aria-label', fill('Back of the jersey: {name}, number {number}', {
      name: v.name ? displayCase(v.name, 'block') : t('no name yet'), number: numberLabel,
    }));
    faces.front.setAttribute('aria-label', fill('Front of the jersey: {team}, number {number}', {
      team: v.team ? displayCase(v.team, 'block') : t('no team name'), number: numberLabel,
    }));
  }

  function setView(view) {
    if (state.view === view) return;
    state.view = view;
    flipper.classList.toggle('is-back', view === 'back');
    faces.front.setAttribute('aria-hidden', String(view === 'back'));
    faces.back.setAttribute('aria-hidden', String(view !== 'back'));
    setText($('view-chip'), t(view === 'back' ? 'Back view' : 'Front view'));
    setText($('flip-label'), t(view === 'back' ? 'Show front' : 'Show back'));
  }

  /* ---------- Pricing ---------- */
  const tierFor = qty => TIERS.reduce((best, tier) => (qty >= tier.min ? tier : best), TIERS[0]);

  function currentUnit() {
    const youth = YOUTH_SIZES.includes(state.size);
    return { tier: tierFor(state.qty), youth, unit: tierFor(state.qty).price - (youth ? YOUTH_DISCOUNT : 0) };
  }

  function updatePricing() {
    const { tier, youth, unit } = currentUnit();
    setText($('total'), moneyCents.format(unit * state.qty));
    setText($('total-line1'), fill('{qty} × {unit} each', { qty: state.qty, unit: money.format(unit) }));
    setText($('total-line2'), fill(youth ? '{tier} tier · Size {size} · youth price' : '{tier} tier · Size {size}', { tier: t(tier.name), size: t(state.size) }));

    document.querySelectorAll('#tiers .tier').forEach(li => {
      const current = TIERS[Number(li.dataset.tier)] === tier;
      li.classList.toggle('is-current', current);
      if (current) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current');
    });

    const next = TIERS.find(x => x.min > state.qty);
    const discount = youth ? YOUTH_DISCOUNT : 0;
    setText($('tier-nudge'), next
      ? fill('Add {n} more to unlock {price} each.', { n: next.min - state.qty, price: money.format(next.price - discount) })
      : fill('Best price unlocked: {price} each.', { price: money.format(unit) }));
  }

  function setQty(n) {
    state.qty = clampQty(n);
    qtyInput.value = String(state.qty);
    updatePricing();
  }

  /* ---------- Cart ---------- */
  const EMPTY_ICON = '<svg viewBox="0 0 40 48" aria-hidden="true" focusable="false"><path d="M11 3l7-1a4 6 0 0 0 4 0l7 1 1 10 8 5-2 28H4L2 18l8-5z" fill="none" stroke="#A3B3CA" stroke-width="2" stroke-linejoin="round" stroke-dasharray="4 3"/></svg>';

  function renderCart() {
    const count = state.cart.reduce((n, line) => n + line.qty, 0);
    setText($('cart-count'), String(count));
    cartBtn.setAttribute('aria-label', fill(count === 1 ? 'Cart, 1 item' : 'Cart, {n} items', { n: count }));
    cartBtn.classList.toggle('has-items', count > 0);

    if (!state.cart.length) {
      cartBody.innerHTML = `<div class="cart-empty">${EMPTY_ICON}<p><strong>${esc(t('Your cart is empty.'))}</strong> ${esc(t('Design a jersey and add it here.'))}</p></div>`;
      return;
    }
    const lines = state.cart.map(line =>
      `<li class="cart-line"><span class="cart-line__chip" style="--jp:${line.colors.jp};--js:${line.colors.js};--jt:${line.colors.jt}" aria-hidden="true"></span>` +
      `<span><strong>${esc(line.label)}</strong><span>${esc(fill(line.qty === 1 ? '1 jersey · Size {size}' : '{qty} jerseys · Size {size}', { qty: line.qty, size: t(line.size) }))}</span></span>` +
      `<strong>${moneyCents.format(line.total)}</strong></li>`).join('');
    const subtotal = state.cart.reduce((sum, line) => sum + line.total, 0);
    cartBody.innerHTML = `<ul class="cart-lines">${lines}</ul>` +
      `<div class="cart-sub"><span>${esc(t('Subtotal'))}</span><strong>${moneyCents.format(subtotal)}</strong></div>` +
      `<div class="cart-actions"><button class="btn btn--primary btn--sm" type="button" data-cart="checkout">${esc(t('Checkout'))}</button>` +
      `<button class="btn btn--ghost btn--sm" type="button" data-cart="clear">${esc(t('Clear cart'))}</button></div>` +
      `<p class="cart-note" id="cart-note" role="status"></p>`;
  }

  function setCart(open) {
    cartPanel.hidden = !open;
    cartBtn.setAttribute('aria-expanded', String(open));
  }

  function setStatus(text, kind = 'ok') {
    status.dataset.kind = kind;
    status.textContent = text;
  }

  /* ---------- Swatches and gallery ---------- */
  function buildSwatches() {
    for (const group of ['primary', 'secondary', 'trim']) {
      $(`sw-${group}`).innerHTML = COLORS.map(c =>
        `<label class="sw" title="${esc(t(c.name))}"><input type="radio" name="${group}" value="${c.id}"${state[group] === c.id ? ' checked' : ''}>` +
        `<span class="sw__dot" style="--c:${c.hex};--ck:${c.light ? '#0E1726' : '#F8FAFC'}" aria-hidden="true"></span><span class="sr-only">${esc(t(c.name))}</span></label>`).join('');
    }
  }

  function buildGallery() {
    $('gallery-list').innerHTML = GALLERY.map((g, i) => {
      const club = t(g.club);
      const art = jerseySVG({ uid: `g${i}`, view: 'front', neck: g.neck, font: g.font, name: '', number: g.number, team: t(g.team) }).svg;
      const vars = `--jp:${hex(g.primary)};--js:${hex(g.secondary)};--jt:${hex(g.trim)}`;
      const dots = [g.primary, g.secondary, g.trim].map(id => `<i style="background:${hex(id)}"></i>`).join('');
      return `<li class="team-card" data-reveal style="--i:${i % 3}">` +
        `<div class="team-card__art" style="${vars}" role="img" aria-label="${esc(fill('Front of the {club} jersey, number {number}', { club, number: g.number }))}">${art}</div>` +
        `<div class="team-card__body"><h3 class="team-card__club">${esc(club)}</h3><p class="team-card__meta">${esc(t(g.meta))}</p>` +
        `<p class="team-card__style"><span class="dots" aria-hidden="true">${dots}</span> ${esc(t(FONTS[g.font].label))} · ${esc(t(NECKS[g.neck].label))}</p>` +
        `<button class="btn btn--ghost btn--sm team-card__use" type="button" data-look="${i}" aria-label="${esc(fill('Use the {club} look', { club }))}">${esc(t('Use this look'))}</button></div></li>`;
    }).join('');
  }

  function applyLook(index) {
    const g = GALLERY[index];
    for (const key of ['primary', 'secondary', 'trim', 'font', 'neck']) {
      state[key] = g[key];
      form.elements[key].value = g[key];
    }
    state.team = t(g.team);
    inputs.team.value = state.team;
    applyColors();
    checkColors();
    validate('team');
    renderJersey();
    setView('front');
    builder.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    focusAfterJump(inputs.team, flipBtn);
    setStatus(fill('Loaded the {club} look. Make it yours.', { club: t(g.club) }));
  }

  /* ---------- Events: builder ---------- */
  for (const key of ['name', 'number', 'team']) {
    inputs[key].addEventListener('input', () => {
      state[key] = inputs[key].value;
      validate(key);
      renderJersey();
      setView(key === 'team' ? 'front' : 'back');
    });
    inputs[key].addEventListener('blur', () => { touched.add(key); validate(key); });
  }

  form.addEventListener('change', e => {
    const { name, value } = e.target;
    if (name === 'primary' || name === 'secondary' || name === 'trim') {
      state[name] = value;
      applyColors();
      checkColors();
    } else if (name === 'font' || name === 'neck') {
      state[name] = value;
      renderJersey();
    } else if (name === 'size') {
      state.size = value;
      updatePricing();
    } else if (name === 'qty') {
      setQty(parseInt(qtyInput.value, 10));
    }
  });

  qtyInput.addEventListener('input', () => {
    const n = parseInt(qtyInput.value, 10);
    if (Number.isFinite(n) && n >= QTY_MIN && n <= QTY_MAX) { state.qty = n; updatePricing(); }
  });
  document.querySelectorAll('[data-step]').forEach(btn =>
    btn.addEventListener('click', () => setQty(state.qty + Number(btn.dataset.step))));

  flipBtn.addEventListener('click', () => setView(state.view === 'back' ? 'front' : 'back'));

  let busy = false;
  let holdTimer = 0;
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (busy) return;
    ['name', 'number', 'team'].forEach(k => touched.add(k));
    const results = { name: validate('name'), number: validate('number'), team: validate('team') };
    const firstBad = ['name', 'number', 'team'].find(k => !results[k]);
    if (firstBad) {
      inputs[firstBad].focus();
      setStatus(t('Check the highlighted fields.'), 'error');
      return;
    }
    busy = true;
    clearTimeout(holdTimer);
    addBtn.setAttribute('aria-busy', 'true');
    addBtn.classList.remove('is-done');
    addBtn.classList.add('is-loading');
    setText(addLabel, t('Adding…'));

    const { unit } = currentUnit();
    const label = `${state.name.trim().toUpperCase()} #${state.number.trim()}`;
    const line = { label, qty: state.qty, size: state.size, total: unit * state.qty, colors: { jp: hex(state.primary), js: hex(state.secondary), jt: hex(state.trim) } };

    setTimeout(() => {
      state.cart.push(line);
      renderCart();
      busy = false;
      addBtn.removeAttribute('aria-busy');
      addBtn.classList.remove('is-loading');
      addBtn.classList.add('is-done');
      setText(addLabel, t('Added to cart'));
      cartBtn.classList.remove('bump');
      void cartBtn.offsetWidth; // restart the badge animation
      cartBtn.classList.add('bump');
      setStatus(fill('Added {qty} × {label} to your cart.', { qty: line.qty, label }));
      holdTimer = setTimeout(() => {
        addBtn.classList.remove('is-done');
        setText(addLabel, t('Add to cart'));
      }, ADDED_HOLD_MS);
    }, ADD_DELAY_MS);
  });

  $('gallery-list').addEventListener('click', e => {
    const btn = e.target.closest('[data-look]');
    if (btn) applyLook(Number(btn.dataset.look));
  });

  $('team-10').addEventListener('click', () => {
    setQty(TEAM_PRESET_QTY);
    qtyInput.scrollIntoView({ behavior: scrollBehavior(), block: 'center' });
    focusAfterJump(qtyInput, document.querySelector('[data-step="1"]'));
    setStatus(fill('Team of 10 priced at {price} each.', { price: money.format(currentUnit().unit) }));
  });

  /* ---------- Events: size chart units ---------- */
  const unitButtons = document.querySelectorAll('[data-unit]');
  unitButtons.forEach(btn => btn.addEventListener('click', () => {
    const unit = btn.dataset.unit;
    unitButtons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    document.querySelectorAll('.chart [data-cm]').forEach(td => {
      const cm = Number(td.dataset.cm);
      td.textContent = unit === 'cm' ? String(cm) : decimal.format(Math.round((cm / 2.54) * 2) / 2);
    });
    document.querySelectorAll('.chart .u').forEach(u => { u.textContent = t(unit); });
  }));

  /* ---------- Events: navigation and cart popover ---------- */
  const nav = $('top');
  const navToggle = $('nav-toggle');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
  }
  navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
  $('nav-menu').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });

  cartBtn.addEventListener('click', () => setCart(cartPanel.hidden));
  cartBody.addEventListener('click', e => {
    const action = e.target.closest('[data-cart]');
    if (!action) return;
    if (action.dataset.cart === 'checkout') {
      setText($('cart-note'), t('Demo store: checkout is not connected.'));
    } else {
      state.cart = [];
      renderCart();
      cartBtn.focus();
    }
  });
  // composedPath is recorded at dispatch, so a click on a button that re-rendered itself still counts as inside.
  document.addEventListener('click', e => {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    const inside = el => path.includes(el) || el.contains(e.target);
    if (!cartPanel.hidden && !inside(cartWrap)) setCart(false);
    if (nav.classList.contains('is-open') && !inside(nav)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!cartPanel.hidden) { setCart(false); cartBtn.focus(); }
    if (nav.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
  });

  /* ---------- Reviews carousel ---------- */
  function bindCarousel() {
    const track = $('rv-track');
    const prev = $('rv-prev');
    const next = $('rv-next');
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = track.scrollWidth - track.clientWidth - 2;
      prev.setAttribute('aria-disabled', String(track.scrollLeft <= 2));
      next.setAttribute('aria-disabled', String(track.scrollLeft >= max));
    };
    const go = dir => track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: scrollBehavior() });
    prev.addEventListener('click', () => { if (prev.getAttribute('aria-disabled') !== 'true') go(-1); });
    next.addEventListener('click', () => { if (next.getAttribute('aria-disabled') !== 'true') go(1); });
    track.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(update); });
    update();
  }

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll('.faq__q').forEach(btn => btn.addEventListener('click', () => {
    const item = btn.closest('.faq__item');
    const open = !item.classList.contains('is-open');
    item.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
  }));

  /* ---------- Pointer tilt on the stage ---------- */
  function bindTilt() {
    const stage = $('stage');
    const tilt = $('stage-tilt');
    let raf = 0;
    let rx = 0;
    let ry = 0;
    const apply = () => {
      raf = 0;
      tilt.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      tilt.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    };
    stage.addEventListener('pointermove', e => {
      if (reduceMotion.matches || !finePointer.matches) return;
      const r = stage.getBoundingClientRect();
      ry = ((e.clientX - r.left) / r.width - 0.5) * 2 * TILT_MAX_DEG;
      rx = -((e.clientY - r.top) / r.height - 0.5) * 2 * TILT_MAX_DEG * 0.6;
      if (!raf) raf = requestAnimationFrame(apply);
    });
    stage.addEventListener('pointerleave', () => {
      rx = 0; ry = 0;
      if (!raf) raf = requestAnimationFrame(apply);
    });
  }

  /* ---------- Reveal and loop pausing ---------- */
  function bindObservers() {
    const reveals = document.querySelectorAll('[data-reveal]');
    const loops = document.querySelectorAll('[data-loop]');
    if (!('IntersectionObserver' in window)) {
      reveals.forEach(el => el.classList.add('is-in'));
      return;
    }
    const revealIO = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      revealIO.unobserve(entry.target);
    }), { threshold: REVEAL_THRESHOLD, rootMargin: REVEAL_MARGIN });
    reveals.forEach(el => revealIO.observe(el));

    const loopIO = new IntersectionObserver(entries => entries.forEach(entry =>
      entry.target.classList.toggle('is-offscreen', !entry.isIntersecting)), { rootMargin: '80px' });
    loops.forEach(el => loopIO.observe(el));
  }
  document.addEventListener('visibilitychange', () =>
    document.documentElement.classList.toggle('is-hidden', document.hidden));

  /* ---------- Init ---------- */
  document.querySelectorAll('#tiers .tier').forEach(li => {
    li.querySelector('.tier__price').textContent = money.format(TIERS[Number(li.dataset.tier)].price);
  });
  buildSwatches();
  buildGallery();
  applyColors();
  checkColors();
  ['name', 'number', 'team'].forEach(validate);
  renderJersey();
  updatePricing();
  renderCart();
  bindCarousel();
  bindTilt();
  bindObservers();
})();
