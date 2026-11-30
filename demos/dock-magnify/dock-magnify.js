'use strict';

/* ---------- Options ---------- */
const DOCK_SELECTOR = '[data-dock]';
const DEFAULT_SIZE = 56;          // resting icon size in px (data-size)
const DEFAULT_MAX_SCALE = 1.9;    // scale of the icon right under the pointer (data-max-scale)
const DEFAULT_RANGE = 2.6;        // reach of the swell, in resting icon widths (data-range)
const MIN_SIZE = 32;              // if icons would have to shrink below this, the dock becomes the scrollable bar
const BAR_SIZE = 48;              // icon size in the scrollable touch bar
const SEP_WIDTH = 1;              // px, width of .dock__sep
const EASE_RATE = 16;             // how fast each icon chases its target scale, per second
const SETTLE = 0.002;             // scale difference treated as arrived
const BOUNCE_MS = 720;
const BOUNCE_LIFT = 0.6;          // hop height as a share of the icon's current size
const BAR_BOUNCE_LIFT = 10;       // px; the scrollable bar has little room above the icons
const WHEEL_LINE = 16;            // px per line when a wheel reports deltaMode 1
const OPEN_MS = 460;
const MINIMIZE_MS = 320;
const CLOSE_MS = 200;
const CARD_MS = 260;
const FADE_MS = 160;              // every window and card transition under reduced motion
const DOCK_RESERVE = 112;         // px kept clear above the stage bottom when windows are placed
const WINDOW_EDGE = 12;           // px between a window and the stage edge
const TITLE_KEEP = 48;            // px of a dragged window that always stays inside the stage
const NARROW_STAGE = 640;         // below this stage width only the frontmost starting window opens
const TOUCH_QUERY = '(hover: none) and (pointer: coarse)';

