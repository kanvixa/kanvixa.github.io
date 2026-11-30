'use strict';

/* ---------- Options ---------- */
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const FLOW_LIST_QUERY = '(max-width: 760px)';   // below this the node graph is a step list (same breakpoint as the CSS)
const NAV_DESKTOP_QUERY = '(min-width: 861px)'; // the mobile menu closes when the viewport grows past this
const DPR_CAP = 2;

const LOG_PREFILL = 3;            // steps already resolved on first paint, so the hero is never empty
const LOG_PENDING_MS = 750;       // how long a step shows its spinner
const LOG_GAP_MS = 700;           // pause between two steps
const LOG_LOOP_HOLD_MS = 4500;    // pause on the finished run before it plays again
const TOKEN_PRICE_USD = 0.0000032;

const NODE_RUN_MS = 900;          // time a node spends "running"
const TRACE_MS = 760;             // time the thought trace takes to travel one edge (also --trace-ms)
const RUN_LOOP_HOLD_MS = 2800;    // pause on the finished graph run before it plays again
const TRACE_TAIL = 0.28;          // length of the glowing tail, as a share of the edge
const TRACE_SAMPLES = 22;
const NODE_MARGIN = 10;           // px kept between a node and the canvas edge
const DRAG_THRESHOLD = 4;         // px of movement before a press becomes a drag
const NUDGE = 0.02;               // arrow key step, as a share of the canvas
const NUDGE_BIG = 0.06;           // with Shift

const REVEAL_MARGIN = '0px 0px -6% 0px'; // an element reveals once its top passes 94% of the viewport

const COLORS = { violet: '#7C5CFF', cyan: '#22D3EE', edge: 'rgba(245,243,255,.18)', port: '#0E0E1B' };

const KIND_LABELS = { trigger: 'Trigger', plan: 'Plan', tool: 'Tool', verify: 'Verify', handoff: 'Handoff', done: 'Done' };

// ms: simulated duration of the step (drives the timestamps); tok: tokens spent
const LOG_STEPS = [
  { kind: 'plan', text: 'Read ticket #48213: customer was charged twice for the Pro plan.', ms: 1800, tok: 820 },
  { kind: 'tool', text: 'Look up the invoices on the account', code: 'billing.lookup_invoices(customer="c_9f2a")', result: '2 charges of $59.00, 3 minutes apart', ms: 6200, tok: 340 },
  { kind: 'plan', text: 'Duplicate confirmed. Policy allows an automatic refund under $100.', ms: 2300, tok: 610 },
  { kind: 'tool', text: 'Refund the second charge', code: 'payments.refund(invoice="in_77b1", amount=59.00)', result: 'Refund settled, receipt re_3k1', ms: 11400, tok: 410 },
  { kind: 'verify', text: 'Ledger balanced, no open disputes, plan still active.', ms: 4100, tok: 980 },
  { kind: 'tool', text: 'Reply to the customer', code: 'helpdesk.reply(template="refund_done")', result: 'Sent. CSAT survey queued for 24 h.', ms: 8600, tok: 520 },
  { kind: 'verify', text: 'Reply matches the refund amount and the support tone guide.', ms: 3300, tok: 450 },
  { kind: 'done', text: 'Ticket resolved in 41 s with no human touch.', ms: 3300, tok: 0 },
];

