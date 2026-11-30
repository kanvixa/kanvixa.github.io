'use strict';

/* ---------- Options ---------- */
const CLOSE_IN_MS = (((2 * 24 + 14) * 60 + 37) * 60 + 12) * 1000; // demo clock: 2d 14h 37m 12s from page load
const SKIP_TO_MS = 10 * 1000;               // "Skip to final 10 s"
const OPENED_AGO_MS = 26 * 3600 * 1000;      // raffle opened this long before page load
const NOTIFY_AFTER_MS = 2 * 3600 * 1000;     // winners notified after close
const PICKUP_AFTER_MS = 3 * 24 * 3600 * 1000;
const TOTAL_PAIRS = 1200;
const START_ENTRIES = 48213;
const ENTRY_GROWTH_CHANCE = 0.35;            // chance per second that new entries arrive
const ENTRY_GROWTH_MAX = 3;
const ZOOM_SCALE = 2.4;
const REEL_INTERVAL_MS = 90;
const SUBMIT_DELAY_MS = 900;
const SWEEP_MS = 900;
const DEFAULT_USUAL_SIZE = 9;
const FIT_OFFSET = 0.5;                      // runs half size big
const REVEAL_THRESHOLD = 0.06;
const REVEAL_ROOT_MARGIN = '0px 0px -4% 0px';
const COLORWAYS = {
  afterhours: { name: 'Afterhours', code: 'NS01-AH' },
  neon: { name: 'Neon Static', code: 'NS01-NS' },
  bone: { name: 'Bone Run', code: 'NS01-BR' },
};
// status: open | low (high demand) | sold. Pair counts add up to TOTAL_PAIRS.
const SIZES = [
  { us: '6', pairs: 40, status: 'open' }, { us: '6.5', pairs: 48, status: 'open' },
  { us: '7', pairs: 64, status: 'open' }, { us: '7.5', pairs: 88, status: 'open' },
  { us: '8', pairs: 104, status: 'open' }, { us: '8.5', pairs: 88, status: 'low' },
  { us: '9', pairs: 112, status: 'low' }, { us: '9.5', pairs: 96, status: 'sold' },
  { us: '10', pairs: 108, status: 'sold' }, { us: '10.5', pairs: 96, status: 'sold' },
  { us: '11', pairs: 88, status: 'low' }, { us: '11.5', pairs: 72, status: 'open' },
  { us: '12', pairs: 64, status: 'open' }, { us: '12.5', pairs: 48, status: 'open' },
  { us: '13', pairs: 40, status: 'open' }, { us: '13.5', pairs: 24, status: 'open' },
  { us: '14', pairs: 20, status: 'open' },
];
const STATUS_LABEL = { open: 'Open', low: 'High demand', sold: 'Sold out' };
const DEMAND_LABEL = { open: 'Steady', low: 'High demand' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/* ---------- Helpers ---------- */
const tr = typeof window.kxT === 'function' ? window.kxT : s => s;
const fill = (template, vars) => tr(template).replace(/\{(\w+)\}/g, (_, k) => vars[k]);
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const root = document.documentElement;
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
const nf = new Intl.NumberFormat(LOCALE);
const zf = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
const pad = (n, len = 2) => String(n).padStart(len, '0');
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const randInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));

let start = 1;
for (const s of SIZES) { s.from = start; s.to = start + s.pairs - 1; start = s.to + 1; }
const OPEN_PAIRS = SIZES.reduce((sum, s) => sum + (s.status === 'sold' ? 0 : s.pairs), 0);

const rmq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduced = !!(rmq && rmq.matches);