/* ---------- Apps: names, status lines and icon artwork ---------- */
const APPS = {
  notes: {
    name: 'Scrivlet', tint: '#F472B6', status: '3 notes edited today', colors: ['#F472B6', '#FB923C'],
    glyph: '<rect x="19" y="14" width="26" height="36" rx="6" fill="#fff"/><path d="M25 24h14M25 30.5h14M25 37h8" stroke="#F472B6" stroke-width="3" stroke-linecap="round"/><path d="M47 9.5l1.9 4.3 4.3 1.9-4.3 1.9-1.9 4.3-1.9-4.3-4.3-1.9 4.3-1.9z" fill="#FFF7ED"/>',
  },
  mail: {
    name: 'Driftmail', tint: '#60A5FA', status: '3 unread messages', colors: ['#60A5FA', '#4F46E5'],
    glyph: '<rect x="13" y="18" width="38" height="28" rx="7" fill="#fff"/><path d="M17 23.5l15 11 15-11" fill="none" stroke="#4F46E5" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  calendar: {
    name: 'Dayvane', tint: '#FBBF24', status: 'Next: Roadmap review at 15:00', colors: ['#FBBF24', '#F97316'],
    glyph: '<rect x="14" y="15" width="36" height="35" rx="8" fill="#fff"/><path d="M14 23a8 8 0 0 1 8-8h20a8 8 0 0 1 8 8v2H14z" fill="#9A3412"/><g fill="#FDBA74"><circle cx="23" cy="33" r="2.6"/><circle cx="32" cy="33" r="2.6"/><circle cx="41" cy="33" r="2.6"/><circle cx="23" cy="41.5" r="2.6"/><circle cx="32" cy="41.5" r="2.6"/></g><circle cx="41" cy="41.5" r="3.6" fill="#EA580C"/>',
  },
  music: {
    name: 'Tonewell', tint: '#F472B6', status: 'Night Ferry · Calla Brindle', colors: ['#F472B6', '#7C3AED'],
    glyph: '<g fill="#fff"><rect x="17.5" y="27" width="5" height="10" rx="2.5"/><rect x="25.5" y="20" width="5" height="24" rx="2.5"/><rect x="33.5" y="14" width="5" height="36" rx="2.5"/><rect x="41.5" y="23" width="5" height="18" rx="2.5"/></g>',
  },
  ledger: {
    name: 'Coinwick', tint: '#FBBF24', status: '+4.2% this month', colors: ['#334155', '#0B0B12'],
    glyph: '<path d="M14 50h36" stroke="#60A5FA" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/><path d="M15 42l9-9 8 5 14-15" fill="none" stroke="#FBBF24" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="47" cy="22" r="4.4" fill="#FBBF24"/>',
  },
  map: {
    name: 'Routelle', tint: '#60A5FA', status: '12 min to Riverside Loft', colors: ['#22D3EE', '#2563EB'],
    glyph: '<path d="M17 46c7 0 9-8 15-9s8-2 8-2" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray=".1 6"/><path d="M40 12a9 9 0 0 1 9 9c0 6.5-9 14-9 14s-9-7.5-9-14a9 9 0 0 1 9-9z" fill="#fff"/><circle cx="40" cy="21" r="3.4" fill="#2563EB"/><circle cx="17" cy="46" r="4" fill="#fff"/>',
  },
  chat: {
    name: 'Gabblyn', tint: '#FBBF24', status: '2 new messages in #offsite', colors: ['#FBBF24', '#F472B6'],
    glyph: '<path d="M20 14h18a7 7 0 0 1 7 7v9a7 7 0 0 1-7 7h-9l-8 6.5V37h-1a7 7 0 0 1-7-7v-9a7 7 0 0 1 7-7z" fill="#fff"/><g fill="#F472B6"><circle cx="22" cy="25.5" r="2.4"/><circle cx="29" cy="25.5" r="2.4"/><circle cx="36" cy="25.5" r="2.4"/></g><path d="M49 27.5a5 5 0 0 1 3 4.6v6.4a5 5 0 0 1-4 4.9V48l-5.5-4.5H37" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>',
  },
  canvas: {
    name: 'Pixelloom', tint: '#60A5FA', status: 'Hero frame autosaved', colors: ['#60A5FA', '#F472B6'],
    glyph: '<circle cx="27" cy="27" r="11" fill="#fff"/><rect x="30" y="30" width="19" height="19" rx="5" fill="#fff" fill-opacity=".5"/><path d="M15 50l9.5-15 9.5 15z" fill="#FBBF24"/>',
  },
  settings: {
    name: 'Settings', tint: '#A3A3B8', status: 'Magnification, dots and bounce', colors: ['#3F3F55', '#16161F'],
    glyph: '<path d="M16 22h32M16 32h32M16 42h32" stroke="#fff" stroke-opacity=".3" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="22" r="4.6" fill="#F472B6"/><circle cx="40" cy="32" r="4.6" fill="#60A5FA"/><circle cx="29" cy="42" r="4.6" fill="#FBBF24"/>',
  },
};

/* ---------- Helpers ---------- */
const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
const touchMQ = window.matchMedia(TOUCH_QUERY);
const reduced = () => reduceMQ.matches;
const say = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const sayApp = (s, app) => say(s).replace('{app}', app);
const num = (value, fallback) => { const n = parseFloat(value); return Number.isFinite(n) ? n : fallback; };
const watch = (mq, fn) => { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); };
const focusVisible = el => { try { return el.matches(':focus-visible'); } catch { return true; } };
const FADE_IN = [{ opacity: 0 }, { opacity: 1 }];
const FADE_OUT = [{ opacity: 1 }, { opacity: 0 }];
let uid = 0;

// Resolves with the finished Animation (so the caller can cancel its fill) or null when WAAPI is missing.
function play(el, frames, options) {
  if (typeof el.animate !== 'function') return Promise.resolve(null);
  const anim = el.animate(frames, { fill: 'forwards', ...options });
  return anim.finished.then(() => anim, () => null);
}

function announce(message) {
  const live = document.querySelector('[data-dock-live]');
  if (live) live.textContent = message;
}