// x and y are node centers as a share of the canvas; nodes are listed in reading order.
const TEMPLATES = {
  refund: {
    name: 'Refund triage',
    seconds: 41,
    nodes: [
      { id: 't', kind: 'trigger', label: 'New ticket', detail: 'Helpdesk · tagged billing', x: 0.08, y: 0.5 },
      { id: 'p', kind: 'plan', label: 'Classify intent', detail: 'Reads the thread and picks a policy', x: 0.24, y: 0.28 },
      { id: 'l', kind: 'tool', label: 'Look up invoices', detail: 'billing.lookup_invoices', x: 0.40, y: 0.5 },
      { id: 'r', kind: 'tool', label: 'Issue refund', detail: 'payments.refund · auto under $100', x: 0.56, y: 0.28 },
      { id: 'h', kind: 'handoff', label: 'Escalate to finance', detail: 'Over $100 or disputed', x: 0.56, y: 0.76 },
      { id: 'v', kind: 'verify', label: 'Verify ledger', detail: 'Confirms the refund settled', x: 0.72, y: 0.5 },
      { id: 'd', kind: 'done', label: 'Reply and close', detail: 'helpdesk.reply · CSAT queued', x: 0.88, y: 0.28 },
    ],
    edges: [['t', 'p'], ['p', 'l'], ['l', 'r'], ['l', 'h'], ['r', 'v'], ['h', 'v'], ['v', 'd']],
    path: ['t', 'p', 'l', 'r', 'v', 'd'],
  },
  incident: {
    name: 'Incident response',
    seconds: 134,
    nodes: [
      { id: 'a', kind: 'trigger', label: 'Pager alert', detail: 'p95 latency over 800 ms on api-gw', x: 0.08, y: 0.3 },
      { id: 'b', kind: 'plan', label: 'Form a hypothesis', detail: 'Correlates deploys, metrics and logs', x: 0.24, y: 0.55 },
      { id: 'c', kind: 'tool', label: 'Query metrics', detail: 'metrics.query · last 30 min', x: 0.40, y: 0.26 },
      { id: 'e', kind: 'tool', label: 'Read deploy log', detail: 'deploys.list · api-gw', x: 0.40, y: 0.8 },
      { id: 'f', kind: 'verify', label: 'Confirm root cause', detail: 'Regression traced to build 4.18.2', x: 0.56, y: 0.52 },
      { id: 'g', kind: 'tool', label: 'Roll back', detail: 'deploys.rollback · on-call approves', x: 0.72, y: 0.26 },
      { id: 'h', kind: 'handoff', label: 'Page on-call', detail: 'If the rollback fails twice', x: 0.72, y: 0.8 },
      { id: 'i', kind: 'done', label: 'Post timeline', detail: 'Status page draft and summary', x: 0.89, y: 0.52 },
    ],
    edges: [['a', 'b'], ['b', 'c'], ['b', 'e'], ['c', 'f'], ['e', 'f'], ['f', 'g'], ['f', 'h'], ['g', 'i'], ['h', 'i']],
    path: ['a', 'b', 'c', 'f', 'g', 'i'],
  },
  access: {
    name: 'Access requests',
    seconds: 252,
    nodes: [
      { id: 't', kind: 'trigger', label: 'Access request', detail: 'Chat form in #it-help', x: 0.08, y: 0.6 },
      { id: 'p', kind: 'plan', label: 'Check policy', detail: 'Role, manager and data tier', x: 0.24, y: 0.34 },
      { id: 'x', kind: 'done', label: 'Auto-deny', detail: 'Policy blocks prod admin', x: 0.40, y: 0.12 },
      { id: 'u', kind: 'tool', label: 'Look up directory', detail: 'directory.get_user', x: 0.40, y: 0.6 },
      { id: 'm', kind: 'handoff', label: 'Manager approval', detail: 'Waits 4 h, then nudges', x: 0.56, y: 0.34 },
      { id: 'g', kind: 'tool', label: 'Grant access', detail: 'iam.grant · 30-day expiry', x: 0.72, y: 0.6 },
      { id: 'a', kind: 'verify', label: 'Audit the grant', detail: 'Confirms least privilege', x: 0.72, y: 0.88 },
      { id: 'n', kind: 'done', label: 'Notify requester', detail: 'chat.reply with the expiry date', x: 0.89, y: 0.36 },
    ],
    edges: [['t', 'p'], ['p', 'x'], ['p', 'u'], ['u', 'm'], ['m', 'g'], ['g', 'a'], ['a', 'n']],
    path: ['t', 'p', 'u', 'm', 'g', 'a', 'n'],
  },
};

const ICONS = {
  trigger: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
  plan: 'M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1',
  tool: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z',
  verify: 'M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3zM8.5 12l2.5 2.5 4.5-5',
  handoff: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 8h5M19.5 5.5 22 8l-2.5 2.5',
  done: 'M5 21V4M5 4h11l-2 4 2 4H5',
};

