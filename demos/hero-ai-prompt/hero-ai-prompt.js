'use strict';

/* ---------- Options ---------- */
const PL_SELECTOR = '[data-promptline]';
const PL_MAX_CHARS = 500;             // also written to the textarea's maxlength
const PL_STREAM_CPS = 120;            // characters per second when a log label streams in
const PL_STEP_MS = 360;               // pause after a log label has streamed, before the step completes
const PL_BLOCK_MS = 440;              // same, for steps that place a block in the preview
const PL_JITTER = 0.4;                // random spread on step times; 0 makes every build identical
const PL_TYPE_TICK_MS = 22;           // a picked suggestion types two characters per tick
const PL_TEXTAREA_MAX_PX = 176;       // the prompt grows with its text up to this height, then scrolls
const PL_COMPLETE_MS = 1100;          // one-shot flash on the prompt box when a build finishes
const PL_ERROR_MS = 3600;             // how long the empty-prompt message stays
const PL_DOMAIN = 'velquin.app';      // shown in the preview address bar
const PL_EXAMPLE = 'habit';           // blueprint shown as the finished example on load; its starter prompt fills the box

const PL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const PL_STATE_LABEL = { done: 'Done', todo: 'In progress', warn: 'Needs attention' };
const PL_STATUS = {
  example: ['Example build', 'example'],
  empty: ['Empty', 'example'],
  building: ['Building', 'building'],
  done: ['Live', 'live'],
  stopped: ['Stopped', 'stopped'],
};
const PL_MAP = {
  land: 'M0 130V78C40 70 60 96 100 88C140 80 150 54 190 60C230 66 250 90 300 82V130Z',
  route: 'M40 80C80 60 110 52 150 62S230 92 262 80',
  stops: [[40, 80], [150, 62], [262, 80]],
};