const fmtDate = (() => {
  let f = null;
  try { f = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch {}
  return ms => (f ? f.format(new Date(ms)) : new Date(ms).toLocaleString());
})();

root.classList.add('js');

/* ---------- State ---------- */
const loadedAt = Date.now();
let deadline = loadedAt + CLOSE_IN_MS;
let state = 'open';
let entries = START_ENTRIES;
let heroVisible = true;
let tickTimer = 0;
let reelTimer = 0;
let sweepTimer = 0;
let lastMinuteKey = '';

const hero = $('.hero');
const announcer = $('#announcer');
function announce(msg) {
  announcer.textContent = '';
  setTimeout(() => { announcer.textContent = msg; }, 60);
}

/* ---------- Split-flap countdown ---------- */
function buildFlap(ch) {
  const el = document.createElement('span');
  el.className = 'flap';
  el.innerHTML =
    '<span class="flap__half flap__half--top"><span class="flap__glyph"></span></span>' +
    '<span class="flap__half flap__half--bottom"><span class="flap__glyph"></span></span>' +
    '<span class="flap__half flap__half--top flap__leaf flap__leaf--top"><span class="flap__glyph"></span></span>' +
    '<span class="flap__half flap__half--bottom flap__leaf flap__leaf--bottom"><span class="flap__glyph"></span></span>';
  const g = $$('.flap__glyph', el); // static top, static bottom, leaf top, leaf bottom
  const flap = { el, g, value: ch };
  g.forEach(x => { x.textContent = ch; });
  el.lastElementChild.addEventListener('animationend', () => finishFlap(flap));
  return flap;
}
function finishFlap(f) {
  f.g.forEach(x => { if (x.textContent !== f.value) x.textContent = f.value; });
  f.el.classList.remove('is-flipping');
}
function setFlap(f, ch, animate) {
  if (f.value === ch) return;
  if (f.el.classList.contains('is-flipping')) finishFlap(f);
  const old = f.value;
  f.value = ch;
  if (!animate) { finishFlap(f); return; }
  f.g[0].textContent = ch; f.g[3].textContent = ch;
  f.g[1].textContent = old; f.g[2].textContent = old;
  void f.el.offsetWidth;
  f.el.classList.add('is-flipping');
}
const flaps = {};
for (const box of $$('.cd-digits')) {
  const text = box.textContent.trim();
  box.textContent = '';
  flaps[box.dataset.unit] = [...text].map(ch => { const f = buildFlap(ch); box.append(f.el); return f; });
}

const mbarTime = $('#mbarTime');
const ctaTime = $('#ctaTime');
const cdText = $('#cdText');
function render(left, animate) {
  const total = Math.max(0, Math.ceil(left / 1000));
  const parts = {
    d: pad(Math.min(99, Math.floor(total / 86400))),
    h: pad(Math.floor((total % 86400) / 3600)),
    m: pad(Math.floor((total % 3600) / 60)),
    s: pad(total % 60),
  };
  const anim = animate && !reduced && !document.hidden && heroVisible;
  for (const unit of Object.keys(parts)) {
    const list = flaps[unit];
    if (list) list.forEach((f, i) => setFlap(f, parts[unit][i] || '0', anim));
  }
  mbarTime.textContent = `${parts.d}:${parts.h}:${parts.m}:${parts.s}`;
  ctaTime.textContent = `${parts.d}d ${parts.h}h ${parts.m}m ${parts.s}s`;
  const minuteKey = parts.d + parts.h + parts.m;
  if (minuteKey !== lastMinuteKey) {
    lastMinuteKey = minuteKey;
    cdText.textContent = fill('Raffle closes in {d} days, {h} hours, {m} minutes.', { d: +parts.d, h: +parts.h, m: +parts.m });
  }
}

function tick() {
  clearTimeout(tickTimer);
  tickTimer = 0;
  if (state !== 'open') return;
  const left = deadline - Date.now();
  if (left <= 0) {
    render(0, true);
    setState('draw');
    announce(tr('The raffle has closed. Draw in progress.'));
    return;
  }
  render(left, true);
  if (Math.random() < ENTRY_GROWTH_CHANCE) { entries += randInt(1, ENTRY_GROWTH_MAX); updateStock(); }
  if (!document.hidden) tickTimer = setTimeout(tick, (left % 1000 || 1000) + 15);
}

/* ---------- Stock ---------- */
const stockLabel = $('#stockLabel');
const stockValue = $('#stockValue');
const stockMeter = $('#stockMeter');
const entryLine = $('#entryLine');
function updateStock() {
  const draw = state === 'draw';
  const pairs = draw ? TOTAL_PAIRS : OPEN_PAIRS;
  const odds = nf.format(Math.max(1, Math.round(entries / TOTAL_PAIRS)));
  stockLabel.textContent = tr(draw ? 'Pairs in the draw' : 'Pairs open for entry');
  stockValue.textContent = `${nf.format(pairs)} / ${nf.format(TOTAL_PAIRS)}`;
  stockMeter.style.setProperty('--fill', `${(pairs / TOTAL_PAIRS) * 100}%`);
  stockMeter.setAttribute('aria-valuenow', String(pairs));
  stockMeter.setAttribute('aria-valuetext', fill(draw ? '{n} of {t} pairs in the draw' : '{n} of {t} pairs open for entry', { n: nf.format(pairs), t: nf.format(TOTAL_PAIRS) }));
  entryLine.textContent = fill(draw ? '{n} entries locked · odds about 1 in {o}' : '{n} entries so far · odds about 1 in {o}', { n: nf.format(entries), o: odds });
}

/* ---------- Draw reel ---------- */
const reelNum = $('#reelNum');
const reelEntry = $('#reelEntry');
function spinReel() {
  reelNum.textContent = pad(randInt(1, TOTAL_PAIRS), 4);
  reelEntry.textContent = 'NS01-' + pad(randInt(1, entries), 6);
}
function syncReel() {
  const run = state === 'draw' && !reduced && !document.hidden && heroVisible;
  if (run && !reelTimer) reelTimer = setInterval(spinReel, REEL_INTERVAL_MS);
  else if (!run && reelTimer) { clearInterval(reelTimer); reelTimer = 0; }
}

/* ---------- Timeline and dates ---------- */
const stepKeys = ['open', 'close', 'draw', 'notify', 'pickup'];
const stepEls = stepKeys.map(k => $(`.step[data-step="${k}"]`));
const rulesDraw = $('#rulesDraw');
function setTime(el, ms) {
  el.textContent = fmtDate(ms);
  el.setAttribute('datetime', new Date(ms).toISOString());
}
function updateTimes() {
  const times = [loadedAt - OPENED_AGO_MS, deadline, deadline, deadline + NOTIFY_AFTER_MS, deadline + PICKUP_AFTER_MS];
  stepEls.forEach((el, i) => setTime($('.step__time', el), times[i]));
  setTime(rulesDraw, deadline);
  if (entryNumber) $('#tDraw').textContent = fmtDate(deadline);
}
function updateTimeline() {
  const current = state === 'draw' ? 2 : 1;
  stepEls.forEach((el, i) => {
    el.classList.toggle('is-done', i < current);
    el.classList.toggle('is-current', i === current);
    $('.step__status', el).textContent = tr(i < current ? 'Done' : i === current ? 'Now' : 'Next');
  });
}

/* ---------- Open / draw state ---------- */
const drawToggle = $('#drawToggle');
const raffleFields = $('#raffleFields');
const editBtn = $('#editBtn');
const ticketStatus = $('#ticketStatus');
function setState(next) {
  if (state === next) return;
  state = next;
  root.dataset.state = next;
  drawToggle.setAttribute('aria-checked', String(next === 'draw'));
  if (!reduced) {
    hero.classList.remove('is-switching');
    void hero.offsetWidth;
    hero.classList.add('is-switching');
    clearTimeout(sweepTimer);
    sweepTimer = setTimeout(() => hero.classList.remove('is-switching'), SWEEP_MS);
  }
  raffleFields.disabled = next === 'draw';
  editBtn.disabled = next === 'draw';
  ticketStatus.textContent = next === 'draw' && entryNumber ? tr('Entries are locked while the draw runs.') : '';
  updateTimeline();
  updateStock();
  renderVerify();
  syncReel();
}

drawToggle.addEventListener('click', () => {
  if (state === 'open') {
    clearTimeout(tickTimer);
    setState('draw');
    announce(tr('The raffle has closed. Draw in progress.'));
  } else {
    if (deadline - Date.now() < 1000) { deadline = Date.now() + CLOSE_IN_MS; updateTimes(); }
    setState('open');
    tick();
    announce(tr('The raffle is open again.'));
  }
});
$('#skipBtn').addEventListener('click', () => {
  deadline = Date.now() + SKIP_TO_MS;
  updateTimes();
  setState('open');
  tick();
  announce(tr('Countdown set to the final 10 seconds.'));
});

/* ---------- Colorway picker ---------- */
const cwButtons = $$('#cwList .cw');
function setColorway(btn, focus) {
  cwButtons.forEach(b => {
    const on = b === btn;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
  const key = btn.dataset.colorway;
  const cw = COLORWAYS[key];
  root.dataset.colorway = key;
  $$('[data-cw-name]').forEach(el => { el.textContent = tr(cw.name); });
  $$('[data-cw-code]').forEach(el => { el.textContent = cw.code; });
  if (focus) btn.focus();
}
cwButtons.forEach((btn, i) => {
  btn.addEventListener('click', () => setColorway(btn, false));
  btn.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setColorway(cwButtons[(i + step + cwButtons.length) % cwButtons.length], true);
  });
});

/* ---------- Forms: shared ---------- */
function setError(input, errEl, msg) {
  errEl.textContent = msg;
  errEl.hidden = !msg;
  if (msg) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  const check = input.closest('.check');
  if (check) check.classList.toggle('has-error', !!msg);
}
function emailError(v) {
  if (!v) return tr('Enter your email address.');
  if (!EMAIL_RE.test(v)) return tr('Enter a valid email, like name@example.com.');
  return '';
}

/* ---------- Size grid ---------- */
const grid = $('#sizeGrid');
const rSize = $('#rSize');
const panels = { empty: $('[data-panel="empty"]'), open: $('[data-panel="open"]'), sold: $('[data-panel="sold"]') };
const notifyForm = $('#notifyForm');
const notifyEmail = $('#notifyEmail');
const notifyEmailError = $('#notifyEmailError');
const notifyDone = $('#notifyDone');
const notifyDoneText = $('#notifyDoneText');
const notified = new Map();
let selectedSize = -1;

const sizeCells = SIZES.map((s, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'size';
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-checked', 'false');
  b.tabIndex = i === 0 ? 0 : -1;
  b.dataset.status = s.status;
  b.innerHTML = `<span class="size__us">US</span><span class="size__num">${s.us}</span><span class="size__status"></span>`;
  $('.size__status', b).textContent = tr(STATUS_LABEL[s.status]);
  grid.append(b);
  return b;
});

// Empty-state overview: one bar per size, height relative to the largest run.
const sizeChart = $('#sizeChart');
const maxPairs = Math.max(...SIZES.map(s => s.pairs));
SIZES.forEach((s, j) => {
  const bar = document.createElement('span');
  bar.dataset.status = s.status;
  bar.style.setProperty('--h', (s.pairs / maxPairs).toFixed(3));
  bar.style.setProperty('--j', String(j));
  sizeChart.append(bar);
});
$('#statSizes').textContent = nf.format(SIZES.length);
$('#statSold').textContent = nf.format(SIZES.filter(s => s.status === 'sold').length);
$('#statOpen').textContent = nf.format(OPEN_PAIRS);

for (const s of SIZES) {
  const o = document.createElement('option');
  o.value = s.us;
  o.textContent = s.status === 'sold' ? `US ${s.us} · ${tr('Sold out')}` : `US ${s.us}`;
  o.disabled = s.status === 'sold';
  rSize.append(o);
}

function showNotifyState(s) {
  const email = notified.get(s.us);
  notifyForm.hidden = !!email;
  notifyDone.hidden = !email;
  if (email) notifyDoneText.textContent = fill("You're on the list. We'll email {email} if a US {s} pair frees up.", { email, s: s.us });
  setError(notifyEmail, notifyEmailError, '');
}

function selectSize(i, opts = {}) {
  selectedSize = i;
  const s = SIZES[i];
  sizeCells.forEach((c, j) => {
    c.setAttribute('aria-checked', String(j === i));
    c.tabIndex = j === i ? 0 : -1;
  });
  if (opts.focus) sizeCells[i].focus(opts.preventScroll ? { preventScroll: true } : undefined);
  panels.empty.hidden = true;
  panels.open.hidden = s.status === 'sold';
  panels.sold.hidden = s.status !== 'sold';
  const p = s.status === 'sold' ? panels.sold : panels.open;
  $('[data-f="size"]', p).textContent = s.us;
  if (s.status === 'sold') {
    $('[data-f="soldText"]', p).textContent = fill('All {n} pairs in this size hit their entry cap. If a winner skips checkout, the pair goes to the restock list.', { n: nf.format(s.pairs) });
    showNotifyState(s);
  } else {
    $('[data-f="pairs"]', p).textContent = nf.format(s.pairs);
    $('[data-f="range"]', p).textContent = `${pad(s.from, 4)}–${pad(s.to, 4)}`;
    $('[data-f="demand"]', p).textContent = tr(DEMAND_LABEL[s.status]);
    if (!opts.fromForm) { rSize.value = s.us; setError(rSize, $('#rSizeError'), ''); }
  }
}

grid.addEventListener('click', e => {
  const cell = e.target.closest('.size');
  if (cell) selectSize(sizeCells.indexOf(cell));
});
grid.addEventListener('keydown', e => {
  const i = sizeCells.indexOf(e.target);
  if (i < 0) return;
  const cols = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length || 1;
  const last = sizeCells.length - 1;
  const next = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + cols, ArrowUp: i - cols, Home: 0, End: last }[e.key];
  if (next === undefined) return;
  e.preventDefault();
  selectSize(clamp(next, 0, last), { focus: true });
});

