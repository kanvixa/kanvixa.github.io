'use strict';

(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-line-chart]';
  const PIN_QUERY = '(max-width: 640px)';   // on phones the tooltip pins to the top of the plot
  const PIN_MIN_PLOT = 280;                 // plots narrower than this pin it as well
  const PINNED_GAP = 12;                    // px between the pinned tooltip and the lines
  const MARGIN = { top: 16, right: 16, bottom: 30 };
  const Y_GUTTER = 14;                      // px between the y labels and the plot
  const X_LABEL_GAP = 24;                   // minimum px between two x labels; fewer labels on narrow plots
  const AXIS_FONT = '500 11px "Geist", ui-sans-serif, system-ui, sans-serif'; // same as .lc-axis text in the CSS
  const SAMPLE_PX = 3;                      // px between curve samples
  const MORPH_MS = 700;                     // range and legend transitions
  const FOLLOW_MS = 70;                     // time constant of the crosshair and tooltip easing
  const KPI_MS = 650;
  const TIP_GAP = 18;                       // px between crosshair and floating tooltip
  const TIP_CLEAR = 14;                     // px kept between the floating tooltip and the lines above or below it
  const TIP_FLIP = 0.55;                    // past this share of the width the tooltip moves left of the crosshair
  const END_DATE = Date.UTC(2026, 2, 30);   // last day of the fictional data
  const DAY = 864e5;

  const tr = typeof window.kxT === 'function' ? window.kxT : s => s;
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);
  const motionQuery = media('(prefers-reduced-motion: reduce)');
  const pinQuery = media(PIN_QUERY);
  let reduced = !!(motionQuery && motionQuery.matches);
  if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', e => { reduced = e.matches; });

  /* ---------- Formatting ---------- */
  const nf = o => new Intl.NumberFormat(LOCALE, o);
  const NUMBER_FORMATS = {
    currency: {
      axis: nf({ style: 'currency', currency: 'USD', notation: 'compact', minimumFractionDigits: 0, maximumFractionDigits: 1 }),
      full: nf({ style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }),
      kpi: nf({ style: 'currency', currency: 'USD', notation: 'compact', maximumSignificantDigits: 3 }),
    },
    number: {
      axis: nf({ notation: 'compact', maximumFractionDigits: 1 }),
      full: nf({ maximumFractionDigits: 0 }),
      kpi: nf({ maximumFractionDigits: 0 }),
    },
    percent: {
      axis: nf({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }),
      full: nf({ style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      kpi: nf({ style: 'percent', minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    },
  };
  const DELTA_FORMAT = nf({ style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' });

  const dtf = o => new Intl.DateTimeFormat(LOCALE, Object.assign({ timeZone: 'UTC' }, o));
  const DATE_FORMATS = {
    weekday: { axis: dtf({ weekday: 'short' }), full: dtf({ weekday: 'short', month: 'short', day: 'numeric' }) },
    day: {
      axis: dtf(LOCALE === 'pt-BR' ? { day: '2-digit', month: '2-digit' } : { month: 'short', day: 'numeric' }),
      full: dtf({ weekday: 'short', month: 'short', day: 'numeric' }),
    },
    month: { axis: dtf({ month: 'short' }), full: dtf({ month: 'long', year: 'numeric' }) },
  };

  /* ---------- Fictional data (seeded, so every visit shows the same numbers) ---------- */
  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const dayAt = daysBeforeEnd => END_DATE - daysBeforeEnd * DAY;
  const span = (list, size, axis, caption) => ({ points: list.slice(-size), previous: list.slice(-2 * size, -size), axis, caption });

  function revenueData() {
    const rand = prng(3012);
    const daily = Array.from({ length: 60 }, (_, d) => {
      const date = dayAt(59 - d);
      const weekday = new Date(date).getUTCDay();
      const weekend = weekday === 0 || weekday === 6;
      const trend = 1 + d * 0.0045;
      let services = 3900 * trend * (weekend ? 0.55 : 1) * (0.7 + rand() * 0.6);
      if (d === 46) services *= 2.1; // one-off enterprise onboarding fee
      const subscriptions = 14200 * trend * (weekend ? 0.8 : 1) * (0.94 + rand() * 0.12);
      return { date, values: { subscriptions: Math.round(subscriptions), services: Math.round(services) } };
    });
    const monthly = Array.from({ length: 24 }, (_, m) => ({
      date: Date.UTC(2024, 3 + m, 1),
      values: {
        subscriptions: Math.round(300000 * Math.pow(1.021, m) * (0.98 + rand() * 0.04)),
        services: Math.round(90000 * Math.pow(1.024, m) * (1 + 0.14 * Math.sin((m / 12) * Math.PI * 2 + 0.8)) * (0.94 + rand() * 0.12)),
      },
    }));
    return {
      '7d': span(daily, 7, 'weekday', 'vs previous 7 days'),
      '30d': span(daily, 30, 'day', 'vs previous 30 days'),
      '12m': span(monthly, 12, 'month', 'vs previous 12 months'),
    };
  }

  function subscriberData() {
    const rand = prng(918);
    let value = 18240;
    const points = Array.from({ length: 30 }, (_, d) => {
      const point = { date: dayAt(29 - d), values: { subscribers: Math.round(value) } };
      value += 88 + rand() * 84 - (d === 11 ? 340 : 0); // churn dip after a price change
      return point;
    });
    return { '30d': { points, previous: [], axis: 'day', caption: 'vs 30 days ago' } };
  }

  function refundData() {
    const rand = prng(4471);
    let rate = 0.0238;
    const points = Array.from({ length: 30 }, (_, d) => {
      const point = { date: dayAt(29 - d), values: { refunds: Math.round(rate * 1e4) / 1e4 } };
      rate = clamp(rate - 0.00024 + (rand() - 0.5) * 0.0019, 0.012, 0.03);
      return point;
    });
    return { '30d': { points, previous: [], axis: 'day', caption: 'vs 30 days ago' } };
  }

  /* summary: 'sum' adds the range and compares it with the previous range; 'last' compares the last point with the first.
     tipAtRest: false hides the floating tooltip until the chart is inspected (the pinned bar on phones always shows). */
  const CHARTS = {
    revenue: {
      data: revenueData, initialRange: '30d', format: 'currency', summary: 'sum', yStart: 'zero', yTicks: 4, tipAtRest: true,
      series: [
        { key: 'subscriptions', name: 'Subscriptions', color: '#38BDF8' },
        { key: 'services', name: 'Services', color: '#A78BFA' },
      ],
    },
    subscribers: {
      data: subscriberData, initialRange: '30d', format: 'number', summary: 'last', yStart: 'auto', yTicks: 3, tipAtRest: false,
      series: [{ key: 'subscribers', name: 'Active subscribers', color: '#38BDF8' }],
    },
    refunds: {
      data: refundData, initialRange: '30d', format: 'percent', summary: 'last', lowerIsBetter: true, yStart: 'zero', yTicks: 3, tipAtRest: false,
      target: { value: 0.02, label: 'Target' },
      series: [{ key: 'refunds', name: 'Refund rate', color: '#A78BFA' }],
    },
  };

  /* ---------- Helpers ---------- */
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  const easeInOut = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const easeOut = p => 1 - Math.pow(1 - p, 4);
  const NS = 'http://www.w3.org/2000/svg';

  function svgEl(name, attrs, parent) {
    const node = document.createElementNS(NS, name);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }
  function h(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  let measureCtx = null;
  function textWidth(strings) {
    if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
    if (!measureCtx) return strings.reduce((w, s) => Math.max(w, s.length * 6.6), 0);
    measureCtx.font = AXIS_FONT;
    return strings.reduce((w, s) => Math.max(w, measureCtx.measureText(s).width), 0);
  }

  function niceStep(raw) {
    const exp = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / exp;
    return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * exp;
  }

  // Fritsch–Carlson tangents: a monotone cubic never overshoots between two data points.
  function tangents(xs, ys) {
    const n = xs.length, d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return m;
  }

  // The curve is stored as y values at evenly spaced x samples. Any two ranges share the same
  // samples, so morphing from 7 to 30 points is a plain interpolation, and the dot can read the
  // exact height of the drawn line anywhere.
  function sampleCurve(xs, ys, left, iw, count) {
    const n = xs.length, m = tangents(xs, ys), out = new Float32Array(count);
    let seg = 0;
    for (let s = 0; s < count; s++) {
      const x = left + (iw * s) / (count - 1);
      while (seg < n - 2 && x > xs[seg + 1]) seg++;
      const x0 = xs[seg], dx = xs[seg + 1] - x0;
      const t = clamp((x - x0) / dx, 0, 1), t2 = t * t, t3 = t2 * t;
      out[s] = (2 * t3 - 3 * t2 + 1) * ys[seg] + (t3 - 2 * t2 + t) * dx * m[seg]
             + (-2 * t3 + 3 * t2) * ys[seg + 1] + (t3 - t2) * dx * m[seg + 1];
    }
    return out;
  }

  /* ---------- Chart ---------- */
  function mount(root, cfg, uid) {
    const plot = root.querySelector('[data-plot]');
    if (!plot) return null;
    const ranges = cfg.data();
    const fmt = NUMBER_FORMATS[cfg.format];
    const pid = `lc${uid}`;
    const ac = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: ac.signal });

    let rangeKey = ranges[cfg.initialRange] ? cfg.initialRange : Object.keys(ranges)[0];
    const visible = new Set(cfg.series.map(s => s.key));
    const shown = {};
    let geo = null, morph = null, raf = 0, pending = 0, lastTime = 0, kpiRaf = 0, kpiValue = null;
    let activeIndex = ranges[rangeKey].points.length - 1;
    let crossX = null, targetX = 0, tipX = null, tipY = 0, tipW = 0, tipH = 0;
    let pointerInside = false, focused = false, inView = true;
    root.classList.toggle('is-quiet', cfg.tipAtRest === false);

    /* SVG scaffold */
    const svg = svgEl('svg', { class: 'lc-svg', 'aria-hidden': 'true', focusable: 'false' });
    const defs = svgEl('defs', {}, svg);
    const glow = svgEl('filter', { id: `${pid}-glow`, filterUnits: 'userSpaceOnUse', x: '0', y: '0', width: '100%', height: '100%' }, defs);
    svgEl('feGaussianBlur', { stdDeviation: '3.5', result: 'blur' }, glow);
    const merge = svgEl('feMerge', {}, glow);
    svgEl('feMergeNode', { in: 'blur' }, merge);
    svgEl('feMergeNode', { in: 'SourceGraphic' }, merge);
    const linear = (id, x2, y2, stops) => {
      const g = svgEl('linearGradient', { id, x1: 0, y1: 0, x2, y2 }, defs);
      stops.forEach(([offset, color, opacity]) => svgEl('stop', { offset, 'stop-color': color, 'stop-opacity': opacity }, g));
    };
    linear(`${pid}-hair`, 0, 1, [[0, '#E2E8F0', 0], [0.25, '#E2E8F0', 0.55], [1, '#E2E8F0', 0.08]]);
    linear(`${pid}-band`, 1, 0, [[0, cfg.series[0].color, 0], [0.5, cfg.series[0].color, 0.12], [1, cfg.series[0].color, 0]]);
    for (const s of cfg.series) {
      linear(`${pid}-area-${s.key}`, 0, 1, [[0, s.color, 0.34], [0.55, s.color, 0.1], [1, s.color, 0]]);
      const halo = svgEl('radialGradient', { id: `${pid}-halo-${s.key}` }, defs);
      svgEl('stop', { offset: 0, 'stop-color': s.color, 'stop-opacity': 0.6 }, halo);
      svgEl('stop', { offset: 1, 'stop-color': s.color, 'stop-opacity': 0 }, halo);
    }

    const gGrid = svgEl('g', { class: 'lc-grid' }, svg);
    const gTarget = cfg.target ? svgEl('g', { class: 'lc-target' }, svg) : null;
    const targetLine = gTarget && svgEl('line', {}, gTarget);
    const targetText = gTarget && svgEl('text', { 'text-anchor': 'end' }, gTarget);
    const gSeries = svgEl('g', {}, svg);
    const gCross = svgEl('g', { class: 'lc-cross' }, svg);
    const band = svgEl('rect', { x: -28, width: 56, fill: `url(#${pid}-band)` }, gCross);
    const hair = svgEl('rect', { x: -0.5, width: 1, fill: `url(#${pid}-hair)` }, gCross);
    const gDots = svgEl('g', {}, svg);
    const gY = svgEl('g', { class: 'lc-axis' }, svg);
    const gX = svgEl('g', { class: 'lc-axis' }, svg);

    const series = cfg.series.map(s => Object.assign({}, s));
    // Drawn in reverse so the first series sits on top.
    for (const s of [...series].reverse()) {
      s.g = svgEl('g', { class: 'lc-series', style: `--c:${s.color}` }, gSeries);
      s.area = svgEl('path', { class: 'lc-area', fill: `url(#${pid}-area-${s.key})` }, s.g);
      s.line = svgEl('path', { class: 'lc-line', filter: `url(#${pid}-glow)` }, s.g);
      s.dot = svgEl('g', { class: 'lc-dot', style: `--c:${s.color}` }, gDots);
      svgEl('circle', { r: 18, fill: `url(#${pid}-halo-${s.key})` }, s.dot);
      svgEl('circle', { class: 'lc-dot__pulse', r: 6 }, s.dot);
      svgEl('circle', { class: 'lc-dot__core', r: 4.5 }, s.dot);
    }
    plot.prepend(svg);

    /* Tooltip and live region */
    const tip = h('div', 'lc-tip');
    tip.setAttribute('aria-hidden', 'true');
    const tipDate = h('p', 'lc-tip__date');
    const tipRows = h('ul', 'lc-tip__rows');
    for (const s of series) {
      const swatch = h('span', 'lc-swatch');
      swatch.style.setProperty('--c', s.color);
      s.tipVal = h('span', 'lc-tip__val');
      s.tipRow = h('li', 'lc-tip__row');
      s.tipRow.append(swatch, h('span', 'lc-tip__name', tr(s.name)), s.tipVal);
      tipRows.append(s.tipRow);
    }
    tip.append(tipDate, tipRows);
    let tipTotal = null, tipTotalVal = null;
    if (series.length > 1) {
      tipTotal = h('p', 'lc-tip__total');
      tipTotalVal = h('span');
      tipTotal.append(h('span', '', tr('Total')), tipTotalVal);
      tip.append(tipTotal);
    }
    plot.append(tip);
    const live = h('p', 'lc-sr');
    live.setAttribute('aria-live', 'polite');
    root.append(live);

    /* Controls from the markup */
    const kpiEl = root.querySelector('[data-kpi]');
    const deltaEl = root.querySelector('[data-delta]');
    const captionEl = root.querySelector('[data-caption]');
    const rangeButtons = [...root.querySelectorAll('[data-range]')];
    const thumb = root.querySelector('.lc-range__thumb');
    const legendButtons = [...root.querySelectorAll('[data-series]')];
    const emptyEl = root.querySelector('[data-empty]');
    const showAllButton = root.querySelector('[data-show-all]');
    for (const b of legendButtons) {
      const s = series.find(x => x.key === b.dataset.series);
      if (s) b.style.setProperty('--c', s.color);
    }

    /* Layout */
    function computeScale(range) {
      const keys = visible.size ? [...visible] : series.map(s => s.key);
      let lo = Infinity, hi = -Infinity;
      for (const p of range.points) for (const k of keys) { lo = Math.min(lo, p.values[k]); hi = Math.max(hi, p.values[k]); }
      if (cfg.target) { lo = Math.min(lo, cfg.target.value); hi = Math.max(hi, cfg.target.value); }
      if (cfg.yStart === 'zero') lo = Math.min(0, lo);
      const pad = (hi - lo || Math.abs(hi) || 1) * 0.08;
      hi += pad;
      if (cfg.yStart !== 'zero') lo -= pad;
      const step = niceStep((hi - lo) / cfg.yTicks);
      const min = Math.floor(lo / step) * step;
      const max = Math.max(Math.ceil(hi / step) * step, min + step);
      const ticks = [];
      for (let v = min; v <= max + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
      return { min, max, ticks };
    }

    function measureTip() { tipW = tip.offsetWidth; tipH = tip.offsetHeight; }

    function computeLayout() {
      const range = ranges[rangeKey];
      const scale = computeScale(range);
      const yLabels = scale.ticks.map(v => fmt.axis.format(v));
      const w = Math.max(1, plot.clientWidth), h = Math.max(1, plot.clientHeight);
      const pinned = !!(pinQuery && pinQuery.matches) || w < PIN_MIN_PLOT;
      root.classList.toggle('is-pinned', pinned);
      measureTip();
      const top = pinned ? tipH + PINNED_GAP : MARGIN.top;
      const left = Math.ceil(textWidth(yLabels)) + Y_GUTTER + 2;
      const right = w - MARGIN.right, bottom = h - MARGIN.bottom;
      const iw = Math.max(1, right - left), ih = Math.max(1, bottom - top);
      const n = range.points.length;
      const count = Math.max(2, Math.floor(iw / SAMPLE_PX) + 1);
      const xAt = i => left + (n > 1 ? (iw * i) / (n - 1) : iw / 2);
      const yAt = v => bottom - ((v - scale.min) / (scale.max - scale.min)) * ih;
      const xs = range.points.map((_, i) => xAt(i));
      const samples = {};
      for (const s of series) samples[s.key] = sampleCurve(xs, range.points.map(p => yAt(p.values[s.key])), left, iw, count);
      return { w, h, pinned, top, left, right, bottom, iw, ih, n, count, xAt, yAt, scale, yLabels, range, samples };
    }

    function sampleAt(arr, x) {
      const f = ((x - geo.left) / geo.iw) * (geo.count - 1);
      const i = clamp(Math.floor(f), 0, geo.count - 2);
      const r = clamp(f - i, 0, 1);
      return arr[i] + (arr[i + 1] - arr[i]) * r;
    }

    /* Drawing */
    function drawAxes(g, animate) {
      const cls = animate && !reduced ? 'lc-fade' : '';
      gGrid.replaceChildren(); gY.replaceChildren(); gX.replaceChildren();
      g.scale.ticks.forEach((v, i) => {
        const y = Math.round(g.yAt(v)) + 0.5;
        svgEl('line', { x1: g.left, x2: g.right, y1: y, y2: y, class: i === 0 ? 'is-base' : '' }, gGrid);
        svgEl('text', { x: g.left - Y_GUTTER, y, dy: '0.32em', 'text-anchor': 'end', class: cls }, gY).textContent = g.yLabels[i];
      });
      const labels = g.range.points.map(p => DATE_FORMATS[g.range.axis].axis.format(p.date));
      const spacing = g.n > 1 ? g.iw / (g.n - 1) : g.iw;
      const stride = Math.max(1, Math.ceil((textWidth(labels) * 1.5 + X_LABEL_GAP) / spacing));
      for (let i = g.n - 1; i >= 0; i -= stride) {
        const anchor = i === g.n - 1 ? 'end' : i === 0 ? 'start' : 'middle';
        svgEl('text', { x: g.xAt(i), y: g.bottom + 20, 'text-anchor': anchor, class: cls }, gX).textContent = labels[i];
      }
      if (gTarget) {
        const y = Math.round(g.yAt(cfg.target.value)) + 0.5;
        for (const [k, v] of Object.entries({ x1: g.left, x2: g.right, y1: y, y2: y })) targetLine.setAttribute(k, v);
        targetText.setAttribute('x', g.right - 4);
        targetText.setAttribute('y', y - 7);
        targetText.textContent = `${tr(cfg.target.label)} ${fmt.axis.format(cfg.target.value)}`;
      }
    }

    function drawPaths() {
      const { count, left, iw, bottom } = geo;
      const tail = `L${(left + iw).toFixed(1)},${bottom}L${left.toFixed(1)},${bottom}Z`;
      for (const s of series) {
        const ys = shown[s.key];
        let d = '';
        for (let i = 0; i < count; i++) d += `${i ? 'L' : 'M'}${(left + (iw * i) / (count - 1)).toFixed(1)},${ys[i].toFixed(1)}`;
        s.line.setAttribute('d', d);
        s.area.setAttribute('d', d + tail);
      }
    }

    // The crosshair eases toward the selected point; each dot reads the line height at the
    // crosshair, so it glides along the curve between points instead of jumping.
    function drawCross() {
      const x = crossX.toFixed(2);
      gCross.setAttribute('transform', `translate(${x} 0)`);
      for (const s of series) s.dot.setAttribute('transform', `translate(${x} ${sampleAt(shown[s.key], crossX).toFixed(2)})`);
    }

    // Vertical spot for the floating tooltip: above every visible line across the columns it covers
    // (and the dot), else below them, else against the roomier edge. It never sits on the data it reads out.
    function tipTop(dx) {
      const minTop = 4, maxTop = Math.max(minTop, geo.bottom - tipH);
      const x0 = clamp(Math.min(dx, crossX), geo.left, geo.right);
      const x1 = clamp(Math.max(dx + tipW, crossX), geo.left, geo.right);
      let high = Infinity, low = -Infinity;
      for (const s of series) {
        if (!visible.has(s.key)) continue;
        for (let x = x0; ; x += SAMPLE_PX) {
          const y = sampleAt(shown[s.key], Math.min(x, x1));
          if (y < high) high = y;
          if (y > low) low = y;
          if (x >= x1) break;
        }
      }
      if (high === Infinity) return clamp(geo.top + (geo.ih - tipH) / 2, minTop, maxTop);
      const above = high - TIP_CLEAR - tipH;
      if (above >= minTop) return above;
      const below = low + TIP_CLEAR;
      if (below <= maxTop) return below;
      return high - minTop >= geo.bottom - low ? minTop : maxTop;
    }

    function positionTip(snap, k) {
      if (geo.pinned) { tip.style.transform = ''; tipX = null; return false; }
      const flip = crossX > geo.left + geo.iw * TIP_FLIP;
      const dx = clamp(flip ? crossX - TIP_GAP - tipW : crossX + TIP_GAP, 4, geo.w - tipW - 4);
      const dy = tipTop(dx);
      if (snap || reduced || tipX === null) { tipX = dx; tipY = dy; }
      else { tipX += (dx - tipX) * k; tipY += (dy - tipY) * k; }
      const settled = Math.abs(dx - tipX) < 0.3 && Math.abs(dy - tipY) < 0.3;
      if (settled) { tipX = dx; tipY = dy; }
      tip.style.transform = `translate3d(${tipX.toFixed(1)}px,${tipY.toFixed(1)}px,0)`;
      return !settled;
    }

    function apply(next, animate) {
      const prev = geo;
      geo = next;
      svg.setAttribute('viewBox', `0 0 ${next.w} ${next.h}`);
      drawAxes(next, animate);
      const morphable = animate && !reduced && prev && prev.count === next.count && series.every(s => shown[s.key]);
      if (morphable) {
        const from = {};
        for (const s of series) from[s.key] = shown[s.key].slice();
        morph = { from, to: next.samples, start: performance.now() };
      } else {
        morph = null;
        for (const s of series) shown[s.key] = next.samples[s.key].slice();
        drawPaths();
      }
      for (const r of [band, hair]) { r.setAttribute('y', next.top); r.setAttribute('height', next.ih); }
      activeIndex = clamp(activeIndex, 0, next.n - 1);
      targetX = next.xAt(activeIndex);
      if (!animate || reduced || crossX === null) crossX = targetX;
      drawCross();
      positionTip(!animate, 1);
      kick();
    }

    /* Animation loop: runs only while something moves, the chart is on screen and the tab is visible */
    function frame(now) {
      raf = 0;
      const dt = lastTime ? Math.min(64, now - lastTime) : 16;
      lastTime = now;
      let busy = false;
      if (morph) {
        const p = clamp((now - morph.start) / MORPH_MS, 0, 1), e = easeInOut(p);
        for (const s of series) {
          const a = morph.from[s.key], b = morph.to[s.key], o = shown[s.key];
          for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * e;
        }
        drawPaths();
        if (p < 1) busy = true; else morph = null;
      }
      const k = reduced ? 1 : 1 - Math.exp(-dt / FOLLOW_MS);
      if (crossX !== targetX) {
        crossX += (targetX - crossX) * k;
        if (Math.abs(targetX - crossX) < 0.15) crossX = targetX; else busy = true;
      }
      drawCross();
      if (positionTip(false, k)) busy = true;
      if (busy) kick(); else lastTime = 0;
    }
    function kick() {
      if (!raf && geo && inView && !document.hidden) raf = requestAnimationFrame(frame);
    }

    /* Readout */
    function updateTip() {
      const range = ranges[rangeKey], p = range.points[activeIndex];
      tipDate.textContent = DATE_FORMATS[range.axis].full.format(p.date);
      let total = 0, count = 0;
      for (const s of series) {
        const isOn = visible.has(s.key);
        s.tipRow.hidden = !isOn;
        if (isOn) { s.tipVal.textContent = fmt.full.format(p.values[s.key]); total += p.values[s.key]; count++; }
      }
      if (tipTotal) { tipTotal.hidden = count < 2; tipTotalVal.textContent = fmt.full.format(total); }
      measureTip();
    }

    function describe(i) {
      const range = ranges[rangeKey], p = range.points[i];
      const parts = series.filter(s => visible.has(s.key)).map(s => `${tr(s.name)}: ${fmt.full.format(p.values[s.key])}`);
      return `${DATE_FORMATS[range.axis].full.format(p.date)}. ${parts.join('. ')}.`;
    }

    function setIndex(i, announce) {
      if (!geo) return;
      i = clamp(i, 0, geo.n - 1);
      if (i !== activeIndex) { activeIndex = i; targetX = geo.xAt(i); updateTip(); kick(); }
      if (announce) live.textContent = describe(i);
    }
    function rest() {
      root.classList.remove('is-inspecting');
      if (geo) setIndex(geo.n - 1);
    }

    function tweenKpi(to, animate) {
      if (!kpiEl) return;
      cancelAnimationFrame(kpiRaf);
      if (to === null) { kpiEl.textContent = '—'; kpiValue = null; return; }
      const from = kpiValue;
      kpiValue = to;
      if (!animate || reduced || from === null) { kpiEl.textContent = fmt.kpi.format(to); return; }
      const start = performance.now();
      const step = now => {
        const p = clamp((now - start) / KPI_MS, 0, 1);
        kpiEl.textContent = fmt.kpi.format(from + (to - from) * easeOut(p));
        if (p < 1) kpiRaf = requestAnimationFrame(step);
      };
      kpiRaf = requestAnimationFrame(step);
    }

    function updateSummary(animate) {
      const range = ranges[rangeKey];
      const keys = series.filter(s => visible.has(s.key)).map(s => s.key);
      const sumAt = p => keys.reduce((a, k) => a + p.values[k], 0);
      let value = null, base = 0;
      if (keys.length) {
        if (cfg.summary === 'last') { value = sumAt(range.points[range.points.length - 1]); base = sumAt(range.points[0]); }
        else { value = range.points.reduce((a, p) => a + sumAt(p), 0); base = range.previous.reduce((a, p) => a + sumAt(p), 0); }
      }
      tweenKpi(value, animate);
      if (deltaEl) {
        const delta = value !== null && base ? value / base - 1 : null;
        deltaEl.hidden = delta === null;
        if (delta !== null) {
          deltaEl.textContent = DELTA_FORMAT.format(delta);
          deltaEl.dataset.dir = delta < 0 ? 'down' : 'up';
          deltaEl.dataset.tone = (delta < 0) === !!cfg.lowerIsBetter ? 'good' : 'bad';
        }
      }
      if (captionEl) captionEl.textContent = tr(range.caption);
      for (const b of legendButtons) {
        const out = b.querySelector('[data-series-total]');
        if (out) out.textContent = fmt.kpi.format(range.points.reduce((a, p) => a + p.values[b.dataset.series], 0));
      }
    }

    /* Controls */
    function placeThumb() {
      const active = rangeButtons.find(b => b.dataset.range === rangeKey);
      if (!thumb || !active) return;
      thumb.style.width = `${active.offsetWidth}px`;
      thumb.style.transform = `translateX(${active.offsetLeft}px)`;
    }
    function syncRange() {
      for (const b of rangeButtons) b.setAttribute('aria-pressed', String(b.dataset.range === rangeKey));
      placeThumb();
    }
    function syncSeries() {
      for (const b of legendButtons) b.setAttribute('aria-pressed', String(visible.has(b.dataset.series)));
      for (const s of series) {
        s.g.classList.toggle('is-hidden', !visible.has(s.key));
        s.dot.classList.toggle('is-hidden', !visible.has(s.key));
      }
      root.classList.toggle('is-empty', visible.size === 0);
      if (emptyEl) emptyEl.hidden = visible.size > 0;
    }
    function refresh() {
      updateTip();
      apply(computeLayout(), true);
      updateSummary(true);
    }

    function setRange(key) {
      if (key === rangeKey || !ranges[key]) return;
      rangeKey = key;
      activeIndex = ranges[key].points.length - 1; // a new range opens on its latest point
      syncRange();
      refresh();
      if (focused) live.textContent = describe(activeIndex);
    }
    function toggleSeries(key) {
      if (visible.has(key)) visible.delete(key); else visible.add(key);
      syncSeries();
      refresh();
    }

    for (const b of rangeButtons) on(b, 'click', () => setRange(b.dataset.range));
    for (const b of legendButtons) on(b, 'click', () => toggleSeries(b.dataset.series));
    if (showAllButton) on(showAllButton, 'click', () => {
      for (const s of series) visible.add(s.key);
      syncSeries();
      refresh();
      if (legendButtons[0]) legendButtons[0].focus();
    });

    /* Pointer and keyboard */
    function inspect(e) {
      if (!geo || !visible.size) return;
      pointerInside = true;
      root.classList.add('is-inspecting');
      const x = e.clientX - plot.getBoundingClientRect().left;
      setIndex(Math.round(((x - geo.left) / geo.iw) * (geo.n - 1)));
    }
    on(plot, 'pointermove', inspect);
    on(plot, 'pointerdown', inspect);
    on(plot, 'pointerleave', () => { pointerInside = false; if (!focused) rest(); });
    on(plot, 'keydown', e => {
      if (!geo || !visible.size) return;
      let i;
      if (e.key === 'ArrowLeft') i = activeIndex - 1;
      else if (e.key === 'ArrowRight') i = activeIndex + 1;
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = geo.n - 1;
      else if (e.key === 'Escape') { rest(); return; }
      else return;
      e.preventDefault();
      root.classList.add('is-inspecting');
      setIndex(i, true);
    });
    on(plot, 'focus', () => {
      focused = true;
      if (visible.size && plot.matches(':focus-visible')) {
        root.classList.add('is-inspecting');
        live.textContent = describe(activeIndex);
      }
    });
    on(plot, 'blur', () => { focused = false; if (!pointerInside) rest(); });

    /* Resize, visibility, fonts */
    function scheduleRelayout() {
      if (pending) return;
      pending = requestAnimationFrame(() => { pending = 0; apply(computeLayout(), false); placeThumb(); });
    }
    function syncPaused() { root.classList.toggle('is-paused', !inView || document.hidden); }

    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(scheduleRelayout) : null;
    if (ro) ro.observe(plot); else on(window, 'resize', scheduleRelayout);
    if (pinQuery && pinQuery.addEventListener) pinQuery.addEventListener('change', scheduleRelayout, { signal: ac.signal });
    const io = typeof IntersectionObserver === 'function'
      ? new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting; syncPaused(); kick(); })
      : null;
    if (io) io.observe(root);
    on(document, 'visibilitychange', () => { syncPaused(); kick(); });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => { if (!ac.signal.aborted) { updateTip(); scheduleRelayout(); } });
    }

    /* First render: static and complete, no entrance animation */
    syncRange();
    syncSeries();
    updateTip();
    apply(computeLayout(), false);
    updateSummary(false);
    syncPaused();

    return {
      destroy() {
        ac.abort();
        if (ro) ro.disconnect();
        if (io) io.disconnect();
        cancelAnimationFrame(raf);
        cancelAnimationFrame(kpiRaf);
        cancelAnimationFrame(pending);
        svg.remove(); tip.remove(); live.remove();
        root.classList.remove('is-pinned', 'is-paused', 'is-inspecting', 'is-empty', 'is-quiet');
      },
    };
  }

  // Each mounted chart exposes destroy(); a host page calls it before removing the card.
  const charts = [];
  document.querySelectorAll(SELECTOR).forEach((root, i) => {
    const cfg = CHARTS[root.dataset.lineChart];
    const chart = cfg ? mount(root, cfg, i) : null;
    if (chart) charts.push(chart);
  });
})();