/* Each blueprint is one mini app. Strings are English and go through kxT when rendered. */
const PL_BLUEPRINTS = {
  habit: {
    name: 'Habiloom', slug: 'habiloom', intent: 'habit tracker', accent: 'violet', records: 42,
    keywords: ['habit', 'streak', 'routine', 'wellness', 'habito', 'rotina', 'sequencia'],
    blocks: [
      { type: 'appbar', comp: 'AppBar', span: 'full', sub: 'Tuesday · 4 of 6 habits done', initials: 'AM' },
      { type: 'ring', comp: 'ProgressRing', span: 'third', label: 'Today', pct: 67, caption: '4 of 6 done' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Current streak', value: '23 days', note: '+3 this week', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Best streak', value: '41 days', note: '18 days to beat it' },
      { type: 'bars', comp: 'WeekChart', span: 'half', label: 'Habits per day', values: [5, 6, 4, 6, 3, 6, 4], labels: PL_DAYS, highlight: 5, caption: 'Best day: Saturday' },
      { type: 'list', comp: 'HabitList', span: 'half', label: "Today's habits", rows: [
        { name: 'Morning run', meta: '5 km', end: '6:40', state: 'done' },
        { name: 'Read', meta: '20 pages', end: '8:15', state: 'done' },
        { name: 'Drink water', meta: '1.2 of 2 L', end: '60%', state: 'todo' },
        { name: 'Meditate', meta: '10 min', end: '12:30', state: 'done' },
        { name: 'Journal', meta: 'Before bed', end: '22:00', state: 'todo' },
      ] },
      { type: 'cta', comp: 'PrimaryButton', span: 'full', label: 'Log a habit' },
    ],
  },
  cafe: {
    name: 'Copperwhisk', slug: 'copperwhisk', intent: 'order-ahead app', accent: 'rose', records: 64,
    keywords: ['coffee', 'cafe', 'order', 'menu', 'bakery', 'restaurant', 'pedido', 'cardapio', 'padaria', 'restaurante'],
    blocks: [
      { type: 'appbar', comp: 'AppBar', span: 'full', sub: 'Pickup at Harbor Street · ready in 8 min', initials: 'JR' },
      { type: 'stat', comp: 'PointsCard', span: 'third', label: 'Reward points', value: '1,240', note: 'Free drink at 1,500', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Pickup wait', value: '8 min', note: '3 min faster than usual', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Your usual', value: 'Oat flat white', note: 'Ordered 14 times' },
      { type: 'list', comp: 'MenuList', span: 'half', label: 'Popular now', rows: [
        { name: 'Oat flat white', meta: 'Hot · 12 oz', end: '$4.60', state: 'item' },
        { name: 'Cardamom bun', meta: 'Baked at 6:00', end: '$3.80', state: 'item' },
        { name: 'Cold brew tonic', meta: 'Iced · 16 oz', end: '$5.20', state: 'item' },
        { name: 'Matcha cloud', meta: 'Hot · 12 oz', end: '$5.40', state: 'item' },
      ] },
      { type: 'bars', comp: 'BusyHours', span: 'half', label: 'Busy hours today', values: [3, 6, 9, 7, 4, 5, 8], labels: ['7', '8', '9', '10', '11', '12', '13'], highlight: 2, caption: 'Quietest at 11:00' },
      { type: 'cta', comp: 'CheckoutButton', span: 'full', label: 'Checkout · $13.60' },
    ],
  },
  standup: {
    name: 'Huddlewick', slug: 'huddlewick-standup', intent: 'team standup board', accent: 'sky', records: 31,
    keywords: ['standup', 'stand-up', 'team', 'sprint', 'daily', 'scrum', 'equipe', 'reuniao'],
    blocks: [
      { type: 'appbar', comp: 'AppBar', span: 'full', sub: 'Sprint 14 · day 6 of 10', initials: 'LK' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Shipped', value: '18', note: '+5 vs last sprint', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'In review', value: '7', note: '3 waiting on you' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Blockers', value: '2', note: 'Needs attention', tone: 'warn' },
      { type: 'line', comp: 'BurndownChart', span: 'half', label: 'Burndown', points: [64, 58, 55, 47, 41, 36], caption: '36 points left · on track' },
      { type: 'list', comp: 'UpdateFeed', span: 'half', label: 'Latest updates', rows: [
        { name: 'Payments API v2', meta: 'Lina', end: 'Merged', state: 'done' },
        { name: 'Onboarding copy', meta: 'Tomás', end: 'In review', state: 'todo' },
        { name: 'Search filters', meta: 'Priya', end: 'Blocked', state: 'warn', alert: true },
        { name: 'Billing emails', meta: 'Noor', end: 'Merged', state: 'done' },
      ] },
      { type: 'cta', comp: 'PrimaryButton', span: 'full', label: 'Post my update' },
    ],
  },
  travel: {
    name: 'Roamquill', slug: 'roamquill-trip', intent: 'trip planner', accent: 'violet', records: 26,
    keywords: ['travel', 'trip', 'itinerar', 'vacation', 'flight', 'hotel', 'viage', 'roteiro', 'ferias', 'passeio'],
    blocks: [
      { type: 'appbar', comp: 'AppBar', span: 'full', sub: 'Selvane Coast · 5 days · 2 travelers', initials: 'SB' },
      { type: 'route', comp: 'RouteMap', span: 'wide', label: 'Route', stops: ['Marrow Bay', 'Cliff Town', 'Vale Rosa'], caption: '214 km · 3 stops · mostly by train' },
      { type: 'stat', comp: 'BudgetCard', span: 'third', label: 'Budget left', value: '€640', note: 'of €1,800 planned', tone: 'up' },
      { type: 'list', comp: 'DayPlan', span: 'half', label: 'Day 2', rows: [
        { name: 'Train to Cliff Town', meta: '09:10', end: 'Booked', state: 'done' },
        { name: 'Coastal trail walk', meta: '11:00 · 6 km', end: 'Free', state: 'todo' },
        { name: 'Lunch at Casa Ondina', meta: '13:30', end: 'Reserved', state: 'done' },
        { name: 'Sunset viewpoint', meta: '19:45', end: 'Free', state: 'todo' },
      ] },
      { type: 'bars', comp: 'SpendChart', span: 'half', label: 'Spend per day', values: [320, 210, 180, 260, 190], labels: ['D1', 'D2', 'D3', 'D4', 'D5'], highlight: 1, caption: 'Average €232 a day' },
      { type: 'cta', comp: 'ShareButton', span: 'full', label: 'Share itinerary' },
    ],
  },
  finance: {
    name: 'Tallowmint', slug: 'tallowmint', intent: 'finance overview', accent: 'sky', records: 118,
    keywords: ['financ', 'budget', 'money', 'expense', 'spending', 'saving', 'orcamento', 'gasto', 'dinheiro', 'despesa', 'economi'],
    blocks: [
      { type: 'appbar', comp: 'AppBar', span: 'full', sub: 'May overview · synced 2 min ago', initials: 'DV' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Net worth', value: '$48,210', note: '+2.4% this month', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Spent in May', value: '$2,318', note: '$412 under plan', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Saved', value: '$1,150', note: 'Goal: $1,500' },
      { type: 'line', comp: 'TrendChart', span: 'half', label: 'Net worth, 6 months', points: [41.2, 42.8, 43.1, 45.6, 46.9, 48.2], caption: '+$7,010 since December' },
      { type: 'list', comp: 'BudgetList', span: 'half', label: 'Budgets', rows: [
        { name: 'Groceries', meta: '$412 of $500', end: '82%', state: 'item', pct: 82 },
        { name: 'Transport', meta: '$96 of $150', end: '64%', state: 'item', pct: 64 },
        { name: 'Dining out', meta: '$238 of $200', end: '119%', state: 'item', pct: 119, alert: true },
      ] },
      { type: 'cta', comp: 'PrimaryButton', span: 'full', label: 'Add transaction' },
    ],
  },
};

/* Words dropped from the start of a free prompt, and words that end the derived app name. */
const PL_FILLER = new Set(['a', 'an', 'the', 'build', 'make', 'create', 'me', 'my', 'i', 'want', 'need', 'please', 'simple', 'um', 'uma', 'o', 'crie', 'criar', 'quero', 'preciso', 'faca', 'fazer', 'meu', 'minha']);
const PL_STOP = new Set(['with', 'for', 'that', 'where', 'which', 'to', 'and', 'com', 'para', 'pra', 'que', 'onde', 'e']);

const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const CANCELLED = Symbol('cancelled');
const SVG_NS = 'http://www.w3.org/2000/svg';
let gradientSeq = 0;

const locale = () => (window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US');
const fmtNum = (n, fixed) => n.toLocaleString(locale(), fixed == null
  ? { maximumFractionDigits: 1 }
  : { minimumFractionDigits: fixed, maximumFractionDigits: fixed });
const fmtSize = bytes => (bytes < 1048576 ? `${fmtNum(Math.max(1, Math.round(bytes / 1024)))} KB` : `${fmtNum(bytes / 1048576, 1)} MB`);
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const jitter = () => 1 + (Math.random() - 0.5) * PL_JITTER;

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}
function svgEl(tag, attrs) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
}

