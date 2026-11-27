/* TV Wallboard — plain JavaScript, no dependencies, no network.
   DATA is the first screen and the shape fetchData() must resolve with.
   The number and the types of the slides are read once, at start. */
const DATA = {
  title: 'Operations wallboard',
  slideSeconds: 8,          // default time on each slide; a slide may override it with `seconds`
  controlsHideMs: 3000,     // the controls disappear after this much time without input
  slides: [
    { type: 'kpi', label: 'Orders shipped today', value: 1284, target: 1500, unit: 'orders',
      deltaPct: 6.4, deltaLabel: 'compared with yesterday at this time' },
    { type: 'ranking', label: 'Top teams this week', unit: 'orders', rows: [
      { name: 'North hub', value: 412 },
      { name: 'Harbor dock', value: 388 },
      { name: 'East line', value: 351 },
      { name: 'Returns desk', value: 297 },
      { name: 'Night shift', value: 264 }
    ] },
    { type: 'line', label: 'Orders per hour', unit: 'orders', seconds: 10, points: [
      { x: '08:00', y: 64 }, { x: '09:00', y: 82 }, { x: '10:00', y: 97 }, { x: '11:00', y: 121 },
      { x: '12:00', y: 108 }, { x: '13:00', y: 93 }, { x: '14:00', y: 131 }, { x: '15:00', y: 124 },
      { x: '16:00', y: 118 }
    ] },
    { type: 'notices', label: 'Announcements', items: [
      { tag: 'Safety', tone: 'alert', title: 'A fire drill takes place on Thursday at 15:00',
        text: 'Please leave by the nearest exit and gather at assembly point B.' },
      { tag: 'Facilities', title: 'Loading bay 3 is closed until Friday',
        text: 'Deliveries are redirected to bay 4 while the floor is repaired.' },
      { tag: 'People', title: 'Six colleagues join the night shift this week',
        text: 'Please welcome them when you meet at the handover.' }
    ] },
    { type: 'clock', label: 'Today', eventsLabel: 'Upcoming events', events: [
      { time: '10:30', title: 'Weekly operations review', place: 'Meeting room 2' },
      { time: '13:00', title: 'Carrier performance call', place: 'Online' },
      { time: '15:00', title: 'Fire drill', place: 'Assembly point B' },
      { time: '16:30', title: 'Shift handover', place: 'Dispatch desk' }
    ] }
  ]
};

const TEXT = {
  updated: 'Updated ',
  offline: 'Connection lost, showing the last data',
  noFullscreen: 'Full screen is not available in this frame.',
  failureOn: 'The connection failure test is on. Press T to restore the connection.',
  failureOff: 'The connection failure test is off.'
};

/* Language: inside the storefront, ../i18n.js sets window.KX_LANG and window.kxT. Without them everything stays in English. */
const pt = window.KX_LANG === 'pt';
const T = (s) => (pt && window.kxT ? window.kxT(s) : s);
if (pt) (function translate(o) { for (const k in o) { if (typeof o[k] === 'string') o[k] = T(o[k]); else if (o[k] && typeof o[k] === 'object') translate(o[k]); } })([DATA, TEXT]);

let current = DATA;             // last data that loaded
let simulateFailure = false;    // test switch: button in the controls, or the T key

/* Replace this function with a request to your API. It must return a promise that resolves
   with an object shaped like DATA and rejects when the request fails. It runs once per full cycle. */
function fetchData() {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (simulateFailure) reject(new Error('Simulated connection failure'));
      else resolve(sampleUpdate(current));
    }, 400);
  });
}

/* Demo only: nudges the numbers so each cycle looks alive. */
function sampleUpdate(previous) {
  const next = JSON.parse(JSON.stringify(previous));
  const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  next.slides.forEach((s) => {
    if (s.type === 'kpi') {
      s.value += rand(3, 14);
      s.deltaPct = Math.round((s.deltaPct + (Math.random() - 0.5) * 0.6) * 10) / 10;
    } else if (s.type === 'ranking') {
      s.rows.forEach((r) => { r.value += rand(0, 7); });
    } else if (s.type === 'line') {
      const last = s.points[s.points.length - 1];
      last.y = Math.max(0, last.y + rand(-6, 8));
    }
  });
  return next;
}