function fmtScale(value) {
  const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  return `${value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
}

function iconSVG(app) {
  const { colors: [from, to], glyph } = APPS[app];
  const id = `dk-${app}-${++uid}`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>`
    + `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`
    + `<linearGradient id="${id}-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".26"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>`
    + `<rect width="64" height="64" rx="15" fill="url(#${id})"/><rect width="64" height="64" rx="15" fill="url(#${id}-sheen)"/>${glyph}`
    + '<rect x=".5" y=".5" width="63" height="63" rx="14.5" fill="none" stroke="#fff" stroke-opacity=".18"/></svg>';
}

/* ---------- Dock: magnification, keyboard, bounce, running dots ---------- */
function createDock(root) {
  const list = root.querySelector('.dock__list');
  const host = root.parentElement;
  const opts = {
    base: num(root.dataset.size, DEFAULT_SIZE),
    maxScale: num(root.dataset.maxScale, DEFAULT_MAX_SCALE),
    range: num(root.dataset.range, DEFAULT_RANGE),
    forceBar: root.dataset.touch === 'always',
  };
  const flags = { magnify: true, bounce: true };
  const items = [];
  let separators = 0;

  function buildItem(id) {
    const app = APPS[id];
    const name = say(app.name);
    const li = document.createElement('li');
    li.className = 'dock__item';
    li.dataset.app = id;
    li.style.setProperty('--tint', app.tint);
    li.innerHTML = `<button class="dock__btn" type="button" aria-expanded="false"><span class="dock__icon"><span class="dock__bounce">${iconSVG(id)}</span></span></button>`
      + '<span class="dock__dot" aria-hidden="true"></span><span class="dock__tip" aria-hidden="true"></span>';
    const btn = li.querySelector('.dock__btn');
    btn.setAttribute('aria-label', name);
    li.querySelector('.dock__tip').textContent = name;
    list.append(li);
    return { id, name, li, btn, bouncer: li.querySelector('.dock__bounce'), scale: 1, state: 'closed' };
  }

  // data-apps lists app ids in order; "|" draws a separator.
  for (const token of (root.dataset.apps || '').split(/\s+/)) {
    if (token === '|') {
      const sep = document.createElement('li');
      sep.className = 'dock__sep';
      sep.setAttribute('aria-hidden', 'true');
      list.append(sep);
      separators += 1;
    } else if (APPS[token]) {
      items.push(buildItem(token));
    }
  }

  const styles = getComputedStyle(root);
  const gap = num(styles.getPropertyValue('--dock-gap'), 8);
  const pad = num(styles.getPropertyValue('--dock-pad'), 8);
  let size = opts.base;
  let bar = false;
  let pointerX = null;
  let focused = null;
  let raf = 0;
  let last = 0;
  let onScreen = true;
  let hostWidth = -1;

  const magnifies = () => flags.magnify && !bar && !reduced();

  function write(it, scale) {
    it.scale = scale;
    it.li.style.setProperty('--s', scale.toFixed(4));
  }

  function reset() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    for (const it of items) if (it.scale !== 1) write(it, 1);
  }

  function kick() {
    if (raf || !onScreen || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  // Each icon's target scale follows a cosine falloff of its distance to the pointer
  // (or to the keyboard-focused icon). Widths change, so neighbours make room instead of overlapping.
  function frame(now) {
    raf = 0;
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;
    const ease = 1 - Math.exp(-EASE_RATE * dt);
    const rects = items.map(it => it.li.getBoundingClientRect());
    let x = pointerX;
    if (x === null && focused) {
      const r = rects[items.indexOf(focused)];
      x = r.left + r.width / 2;
    }
    const active = x !== null && magnifies();
    const reach = opts.range * size;
    let moving = false;
    items.forEach((it, i) => {
      let target = 1;
      if (active) {
        const d = Math.abs(rects[i].left + rects[i].width / 2 - x) / reach;
        if (d < 1) target = 1 + (opts.maxScale - 1) * (1 + Math.cos(Math.PI * d)) / 2;
      }
      const next = Math.abs(target - it.scale) < SETTLE ? target : it.scale + (target - it.scale) * ease;
      if (next !== it.scale) write(it, next);
      if (next !== target) moving = true;
    });
    if (moving) raf = requestAnimationFrame(frame);
  }

  // In the scrollable bar, marks which ends still hide icons so the edge fade appears only there.
  function edges() {
    const max = list.scrollWidth - list.clientWidth;
    const over = bar && max > 1;
    root.classList.toggle('is-overflowing', over);
    root.classList.toggle('can-left', over && list.scrollLeft > 1);
    root.classList.toggle('can-right', over && list.scrollLeft < max - 1);
  }

  // Picks the largest icon size that leaves room for the swell; falls back to the scrollable bar.
  function fit() {
    const cs = getComputedStyle(host);
    const avail = host.clientWidth - num(cs.paddingLeft, 0) - num(cs.paddingRight, 0);
    const fixed = (items.length + separators - 1) * gap + separators * SEP_WIDTH + 2 * pad;
    const swell = flags.magnify && !reduced() ? (opts.maxScale - 1) * opts.range : 0;
    const fitted = Math.floor((avail - fixed) / (items.length + swell));
    bar = opts.forceBar || touchMQ.matches || fitted < MIN_SIZE;
    size = bar ? BAR_SIZE : Math.min(opts.base, fitted);
    root.classList.toggle('dock--bar', bar);
    root.style.setProperty('--dock-size', `${size}px`);
    if (!magnifies()) { pointerX = null; reset(); }
    edges();
  }

  function setState(it, state) {
    it.state = state;
    it.li.classList.toggle('is-launching', state === 'launching');
    it.li.classList.toggle('is-running', state === 'open' || state === 'minimized');
  }

  // The signature detail: a single hop with a squash on landing while the window is being prepared.
  function launch(it) {
    setState(it, 'launching');
    if (!flags.bounce || reduced() || typeof it.bouncer.animate !== 'function') return Promise.resolve();
    const lift = bar ? BAR_BOUNCE_LIFT : size * it.scale * BOUNCE_LIFT;
    return it.bouncer.animate([
      { transform: 'translateY(0) scale(1)', easing: 'cubic-bezier(.22,.8,.36,1)' },
      { transform: `translateY(${-lift}px) scale(1)`, offset: 0.42, easing: 'cubic-bezier(.64,0,.78,0)' },
      { transform: 'translateY(0) scale(1.08, .9)', offset: 0.74, easing: 'cubic-bezier(.3,.7,.4,1)' },
      { transform: 'translateY(0) scale(1)' },
    ], { duration: BOUNCE_MS }).finished.catch(() => {});
  }

  function set(key, value) {
    if (key === 'magnify') flags.magnify = value;
    else if (key === 'bounce') flags.bounce = value;
    else if (key === 'dots') root.classList.toggle('dock--no-dots', !value);
    else if (key === 'scale') opts.maxScale = value;
    fit();
    kick();
  }

  const api = { items, opts, launch, setState, set, onActivate: null };

  items.forEach(it => it.btn.addEventListener('click', () => { if (api.onActivate) api.onActivate(it); }));

  root.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || !magnifies()) return;
    pointerX = e.clientX;
    kick();
  });
  const leave = () => { pointerX = null; kick(); };
  root.addEventListener('pointerleave', leave);
  root.addEventListener('pointercancel', leave);
  root.addEventListener('focusin', e => {
    const it = items.find(i => i.btn === e.target);
    focused = it && focusVisible(e.target) ? it : null;
    kick();
  });
  root.addEventListener('focusout', e => {
    if (root.contains(e.relatedTarget)) return;
    focused = null;
    kick();
  });
  list.addEventListener('keydown', e => {
    const i = items.findIndex(it => it.btn === e.target);
    if (i < 0) return;
    const end = items.length - 1;
    const to = { ArrowRight: i === end ? 0 : i + 1, ArrowLeft: i === 0 ? end : i - 1, Home: 0, End: end }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    items[to].btn.focus();
  });

  list.addEventListener('scroll', edges, { passive: true });
  // A vertical mouse wheel scrolls the bar sideways while it has room, then lets the page scroll on.
  list.addEventListener('wheel', e => {
    if (!bar || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const max = list.scrollWidth - list.clientWidth;
    if (max <= 1) return;
    const delta = e.deltaMode === 1 ? e.deltaY * WHEEL_LINE : e.deltaY;
    if ((delta < 0 && list.scrollLeft <= 0) || (delta > 0 && list.scrollLeft >= max - 1)) return;
    e.preventDefault();
    list.scrollLeft += delta;
  }, { passive: false });

  const onResize = () => {
    if (host.clientWidth === hostWidth) return;
    hostWidth = host.clientWidth;
    fit();
  };
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(host);
  else window.addEventListener('resize', onResize);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (!onScreen) { pointerX = null; reset(); }
    }).observe(root);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { pointerX = null; reset(); } });
  watch(touchMQ, fit);
  watch(reduceMQ, fit);

  for (const id of (root.dataset.running || '').split(/\s+/)) {
    const it = items.find(i => i.id === id);
    if (it) setState(it, 'minimized');
  }
  onResize();
  return api;
}