/* ---------- Helpers ---------- */
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
const numberFormat = new Intl.NumberFormat(LOCALE);
const oneDecimal = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const usd = digits => new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });
const usdCost = usd(3);
const usdWhole = usd(0);
const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const fill = (s, vars) => t(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
const prefersReduced = () => media(REDUCED_QUERY).matches;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeInOut = u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

function duration(sec) {
  if (sec < 60) return `${oneDecimal.format(sec)} s`;
  return `${Math.floor(sec / 60)} min ${Math.round(sec % 60)} s`;
}

function clock(ms) {
  const s = ms / 1000;
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function svgIcon(kind) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', ICONS[kind]);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.9');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function onMediaChange(mql, fn, signal) {
  if (typeof mql.addEventListener === 'function') mql.addEventListener('change', fn, { signal });
}

function watchVisibility(target, onChange, options) {
  if (!('IntersectionObserver' in window)) { onChange(true); return () => {}; }
  const io = new IntersectionObserver(entries => entries.forEach(e => onChange(e.isIntersecting)), options);
  io.observe(target);
  return () => io.disconnect();
}

// A single pausable timeout: pause() keeps the remaining time, resume() continues from it.
function createTimer() {
  let id = 0, fn = null, due = 0, left = 0, paused = false;
  const fire = () => { const next = fn; fn = null; id = 0; if (next) next(); };
  return {
    set(next, ms) {
      clearTimeout(id); fn = next; left = ms;
      if (!paused) { due = performance.now() + ms; id = setTimeout(fire, ms); }
    },
    pause() {
      if (paused) return;
      paused = true;
      if (fn) { clearTimeout(id); left = Math.max(0, due - performance.now()); }
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (fn) { due = performance.now() + left; id = setTimeout(fire, left); }
    },
    clear() { clearTimeout(id); fn = null; },
  };
}

/* ---------- Navigation ---------- */
function initNav(nav) {
  const ac = new AbortController();
  const toggle = nav.querySelector('.nav__toggle');
  const menu = nav.querySelector('#nav-menu');

  const setOpen = open => {
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
    menu.hidden = !open;
    nav.classList.toggle('is-open', open);
  };
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);

  toggle.addEventListener('click', () => setOpen(menu.hidden), { signal: ac.signal });
  menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); }, { signal: ac.signal });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !menu.hidden) { setOpen(false); toggle.focus(); }
  }, { signal: ac.signal });
  window.addEventListener('scroll', onScroll, { passive: true, signal: ac.signal });
  onMediaChange(media(NAV_DESKTOP_QUERY), e => { if (e.matches) setOpen(false); }, ac.signal);
  onScroll();
  return () => ac.abort();
}

/* ---------- Hero run log ---------- */
function initRunLog(root) {
  const ac = new AbortController();
  const list = root.querySelector('[data-log-list]');
  const bar = root.querySelector('[data-log-bar]');
  const stepOut = root.querySelector('[data-log-step]');
  const tokenOut = root.querySelector('[data-log-tokens]');
  const statusOut = root.querySelector('[data-log-status]');
  const pauseBtn = root.querySelector('[data-log-pause]');
  const replayBtn = root.querySelector('[data-log-replay]');
  const timer = createTimer();
  const holds = new Set(); // reasons the stream is paused: 'user', 'view', 'tab'
  let index = 0, resolved = 0, elapsed = 0, tokens = 0, complete = false;

  function renderFoot() {
    bar.style.width = `${(resolved / LOG_STEPS.length) * 100}%`;
    stepOut.textContent = fill('Step {n} of {total}', { n: resolved, total: LOG_STEPS.length });
    tokenOut.textContent = fill('{n} tokens · {cost}', { n: numberFormat.format(tokens), cost: usdCost.format(tokens * TOKEN_PRICE_USD) });
    statusOut.textContent = t(complete ? 'Complete' : holds.has('user') ? 'Paused' : 'Running');
  }

  function setHold(reason, on) {
    if (on) holds.add(reason); else holds.delete(reason);
    const paused = holds.size > 0;
    if (paused) timer.pause(); else timer.resume();
    root.classList.toggle('is-paused', holds.has('user'));
    root.classList.toggle('is-held', paused); // also freezes the CSS spinner and live dot when off screen
    renderFoot();
  }

  function scrollToEnd(instant) {
    const top = list.scrollHeight;
    if (instant || prefersReduced() || typeof list.scrollTo !== 'function') list.scrollTop = top;
    else list.scrollTo({ top, behavior: 'smooth' });
  }

  function addStep(instant) {
    const step = LOG_STEPS[index++];
    elapsed += step.ms;
    const li = el('li', 'log-line is-pending');
    li.dataset.kind = step.kind;
    if (instant) li.classList.add('is-instant');
    const body = el('div', 'log-body');
    body.append(el('p', 'log-text', t(step.text)));
    if (step.code) body.append(el('code', 'log-code', step.code));
    if (step.result) body.append(el('p', 'log-result', t(step.result)));
    const state = el('span', 'log-state');
    state.setAttribute('aria-hidden', 'true');
    li.append(el('span', 'log-time', clock(elapsed)), el('span', 'log-tag', t(KIND_LABELS[step.kind])), body, state);
    list.append(li);
    scrollToEnd(instant);
    return { li, step };
  }

  function resolve({ li, step }) {
    li.classList.replace('is-pending', 'is-done');
    tokens += step.tok;
    resolved++;
    renderFoot();
  }

  function finish() {
    complete = true;
    root.classList.add('is-complete');
    renderFoot();
    if (prefersReduced()) pauseBtn.disabled = true; // no loop: the run stays on screen, complete
    else timer.set(() => { reset(); streamNext(); }, LOG_LOOP_HOLD_MS);
  }

  function streamNext() {
    if (index >= LOG_STEPS.length) { finish(); return; }
    const entry = addStep(false);
    timer.set(() => { resolve(entry); timer.set(streamNext, LOG_GAP_MS); }, LOG_PENDING_MS);
  }

  function reset() {
    timer.clear();
    list.textContent = '';
    index = resolved = elapsed = tokens = 0;
    complete = false;
    root.classList.remove('is-complete');
    pauseBtn.disabled = false;
    renderFoot();
  }

  function prefill(count) {
    for (let i = 0; i < count && index < LOG_STEPS.length; i++) resolve(addStep(true));
  }

  pauseBtn.addEventListener('click', () => {
    const paused = !holds.has('user');
    pauseBtn.setAttribute('aria-pressed', String(paused));
    setHold('user', paused);
  }, { signal: ac.signal });

  replayBtn.addEventListener('click', () => {
    pauseBtn.setAttribute('aria-pressed', 'false');
    reset();
    setHold('user', false);
    streamNext();
  }, { signal: ac.signal });

  document.addEventListener('visibilitychange', () => setHold('tab', document.hidden), { signal: ac.signal });
  const unwatch = watchVisibility(root, visible => setHold('view', !visible), { threshold: 0 });

  reset();
  if (prefersReduced()) { prefill(LOG_STEPS.length); finish(); }
  else { prefill(LOG_PREFILL); streamNext(); }

  return () => { ac.abort(); unwatch(); timer.clear(); };
}