/* ---------- rendering ---------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Number(n).toLocaleString(pt ? 'pt-BR' : 'en-US');
const hhmm = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const longDate = (d) => {
  const s = d.toLocaleDateString(pt ? 'pt-BR' : 'en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return pt ? s[0].toUpperCase() + s.slice(1) : s;   // pt-BR starts the weekday in lower case
};

const RENDER = {
  kpi(s) {
    const pct = s.target ? Math.round(s.value / s.target * 100) : 0;
    const up = s.deltaPct >= 0;
    return '<div class="tw-kpi">' +
      '<p class="tw-kpi-value">' + fmt(s.value) + ' <span class="tw-kpi-unit">' + esc(s.unit) + '</span></p>' +
      '<div class="tw-meter" aria-hidden="true"><div class="tw-meter-fill" style="width:' + Math.min(100, pct) + '%"></div></div>' +
      '<div class="tw-kpi-row"><p>' + pct + (pt ? '% da meta de ' : '% of the target of ') + fmt(s.target) + ' ' + esc(s.unit) + '</p>' +
      '<p class="tw-delta' + (up ? '' : ' is-down') + '"><span aria-hidden="true">' + (up ? '▲' : '▼') + '</span> ' +
      (pt ? (up ? 'Alta de ' : 'Queda de ') + Math.abs(s.deltaPct).toFixed(1).replace('.', ',') : (up ? 'Up ' : 'Down ') + Math.abs(s.deltaPct).toFixed(1)) + '% ' + esc(s.deltaLabel) + '</p></div></div>';
  },
  ranking(s) {
    const rows = s.rows.slice().sort((a, b) => b.value - a.value).slice(0, 5);
    const max = Math.max(1, ...rows.map((r) => r.value));
    return '<ol class="tw-rank">' + rows.map((r, i) =>
      '<li><span class="tw-rank-pos" aria-hidden="true">' + (i + 1) + '</span>' +
      '<span class="tw-rank-name">' + esc(r.name) + '</span>' +
      '<span class="tw-rank-bar" aria-hidden="true"><span style="width:' + (r.value / max * 100).toFixed(1) + '%"></span></span>' +
      '<span class="tw-rank-val">' + fmt(r.value) + '<span class="tw-sr"> ' + esc(s.unit) + '</span></span></li>').join('') + '</ol>';
  },
  line(s) {
    const pts = s.points;
    if (!pts.length) return '';
    const W = 1000, H = 400;
    const top = Math.max(50, Math.ceil(Math.max(...pts.map((p) => p.y)) / 50) * 50);   // axis maximum, a multiple of 50
    const px = (i) => (pts.length > 1 ? i / (pts.length - 1) : 0.5);
    const py = (v) => 1 - v / top;
    const xy = pts.map((p, i) => (px(i) * W).toFixed(1) + ' ' + (py(p.y) * H).toFixed(1));
    const lineD = 'M' + xy.join('L');
    const areaD = lineD + 'L' + (px(pts.length - 1) * W).toFixed(1) + ' ' + H + 'L' + (px(0) * W).toFixed(1) + ' ' + H + 'Z';
    const gridD = [0, 1, 2, 3].map((g) => 'M0 ' + (g * H / 3).toFixed(1) + 'H' + W).join('');
    const last = pts[pts.length - 1];
    const peak = pts.reduce((a, b) => (b.y > a.y ? b : a));
    return '<div class="tw-line">' +
      '<p class="tw-line-now"><b>' + fmt(last.y) + '</b> ' + esc(s.unit) + (pt ? ' na hora encerrada às ' : ' in the hour to ') + esc(last.x) +
      (pt ? '. O pico de hoje foi de ' : '. The peak today was ') + fmt(peak.y) + (pt ? ', às ' : ' at ') + esc(peak.x) + '.</p>' +
      '<div class="tw-chart" aria-hidden="true">' +
      '<div class="tw-chart-y">' + [3, 2, 1, 0].map((g) => '<span>' + fmt(Math.round(top * g / 3)) + '</span>').join('') + '</div>' +
      '<div class="tw-chart-plot"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none">' +
      '<path class="tw-chart-grid" d="' + gridD + '"/><path class="tw-chart-area" d="' + areaD + '"/><path class="tw-chart-path" d="' + lineD + '"/></svg>' +
      '<span class="tw-chart-dot" style="left:' + (px(pts.length - 1) * 100).toFixed(1) + '%;top:' + (py(last.y) * 100).toFixed(1) + '%"></span></div>' +
      '<div class="tw-chart-x">' + pts.map((p) => '<span>' + esc(p.x) + '</span>').join('') + '</div></div></div>';
  },
  notices(s) {
    return '<ul class="tw-notices">' + s.items.map((n) =>
      '<li class="tw-notice' + (n.tone === 'alert' ? ' is-alert' : '') + '"><p class="tw-tag">' + esc(n.tag) + '</p>' +
      '<h3>' + esc(n.title) + '</h3><p>' + esc(n.text) + '</p></li>').join('') + '</ul>';
  },
  clock(s) {
    const now = new Date();
    return '<div class="tw-clock"><div><p class="tw-clock-time"><time data-clock>' + hhmm(now) + '</time></p>' +
      '<p class="tw-clock-date" data-date>' + longDate(now) + '</p></div>' +
      '<div class="tw-events"><h3>' + esc(s.eventsLabel) + '</h3><ul>' + s.events.map((e) =>
        '<li><span class="tw-ev-time">' + esc(e.time) + '</span><span class="tw-ev-title">' + esc(e.title) + '</span>' +
        '<span class="tw-ev-place">' + esc(e.place) + '</span></li>').join('') + '</ul></div></div>';
  }
};

const board = $('board');
const stage = $('stage');
const controls = $('controls');
const progress = $('progress');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const count = DATA.slides.length;

/* One <section> per slide, built once; refreshes only replace the contents. */
const sections = DATA.slides.map((s, i) => {
  const section = document.createElement('section');
  section.className = 'tw-slide';
  section.setAttribute('role', 'group');
  section.setAttribute('aria-roledescription', 'slide');
  section.innerHTML = '<h2></h2><div class="tw-slide-body"></div>';
  stage.appendChild(section);
  return section;
});

