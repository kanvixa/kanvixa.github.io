'use strict';

/* Tostavi Coffee Club: roast quiz landing page.
   Quiz with a roast-level meter, plan pricing with billing periods, roast calendar,
   sticky plan bar, nav menu, FAQ, newsletter form, scroll reveal. */
(() => {
  /* ---------- Options ---------- */
  const ADVANCE_DELAY = 380;      // ms between picking an answer and the next question
  const SWEEP_MS = 1700;          // needle sweep duration on the result meter
  const SWEEP_OVERSHOOT = 1.25;   // easeOutBack strength: how far the needle swings past its target
  const OPTION_STAGGER = 60;      // ms between option cards entering
  const TOAST_MS = 3600;
  const SCROLLED_AT = 8;          // px of scroll before the header gets its shadow
  // Reveal starts slightly before a block enters the viewport, so it is in place by the time it is read.
  const REVEAL_MARGIN = '0px 0px 12% 0px';
  // Month shown as "Now roasting" (0 = January). March is the Harvest Arrivals box drawn in the hero,
  // named in the hero eyebrow and on the hero postcard: change all three together.
  const NOW_MONTH = 2;
  // Zone thresholds on the 0-100 roast scale. Coupled with the two tick marks in index.html:
  // rotate(-18) = 40 and rotate(27) = 65, since the needle angle is -90 + level * 1.8.
  const LIGHT_MAX = 40;
  const DARK_MIN = 65;
  // Light-to-dark gradient of the meter; written into #roast-grad and sampled for the bag color.
  const ROAST_STOPS = [[0, '#F6D9A9'], [0.35, '#E3A15C'], [0.65, '#A9552A'], [1, '#3B1E15']];
  const DEFAULT_PLAN = 'duo';
  const DEFAULT_BILLING = 'quarterly';
  // Prices are in US dollars; the Portuguese version writes them the Brazilian way (US$ 14,40).
  const CURRENCY = {
    en: { prefix: '$', locale: 'en-US' },
    pt: { prefix: 'US$\u00a0', locale: 'pt-BR' },
  };
  // Monthly price in cents before any discount, and bags per box.
  // `name` is used in the summary, the quiz result and toasts; `short` fits the phone sticky bar.
  const PLANS = {
    solo: { base: 1600, bags: 1, name: 'Solo · 1 bag a month', short: 'Solo · 1 bag' },
    duo: { base: 2900, bags: 2, name: 'Duo · 2 bags a month', short: 'Duo · 2 bags' },
    crew: { base: 5200, bags: 4, name: 'Crew · 4 bags a month', short: 'Crew · 4 bags' },
  };
  const BILLING = {
    monthly: { discount: 0, months: 1, summary: '{price}/mo · billed monthly', short: '{price}/mo · monthly' },
    quarterly: { discount: 0.1, months: 3, summary: '{price}/mo · billed every 3 months', short: '{price}/mo · quarterly' },
    annual: { discount: 0.2, months: 12, summary: '{price}/mo · billed yearly', short: '{price}/mo · yearly' },
  };
  const OPTION_TONES = ['#FF7A59', '#9B7BFF', '#3DD6B5', '#FFC94D'];

  const ROASTS = {
    light: {
      name: 'Light Bright', bag: 'Light', accent: '#FFC94D',
      notes: 'Peach · jasmine · honey',
      blurb: 'Bright, floral coffees roasted just long enough to keep their fruit. Sparkling black and gorgeous as a pour-over.',
    },
    balanced: {
      name: 'Balanced Classic', bag: 'Balanced', accent: '#3DD6B5',
      notes: 'Caramel · almond · red apple',
      blurb: 'Round and sweet with a gentle finish. The roast that works in every brewer, with or without milk.',
    },
    dark: {
      name: 'Dark Velvet', bag: 'Dark', accent: '#9B7BFF',
      notes: 'Cocoa · molasses · toasted pecan',
      blurb: 'Deep, syrupy and low in acidity. Built to punch through milk and shine in espresso.',
    },
  };

  const ICONS = {
    pourover: '<path d="M7 8h18l-6 10h-6z"/><path d="M11 22h10v4H11z"/><path d="M16 18v4"/>',
    espresso: '<path d="M8 12h14v7a7 7 0 0 1-14 0z"/><path d="M22 14h2a3 3 0 0 1 0 6h-2"/><path d="M6 28h20"/>',
    press: '<path d="M10 9h12v17H10z"/><path d="M16 3v12M12 15h8"/><path d="M22 13h3v9h-3"/>',
    moka: '<path d="M10 4h12l-2 10h-8z"/><path d="M12 14h8l3 13H9z"/><path d="M22 8h3l-1 5"/>',
    black: '<path d="M6 12h16v6a8 8 0 0 1-16 0z"/><path d="M22 14h2a3 3 0 0 1 0 6h-2"/><path d="M11 4c-1 2 1 3 0 5M16 4c-1 2 1 3 0 5"/>',
    splash: '<path d="M16 5c4 6 7 10 7 14a7 7 0 0 1-14 0c0-4 3-8 7-14z"/>',
    milk: '<path d="M10 10l3-5h6l3 5v17H10z"/><path d="M10 10h12M14 16h4"/>',
    lemon: '<circle cx="16" cy="16" r="10"/><path d="M16 6v20M6 16h20M9 9l14 14M23 9L9 23"/>',
    berry: '<circle cx="11" cy="20" r="5"/><circle cx="21" cy="20" r="5"/><circle cx="16" cy="12" r="5"/><path d="M16 7c1-2 3-3 5-3"/>',
    flan: '<path d="M8 24l3-12h10l3 12z"/><path d="M11 12c2 2 8 2 10 0"/><path d="M5 26h22"/>',
    brownie: '<rect x="6" y="10" width="20" height="14" rx="3"/><path d="M6 15h20M11 10v5M17 10v5M23 10v5"/>',
    gentle: '<path d="M6 22a10 10 0 0 1 20 0"/><path d="M16 8v3M8 12l2 2M24 12l-2 2M4 26h24"/>',
    steady: '<path d="M18 4L8 18h7l-2 10 11-15h-7z"/>',
    throttle: '<path d="M14 4L5 17h6l-2 10 9-13h-6z"/><path d="M24 6l-5 8h4l-1 6"/>',
    classic: '<path d="M16 26s-10-6-10-13a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 7-10 13-10 13z"/>',
    surprise: '<circle cx="16" cy="16" r="11"/><path d="M20 12l-2 6-6 2 2-6z"/>',
    anywhere: '<path d="M4 18l24-12-8 22-5-8z"/><path d="M15 20l13-14"/>',
  };

  // Each option carries a roast score (0 light, 100 dark); the level is the weighted average.
  // The "kick" question also picks the plan size.
  const QUESTIONS = [
    { step: 'Brew', title: 'How do you brew at home?', hint: 'Pick the one you reach for most mornings.', weight: 1.2, options: [
      { label: 'Pour-over', note: 'Slow, precise, a little ritual', icon: 'pourover', roast: 18 },
      { label: 'Espresso', note: 'Short, intense, café style', icon: 'espresso', roast: 74 },
      { label: 'French press', note: 'Full body, zero fuss', icon: 'press', roast: 58 },
      { label: 'Moka pot', note: 'Stovetop, strong and bold', icon: 'moka', roast: 82 },
    ] },
    { step: 'Milk', title: 'Milk or black?', hint: 'Be honest. There are no wrong answers here.', weight: 1.2, options: [
      { label: 'Always black', note: 'I want to taste the coffee', icon: 'black', roast: 22 },
      { label: 'A splash', note: 'Just enough to soften it', icon: 'splash', roast: 50 },
      { label: 'Milky all the way', note: 'Lattes, flat whites, cortados', icon: 'milk', roast: 86 },
    ] },
    { step: 'Dessert', title: 'Pick a dessert.', hint: 'Seriously. It says a lot about your palate.', weight: 1, options: [
      { label: 'Lemon tart', note: 'Bright and tangy', icon: 'lemon', roast: 12 },
      { label: 'Berry pavlova', note: 'Fruity and airy', icon: 'berry', roast: 24 },
      { label: 'Caramel flan', note: 'Sweet and mellow', icon: 'flan', roast: 52 },
      { label: 'Fudgy brownie', note: 'Rich and deep', icon: 'brownie', roast: 90 },
    ] },
    { step: 'Kick', title: 'How big a caffeine kick?', hint: 'This one sets the size of your box.', weight: 0.5, options: [
      { label: 'Gentle lift', note: 'One mindful cup a day', icon: 'gentle', roast: 40, plan: 'solo' },
      { label: 'Steady buzz', note: 'Two or three cups, maybe shared', icon: 'steady', roast: 55, plan: 'duo' },
      { label: 'Full throttle', note: 'A pot for the whole house', icon: 'throttle', roast: 70, plan: 'crew' },
    ] },
    { step: 'Adventure', title: 'How adventurous are you?', hint: 'We rotate roasts every month. How far should we push you?', weight: 1, options: [
      { label: 'Keep it classic', note: 'Familiar, comforting flavors', icon: 'classic', roast: 68 },
      { label: 'Surprise me a little', note: 'New origins, nothing too wild', icon: 'surprise', roast: 46 },
      { label: 'Take me anywhere', note: 'Funky naturals and rare lots', icon: 'anywhere', roast: 14 },
    ] },
  ];

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const CALENDAR = [
    { theme: 'New Year Brights', lots: [['Yirgacheffe, Ethiopia', 'light'], ['Cerrado, Brazil', 'dark']] },
    { theme: 'Cocoa Season', lots: [['Huehuetenango, Guatemala', 'balanced'], ['Sul de Minas, Brazil', 'dark']] },
    { theme: 'Harvest Arrivals', lots: [['Huila, Colombia', 'light'], ['Minas, Brazil', 'dark']] },
    { theme: 'Spring Florals', lots: [['Nyeri, Kenya', 'light'], ['Cajamarca, Peru', 'balanced']] },
    { theme: 'Stone Fruit Month', lots: [['Kayanza, Burundi', 'light'], ['Santa Bárbara, Honduras', 'balanced']] },
    { theme: 'Cold Brew Club', lots: [['Chiapas, Mexico', 'balanced'], ['Sumatra, Indonesia', 'dark']] },
    { theme: 'Winter Comfort', lots: [['Mogiana, Brazil', 'dark'], ['Jinotega, Nicaragua', 'balanced']] },
    { theme: 'Wild Naturals', lots: [['Guji, Ethiopia', 'light'], ['Nariño, Colombia', 'balanced']] },
    { theme: 'Rare Lot Drop', lots: [['Nyamasheke, Rwanda', 'light'], ['Caranavi, Bolivia', 'balanced']] },
    { theme: 'Espresso Edition', lots: [['Antigua, Guatemala', 'dark'], ['Sidama, Ethiopia', 'balanced']] },
    { theme: 'Spice and Smoke', lots: [['Toraja, Indonesia', 'dark'], ['Cauca, Colombia', 'balanced']] },
    { theme: 'Holiday Velvet', lots: [['Mantiqueira, Brazil', 'dark'], ['Kirinyaga, Kenya', 'light']] },
  ];
  const LEVEL_LABEL = { light: 'Light', balanced: 'Balanced', dark: 'Dark' };

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fmt = (s, vars) => T(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(motionQuery && motionQuery.matches);
  const behavior = () => (reduced() ? 'auto' : 'smooth');
  const money = cents => {
    const cur = CURRENCY[window.KX_LANG === 'pt' ? 'pt' : 'en'];
    return cur.prefix + (cents / 100).toLocaleString(cur.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const hexToRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const rgbToHex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  function sampleRoast(level) {
    const t = clamp(level / 100, 0, 1);
    for (let i = 1; i < ROAST_STOPS.length; i++) {
      const [o1, c1] = ROAST_STOPS[i - 1];
      const [o2, c2] = ROAST_STOPS[i];
      if (t <= o2) {
        const k = (t - o1) / (o2 - o1);
        const a = hexToRgb(c1), b = hexToRgb(c2);
        return rgbToHex(a.map((v, j) => v + (b[j] - v) * k));
      }
    }
    return ROAST_STOPS[ROAST_STOPS.length - 1][1];
  }
  const zoneOf = level => (level < LIGHT_MAX ? 'light' : level < DARK_MIN ? 'balanced' : 'dark');
  const easeOutBack = t => { const c3 = SWEEP_OVERSHOOT + 1; return 1 + c3 * Math.pow(t - 1, 3) + SWEEP_OVERSHOOT * Math.pow(t - 1, 2); };

  /* ---------- State ---------- */
  const state = { plan: DEFAULT_PLAN, billing: DEFAULT_BILLING, roast: null };

  /* ---------- Toast ---------- */
  const toastEl = $('[data-toast]');
  let toastTimer = 0;
  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), TOAST_MS);
  }

  /* ---------- Header and menu ---------- */
  const nav = $('[data-nav]');
  const navToggle = $('[data-nav-toggle]');
  const navMenu = $('#nav-menu');
  function setMenu(open) {
    if (!navToggle || !navMenu) return;
    navMenu.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
  }
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => setMenu(!navMenu.classList.contains('is-open')));
    navMenu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && navMenu.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
    });
    document.addEventListener('click', e => {
      if (navMenu.classList.contains('is-open') && !e.target.closest('.nav__links')) setMenu(false);
    });
    window.addEventListener('resize', () => { if (window.innerWidth > 960) setMenu(false); });
  }
  let scrollTicking = false;
  const syncHeader = () => { scrollTicking = false; if (nav) nav.classList.toggle('is-scrolled', window.scrollY > SCROLLED_AT); };
  window.addEventListener('scroll', () => { if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(syncHeader); } }, { passive: true });
  syncHeader();

  /* ---------- Pause looping art when off screen or the tab is hidden ---------- */
  const loops = $$('[data-loop]');
  const loopVisible = new Map(loops.map(el => [el, true]));
  const syncLoops = () => loops.forEach(el => el.classList.toggle('is-paused', document.hidden || !loopVisible.get(el)));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => loopVisible.set(en.target, en.isIntersecting));
      syncLoops();
    });
    loops.forEach(el => io.observe(el));
  }
  document.addEventListener('visibilitychange', syncLoops);

  /* ---------- Plans and pricing ---------- */
  const monthlyCents = (plan, billing) => Math.round(PLANS[plan].base * (1 - BILLING[billing].discount));
  const priceLine = key => fmt(BILLING[state.billing][key], { price: money(monthlyCents(state.plan, state.billing)) });
  const summaryPrice = () => priceLine('summary');

  function renderPlans() {
    $$('[data-plan]').forEach(card => {
      const id = card.dataset.plan;
      const plan = PLANS[id];
      if (!plan) return;
      const billing = BILLING[state.billing];
      const price = monthlyCents(id, state.billing);
      const set = (sel, text) => { const el = $(sel, card); if (el) el.textContent = text; };
      const wasWrap = $('[data-was-wrap]', card);
      if (wasWrap) wasWrap.hidden = billing.discount === 0;
      set('[data-was]', money(plan.base));
      set('[data-price]', money(price));
      set('[data-per-bag]', fmt('{price} per bag', { price: money(Math.round(price / plan.bags)) }));
      set('[data-billed]', state.billing === 'monthly' ? T('Billed monthly')
        : fmt(state.billing === 'annual' ? '{price} every year' : '{price} every 3 months', { price: money(price * billing.months) }));
      set('[data-save]', billing.discount === 0
        ? fmt('Save {amount} a year with annual billing', { amount: money(Math.round(plan.base * BILLING.annual.discount) * 12) })
        : fmt('You save {amount} a year', { amount: money((plan.base - price) * 12) }));
    });
    renderSummary();
  }

  function renderSummary() {
    const plan = PLANS[state.plan];
    const set = (sel, text) => $$(sel).forEach(el => { el.textContent = text; });
    set('[data-summary-plan]', T(plan.name));
    set('[data-sticky-plan]', T(plan.short));
    set('[data-summary-price]', summaryPrice());
    set('[data-sticky-price]', priceLine('short'));
    set('[data-summary-roast]', state.roast
      ? fmt('Roast: {roast}', { roast: T(ROASTS[state.roast].name) })
      : T('Roast: a curated pair until you take the quiz'));
    const resultPrice = $('[data-result-price]');
    if (resultPrice && quiz.plan) resultPrice.textContent = fmt(BILLING[state.billing].summary, { price: money(monthlyCents(quiz.plan, state.billing)) });
  }

  function selectPlan(id) {
    if (!PLANS[id]) return;
    state.plan = id;
    $$('[data-plan]').forEach(card => card.classList.toggle('is-selected', card.dataset.plan === id));
    $$('[data-plan-select]').forEach(btn => {
      const on = btn.dataset.planSelect === id;
      btn.setAttribute('aria-pressed', String(on));
      btn.textContent = on ? T('Selected') : (btn.getAttribute('data-label') || btn.textContent);
    });
    renderSummary();
  }

  $$('[data-plan-select]').forEach(btn => btn.addEventListener('click', () => {
    selectPlan(btn.dataset.planSelect);
    toast(fmt('Plan selected: {plan}.', { plan: T(PLANS[state.plan].name) }));
  }));
  $$('input[name="billing"]').forEach(input => {
    if (input.checked) state.billing = input.value;
    input.addEventListener('change', () => { if (input.checked && BILLING[input.value]) { state.billing = input.value; renderPlans(); } });
  });
  $$('[data-start]').forEach(btn => btn.addEventListener('click', () => {
    toast(fmt('Demo checkout: {plan}, {price}. Nothing was charged.', { plan: T(PLANS[state.plan].name), price: summaryPrice() }));
  }));

  /* ---------- Quiz ---------- */
  const root = $('[data-quiz]');
  const quiz = { step: 0, answers: new Array(QUESTIONS.length).fill(null), plan: null, result: null, timer: 0, raf: 0, onResult: false };
  const q = root ? {
    steps: $('[data-quiz-steps]', root),
    count: $('[data-quiz-count]', root),
    progress: $('[data-quiz-progress]', root),
    bar: $('[data-quiz-bar]', root),
    body: $('[data-quiz-body]', root),
    result: $('[data-quiz-result]', root),
    back: $('[data-quiz-back]', root),
    live: $('[data-quiz-live]', root),
    needle: $('[data-needle]', root),
    meterValue: $('[data-meter-value]', root),
    zones: $$('[data-zone]', root),
    bag: $('[data-result-bag]', root),
    bagName: $('[data-bag-name]', root),
    name: $('[data-result-name]', root),
    notes: $('[data-result-notes]', root),
    blurb: $('[data-result-blurb]', root),
    answers: $('[data-result-answers]', root),
    planName: $('[data-result-plan]', root),
    choose: $('[data-result-choose]', root),
    restart: $('[data-quiz-restart]', root),
  } : null;

  function announce(text) { if (q.live) q.live.textContent = text; }

  function renderChrome() {
    const total = QUESTIONS.length;
    const answered = quiz.answers.filter(a => a !== null).length;
    $$('li', q.steps).forEach((li, i) => {
      li.classList.toggle('is-current', !quiz.onResult && i === quiz.step);
      li.classList.toggle('is-done', quiz.answers[i] !== null && (quiz.onResult || i !== quiz.step));
    });
    q.count.textContent = quiz.onResult ? T('Your result') : fmt('Question {n} of {total}', { n: quiz.step + 1, total });
    q.progress.setAttribute('aria-valuenow', String(answered));
    q.bar.style.width = (answered / total) * 100 + '%';
    q.back.disabled = !quiz.onResult && quiz.step === 0;
  }

  function keepQuizInView() {
    const header = nav ? nav.offsetHeight : 0;
    if (root.getBoundingClientRect().top < header) root.scrollIntoView({ block: 'start', behavior: behavior() });
  }

  function renderQuestion(focus) {
    const data = QUESTIONS[quiz.step];
    const selected = quiz.answers[quiz.step];
    const options = data.options.map((o, i) => `
      <button class="opt" type="button" aria-pressed="${i === selected}" data-opt="${i}">
        <span class="opt__icon" style="--opt-tone:${OPTION_TONES[i % OPTION_TONES.length]};--opt-ink:#2B1B3D" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[o.icon]}</svg></span>
        <span><span class="opt__label">${esc(T(o.label))}</span><span class="opt__note">${esc(T(o.note))}</span></span>
        <span class="opt__check" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></span>
      </button>`).join('');
    q.body.innerHTML = `
      <div class="q">
        <h3 class="q__title" id="q-title" tabindex="-1">${esc(T(data.title))}</h3>
        <p class="q__hint">${esc(T(data.hint))}</p>
        <div class="q__options" role="group" aria-labelledby="q-title">${options}</div>
      </div>`;
    if (!reduced()) {
      $$('.opt', q.body).forEach((el, i) => {
        if (typeof el.animate === 'function') el.animate(
          [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
          { duration: 420, delay: i * OPTION_STAGGER, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      });
    }
    renderChrome();
    if (focus) {
      keepQuizInView();
      const title = $('.q__title', q.body);
      if (title) title.focus({ preventScroll: true });
      announce(fmt('Question {n} of {total}: {title}', { n: quiz.step + 1, total: QUESTIONS.length, title: T(data.title) }));
    }
  }

  function goTo(step) {
    clearTimeout(quiz.timer);
    cancelAnimationFrame(quiz.raf);
    quiz.onResult = false;
    quiz.step = step;
    q.result.hidden = true;
    q.body.hidden = false;
    renderQuestion(true);
  }

  function pick(index) {
    quiz.answers[quiz.step] = index;
    $$('.opt', q.body).forEach((b, i) => b.setAttribute('aria-pressed', String(i === index)));
    renderChrome();
    clearTimeout(quiz.timer);
    quiz.timer = setTimeout(() => {
      if (quiz.step < QUESTIONS.length - 1) goTo(quiz.step + 1);
      else showResult();
    }, reduced() ? 0 : ADVANCE_DELAY);
  }

  function computeResult() {
    let sum = 0, weights = 0, plan = DEFAULT_PLAN;
    QUESTIONS.forEach((data, i) => {
      const o = data.options[quiz.answers[i]];
      if (!o) return;
      sum += o.roast * data.weight;
      weights += data.weight;
      if (o.plan) plan = o.plan;
    });
    const level = weights ? Math.round(sum / weights) : 50;
    return { level, roast: zoneOf(level), plan };
  }

  function drawMeter(level) {
    const v = clamp(level, 0, 100);
    q.needle.setAttribute('transform', `rotate(${(-90 + clamp(level, -4, 104) * 1.8).toFixed(2)} 130 140)`);
    q.meterValue.textContent = String(Math.round(v));
    q.bag.style.setProperty('--bag-body', sampleRoast(v));
    const zone = zoneOf(v);
    q.zones.forEach(z => { z.style.fill = z.dataset.zone === zone ? '#FFF6EC' : ''; });
    q.bagName.textContent = T(LEVEL_LABEL[zone]);
  }

  function resetResultCopy() {
    q.result.classList.remove('is-settled');
    q.name.textContent = T('Reading your answers…');
    q.notes.textContent = T('Tasting notes');
    q.blurb.textContent = T('Your cup profile is on its way.');
    q.bag.style.removeProperty('--bag-accent');
  }

  function settle(res) {
    const roast = ROASTS[res.roast];
    drawMeter(res.level);
    q.bag.style.setProperty('--bag-accent', roast.accent);
    q.name.textContent = T(roast.name);
    q.notes.textContent = T(roast.notes);
    q.blurb.textContent = T(roast.blurb);
    q.result.classList.add('is-settled');
    announce(fmt('Your match: {roast}, roast level {level} of 100.', { roast: T(roast.name), level: res.level }));
  }

  function showResult() {
    const res = computeResult();
    quiz.onResult = true;
    quiz.plan = res.plan;
    quiz.result = res;
    q.body.hidden = true;
    q.result.hidden = false;
    resetResultCopy();
    q.answers.innerHTML = QUESTIONS.map((data, i) => {
      const o = data.options[quiz.answers[i]];
      return o ? `<li><span>${esc(T(data.step))}</span>${esc(T(o.label))}</li>` : '';
    }).join('');
    q.planName.textContent = T(PLANS[res.plan].name);
    renderSummary();
    renderChrome();
    keepQuizInView();
    q.result.focus({ preventScroll: true });
    cancelAnimationFrame(quiz.raf);

    if (reduced()) { settle(res); return; }
    drawMeter(0);
    let start = 0;
    const tick = now => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / SWEEP_MS);
      drawMeter(res.level * easeOutBack(t));
      if (t < 1) quiz.raf = requestAnimationFrame(tick);
      else settle(res);
    };
    quiz.raf = requestAnimationFrame(tick);
  }

  function restart() {
    quiz.answers.fill(null);
    quiz.plan = null;
    drawMeter(0);
    q.zones.forEach(z => { z.style.fill = ''; });
    q.bagName.textContent = T('Roast');
    q.bag.style.removeProperty('--bag-body');
    resetResultCopy();
    goTo(0);
  }

  if (root && q.body) {
    // Keep the meter gradient and the bag color sampler on the same stops.
    const grad = $('[data-roast-grad]', root);
    if (grad) $$('stop', grad).forEach((s, i) => {
      if (ROAST_STOPS[i]) { s.setAttribute('offset', String(ROAST_STOPS[i][0])); s.setAttribute('stop-color', ROAST_STOPS[i][1]); }
    });
    q.steps.innerHTML = QUESTIONS.map((data, i) =>
      `<li><span class="quiz__num">${i + 1}</span><span class="quiz__lbl">${esc(T(data.step))}</span></li>`).join('');
    q.body.addEventListener('click', e => {
      const btn = e.target.closest('[data-opt]');
      if (btn) pick(Number(btn.dataset.opt));
    });
    q.back.addEventListener('click', () => {
      if (quiz.onResult) goTo(QUESTIONS.length - 1);
      else if (quiz.step > 0) goTo(quiz.step - 1);
    });
    q.restart.addEventListener('click', restart);
    q.choose.addEventListener('click', () => {
      if (!quiz.result) return;
      state.roast = quiz.result.roast;
      selectPlan(quiz.plan);
      const plans = $('#plans');
      if (plans) plans.scrollIntoView({ block: 'start', behavior: behavior() });
      const btn = $(`[data-plan-select="${quiz.plan}"]`);
      if (btn) btn.focus({ preventScroll: true });
      toast(fmt('{roast} added to your {plan} box.', { roast: T(ROASTS[state.roast].name), plan: T(PLANS[quiz.plan].name) }));
    });
    renderQuestion(false);
  }

  /* ---------- Roast calendar ---------- */
  const calScroller = $('[data-cal-scroller]');
  const calTrack = $('[data-cal-track]');
  const calPrev = $('[data-cal-prev]');
  const calNext = $('[data-cal-next]');
  if (calScroller && calTrack) {
    calTrack.innerHTML = CALENDAR.map((_, k) => {
      const m = (NOW_MONTH + k) % 12;
      const entry = CALENDAR[m];
      const lots = entry.lots.map(([lot, lvl]) =>
        `<li><span class="lvl lvl--${lvl}" aria-hidden="true"></span><span class="cal-card__lot">${esc(T(lot))}</span><span class="cal-card__lvl">${esc(T(LEVEL_LABEL[lvl]))}</span></li>`).join('');
      return `<li class="cal-card${k === 0 ? ' is-now' : ''}">
        ${k === 0 ? `<p class="cal-card__now">${esc(T('Now roasting'))}</p>` : ''}
        <h3 class="cal-card__month">${esc(T(MONTHS[m]))}</h3>
        <p class="cal-card__theme">${esc(T(entry.theme))}</p>
        <ul class="cal-card__lots">${lots}</ul>
      </li>`;
    }).join('');
    const syncCal = () => {
      const max = calScroller.scrollWidth - calScroller.clientWidth;
      if (calPrev) calPrev.disabled = calScroller.scrollLeft <= 4;
      if (calNext) calNext.disabled = calScroller.scrollLeft >= max - 4;
    };
    const step = dir => {
      const card = $('.cal-card', calTrack);
      const w = card ? card.offsetWidth + 16 : 260;
      const n = Math.max(1, Math.floor(calScroller.clientWidth / w) - 1);
      calScroller.scrollBy({ left: dir * n * w, behavior: behavior() });
    };
    if (calPrev) calPrev.addEventListener('click', () => step(-1));
    if (calNext) calNext.addEventListener('click', () => step(1));
    calScroller.addEventListener('scroll', syncCal, { passive: true });
    window.addEventListener('resize', syncCal);
    syncCal();
  }

  /* ---------- FAQ: one open item at a time where details[name] is unsupported ---------- */
  const faqItems = $$('.faq__item');
  faqItems.forEach(item => item.addEventListener('toggle', () => {
    if (item.open) faqItems.forEach(other => { if (other !== item && other.open) other.open = false; });
  }));

  /* ---------- Newsletter ---------- */
  const form = $('[data-newsletter]');
  if (form) {
    const input = $('input[type="email"]', form);
    const msg = $('[data-newsletter-msg]', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const value = input.value.trim();
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
      input.setAttribute('aria-invalid', String(!ok));
      msg.classList.toggle('is-error', !ok);
      msg.textContent = ok ? T("You're in. Your first brew notes land on Friday.") : T('Enter a valid email, like name@example.com.');
      if (ok) form.reset(); else input.focus();
    });
    input.addEventListener('input', () => {
      if (input.getAttribute('aria-invalid') === 'true') { input.removeAttribute('aria-invalid'); msg.textContent = ''; msg.classList.remove('is-error'); }
    });
  }

  /* ---------- Sticky plan bar: hidden while the hero or the quiz is on screen ---------- */
  const sticky = $('[data-sticky]');
  if (sticky && 'IntersectionObserver' in window) {
    const watched = [$('[data-hero]'), root].filter(Boolean);
    const seen = new Map(watched.map(el => [el, true]));
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => seen.set(en.target, en.isIntersecting));
      sticky.classList.toggle('is-visible', ![...seen.values()].some(Boolean));
    });
    watched.forEach(el => io.observe(el));
  } else if (sticky) {
    sticky.classList.add('is-visible');
  }

  /* ---------- Scroll reveal (only when motion is allowed) ---------- */
  const reveals = $$('[data-reveal]');
  if (!reduced() && 'IntersectionObserver' in window && reveals.length) {
    document.documentElement.classList.add('can-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
    }), { rootMargin: REVEAL_MARGIN, threshold: 0 });
    reveals.forEach(el => io.observe(el));
  }

  /* ---------- Init ---------- */
  renderPlans();
  selectPlan(state.plan);
})();