/* ---------- Workflow builder ---------- */
function initWorkflow(root) {
  const ac = new AbortController();
  const { signal } = ac;
  const frameEl = root.querySelector('[data-wf-frame]');
  const stage = root.querySelector('[data-wf-stage]');
  const canvas = root.querySelector('[data-wf-canvas]');
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  const nodesLayer = root.querySelector('[data-wf-nodes]');
  const listWrap = root.querySelector('[data-wf-list-wrap]');
  const listOl = root.querySelector('[data-wf-list]');
  const tablist = root.querySelector('[role="tablist"]');
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const nameOut = root.querySelector('[data-wf-name]');
  const statusWrap = root.querySelector('[data-wf-status-wrap]');
  const statusOut = root.querySelector('[data-wf-status]');
  const insMain = root.querySelector('[data-ins-main]');
  const insKind = root.querySelector('[data-ins-kind]');
  const insLabel = root.querySelector('[data-ins-label]');
  const insDetail = root.querySelector('[data-ins-detail]');

  const positions = {};         // template key -> { nodeId: { x, y } } as shares of the canvas
  const nodeEls = new Map();    // canvas buttons
  const stepEls = new Map();    // list items (phone layout)
  const boxes = new Map();      // node centers and sizes in px
  const lit = new Set();        // edges the trace has already travelled
  let key = '', tpl = null, dotId = '';
  let pinned = false;           // true once the user picks a node; until then the inspector follows the run
  let run = { phase: 'idle', i: 0, t: 0 };
  let inView = false, loopRaf = 0, drawRaf = 0, last = 0, dpr = 1;
  let drag = null, suppressClick = false;

  root.style.setProperty('--trace-ms', `${TRACE_MS}ms`);

  const byId = id => tpl.nodes.find(n => n.id === id);
  const edgeKey = (a, b) => `${a}>${b}`;
  const defaultPositions = k => Object.fromEntries(TEMPLATES[k].nodes.map(n => [n.id, { x: n.x, y: n.y }]));

  /* Layout */
  function build() {
    nodesLayer.textContent = '';
    listOl.textContent = '';
    nodeEls.clear(); stepEls.clear(); boxes.clear();
    if (!positions[key]) positions[key] = defaultPositions(key);

    tpl.nodes.forEach((n, i) => {
      const kind = t(KIND_LABELS[n.kind]);

      const btn = el('button', 'wf-node');
      btn.type = 'button';
      btn.dataset.kind = n.kind;
      btn.style.setProperty('--i', i);
      btn.setAttribute('aria-describedby', 'wf-hint');
      const icon = el('span', 'wf-node__icon');
      icon.append(svgIcon(n.kind));
      const text = el('span', 'wf-node__text');
      text.append(el('span', 'wf-node__kind', kind), el('span', 'wf-node__label', t(n.label)));
      const state = el('span', 'wf-node__state');
      state.setAttribute('aria-hidden', 'true');
      btn.append(icon, text, state);
      bindNode(btn, n.id);
      nodesLayer.append(btn);
      nodeEls.set(n.id, btn);

      const li = el('li', 'wf-step');
      li.dataset.kind = n.kind;
      const stepIcon = el('span', 'wf-step__icon');
      stepIcon.append(svgIcon(n.kind));
      const card = el('div', 'wf-step__card');
      const kindLine = el('span', 'wf-step__kind', kind);
      if (!tpl.path.includes(n.id)) {
        li.classList.add('is-branch');
        kindLine.append(el('span', 'wf-step__branch', t('Branch')));
      }
      card.append(kindLine, el('span', 'wf-step__label', t(n.label)), el('span', 'wf-step__detail', t(n.detail)));
      li.append(stepIcon, card);
      listOl.append(li);
      stepEls.set(n.id, li);
    });
    layout();
  }

  function layout() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    const pos = positions[key];
    const sizes = [...nodeEls].map(([id, b]) => [id, b, b.offsetWidth, b.offsetHeight]); // read first, then write
    for (const [id, b, w, h] of sizes) {
      const cx = clamp(pos[id].x * W, w / 2 + NODE_MARGIN, W - w / 2 - NODE_MARGIN);
      const cy = clamp(pos[id].y * H, h / 2 + NODE_MARGIN, H - h / 2 - NODE_MARGIN);
      b.style.left = `${cx}px`;
      b.style.top = `${cy}px`;
      boxes.set(id, { cx, cy, w, h });
    }
  }

  function resizeCanvas() {
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  /* Geometry: a cubic bezier between two nodes, side to side or top to bottom */
  function geom(a, b) {
    const A = boxes.get(a), B = boxes.get(b);
    if (!A || !B) return null;
    const dx = B.cx - A.cx, dy = B.cy - A.cy;
    if (Math.abs(dx) - (A.w + B.w) / 2 > 12) {
      const s = Math.sign(dx);
      const p0 = { x: A.cx + s * A.w / 2, y: A.cy }, p3 = { x: B.cx - s * B.w / 2, y: B.cy };
      const c = Math.max(28, Math.abs(p3.x - p0.x) / 2);
      return [p0, { x: p0.x + s * c, y: p0.y }, { x: p3.x - s * c, y: p3.y }, p3];
    }
    const s = Math.sign(dy) || 1;
    const p0 = { x: A.cx, y: A.cy + s * A.h / 2 }, p3 = { x: B.cx, y: B.cy - s * B.h / 2 };
    const c = Math.max(20, Math.abs(p3.y - p0.y) / 2);
    return [p0, { x: p0.x, y: p0.y + s * c }, { x: p3.x, y: p3.y - s * c }, p3];
  }

  function bez(g, u) {
    const v = 1 - u;
    const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
    return { x: a * g[0].x + b * g[1].x + c * g[2].x + d * g[3].x, y: a * g[0].y + b * g[1].y + c * g[2].y + d * g[3].y };
  }

  /* Drawing */
  function draw() {
    if (!ctx) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    const pathEdges = new Set(tpl.path.slice(1).map((id, i) => edgeKey(tpl.path[i], id)));

    for (const [a, b] of tpl.edges) {
      const g = geom(a, b);
      if (!g) continue;
      const isLit = lit.has(edgeKey(a, b));
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(g[0].x, g[0].y);
      ctx.bezierCurveTo(g[1].x, g[1].y, g[2].x, g[2].y, g[3].x, g[3].y);
      if (isLit) {
        const grad = ctx.createLinearGradient(g[0].x, g[0].y, g[3].x, g[3].y);
        grad.addColorStop(0, COLORS.violet);
        grad.addColorStop(1, COLORS.cyan);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.shadowColor = 'rgba(124,92,255,.85)';
        ctx.shadowBlur = 10;
      } else {
        ctx.strokeStyle = COLORS.edge;
        ctx.lineWidth = 1.5;
        if (!pathEdges.has(edgeKey(a, b))) ctx.setLineDash([4, 6]);
      }
      ctx.stroke();
      ctx.restore();
      for (const p of [g[0], g[3]]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.port;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isLit ? COLORS.cyan : 'rgba(245,243,255,.35)';
        ctx.stroke();
      }
    }
    if (run.phase === 'trace') {
      const g = geom(tpl.path[run.i], tpl.path[run.i + 1]);
      if (g) drawTrace(g, easeInOut(clamp(run.t / TRACE_MS, 0, 1)));
    }
  }

  // The thought trace: the travelled part of the edge fills in, a tapered tail follows a bright head.
  function drawTrace(g, p) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(124,92,255,.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let k = 0; k <= TRACE_SAMPLES; k++) {
      const pt = bez(g, (p * k) / TRACE_SAMPLES);
      if (k === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    const tail = Math.max(0, p - TRACE_TAIL);
    let prev = bez(g, tail);
    ctx.shadowColor = COLORS.cyan;
    for (let k = 1; k <= TRACE_SAMPLES; k++) {
      const a = k / TRACE_SAMPLES;
      const pt = bez(g, tail + (p - tail) * a);
      ctx.strokeStyle = `rgba(34,211,238,${(a * 0.95).toFixed(3)})`;
      ctx.lineWidth = 1 + a * 3.5;
      ctx.shadowBlur = 18 * a;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      prev = pt;
    }
    const head = bez(g, p);
    const glow = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 16);
    glow.addColorStop(0, '#FFFFFF');
    glow.addColorStop(0.25, 'rgba(34,211,238,.9)');
    glow.addColorStop(1, 'rgba(34,211,238,0)');
    ctx.shadowBlur = 0;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* Loop: runs only while the builder is on screen, the tab is visible and motion is allowed */
  const shouldAnimate = () => inView && !document.hidden && !prefersReduced();

  function frame(now) {
    loopRaf = 0;
    const dt = last ? Math.min(now - last, 64) : 0;
    last = now;
    advance(dt);
    draw();
    if (shouldAnimate()) loopRaf = requestAnimationFrame(frame);
    else last = 0;
  }

  function ensureLoop() {
    if (!loopRaf && shouldAnimate()) { last = 0; loopRaf = requestAnimationFrame(frame); }
  }

  function requestDraw() {
    if (loopRaf || drawRaf) return;
    drawRaf = requestAnimationFrame(() => { drawRaf = 0; draw(); });
  }

  /* Run state */
  function setStatus(text, state) {
    statusOut.textContent = text;
    statusWrap.dataset.state = state;
  }

  function setNodeState(id, state) {
    for (const node of [nodeEls.get(id), stepEls.get(id)]) {
      if (!node) continue;
      node.classList.toggle('is-running', state === 'running');
      node.classList.toggle('is-done', state === 'done');
    }
  }

  function showStep() {
    const id = tpl.path[run.i];
    const n = byId(id);
    if (!pinned) select(id, false);
    setStatus(fill('Step {n} of {total} · {label}', { n: run.i + 1, total: tpl.path.length, label: t(n.label) }), 'running');
  }

  function clearRun() {
    tpl.nodes.forEach(n => setNodeState(n.id, ''));
    lit.clear();
    run = { phase: 'idle', i: 0, t: 0 };
    moveDot(tpl.path[0], true);
    setStatus(fill('Ready · {n} nodes', { n: tpl.nodes.length }), 'idle');
  }

  function startRun() {
    clearRun();
    run = { phase: 'node', i: 0, t: 0 };
    setNodeState(tpl.path[0], 'running');
    showStep();
    ensureLoop();
  }

  // Reduced motion: the finished run is shown at once, with every travelled edge lit.
  function completeStatic() {
    clearRun();
    tpl.path.forEach((id, i) => {
      setNodeState(id, 'done');
      if (i) lit.add(edgeKey(tpl.path[i - 1], id));
    });
    const lastId = tpl.path[tpl.path.length - 1];
    run = { phase: 'done', i: tpl.path.length - 1, t: 0 };
    moveDot(lastId, true);
    if (!pinned) select(lastId, false);
    setStatus(fill('Last run complete in {time}', { time: duration(tpl.seconds) }), 'done');
    requestDraw();
  }

  function advance(dt) {
    if (run.phase === 'idle' || run.phase === 'done') return;
    run.t += dt;
    const path = tpl.path;
    if (run.phase === 'node' && run.t >= NODE_RUN_MS) {
      setNodeState(path[run.i], 'done');
      run.t = 0;
      if (run.i === path.length - 1) {
        run.phase = 'hold';
        setStatus(fill('Run complete in {time}', { time: duration(tpl.seconds) }), 'done');
      } else {
        run.phase = 'trace'; // a step just completed: the trace leaves for the next node
        moveDot(path[run.i + 1], false);
      }
    } else if (run.phase === 'trace' && run.t >= TRACE_MS) {
      lit.add(edgeKey(path[run.i], path[run.i + 1]));
      run.i++;
      run.phase = 'node';
      run.t = 0;
      setNodeState(path[run.i], 'running');
      showStep();
    } else if (run.phase === 'hold' && run.t >= RUN_LOOP_HOLD_MS) {
      startRun();
    }
  }

  /* Step list rail (phone layout) */
  function moveDot(id, instant) {
    dotId = id;
    const target = stepEls.get(id), first = stepEls.get(tpl.path[0]);
    if (!target || !first || !listWrap.offsetParent) return; // list hidden on wide screens
    const base = listWrap.getBoundingClientRect().top;
    const centerOf = li => { const r = li.querySelector('.wf-step__icon').getBoundingClientRect(); return r.top + r.height / 2 - base; };
    const y = centerOf(target), y0 = centerOf(first);
    listWrap.classList.toggle('is-instant', instant);
    listWrap.style.setProperty('--dot-y', `${y}px`);
    listWrap.style.setProperty('--fill-top', `${y0}px`);
    listWrap.style.setProperty('--fill-h', `${Math.max(0, y - y0)}px`);
    if (instant) { void listWrap.offsetWidth; listWrap.classList.remove('is-instant'); }
  }

  /* Selection and inspector. Only a selection made by the user is announced; the run following is silent. */
  function select(id, byUser) {
    if (byUser) pinned = true;
    insMain.setAttribute('aria-live', byUser ? 'polite' : 'off');
    nodeEls.forEach((b, nid) => b.classList.toggle('is-selected', nid === id));
    const n = byId(id);
    insKind.dataset.kind = n.kind;
    insKind.textContent = t(KIND_LABELS[n.kind]);
    insLabel.textContent = t(n.label);
    insDetail.textContent = t(n.detail);
  }

  /* Dragging, clicking and arrow keys */
  function moveNode(id, x, y) {
    const box = boxes.get(id);
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!box || !W || !H) return;
    const mx = (box.w / 2 + NODE_MARGIN) / W, my = (box.h / 2 + NODE_MARGIN) / H;
    positions[key][id] = { x: clamp(x, mx, 1 - mx), y: clamp(y, my, 1 - my) };
    layout();
    requestDraw();
  }

  function bindNode(btn, id) {
    btn.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const box = boxes.get(id);
      const r = stage.getBoundingClientRect();
      if (!box) return;
      drag = { id, pointerId: e.pointerId, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left - box.cx, oy: e.clientY - r.top - box.cy, moved: false };
      if (typeof btn.setPointerCapture === 'function') btn.setPointerCapture(e.pointerId);
    }, { signal });
    btn.addEventListener('pointermove', e => {
      if (!drag || drag.id !== id || drag.pointerId !== e.pointerId) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < DRAG_THRESHOLD) return;
      drag.moved = true;
      btn.classList.add('is-dragging');
      const r = stage.getBoundingClientRect();
      moveNode(id, (e.clientX - r.left - drag.ox) / r.width, (e.clientY - r.top - drag.oy) / r.height);
    }, { signal });
    const end = e => {
      if (!drag || drag.id !== id || drag.pointerId !== e.pointerId) return;
      btn.classList.remove('is-dragging');
      suppressClick = drag.moved;
      drag = null;
    };
    btn.addEventListener('pointerup', end, { signal });
    btn.addEventListener('pointercancel', end, { signal });
    btn.addEventListener('click', () => {
      if (suppressClick) { suppressClick = false; return; }
      select(id, true);
    }, { signal });
    btn.addEventListener('keydown', e => {
      const step = e.shiftKey ? NUDGE_BIG : NUDGE;
      const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!delta) return;
      e.preventDefault();
      const p = positions[key][id];
      moveNode(id, p.x + delta[0], p.y + delta[1]);
    }, { signal });
  }

  /* Templates */
  function activate(nextKey, focusTab) {
    if (nextKey === key) return;
    key = nextKey;
    tpl = TEMPLATES[key];
    tabs.forEach(tab => {
      const on = tab.dataset.template === key;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on) {
        frameEl.setAttribute('aria-labelledby', tab.id);
        if (focusTab) tab.focus();
      }
    });
    nameOut.textContent = t(tpl.name);
    build();
    pinned = false;
    select(tpl.nodes[0].id, false);
    if (prefersReduced()) completeStatic();
    else { clearRun(); if (inView) startRun(); }
    requestDraw();
  }

  tabs.forEach(tab => tab.addEventListener('click', () => activate(tab.dataset.template, false), { signal }));
  tablist.addEventListener('keydown', e => {
    const i = tabs.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    activate(tabs[next].dataset.template, true);
  }, { signal });

  root.querySelector('[data-wf-run]').addEventListener('click', () => (prefersReduced() ? completeStatic() : startRun()), { signal });
  root.querySelector('[data-wf-reset]').addEventListener('click', () => {
    positions[key] = defaultPositions(key);
    layout();
    requestDraw();
  }, { signal });

  /* Sizing, visibility and layout switches */
  const relayout = () => { resizeCanvas(); layout(); moveDot(dotId, true); draw(); };
  let ro = null;
  if ('ResizeObserver' in window) { ro = new ResizeObserver(relayout); ro.observe(frameEl); }
  else window.addEventListener('resize', relayout, { signal });
  onMediaChange(media(FLOW_LIST_QUERY), relayout, signal);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!signal.aborted) relayout(); });

  document.addEventListener('visibilitychange', ensureLoop, { signal });
  const unwatch = watchVisibility(frameEl, visible => {
    inView = visible;
    if (visible && !prefersReduced() && run.phase === 'idle') startRun();
    ensureLoop();
  }, { threshold: 0.2 });

  activate('refund', false);
  resizeCanvas();
  requestDraw();

  return () => {
    ac.abort();
    unwatch();
    if (ro) ro.disconnect();
    cancelAnimationFrame(loopRaf);
    cancelAnimationFrame(drawRaf);
    loopRaf = drawRaf = 0;
  };
}