function renderSlides() {
  current.slides.slice(0, count).forEach((s, i) => {
    sections[i].setAttribute('aria-label', (i + 1) + (pt ? ' de ' : ' of ') + count + ': ' + s.label);
    sections[i].firstChild.textContent = s.label;
    sections[i].lastChild.innerHTML = RENDER[s.type] ? RENDER[s.type](s) : '';
  });
}

let online = true;
let lastUpdated = new Date();
function renderStatus() {
  $('stamp').textContent = TEXT.updated + hhmm(lastUpdated);
  $('status').textContent = online ? '' : TEXT.offline;
}

/* ---------- rotation ---------- */
let index = 0;
let elapsed = 0;      // milliseconds spent on the current slide
let paused = false;
let requestId = 0;

const duration = () => (current.slides[index].seconds || DATA.slideSeconds) * 1000;

function show() {
  sections.forEach((section, i) => {
    const active = i === index;
    section.classList.toggle('is-active', active);
    section.setAttribute('aria-hidden', String(!active));
    section.inert = !active;
  });
  $('indicator').textContent = (index + 1) + ' / ' + count;
  $('indicatorText').textContent = 'Slide ' + (index + 1) + (pt ? ' de ' : ' of ') + count;
  progress.style.transform = 'scaleX(0)';
}

/* auto = the timer moved on. A new cycle (back to the first slide) asks for fresh data. */
function go(target, auto) {
  index = (target + count) % count;
  elapsed = 0;
  if (auto && index === 0) refresh();
  show();
}

function refresh() {
  const ticket = ++requestId;   // a slow answer must not overwrite a newer one
  return fetchData().then((data) => {
    if (ticket !== requestId) return;
    current = data;
    online = true;
    lastUpdated = new Date();
    renderSlides();
    renderStatus();
  }).catch(() => {
    if (ticket !== requestId) return;
    online = false;             // keep `current` on screen
    renderStatus();
  });
}

function setPaused(value) {
  paused = value;
  $('paused').hidden = !paused;
  $('pauseBtn').setAttribute('aria-label', T(paused ? 'Resume rotation' : 'Pause rotation'));
  $('pauseIcon').setAttribute('d', paused ? 'M8 5l11 7-11 7z' : 'M9 5v14M15 5v14');
  stage.setAttribute('aria-live', paused ? 'polite' : 'off');
}