/* ---------- Desktop: windows that grow out of the dock ---------- */
function createDesktop(desk, dock) {
  const layer = desk.querySelector('.desk__windows');
  const appLabel = desk.querySelector('[data-desk-app]');
  const wins = new Map();
  let z = 0;

  function refresh() {
    let top = null;
    for (const w of wins.values()) if (!w.el.hidden && !w.leaving && (!top || w.z > top.z)) top = w;
    for (const w of wins.values()) w.el.classList.toggle('is-front', w === top);
    if (appLabel) appLabel.textContent = top ? top.it.name : say('Desktop');
  }

  function front(w) {
    if (w.el.hidden || w.leaving) return;
    if (!z || w.z !== z) {
      w.z = ++z;
      w.el.style.zIndex = String(w.z);
    }
    refresh();
  }

  function clamp(w) {
    const maxX = Math.max(WINDOW_EDGE, layer.clientWidth - w.el.offsetWidth - WINDOW_EDGE);
    const maxY = Math.max(WINDOW_EDGE, layer.clientHeight - TITLE_KEEP);
    w.x = Math.round(Math.min(Math.max(w.x, WINDOW_EDGE), maxX));
    w.y = Math.round(Math.min(Math.max(w.y, WINDOW_EDGE), maxY));
    w.el.style.left = `${w.x}px`;
    w.el.style.top = `${w.y}px`;
  }

  // data-x / data-y are fractions of the free space, so the layout holds at any stage size.
  function place(w) {
    const freeX = layer.clientWidth - w.el.offsetWidth - 2 * WINDOW_EDGE;
    const freeY = layer.clientHeight - DOCK_RESERVE - w.el.offsetHeight - WINDOW_EDGE;
    w.x = WINDOW_EDGE + num(w.el.dataset.x, 0.5) * Math.max(0, freeX);
    w.y = WINDOW_EDGE + num(w.el.dataset.y, 0.2) * Math.max(0, freeY);
    w.placed = true;
    clamp(w);
  }

  // Keyframes between the window and its dock icon; reversed in time for minimizing.
  function genie(w, opening) {
    const a = w.el.getBoundingClientRect();
    const b = w.it.bouncer.getBoundingClientRect();
    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const far = { transform: `translate(${dx}px, ${dy}px) scale(${Math.max(0.06, b.width / a.width)})`, opacity: 0 };
    const near = { transform: 'none', opacity: 1 };
    return opening ? [far, { opacity: 1, offset: 0.35 }, near] : [near, { opacity: 1, offset: 0.6 }, far];
  }

  function open(w, animate) {
    w.el.hidden = false;
    if (w.placed) clamp(w); else place(w);
    dock.setState(w.it, 'open');
    w.it.btn.setAttribute('aria-expanded', 'true');
    front(w);
    if (!animate) return;
    announce(sayApp('{app} is open', w.it.name));
    const r = reduced();
    play(w.el, r ? FADE_IN : genie(w, true), { duration: r ? FADE_MS : OPEN_MS, easing: 'cubic-bezier(.16,1,.3,1)' })
      .then(anim => { if (anim) anim.cancel(); });
  }

  function leave(w, state, message, frames, duration, easing) {
    if (w.el.hidden || w.leaving) return;
    w.leaving = true;
    w.el.classList.add('is-leaving');
    dock.setState(w.it, state);
    w.it.btn.setAttribute('aria-expanded', 'false');
    if (w.el.contains(document.activeElement)) w.it.btn.focus();
    refresh();
    announce(sayApp(message, w.it.name));
    play(w.el, frames, { duration, easing }).then(anim => {
      w.el.hidden = true;
      w.leaving = false;
      w.el.classList.remove('is-leaving');
      if (anim) anim.cancel();
    });
  }

  function minimize(w) {
    const r = reduced();
    leave(w, 'minimized', '{app} minimized', r ? FADE_OUT : genie(w, false), r ? FADE_MS : MINIMIZE_MS, 'cubic-bezier(.55,0,.8,.3)');
  }

  function close(w) {
    const r = reduced();
    const frames = r ? FADE_OUT : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }];
    leave(w, 'closed', '{app} closed', frames, r ? FADE_MS : CLOSE_MS, 'cubic-bezier(.4,0,1,1)');
  }

  function enableDrag(w) {
    const handle = w.el.querySelector('.win__bar');
    if (!handle) return;
    handle.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      const sx = e.clientX;
      const sy = e.clientY;
      const ox = w.x;
      const oy = w.y;
      try { handle.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
      w.el.classList.add('is-dragging');
      const move = ev => { w.x = ox + ev.clientX - sx; w.y = oy + ev.clientY - sy; clamp(w); };
      const end = () => {
        handle.removeEventListener('pointermove', move);
        handle.removeEventListener('pointerup', end);
        handle.removeEventListener('pointercancel', end);
        w.el.classList.remove('is-dragging');
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    });
  }

  for (const it of dock.items) {
    const el = document.getElementById(`win-${it.id}`);
    if (!el || !layer.contains(el)) continue;
    const w = { it, el, x: 0, y: 0, z: 0, placed: false, leaving: false };
    wins.set(it, w);
    it.btn.setAttribute('aria-controls', el.id);
    el.addEventListener('pointerdown', () => front(w));
    el.addEventListener('focusin', () => front(w));
    el.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); minimize(w); } });
    el.querySelector('[data-win="minimize"]')?.addEventListener('click', () => minimize(w));
    el.querySelector('[data-win="close"]')?.addEventListener('click', () => close(w));
    enableDrag(w);
  }

  dock.onActivate = it => {
    const w = wins.get(it);
    if (!w || w.leaving || it.state === 'launching') return;
    if (it.state === 'closed') {
      announce(sayApp('Opening {app}…', it.name));
      dock.launch(it).then(() => open(w, true));
    } else if (w.el.hidden) open(w, true);
    else if (w.el.classList.contains('is-front')) minimize(w);
    else front(w);
  };

  // The Settings window drives this dock.
  desk.querySelectorAll('[role="switch"][data-setting]').forEach(sw => {
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      dock.set(sw.dataset.setting, on);
    });
  });
  const range = desk.querySelector('input[type="range"][data-setting="scale"]');
  if (range) {
    const out = desk.querySelector(`output[for="${range.id}"]`);
    const show = () => {
      const label = fmtScale(Number(range.value));
      if (out) out.textContent = label;
      range.setAttribute('aria-valuetext', label);
    };
    range.value = String(dock.opts.maxScale);
    show();
    range.addEventListener('input', () => { dock.set('scale', Number(range.value)); show(); });
  }

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => wins.forEach(w => { if (!w.el.hidden) clamp(w); })).observe(layer);
  }

  const starters = [...wins.values()]
    .filter(w => w.el.hasAttribute('data-open'))
    .sort((a, b) => num(a.el.dataset.open, 0) - num(b.el.dataset.open, 0));
  (layer.clientWidth < NARROW_STAGE ? starters.slice(-1) : starters).forEach(w => open(w, false));
  refresh();
}

