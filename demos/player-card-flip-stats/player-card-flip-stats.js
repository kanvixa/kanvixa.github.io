'use strict';

/* ---------- Options ---------- */
const CARD_SELECTOR = '[data-player-card]';
const FLIPPED_CLASS = 'is-flipped';  // put it on a card in the markup to start on the stats side
const DRAWN_CLASS = 'is-drawn';
const MAX_TILT_DEG = 12;        // tilt when the pointer is at a card edge
const FOCUS_POINT = [30, 22];   // where the sheen sits while a card has keyboard focus (% of the card)
const FOCUS_ACTIVE = 0.8;       // sheen strength on keyboard focus
const EASE = 0.14;              // share of the remaining distance covered per frame
const SETTLE = 0.02;            // below this difference a value snaps to its target
const IDLE_PERIOD_MS = 7200;    // one loop of the idle sheen on touch screens
const IDLE_TILT_DEG = 3.5;
const IDLE_ACTIVE = 0.45;       // sheen strength during the idle loop
const IDLE_PHASE_STEP = 2.2;    // offset between cards so they do not move in sync
const RADAR_AXES = ['Shooting', 'Passing', 'Defense', 'Rebounding', 'Athleticism', 'IQ'];
const RADAR_RADIUS = 56;
const RADAR_RINGS = 4;
const RADAR_VIEWBOX = '-122 -80 244 160';
// Label placement per axis, clockwise from the top vertex (offsets in radar units).
const RADAR_LABELS = [
  { anchor: 'middle', dx: 0, dy: -10, inline: true },
  { anchor: 'start', dx: 8, dy: -6 },
  { anchor: 'start', dx: 8, dy: 2 },
  { anchor: 'middle', dx: 0, dy: 18, inline: true },
  { anchor: 'end', dx: -8, dy: 2 },
  { anchor: 'end', dx: -8, dy: -6 },
];
const SPARK_W = 120;
const SPARK_H = 34;
const SPARK_PAD = 4;
// Resting sheen: light from the upper left, no tilt.
const REST = { px: 38, py: 26, rx: 0, ry: 0, active: 0 };

const SVG_NS = 'http://www.w3.org/2000/svg';
const KEYS = Object.keys(REST);
const translate = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

function media(query) {
  return typeof window.matchMedia === 'function' ? window.matchMedia(query) : null;
}

function onMediaChange(mql, fn, signal) {
  if (mql && typeof mql.addEventListener === 'function') mql.addEventListener('change', fn, { signal });
}

// Keeps the decimals written in the markup and uses the decimal comma in Portuguese.
function formatNumber(raw) {
  const decimals = (String(raw).split('.')[1] || '').length;
  const value = Number(raw);
  if (!Number.isFinite(value)) return String(raw);
  try {
    return value.toLocaleString(LOCALE, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  } catch {
    return value.toFixed(decimals);
  }
}

function svgEl(tag, attrs, parent) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
  if (parent) parent.appendChild(node);
  return node;
}

function vertex(index, radius) {
  const angle = (Math.PI / 3) * index - Math.PI / 2;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
}

const fmt = n => n.toFixed(1);
const toPoints = pts => pts.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' ');

/* ---------- Hexagon attribute radar ---------- */
function buildRadar(host) {
  const values = host.dataset.values.split(',').map(v => clamp(Number(v) || 0));
  const svg = svgEl('svg', { viewBox: RADAR_VIEWBOX, class: 'radar__svg', 'aria-hidden': 'true', focusable: 'false' });

  for (let ring = 1; ring <= RADAR_RINGS; ring++) {
    const r = (RADAR_RADIUS * ring) / RADAR_RINGS;
    svgEl('polygon', { class: 'radar__ring', points: toPoints(RADAR_AXES.map((_, i) => vertex(i, r))) }, svg);
  }
  RADAR_AXES.forEach((_, i) => {
    const [x, y] = vertex(i, RADAR_RADIUS);
    svgEl('line', { class: 'radar__axis', x1: 0, y1: 0, x2: fmt(x), y2: fmt(y) }, svg);
  });

  const shape = values.map((v, i) => vertex(i, (RADAR_RADIUS * v) / 100));
  svgEl('path', {
    class: 'radar__shape',
    d: `M${shape.map(([x, y]) => `${fmt(x)} ${fmt(y)}`).join(' L')} Z`,
    pathLength: 100,
  }, svg);
  shape.forEach(([x, y], i) => svgEl('circle', { class: 'radar__dot', cx: fmt(x), cy: fmt(y), r: 2.6, style: `--d:${i}` }, svg));

  RADAR_AXES.forEach((axis, i) => {
    const [vx, vy] = vertex(i, RADAR_RADIUS);
    const layout = RADAR_LABELS[i];
    const x = fmt(vx + layout.dx);
    const text = svgEl('text', { x, y: fmt(vy + layout.dy), 'text-anchor': layout.anchor }, svg);
    svgEl('tspan', { class: 'radar__name' }, text).textContent = translate(axis);
    const valueAttrs = layout.inline ? { class: 'radar__val', dx: 4 } : { class: 'radar__val', x, dy: 12 };
    svgEl('tspan', valueAttrs, text).textContent = String(values[i]);
  });

  host.appendChild(svg);
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', `${translate('Attribute ratings')}: ${RADAR_AXES.map((a, i) => `${translate(a)} ${values[i]}`).join(', ')}`);
  return svg;
}