/* One animation frame loop drives the timer, the progress bar and the clock. */
let raf = 0;
let lastFrame = 0;
let lastSecond = 0;
function frame(time) {
  raf = requestAnimationFrame(frame);
  const delta = Math.min(time - lastFrame, 250);   // a stalled tab does not skip slides
  lastFrame = time;
  if (!paused) {
    elapsed += delta;
    if (elapsed >= duration()) go(index + 1, true);
    else if (!reduceMotion.matches) progress.style.transform = 'scaleX(' + (elapsed / duration()).toFixed(4) + ')';
  }
  const second = Math.floor(Date.now() / 1000);
  if (second !== lastSecond) { lastSecond = second; tickClock(); }
}
function tickClock() {
  const clock = stage.querySelector('[data-clock]');
  if (!clock) return;
  const now = new Date();
  if (clock.textContent !== hhmm(now)) {
    clock.textContent = hhmm(now);
    stage.querySelector('[data-date]').textContent = longDate(now);
  }
}

/* The loop stops while the board is off screen or the tab is hidden. */
let inView = true;
function syncLoop() {
  const run = inView && !document.hidden;
  if (run && !raf) { lastFrame = performance.now(); raf = requestAnimationFrame(frame); }
  if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
}
document.addEventListener('visibilitychange', syncLoop);
if ('IntersectionObserver' in window) {
  new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; syncLoop(); }).observe(board);
}

/* ---------- controls ---------- */
let hideTimer = 0;
function wake() {
  board.classList.add('is-awake');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(sleep, DATA.controlsHideMs);
}
function sleep() {
  /* Stay visible while the pointer is on the controls or the keyboard focus is inside them. */
  if (controls.matches(':hover') || controls.querySelector(':focus-visible')) { wake(); return; }
  board.classList.remove('is-awake');
}
['mousemove', 'mousedown', 'touchstart', 'keydown', 'focusin'].forEach((type) => {
  document.addEventListener(type, wake, { passive: true });
});

let noteTimer = 0;
function note(message) {
  $('note').textContent = message;
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { $('note').textContent = ''; }, 4000);
  wake();
}

/* Full screen: the button is removed where the API is missing or the frame is not allowed to use it. */
const fsTarget = document.documentElement;
const fsSupported = !!(document.fullscreenEnabled && fsTarget.requestFullscreen);
$('fsBtn').hidden = !fsSupported;
function toggleFullscreen() {
  if (!fsSupported) { note(TEXT.noFullscreen); return; }
  try {
    const result = document.fullscreenElement ? document.exitFullscreen() : fsTarget.requestFullscreen();
    if (result && result.catch) result.catch(() => note(TEXT.noFullscreen));
  } catch (error) {
    note(TEXT.noFullscreen);
  }
}
document.addEventListener('fullscreenchange', () => {
  $('fsBtn').setAttribute('aria-label', T(document.fullscreenElement ? 'Exit full screen' : 'Enter full screen'));
});

function toggleFailure() {
  simulateFailure = !simulateFailure;
  $('failBtn').setAttribute('aria-pressed', String(simulateFailure));
  note(simulateFailure ? TEXT.failureOn : TEXT.failureOff);
  refresh();   // shows the result at once instead of waiting for the next cycle
}

$('prevBtn').addEventListener('click', () => go(index - 1));
$('nextBtn').addEventListener('click', () => go(index + 1));
$('pauseBtn').addEventListener('click', () => setPaused(!paused));
$('fsBtn').addEventListener('click', toggleFullscreen);
$('failBtn').addEventListener('click', toggleFailure);

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const onControl = e.target instanceof Element && e.target.closest('button, a, input, select, textarea');
  if (e.key === ' ' || e.code === 'Space') {
    if (onControl) return;   // Space on a focused button presses that button
    e.preventDefault();
    setPaused(!paused);
  } else if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
  else if (e.key === 'f' || e.key === 'F') toggleFullscreen();
  else if (e.key === 't' || e.key === 'T') toggleFailure();
});

/* ---------- start ---------- */
$('boardTitle').textContent = DATA.title;
renderSlides();
renderStatus();
show();
syncLoop();