notifyForm.addEventListener('submit', e => {
  e.preventDefault();
  const v = notifyEmail.value.trim();
  const msg = emailError(v);
  setError(notifyEmail, notifyEmailError, msg);
  if (msg) { notifyEmail.focus(); return; }
  const s = SIZES[selectedSize];
  notified.set(s.us, v);
  notifyEmail.value = '';
  showNotifyState(s);
  notifyDone.focus();
});
notifyEmail.addEventListener('input', () => setError(notifyEmail, notifyEmailError, ''));

/* ---------- Raffle form and ticket ---------- */
const raffleForm = $('#raffleForm');
const rEmail = $('#rEmail');
const rRegion = $('#rRegion');
const rConsent = $('#rConsent');
const submitBtn = $('#submitBtn');
const submitLabel = $('#submitLabel');
const entryCard = $('#entryCard');
const ticket = $('#ticket');
const ticketNum = $('#ticketNum');
const ticketCode = $('#ticketCode');
const fields = [
  [rEmail, $('#rEmailError'), () => emailError(rEmail.value.trim())],
  [rSize, $('#rSizeError'), () => (rSize.value ? '' : tr('Choose a size.'))],
  [rRegion, $('#rRegionError'), () => (rRegion.value ? '' : tr('Choose your region.'))],
  [rConsent, $('#rConsentError'), () => (rConsent.checked ? '' : tr('Tick the box to accept the raffle terms.'))],
];
let entryNumber = '';
let submitting = false;