/* ---------- Pricing toggle ---------- */
function initPricing(root) {
  const ac = new AbortController();
  const sw = root.querySelector('[data-billing]');
  const amounts = root.querySelectorAll('[data-price]');
  const notes = root.querySelectorAll('[data-price-note]');

  function apply(yearly) {
    sw.setAttribute('aria-checked', String(yearly));
    root.classList.toggle('is-yearly', yearly);
    amounts.forEach(node => {
      node.classList.remove('is-swap');
      void node.offsetWidth; // restart the swap animation
      node.classList.add('is-swap');
      node.textContent = numberFormat.format(Number(yearly ? node.dataset.yearly : node.dataset.monthly));
    });
    notes.forEach(node => {
      node.textContent = yearly
        ? fill('{amount} billed once a year', { amount: usdWhole.format(Number(node.dataset.yearlyTotal)) })
        : t('Billed monthly');
    });
  }

  sw.addEventListener('click', () => apply(sw.getAttribute('aria-checked') !== 'true'), { signal: ac.signal });
  root.querySelectorAll('[data-bill]').forEach(label => {
    label.addEventListener('click', () => apply(label.dataset.bill === 'yearly'), { signal: ac.signal });
  });
  return () => ac.abort();
}

/* ---------- FAQ accordion ---------- */
function initFaq(root) {
  const ac = new AbortController();
  root.querySelectorAll('.faq__q').forEach(btn => {
    const panel = document.getElementById(btn.getAttribute('aria-controls'));
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      if (panel) panel.classList.toggle('is-open', open);
    }, { signal: ac.signal });
  });
  return () => ac.abort();
}