/* ---------- Variant stages: a quick card instead of full windows ---------- */
function createCard(stage, dock) {
  const card = stage.querySelector('[data-qcard]');
  if (!card) return;
  const empty = stage.querySelector('[data-empty]');
  const icon = card.querySelector('[data-qcard-icon]');
  const name = card.querySelector('[data-qcard-name]');
  const status = card.querySelector('[data-qcard-status]');
  const quit = card.querySelector('[data-qcard-close]');
  let shown = null;

  dock.items.forEach(it => it.btn.setAttribute('aria-controls', card.id));

  function show(it) {
    if (shown && shown !== it) {
      shown.btn.setAttribute('aria-expanded', 'false');
      dock.setState(shown, 'minimized');
    }
    shown = it;
    icon.innerHTML = iconSVG(it.id);
    name.textContent = it.name;
    status.textContent = say(APPS[it.id].status);
    card.style.setProperty('--tint', APPS[it.id].tint);
    card.hidden = false;
    if (empty) empty.hidden = true;
    dock.setState(it, 'open');
    it.btn.setAttribute('aria-expanded', 'true');
    announce(sayApp('{app} is open', it.name));
    const r = reduced();
    play(card, r ? FADE_IN : [{ opacity: 0, transform: 'translateY(12px) scale(.96)' }, { opacity: 1, transform: 'none' }],
      { duration: r ? FADE_MS : CARD_MS, easing: 'cubic-bezier(.16,1,.3,1)' })
      .then(anim => { if (anim) anim.cancel(); });
  }

  function hide(quitApp) {
    const it = shown;
    if (!it) return;
    const hadFocus = card.contains(document.activeElement);
    shown = null;
    card.hidden = true;
    if (empty) empty.hidden = false;
    it.btn.setAttribute('aria-expanded', 'false');
    dock.setState(it, quitApp ? 'closed' : 'minimized');
    if (hadFocus) it.btn.focus();
    announce(sayApp(quitApp ? '{app} closed' : '{app} minimized', it.name));
  }

  dock.onActivate = it => {
    if (it.state === 'launching') return;
    if (shown === it) hide(false);
    else if (it.state === 'closed') {
      announce(sayApp('Opening {app}…', it.name));
      dock.launch(it).then(() => show(it));
    } else show(it);
  };
  quit.addEventListener('click', () => hide(true));
  card.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); hide(false); } });
}

