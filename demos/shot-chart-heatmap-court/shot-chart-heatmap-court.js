'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-shot-chart]';
  const MIN_ATTEMPTS = 4;              // a zone with fewer attempts is drawn as low volume
  const HEAT_STOPS = [                 // FG% minus league average (percentage points) -> zone color
    [-10, '#3B82F6'], [-5, '#8DB3EE'], [0, '#E9E1D2'], [5, '#FACC15'], [10, '#FF4D2E'],
  ];
  const LOW_FILL = '#28313C';
  const ZONE_STAGGER_MS = 28;          // delay between zones when their colors cross-fade
  const DOT_STAGGER_MS = 900;          // time for the dot wave to travel from the rim to DOT_REACH
  const DOT_REACH = 360;               // distance from the rim, in court units, where the wave ends
  const DOT_DURATION_MS = 420;
  const DOT_RADIUS_MAKE = 4.6;
  const DOT_RADIUS_MISS = 3.9;
  const DOTS_CLEAR_MS = 450;           // matches the fade-out of the dot layer in the stylesheet
  const TWEEN_MS = 520;                // summary numbers count to their new value
  const IDENTITY_MS = 460;             // player name and meta slide in on switch
  const IDENTITY_STAGGER_MS = 70;
  const TIP_GAP = 16;
  const TIP_EDGE = 4;
  const QUARTER_WEIGHTS = [0.27, 0.25, 0.25, 0.23];
  const EASE_OUT = 'cubic-bezier(.22,1,.36,1)';
  const EASE_POP = 'cubic-bezier(.34,1.56,.64,1)';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  /* ---------- Court geometry: 1 unit = 0.1 ft, basket at the top, regulation half court ---------- */
  const C = {
    W: 500, H: 470, PAD: 12,
    hoopX: 250, hoopY: 52.5, hoopR: 7.5,
    boardY: 40, boardHalf: 30,
    keyL: 170, keyR: 330, ftY: 190, ftR: 60,
    lowPaintY: 120, raR: 40,
    r3: 237.5, cornerL: 30, cornerR: 470,
    deepR: 300, centerR: 60,
  };
  const VB = { x: -C.PAD, y: -C.PAD, w: C.W + 2 * C.PAD, h: C.H + 2 * C.PAD };
  const HASH_MARKS = [70, 80, 110, 140];
  const HASH_LEN = 8;
  const COACH_Y = 280;
  const COACH_LEN = 30;

  const round2 = v => Math.round(v * 100) / 100;
  const arcY = (r, x) => C.hoopY + Math.sqrt(r * r - (x - C.hoopX) ** 2);
  const BREAK_Y = round2(arcY(C.r3, C.cornerL));   // where the corner three meets the arc
  const ARC_KEY_Y = round2(arcY(C.r3, C.keyL));
  const DEEP_KEY_Y = round2(arcY(C.deepR, C.keyL));
  const DEEP_SIDE_Y = round2(arcY(C.deepR, 0));
  const RA_L = C.hoopX - C.raR;
  const RA_R = C.hoopX + C.raR;
  const A3 = `${C.r3},${C.r3} 0 0`;
  const AD = `${C.deepR},${C.deepR} 0 0`;
  const RA_SHAPE = `M${RA_L},${C.boardY} H${RA_R} V${C.hoopY} A${C.raR},${C.raR} 0 0 1 ${RA_L},${C.hoopY} Z`;

  const PATHS = {
    ra: RA_SHAPE,
    lowPaint: `M${C.keyL},0 H${C.keyR} V${C.lowPaintY} H${C.keyL} Z ${RA_SHAPE}`,
    highPaint: `M${C.keyL},${C.lowPaintY} H${C.keyR} V${C.ftY} H${C.keyL} Z`,
    lBase: `M${C.cornerL},0 H${C.keyL} V${BREAK_Y} H${C.cornerL} Z`,
    lWingMid: `M${C.cornerL},${BREAK_Y} H${C.keyL} V${ARC_KEY_Y} A${A3} 1 ${C.cornerL},${BREAK_Y} Z`,
    topMid: `M${C.keyL},${C.ftY} H${C.keyR} V${ARC_KEY_Y} A${A3} 1 ${C.keyL},${ARC_KEY_Y} Z`,
    rWingMid: `M${C.cornerR},${BREAK_Y} H${C.keyR} V${ARC_KEY_Y} A${A3} 0 ${C.cornerR},${BREAK_Y} Z`,
    rBase: `M${C.keyR},0 H${C.cornerR} V${BREAK_Y} H${C.keyR} Z`,
    lCorner: `M0,0 H${C.cornerL} V${BREAK_Y} H0 Z`,
    lWing3: `M0,${BREAK_Y} H${C.cornerL} A${A3} 0 ${C.keyL},${ARC_KEY_Y} V${DEEP_KEY_Y} A${AD} 1 0,${DEEP_SIDE_Y} Z`,
    top3: `M${C.keyL},${ARC_KEY_Y} A${A3} 0 ${C.keyR},${ARC_KEY_Y} V${DEEP_KEY_Y} A${AD} 1 ${C.keyL},${DEEP_KEY_Y} Z`,
    rWing3: `M${C.W},${BREAK_Y} H${C.cornerR} A${A3} 1 ${C.keyR},${ARC_KEY_Y} V${DEEP_KEY_Y} A${AD} 0 ${C.W},${DEEP_SIDE_Y} Z`,
    rCorner: `M${C.cornerR},0 H${C.W} V${BREAK_Y} H${C.cornerR} Z`,
    deep: `M0,${DEEP_SIDE_Y} A${AD} 0 ${C.W},${DEEP_SIDE_Y} V${C.H} H0 Z`,
  };

  // label: anchor of the zone label and the tooltip. box: sampling area for invented shots.
  // pull: [distance, keep] keeps only that share of sampled shots farther than distance from the rim.
  const ZONES = [
    { id: 'ra', name: 'Restricted area', group: 'paint', league: 0.64, label: [250, 76], compact: true, box: [212, 288, 42, 92], pull: [22, 0.45] },
    { id: 'lowPaint', name: 'Low paint', group: 'paint', league: 0.42, label: [250, 107], compact: true, box: [172, 328, 24, 118], pull: [70, 0.6] },
    { id: 'highPaint', name: 'High paint', group: 'paint', league: 0.41, label: [250, 156], box: [172, 328, 122, 188] },
    { id: 'lBase', name: 'Left baseline mid', group: 'mid', league: 0.41, label: [100, 70], box: [34, 168, 4, BREAK_Y] },
    { id: 'lWingMid', name: 'Left wing mid', group: 'mid', league: 0.40, label: [108, 194], box: [34, 168, BREAK_Y, ARC_KEY_Y] },
    { id: 'topMid', name: 'Top of key', group: 'mid', league: 0.40, label: [250, 268], box: [172, 328, 192, 290] },
    { id: 'rWingMid', name: 'Right wing mid', group: 'mid', league: 0.40, label: [392, 194], box: [332, 466, BREAK_Y, ARC_KEY_Y] },
    { id: 'rBase', name: 'Right baseline mid', group: 'mid', league: 0.41, label: [400, 70], box: [332, 466, 4, BREAK_Y] },
    { id: 'lCorner', name: 'Left corner three', group: 'three', league: 0.39, label: [15, 70], compact: true, vertical: true, box: [5, 25, 6, BREAK_Y] },
    { id: 'lWing3', name: 'Left wing three', group: 'three', league: 0.36, label: [88, 264], box: [4, 168, BREAK_Y, DEEP_KEY_Y], pull: [C.r3 + 28, 0.3] },
    { id: 'top3', name: 'Top of the arc', group: 'three', league: 0.35, label: [250, 322], box: [172, 328, ARC_KEY_Y, 352], pull: [C.r3 + 28, 0.3] },
    { id: 'rWing3', name: 'Right wing three', group: 'three', league: 0.36, label: [412, 264], box: [332, 496, BREAK_Y, DEEP_KEY_Y], pull: [C.r3 + 28, 0.3] },
    { id: 'rCorner', name: 'Right corner three', group: 'three', league: 0.39, label: [485, 70], compact: true, vertical: true, box: [475, 495, 6, BREAK_Y] },
    { id: 'deep', name: 'Deep three', group: 'three', league: 0.30, label: [250, 388], box: [110, 390, 310, 372], pull: [C.deepR + 28, 0.3] },
  ];
  const GROUP_NAMES = { paint: 'Paint', mid: 'Mid-range', three: 'Three-point' };

  // Invented roster. attempts and pct follow the order of ZONES.
  const PLAYERS = {
    dario: {
      first: 'Dario', last: 'Vance', number: 7, role: 'Guard', games: 24, seed: 7,
      attempts: [64, 28, 22, 14, 18, 20, 16, 12, 26, 52, 48, 44, 30, 18],
      pct: [0.69, 0.38, 0.45, 0.36, 0.44, 0.50, 0.31, 0.42, 0.46, 0.40, 0.33, 0.30, 0.43, 0.28],
    },
    kofi: {
      first: 'Kofi', last: 'Wendling', number: 21, role: 'Forward', games: 26, seed: 21,
      attempts: [70, 46, 30, 28, 26, 22, 24, 30, 18, 20, 16, 18, 22, 6],
      pct: [0.66, 0.45, 0.40, 0.47, 0.43, 0.36, 0.42, 0.50, 0.39, 0.35, 0.31, 0.33, 0.45, 0.17],
    },
    ilan: {
      first: 'Ilan', last: 'Corbeau', number: 34, role: 'Center', games: 25, seed: 34,
      attempts: [128, 62, 34, 10, 8, 12, 9, 11, 3, 4, 9, 3, 2, 0],
      pct: [0.72, 0.48, 0.38, 0.30, 0.38, 0.42, 0.33, 0.36, 0.33, 0.25, 0.33, 0, 0.5, 0],
    },
  };

  /* ---------- Language and number formatting ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fmt = (template, vars) => T(template).replace(/\{(\w+)\}/g, (_, key) => String(vars[key]));
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const NF = [0, 1, 2].map(d => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d }));
  const num = (v, d = 0) => NF[d].format(v);
  const pct = (rate, d = 1) => `${num(rate * 100, d)}%`;
  const signed = (v, d = 1) => {
    const a = Math.abs(v);
    return Number(a.toFixed(d)) === 0 ? num(0, d) : `${v > 0 ? '+' : '−'}${num(a, d)}`;
  };

  /* ---------- Heat scale ---------- */
  const STOPS = HEAT_STOPS.map(([d, hex]) => [d, [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))]);
  const HEAT_MIN = HEAT_STOPS[0][0];
  const HEAT_MAX = HEAT_STOPS[HEAT_STOPS.length - 1][0];
  function heat(delta) {
    const d = Math.min(HEAT_MAX, Math.max(HEAT_MIN, delta));
    for (let i = 1; i < STOPS.length; i++) {
      const [d1, c1] = STOPS[i];
      if (d <= d1) {
        const [d0, c0] = STOPS[i - 1];
        const t = (d - d0) / (d1 - d0);
        return `rgb(${c0.map((v, k) => Math.round(v + (c1[k] - v) * t)).join(',')})`;
      }
    }
    return HEAT_STOPS[HEAT_STOPS.length - 1][1];
  }

  /* ---------- Invented shot data (seeded, so every visit shows the same chart) ---------- */
  function mulberry32(seed) {
    let a = seed;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function classify(x, y) {
    const d = Math.hypot(x - C.hoopX, y - C.hoopY);
    if (x < C.cornerL || x > C.cornerR || d > C.r3) {
      if (d > C.deepR) return 'deep';
      if (y <= BREAK_Y) return x < C.hoopX ? 'lCorner' : 'rCorner';
      if (x < C.keyL) return 'lWing3';
      if (x > C.keyR) return 'rWing3';
      return 'top3';
    }
    if (x >= C.keyL && x <= C.keyR && y <= C.ftY) {
      const inRA = (y >= C.boardY && y <= C.hoopY && x >= RA_L && x <= RA_R) || (y > C.hoopY && d <= C.raR);
      if (inRA) return 'ra';
      return y <= C.lowPaintY ? 'lowPaint' : 'highPaint';
    }
    if (x < C.keyL) return y <= BREAK_Y ? 'lBase' : 'lWingMid';
    if (x > C.keyR) return y <= BREAK_Y ? 'rBase' : 'rWingMid';
    return 'topMid';
  }

  // A point counts only when it and four neighbours 4 units away fall in the same zone, so dots stay off the lines.
  const MARGIN_PROBES = [[-4, 0], [4, 0], [0, -4], [0, 4]];
  function samplePoint(zone, rng) {
    const [x0, x1, y0, y1] = zone.box;
    for (let i = 0; i < 400; i++) {
      const x = x0 + rng() * (x1 - x0);
      const y = y0 + rng() * (y1 - y0);
      if (classify(x, y) !== zone.id) continue;
      if (!MARGIN_PROBES.every(([dx, dy]) => classify(x + dx, y + dy) === zone.id)) continue;
      if (zone.pull && Math.hypot(x - C.hoopX, y - C.hoopY) > zone.pull[0] && rng() > zone.pull[1]) continue;
      return [x, y];
    }
    return zone.label;
  }

  function pickQuarter(rng) {
    let r = rng();
    for (let q = 0; q < QUARTER_WEIGHTS.length; q++) {
      r -= QUARTER_WEIGHTS[q];
      if (r <= 0) return q + 1;
    }
    return QUARTER_WEIGHTS.length;
  }

  function buildShots(player) {
    const rng = mulberry32(player.seed * 7919 + 1);
    const shots = [];
    ZONES.forEach((zone, zi) => {
      const att = player.attempts[zi];
      const makes = Math.round(att * player.pct[zi]);
      const results = Array.from({ length: att }, (_, i) => i < makes);
      for (let i = results.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [results[i], results[j]] = [results[j], results[i]];
      }
      for (const made of results) {
        const [x, y] = samplePoint(zone, rng);
        shots.push({ x, y, zone: zi, made, q: pickQuarter(rng), three: zone.group === 'three', dist: Math.hypot(x - C.hoopX, y - C.hoopY) });
      }
    });
    return shots;
  }

  const shotCache = new Map();
  function getShots(key) {
    if (!shotCache.has(key)) shotCache.set(key, buildShots(PLAYERS[key]));
    return shotCache.get(key);
  }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, String(v));
    return el;
  }

  /* ---------- Component ---------- */
  function mount(root) {
    const $ = sel => root.querySelector(sel);
    const svg = $('[data-sc-svg]');
    const layer = { zones: $('[data-sc-zones]'), lines: $('[data-sc-lines]'), labels: $('[data-sc-labels]'), dots: $('[data-sc-dots]') };
    const ring = $('[data-sc-ring]');
    const wrap = $('[data-sc-wrap]');
    const tip = $('[data-sc-tip]');
    const tipPart = name => tip.querySelector(`[data-tip="${name}"]`);
    const tipEls = {
      group: tipPart('group'), zone: tipPart('zone'), pct: tipPart('pct'), delta: tipPart('delta'),
      line: tipPart('line'), fill: tipPart('fill'), league: tipPart('league'), flag: tipPart('flag'),
    };
    const emptyEl = $('[data-sc-empty]');
    const countEl = $('[data-sc-count]');
    const resultSet = $('[data-sc-control="result"]');
    const legendZones = $('[data-legend="zones"]');
    const legendShots = $('[data-legend="shots"]');
    const makesEl = $('[data-sc-makes]');
    const missesEl = $('[data-sc-misses]');
    const ident = {
      name: $('[data-sc-name]'), first: $('[data-sc-first]'), last: $('[data-sc-last]'),
      num: $('[data-sc-num]'), role: $('[data-sc-role]'), meta: $('[data-sc-meta]'),
    };
    const statEls = Object.fromEntries(['fga', 'fg', 'efg', 'pps'].map(k => [k, { val: $(`[data-stat="${k}"]`), sub: $(`[data-sub="${k}"]`) }]));
    const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    const reduced = () => Boolean(motionQuery && motionQuery.matches);
    const canAnimate = typeof Element.prototype.animate === 'function';

    const state = {};
    root.querySelectorAll('[data-sc-control]').forEach(set => {
      const checked = set.querySelector('input:checked');
      state[set.dataset.scControl] = checked ? checked.value : 'all';
    });

    let zoneStats = ZONES.map(() => ({ att: 0, made: 0 }));
    let hoverId = null;
    let focusId = null;
    let pinId = null;
    let dismissed = false;
    let ready = false;
    let hasValues = false;
    let tweenRaf = 0;
    let readyRaf = 0;
    let clearTimer = 0;
    const shown = { fga: 0, fg: 0, efg: 0, pps: 0 };

    /* Static drawing */
    svg.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);

    const addLine = (d, cls) => layer.lines.append(svgEl('path', { d, class: cls }));
    addLine(`M0,0 H${C.W} V${C.H} H0 Z`, 'sc-line--edge');
    addLine(`M${C.keyL},0 V${C.ftY} H${C.keyR} V0`);
    addLine(`M${C.hoopX - C.ftR},${C.ftY} A${C.ftR},${C.ftR} 0 0 0 ${C.hoopX + C.ftR},${C.ftY}`);
    addLine(`M${C.hoopX - C.ftR},${C.ftY} A${C.ftR},${C.ftR} 0 0 1 ${C.hoopX + C.ftR},${C.ftY}`, 'sc-line--dash');
    addLine(`M${RA_L},${C.boardY} V${C.hoopY} A${C.raR},${C.raR} 0 0 0 ${RA_R},${C.hoopY} V${C.boardY}`);
    addLine(`M${C.cornerL},0 V${BREAK_Y} A${A3} 0 ${C.cornerR},${BREAK_Y} V0`);
    for (const y of HASH_MARKS) addLine(`M${C.keyL - HASH_LEN},${y} H${C.keyL} M${C.keyR},${y} H${C.keyR + HASH_LEN}`);
    addLine(`M0,${COACH_Y} H${COACH_LEN} M${C.W - COACH_LEN},${COACH_Y} H${C.W}`);
    addLine(`M${C.hoopX - C.centerR},${C.H} A${C.centerR},${C.centerR} 0 0 1 ${C.hoopX + C.centerR},${C.H}`);
    addLine(`M${C.hoopX - C.boardHalf},${C.boardY} H${C.hoopX + C.boardHalf}`, 'sc-line--board');
    addLine(`M${C.hoopX},${C.boardY} V${C.hoopY - C.hoopR}`);
    layer.lines.append(svgEl('circle', { cx: C.hoopX, cy: C.hoopY, r: C.hoopR }));
    const emblem = svgEl('g', { transform: `translate(${C.hoopX} ${C.H - 26})` });   // comet mark in the center circle
    emblem.append(svgEl('path', { d: 'M0,0 L-18,10 M2,5 L-12,15 M-2,-5 L-20,2' }), svgEl('circle', { cx: 6, cy: -4, r: 6 }));
    layer.lines.append(emblem);

    const zoneEls = ZONES.map((zone, i) => {
      const g = svgEl('g', { class: 'sc-zone', style: `--zd:${i * ZONE_STAGGER_MS}ms` });
      const fill = svgEl('path', {
        d: PATHS[zone.id], class: 'sc-zone__fill', 'fill-rule': 'evenodd',
        tabindex: 0, role: 'button', 'aria-pressed': 'false', 'data-zone': i,
      });
      const hatch = svgEl('path', { d: PATHS[zone.id], class: 'sc-zone__hatch', 'fill-rule': 'evenodd', fill: 'url(#sc-hatch)' });
      g.append(fill, hatch);
      layer.zones.append(g);

      const [lx, ly] = zone.label;
      const labelG = svgEl('g', { class: 'sc-labelg', transform: zone.vertical ? `rotate(-90 ${lx} ${ly})` : null });
      const pctText = svgEl('text', { class: zone.compact ? 'sc-label sc-label--sm' : 'sc-label', x: lx, y: zone.compact ? ly : ly - 6 });
      labelG.append(pctText);
      let subText = null;
      if (!zone.compact) {
        subText = svgEl('text', { class: 'sc-label__sub', x: lx, y: ly + 11 });
        labelG.append(subText);
      }
      layer.labels.append(labelG);
      return { g, fill, labelG, pctText, subText };
    });

    // Legend reads the same scale the zones use.
    $('[data-sc-bar]').style.background = `linear-gradient(90deg, ${HEAT_STOPS.map(([d, c]) => `${c} ${((d - HEAT_MIN) / (HEAT_MAX - HEAT_MIN)) * 100}%`).join(', ')})`;
    $('[data-sc-tick-min]').textContent = signed(HEAT_MIN, 0);
    $('[data-sc-tick-max]').textContent = signed(HEAT_MAX, 0);
    $('[data-sc-low]').textContent = fmt('Fewer than {n} attempts', { n: MIN_ATTEMPTS });
    tip.style.setProperty('--tip-gap', `${TIP_GAP}px`);

    /* Zones */
    const isOut = i => state.group !== 'all' && ZONES[i].group !== state.group;

    function paintZones() {
      zoneStats.forEach((s, i) => {
        const zone = ZONES[i];
        const el = zoneEls[i];
        const out = isOut(i);
        const low = s.att < MIN_ATTEMPTS;
        const rate = s.att ? s.made / s.att : 0;
        const delta = (rate - zone.league) * 100;
        el.g.classList.toggle('is-out', out);
        el.g.classList.toggle('is-low', low);
        el.labelG.classList.toggle('is-out', out);
        el.labelG.classList.toggle('is-low', low && !out);
        el.fill.style.fill = low ? LOW_FILL : heat(delta);
        el.fill.setAttribute('tabindex', out ? '-1' : '0');
        el.pctText.textContent = s.att ? `${num(rate * 100, 0)}%` : '—';
        if (el.subText) el.subText.textContent = s.att ? `${s.made}/${s.att}` : '';

        const name = T(zone.name);
        let label;
        if (!s.att) label = fmt('{zone}: no attempts', { zone: name });
        else if (low) label = fmt('{zone}: {made} of {att} made, {pct}, low volume', { zone: name, made: s.made, att: s.att, pct: pct(rate) });
        else label = fmt('{zone}: {made} of {att} made, {pct}, {delta} vs league', { zone: name, made: s.made, att: s.att, pct: pct(rate), delta: signed(delta) });
        el.fill.setAttribute('aria-label', label);
      });
    }

    /* Summary row */
    const STAT_FORMAT = {
      fga: v => num(Math.round(v)),
      fg: v => `${num(v, 1)}%`,
      efg: v => `${num(v, 1)}%`,
      pps: v => num(v, 2),
    };
    function paintStats() {
      for (const key in STAT_FORMAT) statEls[key].val.textContent = STAT_FORMAT[key](shown[key]);
    }
    function setSub(key, text, delta = 0, epsilon = Infinity) {
      const el = statEls[key].sub;
      el.textContent = text;
      el.classList.toggle('is-up', delta >= epsilon);
      el.classList.toggle('is-down', delta <= -epsilon);
    }

    function summarize(pool) {
      let made = 0, made3 = 0, lgFg = 0, lgEfg = 0, lgPps = 0;
      for (const s of pool) {
        const lg = ZONES[s.zone].league;
        if (s.made) { made++; if (s.three) made3++; }
        lgFg += lg;
        lgEfg += s.three ? lg * 1.5 : lg;
        lgPps += lg * (s.three ? 3 : 2);
      }
      const n = pool.length;
      if (!n) return { n: 0 };
      const fg = made / n;
      const efg = (made + 0.5 * made3) / n;
      const pps = (2 * made + made3) / n;
      return { n, fg, efg, pps, dFg: (fg - lgFg / n) * 100, dEfg: (efg - lgEfg / n) * 100, dPps: pps - lgPps / n };
    }

    function showSummary(sum, total) {
      cancelAnimationFrame(tweenRaf);
      if (!sum.n) {
        for (const key in statEls) { statEls[key].val.textContent = '—'; setSub(key, ''); }
        statEls.fga.val.textContent = num(0);
        setSub('fga', fmt('of {total}', { total: num(total) }));
        hasValues = false;
        return;
      }
      const player = PLAYERS[state.player];
      setSub('fga', sum.n < total ? fmt('of {total}', { total: num(total) }) : fmt('{n} per game', { n: num(total / player.games, 1) }));
      setSub('fg', fmt('{delta} vs lg', { delta: signed(sum.dFg) }), sum.dFg, 0.05);
      setSub('efg', fmt('{delta} vs lg', { delta: signed(sum.dEfg) }), sum.dEfg, 0.05);
      setSub('pps', fmt('{delta} vs lg', { delta: signed(sum.dPps, 2) }), sum.dPps, 0.005);

      const target = { fga: sum.n, fg: sum.fg * 100, efg: sum.efg * 100, pps: sum.pps };
      if (!hasValues || !ready || reduced()) {
        Object.assign(shown, target);
        paintStats();
        hasValues = true;
        return;
      }
      const from = { ...shown };
      const t0 = performance.now();
      const step = now => {
        const t = Math.min(1, (now - t0) / TWEEN_MS);
        const e = 1 - (1 - t) ** 3;
        for (const key in target) shown[key] = from[key] + (target[key] - from[key]) * e;
        paintStats();
        if (t < 1) tweenRaf = requestAnimationFrame(step);
      };
      tweenRaf = requestAnimationFrame(step);
    }

    /* Shot dots */
    function drawDots(list, animate) {
      clearTimeout(clearTimer);
      const ordered = [...list].sort((a, b) => a.made - b.made);   // misses first, makes on top
      const frag = document.createDocumentFragment();
      const els = ordered.map(s => {
        const dot = svgEl('circle', {
          cx: round2(s.x), cy: round2(s.y),
          r: s.made ? DOT_RADIUS_MAKE : DOT_RADIUS_MISS,
          class: s.made ? 'sc-dot sc-dot--make' : 'sc-dot sc-dot--miss',
        });
        frag.append(dot);
        return dot;
      });
      layer.dots.replaceChildren(frag);
      if (!animate || !ready || reduced() || !canAnimate) return;
      ordered.forEach((s, i) => {
        els[i].animate(
          [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1)' }],
          { duration: DOT_DURATION_MS, delay: Math.min(1, s.dist / DOT_REACH) * DOT_STAGGER_MS, easing: EASE_POP, fill: 'backwards' },
        );
      });
    }

    function clearDots() {
      clearTimeout(clearTimer);
      clearTimer = setTimeout(() => layer.dots.replaceChildren(), DOTS_CLEAR_MS);
    }

    /* Main render */
    function render({ animateDots = true } = {}) {
      const shots = getShots(state.player);
      const quarter = state.quarter === 'all' ? 0 : Number(state.quarter);
      zoneStats = ZONES.map(() => ({ att: 0, made: 0 }));
      const pool = [];
      for (const s of shots) {
        if (quarter && s.q !== quarter) continue;
        const zs = zoneStats[s.zone];
        zs.att++;
        if (s.made) zs.made++;
        if (!isOut(s.zone)) pool.push(s);
      }
      paintZones();
      showSummary(summarize(pool), shots.length);

      const shotView = state.view === 'shots';
      const visible = shotView
        ? pool.filter(s => state.result === 'all' || (state.result === 'made') === s.made)
        : [];
      if (shotView) drawDots(visible, animateDots);
      else clearDots();

      const makes = pool.filter(s => s.made).length;
      makesEl.textContent = num(makes);
      missesEl.textContent = num(pool.length - makes);

      if (shotView) countEl.textContent = fmt('Showing {shown} of {total} shots', { shown: num(visible.length), total: num(shots.length) });
      else countEl.textContent = pool.length === 1 ? T('1 shot charted') : fmt('{n} shots charted', { n: num(pool.length) });

      emptyEl.hidden = (shotView ? visible.length : pool.length) > 0;

      if (pinId != null && isOut(pinId)) { pinId = null; syncPressed(); }
      if (hoverId != null && isOut(hoverId)) hoverId = null;
      refreshTip();
    }

    function applyView() {
      const shotView = state.view === 'shots';
      root.classList.toggle('is-shots', shotView);
      resultSet.disabled = !shotView;
      legendZones.hidden = shotView;
      legendShots.hidden = !shotView;
    }

    function updateIdentity(animate) {
      const player = PLAYERS[state.player];
      ident.first.textContent = T(player.first);
      ident.last.textContent = T(player.last);
      ident.num.textContent = `#${player.number}`;
      ident.role.textContent = T(player.role);
      if (!animate || reduced() || !canAnimate) return;
      [ident.name, ident.meta].forEach((el, i) => {
        el.animate(
          [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
          { duration: IDENTITY_MS, delay: i * IDENTITY_STAGGER_MS, easing: EASE_OUT, fill: 'backwards' },
        );
      });
    }

    /* Tooltip */
    function fillTip(i) {
      const zone = ZONES[i];
      const s = zoneStats[i];
      const rate = s.att ? s.made / s.att : 0;
      const delta = (rate - zone.league) * 100;
      const league = fmt('League {pct}', { pct: pct(zone.league) });
      tipEls.group.textContent = T(GROUP_NAMES[zone.group]);
      tipEls.zone.textContent = T(zone.name);
      tipEls.pct.textContent = s.att ? pct(rate) : '—';
      tipEls.delta.textContent = s.att ? fmt('{delta} vs league', { delta: signed(delta) }) : '';
      tipEls.delta.classList.toggle('is-up', s.att > 0 && delta >= 0.05);
      tipEls.delta.classList.toggle('is-down', s.att > 0 && delta <= -0.05);
      tipEls.line.textContent = s.att
        ? `${fmt('{made} of {att} made', { made: s.made, att: s.att })} · ${league}`
        : `${T('No attempts')} · ${league}`;
      tipEls.flag.hidden = !(s.att > 0 && s.att < MIN_ATTEMPTS);
      tipEls.fill.style.width = `${rate * 100}%`;
      tipEls.fill.style.background = s.att >= MIN_ATTEMPTS ? heat(delta) : 'rgba(243,237,226,.45)';
      tipEls.league.style.left = `${zone.league * 100}%`;
    }

    function placeTip(i) {
      const sb = svg.getBoundingClientRect();
      const wb = wrap.getBoundingClientRect();
      if (!sb.width) return;
      const [lx, ly] = ZONES[i].label;
      const k = sb.width / VB.w;
      const ax = sb.left - wb.left + (lx - VB.x) * k;
      const ay = sb.top - wb.top + (ly - VB.y) * k;
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      const x = Math.min(Math.max(ax, tw / 2 + TIP_EDGE), wb.width - tw / 2 - TIP_EDGE);
      const arrowLimit = Math.max(0, tw / 2 - 18);
      tip.classList.toggle('is-below', ay - th - TIP_GAP < 0);
      tip.style.left = `${x}px`;
      tip.style.top = `${ay}px`;
      tip.style.setProperty('--arrow-x', `${Math.max(-arrowLimit, Math.min(arrowLimit, ax - x))}px`);
    }

    function activeZone() {
      return pinId ?? hoverId ?? focusId;
    }

    function refreshTip() {
      const i = activeZone();
      ring.classList.toggle('is-on', i != null);
      if (i != null) ring.setAttribute('d', PATHS[ZONES[i].id]);
      if (i == null || dismissed) {
        tip.classList.remove('is-on');
        return;
      }
      fillTip(i);
      const wasOn = tip.classList.contains('is-on');
      if (!wasOn) tip.style.transition = 'none';   // appear in place instead of gliding from the last spot
      placeTip(i);
      if (!wasOn) {
        void tip.offsetWidth;
        tip.style.transition = '';
      }
      tip.classList.add('is-on');
    }

    function syncPressed() {
      zoneEls.forEach((el, i) => el.fill.setAttribute('aria-pressed', String(pinId === i)));
    }

    function zoneIndexOf(target) {
      const el = target && typeof target.closest === 'function' ? target.closest('[data-zone]') : null;
      return el && layer.zones.contains(el) ? Number(el.dataset.zone) : null;
    }

    function togglePin(i) {
      pinId = pinId === i ? null : i;
      dismissed = false;
      syncPressed();
      refreshTip();
    }

    /* Events */
    layer.zones.addEventListener('pointerover', e => {
      if (e.pointerType === 'touch') return;
      const i = zoneIndexOf(e.target);
      if (i == null) return;
      hoverId = i;
      dismissed = false;
      refreshTip();
    });
    layer.zones.addEventListener('pointerout', e => {
      if (e.pointerType === 'touch') return;
      const i = zoneIndexOf(e.target);
      if (i == null || hoverId !== i || zoneIndexOf(e.relatedTarget) === i) return;
      hoverId = null;
      refreshTip();
    });
    layer.zones.addEventListener('focusin', e => {
      const i = zoneIndexOf(e.target);
      if (i == null) return;
      focusId = i;
      dismissed = false;
      refreshTip();
    });
    layer.zones.addEventListener('focusout', e => {
      if (zoneIndexOf(e.target) === focusId) focusId = null;
      refreshTip();
    });
    layer.zones.addEventListener('click', e => {
      const i = zoneIndexOf(e.target);
      if (i != null) togglePin(i);
    });
    layer.zones.addEventListener('keydown', e => {
      const i = zoneIndexOf(e.target);
      if (i == null || (e.key !== 'Enter' && e.key !== ' ')) return;
      e.preventDefault();
      togglePin(i);
    });
    root.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || activeZone() == null || dismissed) return;
      pinId = null;
      dismissed = true;
      syncPressed();
      refreshTip();
    });
    const onDocPointer = e => {
      if (pinId == null || zoneIndexOf(e.target) != null) return;
      pinId = null;
      syncPressed();
      refreshTip();
    };
    document.addEventListener('pointerdown', onDocPointer);

    root.addEventListener('change', e => {
      const input = e.target;
      const set = input.closest('[data-sc-control]');
      if (!set || input.type !== 'radio') return;
      const key = set.dataset.scControl;
      state[key] = input.value;
      if (key === 'player') updateIdentity(true);
      if (key === 'view') applyView();
      render();
    });

    $('[data-sc-reset]').addEventListener('click', () => {
      for (const key of ['group', 'quarter', 'result']) {
        state[key] = 'all';
        root.querySelectorAll(`[data-sc-control="${key}"] input`).forEach(input => { input.checked = input.value === 'all'; });
      }
      render();
    });

    const resizeObserver = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => { if (tip.classList.contains('is-on')) { const i = activeZone(); if (i != null) placeTip(i); } })
      : null;
    if (resizeObserver) resizeObserver.observe(wrap);

    /* First paint, then enable transitions */
    updateIdentity(false);
    applyView();
    render({ animateDots: false });
    readyRaf = requestAnimationFrame(() => {
      readyRaf = requestAnimationFrame(() => {
        ready = true;
        root.classList.add('is-ready');
      });
    });

    return function destroy() {
      cancelAnimationFrame(tweenRaf);
      cancelAnimationFrame(readyRaf);
      clearTimeout(clearTimer);
      document.removeEventListener('pointerdown', onDocPointer);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }

  // Each root keeps its teardown function; a framework port calls it on unmount.
  document.querySelectorAll(ROOT_SELECTOR).forEach(root => {
    root.shotChartDestroy = mount(root);
  });
})();