fields.forEach(([input, err]) => {
  const clear = () => { if (!err.hidden) setError(input, err, ''); };
  input.addEventListener('input', clear);
  input.addEventListener('change', clear);
});
rSize.addEventListener('change', () => {
  const i = SIZES.findIndex(s => s.us === rSize.value);
  if (i >= 0) selectSize(i, { fromForm: true });
});

function maskEmail(v) {
  const [user, domain] = v.split('@');
  return `${user.charAt(0)}••••@${domain}`;
}
function drawBarcode(text) {
  const NS = 'http://www.w3.org/2000/svg';
  let seed = 0;
  for (const ch of text) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  ticketCode.textContent = '';
  for (let x = 0; x < 298;) {
    const w = Math.min(1 + Math.floor(rnd() * 3.5), 300 - x);
    const r = document.createElementNS(NS, 'rect');
    r.setAttribute('x', x); r.setAttribute('y', 0);
    r.setAttribute('width', w); r.setAttribute('height', 48);
    ticketCode.append(r);
    x += w + 1 + Math.floor(rnd() * 3);
  }
}
function resetSubmit() {
  submitting = false;
  submitBtn.classList.remove('is-loading');
  submitBtn.disabled = false;
  submitBtn.removeAttribute('aria-busy');
  submitLabel.textContent = tr(entryNumber ? 'Update entry' : 'Submit entry');
}
function showTicket() {
  const isUpdate = !!entryNumber;
  if (!isUpdate) {
    entries += 1;
    entryNumber = 'NS01-' + pad(entries, 6);
    updateStock();
    drawBarcode(entryNumber);
  }
  ticketNum.textContent = entryNumber;
  $('#ticketTitle').textContent = tr(isUpdate ? 'Entry updated.' : "You're in the draw.");
  $('#tEmail').textContent = maskEmail(rEmail.value.trim());
  $('#tSize').textContent = `US ${rSize.value}`;
  $('#tRegion').textContent = rRegion.options[rRegion.selectedIndex].text;
  $('#tColorway').textContent = tr(COLORWAYS[root.dataset.colorway].name);
  $('#tDraw').textContent = fmtDate(deadline);
  ticketStatus.textContent = isUpdate ? tr('Your entry number stays the same.') : '';
  resetSubmit();
  entryCard.hidden = true;
  ticket.hidden = false;
  ticket.focus();
}
raffleForm.addEventListener('submit', e => {
  e.preventDefault();
  if (state === 'draw' || submitting) return;
  let first = null;
  for (const [input, err, check] of fields) {
    const msg = check();
    setError(input, err, msg);
    if (msg && !first) first = input;
  }
  if (first) { first.focus(); return; }
  submitting = true;
  submitBtn.classList.add('is-loading');
  submitBtn.disabled = true;
  submitBtn.setAttribute('aria-busy', 'true');
  submitLabel.textContent = tr('Submitting…');
  setTimeout(showTicket, SUBMIT_DELAY_MS);
});

