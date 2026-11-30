'use strict';

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-path-draw]';
const SCROLL_START = 1;        // progress 0 when a card's top edge reaches this share of the viewport height
const SCROLL_END = 0.55;       // progress 1 when a card's centre reaches this share of the viewport height
const SMOOTHING = 12;          // scroll mode: catch-up rate per second; higher follows the scrollbar more tightly
const DEFAULT_DURATION = 2400; // time mode: milliseconds per drawing when the svg has no data-duration
const PLAY_RATIO = 0.4;        // time mode: visible share of a card that starts its playback
const MAX_FRAME = 0.05;        // longest frame step in seconds, so a stalled tab never jumps ahead
const EPSILON = 0.0005;        // below this gap the drawn state snaps to its target and the loop stops
const SAMPLE_SPACING = 4;      // svg units between samples when placing data-reveal="auto" markers
const BOOT_CLASS = 'is-booting';
const ARMED_CLASS = 'is-armed';

const NOTES = {
  scroll: 'Stroke progress follows the scroll position. Scroll back up to erase.',
  time: 'Each drawing plays once when it enters the view. Use Replay to run it again.',
  static: 'Reduced motion is on, so every drawing is shown complete.',
};

const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOutSine = x => -(Math.cos(Math.PI * x) - 1) / 2;
const NUMBER_LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';

/*
 * One drawing per [data-card]. Inside its svg[data-drawing]:
 *   [data-draw]           stroke drawn by dash offset; DOM order is drawing order
 *   data-group="name"     strokes sharing a group draw in parallel
 *   data-weight="0.4"     multiplies the stroke's share of the timeline (its length by default)
 *   [data-reveal]         "auto" with data-x/data-y (and optional data-on="strokeId"), or a progress value 0-1
 *   [data-pen]            group that rides the end of the stroke being drawn
 *   [data-wipe="id"]      clip rect whose width follows the x of the head of stroke #id
 * In the card: [data-count] counters, [data-meter] bar, [data-percent] readout, [data-replay] button.
 */