/* ---------- Bento spotlight (fine pointers only) ---------- */
function initSpotlight(cards) {
  const ac = new AbortController();
  if (!media('(hover: hover) and (pointer: fine)').matches) return () => {};
  cards.forEach(card => card.addEventListener('pointermove', e => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${e.clientX - r.left}px`);
    card.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { signal: ac.signal }));
  return () => ac.abort();
}

/* ---------- Scroll reveal ---------- */
function initReveal(items) {
  if (prefersReduced() || !('IntersectionObserver' in window) || !items.length) return () => {};
  document.documentElement.classList.add('has-reveal');
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }), { rootMargin: REVEAL_MARGIN, threshold: 0 });
  items.forEach(item => io.observe(item));
  return () => { io.disconnect(); document.documentElement.classList.remove('has-reveal'); };
}

/* ---------- Boot ---------- */
const teardown = [];
const mount = (selector, init) => { const node = document.querySelector(selector); if (node) teardown.push(init(node)); };

mount('[data-nav]', initNav);
mount('[data-runlog]', initRunLog);
mount('[data-wf]', initWorkflow);
mount('[data-pricing]', initPricing);
mount('[data-faq]', initFaq);
mount('[data-hero]', hero => watchVisibility(hero, visible => hero.classList.toggle('is-offscreen', !visible)));
teardown.push(initSpotlight([...document.querySelectorAll('.bento-card')]));
teardown.push(initReveal([...document.querySelectorAll('.reveal')]));

// Lets a host page stop every loop, timer, observer and listener of this demo.
window.RelayaLanding = { destroy() { teardown.splice(0).forEach(fn => fn()); } };