/* ---------- Free prompts that match no blueprint get a generic app named after the prompt ---------- */
function deriveName(text) {
  const words = text.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).filter(Boolean);
  while (words.length && PL_FILLER.has(norm(words[0]))) words.shift();
  const picked = [];
  for (const word of words) {
    if (PL_STOP.has(norm(word)) || picked.length === 3) break;
    picked.push(word);
  }
  return picked.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ').slice(0, 28);
}

function customBlueprint(text) {
  const name = deriveName(text) || t('Your app');
  return {
    name, slug: norm(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-app',
    intent: name.toLowerCase(), accent: 'violet', records: 24,
    blocks: [
      { type: 'appbar', comp: 'AppBar', span: 'full', sub: 'Generated from your prompt', initials: 'AK' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Active users', value: '1,284', note: '+12% this week', tone: 'up' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Sessions today', value: '342', note: 'Peak at 14:00' },
      { type: 'stat', comp: 'StatCard', span: 'third', label: 'Avg. session', value: '4m 12s', note: '+18 s vs last week', tone: 'up' },
      { type: 'line', comp: 'ActivityChart', span: 'half', label: 'Weekly activity', points: [12, 18, 15, 22, 26, 24, 31], caption: 'Up 18% this week' },
      { type: 'list', comp: 'ActivityFeed', span: 'half', label: 'Recent activity', rows: [
        { name: 'New sign-up', meta: '2 min ago', end: 'New', state: 'item' },
        { name: 'Settings updated', meta: '18 min ago', end: 'Applied', state: 'item' },
        { name: 'Export requested', meta: '1 h ago', end: 'Queued', state: 'item' },
      ] },
      { type: 'cta', comp: 'PrimaryButton', span: 'full', label: 'Get started' },
    ],
  };
}

function matchBlueprint(text) {
  const n = norm(text);
  let best = null;
  let bestScore = 0;
  for (const bp of Object.values(PL_BLUEPRINTS)) {
    const score = bp.keywords.reduce((sum, k) => sum + (new RegExp(`\\b${k}`).test(n) ? 1 : 0), 0);
    if (score > bestScore) { bestScore = score; best = bp; }
  }
  return best || customBlueprint(text);
}

/* ---------- Block renderers: each returns the content of one card in the mini app ---------- */
const RENDER = {
  appbar(b, bp) {
    const row = el('div', 'pl-a-appbar');
    const mark = el('span', 'pl-a-mark', bp.name.trim().charAt(0).toUpperCase() || 'A');
    mark.setAttribute('aria-hidden', 'true');
    const titles = el('span', 'pl-a-titles');
    titles.append(el('strong', 'pl-a-name', bp.name), el('span', 'pl-a-sub', t(b.sub)));
    const avatar = el('span', 'pl-a-avatar', b.initials);
    avatar.setAttribute('aria-hidden', 'true');
    row.append(mark, titles, avatar);
    return row;
  },

  stat(b) {
    const frag = document.createDocumentFragment();
    frag.append(el('p', 'pl-a-label', t(b.label)), el('p', 'pl-a-value', t(b.value)));
    if (b.note) {
      const note = el('p', 'pl-a-note', t(b.note));
      if (b.tone) note.dataset.tone = b.tone;
      frag.append(note);
    }
    return frag;
  },

  ring(b) {
    const r = 26;
    const c = 2 * Math.PI * r;
    const wrap = el('div', 'pl-a-ring');
    const dial = el('div', 'pl-a-dial');
    const svg = svgEl('svg', { viewBox: '0 0 64 64', width: '64', height: '64', 'aria-hidden': 'true' });
    svg.append(
      svgEl('circle', { cx: 32, cy: 32, r, class: 'pl-a-ringtrack' }),
      svgEl('circle', {
        cx: 32, cy: 32, r, class: 'pl-a-ringbar', transform: 'rotate(-90 32 32)',
        'stroke-dasharray': c.toFixed(2), 'stroke-dashoffset': (c * (1 - b.pct / 100)).toFixed(2), style: `--pl-c:${c.toFixed(2)}`,
      }),
    );
    dial.append(svg, el('span', 'pl-a-pct', `${b.pct}%`));
    const text = el('div');
    text.append(el('p', 'pl-a-label', t(b.label)), el('p', 'pl-a-caption', t(b.caption)));
    wrap.append(dial, text);
    return wrap;
  },

  bars(b) {
    const frag = document.createDocumentFragment();
    const max = Math.max(...b.values);
    const labels = b.labels.map(t);
    const chart = el('div', 'pl-a-bars');
    chart.setAttribute('role', 'img');
    chart.setAttribute('aria-label', `${t(b.label)}: ${b.values.map((v, i) => `${labels[i]} ${fmtNum(v)}`).join(', ')}`);
    b.values.forEach((v, i) => {
      const col = el('span', 'pl-a-col');
      const track = el('span', 'pl-a-track');
      const bar = el('span', `pl-a-barfill${i === b.highlight ? ' is-hi' : ''}`);
      bar.style.height = `${Math.max(6, (v / max) * 100)}%`;
      bar.style.setProperty('--i', i);
      track.append(bar);
      col.append(track, el('span', 'pl-a-tick', labels[i]));
      chart.append(col);
    });
    frag.append(el('p', 'pl-a-label', t(b.label)), chart);
    if (b.caption) frag.append(el('p', 'pl-a-caption', t(b.caption)));
    return frag;
  },

  line(b) {
    const W = 200;
    const H = 72;
    const P = 4;
    const min = Math.min(...b.points);
    const range = Math.max(...b.points) - min || 1;
    const xy = b.points.map((v, i) => [P + (i * (W - 2 * P)) / (b.points.length - 1), P + (1 - (v - min) / range) * (H - 2 * P)]);
    const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const last = xy[xy.length - 1];
    const gid = `pl-area-${++gradientSeq}`;
    const svg = svgEl('svg', {
      viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', class: 'pl-a-linechart',
      role: 'img', 'aria-label': `${t(b.label)}. ${t(b.caption)}`,
    });
    const defs = svgEl('defs', {});
    const grad = svgEl('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 });
    grad.append(
      svgEl('stop', { offset: 0, 'stop-color': 'currentColor', 'stop-opacity': 0.3 }),
      svgEl('stop', { offset: 1, 'stop-color': 'currentColor', 'stop-opacity': 0 }),
    );
    defs.append(grad);
    svg.append(
      defs,
      svgEl('path', { d: `${d} L${last[0]} ${H} L${xy[0][0]} ${H} Z`, fill: `url(#${gid})` }),
      svgEl('path', { d, class: 'pl-a-linepath', pathLength: 1, 'vector-effect': 'non-scaling-stroke' }),
    );
    const frag = document.createDocumentFragment();
    frag.append(el('p', 'pl-a-label', t(b.label)), svg, el('p', 'pl-a-caption', t(b.caption)));
    return frag;
  },

  list(b) {
    const frag = document.createDocumentFragment();
    const ul = el('ul', 'pl-a-list');
    b.rows.forEach((row, i) => {
      const li = el('li', 'pl-a-row');
      li.style.setProperty('--i', i);
      if (row.alert) li.dataset.alert = '';
      let lead;
      if (row.state === 'item') {
        lead = el('span', 'pl-a-thumb', t(row.name).charAt(0).toUpperCase());
        lead.setAttribute('aria-hidden', 'true');
      } else {
        lead = el('span', 'pl-a-ico');
        lead.dataset.state = row.state;
        lead.append(el('span', 'pl-sr', t(PL_STATE_LABEL[row.state])));
      }
      const body = el('span', 'pl-a-rowbody');
      body.append(el('span', 'pl-a-rowname', t(row.name)), el('span', 'pl-a-rowmeta', t(row.meta)));
      if (row.pct != null) {
        const meter = el('span', 'pl-a-meter');
        const fill = el('i');
        fill.style.width = `${Math.min(100, row.pct)}%`;
        meter.setAttribute('aria-hidden', 'true');
        meter.append(fill);
        body.append(meter);
      }
      li.append(lead, body, el('span', 'pl-a-rowend', t(row.end)));
      ul.append(li);
    });
    frag.append(el('p', 'pl-a-label', t(b.label)), ul);
    return frag;
  },

  route(b) {
    const svg = svgEl('svg', {
      viewBox: '0 0 300 130', class: 'pl-a-map', role: 'img',
      'aria-label': `${t(b.label)}: ${b.stops.join(' → ')}. ${t(b.caption)}`,
    });
    svg.append(
      svgEl('rect', { width: 300, height: 130, rx: 10, class: 'pl-a-sea' }),
      svgEl('path', { d: PL_MAP.land, class: 'pl-a-land' }),
      svgEl('path', { d: PL_MAP.route, class: 'pl-a-route' }),
    );
    PL_MAP.stops.forEach(([x, y], i) => {
      const pin = svgEl('g', { class: 'pl-a-pin', style: `--i:${i}` });
      const label = svgEl('text', { x, y: y + 22, 'text-anchor': 'middle', class: 'pl-a-pinlabel' });
      label.textContent = b.stops[i];
      pin.append(svgEl('circle', { cx: x, cy: y, r: 9, class: 'pl-a-pinhalo' }), svgEl('circle', { cx: x, cy: y, r: 4.5, class: 'pl-a-pindot' }), label);
      svg.append(pin);
    });
    const frag = document.createDocumentFragment();
    frag.append(el('p', 'pl-a-label', t(b.label)), svg, el('p', 'pl-a-caption', t(b.caption)));
    return frag;
  },

  cta(b) {
    return el('div', 'pl-a-cta', t(b.label));
  },
};

/* ---------- Component ---------- */
function initPromptline(root) {
  const $ = sel => root.querySelector(sel);
  const ui = {
    composer: $('[data-composer]'), form: $('[data-form]'), input: $('[data-input]'), count: $('[data-count]'),
    generate: $('[data-generate]'), generateLabel: $('[data-generate-label]'), hint: $('[data-hint]'), error: $('[data-error]'),
    attach: $('[data-attach]'), file: $('[data-file]'), fileChip: $('[data-file-chip]'), fileName: $('[data-file-name]'),
    fileSize: $('[data-file-size]'), fileRemove: $('[data-file-remove]'),
    model: $('[data-model]'), modelBtn: $('[data-model-btn]'), modelName: $('[data-model-name]'), menu: $('[data-model-menu]'),
    chips: [...root.querySelectorAll('[data-chip]')], devices: [...root.querySelectorAll('[data-device-btn]')],
    preview: $('[data-preview]'), status: $('[data-status]'), statusText: $('[data-status-text]'), url: $('[data-url]'),
    progress: $('[data-progress]'), stage: $('[data-stage]'), reset: $('[data-reset]'), empty: $('[data-empty]'),
    frame: $('[data-frame]'), app: $('[data-app]'), log: $('[data-log]'), logMeta: $('[data-log-meta]'), announce: $('[data-announce]'),
  };
  const options = [...ui.menu.querySelectorAll('[role="option"]')];
  const readModel = opt => ({
    name: opt.querySelector('[data-name]').textContent.trim(),
    pace: Number(opt.dataset.pace) || 1,
    credits: Number(opt.dataset.credits) || 1,
  });
  const reduceMQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => Boolean(reduceMQ && reduceMQ.matches);

  const selectedIndex = Math.max(0, options.findIndex(o => o.getAttribute('aria-selected') === 'true'));
  const state = {
    phase: 'example', run: null, line: null, t0: 0,
    model: readModel(options[selectedIndex]), modelIndex: selectedIndex, activeOption: selectedIndex,
    file: null, pick: null, typing: null,
    visible: true, timers: { error: 0, flash: 0, announce: 0, resize: 0 },
  };
  const ac = new AbortController();
  const on = (target, type, fn, opts) => target.addEventListener(type, fn, { signal: ac.signal, ...opts });

  ui.input.maxLength = PL_MAX_CHARS;

  /* ----- prompt box ----- */
  function autosize() {
    ui.input.style.height = 'auto';
    ui.input.style.height = `${Math.min(ui.input.scrollHeight, PL_TEXTAREA_MAX_PX)}px`;
  }
  function syncInput() {
    const len = ui.input.value.length;
    ui.count.textContent = `${len} / ${PL_MAX_CHARS}`;
    ui.generate.setAttribute('aria-disabled', String(!ui.input.value.trim() && state.phase !== 'building'));
    autosize();
    if (len) hideError();
  }
  function setPrompt(value) {
    ui.input.value = value;
    syncInput();
  }
  function showError() {
    ui.hint.hidden = true;
    ui.error.hidden = false;
    announce(ui.error.textContent.trim());
    if (!reduced()) {
      ui.composer.classList.remove('is-nudge');
      void ui.composer.offsetWidth; // restart the one-shot nudge
      ui.composer.classList.add('is-nudge');
    }
    clearTimeout(state.timers.error);
    state.timers.error = setTimeout(hideError, PL_ERROR_MS);
  }
  function hideError() {
    clearTimeout(state.timers.error);
    ui.error.hidden = true;
    ui.hint.hidden = false;
    ui.composer.classList.remove('is-nudge');
  }
  function announce(message) {
    clearTimeout(state.timers.announce);
    ui.announce.textContent = '';
    state.timers.announce = setTimeout(() => { ui.announce.textContent = message; }, 60);
  }

  /* ----- suggestion chips ----- */
  function stopTyping(complete) {
    if (!state.typing) return;
    clearTimeout(state.typing.timer);
    if (complete) setPrompt(state.typing.text);
    state.typing = null;
  }
  function typeIntoPrompt(text) {
    stopTyping(false);
    if (reduced()) { setPrompt(text); return; }
    let i = 0;
    state.typing = { text, timer: 0 };
    const tick = () => {
      i = Math.min(text.length, i + 2);
      setPrompt(text.slice(0, i));
      if (i < text.length) state.typing.timer = setTimeout(tick, PL_TYPE_TICK_MS);
      else state.typing = null;
    };
    tick();
  }
  function markPick(id, text) {
    state.pick = { id, text };
    ui.chips.forEach(c => c.classList.toggle('is-picked', c.dataset.chip === id));
  }
  function pickChip(chip) {
    let id = chip.dataset.chip;
    if (id === 'surprise') {
      const pool = Object.keys(PL_BLUEPRINTS).filter(k => !state.pick || k !== state.pick.id);
      id = pool[Math.floor(Math.random() * pool.length)];
    }
    const target = ui.chips.find(c => c.dataset.chip === id);
    const text = t(target.dataset.prompt);
    markPick(id, text);
    hideError();
    typeIntoPrompt(text);
  }
  function clearPick() {
    state.pick = null;
    ui.chips.forEach(c => c.classList.remove('is-picked'));
  }

  /* ----- attachment ----- */
  function clearFile() {
    state.file = null;
    ui.file.value = '';
    ui.fileChip.hidden = true;
    ui.attach.classList.remove('has-file');
  }

  /* ----- model listbox ----- */
  function setActiveOption(i) {
    state.activeOption = (i + options.length) % options.length;
    options.forEach((o, j) => o.classList.toggle('is-active', j === state.activeOption));
    ui.menu.setAttribute('aria-activedescendant', options[state.activeOption].id);
  }
  function openMenu() {
    ui.menu.hidden = false;
    ui.modelBtn.setAttribute('aria-expanded', 'true');
    ui.composer.classList.add('is-menu-open');
    setActiveOption(state.modelIndex);
    ui.menu.focus();
  }
  function closeMenu(returnFocus) {
    if (ui.menu.hidden) return;
    ui.menu.hidden = true;
    ui.modelBtn.setAttribute('aria-expanded', 'false');
    ui.composer.classList.remove('is-menu-open');
    if (returnFocus) ui.modelBtn.focus();
  }
  function chooseModel(i) {
    state.modelIndex = i;
    options.forEach((o, j) => o.setAttribute('aria-selected', String(j === i)));
    state.model = readModel(options[i]);
    ui.modelName.textContent = state.model.name;
    closeMenu(true);
  }

  /* ----- build log ----- */
  const stamp = ms => `${fmtNum(ms / 1000, 1)}s`;
  // Fade an edge only when lines are actually hidden past it.
  function syncLogFade() {
    const below = ui.log.scrollHeight - ui.log.clientHeight - ui.log.scrollTop;
    ui.log.classList.toggle('is-clip-top', ui.log.scrollTop > 2);
    ui.log.classList.toggle('is-clip-bottom', below > 2);
  }
  function scrollLog() {
    ui.log.scrollTop = ui.log.scrollHeight;
    syncLogFade();
  }
  function scrollLogTop() {
    ui.log.scrollTop = 0;
    syncLogFade();
  }
  function logLine(kind, label, detail, ms) {
    const li = el('li', 'pl-line');
    li.dataset.state = kind;
    const ico = el('span', 'pl-line__ico');
    ico.setAttribute('aria-hidden', 'true');
    const text = el('span', 'pl-line__text');
    const lab = el('span', 'pl-line__label', label);
    const det = el('span', 'pl-line__detail', detail || '');
    det.hidden = !detail;
    text.append(lab, det);
    li.append(el('span', 'pl-line__time', ms == null ? '' : stamp(ms)), ico, text);
    ui.log.append(li);
    scrollLog();
    return { li, lab, det };
  }
  function finishLine(line, kind, detail) {
    line.li.dataset.state = kind;
    if (detail) { line.det.textContent = detail; line.det.hidden = false; }
    scrollLog();
  }

  /* ----- cancellable timing; rAF also pauses the stream while the tab is hidden ----- */
  function sleep(ms, token) {
    return new Promise((resolve, reject) => {
      const id = setTimeout(() => { token.pending.delete(cancel); resolve(); }, ms);
      const cancel = () => { clearTimeout(id); reject(CANCELLED); };
      token.pending.add(cancel);
    });
  }
  function streamText(node, text, token) {
    const textNode = document.createTextNode('');
    node.replaceChildren(textNode);
    if (reduced()) { textNode.nodeValue = text; return Promise.resolve(); }
    return new Promise((resolve, reject) => {
      let raf = 0;
      const start = performance.now();
      const tick = now => {
        const n = Math.min(text.length, Math.ceil(((now - start) / 1000) * PL_STREAM_CPS));
        textNode.nodeValue = text.slice(0, n);
        if (n >= text.length) { token.pending.delete(cancel); resolve(); } else raf = requestAnimationFrame(tick);
      };
      const cancel = () => { cancelAnimationFrame(raf); reject(CANCELLED); };
      token.pending.add(cancel);
      raf = requestAnimationFrame(tick);
    });
  }
  function cancelRun(token) {
    token.pending.forEach(cancel => cancel());
    token.pending.clear();
  }

  /* ----- preview ----- */
  function showEmpty(show) {
    ui.empty.hidden = !show;
    ui.frame.hidden = show;
  }
  function mountApp(bp) {
    showEmpty(false);
    ui.app.dataset.accent = bp.accent;
    ui.url.textContent = `${bp.slug}.${PL_DOMAIN}`;
    const slots = bp.blocks.map(b => {
      const slot = el('div', `pl-block pl-b--${b.type} is-slot`);
      slot.dataset.span = b.span;
      slot.dataset.type = b.type;
      slot.setAttribute('aria-hidden', 'true');
      slot.append(el('span', 'pl-sk'), el('span', 'pl-sk'), el('span', 'pl-sk'));
      return slot;
    });
    ui.app.replaceChildren(...slots);
    return slots;
  }
  function fillSlot(slot, block, bp, animate) {
    slot.classList.remove('is-slot', 'is-building');
    slot.removeAttribute('aria-hidden');
    slot.replaceChildren(RENDER[block.type](block, bp));
    if (animate && !reduced()) slot.classList.add('is-in');
  }
  function setProgress(done, total) {
    ui.progress.style.transform = `scaleX(${total ? done / total : 0})`;
    if (state.phase === 'building') ui.statusText.textContent = `${t('Building')} ${done}/${total}`;
  }
  function setPhase(phase) {
    state.phase = phase;
    const busy = phase === 'building';
    ui.composer.dataset.state = busy ? 'generating' : 'idle';
    ui.preview.dataset.phase = phase;
    ui.preview.setAttribute('aria-busy', String(busy));
    ui.generate.classList.toggle('is-stop', busy);
    ui.generateLabel.textContent = t(busy ? 'Stop' : 'Generate');
    ui.reset.setAttribute('aria-disabled', String(phase === 'empty'));
    const [label, tone] = PL_STATUS[phase];
    ui.status.dataset.tone = tone;
    ui.statusText.textContent = t(label);
    syncInput();
  }
  function flashComplete() {
    if (reduced()) return;
    clearTimeout(state.timers.flash);
    ui.composer.classList.remove('is-complete');
    void ui.composer.offsetWidth; // restart the one-shot flash
    ui.composer.classList.add('is-complete');
    state.timers.flash = setTimeout(() => ui.composer.classList.remove('is-complete'), PL_COMPLETE_MS);
  }

  function buildSteps(text, bp, file) {
    const words = text.split(/\s+/).filter(Boolean).length;
    const steps = [{ label: t('Reading prompt'), detail: `${words} ${t(words === 1 ? 'word' : 'words')} · ${t('intent')}: ${t(bp.intent)}`, ms: PL_STEP_MS }];
    if (file) steps.push({ label: `${t('Reading attachment')} ${file.name}`, detail: fmtSize(file.size), ms: PL_STEP_MS * 1.4 });
    steps.push({ label: t('Planning layout'), detail: `${bp.blocks.length} ${t('components')} · ${t('responsive grid')}`, ms: PL_STEP_MS });
    bp.blocks.forEach((b, i) => steps.push({
      label: `${t('Generating')} <${b.comp} />`,
      detail: `${24 + Math.round(Math.random() * 60)} ${t('lines')}`,
      ms: PL_BLOCK_MS, block: i,
    }));
    steps.push({ label: t('Seeding sample data'), detail: `${bp.records} ${t('records')}`, ms: PL_STEP_MS });
    steps.push({ label: t('Running checks'), detail: t('AA contrast · 44 px tap targets · 0 errors'), ms: PL_STEP_MS * 1.2 });
    return steps;
  }
  const creditsText = credits => `${fmtNum(credits)} ${t(credits === 1 ? 'credit' : 'credits')}`;

  async function generate() {
    stopTyping(true);
    const text = ui.input.value.trim();
    if (!text) { showError(); ui.input.focus(); return; }
    hideError();
    closeMenu(false);
    const bp = state.pick && state.pick.text === ui.input.value ? PL_BLUEPRINTS[state.pick.id] : matchBlueprint(text);
    const model = state.model;
    const token = { pending: new Set() };
    const steps = buildSteps(text, bp, state.file);
    const slots = mountApp(bp);
    state.run = token;
    ui.log.replaceChildren();
    ui.logMeta.textContent = `${t('Run')} · ${model.name}`;
    setPhase('building');
    setProgress(0, steps.length);
    announce(t('Building your app…'));
    state.t0 = performance.now();
    logLine('prompt', `“${clip(text, 80)}”`, '', 0);
    try {
      for (let i = 0; i < steps.length; i++) {
        const step = steps[i];
        const slot = step.block != null ? slots[step.block] : null;
        const line = logLine('running', '', '', performance.now() - state.t0);
        state.line = line;
        if (slot) slot.classList.add('is-building');
        await streamText(line.lab, step.label, token);
        await sleep(step.ms * model.pace * jitter(), token);
        if (slot) fillSlot(slot, bp.blocks[step.block], bp, true);
        finishLine(line, 'done', step.detail);
        setProgress(i + 1, steps.length);
      }
    } catch (err) {
      if (err === CANCELLED) return;
      throw err;
    }
    state.run = null;
    state.line = null;
    const elapsed = performance.now() - state.t0;
    logLine('live', t('Preview live'), `${stamp(elapsed)} · ${creditsText(model.credits)}`, elapsed);
    setPhase('done');
    flashComplete();
    announce(t('Build complete. The preview is live.'));
  }

  function stop() {
    if (!state.run) return;
    cancelRun(state.run);
    state.run = null;
    if (state.line) finishLine(state.line, 'stopped');
    state.line = null;
    ui.app.querySelectorAll('.is-slot').forEach(n => n.remove());
    if (!ui.app.children.length) showEmpty(true);
    logLine('stopped', t('Build stopped'), t('Blocks already placed stay in the preview.'), performance.now() - state.t0);
    setPhase('stopped');
    announce(t('Build stopped.'));
  }

  function reset() {
    if (state.phase === 'empty') return;
    if (state.run) { cancelRun(state.run); state.run = null; state.line = null; }
    ui.app.replaceChildren();
    showEmpty(true);
    ui.log.replaceChildren();
    logLine('info', t('Waiting for a prompt…'), t('Pick a starter or describe your own app.'), null);
    ui.logMeta.textContent = t('Idle');
    ui.url.textContent = `new-app.${PL_DOMAIN}`;
    setProgress(0, 1);
    setPhase('empty');
    announce(t('Preview cleared.'));
  }

  // The finished example on load, with its starter prompt already in the box, so one press of Generate replays it live.
  // Its log reads from the top, so the first screen shows the prompt and the first steps rather than a cut-off middle.
  function showExample() {
    const bp = PL_BLUEPRINTS[PL_EXAMPLE];
    const chip = ui.chips.find(c => c.dataset.chip === PL_EXAMPLE);
    const text = chip ? t(chip.dataset.prompt) : bp.intent;
    const slots = mountApp(bp);
    slots.forEach((slot, i) => fillSlot(slot, bp.blocks[i], bp, false));
    ui.log.replaceChildren();
    ui.logMeta.textContent = `${t('Example run')} · ${state.model.name}`;
    logLine('prompt', `“${clip(text, 80)}”`, '', 0);
    let ms = 0;
    for (const step of buildSteps(text, bp, null)) {
      ms += step.ms * 1.5;
      logLine('done', step.label, step.detail, ms);
    }
    logLine('live', t('Preview live'), `${stamp(ms + 300)} · ${creditsText(state.model.credits)}`, ms + 300);
    scrollLogTop();
    if (chip) {
      markPick(PL_EXAMPLE, text);
      setPrompt(text);
    }
    setPhase('example');
  }

  /* ----- events ----- */
  on(ui.form, 'submit', e => {
    e.preventDefault();
    if (state.phase === 'building') stop();
    else generate();
  });
  on(ui.input, 'keydown', e => {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
    e.preventDefault();
    if (state.phase !== 'building') generate();
  });
  on(ui.input, 'input', () => {
    stopTyping(false);
    syncInput();
    if (state.pick && ui.input.value !== state.pick.text) clearPick();
  });

  ui.chips.forEach(chip => on(chip, 'click', () => pickChip(chip)));

  on(ui.attach, 'click', () => ui.file.click());
  on(ui.file, 'change', () => {
    const file = ui.file.files && ui.file.files[0];
    if (!file) return;
    state.file = { name: file.name, size: file.size };
    ui.fileName.textContent = file.name;
    ui.fileSize.textContent = fmtSize(file.size);
    ui.fileChip.hidden = false;
    ui.attach.classList.add('has-file');
    announce(`${t('Attached')} ${file.name}`);
  });
  on(ui.fileRemove, 'click', () => {
    clearFile();
    ui.attach.focus();
    announce(t('Attachment removed.'));
  });

  on(ui.modelBtn, 'click', () => (ui.menu.hidden ? openMenu() : closeMenu(true)));
  on(ui.modelBtn, 'keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(); }
  });
  on(ui.menu, 'keydown', e => {
    const keys = {
      ArrowDown: () => setActiveOption(state.activeOption + 1),
      ArrowUp: () => setActiveOption(state.activeOption - 1),
      Home: () => setActiveOption(0),
      End: () => setActiveOption(options.length - 1),
      Enter: () => chooseModel(state.activeOption),
      ' ': () => chooseModel(state.activeOption),
      Escape: () => closeMenu(true),
    };
    if (e.key === 'Tab') { closeMenu(false); return; }
    if (!keys[e.key]) return;
    e.preventDefault();
    keys[e.key]();
  });
  options.forEach((opt, i) => {
    on(opt, 'click', () => chooseModel(i));
    on(opt, 'pointermove', () => { if (state.activeOption !== i) setActiveOption(i); });
  });
  on(document, 'pointerdown', e => { if (!ui.model.contains(e.target)) closeMenu(false); });
  on(ui.menu, 'focusout', e => { if (!ui.model.contains(e.relatedTarget)) closeMenu(false); });

  ui.devices.forEach(btn => on(btn, 'click', () => {
    ui.stage.dataset.device = btn.dataset.deviceBtn;
    ui.devices.forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
  }));
  on(ui.reset, 'click', reset);
  on(ui.log, 'scroll', syncLogFade, { passive: true });

  on(window, 'resize', () => {
    cancelAnimationFrame(state.timers.resize);
    state.timers.resize = requestAnimationFrame(() => { autosize(); syncLogFade(); });
  });

  /* ----- pause CSS loops when the hero is off screen or the tab is hidden ----- */
  const syncPause = () => root.classList.toggle('is-paused', !state.visible || document.hidden);
  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => { state.visible = entries[0].isIntersecting; syncPause(); })
    : null;
  if (io) io.observe(root);
  on(document, 'visibilitychange', syncPause);

  showExample();

  // The web font changes line breaks; measure the prompt and the log again once it has loaded.
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (ac.signal.aborted) return;
      autosize();
      if (state.phase === 'building' || state.phase === 'done' || state.phase === 'stopped') scrollLog();
      else syncLogFade();
    });
  }

  return function destroy() {
    ac.abort();
    if (io) io.disconnect();
    if (state.run) cancelRun(state.run);
    stopTyping(false);
    clearTimeout(state.timers.error);
    clearTimeout(state.timers.flash);
    clearTimeout(state.timers.announce);
    cancelAnimationFrame(state.timers.resize);
    root.classList.remove('is-paused');
  };
}

document.querySelectorAll(PL_SELECTOR).forEach(initPromptline);
