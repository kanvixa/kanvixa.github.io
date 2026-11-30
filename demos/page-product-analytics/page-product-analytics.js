'use strict';

(() => {
  /* ---------- Options ---------- */
  const NAV_DESKTOP_MIN = 961;     // px; one above the 960px drawer breakpoint in the stylesheet
  const MENU_CLOSE_DELAY = 180;    // ms after the pointer leaves a menu before it closes
  const HOVER_CLICK_GRACE = 450;   // ms; a click right after a hover-open keeps the menu open
  const CHART_POINTS = 36;         // points visible in the hero line chart
  const CHART_TICK_MS = 1800;      // time for one new point to slide in
  const CHART_BASE = 38000;        // weekly active users at the first point
  const CHART_LIFT = 12000;        // the upward trend eases toward CHART_BASE + CHART_LIFT, so the KPI stays believable on a page left open
  const CHART_LIFT_EASE = 44;      // points over which most of the lift happens
  const STREAM_TICK_MS = 1300;     // a new event arrives this often while the stream is live
  const STREAM_BUFFER = 90;        // events kept in memory
  const STREAM_VISIBLE = 8;        // rows rendered in the list
  const STREAM_SEED = 54;          // events already present on load
  const STREAM_USERS = 28;         // size of the fake user pool
  const ANNOUNCE_DELAY = 450;      // ms of typing pause before the match count is announced
  const DARK_CELL_FROM = 75;       // cohort cells at or above this value get white text

  /* ---------- Data ---------- */
  const FUNNEL_STEPS = [
    ['Visited pricing', 18420],
    ['Started trial', 7552],
    ['Connected a source', 4980],
    ['Invited a teammate', 2947],
    ['Upgraded to paid', 1695],
  ];

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // [month index, day] of each weekly signup cohort, oldest first.
  const COHORT_START = [[1, 2], [1, 9], [1, 16], [1, 23], [2, 2], [2, 9], [2, 16], [2, 23]];
  const COHORT_SIZE = [1284, 1342, 1197, 1410, 1523, 1468, 1602, 1571];
  // Percent of each cohort active in week 0..n. Newer cohorts have fewer weeks, which makes the triangle.
  const COHORT_DATA = [
    [100, 52, 41, 36, 33, 31, 30, 29],
    [100, 54, 42, 37, 34, 32, 31],
    [100, 53, 43, 38, 35, 33],
    [100, 57, 46, 41, 38],
    [100, 61, 50, 45],
    [100, 63, 52],
    [100, 64],
    [100],
  ];

  const EVENT_DEFS = [
    { name: 'Page viewed', type: 'engagement', weight: 6, props: ['path=/pricing', 'path=/docs/sdk', 'path=/changelog', 'path=/boards'] },
    { name: 'Dashboard opened', type: 'engagement', weight: 4, props: ['board=weekly-kpis', 'board=activation', 'board=north-star'] },
    { name: 'Report shared', type: 'engagement', weight: 2, props: ['channel=email', 'channel=link', 'channel=chat'] },
    { name: 'Search performed', type: 'engagement', weight: 3, props: ['query_len=12', 'query_len=5', 'results=0'] },
    { name: 'Signed up', type: 'conversion', weight: 2, props: ['source=organic', 'source=referral', 'source=ads'] },
    { name: 'Trial started', type: 'conversion', weight: 2, props: ['plan=growth', 'plan=scale'] },
    { name: 'Checkout started', type: 'conversion', weight: 2, props: ['plan=growth', 'seats=12', 'seats=4'] },
    { name: 'Plan upgraded', type: 'conversion', weight: 1, props: ['mrr=+149', 'mrr=+1190'] },
    { name: 'Payment failed', type: 'error', weight: 1, props: ['code=card_declined', 'code=expired_card'] },
    { name: 'Sync error', type: 'error', weight: 1, props: ['source=warehouse', 'retry=3'] },
    { name: 'Export timed out', type: 'error', weight: 1, props: ['rows=2400000', 'format=csv'] },
  ];
  const EVENT_TYPE_LABEL = { engagement: 'Engagement', conversion: 'Conversion', error: 'Errors' };
  const PLATFORMS = ['Web', 'App', 'API'];

  /* ---------- Helpers ---------- */
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fill = (template, values) => t(template).replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const fmt = n => Math.round(n).toLocaleString(LOCALE);
  const fmt1 = n => n.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const compact = (() => {
    try { const nf = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 0 }); return n => nf.format(n); }
    catch { return n => Math.round(n / 1000) + 'k'; }
  })();
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
  const onMediaChange = (m, fn) => { if (typeof m.addEventListener === 'function') m.addEventListener('change', fn); };
  const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const reducedMQ = media('(prefers-reduced-motion: reduce)');
  const isReduced = () => !!reducedMQ.matches;
  const motionListeners = [];
  onMediaChange(reducedMQ, () => motionListeners.forEach(fn => fn(isReduced())));

  const visibilityListeners = [];
  document.addEventListener('visibilitychange', () => visibilityListeners.forEach(fn => fn()));

  // Small seeded generator so the fake data is the same on every load.
  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Calls cb(isVisible) on intersection changes; returns a function that stops observing.
  function observe(el, cb, threshold = 0.15) {
    if (!('IntersectionObserver' in window)) { setTimeout(() => cb(true)); return () => {}; }
    const io = new IntersectionObserver(entries => entries.forEach(e => cb(e.isIntersecting)), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }

  function onResize(el, fn) {
    if ('ResizeObserver' in window) new ResizeObserver(() => fn()).observe(el);
    else window.addEventListener('resize', fn);
  }

  function placeIndicator(indicator, target) {
    if (!indicator || !target) return;
    indicator.style.setProperty('--x', target.offsetLeft + 'px');
    indicator.style.setProperty('--w', target.offsetWidth + 'px');
  }

  const hexA = (hex, a) => {
    const n = parseInt(hex.replace('#', ''), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  /* ---------- Header ---------- */
  function initHeader() {
    const header = $('[data-header]');
    if (!header) return;
    const sync = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  /* ---------- Navigation: mega menus on desktop, accordion drawer on phones ---------- */
  function initNav() {
    const nav = $('[data-nav]');
    const toggle = $('[data-nav-toggle]');
    if (!nav || !toggle) return;
    const desktop = media(`(min-width: ${NAV_DESKTOP_MIN}px)`);
    const triggers = $$('[data-menu-trigger]', nav);
    const root = document.documentElement;

    const isOpen = el => el.getAttribute('aria-expanded') === 'true';
    const setMenu = (trigger, open) => trigger.setAttribute('aria-expanded', String(open));
    const closeMenus = except => triggers.forEach(tr => { if (tr !== except) setMenu(tr, false); });
    const drawerOpen = () => nav.classList.contains('is-open');

    function setDrawer(open, returnFocus) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
      root.classList.toggle('is-locked', open);
      if (!open) {
        closeMenus();
        if (returnFocus) toggle.focus();
      }
    }

    toggle.addEventListener('click', () => {
      const open = !drawerOpen();
      setDrawer(open);
      if (open) { const first = $('.nav__trigger, .nav__link', nav); if (first) first.focus(); }
    });

    triggers.forEach(trigger => {
      const item = trigger.closest('.nav__item');
      let closeTimer = 0;
      let hoverOpenedAt = 0;

      trigger.addEventListener('click', () => {
        const open = isOpen(trigger);
        if (open && performance.now() - hoverOpenedAt < HOVER_CLICK_GRACE) return;
        if (desktop.matches) closeMenus(trigger);
        setMenu(trigger, !open);
      });
      item.addEventListener('pointerenter', e => {
        if (!desktop.matches || e.pointerType !== 'mouse') return;
        clearTimeout(closeTimer);
        if (!isOpen(trigger)) { closeMenus(trigger); setMenu(trigger, true); hoverOpenedAt = performance.now(); }
      });
      item.addEventListener('pointerleave', e => {
        if (!desktop.matches || e.pointerType !== 'mouse') return;
        closeTimer = setTimeout(() => setMenu(trigger, false), MENU_CLOSE_DELAY);
      });
      item.addEventListener('focusout', e => {
        if (desktop.matches && !item.contains(e.relatedTarget)) setMenu(trigger, false);
      });
    });

    nav.addEventListener('click', e => {
      if (!e.target.closest('a[href^="#"]')) return;
      closeMenus();
      if (drawerOpen()) setDrawer(false);
    });
    document.addEventListener('click', e => { if (desktop.matches && !nav.contains(e.target)) closeMenus(); });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (drawerOpen()) { setDrawer(false, true); return; }
        const open = triggers.find(isOpen);
        if (open) { setMenu(open, false); open.focus(); }
        return;
      }
      // Keep Tab inside the drawer while it covers the page.
      if (e.key === 'Tab' && drawerOpen() && !desktop.matches) {
        const items = [toggle, ...$$('a, button', nav)].filter(el => el.getClientRects().length > 0);
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    onMediaChange(desktop, () => { setDrawer(false); closeMenus(); });
  }

  /* ---------- Hero line chart (canvas) ---------- */
  function initLineChart() {
    const canvas = $('[data-line-chart]');
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    const kpi = $('[data-kpi]');
    const delta = $('[data-kpi-delta]');
    const rootCss = getComputedStyle(document.documentElement);
    const cssVar = (name, fallback) => rootCss.getPropertyValue(name).trim() || fallback;
    const COLORS = {
      line: cssVar('--indigo', '#4F46E5'),
      prev: cssVar('--teal', '#0EA5A4'),
      label: cssVar('--muted', '#5B6170'),
      ink: cssVar('--ink', '#111827'),
      grid: 'rgba(17,24,39,.07)',
    };
    const FONT = getComputedStyle(document.body).fontFamily;
    const PAD = { t: 8, r: 8, b: 20, l: 36 };
    const rand = rng(42);

    // Eased upward trend with a weekly rhythm and some noise; the previous period sits about 9% lower.
    let step = 0;
    const sample = i => CHART_BASE + CHART_LIFT * Math.tanh(i / CHART_LIFT_EASE)
      + Math.sin((i / 7) * Math.PI * 2) * 2100 + (rand() - 0.5) * 1400;
    const cur = [];
    const prev = [];
    const push = () => { const v = sample(step++); cur.push(v); prev.push(v * (0.9 + rand() * 0.03) - 900); };
    for (let i = 0; i <= CHART_POINTS; i++) push();

    let w = 0, h = 0, dpr = 1;
    let lo = 0, hi = 0;
    let phase = 0, pulse = 0, hoverX = null;
    let running = false, raf = 0, tickStart = 0, inView = false;

    function updateKpi() {
      const last = arr => arr.slice(CHART_POINTS - 7, CHART_POINTS).reduce((s, v) => s + v, 0);
      if (kpi) kpi.textContent = fmt(cur[CHART_POINTS - 1]);
      if (delta) delta.textContent = '▲ ' + fmt1((last(cur) / last(prev) - 1) * 100) + '%';
    }

    function updateRange(snap) {
      let mn = Infinity, mx = -Infinity;
      for (let i = 0; i <= CHART_POINTS; i++) { mn = Math.min(mn, cur[i], prev[i]); mx = Math.max(mx, cur[i], prev[i]); }
      const pad = (mx - mn) * 0.15;
      if (snap || !hi) { lo = mn - pad; hi = mx + pad; }
      else { lo += (mn - pad - lo) * 0.06; hi += (mx + pad - hi) * 0.06; }
    }

    function trace(series, x, y) {
      ctx.beginPath();
      series.forEach((v, i) => (i ? ctx.lineTo(x(i), y(v)) : ctx.moveTo(x(i), y(v))));
    }

    function draw() {
      if (!w) return;
      updateRange(!running);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const cw = w - PAD.l - PAD.r;
      const ch = h - PAD.t - PAD.b;
      const gap = cw / (CHART_POINTS - 1);
      const x = i => PAD.l + (i - phase) * gap;
      const y = v => PAD.t + (1 - (v - lo) / (hi - lo)) * ch;

      ctx.font = `500 10px ${FONT}`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = COLORS.label;
      ctx.strokeStyle = COLORS.grid;
      ctx.lineWidth = 1;
      for (let g = 0; g <= 3; g++) {
        const gy = Math.round(PAD.t + (ch * g) / 3) + 0.5;
        ctx.beginPath(); ctx.moveTo(PAD.l, gy); ctx.lineTo(w - PAD.r, gy); ctx.stroke();
        ctx.textAlign = 'right';
        ctx.fillText(compact(hi - ((hi - lo) * g) / 3), PAD.l - 6, gy);
      }
      ctx.textBaseline = 'alphabetic';
      const axisY = h - 4;
      ctx.textAlign = 'left'; ctx.fillText(t('30 days ago'), PAD.l, axisY);
      ctx.textAlign = 'center'; ctx.fillText(t('15 days ago'), PAD.l + cw / 2, axisY);
      ctx.textAlign = 'right'; ctx.fillText(t('Today'), w - PAD.r, axisY);

      ctx.save();
      ctx.beginPath(); ctx.rect(PAD.l, 0, cw, h); ctx.clip();

      trace(prev, x, y);
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLORS.prev; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.setLineDash([]);

      trace(cur, x, y);
      ctx.lineTo(x(CHART_POINTS), PAD.t + ch);
      ctx.lineTo(x(0), PAD.t + ch);
      ctx.closePath();
      const area = ctx.createLinearGradient(0, PAD.t, 0, PAD.t + ch);
      area.addColorStop(0, hexA(COLORS.line, 0.24));
      area.addColorStop(1, hexA(COLORS.line, 0));
      ctx.fillStyle = area; ctx.fill();

      trace(cur, x, y);
      ctx.strokeStyle = COLORS.line; ctx.lineWidth = 2.25; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.restore();

      // The live head sits on the right edge, interpolated between the last two points.
      const headV = cur[CHART_POINTS - 1] + (cur[CHART_POINTS] - cur[CHART_POINTS - 1]) * phase;
      const hx = w - PAD.r, hy = y(headV);
      if (running) {
        ctx.beginPath(); ctx.arc(hx, hy, 4 + pulse * 9, 0, Math.PI * 2);
        ctx.fillStyle = hexA(COLORS.line, 0.28 * (1 - pulse)); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(hx, hy, 4, 0, Math.PI * 2);
      ctx.fillStyle = COLORS.line; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();

      if (hoverX !== null) drawHover(x, y, gap, ch);
    }

    function drawHover(x, y, gap, ch) {
      const i = clamp(Math.round((hoverX - PAD.l) / gap + phase), 0, CHART_POINTS);
      const px = x(i);
      if (px < PAD.l || px > w - PAD.r) return;
      ctx.strokeStyle = 'rgba(17,24,39,.18)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(Math.round(px) + 0.5, PAD.t); ctx.lineTo(Math.round(px) + 0.5, PAD.t + ch); ctx.stroke();
      [[prev[i], COLORS.prev], [cur[i], COLORS.line]].forEach(([v, c]) => {
        ctx.beginPath(); ctx.arc(px, y(v), 3.5, 0, Math.PI * 2);
        ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
      });
      const l1 = fill('{value} active users', { value: fmt(cur[i]) });
      const l2 = fill('{value} previous period', { value: fmt(prev[i]) });
      ctx.font = `700 11px ${FONT}`;
      const w1 = ctx.measureText(l1).width;
      ctx.font = `500 10.5px ${FONT}`;
      const bw = Math.max(w1, ctx.measureText(l2).width) + 20;
      const bh = 38;
      const bx = clamp(px + 10 + bw > w ? px - 10 - bw : px + 10, 0, Math.max(0, w - bw));
      const by = PAD.t + 2;
      ctx.fillStyle = COLORS.ink;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, bw, bh, 8); else ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#fff'; ctx.font = `700 11px ${FONT}`; ctx.fillText(l1, bx + 10, by + 16);
      ctx.fillStyle = '#C9CDD8'; ctx.font = `500 10.5px ${FONT}`; ctx.fillText(l2, bx + 10, by + 30);
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      phase = (now - tickStart) / CHART_TICK_MS;
      if (phase >= 1) {
        cur.shift(); prev.shift(); push(); updateKpi();
        tickStart = now; phase = 0;
      }
      pulse = (now % 1600) / 1600;
      draw();
    }

    function sync() {
      const should = inView && !document.hidden && !isReduced();
      if (should && !running) {
        running = true;
        tickStart = performance.now() - phase * CHART_TICK_MS;
        raf = requestAnimationFrame(frame);
      } else if (!should && running) {
        running = false;
        cancelAnimationFrame(raf);
        draw();
      }
    }

    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      draw();
    }

    canvas.addEventListener('pointermove', e => { hoverX = e.offsetX; if (!running) draw(); });
    canvas.addEventListener('pointerleave', () => { hoverX = null; if (!running) draw(); });

    updateKpi();
    onResize(canvas, resize);
    resize();
    observe(canvas, v => { inView = v; sync(); }, 0);
    visibilityListeners.push(sync);
    motionListeners.push(sync);
  }

  /* ---------- Hero funnel ---------- */
  function initFunnel() {
    const list = $('[data-funnel]');
    if (!list) return;
    const top = FUNNEL_STEPS[0][1];
    list.replaceChildren(...FUNNEL_STEPS.map(([name, count], i) => {
      const li = document.createElement('li');
      li.style.setProperty('--w', ((count / top) * 100).toFixed(1));
      li.style.setProperty('--i', i);
      const label = document.createElement('span');
      label.className = 'funnel__name';
      label.textContent = t(name);
      const value = document.createElement('span');
      value.className = 'funnel__val';
      value.textContent = i ? `${fmt(count)} · ${fmt1((count / FUNNEL_STEPS[i - 1][1]) * 100)}%` : fmt(count);
      const bar = document.createElement('span');
      bar.className = 'funnel__bar';
      bar.setAttribute('aria-hidden', 'true');
      bar.append(document.createElement('i'));
      li.append(label, value, bar);
      return li;
    }));
    const total = $('[data-funnel-total]');
    if (total) total.textContent = fill('{pct}% overall', { pct: fmt1((FUNNEL_STEPS[FUNNEL_STEPS.length - 1][1] / top) * 100) });

    if (isReduced()) return;
    list.classList.add('is-armed');
    const stop = observe(list, visible => { if (visible) { list.classList.add('is-in'); stop(); } }, 0.3);
  }

  /* ---------- Retention cohort grid: diagonal wave plus row and column highlight ---------- */
  function initCohort() {
    const table = $('[data-cohort]');
    if (!table) return;
    const headRow = table.tHead.rows[0];
    const body = table.tBodies[0];
    const readout = $('[data-cohort-readout]');
    const replay = $('[data-cohort-replay]');
    const weeks = COHORT_DATA[0].length;
    const DEFAULT_READOUT = 'Hover a cell or use the arrow keys to compare cohorts.';
    const cohortLabel = r => fill('{m} {d}', { m: t(MONTHS[COHORT_START[r][0]]), d: COHORT_START[r][1] });

    for (let c = 0; c < weeks; c++) {
      const th = document.createElement('th');
      th.scope = 'col';
      const abbr = document.createElement('abbr');
      abbr.title = fill('Week {n}', { n: c });
      abbr.textContent = fill('W{n}', { n: c });
      th.append(abbr);
      headRow.append(th);
    }

    COHORT_DATA.forEach((row, r) => {
      const tr = body.insertRow();
      const th = document.createElement('th');
      th.scope = 'row';
      th.textContent = cohortLabel(r);
      tr.append(th);
      for (let c = 0; c < weeks; c++) {
        const td = tr.insertCell();
        const cell = document.createElement('span');
        cell.className = 'c';
        if (c < row.length) {
          const v = row[c];
          td.dataset.r = r;
          td.dataset.c = c;
          td.tabIndex = r === 0 && c === 0 ? 0 : -1;
          cell.style.setProperty('--v', v);
          cell.style.setProperty('--i', r + c); // the wave delay index: one diagonal per step
          if (v >= DARK_CELL_FROM) cell.classList.add('is-dark');
          cell.textContent = v;
        } else {
          cell.classList.add('c--na');
        }
        td.append(cell);
      }
    });

    const cells = $$('td[data-r]', table);
    const colHeads = $$('thead th', table);
    const rowHeads = $$('tbody th', table);
    const cellAt = (r, c) => table.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
    let current = null;

    function highlight(td) {
      if (current === td) return;
      current = td;
      table.classList.toggle('is-hovering', !!td);
      const r = td ? +td.dataset.r : -1;
      const c = td ? +td.dataset.c : -1;
      for (const cell of cells) {
        cell.classList.toggle('is-row', +cell.dataset.r === r);
        cell.classList.toggle('is-col', +cell.dataset.c === c);
        cell.classList.toggle('is-cur', cell === td);
      }
      colHeads.forEach((th, i) => th.classList.toggle('is-hl', i - 1 === c));
      rowHeads.forEach((th, i) => th.classList.toggle('is-hl', i === r));
      if (!readout) return;
      if (!td) { readout.textContent = t(DEFAULT_READOUT); return; }
      const pct = COHORT_DATA[r][c];
      readout.textContent = fill('{cohort} cohort, week {week}: {pct}% still active, {users} of {size} users', {
        cohort: cohortLabel(r), week: c, pct, users: fmt((COHORT_SIZE[r] * pct) / 100), size: fmt(COHORT_SIZE[r]),
      });
    }

    table.addEventListener('pointerover', e => { const td = e.target.closest('td[data-r]'); if (td) highlight(td); });
    table.addEventListener('pointerleave', () => { if (!table.contains(document.activeElement)) highlight(null); });
    table.addEventListener('focusin', e => {
      const td = e.target.closest('td[data-r]');
      if (!td) return;
      cells.forEach(cell => { cell.tabIndex = cell === td ? 0 : -1; });
      highlight(td);
    });
    table.addEventListener('focusout', e => { if (!table.contains(e.relatedTarget)) highlight(null); });
    table.addEventListener('keydown', e => {
      const td = e.target.closest('td[data-r]');
      if (!td) return;
      let r = +td.dataset.r;
      let c = +td.dataset.c;
      switch (e.key) {
        case 'ArrowRight': c++; break;
        case 'ArrowLeft': c--; break;
        case 'ArrowDown': r++; break;
        case 'ArrowUp': r--; break;
        case 'Home': c = 0; break;
        case 'End': c = COHORT_DATA[r].length - 1; break;
        default: return;
      }
      e.preventDefault();
      r = clamp(r, 0, COHORT_DATA.length - 1);
      c = clamp(c, 0, COHORT_DATA[r].length - 1);
      const next = cellAt(r, c);
      if (next && next !== td) next.focus();
    });

    function play() {
      table.classList.remove('is-in');
      void table.offsetWidth; // restart the keyframes
      table.classList.add('is-in');
    }
    function setMotion(reduced) {
      table.classList.toggle('is-armed', !reduced);
      if (replay) replay.hidden = reduced;
    }

    setMotion(isReduced());
    if (!isReduced()) {
      const stop = observe(table, visible => { if (visible) { play(); stop(); } }, 0.35);
    }
    if (replay) replay.addEventListener('click', play);
    motionListeners.push(reduced => { setMotion(reduced); if (!reduced) play(); });
  }

  /* ---------- Feature tour tabs ---------- */
  function initTabs() {
    const root = $('[data-tabs]');
    if (!root) return;
    const list = $('[role="tablist"]', root);
    const tabs = $$('[role="tab"]', root);
    const indicator = $('[data-tabs-ind]', root);
    const selected = () => tabs.find(tab => tab.getAttribute('aria-selected') === 'true');

    function select(tab, focus) {
      tabs.forEach(item => {
        const on = item === tab;
        item.setAttribute('aria-selected', String(on));
        item.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(item.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      });
      if (focus) tab.focus();
      placeIndicator(indicator, tab);
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        const keys = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        select(tabs[keys[e.key]], true);
      });
    });

    const sync = () => placeIndicator(indicator, selected());
    onResize(list, sync);
    sync();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(sync);
    requestAnimationFrame(() => list.classList.add('is-ready'));
  }

  /* ---------- Event explorer ---------- */
  function initExplorer() {
    const root = $('[data-explorer]');
    if (!root) return;
    const input = $('[data-ex-input]', root);
    const list = $('[data-ex-list]', root);
    const empty = $('[data-ex-empty]', root);
    const meta = $('[data-ex-meta]', root);
    const status = $('[data-ex-status]', root);
    const liveBtn = $('[data-ex-live]', root);
    const liveLabel = $('[data-ex-live-label]', root);
    const stateLabel = $('[data-ex-state-label]', root);
    const typeBtns = $$('[data-ex-type]', root);
    const stat = name => $(`[data-ex-stat="${name}"]`, root);
    const stats = { match: stat('match'), users: stat('users'), errors: stat('errors') };

    const rand = rng(11);
    const totalWeight = EVENT_DEFS.reduce((s, d) => s + d.weight, 0);
    const users = Array.from({ length: STREAM_USERS }, () => 'u_' + (1000 + Math.floor(rand() * 9000)));
    const pick = arr => arr[Math.floor(rand() * arr.length)];
    const buffer = [];
    let seq = 0;
    let type = 'all';
    let live = !isReduced();
    let inView = false;
    let timer = 0;
    let announceTimer = 0;

    function makeEvent(at) {
      let roll = rand() * totalWeight;
      let def = EVENT_DEFS[0];
      for (const d of EVENT_DEFS) { roll -= d.weight; if (roll <= 0) { def = d; break; } }
      const name = t(def.name);
      const user = pick(users);
      const prop = pick(def.props);
      const platform = def.type === 'error' && def.name !== 'Payment failed' ? 'API' : pick(PLATFORMS);
      return { id: ++seq, at, name, type: def.type, user, prop, platform, hay: fold([name, user, prop, platform, t(EVENT_TYPE_LABEL[def.type])].join(' ')) };
    }

    const start = Date.now();
    let back = 0;
    for (let i = 0; i < STREAM_SEED; i++) { buffer.push(makeEvent(start - back)); back += 2500 + rand() * 4500; }

    const ago = ms => {
      const s = Math.max(0, Math.round(ms / 1000));
      if (s < 5) return t('now');
      if (s < 60) return fill('{n}s ago', { n: s });
      return fill('{n}m ago', { n: Math.floor(s / 60) });
    };

    // Writes text into el, wrapping every match of the search terms in <mark>. Matching ignores case and accents.
    function writeHighlighted(el, text, terms) {
      const folded = fold(text);
      if (!terms.length || folded.length !== text.length) { el.textContent = text; return; }
      const marked = new Array(text.length).fill(false);
      for (const term of terms) {
        for (let i = folded.indexOf(term); i !== -1; i = folded.indexOf(term, i + term.length)) {
          for (let k = i; k < i + term.length; k++) marked[k] = true;
        }
      }
      let run = '';
      let on = false;
      const flush = () => {
        if (!run) return;
        if (on) { const m = document.createElement('mark'); m.textContent = run; el.append(m); }
        else el.append(run);
        run = '';
      };
      for (let k = 0; k < text.length; k++) {
        if (marked[k] !== on) { flush(); on = marked[k]; }
        run += text[k];
      }
      flush();
    }

    function span(cls) { const s = document.createElement('span'); s.className = cls; return s; }

    function buildRow(ev, terms, fresh, now) {
      const li = document.createElement('li');
      li.className = fresh ? 'ex__row is-new' : 'ex__row';
      li.dataset.type = ev.type;
      const time = document.createElement('time');
      time.className = 'ex__time';
      time.dateTime = new Date(ev.at).toISOString();
      time.textContent = ago(now - ev.at);
      const name = span('ex__name');
      const nameText = span('ex__name-txt');
      writeHighlighted(nameText, ev.name, terms);
      name.append(nameText);
      const user = span('ex__user');
      writeHighlighted(user, ev.user, terms);
      const prop = span('ex__prop');
      writeHighlighted(prop, ev.prop, terms);
      const plat = span('ex__plat');
      writeHighlighted(plat, ev.platform, terms);
      li.append(time, name, user, prop, plat);
      return li;
    }

    let lastCount = 0;
    function render(freshId) {
      const terms = fold(input.value).trim().split(/\s+/).filter(Boolean);
      const matches = buffer.filter(ev => (type === 'all' || ev.type === type) && terms.every(term => ev.hay.includes(term)));
      const now = Date.now();
      list.replaceChildren(...matches.slice(0, STREAM_VISIBLE).map(ev => buildRow(ev, terms, ev.id === freshId && !isReduced(), now)));
      list.hidden = matches.length === 0;
      empty.hidden = matches.length > 0;
      stats.match.textContent = fmt(matches.length);
      stats.users.textContent = fmt(new Set(matches.map(ev => ev.user)).size);
      stats.errors.textContent = fmt(matches.filter(ev => ev.type === 'error').length);
      meta.textContent = fill('Showing {shown} of {total} matching events', { shown: Math.min(STREAM_VISIBLE, matches.length), total: fmt(matches.length) });
      lastCount = matches.length;
    }

    function announce() {
      clearTimeout(announceTimer);
      announceTimer = setTimeout(() => {
        status.textContent = lastCount === 1 ? t('1 matching event') : fill('{n} matching events', { n: fmt(lastCount) });
      }, ANNOUNCE_DELAY);
    }

    function tick() {
      buffer.unshift(makeEvent(Date.now()));
      if (buffer.length > STREAM_BUFFER) buffer.length = STREAM_BUFFER;
      render(buffer[0].id);
    }

    function sync() {
      const should = live && inView && !document.hidden;
      if (should && !timer) timer = setInterval(tick, STREAM_TICK_MS);
      else if (!should && timer) { clearInterval(timer); timer = 0; }
    }

    function setLive(on) {
      live = on;
      root.dataset.live = String(on);
      liveLabel.textContent = t(on ? 'Pause' : 'Resume');
      stateLabel.textContent = t(on ? 'Live' : 'Paused');
      sync();
    }

    input.addEventListener('input', () => { render(); announce(); });
    input.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || !input.value) return;
      e.stopPropagation();
      input.value = '';
      render(); announce();
    });
    typeBtns.forEach(btn => btn.addEventListener('click', () => {
      type = btn.dataset.exType;
      typeBtns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      render(); announce();
    }));
    $$('[data-ex-suggest]', root).forEach(btn => btn.addEventListener('click', () => {
      input.value = btn.textContent.trim();
      render(); announce();
      input.focus();
    }));
    const clear = $('[data-ex-clear]', root);
    if (clear) clear.addEventListener('click', () => { input.value = ''; render(); announce(); input.focus(); });
    liveBtn.addEventListener('click', () => setLive(!live));

    // Press / anywhere on the page to jump into the search box.
    document.addEventListener('keydown', e => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      input.focus();
    });

    observe(root, v => { inView = v; sync(); }, 0.1);
    visibilityListeners.push(sync);
    motionListeners.push(reduced => { if (reduced) setLive(false); });
    setLive(live);
    render();
  }

  /* ---------- Integrations filter ---------- */
  function initIntegrations() {
    const root = $('[data-integ]');
    if (!root) return;
    const buttons = $$('[data-integ-filter]', root);
    const items = $$('[data-cat]', root);
    const count = $('[data-integ-count]', root);
    function apply(cat) {
      let shown = 0;
      items.forEach(item => {
        const show = cat === 'all' || item.dataset.cat === cat;
        item.hidden = !show;
        if (show) { item.style.setProperty('--i', shown); shown++; } // stagger index for tiles that come back in
      });
      buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.integFilter === cat)));
      if (count) count.textContent = fill('{n} integrations', { n: shown });
    }
    buttons.forEach(btn => btn.addEventListener('click', () => apply(btn.dataset.integFilter)));
    apply('all');
  }

  /* ---------- Pricing billing toggle ---------- */
  function initPricing() {
    const root = $('[data-pricing]');
    if (!root) return;
    const group = $('.billing', root);
    const buttons = $$('[data-billing]', root);
    const thumb = $('[data-billing-thumb]', root);
    const prices = $$('[data-price]', root);
    const notes = $$('[data-price-note]', root);
    const NOTE = { monthly: 'per month, billed monthly', annual: 'per month, billed annually' };
    let period = 'monthly';

    function set(next, animate) {
      period = next;
      buttons.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.billing === next)));
      placeIndicator(thumb, buttons.find(btn => btn.dataset.billing === next));
      prices.forEach(el => {
        el.textContent = fmt(Number(el.dataset[next]));
        if (animate && !isReduced()) { el.classList.remove('is-swap'); void el.offsetWidth; el.classList.add('is-swap'); }
      });
      notes.forEach(el => { el.textContent = t(NOTE[next]); });
    }

    buttons.forEach(btn => btn.addEventListener('click', () => { if (btn.dataset.billing !== period) set(btn.dataset.billing, true); }));
    onResize(group, () => placeIndicator(thumb, buttons.find(btn => btn.dataset.billing === period)));
    set(period, false);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => set(period, false));
    requestAnimationFrame(() => group.classList.add('is-ready'));
  }

  /* ---------- Newsletter ---------- */
  function initNewsletter() {
    const form = $('[data-newsletter]');
    if (!form) return;
    const input = $('input[type="email"]', form);
    const status = $('[data-newsletter-status]', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      const ok = input.value.trim() !== '' && input.checkValidity();
      status.textContent = t(ok ? 'Thanks. Check your inbox to confirm.' : 'Enter a valid email address.');
      status.dataset.state = ok ? 'ok' : 'error';
      input.setAttribute('aria-invalid', String(!ok));
      if (ok) form.reset(); else input.focus();
    });
  }

  initHeader();
  initNav();
  initLineChart();
  initFunnel();
  initCohort();
  initTabs();
  initExplorer();
  initIntegrations();
  initPricing();
  initNewsletter();
})();