/* ---------- Career sparkline ---------- */
let sparkCount = 0;

function buildSpark(host) {
  const raw = host.dataset.values.split(',');
  const values = raw.map(Number);
  const min = Math.min(...values);
  const span = Math.max(...values) - min || 1;
  const stepX = (SPARK_W - SPARK_PAD * 2) / Math.max(values.length - 1, 1);
  const pts = values.map((v, i) => [SPARK_PAD + i * stepX, SPARK_H - SPARK_PAD - ((v - min) / span) * (SPARK_H - SPARK_PAD * 2)]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`).join(' ');
  const [firstX] = pts[0];
  const [lastX, lastY] = pts[pts.length - 1];
  const gradientId = `pc-spark-${++sparkCount}`;

  const svg = svgEl('svg', { viewBox: `0 0 ${SPARK_W} ${SPARK_H}`, class: 'spark__svg', 'aria-hidden': 'true', focusable: 'false' });
  const gradient = svgEl('linearGradient', { id: gradientId, x1: 0, y1: 0, x2: 0, y2: 1 }, svgEl('defs', {}, svg));
  svgEl('stop', { offset: 0, class: 'spark__stop' }, gradient);
  svgEl('stop', { offset: 1, class: 'spark__stop spark__stop--end' }, gradient);
  svgEl('path', { class: 'spark__area', d: `${line} L${fmt(lastX)} ${SPARK_H} L${fmt(firstX)} ${SPARK_H} Z`, fill: `url(#${gradientId})` }, svg);
  svgEl('path', { class: 'spark__line', d: line, pathLength: 100 }, svg);
  svgEl('circle', { class: 'spark__dot', cx: fmt(lastX), cy: fmt(lastY), r: 3 }, svg);

  host.appendChild(svg);
  host.setAttribute('role', 'img');
  host.setAttribute('aria-label', `${translate('Career points per game by season')}: ${raw.map(formatNumber).join(', ')}`);
  return svg;
}

/* ---------- Cards ---------- */
function initPlayerCards(scope = document) {
  const roots = [...scope.querySelectorAll(CARD_SELECTOR)];
  if (!roots.length) return () => {};

  const controller = new AbortController();
  const { signal } = controller;
  const reduceMQ = media('(prefers-reduced-motion: reduce)');
  const fineMQ = media('(hover: hover) and (pointer: fine)');
  const prefersReduced = () => !!(reduceMQ && reduceMQ.matches);
  const idleMode = () => !prefersReduced() && !(fineMQ && fineMQ.matches);
  let raf = 0;
  let alive = true;

  scope.querySelectorAll('[data-num]').forEach(node => { node.textContent = formatNumber(node.dataset.num); });

  // Cards that start flipped show their charts already drawn. The class goes on before the
  // chart elements exist, so they appear in their final state without a draw-in.
  roots
    .filter(root => root.classList.contains(FLIPPED_CLASS))
    .forEach(root => root.querySelectorAll('[data-draw]').forEach(node => node.classList.add(DRAWN_CLASS)));

  const built = [
    ...[...scope.querySelectorAll('[data-radar]')].map(buildRadar),
    ...[...scope.querySelectorAll('[data-spark]')].map(buildSpark),
  ];

  const cards = roots.map((root, index) => ({
    root,
    hit: root.querySelector('.pcard__hit'),
    front: root.querySelector('.pcard__face--front'),
    back: root.querySelector('.pcard__face--back'),
    draws: [...root.querySelectorAll('[data-draw]')],
    name: root.dataset.player || '',
    cur: { ...REST },
    target: { ...REST },
    hovered: false,
    focused: false,
    visible: true,
    flipped: root.classList.contains(FLIPPED_CLASS),
    phase: index * IDLE_PHASE_STEP,
  }));

  function render(card) {
    const style = card.root.style;
    style.setProperty('--px', card.cur.px.toFixed(2));
    style.setProperty('--py', card.cur.py.toFixed(2));
    style.setProperty('--rx', card.cur.rx.toFixed(2));
    style.setProperty('--ry', card.cur.ry.toFixed(2));
    style.setProperty('--active', card.cur.active.toFixed(3));
  }

  function kick() {
    if (alive && !raf && !document.hidden) raf = requestAnimationFrame(frame);
  }

  // Reduced motion jumps straight to the target; otherwise the frame loop eases toward it.
  function schedule(card) {
    if (prefersReduced()) {
      Object.assign(card.cur, card.target);
      render(card);
    } else {
      kick();
    }
  }

  function aim(card, xPct, yPct, strength) {
    const tilt = prefersReduced() ? 0 : MAX_TILT_DEG;
    card.target.px = xPct;
    card.target.py = yPct;
    card.target.ry = (xPct / 50 - 1) * tilt;
    card.target.rx = (1 - yPct / 50) * tilt;
    card.target.active = strength;
    schedule(card);
  }

  function rest(card) {
    Object.assign(card.target, REST);
    schedule(card);
  }

  function idleTarget(card, now) {
    const a = (now / IDLE_PERIOD_MS) * Math.PI * 2 + card.phase;
    card.target.px = 50 + Math.sin(a) * 34;
    card.target.py = 50 + Math.cos(a * 0.8) * 24;
    card.target.ry = Math.sin(a) * IDLE_TILT_DEG;
    card.target.rx = -Math.cos(a * 0.8) * IDLE_TILT_DEG * 0.6;
    card.target.active = IDLE_ACTIVE;
  }

  function step(card) {
    let moving = false;
    let changed = false;
    for (const key of KEYS) {
      const diff = card.target[key] - card.cur[key];
      if (diff === 0) continue;
      changed = true;
      if (Math.abs(diff) > SETTLE) {
        card.cur[key] += diff * EASE;
        moving = true;
      } else {
        card.cur[key] = card.target[key];
      }
    }
    if (changed) render(card);
    return moving;
  }

  function frame(now) {
    raf = 0;
    const idle = idleMode();
    let busy = false;
    for (const card of cards) {
      if (!card.visible) continue;
      if (idle && !card.hovered && !card.focused) {
        idleTarget(card, now);
        busy = true;
      }
      if (step(card)) busy = true;
    }
    if (busy) kick();
  }

  function updateLabel(card) {
    const action = translate(card.flipped ? 'Show front' : 'Show stats');
    card.hit.setAttribute('aria-label', card.name ? `${action}: ${card.name}` : action);
  }

  // Class, hidden face and button label always follow card.flipped.
  function syncSide(card) {
    card.root.classList.toggle(FLIPPED_CLASS, card.flipped);
    card.front.setAttribute('aria-hidden', String(card.flipped));
    card.back.setAttribute('aria-hidden', String(!card.flipped));
    updateLabel(card);
  }

  function flip(card) {
    card.flipped = !card.flipped;
    syncSide(card);
    if (card.flipped) {
      // Restart the radar and sparkline draw-in each time the back turns into view.
      card.draws.forEach(node => node.classList.remove(DRAWN_CLASS));
      void card.back.offsetWidth;
      card.draws.forEach(node => node.classList.add(DRAWN_CLASS));
    }
  }

  function isFocusVisible(el) {
    try { return el.matches(':focus-visible'); } catch { return true; }
  }

  for (const card of cards) {
    const { root, hit } = card;
    syncSide(card);
    render(card);

    root.addEventListener('pointermove', event => {
      if (event.pointerType === 'touch') return;
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      card.hovered = true;
      aim(card, clamp(((event.clientX - rect.left) / rect.width) * 100), clamp(((event.clientY - rect.top) / rect.height) * 100), 1);
    }, { signal });

    root.addEventListener('pointerleave', () => {
      card.hovered = false;
      if (card.focused) aim(card, FOCUS_POINT[0], FOCUS_POINT[1], FOCUS_ACTIVE);
      else rest(card);
    }, { signal });

    hit.addEventListener('focus', () => {
      if (!isFocusVisible(hit)) return;
      card.focused = true;
      if (!card.hovered) aim(card, FOCUS_POINT[0], FOCUS_POINT[1], FOCUS_ACTIVE);
    }, { signal });

    hit.addEventListener('blur', () => {
      card.focused = false;
      if (!card.hovered) rest(card);
    }, { signal });

    hit.addEventListener('click', () => flip(card), { signal });
  }

  let observer = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const card = cards.find(c => c.root === entry.target);
        if (card) card.visible = entry.isIntersecting;
      }
      kick();
    }, { rootMargin: '64px' });
    cards.forEach(card => observer.observe(card.root));
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else {
      kick();
    }
  }, { signal });

  const resetAll = () => cards.forEach(card => { card.hovered = false; rest(card); });
  onMediaChange(reduceMQ, resetAll, signal);
  onMediaChange(fineMQ, resetAll, signal);

  kick(); // on touch screens this starts the idle sheen; with a mouse the loop stops at once

  return function destroy() {
    alive = false;
    controller.abort();
    if (observer) observer.disconnect();
    cancelAnimationFrame(raf);
    raf = 0;
    built.forEach(svg => svg.remove());
    scope.querySelectorAll('[data-radar], [data-spark]').forEach(host => {
      host.removeAttribute('role');
      host.removeAttribute('aria-label');
      host.classList.remove(DRAWN_CLASS);
    });
    for (const card of cards) {
      KEYS.forEach(key => card.root.style.removeProperty(`--${key}`));
      card.root.classList.remove(FLIPPED_CLASS);
    }
  };
}

initPlayerCards(document);