/* ---------- Small working details inside the mock windows ---------- */
function wireMiniApps(scope) {
  scope.querySelectorAll('[data-play]').forEach(btn => {
    btn.addEventListener('click', () => {
      const on = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(on));
      const music = btn.closest('.music');
      if (music) music.classList.toggle('is-playing', on);
    });
  });
  scope.querySelectorAll('[data-chat]').forEach(form => {
    const input = form.querySelector('input');
    const send = form.querySelector('button[type="submit"]');
    const log = form.closest('.chat')?.querySelector('.chat__log');
    if (!input || !send || !log) return;
    input.addEventListener('input', () => { send.disabled = !input.value.trim(); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      const li = document.createElement('li');
      const p = document.createElement('p');
      li.className = 'msg msg--me';
      p.textContent = text;
      li.append(p);
      log.append(li);
      log.scrollTop = log.scrollHeight;
      input.value = '';
      send.disabled = true;
      input.focus();
    });
  });
}

function init() {
  document.querySelectorAll('[data-icon]').forEach(slot => {
    if (APPS[slot.dataset.icon]) slot.innerHTML = iconSVG(slot.dataset.icon);
  });
  wireMiniApps(document);
  document.querySelectorAll(DOCK_SELECTOR).forEach(root => {
    const dock = createDock(root);
    const desk = root.closest('[data-desktop]');
    const stage = root.closest('.variant__stage');
    if (desk) createDesktop(desk, dock);
    else if (stage) createCard(stage, dock);
  });
}

// Runs after ../i18n.js has translated the static markup, so names read from the DOM are already localized.
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
