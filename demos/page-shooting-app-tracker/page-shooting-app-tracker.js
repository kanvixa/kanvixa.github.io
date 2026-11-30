'use strict';

/* Arcwyn sales page: live hero shot tracker, range charts, drill carousel, reviews filter,
   billing toggle, FAQ accordion, mobile menu, sticky trial bar and the signup form. */
(() => {
  /* ---------- Options ---------- */
  const SHOT_INTERVAL = 1000;      // ms between live shots in the hero
  const FIRST_SHOT_DELAY = 450;    // ms before the first live shot
  const FLIGHT_MS = 620;           // one arc, from the shooter's dot to the rim
  const ARC_FADE_MS = 560;         // a landed arc is removed after this
  const ARC_BOW = 0.34;            // arc height as a share of shot distance
  const ARC_BOW_MAX = 52;          // cap on arc height, court units
  const ARC_MIN_Y = -6;            // control point limit so arcs stay below the stats card
  const BALL_R = 3.4;
  const BALL_LIFT = 2.6;           // extra ball radius at the top of the arc
  const SEED_SHOTS = 14;           // shots already plotted at load
  const SEED_SHOTS_REDUCED = 24;   // static session shown with reduced motion
  const SESSION_SHOTS = 40;        // the session is saved and cleared after this many shots
  const SAVE_PAUSE_MS = 1800;
  const RECENT_COUNT = 10;
  const RNG_SEED = 2026;           // the seeded generator keeps the first frame identical on every load
  const LINE_DRAW_MS = 900;
  const SMOOTHING = 0.18;          // curve tension of the FG% line
  // FG% -> color. The stop positions are mirrored by .heat__bar in the stylesheet.
  const HEAT_STOPS = [[30, [255, 77, 109]], [42, [255, 107, 44]], [52, [255, 201, 77]], [62, [32, 227, 178]]];
  const SUBMIT_DELAY = 700;
  // A block is revealed as soon as its top edge passes this line, so tall blocks never sit blank in view.
  const REVEAL_ROOT_MARGIN = '0px 0px -6% 0px';

  /* ---------- Shared helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const LOCALE = () => (window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US');
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const fmtNum = (n, d = 0) => n.toLocaleString(LOCALE(), { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (m, a) => (a ? (m / a) * 100 : 0);
  const fmtPct = (v, d = 0) => `${fmtNum(v, d)}%`;
  const svgEl = (tag, attrs, parent) => {
    const n = document.createElementNS(SVG_NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reducedMotion = !!(motionQuery && motionQuery.matches);
  const motionSubscribers = [];
  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', e => { reducedMotion = e.matches; motionSubscribers.forEach(fn => fn()); });
  }

  /* ---------- Court geometry (300 x 282 units, rim at the top) ---------- */
  const COURT = { width: 300, rimX: 150, rimY: 31.5, arcR: 142.5, cornerX: 18, cornerY: 85.2, paintX0: 102, paintX1: 198, paintY: 114, wingLeftDeg: 112, wingRightDeg: 68 };
  const ZONES = [
    { id: 'paint',  name: 'Paint',           three: false, make: 0.62, weight: 0.24 },
    { id: 'midL',   name: 'Left mid-range',  three: false, make: 0.45, weight: 0.13 },
    { id: 'midR',   name: 'Right mid-range', three: false, make: 0.48, weight: 0.13 },
    { id: 'threeL', name: 'Left 3',          three: true,  make: 0.36, weight: 0.17 },
    { id: 'threeT', name: 'Top 3',           three: true,  make: 0.39, weight: 0.16 },
    { id: 'threeR', name: 'Right 3',         three: true,  make: 0.41, weight: 0.17 },
  ];
  const ZONE_BY_ID = Object.fromEntries(ZONES.map(z => [z.id, z]));

  function classify(x, y) {
    const dx = x - COURT.rimX, dy = y - COURT.rimY;
    const three = y < COURT.cornerY ? (x < COURT.cornerX || x > COURT.width - COURT.cornerX) : Math.hypot(dx, dy) > COURT.arcR;
    if (!three) {
      if (x >= COURT.paintX0 && x <= COURT.paintX1 && y <= COURT.paintY) return 'paint';
      return x < COURT.rimX ? 'midL' : 'midR';
    }
    if (y < COURT.cornerY) return x < COURT.rimX ? 'threeL' : 'threeR';
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
    return deg > COURT.wingLeftDeg ? 'threeL' : deg < COURT.wingRightDeg ? 'threeR' : 'threeT';
  }

  function mulberry32(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const easeInOutSine = p => -(Math.cos(Math.PI * p) - 1) / 2;

  /* ======================================================================
     Hero: live shot tracker inside the SVG phone
     ====================================================================== */
  function initHeroTracker() {
    const svg = $('#phone-svg');
    if (!svg) return;
    const ui = {
      pct: $('#ph-pct'), makes: $('#ph-makes'), three: $('#ph-three'), streak: $('#ph-streak'),
      last: $('#ph-last'), hot: $('#ph-hot'), hotSub: $('#ph-hot-sub'), arc: $('#ph-arc'), rel: $('#ph-rel'),
      rim: $('#ph-rim'), dots: $('#ph-dots'), flights: $('#ph-flights'), chips: $('#ph-chips'), toast: $('#ph-toast'),
      btn: $('#sim-btn'), btnLabel: $('#sim-btn-label'),
    };
    const rand = mulberry32(RNG_SEED);
    const chips = Array.from({ length: RECENT_COUNT }, (_, i) => svgEl('circle', { cx: i * 28, cy: 0, r: 8, class: 'chip' }, ui.chips));

    let shots = [];
    let flights = [];
    let raf = 0, running = false, userPaused = false, inView = true;
    let lastSpawn = 0, pausedAt = 0, saving = false, savingAt = 0;

    function pickZone() {
      const r = rand();
      let acc = 0;
      for (const z of ZONES) { acc += z.weight; if (r <= acc) return z; }
      return ZONES[0];
    }

    // Rejection sampling inside the zone, kept a few units off the lines so dots read clearly.
    function samplePoint(zone) {
      for (let i = 0; i < 400; i++) {
        const x = 8 + rand() * 284, y = 6 + rand() * 224;
        const d = Math.hypot(x - COURT.rimX, y - COURT.rimY);
        if (d < 18 || classify(x, y) !== zone.id) continue;
        if (zone.three) {
          if (d > COURT.arcR + 46) continue;
          if (y >= COURT.cornerY && d < COURT.arcR + 7) continue;
          if (y < COURT.cornerY && x > COURT.cornerX - 4 && x < COURT.width - COURT.cornerX + 4) continue;
        } else if (d > COURT.arcR - 7) continue;
        return { x, y };
      }
      return { x: COURT.rimX, y: COURT.rimY + 40 };
    }

    function makeShot() {
      const zone = pickZone();
      const p = samplePoint(zone);
      return { x: p.x, y: p.y, zone: zone.id, made: rand() < zone.make, arc: 42 + rand() * 10, release: 0.38 + rand() * 0.16 };
    }

    function renderDot(shot, animate) {
      const g = svgEl('g', { transform: `translate(${shot.x.toFixed(1)} ${shot.y.toFixed(1)})` }, ui.dots);
      const pop = animate ? ' pop' : '';
      if (shot.made) svgEl('circle', { r: 4.6, class: `dot-make${pop}` }, g);
      else svgEl('path', { d: 'M-3.6 -3.6L3.6 3.6M3.6 -3.6L-3.6 3.6', class: `dot-miss${pop}` }, g);
    }

    function updateStats(latest) {
      const att = shots.length;
      const makes = shots.filter(s => s.made).length;
      ui.pct.textContent = fmtPct(pct(makes, att));
      ui.makes.textContent = `${makes}/${att}`;
      const threes = shots.filter(s => ZONE_BY_ID[s.zone].three);
      ui.three.textContent = `3PT ${fmtPct(pct(threes.filter(s => s.made).length, threes.length))}`;
      let streak = 0;
      for (let i = shots.length - 1; i >= 0 && shots[i].made; i--) streak++;
      ui.streak.textContent = String(streak);

      let best = null;
      for (const z of ZONES) {
        const zs = shots.filter(s => s.zone === z.id);
        if (zs.length < 3) continue;
        const m = zs.filter(s => s.made).length;
        const p = pct(m, zs.length);
        if (!best || p > best.p) best = { z, p, m, a: zs.length };
      }
      ui.hot.textContent = best ? T(best.z.name) : T('Warming up');
      ui.hotSub.textContent = best ? `${fmtPct(best.p)} · ${best.m}/${best.a}` : T('3 shots per zone');

      const recent = shots.slice(-RECENT_COUNT);
      chips.forEach((c, i) => {
        const s = recent[i];
        c.setAttribute('class', `chip${s ? (s.made ? ' is-make' : ' is-miss') : ''}`);
      });

      if (latest) {
        ui.last.textContent = `${T(ZONE_BY_ID[latest.zone].name)} · ${T(latest.made ? 'Make' : 'Miss')}`;
        ui.arc.textContent = `${Math.round(latest.arc)}°`;
        ui.rel.textContent = `${fmtNum(latest.release, 2)}s`;
      } else {
        ui.last.textContent = T('Warming up');
      }
    }

    function addShot(shot, animate) {
      shots.push(shot);
      renderDot(shot, animate);
      updateStats(shot);
    }

    function clearSession() {
      shots = [];
      ui.dots.textContent = '';
      updateStats(null);
    }

    function seed(count) {
      for (let i = 0; i < count; i++) addShot(makeShot(), false);
    }

    // Quadratic curve from the shooter to the rim, bowed sideways so it reads as a lob seen from above.
    function arcPath(s) {
      const ex = COURT.rimX, ey = COURT.rimY;
      const dx = ex - s.x, dy = ey - s.y;
      const len = Math.hypot(dx, dy) || 1;
      let px = -dy / len, py = dx / len;
      if (py > 0 || (py === 0 && px < 0)) { px = -px; py = -py; }
      const bow = Math.min(ARC_BOW_MAX, len * ARC_BOW);
      const cx = (s.x + ex) / 2 + px * bow;
      const cy = Math.max(ARC_MIN_Y, (s.y + ey) / 2 + py * bow);
      return `M${s.x.toFixed(1)} ${s.y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${ex} ${ey}`;
    }

    function launch(now) {
      const shot = makeShot();
      const g = svgEl('g', { class: 'flight' }, ui.flights);
      svgEl('circle', { cx: shot.x.toFixed(1), cy: shot.y.toFixed(1), r: 6, class: 'shooter' }, g);
      const path = svgEl('path', { d: arcPath(shot), class: 'arc' }, g);
      const len = path.getTotalLength();
      path.style.strokeDasharray = `${len}px ${len}px`;
      path.style.strokeDashoffset = `${len}px`;
      const ball = svgEl('circle', { cx: shot.x.toFixed(1), cy: shot.y.toFixed(1), r: BALL_R, class: 'ball' }, g);
      flights.push({ shot, g, path, ball, len, start: now, landedAt: 0 });
    }

    function flashRim(made) {
      ui.rim.classList.remove('flash-make', 'flash-miss');
      ui.rim.getBoundingClientRect(); // restarts the CSS animation
      ui.rim.classList.add(made ? 'flash-make' : 'flash-miss');
    }

    function land(f, now) {
      f.landedAt = now;
      f.g.classList.add(f.shot.made ? 'is-make' : 'is-miss', 'is-done');
      flashRim(f.shot.made);
      addShot(f.shot, true);
      if (shots.length >= SESSION_SHOTS) {
        saving = true;
        savingAt = now;
        ui.toast.classList.add('is-on');
      }
    }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      if (saving) {
        if (now - savingAt >= SAVE_PAUSE_MS) {
          saving = false;
          ui.toast.classList.remove('is-on');
          clearSession();
          lastSpawn = now;
        }
      } else if (now - lastSpawn >= SHOT_INTERVAL) {
        lastSpawn = now;
        launch(now);
      }
      for (let i = flights.length - 1; i >= 0; i--) {
        const f = flights[i];
        if (!f.landedAt) {
          const p = Math.min(1, (now - f.start) / FLIGHT_MS);
          const e = easeInOutSine(p);
          const at = f.len * e;
          const pt = f.path.getPointAtLength(at);
          f.ball.setAttribute('cx', pt.x.toFixed(1));
          f.ball.setAttribute('cy', pt.y.toFixed(1));
          f.ball.setAttribute('r', (BALL_R + BALL_LIFT * Math.sin(Math.PI * e)).toFixed(2));
          f.path.style.strokeDashoffset = `${(f.len - at).toFixed(2)}px`;
          if (p >= 1) land(f, now);
        } else if (now - f.landedAt >= ARC_FADE_MS) {
          f.g.remove();
          flights.splice(i, 1);
        }
      }
    }

    function updateButton() {
      if (reducedMotion) {
        ui.btnLabel.textContent = T('Simulate a shot');
        ui.btn.dataset.state = 'manual';
      } else {
        ui.btnLabel.textContent = T(userPaused ? 'Resume live demo' : 'Pause live demo');
        ui.btn.dataset.state = userPaused ? 'paused' : 'live';
      }
    }

    const shouldRun = () => !reducedMotion && !userPaused && inView && !document.hidden;

    function stop() {
      if (!running) return;
      running = false;
      cancelAnimationFrame(raf);
      raf = 0;
      pausedAt = performance.now();
    }

    function sync() {
      if (shouldRun() && !running) {
        running = true;
        const now = performance.now();
        if (pausedAt) {
          // Shift every timestamp by the pause so flights resume where they stopped.
          const gap = now - pausedAt;
          flights.forEach(f => { f.start += gap; if (f.landedAt) f.landedAt += gap; });
          lastSpawn += gap;
          if (saving) savingAt += gap;
          pausedAt = 0;
        }
        raf = requestAnimationFrame(frame);
      } else if (!shouldRun()) {
        stop();
      }
      updateButton();
    }

    function resetForMode() {
      stop();
      flights.forEach(f => f.g.remove());
      flights = [];
      saving = false;
      ui.toast.classList.remove('is-on');
      clearSession();
      seed(reducedMotion ? SEED_SHOTS_REDUCED : SEED_SHOTS);
      lastSpawn = performance.now() - SHOT_INTERVAL + FIRST_SHOT_DELAY;
      pausedAt = 0;
    }

    ui.btn.addEventListener('click', () => {
      if (reducedMotion) {
        if (shots.length >= SESSION_SHOTS) clearSession();
        addShot(makeShot(), false);
      } else {
        userPaused = !userPaused;
        sync();
      }
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: 0.05 }).observe(svg);
    }
    document.addEventListener('visibilitychange', sync);
    motionSubscribers.push(() => { resetForMode(); sync(); });

    resetForMode();
    sync();
  }

  /* ======================================================================
     Tracking section: range tabs, FG% line chart, zone breakdown
     ====================================================================== */
  const RANGES = {
    session: {
      caption: 'FG% per 10-shot block', kind: 'block',
      labels: ['1–10', '11–20', '21–30', '31–40', '41–50', '51–60', '61–70', '71–80'],
      fg: [40, 50, 60, 50, 70, 40, 60, 50],
      zones: { paint: [12, 18], midL: [5, 10], midR: [7, 12], threeL: [5, 14], threeT: [5, 12], threeR: [8, 14] },
    },
    week: {
      caption: 'Daily FG%', kind: 'weekday',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      fg: [42, 44, 47, 45, 48, 46, 49],
      zones: { paint: [101, 160], midL: [43, 98], midR: [55, 112], threeL: [48, 140], threeT: [41, 110], threeR: [50, 122] },
    },
    month: {
      caption: 'FG% every 3 days', kind: 'day',
      labels: ['3', '6', '9', '12', '15', '18', '21', '24', '27', '30'],
      fg: [38, 40, 41, 43, 42, 45, 44, 47, 48, 50],
      zones: { paint: [372, 610], midL: [160, 380], midR: [181, 402], threeL: [167, 520], threeT: [146, 430], threeR: [170, 470] },
    },
  };
  // w and h match the initial viewBox of #line-chart. The width stays fixed; the height follows the chart box
  // (clamped to minH..maxH) so the chart fills its panel at any size.
  const LINE = { w: 640, h: 380, minH: 300, maxH: 640, padL: 44, padR: 22, padT: 22, padB: 42, min: 25, max: 75, ticks: [30, 40, 50, 60, 70] };
  const MIN_BEST_ATTEMPTS = 10;

  function axisLabel(r, i) {
    if (r.kind === 'weekday') return T(r.labels[i]);
    if (r.kind === 'day') return `${T('Day')} ${r.labels[i]}`;
    return r.labels[i];
  }
  const pointTitle = (r, i) => (r.kind === 'block' ? `${T('Shots')} ${r.labels[i]}` : axisLabel(r, i));

  function heatColor(p) {
    const s = HEAT_STOPS;
    if (p <= s[0][0]) return `rgb(${s[0][1].join(',')})`;
    for (let i = 0; i < s.length - 1; i++) {
      const [p0, c0] = s[i], [p1, c1] = s[i + 1];
      if (p <= p1) {
        const t = (p - p0) / (p1 - p0);
        return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * t)).join(',')})`;
      }
    }
    return `rgb(${s[s.length - 1][1].join(',')})`;
  }

  function smoothPath(pts) {
    const f = n => n.toFixed(1);
    let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      const c1x = p1[0] + (p2[0] - p0[0]) * SMOOTHING, c1y = p1[1] + (p2[1] - p0[1]) * SMOOTHING;
      const c2x = p2[0] - (p3[0] - p1[0]) * SMOOTHING, c2y = p2[1] - (p3[1] - p1[1]) * SMOOTHING;
      d += `C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2[0])} ${f(p2[1])}`;
    }
    return d;
  }

  // Scale and letterbox offsets of an SVG drawn with the default preserveAspectRatio (xMidYMid meet).
  function svgFit(svg, vbW, vbH) {
    const r = svg.getBoundingClientRect();
    const k = Math.min(r.width / vbW, r.height / vbH) || 1;
    return { r, k, ox: (r.width - vbW * k) / 2, oy: (r.height - vbH * k) / 2 };
  }

  // Positions a tooltip over an SVG coordinate, clamped inside its wrapper.
  function placeTip(tip, wrap, svg, vbW, vbH, x, y) {
    const { r, k, ox, oy } = svgFit(svg, vbW, vbH);
    const wr = wrap.getBoundingClientRect();
    const px = r.left - wr.left + ox + x * k;
    const py = r.top - wr.top + oy + y * k;
    const half = tip.offsetWidth / 2;
    tip.style.left = `${Math.max(half + 4, Math.min(wrap.clientWidth - half - 4, px))}px`;
    tip.style.top = `${py}px`;
    tip.classList.add('is-on');
  }
  function fillTip(tip, strong, sub) {
    const a = document.createElement('strong');
    a.textContent = strong;
    const b = document.createElement('span');
    b.textContent = sub;
    tip.replaceChildren(a, b);
  }

  function initTracker() {
    const svg = $('#line-chart'), panel = $('#tracker-panel');
    if (!svg || !panel) return;
    const tabs = $$('[role="tab"][data-range]');
    const lineWrap = $('#line-wrap'), lineTip = $('#line-tip'), lineCap = $('#line-cap');
    const zoneWrap = $('#zone-wrap'), zoneTip = $('#zone-tip'), zoneSvg = $('.zone-svg', zoneWrap), zoneList = $('#zone-list');
    const zonePaths = $$('.zone[data-zone]', zoneWrap);
    const zoneLabels = Object.fromEntries($$('.zone-pct[data-for]', zoneWrap).map(t => [t.dataset.for, t]));
    const insight = { peak: $('#in-peak'), peakAt: $('#in-peak-at'), low: $('#in-low'), lowAt: $('#in-low-at'), swing: $('#in-swing') };
    const plotW = LINE.w - LINE.padL - LINE.padR;
    let H = LINE.h;
    const plotH = () => H - LINE.padT - LINE.padB;
    const yOf = v => LINE.padT + (1 - (v - LINE.min) / (LINE.max - LINE.min)) * plotH();

    // Chart layers, created once
    const defs = svgEl('defs', {}, svg);
    const grad = svgEl('linearGradient', { id: 'line-area', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
    svgEl('stop', { offset: 0, 'stop-color': '#FF6B2C', 'stop-opacity': 0.34 }, grad);
    svgEl('stop', { offset: 1, 'stop-color': '#FF6B2C', 'stop-opacity': 0 }, grad);
    const gridG = svgEl('g', { class: 'grid' }, svg);
    const yAxis = svgEl('g', { class: 'axis' }, svg);
    const xAxis = svgEl('g', { class: 'axis' }, svg);
    const area = svgEl('path', { class: 'area' }, svg);
    const avgLine = svgEl('line', { class: 'avg' }, svg);
    const line = svgEl('path', { class: 'line' }, svg);
    const guide = svgEl('line', { class: 'guide' }, svg);
    const hit = svgEl('rect', { class: 'hit', x: LINE.padL, y: LINE.padT, width: plotW }, svg);
    const pointsG = svgEl('g', {}, svg);

    // Everything that depends on the chart height: viewBox, grid, y axis, guide and hover area.
    function layoutFrame() {
      svg.setAttribute('viewBox', `0 0 ${LINE.w} ${H}`);
      gridG.textContent = '';
      yAxis.textContent = '';
      LINE.ticks.forEach(t => {
        svgEl('line', { x1: LINE.padL, x2: LINE.w - LINE.padR, y1: yOf(t), y2: yOf(t) }, gridG);
        const lbl = svgEl('text', { x: LINE.padL - 10, y: yOf(t) + 4, 'text-anchor': 'end' }, yAxis);
        lbl.textContent = `${t}%`;
      });
      guide.setAttribute('y1', LINE.padT);
      guide.setAttribute('y2', H - LINE.padB);
      hit.setAttribute('height', plotH());
    }

    let current = 'session';
    let pts = [];
    let pointEls = [];

    function hideLineTip() {
      lineTip.classList.remove('is-on');
      guide.classList.remove('is-on');
      pointEls.forEach(c => c.classList.remove('is-active'));
    }
    function showLineTip(i) {
      const r = RANGES[current];
      const [px, py] = pts[i];
      pointEls.forEach((c, j) => c.classList.toggle('is-active', j === i));
      guide.setAttribute('x1', px);
      guide.setAttribute('x2', px);
      guide.classList.add('is-on');
      fillTip(lineTip, `${fmtPct(r.fg[i])} ${T('FG')}`, pointTitle(r, i));
      placeTip(lineTip, lineWrap, svg, LINE.w, H, px, py);
    }

    hit.addEventListener('pointermove', e => {
      if (!pts.length) return;
      const { r, k, ox } = svgFit(svg, LINE.w, H);
      const sx = (e.clientX - r.left - ox) / k;
      const step = plotW / (pts.length - 1);
      showLineTip(Math.max(0, Math.min(pts.length - 1, Math.round((sx - LINE.padL) / step))));
    });
    hit.addEventListener('pointerleave', hideLineTip);

    function renderLine(r, animate) {
      [line, area].forEach(el => { if (typeof el.getAnimations === 'function') el.getAnimations().forEach(a => a.cancel()); });
      const n = r.fg.length;
      pts = r.fg.map((v, i) => [LINE.padL + (i * plotW) / (n - 1), yOf(v)]);
      const d = smoothPath(pts);
      line.setAttribute('d', d);
      const base = H - LINE.padB;
      area.setAttribute('d', `${d}L${pts[n - 1][0]} ${base}L${pts[0][0]} ${base}Z`);
      const avgY = yOf(r.fg.reduce((a, b) => a + b, 0) / n);
      avgLine.setAttribute('x1', LINE.padL); avgLine.setAttribute('x2', LINE.w - LINE.padR);
      avgLine.setAttribute('y1', avgY); avgLine.setAttribute('y2', avgY);

      xAxis.textContent = '';
      pts.forEach((p, i) => {
        const t = svgEl('text', { x: p[0], y: H - 14, 'text-anchor': 'middle' }, xAxis);
        t.textContent = axisLabel(r, i);
      });

      pointsG.textContent = '';
      pointEls = pts.map((p, i) => {
        const c = svgEl('circle', { class: 'pt', cx: p[0], cy: p[1], r: 5, tabindex: 0, role: 'img', 'aria-label': `${pointTitle(r, i)}: ${fmtPct(r.fg[i])} ${T('FG')}` }, pointsG);
        c.addEventListener('pointerenter', () => showLineTip(i));
        c.addEventListener('pointerleave', hideLineTip);
        c.addEventListener('focus', () => showLineTip(i));
        c.addEventListener('blur', hideLineTip);
        return c;
      });

      if (animate && !reducedMotion && typeof line.animate === 'function') {
        const len = line.getTotalLength();
        line.style.strokeDasharray = `${len}px`;
        line.animate([{ strokeDashoffset: `${len}px` }, { strokeDashoffset: '0px' }], { duration: LINE_DRAW_MS, easing: 'cubic-bezier(.16,1,.3,1)' });
        area.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LINE_DRAW_MS, easing: 'ease-out' });
      } else {
        line.style.strokeDasharray = '';
      }
    }

    // Peak, low point and swing of the FG% line for the selected range.
    function renderInsights(r) {
      if (!insight.peak) return;
      const hi = Math.max(...r.fg), lo = Math.min(...r.fg);
      insight.peak.textContent = fmtPct(hi);
      insight.peakAt.textContent = pointTitle(r, r.fg.indexOf(hi));
      insight.low.textContent = fmtPct(lo);
      insight.lowAt.textContent = pointTitle(r, r.fg.indexOf(lo));
      insight.swing.textContent = `${fmtNum(hi - lo)} ${T('pts')}`;
    }

    function renderZones(r) {
      zonePaths.forEach(path => {
        const id = path.dataset.zone;
        const [m, a] = r.zones[id];
        const p = pct(m, a);
        path.style.fill = heatColor(p);
        path.setAttribute('aria-label', `${T(ZONE_BY_ID[id].name)}: ${fmtPct(p)}, ${fmtNum(m)} ${T('of')} ${fmtNum(a)}`);
        if (zoneLabels[id]) zoneLabels[id].textContent = fmtPct(p);
      });
      zoneList.textContent = '';
      ZONES.forEach(z => {
        const [m, a] = r.zones[z.id];
        const p = pct(m, a);
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.className = 'zlist__name';
        name.textContent = T(z.name);
        const bar = document.createElement('span');
        bar.className = 'zlist__bar';
        const fill = document.createElement('i');
        fill.style.setProperty('--w', `${p.toFixed(1)}%`);
        fill.style.setProperty('--c', heatColor(p));
        bar.appendChild(fill);
        const val = document.createElement('span');
        val.className = 'zlist__val';
        val.textContent = fmtPct(p);
        const small = document.createElement('small');
        small.textContent = `${fmtNum(m)}/${fmtNum(a)}`;
        val.appendChild(small);
        li.append(name, bar, val);
        zoneList.appendChild(li);
      });
    }

    function renderKpis(r) {
      const ids = Object.keys(r.zones);
      const makes = ids.reduce((s, id) => s + r.zones[id][0], 0);
      const att = ids.reduce((s, id) => s + r.zones[id][1], 0);
      const threeIds = ids.filter(id => ZONE_BY_ID[id].three);
      const tm = threeIds.reduce((s, id) => s + r.zones[id][0], 0);
      const ta = threeIds.reduce((s, id) => s + r.zones[id][1], 0);
      const delta = r.fg[r.fg.length - 1] - r.fg[0];
      let best = null;
      ids.forEach(id => {
        const [m, a] = r.zones[id];
        if (a < MIN_BEST_ATTEMPTS) return;
        const p = pct(m, a);
        if (!best || p > best.p) best = { id, p, a };
      });
      $('#k-fg').textContent = fmtPct(pct(makes, att), 1);
      $('#k-fg-delta').textContent = `${delta >= 0 ? '+' : '−'}${Math.abs(delta)}`;
      $('#k-att').textContent = fmtNum(att);
      $('#k-makes').textContent = fmtNum(makes);
      $('#k-three').textContent = fmtPct(pct(tm, ta));
      $('#k-three-m').textContent = fmtNum(tm);
      $('#k-three-a').textContent = fmtNum(ta);
      if (best) {
        $('#k-best').textContent = T(ZONE_BY_ID[best.id].name);
        $('#k-best-pct').textContent = fmtPct(best.p);
        $('#k-best-att').textContent = fmtNum(best.a);
      }
    }

    function render(key, animate) {
      current = key;
      const r = RANGES[key];
      hideLineTip();
      zoneTip.classList.remove('is-on');
      lineCap.textContent = T(r.caption);
      renderKpis(r);
      renderLine(r, animate);
      renderInsights(r);
      renderZones(r);
    }

    // Matches the viewBox height to the chart box. The SVG is absolutely positioned in the box,
    // so changing the viewBox never changes the box and the observer cannot loop.
    function fitLine() {
      const w = lineWrap.clientWidth, h = lineWrap.clientHeight;
      if (!w || !h) return;
      const next = Math.round(Math.min(LINE.maxH, Math.max(LINE.minH, (LINE.w * h) / w)));
      if (Math.abs(next - H) < 2) return;
      H = next;
      layoutFrame();
      hideLineTip();
      renderLine(RANGES[current], false);
    }

    // Zone tooltips
    const showZoneTip = path => {
      const id = path.dataset.zone;
      const [m, a] = RANGES[current].zones[id];
      zonePaths.forEach(z => z.classList.toggle('is-active', z === path));
      fillTip(zoneTip, `${T(ZONE_BY_ID[id].name)} · ${fmtPct(pct(m, a))}`, `${fmtNum(m)} ${T('of')} ${fmtNum(a)} ${T('made')}`);
      const lbl = zoneLabels[id];
      placeTip(zoneTip, zoneWrap, zoneSvg, 300, 282, Number(lbl.getAttribute('x')), Number(lbl.getAttribute('y')) - 14);
    };
    const hideZoneTip = () => { zoneTip.classList.remove('is-on'); zonePaths.forEach(z => z.classList.remove('is-active')); };
    zonePaths.forEach(path => {
      path.addEventListener('pointerenter', () => showZoneTip(path));
      path.addEventListener('pointerleave', hideZoneTip);
      path.addEventListener('focus', () => showZoneTip(path));
      path.addEventListener('blur', hideZoneTip);
    });

    // Tabs with arrow-key navigation
    function select(tab, focus) {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panel.setAttribute('aria-labelledby', tab.id);
      if (focus) tab.focus();
      render(tab.dataset.range, true);
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => { if (tab.getAttribute('aria-selected') !== 'true') select(tab, false); });
      tab.addEventListener('keydown', e => {
        const keys = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
        if (e.key in keys) { e.preventDefault(); select(tabs[keys[e.key]], true); }
      });
    });

    layoutFrame();
    render('session', false);
    if ('ResizeObserver' in window) new ResizeObserver(fitLine).observe(lineWrap);
    else window.addEventListener('resize', fitLine);
    fitLine();

    // Draw the line once when the chart first scrolls into view.
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        if (entries.some(en => en.isIntersecting)) { io.disconnect(); render(current, true); }
      }, { threshold: 0.35 });
      io.observe(svg);
    }
  }

  /* ======================================================================
     Drill carousel and plan builder
     ====================================================================== */
  function initDrills() {
    const track = $('#drill-track');
    if (!track) return;
    const cards = Array.from(track.children);
    const prev = $('#drill-prev'), next = $('#drill-next'), count = $('#drill-count'), status = $('#plan-status');
    const stepPx = () => cards[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(track).columnGap) || 0);

    function update() {
      const max = track.scrollWidth - track.clientWidth - 2;
      const atStart = track.scrollLeft <= 2;
      const atEnd = track.scrollLeft >= max;
      prev.disabled = atStart;
      next.disabled = atEnd;
      track.classList.toggle('has-more-start', !atStart);
      track.classList.toggle('has-more-end', !atEnd);
      const step = stepPx();
      const first = Math.min(cards.length - 1, Math.round(track.scrollLeft / step));
      const visible = Math.max(1, Math.floor((track.clientWidth + 8) / step));
      const last = Math.min(cards.length, first + visible);
      count.textContent = visible > 1 ? `${first + 1}–${last} / ${cards.length}` : `${first + 1} / ${cards.length}`;
    }
    let ticking = false;
    track.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; update(); });
    }, { passive: true });
    const go = dir => track.scrollBy({ left: dir * stepPx(), behavior: reducedMotion ? 'auto' : 'smooth' });
    prev.addEventListener('click', () => go(-1));
    next.addEventListener('click', () => go(1));
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
    else window.addEventListener('resize', update);
    update();

    const addBtns = $$('.btn-add', track);
    function updatePlan() {
      const picked = addBtns.filter(b => b.getAttribute('aria-pressed') === 'true');
      const minutes = picked.reduce((s, b) => s + Number(b.dataset.minutes || 0), 0);
      status.textContent = picked.length
        ? `${T('Your plan')}: ${picked.length} ${T(picked.length === 1 ? 'drill' : 'drills')} · ${minutes} min`
        : T('Your plan is empty. Add a drill to build a session.');
    }
    addBtns.forEach(btn => btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      $('.btn-add__label', btn).textContent = T(on ? 'Added to plan' : 'Add to plan');
      updatePlan();
    }));
  }

  /* ======================================================================
     Reviews filter
     ====================================================================== */
  function initReviews() {
    const btns = $$('.seg__btn[data-filter]');
    const cards = $$('.rcard[data-role]');
    btns.forEach(btn => btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      btns.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      cards.forEach(c => {
        c.hidden = f !== 'all' && c.dataset.role !== f;
        c.classList.add('is-in');
      });
    }));
  }

  /* ======================================================================
     Pricing: monthly / annual switch
     ====================================================================== */
  function initPricing() {
    const sw = $('#billing-switch');
    if (!sw) return;
    const swapped = $$('#pricing [data-monthly]');
    const opts = $$('.billing__opt[data-billing]');
    let annual = false;
    function apply(next) {
      if (next === annual) return;
      annual = next;
      sw.setAttribute('aria-checked', String(annual));
      opts.forEach(o => o.classList.toggle('is-on', (o.dataset.billing === 'annual') === annual));
      swapped.forEach(el => {
        el.textContent = T(annual ? el.dataset.annual : el.dataset.monthly);
        if (!reducedMotion && el.classList.contains('plan__amt') && typeof el.animate === 'function') {
          el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.16,1,.3,1)' });
        }
      });
    }
    sw.addEventListener('click', () => apply(!annual));
    opts.forEach(o => o.addEventListener('click', () => apply(o.dataset.billing === 'annual')));
  }

  /* ======================================================================
     FAQ accordion
     ====================================================================== */
  function initFaq() {
    $$('.faq__q').forEach(btn => btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      btn.closest('.faq__item').classList.toggle('is-open', open);
    }));
  }

  /* ======================================================================
     Navigation: mobile menu and scrolled state
     ====================================================================== */
  function initNav() {
    const header = $('.nav'), toggle = $('#nav-toggle'), menu = $('#nav-menu');
    if (!header || !toggle) return;
    const setOpen = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
      header.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    $$('a', menu).forEach(a => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && header.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ======================================================================
     Sticky mobile trial bar: shown between the hero buttons and the final CTA
     ====================================================================== */
  function initMobileBar() {
    const bar = $('#mbar'), hero = $('#hero-ctas'), cta = $('#cta');
    if (!bar || !hero || !cta || !('IntersectionObserver' in window)) return;
    const state = { hero: true, cta: false };
    const apply = () => {
      const show = !state.hero && !state.cta;
      bar.classList.toggle('is-visible', show);
      bar.inert = !show;
    };
    new IntersectionObserver(entries => {
      entries.forEach(e => { state[e.target === hero ? 'hero' : 'cta'] = e.isIntersecting; });
      apply();
    }).observe(hero);
    new IntersectionObserver(entries => {
      entries.forEach(e => { state.cta = e.isIntersecting; });
      apply();
    }).observe(cta);
  }

  /* ======================================================================
     Scroll reveal
     ====================================================================== */
  function initReveal() {
    const items = $$('.reveal');
    if (reducedMotion || !('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }), { threshold: 0, rootMargin: REVEAL_ROOT_MARGIN });
    items.forEach(el => io.observe(el));
  }

  /* ======================================================================
     Final CTA form (no network: shows a confirmation state)
     ====================================================================== */
  function initForm() {
    const form = $('#cta-form');
    if (!form) return;
    const input = $('#cta-email'), msg = $('#cta-msg'), submit = $('#cta-submit');
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!input.value.trim() || !input.checkValidity()) {
        input.setAttribute('aria-invalid', 'true');
        msg.dataset.state = 'error';
        msg.textContent = T('Enter a valid email so we can send your download link.');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      msg.dataset.state = '';
      msg.textContent = '';
      submit.disabled = true;
      submit.textContent = T('Sending…');
      setTimeout(() => {
        submit.disabled = false;
        submit.textContent = T('Start free trial');
        msg.textContent = T("You're in. Check your inbox for the download link and your trial code.");
        form.reset();
      }, SUBMIT_DELAY);
    });
    input.addEventListener('input', () => {
      if (input.hasAttribute('aria-invalid') && input.checkValidity()) { input.removeAttribute('aria-invalid'); msg.textContent = ''; }
    });
  }

  initNav();
  initHeroTracker();
  initTracker();
  initDrills();
  initReviews();
  initPricing();
  initFaq();
  initMobileBar();
  initReveal();
  initForm();
})();