editBtn.addEventListener('click', () => {
  if (state === 'draw') return;
  ticket.hidden = true;
  entryCard.hidden = false;
  resetSubmit();
  rEmail.focus();
});
function selectTicketNumber() {
  const sel = window.getSelection ? window.getSelection() : null;
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(ticketNum);
  sel.removeAllRanges();
  sel.addRange(range);
}
$('#copyBtn').addEventListener('click', () => {
  const done = ok => { ticketStatus.textContent = tr(ok ? 'Entry number copied.' : 'Copy failed. Select the number and copy it manually.'); };
  const fail = () => { selectTicketNumber(); done(false); };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(entryNumber).then(() => done(true), fail);
  } else fail();
});

/* ---------- Materials zoom ---------- */
const zoomBox = $('#zoom');
const zoomInner = $('#zoomInner');
const zoomLevel = $('#zoomLevel');
const zoomReset = $('#zoomReset');
const callouts = $$('.callout');
const hotspots = $$('.hotspot');
const details = $$('[data-detail]');
let activeDetail = null;

function showDetail(key) {
  activeDetail = key;
  callouts.forEach(c => c.setAttribute('aria-pressed', String(c.dataset.callout === key)));
  hotspots.forEach(h => h.classList.toggle('is-active', h.dataset.hotspot === key));
  details.forEach(d => { d.hidden = d.dataset.detail !== (key || 'none'); });
  if (key) {
    const c = callouts.find(b => b.dataset.callout === key);
    const tx = clamp(50 - parseFloat(c.dataset.x) * ZOOM_SCALE, (1 - ZOOM_SCALE) * 100, 0);
    const ty = clamp(50 - parseFloat(c.dataset.y) * ZOOM_SCALE, (1 - ZOOM_SCALE) * 100, 0);
    zoomInner.style.setProperty('--z', ZOOM_SCALE);
    zoomInner.style.setProperty('--tx', tx);
    zoomInner.style.setProperty('--ty', ty);
    zoomLevel.textContent = zf.format(ZOOM_SCALE) + '×';
  } else {
    ['--z', '--tx', '--ty'].forEach(p => zoomInner.style.removeProperty(p));
    zoomLevel.textContent = '1×';
  }
  zoomBox.classList.toggle('is-zoomed', !!key);
  zoomReset.setAttribute('aria-disabled', String(!key));
}
const toggleDetail = key => showDetail(activeDetail === key ? null : key);
callouts.forEach(c => c.addEventListener('click', () => toggleDetail(c.dataset.callout)));
hotspots.forEach(h => h.addEventListener('click', () => toggleDetail(h.dataset.hotspot)));
zoomReset.addEventListener('click', () => { if (activeDetail) showDetail(null); });
$('.mat').addEventListener('keydown', e => {
  if (e.key === 'Escape' && activeDetail) { e.preventDefault(); showDetail(null); }
});

