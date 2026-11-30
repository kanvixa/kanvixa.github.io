'use strict';

/* Tarmora Crown 3x3 ticket page: countdown, shot clock, bracket, schedule filters,
   team registration, ticket cart with weekend-pass anchoring and the mobile ticket bar. */
(() => {
  /* ---------- Options ---------- */
  const EVENT_MONTH = 7;            // August, zero-based; the countdown targets the next occurrence
  const EVENT_DAY = 22;
  const GATES_HOUR = 10;            // local time
  const SHOT_CLOCK_SECONDS = 12;
  const SHOW_TENTHS_BELOW = 5;      // the clock switches to tenths under this many seconds
  const BUZZER_HOLD_MS = 900;       // time spent on 0 before the loop resets
  const TICKET_MAX = 8;             // per tier
  const FAKE_LATENCY_MS = 1100;     // simulated network time for the demo forms
  const REG_TOTAL_SPOTS = 16;
  const REG_SPOTS_LEFT = 5;
  // Reveals start just before a block enters the viewport, so it is mostly settled once it is visible.
  const REVEAL_ROOT_MARGIN = '0px 0px 12% 0px';
  const EVENT_DATES_TEMPLATE = 'Aug 22–23, {year}'; // eyebrow text; {year} follows the countdown target

  const TIERS = {
    general:   { label: 'General',     day: 18, weekend: 29 },
    courtside: { label: 'Courtside',   day: 45, weekend: 72 },
    vip:       { label: 'VIP Rooftop', day: 95, weekend: 152 },
  };
  const DEFAULT_QTY = { general: 0, courtside: 2, vip: 0 };
  const PASS_LABELS = {
    day1: 'Day 1 only · Aug 22',
    day2: 'Day 2 only · Aug 23',
    weekend: 'Weekend pass · both days',
  };

  // Last summer's bracket. Round of 16 rows: [team A, team B, score A, score B], in bracket order.
  const TEAMS = {
    pier9:      { name: 'Pier 9 Ballers', seed: 1 },
    hightide:   { name: 'High Tide', seed: 2 },
    breakwater: { name: 'Breakwater', seed: 3 },
    hawks:      { name: 'Harbor Hawks', seed: 4 },
    saints:     { name: 'Concrete Saints', seed: 5 },
    rims:       { name: 'Rust Belt Rims', seed: 6 },
    southpaw:   { name: 'Southpaw Collective', seed: 7 },
    nightshift: { name: 'Night Shift', seed: 8 },
    lowtide:    { name: 'Low Tide', seed: 9 },
    kiln:       { name: 'Kiln Yard Bigs', seed: 10 },
    container:  { name: 'Container Yard', seed: 11 },
    foghorns:   { name: 'Foghorns', seed: 12 },
    saltline:   { name: 'Saltline', seed: 13 },
    crane:      { name: 'Crane Operators', seed: 14 },
    rooftop:    { name: 'Rooftop Runners', seed: 15 },
    overtime:   { name: 'Overtime Club', seed: 16 },
  };
  const ROUND_OF_16 = [
    ['pier9', 'overtime', 21, 9], ['nightshift', 'lowtide', 18, 21],
    ['saints', 'foghorns', 21, 19], ['hawks', 'saltline', 21, 14],
    ['rims', 'container', 16, 21], ['breakwater', 'crane', 21, 12],
    ['southpaw', 'kiln', 21, 20], ['hightide', 'rooftop', 21, 17],
  ];
  // Scores for quarterfinals, semifinals and final; the teams come from the previous round's winners.
  const LATER_SCORES = [
    [[21, 16], [19, 21], [21, 18], [15, 21]],
    [[20, 21], [17, 21]],
    [[21, 19]],
  ];
  const OUT_LABELS = ['Out in the round of 16.', 'Out in the quarterfinals.', 'Out in the semifinals.', 'Runners-up.'];

  /* ---------- Helpers ---------- */
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fill = (s, vars) => t(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  // '${n}' is a translatable template, so Portuguese reads "US$ 1.216" and English "$1,216".
  const money = n => fill('${n}', { n: n.toLocaleString(LOCALE) });
  const hasIO = 'IntersectionObserver' in window;
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => Boolean(motionQuery && motionQuery.matches);
  const onMotionChange = fn => {
    if (!motionQuery) return;
    if (typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', fn);
    else if (typeof motionQuery.addListener === 'function') motionQuery.addListener(fn);
  };
  const restartClass = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // Accessible tabs with roving tabindex and arrow-key navigation.
  function makeTabs(list, onChange) {
    const tabs = $$('[role="tab"]', list);
    const mark = index => tabs.forEach((tab, i) => {
      const on = i === index;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    const choose = (index, focus) => { mark(index); if (focus) tabs[index].focus(); onChange(index); };
    list.addEventListener('click', e => {
      const tab = e.target.closest('[role="tab"]');
      if (tab && list.contains(tab)) choose(tabs.indexOf(tab), false);
    });
    list.addEventListener('keydown', e => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const moves = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
      if (!(e.key in moves)) return;
      e.preventDefault();
      choose((moves[e.key] + tabs.length) % tabs.length, true);
    });
    return { mark };
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = $('[data-nav]');
    const toggle = nav && $('[data-nav-toggle]', nav);
    const menu = document.getElementById('nav-menu');
    if (!toggle || !menu) return;
    const set = open => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
    };
    toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { set(false); toggle.focus(); }
    });
  }

  /* ---------- Countdown ---------- */
  function initCountdown() {
    const now = new Date();
    let target = new Date(now.getFullYear(), EVENT_MONTH, EVENT_DAY, GATES_HOUR);
    if (target <= now) target = new Date(now.getFullYear() + 1, EVENT_MONTH, EVENT_DAY, GATES_HOUR);
    $$('[data-date]').forEach(el => { el.textContent = fill(EVENT_DATES_TEMPLATE, { year: target.getFullYear() }); });

    const cells = {};
    $$('[data-cd]').forEach(el => { cells[el.dataset.cd] = el; });
    if (!cells.s) return;
    const pad = n => String(n).padStart(2, '0');
    let timer = 0;

    const tick = () => {
      const total = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const values = { d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
      Object.keys(values).forEach(k => {
        const text = pad(values[k]);
        if (cells[k].textContent === text) return;
        cells[k].textContent = text;
        if (!reduced()) restartClass(cells[k], 'is-flip');
      });
    };
    const start = () => { if (!timer) timer = window.setInterval(tick, 1000); };
    const stop = () => { window.clearInterval(timer); timer = 0; };
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else { tick(); start(); } });
    tick();
    start();
  }

  /* ---------- Shot clock ---------- */
  function initShotClock() {
    const root = $('[data-clock]');
    if (!root) return;
    const num = $('[data-clock-num]', root);
    const ring = $('[data-clock-ring]', root);
    const ticks = $$('[data-tick]', root);
    const button = $('[data-clock-toggle]', root);
    const circumference = 2 * Math.PI * ring.r.baseVal.value;
    ring.style.strokeDasharray = String(circumference);

    let running = false;
    let elapsed = 0;
    let lastFrame = 0;
    let raf = 0;
    let onScreen = true;
    let buzzerUntil = 0;
    let shownLabel = '';
    let shownSecond = -1;

    function render(remaining) {
      const label = remaining <= 0 ? '0'
        : remaining < SHOW_TENTHS_BELOW ? (Math.floor(remaining * 10) / 10).toFixed(1)
        : String(Math.ceil(remaining));
      if (label !== shownLabel) { num.textContent = label; shownLabel = label; }
      const second = Math.ceil(remaining - 1e-6);
      if (second !== shownSecond) {
        shownSecond = second;
        ticks.forEach((tick, i) => tick.classList.toggle('is-on', i < second));
        if (running && !reduced()) restartClass(num, 'is-tick');
      }
      ring.style.strokeDashoffset = String(circumference * (1 - remaining / SHOT_CLOCK_SECONDS));
      root.classList.toggle('is-late', remaining > 0 && remaining < SHOW_TENTHS_BELOW);
    }

    function updateButton() {
      button.textContent = t(running ? 'Pause' : reduced() ? 'Run once' : 'Play');
    }

    function cancel() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastFrame = 0;
    }

    function schedule() {
      if (running && onScreen && !document.hidden && !raf) raf = requestAnimationFrame(frame);
    }

    function resetClock() {
      elapsed = 0;
      buzzerUntil = 0;
      root.classList.remove('is-buzzer');
      render(SHOT_CLOCK_SECONDS);
    }

    function frame(now) {
      raf = 0;
      if (!running) return;
      const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.1) : 0;
      lastFrame = now;
      if (buzzerUntil) {
        if (now >= buzzerUntil) resetClock();
        schedule();
        return;
      }
      elapsed += dt;
      const remaining = Math.max(0, SHOT_CLOCK_SECONDS - elapsed);
      render(remaining);
      if (remaining === 0) {
        root.classList.add('is-buzzer');
        if (reduced()) { running = false; updateButton(); return; } // no loop under reduced motion
        buzzerUntil = now + BUZZER_HOLD_MS;
      }
      schedule();
    }

    button.addEventListener('click', () => {
      if (running) {
        running = false;
        cancel();
      } else {
        if (elapsed >= SHOT_CLOCK_SECONDS || buzzerUntil) resetClock();
        running = true;
        lastFrame = 0;
        schedule();
      }
      updateButton();
    });

    document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); else schedule(); });
    if (hasIO) {
      new IntersectionObserver(entries => {
        onScreen = entries[entries.length - 1].isIntersecting;
        if (onScreen) schedule(); else cancel();
      }).observe(root);
    }
    onMotionChange(() => {
      running = false;
      cancel();
      resetClock();
      if (!reduced()) { running = true; schedule(); }
      updateButton();
    });

    resetClock();
    running = !reduced();
    updateButton();
    schedule();
  }

  /* ---------- Bracket ---------- */
  function initBracket() {
    const root = $('[data-bracket]');
    if (!root) return;
    const svg = $('[data-lines]', root);
    const cols = $$('[data-round]', root);
    const readout = $('[data-trace]');
    const defaultReadout = readout.textContent.trim();
    const NS = 'http://www.w3.org/2000/svg';
    const winner = g => (g.sa > g.sb ? g.a : g.b);
    const teamName = id => t(TEAMS[id].name);

    const rounds = [ROUND_OF_16.map(([a, b, sa, sb]) => ({ a, b, sa, sb }))];
    LATER_SCORES.forEach((scores, r) => {
      const prev = rounds[r];
      rounds.push(scores.map(([sa, sb], i) => ({ a: winner(prev[2 * i]), b: winner(prev[2 * i + 1]), sa, sb })));
    });
    const lastRound = rounds.length - 1;

    const runs = {}; // team id -> games played, in order
    let gameNo = 0;
    const gameEls = rounds.map((games, r) => {
      const list = $('[data-games]', cols[r]);
      return games.map((g, i) => {
        gameNo += 1;
        const key = `${r}-${i}`;
        const li = document.createElement('li');
        li.className = r === lastRound ? 'game game--final' : 'game';
        li.dataset.game = key;

        const meta = document.createElement('p');
        meta.className = 'game__meta';
        const label = document.createElement('span');
        label.textContent = r === lastRound ? t('Championship') : fill('Game {n}', { n: gameNo });
        const court = document.createElement('span');
        court.textContent = t(r === 0 && i >= 4 ? 'Court 2' : 'Center Court');
        meta.append(label, court);
        li.append(meta);

        [[g.a, g.sa, g.b, g.sb], [g.b, g.sb, g.a, g.sa]].forEach(([id, mine, opp, theirs]) => {
          const won = mine > theirs;
          (runs[id] = runs[id] || []).push({ key, r, won, opp, mine, theirs });
          const team = TEAMS[id];
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = won ? 'team is-win' : 'team';
          btn.dataset.team = id;
          btn.setAttribute('aria-pressed', 'false');
          btn.setAttribute('aria-label', fill(won ? '{team}, seed {seed}, won {mine} to {theirs}' : '{team}, seed {seed}, lost {mine} to {theirs}',
            { team: teamName(id), seed: team.seed, mine, theirs }));
          const seed = document.createElement('span');
          seed.className = 'team__seed';
          seed.textContent = String(team.seed);
          const name = document.createElement('span');
          name.className = 'team__name';
          name.textContent = teamName(id);
          const score = document.createElement('span');
          score.className = 'team__score';
          score.textContent = String(mine);
          btn.append(seed, name, score);
          li.append(btn);
        });
        list.append(li);
        return li;
      });
    });
    const allGames = gameEls.flat();
    const teamButtons = $$('.team', root);

    function describe(id) {
      const run = runs[id];
      const steps = run.map(x => fill(x.won ? 'beat {team} {score}' : 'lost to {team} {score}',
        { team: teamName(x.opp), score: `${x.mine}–${x.theirs}` }));
      const last = run[run.length - 1];
      const end = last.won ? t('Champions.') : t(OUT_LABELS[last.r]);
      return `${teamName(id)} · ${fill('seed {n}', { n: TEAMS[id].seed })}: ${steps.join(', ')}. ${end}`;
    }

    let paths = {};
    let pinned = null;
    let preview = null;

    function paint() {
      const id = preview || pinned;
      const played = id ? new Set(runs[id].map(x => x.key)) : null;
      const advanced = id ? new Set(runs[id].filter(x => x.won).map(x => x.key)) : null;
      root.classList.toggle('is-tracing', Boolean(id));
      teamButtons.forEach(b => {
        b.classList.toggle('is-traced', b.dataset.team === id);
        b.setAttribute('aria-pressed', String(b.dataset.team === pinned));
      });
      allGames.forEach(g => g.classList.toggle('is-path', Boolean(played && played.has(g.dataset.game))));
      Object.keys(paths).forEach(k => paths[k].classList.toggle('is-path', Boolean(advanced && advanced.has(k))));
      const text = id ? describe(id) : t(defaultReadout);
      if (readout.textContent !== text) readout.textContent = text;
    }

    // Connector lines are measured from the rendered cards so they follow any layout change.
    function drawLines() {
      svg.replaceChildren();
      paths = {};
      if (getComputedStyle(svg).display === 'none') return;
      const box = root.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
      for (let r = 0; r < lastRound; r++) {
        gameEls[r].forEach((el, i) => {
          const a = el.getBoundingClientRect();
          const b = gameEls[r + 1][i >> 1].getBoundingClientRect();
          const x1 = a.right - box.left;
          const y1 = a.top + a.height / 2 - box.top;
          const x2 = b.left - box.left;
          const y2 = b.top + b.height / 2 - box.top;
          const xm = (x1 + x2) / 2;
          const p = document.createElementNS(NS, 'path');
          p.setAttribute('d', `M${x1} ${y1}H${xm}V${y2}H${x2}`);
          svg.append(p);
          paths[`${r}-${i}`] = p;
        });
      }
      paint();
    }

    root.addEventListener('pointerover', e => {
      const b = e.target.closest('.team');
      const id = b ? b.dataset.team : null;
      if (id !== preview) { preview = id; paint(); }
    });
    root.addEventListener('pointerleave', () => { preview = null; paint(); });
    root.addEventListener('focusin', e => {
      const b = e.target.closest('.team');
      if (b) { preview = b.dataset.team; paint(); }
    });
    root.addEventListener('focusout', e => {
      if (!root.contains(e.relatedTarget)) { preview = null; paint(); }
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('.team');
      if (!b) return;
      pinned = pinned === b.dataset.team ? null : b.dataset.team;
      preview = null;
      paint();
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape' && (pinned || preview)) { pinned = null; preview = null; paint(); }
    });

    // Round tabs: highlight a column on wide screens, scroll to it in the phone snap scroller.
    const isScroller = () => root.scrollWidth > root.clientWidth + 2;
    let lockUntil = 0;
    const setActive = i => cols.forEach((c, j) => c.classList.toggle('is-active', j === i));
    const tabs = makeTabs($('[data-round-tabs]'), i => {
      setActive(i);
      if (!isScroller()) return;
      lockUntil = performance.now() + 700;
      const pad = parseFloat(getComputedStyle(root).paddingLeft) || 0;
      root.scrollTo({ left: cols[i].offsetLeft - pad, behavior: reduced() ? 'auto' : 'smooth' });
    });
    setActive(0);
    if (hasIO) {
      const io = new IntersectionObserver(entries => {
        if (!isScroller() || performance.now() < lockUntil) return;
        entries.forEach(en => {
          if (!en.isIntersecting) return;
          const i = cols.indexOf(en.target);
          setActive(i);
          tabs.mark(i);
        });
      }, { root, threshold: 0.6 });
      cols.forEach(c => io.observe(c));
    }

    let frameId = 0;
    const scheduleDraw = () => {
      if (!frameId) frameId = requestAnimationFrame(() => { frameId = 0; drawLines(); });
    };
    if ('ResizeObserver' in window) new ResizeObserver(scheduleDraw).observe(root);
    else window.addEventListener('resize', scheduleDraw);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleDraw);
    drawLines();
  }

  /* ---------- Schedule ---------- */
  function initSchedule() {
    const root = $('[data-schedule]');
    if (!root) return;
    const panels = $$('[data-day]', root);
    const chips = $$('[data-court-filter]', root);
    const count = $('[data-sched-count]', root);
    let day = 0;
    let court = 'all';

    function apply(animate) {
      panels.forEach((p, i) => { p.hidden = i !== day; });
      const items = $$('[data-court]', panels[day]);
      let shown = 0;
      items.forEach(li => {
        const visible = court === 'all' || li.dataset.court === court;
        li.hidden = !visible;
        if (!visible) return;
        li.style.setProperty('--i', String(shown));
        shown += 1;
        if (animate && !reduced()) restartClass(li, 'is-enter');
      });
      $('[data-empty]', panels[day]).hidden = shown > 0;
      count.textContent = fill('Showing {n} of {total} sessions', { n: shown, total: items.length });
    }

    makeTabs($('[data-day-tabs]', root), i => { day = i; apply(true); });
    chips.forEach(chip => chip.addEventListener('click', () => {
      court = chip.dataset.courtFilter;
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
      apply(true);
    }));
    apply(false);
  }

  /* ---------- Team registration ---------- */
  function initRegistration() {
    const form = $('[data-reg-form]');
    if (!form) return;
    const success = $('[data-reg-success]');
    const message = $('[data-reg-message]');
    const full = $('[data-reg-full]');
    const again = $('[data-reg-again]');
    const submit = $('[type="submit"]', form);
    const submitLabel = submit.textContent.trim();
    const inputs = $$('input, select', form);
    const meter = $('[data-spots-meter]');
    let left = REG_SPOTS_LEFT;
    let busy = false;

    const MESSAGES = {
      team: { valueMissing: 'Give your team a name.', tooShort: 'Team names need at least 2 characters.' },
      email: { valueMissing: "Enter the captain's email.", typeMismatch: 'That email looks incomplete.' },
      level: { valueMissing: 'Pick the level that fits your team.' },
    };

    function renderSpots() {
      $$('[data-spots-left]').forEach(el => { el.textContent = String(left); });
      $$('[data-spots-taken]').forEach(el => { el.textContent = String(REG_TOTAL_SPOTS - left); });
      if (meter) meter.style.setProperty('--fill', String((REG_TOTAL_SPOTS - left) / REG_TOTAL_SPOTS));
    }

    function check(input) {
      const map = MESSAGES[input.name] || {};
      const failed = Object.keys(map).find(k => input.validity[k]);
      const error = document.getElementById(input.getAttribute('aria-describedby'));
      if (error) error.textContent = failed ? t(map[failed]) : '';
      input.setAttribute('aria-invalid', String(Boolean(failed)));
      return !failed;
    }

    inputs.forEach(input => {
      input.addEventListener('blur', () => { if (input.value) check(input); });
      input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', () => {
        if (input.getAttribute('aria-invalid') === 'true') check(input);
      });
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (busy || left === 0) return;
      const invalid = inputs.filter(input => !check(input));
      if (invalid.length) { invalid[0].focus(); return; }
      busy = true;
      submit.setAttribute('aria-busy', 'true');
      submit.textContent = t('Reserving your spot…');
      window.setTimeout(() => {
        busy = false;
        left = Math.max(0, left - 1);
        renderSpots();
        message.textContent = fill('{team} is in. The payment link is on its way to {email}.',
          { team: form.elements.team.value.trim(), email: form.elements.email.value.trim() });
        full.hidden = left > 0;
        again.hidden = left === 0;
        form.hidden = true;
        success.hidden = false;
        submit.removeAttribute('aria-busy');
        submit.textContent = t(submitLabel);
        $('h3', success).focus();
      }, FAKE_LATENCY_MS);
    });

    again.addEventListener('click', () => {
      form.reset();
      inputs.forEach(input => {
        input.removeAttribute('aria-invalid');
        const error = document.getElementById(input.getAttribute('aria-describedby'));
        if (error) error.textContent = '';
      });
      success.hidden = true;
      form.hidden = false;
      form.elements.team.focus();
    });

    renderSpots();
  }

  /* ---------- Tickets, order summary and mobile bar ---------- */
  function initTickets() {
    const root = $('[data-tickets]');
    if (!root) return;
    const qty = Object.assign({}, DEFAULT_QTY);
    const cards = {};
    const lines = $('[data-order-lines]', root);
    const empty = $('[data-empty-order]', root);
    const anchor = $('[data-anchor]', root);
    const anchorText = $('[data-anchor-text]', root);
    const upsell = $('[data-upsell]', root);
    const passLabel = $('[data-pass-label]', root);
    const totalEl = $('[data-total]', root);
    const checkout = $('[data-checkout]', root);
    const status = $('[data-checkout-status]', root);
    const summary = $('[data-summary]', root);
    const bar = $('[data-buybar]');
    const barCount = $('[data-bar-count]');
    const barTotal = $('[data-bar-total]');
    const barGo = $('[data-bar-go]');
    const radios = $$('input[name="pass"]', root);
    let pass = (radios.find(r => r.checked) || { value: 'weekend' }).value;
    let count = 0;
    let busy = false;
    // The phone bar waits until the visitor has reached the ticket section or touched the cart,
    // so it never covers the hero with an order the visitor did not build.
    let engaged = !hasIO;

    function update(animate) {
      let total = 0;
      let twoSingleDays = 0;
      let toWeekend = 0;
      count = 0;
      const frag = document.createDocumentFragment();
      Object.keys(TIERS).forEach(id => {
        const tier = TIERS[id];
        const c = cards[id];
        if (!c) return;
        const q = qty[id];
        c.out.textContent = String(q);
        c.minus.setAttribute('aria-disabled', String(q === 0));
        c.plus.setAttribute('aria-disabled', String(q === TICKET_MAX));
        c.card.classList.toggle('is-picked', q > 0);
        if (!q) return;
        const unit = pass === 'weekend' ? tier.weekend : tier.day;
        count += q;
        total += q * unit;
        twoSingleDays += q * tier.day * 2;
        toWeekend += q * (tier.weekend - tier.day);
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = `${q} × ${t(tier.label)}`;
        const amount = document.createElement('span');
        amount.textContent = money(q * unit);
        li.append(name, amount);
        frag.append(li);
      });
      lines.replaceChildren(frag);
      lines.hidden = count === 0;
      empty.hidden = count > 0;

      root.classList.toggle('is-weekend', pass === 'weekend');
      passLabel.textContent = t(PASS_LABELS[pass]);
      anchor.hidden = count === 0;
      if (pass === 'weekend') {
        anchorText.textContent = fill('Bought as two single days: {full}. You save {save}.',
          { full: money(twoSingleDays), save: money(twoSingleDays - total) });
        upsell.hidden = true;
      } else {
        anchorText.textContent = fill('Add the other day for {extra} more with a weekend pass.', { extra: money(toWeekend) });
        upsell.hidden = false;
      }

      totalEl.textContent = money(total);
      if (animate && !reduced()) restartClass(totalEl, 'is-bump');
      checkout.setAttribute('aria-disabled', String(count === 0));
      if (!busy) checkout.textContent = count ? fill('Checkout · {total}', { total: money(total) }) : t('Pick a ticket to check out');

      barCount.textContent = count === 1 ? t('1 ticket') : fill('{n} tickets', { n: count });
      barTotal.textContent = money(total);
      const showBar = engaged && count > 0;
      bar.hidden = !showBar;
      document.body.classList.toggle('has-bar', showBar);
    }

    $$('[data-tier]', root).forEach(card => {
      const id = card.dataset.tier;
      cards[id] = {
        card,
        out: $('[data-qty]', card),
        minus: $('[data-step="-1"]', card),
        plus: $('[data-step="1"]', card),
      };
      card.addEventListener('click', e => {
        const btn = e.target.closest('[data-step]');
        if (!btn) return;
        const next = Math.min(TICKET_MAX, Math.max(0, qty[id] + Number(btn.dataset.step)));
        if (next === qty[id]) return;
        qty[id] = next;
        engaged = true;
        status.textContent = '';
        update(true);
      });
    });

    radios.forEach(r => r.addEventListener('change', () => {
      if (!r.checked) return;
      pass = r.value;
      engaged = true;
      status.textContent = '';
      update(true);
    }));

    upsell.addEventListener('click', () => {
      const weekend = radios.find(r => r.value === 'weekend');
      if (!weekend) return;
      weekend.checked = true;
      pass = 'weekend';
      update(true);
      weekend.focus();
    });

    checkout.addEventListener('click', () => {
      if (busy || count === 0) return;
      busy = true;
      checkout.setAttribute('aria-busy', 'true');
      checkout.textContent = t('Holding your seats…');
      status.textContent = '';
      window.setTimeout(() => {
        busy = false;
        checkout.removeAttribute('aria-busy');
        status.textContent = count === 1
          ? t('1 seat held for 10 minutes. Demo checkout: no payment is taken.')
          : fill('{n} seats held for 10 minutes. Demo checkout: no payment is taken.', { n: count });
        update(false);
      }, FAKE_LATENCY_MS);
    });

    barGo.addEventListener('click', () => {
      checkout.focus({ preventScroll: true });
      summary.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    });

    if (hasIO) {
      // Reaching the ticket section turns the bar on for the rest of the visit.
      new IntersectionObserver((entries, observer) => {
        if (!entries.some(en => en.isIntersecting)) return;
        observer.disconnect();
        engaged = true;
        update(false);
      }).observe(root);
      // The bar steps aside while the full order summary is on screen.
      new IntersectionObserver(entries => {
        bar.classList.toggle('is-tucked', entries[entries.length - 1].isIntersecting);
      }, { threshold: 0.25 }).observe(summary);
    }

    update(false);
  }

  /* ---------- Newsletter ---------- */
  function initNewsletter() {
    const form = $('[data-news]');
    if (!form) return;
    const input = $('input', form);
    const status = $('[data-news-status]', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!input.checkValidity()) {
        status.textContent = t('Enter a valid email to join.');
        input.setAttribute('aria-invalid', 'true');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      status.textContent = t("You're on the list. Lineup news lands here first.");
      form.reset();
    });
  }

  /* ---------- Infinite loops pause off screen ---------- */
  function initLoops() {
    if (!hasIO) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => en.target.classList.toggle('is-paused', !en.isIntersecting));
    });
    $$('[data-loop]').forEach(el => io.observe(el));
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    if (reduced() || !hasIO) return;
    const els = $$('[data-reveal]');
    els.forEach(el => {
      const siblings = Array.from(el.parentElement.children).filter(c => c.hasAttribute('data-reveal'));
      el.style.setProperty('--i', String(Math.max(0, siblings.indexOf(el))));
    });
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: REVEAL_ROOT_MARGIN, threshold: 0 });
    els.forEach(el => io.observe(el));
  }

  initNav();
  initCountdown();
  initShotClock();
  initBracket();
  initSchedule();
  initRegistration();
  initTickets();
  initNewsletter();
  initLoops();
  initReveal();
})();
