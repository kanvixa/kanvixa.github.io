'use strict';

(() => {
  /* ---------- Options ---------- */
  const SEATS_TOTAL = 30;
  const SEATS_TAKEN_START = 19;   // dots filled at the top of the page
  const SEATS_TAKEN_FINAL = 26;   // dots filled at the bottom: 4 open seats remain
  const VSL_DURATION = 1100;      // seconds, 18:20; must match the range max and the chapter data-start values
  const VSL_PREVIEW_SPEED = 12;   // the demo has no media file: video seconds advanced per real second
  const VSL_SPEEDS = [1, 1.5, 2];
  const VSL_CAPTIONS = [
    [0, 'Most stores stall between $20k and $80k a month.'],
    [70, 'Ads cost more every quarter, and margin quietly disappears.'],
    [150, 'More traffic will not fix a store that leaks.'],
    [220, 'Anelvo fixes the leaks first, then builds the engine.'],
    [330, 'Thirty days per phase, one live call and one deliverable every week.'],
    [450, 'You leave with systems a small team can run without you.'],
    [555, 'Cohort 03: Morrowfen Ceramics went from $38k to $112k a month.'],
    [680, 'Six cohorts, 212 owners, a median 2.1× revenue lift.'],
    [790, 'Results vary. Every case shows the work behind the number.'],
    [870, 'Cohort 07 has thirty seats and opens by application only.'],
    [960, 'Pay in full or in ten installments, guarantee included.'],
    [1040, 'Apply below. We reply within 48 hours.'],
  ];
  const CLOSE_IN_MS = (((3 * 24 + 14) * 60 + 22) * 60 + 10) * 1000; // countdown target, measured from page load
  const SUBMIT_DELAY_MS = 900;    // simulated review of the application
  const EARLY_TRACK = { revenue: ['under-5k'], hours: ['under-3'] };
  // PAD_L_PT: wider left margin for the longer Portuguese axis labels ("140 mil").
  const CHART = { W: 640, H: 320, ROWS: 4, PAD: { l: 56, r: 24, t: 30, b: 40 }, PAD_L_PT: 72 };
  const CHART_DRAW_MS = 1400;
  const CHART_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FORM_MESSAGES = {
    name: 'Enter your name.',
    email: 'Enter a valid email address.',
    store: 'Add your store address so we can look at it before the call.',
    revenue: 'Choose your monthly revenue range.',
    bottleneck: 'Pick the one that hurts most right now.',
    hours: 'Choose how much time you can commit.',
    commit: 'Confirm the investment to continue.',
  };

  /* ---------- Helpers ---------- */
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const IS_PT = window.KX_LANG === 'pt';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => Boolean(motionQuery && motionQuery.matches);
  const hasIO = 'IntersectionObserver' in window;
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svgEl = (name, attrs = {}) => {
    const el = document.createElementNS(SVG_NS, name);
    for (const key in attrs) el.setAttribute(key, attrs[key]);
    return el;
  };
  const fmtTime = secs => {
    const s = Math.floor(secs);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  // Thousands of dollars: "$112k" in English, "112 mil" (axis) or "US$ 112 mil" (callout) in Portuguese.
  const fmtAxisK = v => (v === 0 ? (IS_PT ? '0' : '$0') : IS_PT ? `${v} mil` : `$${v}k`);
  const fmtMoneyK = v => (IS_PT ? `US$ ${v} mil` : `$${v}k`);

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = $('[data-nav]');
    const toggle = $('[data-nav-toggle]');
    const menu = $('#nav-menu');
    if (!nav || !toggle || !menu) return;
    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Seat rings: 30 dots that fill with scroll progress ---------- */
  function initSeats() {
    const rings = $$('[data-ring]');
    const C = 60, R = 50, DOT_R = 4.1;
    rings.forEach(ring => {
      const svg = $('svg', ring);
      const group = svgEl('g');
      for (let i = 0; i < SEATS_TOTAL; i++) {
        const a = (i / SEATS_TOTAL) * Math.PI * 2 - Math.PI / 2;
        group.appendChild(svgEl('circle', {
          class: 'dot',
          cx: (C + R * Math.cos(a)).toFixed(2),
          cy: (C + R * Math.sin(a)).toFixed(2),
          r: DOT_R,
        }));
      }
      svg.appendChild(group);
    });
    const dotsPerRing = rings.map(ring => $$('.dot', ring));
    const leftEls = $$('[data-seats-left]');
    const takenEls = $$('[data-seats-taken]');
    let current = -1;

    const render = taken => {
      if (taken === current) return;
      current = taken;
      dotsPerRing.forEach((dots, ri) => {
        let open = 0;
        dots.forEach((dot, i) => {
          const isTaken = i < taken;
          dot.classList.toggle('is-taken', isTaken);
          dot.classList.toggle('is-open', !isTaken);
          if (!isTaken) dot.style.setProperty('--k', String(open++));
        });
        rings[ri].classList.toggle('is-final', taken >= SEATS_TAKEN_FINAL);
      });
      leftEls.forEach(el => { el.textContent = String(SEATS_TOTAL - taken); });
      takenEls.forEach(el => { el.textContent = String(taken); });
    };

    if (reduced()) { render(SEATS_TAKEN_FINAL); return; }

    let queued = false;
    const update = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
      render(SEATS_TAKEN_START + Math.round(p * (SEATS_TAKEN_FINAL - SEATS_TAKEN_START)));
    };
    const request = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();
  }

  /* ---------- Video sales letter (simulated timeline) ---------- */
  function initVsl() {
    const root = $('[data-vsl]');
    if (!root) return null;
    const scenes = $$('[data-scene]', root);
    const toggle = $('[data-vsl-toggle]', root);
    const big = $('[data-vsl-big]', root);
    const range = $('[data-vsl-range]', root);
    const current = $('[data-vsl-current]', root);
    const caption = $('[data-vsl-caption]', root);
    const tag = $('[data-vsl-tag]', root);
    const speedBtn = $('[data-vsl-speed]', root);
    const ticks = $('[data-vsl-ticks]', root);
    const toolbar = $('[data-vsl-chapters]', root);
    const buttons = $$('[data-chapter]', root);
    const chapters = buttons.map(btn => ({
      btn,
      start: Number(btn.dataset.start) || 0,
      name: $('.chapter__name', btn).textContent.trim(),
      bar: $('.chapter__bar', btn),
    }));
    chapters.forEach((c, i) => { c.end = i < chapters.length - 1 ? chapters[i + 1].start : VSL_DURATION; });

    range.max = String(VSL_DURATION);
    chapters.slice(1).forEach(c => {
      const tick = document.createElement('span');
      tick.style.left = `${(c.start / VSL_DURATION) * 100}%`;
      ticks.appendChild(tick);
    });

    let time = 0, playing = false, raf = 0, last = 0, speedIdx = 0, chapterIdx = -1, captionIdx = -1;

    function setTime(value) {
      time = Math.min(VSL_DURATION, Math.max(0, value));
      range.value = String(Math.floor(time));
      root.style.setProperty('--vsl-p', (time / VSL_DURATION).toFixed(4));
      current.textContent = fmtTime(time);

      let ci = 0;
      chapters.forEach((c, i) => { if (time >= c.start) ci = i; });
      chapters.forEach((c, i) => {
        const p = i < ci ? 1 : i > ci ? 0 : (time - c.start) / (c.end - c.start);
        c.bar.style.setProperty('--p', p.toFixed(3));
      });
      if (ci !== chapterIdx) {
        chapterIdx = ci;
        scenes.forEach((s, i) => s.classList.toggle('is-active', i === ci));
        buttons.forEach((b, i) => { if (i === ci) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
        if (!toolbar.contains(document.activeElement)) buttons.forEach((b, i) => { b.tabIndex = i === ci ? 0 : -1; });
        tag.textContent = t(chapters[ci].name);
      }

      let k = 0;
      VSL_CAPTIONS.forEach((c, i) => { if (time >= c[0]) k = i; });
      if (k !== captionIdx) { captionIdx = k; caption.textContent = t(VSL_CAPTIONS[k][1]); }
      range.setAttribute('aria-valuetext', `${fmtTime(time)} · ${t(chapters[ci].name)}`);
    }

    function syncUi() {
      root.classList.toggle('is-playing', playing);
      toggle.setAttribute('aria-label', t(playing ? 'Pause' : 'Play'));
      $('use', toggle).setAttribute('href', playing ? '#i-pause' : '#i-play');
    }

    function frame(now) {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      setTime(time + dt * VSL_PREVIEW_SPEED * VSL_SPEEDS[speedIdx]);
      if (time >= VSL_DURATION) { pause(); return; }
      raf = requestAnimationFrame(frame);
    }
    function play() {
      if (playing) return;
      if (time >= VSL_DURATION) setTime(0);
      playing = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
      syncUi();
    }
    function pause() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      playing = false;
      syncUi();
    }

    toggle.addEventListener('click', () => (playing ? pause() : play()));
    big.addEventListener('click', () => { play(); toggle.focus({ preventScroll: true }); });
    range.addEventListener('input', () => setTime(Number(range.value)));
    speedBtn.addEventListener('click', () => {
      speedIdx = (speedIdx + 1) % VSL_SPEEDS.length;
      speedBtn.textContent = `${VSL_SPEEDS[speedIdx]}×`;
    });
    chapters.forEach(c => c.btn.addEventListener('click', () => { setTime(c.start); play(); }));

    toolbar.addEventListener('keydown', e => {
      const i = buttons.indexOf(document.activeElement);
      if (i < 0) return;
      const n = buttons.length;
      const next = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      buttons.forEach((b, j) => { b.tabIndex = j === next ? 0 : -1; });
      buttons[next].focus();
    });

    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
    if (hasIO) new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) pause(); }, { threshold: 0.15 }).observe(root);

    setTime(0);
    syncUi();
    return {
      watch() {
        root.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'center' });
        play();
        toggle.focus({ preventScroll: true });
      },
    };
  }

  /* ---------- Case study tabs and SVG revenue charts ---------- */
  let chartCount = 0;
  function drawChart(svg) {
    const data = svg.dataset.series.split(',').map(Number);
    const join = Math.min(data.length - 1, Number(svg.dataset.join) || 0);
    const { W, H, ROWS } = CHART;
    const PAD = { ...CHART.PAD, l: IS_PT ? CHART.PAD_L_PT : CHART.PAD.l };
    const top = Math.ceil((Math.max(...data) * 1.12) / 20) * 20;
    const x = i => PAD.l + (i * (W - PAD.l - PAD.r)) / (data.length - 1);
    const y = v => H - PAD.b - (v / top) * (H - PAD.t - PAD.b);
    const gid = `sc-area-${++chartCount}`;
    const last = data.length - 1;

    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const defs = svgEl('defs');
    const grad = svgEl('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.append(
      svgEl('stop', { offset: 0, 'stop-color': '#22C55E', 'stop-opacity': 0.32 }),
      svgEl('stop', { offset: 1, 'stop-color': '#22C55E', 'stop-opacity': 0 })
    );
    defs.append(grad);
    svg.append(defs);

    for (let r = 0; r <= ROWS; r++) {
      const v = (top / ROWS) * r;
      svg.append(svgEl('line', { class: 'chart__grid', x1: PAD.l, x2: W - PAD.r, y1: y(v), y2: y(v) }));
      const label = svgEl('text', { class: 'chart__axis', x: PAD.l - 12, y: y(v) + 4, 'text-anchor': 'end' });
      label.textContent = fmtAxisK(Math.round(v));
      svg.append(label);
    }
    data.forEach((_, i) => {
      const m = svgEl('text', { class: `chart__month${i % 2 ? ' is-alt' : ''}`, x: x(i), y: H - 8 });
      m.textContent = t(CHART_MONTHS[i % 12]);
      svg.append(m);
    });

    const pts = data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    svg.append(svgEl('line', { class: 'chart__join', x1: x(join), x2: x(join), y1: PAD.t - 8, y2: H - PAD.b }));
    const joinLabel = svgEl('text', { class: 'chart__join-label', x: x(join) + 8, y: PAD.t + 4 });
    joinLabel.textContent = t('Joined');
    svg.append(joinLabel);
    svg.append(svgEl('path', { class: 'chart__area', fill: `url(#${gid})`, d: `M${pts.slice(join).join('L')}L${x(last)},${H - PAD.b}L${x(join)},${H - PAD.b}Z` }));
    svg.append(svgEl('path', { class: 'chart__before', d: `M${pts.slice(0, join + 1).join('L')}` }));
    svg.append(svgEl('path', { class: 'chart__after', d: `M${pts.slice(join).join('L')}` }));
    svg.append(svgEl('circle', { class: 'chart__end', cx: x(last), cy: y(data[last]), r: 7 }));
    const endLabel = svgEl('text', { class: 'chart__end-label', x: x(last) - 4, y: y(data[last]) - 16, 'text-anchor': 'end' });
    endLabel.textContent = fmtMoneyK(data[last]);
    svg.append(endLabel);
  }

  function animateChart(svg) {
    if (!svg || reduced()) return;
    const line = $('.chart__after', svg);
    if (!line || typeof line.animate !== 'function' || typeof line.getTotalLength !== 'function') return;
    const len = line.getTotalLength();
    line.style.strokeDasharray = String(len);
    line.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: CHART_DRAW_MS, easing: 'cubic-bezier(.22,1,.36,1)' });
    $$('.chart__area, .chart__end, .chart__end-label', svg).forEach(el =>
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: CHART_DRAW_MS * 0.6, easing: 'ease-out', fill: 'backwards' })
    );
  }

  function initCases() {
    const list = $('[data-case-tabs]');
    if (!list) return;
    const tabs = $$('[data-case-tab]', list);
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    panels.forEach(p => drawChart($('svg[data-series]', p)));
    let active = 0;

    const select = (i, focus) => {
      active = i;
      tabs.forEach((tab, j) => {
        const on = j === i;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      if (focus) tabs[i].focus();
      animateChart($('svg[data-series]', panels[i]));
    };
    tabs.forEach((tab, i) => tab.addEventListener('click', () => { if (i !== active) select(i, false); }));
    list.addEventListener('keydown', e => {
      const n = tabs.length;
      const next = { ArrowRight: (active + 1) % n, ArrowLeft: (active - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      select(next, true);
    });

    if (hasIO) {
      const io = new IntersectionObserver(entries => {
        if (entries.some(en => en.isIntersecting)) { animateChart($('svg[data-series]', panels[active])); io.disconnect(); }
      }, { threshold: 0.35 });
      io.observe(panels[0].parentElement);
    }
  }

  /* ---------- Payment toggle ---------- */
  function initPricing() {
    const radios = $$('[data-plan-toggle] input[name="plan"]');
    const views = $$('[data-plan-view]');
    if (!radios.length) return;
    const sync = () => {
      const value = (radios.find(r => r.checked) || radios[0]).value;
      views.forEach(v => { v.hidden = v.dataset.planView !== value; });
    };
    radios.forEach(r => r.addEventListener('change', sync));
    sync();
  }

  /* ---------- Countdown ---------- */
  function initCountdown() {
    const root = $('[data-countdown]');
    if (!root) return;
    const calm = reduced();
    root.classList.toggle('is-calm', calm);
    const end = Date.now() + CLOSE_IN_MS;
    const parts = { d: $('[data-cd="d"]', root), h: $('[data-cd="h"]', root), m: $('[data-cd="m"]', root), s: $('[data-cd="s"]', root) };
    let timer = 0;

    const set = (el, value) => {
      const text = String(value).padStart(2, '0');
      if (el.textContent === text) return;
      el.textContent = text;
      if (calm) return;
      el.classList.remove('is-tick');
      void el.offsetWidth; // restart the tick animation
      el.classList.add('is-tick');
    };
    const stop = () => { clearInterval(timer); timer = 0; };
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      const sec = Math.floor(left / 1000);
      set(parts.d, Math.floor(sec / 86400));
      set(parts.h, Math.floor((sec % 86400) / 3600));
      set(parts.m, Math.floor((sec % 3600) / 60));
      set(parts.s, sec % 60);
      if (left === 0) stop();
    };
    const start = () => { stop(); tick(); timer = setInterval(tick, calm ? 60000 : 1000); };
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    start();
  }

  /* ---------- Application form ---------- */
  function initForm() {
    const form = $('[data-apply-form]');
    if (!form) return;
    const status = $('[data-form-status]', form);
    const submit = $('[data-submit]', form);
    const label = $('[data-submit-label]', form);
    const results = { ok: $('[data-result="ok"]'), early: $('[data-result="early"]') };
    const el = form.elements;
    const rules = {
      name: () => el.name.value.trim().length >= 2,
      email: () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.email.value.trim()),
      store: () => /^\S+\.\S{2,}$/.test(el.store.value.trim()),
      revenue: () => Boolean(el.revenue.value),
      bottleneck: () => Boolean(el.bottleneck.value),
      hours: () => Boolean(el.hours.value),
      commit: () => el.commit.checked,
    };
    const names = Object.keys(rules);
    const fieldOf = name => $(`[data-field="${name}"]`, form);

    const showError = (name, bad) => {
      const field = fieldOf(name);
      field.classList.toggle('is-invalid', bad);
      $('.field__error', field).textContent = bad ? t(FORM_MESSAGES[name]) : '';
      $$('input, select', field).forEach(c => c.setAttribute('aria-invalid', String(bad)));
    };
    names.forEach(name => {
      fieldOf(name).addEventListener('input', () => { if (fieldOf(name).classList.contains('is-invalid')) showError(name, !rules[name]()); });
      fieldOf(name).addEventListener('change', () => { if (fieldOf(name).classList.contains('is-invalid')) showError(name, !rules[name]()); });
    });

    const setSending = on => {
      form.classList.toggle('is-sending', on);
      submit.disabled = on;
      if (on) submit.setAttribute('aria-busy', 'true'); else submit.removeAttribute('aria-busy');
      label.textContent = t(on ? 'Sending…' : 'Send application');
    };

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (form.classList.contains('is-sending')) return;
      const bad = names.filter(n => !rules[n]());
      names.forEach(n => showError(n, bad.includes(n)));
      if (bad.length) {
        status.textContent = t('Please fix the highlighted fields.');
        const first = $('input, select', fieldOf(bad[0]));
        if (first) first.focus();
        return;
      }
      status.textContent = '';
      setSending(true);
      setTimeout(() => {
        const early = EARLY_TRACK.revenue.includes(el.revenue.value) || EARLY_TRACK.hours.includes(el.hours.value);
        const result = early ? results.early : results.ok;
        setSending(false);
        form.hidden = true;
        result.hidden = false;
        $('.result__title', result).focus();
      }, SUBMIT_DELAY_MS);
    });

    $$('[data-edit]').forEach(btn => btn.addEventListener('click', () => {
      results.ok.hidden = true;
      results.early.hidden = true;
      form.hidden = false;
      el.name.focus();
    }));
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    const items = $$('.reveal');
    if (reduced() || !hasIO) { items.forEach(item => item.classList.add('is-in')); return; }
    document.body.setAttribute('data-reveal', 'on');
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    items.forEach(item => io.observe(item));
  }

  /* ---------- Infinite CSS loops run only while on screen ---------- */
  function initLoops() {
    const els = $$('[data-loop]');
    if (reduced()) return;
    if (!hasIO) { els.forEach(e => e.classList.add('is-playing')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(entry => entry.target.classList.toggle('is-playing', entry.isIntersecting)));
    els.forEach(e => io.observe(e));
  }

  /* ---------- Seat dock: visible between the hero and the application form ---------- */
  function initDock() {
    const dock = $('[data-dock]');
    const hero = $('#top');
    const apply = $('#apply');
    if (!dock || !hero || !apply) return;
    if (!hasIO) { dock.classList.add('is-visible'); return; }
    let heroIn = true, applyIn = false;
    const sync = () => dock.classList.toggle('is-visible', !heroIn && !applyIn);
    new IntersectionObserver(([e]) => { heroIn = e.isIntersecting; sync(); }, { threshold: 0.05 }).observe(hero);
    new IntersectionObserver(([e]) => { applyIn = e.isIntersecting; sync(); }, { threshold: 0.1 }).observe(apply);
  }

  /* ---------- Boot ---------- */
  initNav();
  initSeats();
  const vsl = initVsl();
  const watch = $('[data-vsl-watch]');
  if (watch && vsl) watch.addEventListener('click', () => vsl.watch());
  initCases();
  initPricing();
  initCountdown();
  initForm();
  initReveal();
  initLoops();
  initDock();
})();