/* ---------- Fit advisor ---------- */
const fitUsual = $('#fitUsual');
const fitRec = $('#fitRec');
const fitNote = $('#fitNote');
const fitSelect = $('#fitSelect');
for (let v = 6; v <= 14.5; v += 0.5) {
  const o = document.createElement('option');
  o.value = String(v);
  o.textContent = `US ${v}`;
  fitUsual.append(o);
}
fitUsual.value = String(DEFAULT_USUAL_SIZE);
function recIndex() {
  const rec = String(clamp(parseFloat(fitUsual.value) - FIT_OFFSET, 6, 14));
  return SIZES.findIndex(s => s.us === rec);
}
function updateAdvisor() {
  const s = SIZES[recIndex()];
  fitRec.textContent = `US ${s.us}`;
  const notes = {
    low: 'US {s} is in high demand, but every entry has the same odds.',
    open: 'US {s} is open with {n} numbered pairs.',
    sold: 'US {s} is sold out. Select it to set up a restock alert.',
  };
  fitNote.textContent = fill(notes[s.status], { s: s.us, n: nf.format(s.pairs) });
  fitSelect.textContent = fill('Select US {s}', { s: s.us });
}
fitUsual.addEventListener('change', updateAdvisor);
fitSelect.addEventListener('click', () => {
  const i = recIndex();
  $('#sizes').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  selectSize(i, { focus: true, preventScroll: true });
});