function createDrawing(card) {
  const svg = card.querySelector('svg[data-drawing]');
  if (!svg) return null;

  const steps = [];
  const items = [];
  const groups = new Map();
  for (const el of svg.querySelectorAll('[data-draw]')) {
    if (typeof el.getTotalLength !== 'function') continue;
    const len = el.getTotalLength();
    if (!(len > 0)) continue;
    const item = { el, len, local: -1 };
    const key = el.dataset.group || item;
    let step = groups.get(key);
    if (!step) {
      step = { items: [], weight: 0, start: 0, end: 0 };
      groups.set(key, step);
      steps.push(step);
    }
    step.items.push(item);
    step.weight = Math.max(step.weight, len * (parseFloat(el.dataset.weight) || 1));
    items.push(item);
    el.style.strokeDasharray = `${len} ${len}`;
  }

  const total = steps.reduce((sum, s) => sum + s.weight, 0) || 1;
  let acc = 0;
  for (const s of steps) {
    s.start = acc / total;
    acc += s.weight;
    s.end = acc / total;
  }

  // Samples along every stroke: x, y, overall progress at that point, item index. Built once on demand.
  let samples = null;
  function progressAt(x, y, onId) {
    if (!samples) {
      samples = [];
      steps.forEach(s => s.items.forEach(it => {
        const n = Math.max(2, Math.ceil(it.len / SAMPLE_SPACING));
        const index = items.indexOf(it);
        for (let k = 0; k <= n; k++) {
          const pt = it.el.getPointAtLength((it.len * k) / n);
          samples.push(pt.x, pt.y, s.start + ((s.end - s.start) * k) / n, index);
        }
      }));
    }
    const only = onId ? items.findIndex(it => it.el.id === onId) : -1;
    let best = Infinity;
    let at = 1;
    for (let i = 0; i < samples.length; i += 4) {
      if (only >= 0 && samples[i + 3] !== only) continue;
      const dx = samples[i] - x;
      const dy = samples[i + 1] - y;
      const d = dx * dx + dy * dy;
      if (d < best) { best = d; at = samples[i + 2]; }
    }
    return at;
  }

  const reveals = [...svg.querySelectorAll('[data-reveal]')].map(el => {
    const value = el.dataset.reveal;
    const at = value === 'auto'
      ? progressAt(parseFloat(el.dataset.x), parseFloat(el.dataset.y), el.dataset.on)
      : clamp01(parseFloat(value) || 0);
    return { el, at, on: null };
  });

  const wipes = [...svg.querySelectorAll('[data-wipe]')]
    .map(rect => ({
      rect,
      x0: rect.x.baseVal.value,
      full: rect.getAttribute('width'),
      item: items.find(it => it.el.id === rect.dataset.wipe),
    }))
    .filter(w => w.item);

  const counters = [...card.querySelectorAll('[data-count]')].map(el => {
    const decimals = parseInt(el.dataset.decimals, 10) || 0;
    return {
      el,
      to: parseFloat(el.dataset.count) || 0,
      fmt: new Intl.NumberFormat(NUMBER_LOCALE, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
      text: '',
    };
  });

  const pen = svg.querySelector('[data-pen]');
  const meter = card.querySelector('[data-meter]');
  const percent = card.querySelector('[data-percent]');
  let percentText = '';

  function render(p) {
    let head = null;
    for (const s of steps) {
      const span = s.end - s.start;
      const local = span > 0 ? clamp01((p - s.start) / span) : (p >= s.end ? 1 : 0);
      for (const it of s.items) {
        if (it.local === local) continue;
        it.local = local;
        it.el.style.strokeDashoffset = String(it.len * (1 - local));
        it.el.style.visibility = local > 0 ? '' : 'hidden'; // hides the round cap dot at length 0
      }
      if (local > 0) head = s.items[0];
    }

    if (pen) {
      const visible = Boolean(head) && p > 0 && p < 1;
      if (visible) {
        const pt = head.el.getPointAtLength(head.len * head.local);
        pen.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      }
      pen.classList.toggle('is-visible', visible);
    }

    for (const w of wipes) {
      const x = w.item.local > 0 ? w.item.el.getPointAtLength(w.item.len * w.item.local).x : w.x0;
      w.rect.setAttribute('width', Math.max(0, x - w.x0).toFixed(1));
    }

    for (const r of reveals) {
      const on = p > 0 && p >= r.at - 1e-4;
      if (on !== r.on) { r.on = on; r.el.classList.toggle('is-on', on); }
    }

    for (const c of counters) {
      const text = c.fmt.format(c.to * p);
      if (text !== c.text) { c.text = text; c.el.textContent = text; }
    }

    if (meter) meter.style.transform = `scaleX(${p.toFixed(4)})`;
    if (percent) {
      const text = `${Math.round(p * 100)}%`;
      if (text !== percentText) { percentText = text; percent.textContent = text; }
    }
  }

  // Back to the markup's complete, script-free state.
  function reset() {
    for (const it of items) {
      it.local = -1;
      it.el.style.strokeDasharray = '';
      it.el.style.strokeDashoffset = '';
      it.el.style.visibility = '';
    }
    for (const w of wipes) w.rect.setAttribute('width', w.full);
    for (const r of reveals) { r.on = null; r.el.classList.remove('is-on'); }
    for (const c of counters) { c.text = c.fmt.format(c.to); c.el.textContent = c.text; }
    if (pen) pen.classList.remove('is-visible');
    if (meter) meter.style.transform = '';
    if (percent) { percentText = '100%'; percent.textContent = percentText; }
  }

  const hasObserver = 'IntersectionObserver' in window;
  return {
    card,
    render,
    reset,
    strokeCount: items.length,
    duration: parseFloat(svg.dataset.duration) || DEFAULT_DURATION,
    replay: card.querySelector('[data-replay]'),
    shown: -1,
    target: 0,
    visible: !hasObserver,
    inPlay: !hasObserver,
    playing: false,
    played: false,
    elapsed: 0,
  };
}

function mountPathDraw(root) {
  root.classList.add(BOOT_CLASS, ARMED_CLASS);

  const drawings = [...root.querySelectorAll('[data-card]')].map(createDrawing).filter(Boolean);
  const byCard = new Map(drawings.map(d => [d.card, d]));
  const buttons = [...root.querySelectorAll('[data-mode-btn]')];
  const seg = root.querySelector('[data-mode-group]');
  const note = root.querySelector('[data-mode-note]');
  const pathCount = root.querySelector('[data-path-count]');
  const reduceQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  let chosen = root.dataset.mode === 'time' ? 'time' : 'scroll';
  let mode = '';
  let rafId = 0;
  let lastTime = 0;
  let alive = true;

  if (pathCount) pathCount.textContent = String(drawings.reduce((n, d) => n + d.strokeCount, 0));

  function schedule() {
    if (alive && !rafId && !document.hidden) rafId = requestAnimationFrame(tick);
  }

  function show(d, value) {
    if (value === d.shown) return;
    d.shown = value;
    d.render(value);
  }

  // Scroll mode: map each card's position to 0..1. If the page ends before a card reaches its end
  // point, the remaining scroll distance becomes the end so the last drawing can still complete.
  function measure() {
    const vh = window.innerHeight || document.documentElement.clientHeight;
    const remaining = Math.max(0, document.documentElement.scrollHeight - vh - window.scrollY);
    for (const d of drawings) {
      const r = d.card.getBoundingClientRect();
      const toStart = r.top - vh * SCROLL_START;
      const toEnd = Math.min(r.top + r.height / 2 - vh * SCROLL_END, remaining);
      d.target = toEnd <= toStart ? (toStart <= 0 ? 1 : 0) : clamp01(-toStart / (toEnd - toStart));
    }
  }

  function play(d) {
    d.playing = true;
    d.played = true;
    d.elapsed = 0;
    show(d, 0);
    schedule();
  }

  function advance(d, dt) {
    if (mode === 'time') {
      if (!d.playing) return false;
      d.elapsed += dt * 1000;
      const k = Math.min(d.elapsed / d.duration, 1);
      if (k >= 1) d.playing = false;
      show(d, easeInOutSine(k));
      return d.playing;
    }
    if (mode !== 'scroll') return false;
    if (!d.visible) { show(d, d.target); return false; } // off screen: jump, never animate
    const gap = d.target - d.shown;
    if (Math.abs(gap) < EPSILON) { show(d, d.target); return false; }
    show(d, d.shown + gap * (1 - Math.exp(-SMOOTHING * dt)));
    return true;
  }

  function tick(now) {
    rafId = 0;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, MAX_FRAME) : 1 / 60;
    lastTime = now;
    if (mode === 'scroll') measure(); // all reads happen before any write
    let busy = false;
    for (const d of drawings) busy = advance(d, dt) || busy;
    if (busy) schedule();
    else lastTime = 0;
  }

  function applyMode(initial) {
    const next = reduceQuery && reduceQuery.matches ? 'static' : chosen;
    if (next === mode && !initial) return;
    mode = next;
    root.dataset.state = mode;
    if (seg) seg.dataset.active = mode === 'static' ? 'none' : mode;
    for (const b of buttons) {
      b.disabled = mode === 'static';
      b.setAttribute('aria-pressed', String(b.dataset.modeBtn === mode));
    }
    if (note) {
      const text = tr(NOTES[mode]);
      if (note.textContent !== text) note.textContent = text;
    }
    for (const d of drawings) {
      if (d.replay) d.replay.hidden = mode !== 'time';
      d.playing = false;
      d.played = false;
      d.elapsed = 0;
      if (mode === 'static') show(d, 1);
      else if (mode === 'time') {
        if (d.inPlay) play(d);
        else show(d, 0);
      }
    }
    if (mode === 'scroll' && initial) {
      measure();
      for (const d of drawings) show(d, d.target); // first paint already shows the scroll state
    }
    schedule();
  }

  function setMode(next) {
    if ((next !== 'scroll' && next !== 'time') || next === chosen) return;
    chosen = next;
    applyMode(false);
  }

  /* ---------- Listeners ---------- */
  const onScroll = () => { if (mode === 'scroll') schedule(); };
  const onVisibility = () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
      lastTime = 0;
    } else schedule();
  };
  const onReduce = () => applyMode(false);
  const buttonHandlers = buttons.map(b => {
    const handler = () => setMode(b.dataset.modeBtn);
    b.addEventListener('click', handler);
    return handler;
  });
  const replayHandlers = drawings.map(d => {
    if (!d.replay) return null;
    const handler = () => { if (mode === 'time') play(d); };
    d.replay.addEventListener('click', handler);
    return handler;
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  document.addEventListener('visibilitychange', onVisibility);
  if (reduceQuery) {
    if (typeof reduceQuery.addEventListener === 'function') reduceQuery.addEventListener('change', onReduce);
    else if (typeof reduceQuery.addListener === 'function') reduceQuery.addListener(onReduce);
  }

  let observer = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const d = byCard.get(entry.target);
        if (!d) continue;
        d.visible = entry.isIntersecting;
        d.inPlay = entry.isIntersecting && entry.intersectionRatio >= PLAY_RATIO;
        if (mode !== 'time') continue;
        if (d.inPlay && !d.played) play(d);
        else if (!d.visible) {
          d.playing = false;
          d.played = false;
          d.elapsed = 0;
          show(d, 0); // plays again the next time it comes into view
        }
      }
      schedule();
    }, { threshold: [0, PLAY_RATIO] });
    drawings.forEach(d => observer.observe(d.card));
  }

  applyMode(true);

  // Layout settles once the display font arrives; re-measure so scroll targets stay exact.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (mode === 'scroll') schedule(); });

  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove(BOOT_CLASS)));

  function destroy() {
    alive = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
    document.removeEventListener('visibilitychange', onVisibility);
    if (reduceQuery) {
      if (typeof reduceQuery.removeEventListener === 'function') reduceQuery.removeEventListener('change', onReduce);
      else if (typeof reduceQuery.removeListener === 'function') reduceQuery.removeListener(onReduce);
    }
    buttons.forEach((b, i) => b.removeEventListener('click', buttonHandlers[i]));
    drawings.forEach((d, i) => { if (d.replay) d.replay.removeEventListener('click', replayHandlers[i]); });
    if (observer) observer.disconnect();
    drawings.forEach(d => d.reset());
    root.classList.remove(ARMED_CLASS, BOOT_CLASS);
    delete root.dataset.state;
  }

  return { setMode, destroy };
}

const pathDrawRoot = document.querySelector(ROOT_SELECTOR);
if (pathDrawRoot) {
  const pathDraw = mountPathDraw(pathDrawRoot);
  window.addEventListener('pagehide', event => { if (!event.persisted) pathDraw.destroy(); });
}
