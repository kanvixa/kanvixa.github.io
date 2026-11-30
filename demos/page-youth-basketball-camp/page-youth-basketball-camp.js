'use strict';

(() => {
  /* ---------- Options ---------- */
  const TICK_DELAY = 600;        // ms before the spots-left counters start ticking down
  const TICK_EVERY = 460;        // ms between two decrements of one counter
  const TICK_STAGGER = 180;      // ms offset between the weeks
  const SIBLING_DISCOUNT = 0.1;  // 10% off every additional player
  const MAX_PLAYERS = 4;         // family calculator upper bound
  const SUBMIT_DELAY = 1100;     // simulated request time of the enrollment form
  const SPOT_PREFIX = 'SHC';     // prefix of the confirmation spot number
  const SHOT = {                 // hero ball loop, in SVG user units and ms
    period: 3800, flight: 1050, drop: 480, fadeIn: 150,
    from: [112, 418], control: [190, -80], to: [280, 178], rest: [372, 430],
    groundFrom: 446, groundTo: 300, scaleFrom: 1.15, scaleTo: .78, spin: 420
  };
  const NET = { top: 16, bottom: 124, topLeft: 14, topRight: 106, bottomLeft: 34, bottomRight: 86, rows: 6, cols: 7 };

  // Real spot counts. tickFrom is where the counter starts on load before it settles on left.
  const WEEKS = {
    w1: { label: 'Week 1', dates: 'June 22 – 26', short: 'Jun 22–26', capacity: 48, left: 9, tickFrom: 14 },
    w2: { label: 'Week 2', dates: 'June 29 – July 2', short: 'Jun 29–Jul 2', capacity: 48, left: 0, tickFrom: 0, soldOut: true, waitlist: 14 },
    w3: { label: 'Week 3', dates: 'July 6 – 10', short: 'Jul 6–10', capacity: 48, left: 21, tickFrom: 25 },
    w4: { label: 'Week 4', dates: 'July 13 – 17', short: 'Jul 13–17', capacity: 48, left: 5, tickFrom: 9 }
  };
  const PLANS = {
    half: { label: 'Half day', regular: 249, early: 219, unit: 'per week', unitShort: '/ week' },
    full: { label: 'Full day', regular: 389, early: 339, unit: 'per week', unitShort: '/ week' },
    pass: { label: '3-week pass', regular: 1167, early: 899, unit: 'for three weeks', unitShort: '/ 3 weeks' }
  };
  const DAY_HOURS = {
    full: 'Full day runs 9:00 to 3:30, with drop-off from 8:30.',
    half: 'Half day runs 9:00 to 12:30, with drop-off from 8:30.'
  };

  /* ---------- Helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fmt = (s, vars) => t(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(motionQuery && motionQuery.matches);
  const hasIO = 'IntersectionObserver' in window;
  const lerp = (a, b, k) => a + (b - a) * k;
  const out = (key, text) => $$(`[data-out="${key}"]`).forEach(el => { el.textContent = text; });

  const moneyFormat = new Intl.NumberFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const money = n => {
    const v = Math.round(n * 100) / 100;
    return Number.isInteger(v) ? moneyFormat.format(v) : moneyFormat.format(v).replace(/([.,]\d)$/, '$10');
  };

  const state = { week: 'w1', plan: 'full', sibling: false, players: 1 };
  const playerPrice = () => PLANS[state.plan].early * (state.sibling ? 1 - SIBLING_DISCOUNT : 1);

  document.documentElement.classList.add('has-js');

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = $('#siteNav');
    const btn = $('.menu-btn');
    const links = $('#navLinks');
    if (!nav || !btn || !links) return;
    const setOpen = open => {
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
      links.classList.toggle('is-open', open);
    };
    btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
    links.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') { setOpen(false); btn.focus(); }
    });
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Prices rendered in the visitor's language ---------- */
  function renderPrices() {
    $$('[data-amount]').forEach(el => { el.textContent = money(Number(el.dataset.amount)); });
    $$('[data-save]').forEach(el => { el.textContent = fmt('Save {amount}', { amount: money(Number(el.dataset.save)) }); });
  }

  /* ---------- Net capacity meters and spots counters ---------- */
  const spots = {};
  const meterEls = {};

  function netSVG(clipId) {
    const N = NET;
    const point = (r, k) => {
      const f = r / N.rows;
      const left = lerp(N.topLeft, N.bottomLeft, f);
      const right = lerp(N.topRight, N.bottomRight, f);
      return `${lerp(left, right, k / N.cols).toFixed(1)} ${lerp(N.top, N.bottom, f).toFixed(1)}`;
    };
    let mesh = `M${point(0, 0)}L${point(N.rows, 0)}M${point(0, N.cols)}L${point(N.rows, N.cols)}M${point(N.rows, 0)}L${point(N.rows, N.cols)}`;
    for (let r = 0; r < N.rows; r++) {
      for (let k = 0; k < N.cols; k++) mesh += `M${point(r, k)}L${point(r + 1, k + 1)}M${point(r, k + 1)}L${point(r + 1, k)}`;
    }
    const shape = `M${N.topLeft} ${N.top}L${N.topRight} ${N.top}L${N.bottomRight} ${N.bottom}L${N.bottomLeft} ${N.bottom}Z`;
    return `<svg viewBox="0 0 120 134" aria-hidden="true" focusable="false">
      <defs><clipPath id="${clipId}"><path d="${shape}"/></clipPath></defs>
      <g class="net">
        <path class="net__bg" d="${shape}"/>
        <g clip-path="url(#${clipId})"><rect class="net__fill" x="0" y="${N.top}" width="120" height="${N.bottom - N.top}"/></g>
        <path class="net__mesh" d="${mesh}"/>
      </g>
      <ellipse class="net__rim" cx="60" cy="14" rx="50" ry="8"/>
    </svg>`;
  }

  function renderSpots(id, bump) {
    const week = WEEKS[id];
    const n = spots[id];
    $$(`[data-spots="${id}"]`).forEach(el => {
      el.textContent = String(n);
      if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    });
    const meter = meterEls[id];
    if (!meter) return;
    const taken = week.capacity - n;
    meter.setAttribute('aria-valuenow', String(taken));
    meter.setAttribute('aria-valuetext', fmt('{taken} of {capacity} spots taken', { taken, capacity: week.capacity }));
    if (meter.dataset.live) meter.style.setProperty('--fill', (taken / week.capacity).toFixed(3));
  }

  function initMeters() {
    $$('[data-meter]').forEach((el, i) => {
      el.innerHTML = netSVG(`kx-net-${i}`);
      meterEls[el.dataset.meter] = el;
    });
    const ids = Object.keys(WEEKS);
    ids.forEach(id => { spots[id] = reduced() ? WEEKS[id].left : WEEKS[id].tickFrom; renderSpots(id, false); });

    // A meter fills only once it is on screen, so the stretch is seen.
    const goLive = el => { el.dataset.live = 'true'; renderSpots(el.dataset.meter, false); };
    if (hasIO) {
      const io = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        goLive(entry.target);
        io.unobserve(entry.target);
      }), { threshold: .35 });
      Object.values(meterEls).forEach(el => io.observe(el));
    } else {
      Object.values(meterEls).forEach(goLive);
    }

    if (reduced()) return;
    ids.forEach((id, i) => {
      const tick = () => {
        if (spots[id] <= WEEKS[id].left) return;
        spots[id] -= 1;
        renderSpots(id, true);
        window.setTimeout(tick, TICK_EVERY + i * 70);
      };
      window.setTimeout(tick, TICK_DELAY + i * TICK_STAGGER);
    });
  }

  /* ---------- Waitlist on the sold-out week ---------- */
  function initWaitlist() {
    $$('[data-waitlist]').forEach(btn => {
      const card = btn.closest('[data-week]');
      const week = WEEKS[card.dataset.week];
      const count = $('[data-waitcount]', card);
      const note = $('[data-wait-note]', card);
      btn.addEventListener('click', () => {
        const joined = btn.getAttribute('aria-pressed') !== 'true';
        btn.setAttribute('aria-pressed', String(joined));
        const n = week.waitlist + (joined ? 1 : 0);
        if (count) count.textContent = String(n);
        if (note) note.textContent = joined
          ? fmt("You're number {n} on the list. We'll email you the moment a spot opens.", { n })
          : fmt('You left the waitlist for {week}.', { week: t(week.label) });
      });
    });
  }

  /* ---------- Daily schedule toggle ---------- */
  function initSchedule() {
    const timeline = $('.timeline');
    const buttons = $$('[data-day]');
    if (!timeline) return;
    buttons.forEach(btn => btn.addEventListener('click', () => {
      const mode = btn.dataset.day;
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      timeline.dataset.dayMode = mode;
      out('day-hours', t(DAY_HOURS[mode]));
    }));
  }

  /* ---------- Skill level tabs ---------- */
  function initTabs() {
    const tabs = $$('[role="tab"]');
    if (!tabs.length) return;
    const select = (tab, focus) => {
      tabs.forEach(tb => {
        const on = tb === tab;
        tb.setAttribute('aria-selected', String(on));
        tb.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(tb.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab, false));
      tab.addEventListener('keydown', e => {
        const moves = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (!(e.key in moves)) return;
        e.preventDefault();
        select(tabs[(moves[e.key] + tabs.length) % tabs.length], true);
      });
    });
  }

  /* ---------- Shared selection: week, plan, sibling, calculator ---------- */
  function update() {
    const week = WEEKS[state.week];
    const plan = PLANS[state.plan];
    out('week-full', `${t(week.label)} · ${t(week.dates)}`);
    out('week-short', `${t(week.label)} · ${t(week.short)}`);
    out('price-line', `${t(plan.label)} · ${money(plan.early)} ${t(plan.unit)}`);
    out('price-short', `${money(playerPrice())} ${t(plan.unitShort)}`);
    out('form-price', `${money(playerPrice())} ${t(plan.unit)}`);

    const n = state.players;
    const regular = plan.regular * n;
    const total = plan.early * (1 + (n - 1) * (1 - SIBLING_DISCOUNT));
    out('calc-players', String(n));
    out('calc-regular', money(regular));
    out('calc-total', money(total));
    out('calc-save', money(regular - total));
    out('calc-note', n === 1 ? t('Early-bird price for one player.')
      : n === 2 ? t('Early-bird price, plus 10% off one sibling.')
        : fmt('Early-bird price, plus 10% off {m} siblings.', { m: n - 1 }));
    $$('[data-players]').forEach(b => {
      const d = Number(b.dataset.players);
      b.disabled = (d < 0 && n <= 1) || (d > 0 && n >= MAX_PLAYERS);
    });
  }

  function selectWeek(id) {
    if (!WEEKS[id] || WEEKS[id].soldOut) return;
    state.week = id;
    $$('input[name="week-pick"], input[name="week"]').forEach(input => { input.checked = input.value === id; });
    $$('.week-card').forEach(card => card.classList.toggle('is-selected', card.dataset.week === id));
    update();
  }

  function selectPlan(id) {
    if (!PLANS[id]) return;
    state.plan = id;
    $$('input[name="plan"], input[name="calc-plan"]').forEach(input => { input.checked = input.value === id; });
    $$('[data-plan]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plan === id)));
    $$('[data-plan-card]').forEach(c => c.classList.toggle('is-chosen', c.dataset.planCard === id));
    update();
  }

  function initSelection() {
    $$('input[name="week-pick"]').forEach(input => input.addEventListener('change', () => selectWeek(input.value)));
    $$('input[name="calc-plan"]').forEach(input => input.addEventListener('change', () => selectPlan(input.value)));
    $$('[data-plan]').forEach(btn => btn.addEventListener('click', () => selectPlan(btn.dataset.plan)));
    $$('[data-players]').forEach(btn => btn.addEventListener('click', () => {
      state.players = Math.min(MAX_PLAYERS, Math.max(1, state.players + Number(btn.dataset.players)));
      update();
    }));
    selectWeek(state.week);
    selectPlan(state.plan);
  }

  /* ---------- Multi-step enrollment form ---------- */
  function initForm() {
    const form = $('#enrollForm');
    if (!form) return;
    const steps = $$('[data-step]', form);
    const progress = $$('.progress li');
    const back = $('#backBtn');
    const next = $('#nextBtn');
    const nextLabel = $('[data-next-label]', next);
    const status = $('#formStatus');
    const success = $('#enrollSuccess');
    const card = $('.enroll__card');
    const last = steps.length - 1;
    let current = 0;
    let busy = false;

    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const checked = name => form.querySelector(`input[name="${name}"]:checked`);
    const RULES = {
      playerFirst: f => (f.value.trim() ? '' : "Enter the player's first name."),
      playerLast: f => (f.value.trim() ? '' : "Enter the player's last name."),
      age: f => { const n = Number(f.value); return f.value !== '' && Number.isInteger(n) && n >= 8 && n <= 16 ? '' : 'Enter an age from 8 to 16.'; },
      shirt: f => (f.value ? '' : 'Choose a T-shirt size.'),
      level: () => (checked('level') ? '' : 'Choose an experience level.'),
      guardianName: f => (f.value.trim().length >= 2 ? '' : "Enter the guardian's full name."),
      email: f => (EMAIL_RE.test(f.value.trim()) ? '' : 'Enter a valid email, like name@example.com.'),
      phone: f => (f.value.replace(/\D/g, '').length >= 10 ? '' : 'Enter a phone number with at least 10 digits.'),
      week: () => { const c = checked('week'); return c && !WEEKS[c.value].soldOut ? '' : 'Choose an open week.'; },
      plan: () => (checked('plan') ? '' : 'Choose a plan.'),
      waiver: f => (f.checked ? '' : 'Please accept the waiver to continue.')
    };
    const groupOf = name => form.querySelector(`[data-group="${name}"]`);

    function setError(name, msg) {
      const err = document.getElementById(`err-${name}`);
      if (err) err.textContent = msg ? t(msg) : '';
      const target = groupOf(name) || form.elements[name];
      if (target && typeof target.setAttribute === 'function') target.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    const check = name => { const msg = RULES[name](form.elements[name]); setError(name, msg); return msg; };

    function validateStep(i) {
      const bad = steps[i].dataset.fields.split(' ').filter(name => check(name));
      if (bad.length) {
        const group = groupOf(bad[0]);
        const el = group ? group.querySelector('input:not(:disabled)') : form.elements[bad[0]];
        if (el) el.focus();
        status.textContent = bad.length === 1 ? t('Please fix 1 field to continue.') : fmt('Please fix {n} fields to continue.', { n: bad.length });
      } else {
        status.textContent = '';
      }
      return bad.length === 0;
    }

    function renderSummary() {
      const f = form.elements;
      const level = checked('level');
      const week = WEEKS[state.week];
      const plan = PLANS[state.plan];
      const sum = (key, value) => { const el = form.querySelector(`[data-sum="${key}"]`); if (el) el.textContent = value; };
      sum('player', `${f.playerFirst.value.trim()} ${f.playerLast.value.trim()}, ${fmt('age {n}', { n: f.age.value })}`);
      sum('level', level ? $('.choice__title', level.closest('label')).textContent : '');
      sum('shirt', f.shirt.selectedIndex > 0 ? f.shirt.options[f.shirt.selectedIndex].textContent : '');
      sum('guardian', f.guardianName.value.trim());
      sum('contact', `${f.email.value.trim()} · ${f.phone.value.trim()}`);
      sum('session', `${t(week.label)} · ${t(week.dates)}`);
      sum('plan', state.sibling ? `${t(plan.label)} · ${t('10% sibling discount')}` : t(plan.label));
      sum('total', `${money(playerPrice())} ${t(plan.unit)}`);
    }

    function goTo(i, focus = true) {
      current = i;
      steps.forEach((step, k) => { step.hidden = k !== i; });
      progress.forEach((li, k) => {
        li.classList.toggle('is-done', k < i);
        if (k === i) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
      });
      back.hidden = i === 0;
      nextLabel.textContent = t(i === last ? 'Reserve the spot' : 'Continue');
      if (i === last) renderSummary();
      if (!focus) return;
      if (card.getBoundingClientRect().top < 0) card.scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' });
      const title = $('.step__title', steps[i]);
      if (title) title.focus({ preventScroll: true });
    }

    function setLoading(on) {
      busy = on;
      next.disabled = on;
      next.classList.toggle('is-loading', on);
      if (on) form.setAttribute('aria-busy', 'true'); else form.removeAttribute('aria-busy');
      nextLabel.textContent = t(on ? 'Reserving your spot…' : (current === last ? 'Reserve the spot' : 'Continue'));
    }

    function submit() {
      setLoading(true);
      window.setTimeout(() => {
        const f = form.elements;
        const week = WEEKS[state.week];
        const code = `${SPOT_PREFIX}-${2600 + Math.floor(Math.random() * 7000)}`;
        out('success-msg', fmt('{player} is booked for {week}. We sent the payment link to {email}.', {
          player: f.playerFirst.value.trim(), week: `${t(week.label)} · ${t(week.dates)}`, email: f.email.value.trim()
        }));
        out('success-code', fmt('Spot number {code}', { code }));
        setLoading(false);
        form.hidden = true;
        success.hidden = false;
        $('#successTitle').focus();
      }, SUBMIT_DELAY);
    }

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (busy || !validateStep(current)) return;
      if (current < last) goTo(current + 1); else submit();
    });
    back.addEventListener('click', () => goTo(Math.max(0, current - 1)));
    form.addEventListener('click', e => {
      const edit = e.target.closest('[data-edit]');
      if (edit) goTo(Number(edit.dataset.edit));
    });
    form.addEventListener('change', e => {
      const { name } = e.target;
      if (name === 'week') selectWeek(e.target.value);
      if (name === 'plan') selectPlan(e.target.value);
      if (name === 'sibling') { state.sibling = e.target.checked; update(); }
      const target = groupOf(name) || e.target;
      if (RULES[name] && target.getAttribute('aria-invalid') === 'true') check(name);
    });
    form.addEventListener('input', e => {
      const { name } = e.target;
      if (RULES[name] && e.target.getAttribute('aria-invalid') === 'true') check(name);
    });
    form.addEventListener('focusout', e => {
      const el = e.target;
      if (RULES[el.name] && (el.type === 'text' || el.type === 'email' || el.type === 'tel' || el.type === 'number') && el.value.trim()) check(el.name);
    });

    $('#againBtn').addEventListener('click', () => {
      form.reset();
      state.sibling = false;
      $$('.field__error', form).forEach(el => { el.textContent = ''; });
      $$('[aria-invalid]', form).forEach(el => el.setAttribute('aria-invalid', 'false'));
      selectWeek(state.week);
      selectPlan(state.plan);
      success.hidden = true;
      form.hidden = false;
      goTo(0);
    });

    goTo(0, false);
  }

  /* ---------- Sticky bar on phones ---------- */
  function initSticky() {
    const bar = $('.sticky-bar');
    const heroCtas = $('.hero__ctas');
    const enroll = $('#enroll');
    if (!bar || !heroCtas || !enroll) return;
    if (!hasIO) { bar.classList.add('is-visible'); return; }
    let heroIn = true;
    let enrollIn = false;
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.target === heroCtas) heroIn = entry.isIntersecting || entry.boundingClientRect.top > 0;
        else enrollIn = entry.isIntersecting;
      });
      bar.classList.toggle('is-visible', !heroIn && !enrollIn);
    });
    io.observe(heroCtas);
    io.observe(enroll);
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    const items = $$('[data-reveal]');
    if (!hasIO || reduced()) { items.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }), { threshold: .12, rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => io.observe(el));
  }

  /* ---------- Hero: ball arcs into the hoop and the net swishes ---------- */
  function initHeroShot() {
    const hero = $('.hero');
    const ball = $('#heroBall');
    const shadow = $('#heroBallShadow');
    const net = $('#heroNet');
    if (!hero || !ball || !shadow || !net) return;

    let raf = 0;
    let start = 0;
    let visible = true;
    let swished = false;
    const bez = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * c;

    const place = (x, y, s, r, o, gx, gy, gs, go) => {
      ball.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(0)}) scale(${s.toFixed(3)})`);
      ball.style.opacity = o.toFixed(2);
      shadow.setAttribute('transform', `translate(${gx.toFixed(1)} ${gy.toFixed(1)}) scale(${gs.toFixed(3)})`);
      shadow.style.opacity = go.toFixed(2);
    };
    const rest = () => {
      const [x, y] = SHOT.rest;
      place(x, y, SHOT.scaleFrom, 0, 1, x, y + 16, 1, 1);
    };

    const frame = now => {
      if (!start) start = now;
      const p = (now - start) % SHOT.period;
      if (p < SHOT.flight) {
        swished = false;
        const u = p / SHOT.flight;
        const x = bez(SHOT.from[0], SHOT.control[0], SHOT.to[0], u);
        const y = bez(SHOT.from[1], SHOT.control[1], SHOT.to[1], u);
        const ground = lerp(SHOT.groundFrom, SHOT.groundTo, u);
        const lift = Math.min(1, (ground - y) / 300);
        place(x, y, lerp(SHOT.scaleFrom, SHOT.scaleTo, u), u * SHOT.spin, Math.min(1, p / SHOT.fadeIn), x, ground, 1 - lift * .6, 1 - lift * .7);
      } else if (p < SHOT.flight + SHOT.drop) {
        const v = (p - SHOT.flight) / SHOT.drop;
        if (!swished) {
          swished = true;
          net.classList.remove('is-swish');
          void net.getBoundingClientRect();
          net.classList.add('is-swish');
        }
        const x = SHOT.to[0] + v * 4;
        const y = SHOT.to[1] + v * v * (SHOT.groundTo - SHOT.to[1] - 11);
        const fade = 1 - Math.max(0, (v - .55) / .45);
        place(x, y, SHOT.scaleTo, SHOT.spin + v * 60, fade, x, SHOT.groundTo, .5 + v * .4, fade * .8);
      } else {
        ball.style.opacity = '0';
        shadow.style.opacity = '0';
      }
      raf = window.requestAnimationFrame(frame);
    };

    const shouldRun = () => visible && !document.hidden && !reduced();
    const sync = () => {
      const run = shouldRun();
      hero.classList.toggle('is-paused', !run);
      if (run && !raf) { start = 0; raf = window.requestAnimationFrame(frame); }
      if (!run && raf) { window.cancelAnimationFrame(raf); raf = 0; }
      if (!run) rest();
    };

    if (hasIO) new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(hero);
    document.addEventListener('visibilitychange', sync);
    if (motionQuery && typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', sync);
    net.addEventListener('animationend', () => net.classList.remove('is-swish'));
    sync();
  }

  initNav();
  renderPrices();
  initMeters();
  initWaitlist();
  initSchedule();
  initTabs();
  initSelection();
  initForm();
  initSticky();
  initReveal();
  initHeroShot();
})();