/* ---------- Authenticity check ---------- */
const verifyInput = $('#verifyInput');
const verifyInputError = $('#verifyInputError');
let verifiedPair = 0;
function renderVerify() {
  if (!verifiedPair) return;
  const s = SIZES.find(x => verifiedPair >= x.from && verifiedPair <= x.to);
  $('#verifyEmpty').hidden = true;
  $('#verifyResult').hidden = false;
  $('#verifyNum').textContent = fill('Pair No. {n}', { n: pad(verifiedPair, 4) });
  $('#verifySize').textContent = `US ${s.us}`;
  $('#verifyStatus').textContent = tr(state === 'draw' ? 'Being matched in the draw' : 'Reserved for the raffle');
}
$('#verifyForm').addEventListener('submit', e => {
  e.preventDefault();
  const m = verifyInput.value.trim().match(/^#?\s*(\d{1,4})$/);
  const n = m ? parseInt(m[1], 10) : NaN;
  if (!(n >= 1 && n <= TOTAL_PAIRS)) {
    setError(verifyInput, verifyInputError, tr('Enter a whole number from 1 to 1,200.'));
    verifyInput.focus();
    return;
  }
  setError(verifyInput, verifyInputError, '');
  verifiedPair = n;
  renderVerify();
});
verifyInput.addEventListener('input', () => setError(verifyInput, verifyInputError, ''));

/* ---------- Navigation ---------- */
const nav = $('.nav');
const navToggle = $('#navToggle');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', tr(open ? 'Close menu' : 'Open menu'));
}
navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
$('#navLinks').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
});
document.addEventListener('click', e => { if (nav.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false); });
addEventListener('resize', () => { if (innerWidth > 900 && nav.classList.contains('is-open')) setMenu(false); });

/* ---------- Observers ---------- */
if ('IntersectionObserver' in window) {
  new IntersectionObserver(list => {
    for (const en of list) { heroVisible = en.isIntersecting; syncReel(); }
  }).observe(hero);

  const pauseIO = new IntersectionObserver(list => {
    for (const en of list) en.target.classList.toggle('is-offscreen', !en.isIntersecting);
  });
  $$('[data-pause-offscreen]').forEach(el => pauseIO.observe(el));

  // The phone bar stays out of the way while the hero buttons or the raffle form are on screen.
  const mbar = $('#mbar');
  const mbarBlockers = new Set();
  mbar.classList.add('is-hidden');
  const mbarIO = new IntersectionObserver(list => {
    for (const en of list) {
      if (en.isIntersecting) mbarBlockers.add(en.target);
      else mbarBlockers.delete(en.target);
    }
    mbar.classList.toggle('is-hidden', mbarBlockers.size > 0);
  });
  [$('.hero__ctas'), $('#raffle')].forEach(el => mbarIO.observe(el));

  const revealIO = new IntersectionObserver((list, obs) => {
    for (const en of list) if (en.isIntersecting) { en.target.classList.add('is-in'); obs.unobserve(en.target); }
  }, { threshold: REVEAL_THRESHOLD, rootMargin: REVEAL_ROOT_MARGIN });
  $$('.reveal').forEach(el => revealIO.observe(el));
} else {
  $$('.reveal').forEach(el => el.classList.add('is-in'));
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(tickTimer);
  else tick();
  syncReel();
});
if (rmq) {
  const onMotion = e => { reduced = e.matches; syncReel(); };
  if (typeof rmq.addEventListener === 'function') rmq.addEventListener('change', onMotion);
  else if (typeof rmq.addListener === 'function') rmq.addListener(onMotion);
}

/* ---------- Init ---------- */
render(deadline - Date.now(), false);
updateStock();
updateTimes();
updateTimeline();
updateAdvisor();
tick();
