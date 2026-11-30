'use strict';

/* ---------- Options ---------- */
const HSP_SELECTOR = '[data-hsp]';
// Must match the pinned @media block in horizontal-scroll-panels.css.
const HSP_PIN_QUERY = '(min-width: 761px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)';
const HSP_SMOOTHING = 0.14;       // share of the remaining distance the track covers per 60 fps frame
const HSP_SETTLE = 0.0002;        // progress gap treated as arrived
const HSP_TEXT_PARALLAX = 48;     // px the copy drifts per panel of distance from the centre
// The number sits left of the copy and the detail card sits right of it. Each one pulls away from the copy
// by this many px per panel, whichever way the panel is moving, so the layers never slide over each other.
const HSP_NUM_SPREAD = 68;
const HSP_DETAIL_SPREAD = 36;
const HSP_FADE_START = 0.15;      // panels from the centre before the copy starts to fade
const HSP_FADE_RANGE = 0.85;      // panels over which it fades out
const HSP_FLOAT_AMP = 6;          // SVG units the loose modules bob up and down
const HSP_FLOAT_SPEED = 0.0018;   // radians per millisecond
const HSP_CLICK_SPAN = 0.32;      // panels of scroll over which the orange lock ring expands and fades
const HSP_HINT_HIDE = 0.03;       // progress after which the scroll hint fades out

// Choreography of the five sofa modules (SVG viewBox 0 0 1240 360, panel units 0 to 4).
// dx, dy and tilt are the exploded pose; from and to are the scroll window in which the module docks.
// Index matches data-mod in the markup; data-ring circles reuse the same index.
const HSP_MODULES = [
  { dx: -170, dy: -26, tilt: -4, from: 2.1, to: 2.95 },   // left arm
  { dx: -85, dy: -36, tilt: 3, from: 0.15, to: 0.95 },    // seat
  { dx: 0, dy: -14, tilt: 0, from: 0.15, to: 0.95 },      // seat, the anchor in the middle
  { dx: 85, dy: -34, tilt: -3, from: 1.1, to: 1.95 },     // chaise
  { dx: 170, dy: -20, tilt: 4, from: 3.0, to: 3.85 },     // right arm
];
const HSP_PILLOW = { from: 3.35, to: 3.95, drop: -170, tilt: -16 };

const hspClamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const hspEaseInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const hspEaseOut = t => 1 - Math.pow(1 - t, 3);
const hspEaseOutBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const hspRound = n => Math.round(n * 100) / 100;
const hspSay = text => (typeof window.kxT === 'function' ? window.kxT(text) : text);

function hspCollectSofa(svg) {
  const pillow = svg.querySelector('.hsp-pillow');
  return {
    mods: Array.from(svg.querySelectorAll('[data-mod]'), g => ({
      cfg: HSP_MODULES[Number(g.dataset.mod)],
      body: g.querySelector('.hsp-mod__body'),
      shadow: g.querySelector('.hsp-mod__shadow'),
      tag: g.querySelector('.hsp-mod__tag'),
      cx: Number(g.dataset.cx),
      cy: Number(g.dataset.cy),
      rx: Number(g.dataset.rx),
    })).filter(m => m.cfg && m.body && m.shadow),
    rings: Array.from(svg.querySelectorAll('[data-ring]'), el => ({ el, cfg: HSP_MODULES[Number(el.dataset.ring)] }))
      .filter(r => r.cfg),
    pillow: pillow ? { el: pillow, cx: Number(pillow.dataset.cx), cy: Number(pillow.dataset.cy) } : null,
  };
}

// Poses the sofa for a continuous panel position p. time drives the idle bob; pass null for a still frame
// (no bob and no lock rings, which only read as motion).
function hspPoseSofa(scene, p, time) {
  const still = time == null;
  for (const mod of scene.mods) {
    const { cfg } = mod;
    const docked = hspEaseInOut(hspClamp01((p - cfg.from) / (cfg.to - cfg.from)));
    const loose = 1 - docked;
    const bob = still ? 0 : Math.sin(time * HSP_FLOAT_SPEED + mod.cx * 0.013) * HSP_FLOAT_AMP * loose;
    const x = cfg.dx * loose;
    const y = cfg.dy * loose + bob;
    const lift = hspClamp01(-y / 50);
    mod.body.setAttribute('transform', `translate(${hspRound(x)} ${hspRound(y)}) rotate(${hspRound(cfg.tilt * loose)} ${mod.cx} ${mod.cy})`);
    mod.shadow.setAttribute('transform', `translate(${hspRound(x)} 0)`);
    mod.shadow.setAttribute('rx', hspRound(mod.rx * (1 - 0.3 * lift)));
    mod.shadow.setAttribute('opacity', hspRound(0.22 * (1 - 0.55 * lift)));
    if (mod.tag) mod.tag.setAttribute('opacity', hspRound(hspClamp01(1 - docked * 1.8)));
  }

  for (const ring of scene.rings) {
    const k = (p - ring.cfg.to) / HSP_CLICK_SPAN;
    if (still || k <= 0 || k >= 1) { ring.el.setAttribute('opacity', '0'); continue; }
    ring.el.setAttribute('r', hspRound(12 + 44 * hspEaseOut(k)));
    ring.el.setAttribute('stroke-width', hspRound(1 + 5 * (1 - k)));
    ring.el.setAttribute('opacity', hspRound(1 - k));
  }

  if (scene.pillow) {
    const { el, cx, cy } = scene.pillow;
    const raw = hspClamp01((p - HSP_PILLOW.from) / (HSP_PILLOW.to - HSP_PILLOW.from));
    const t = hspEaseOutBack(raw);
    el.setAttribute('transform', `translate(0 ${hspRound(HSP_PILLOW.drop * (1 - t))}) rotate(${hspRound(HSP_PILLOW.tilt * (1 - raw))} ${cx} ${cy})`);
    el.setAttribute('opacity', hspRound(hspClamp01(raw * 4)));
  }
}

// Wires one section. Returns a function that removes every listener, observer and frame it created.
function initHorizontalScrollPanels(root) {
  const pin = root.querySelector('.hsp__pin');
  const viewport = root.querySelector('.hsp__viewport');
  const track = root.querySelector('.hsp__track');
  const sofaSvg = root.querySelector('.hsp__sofa svg');
  const panels = Array.from(root.querySelectorAll('.hsp__panel'));
  if (!pin || !viewport || !track || !sofaSvg || panels.length < 2) return () => {};

  const fill = root.querySelector('.hsp__fill');
  const nowIndex = root.querySelector('[data-hsp-now]');
  const nowLabel = root.querySelector('[data-hsp-label]');
  const ticks = Array.from(root.querySelectorAll('[data-hsp-go]'));
  const labels = panels.map(panel => panel.dataset.label || '');
  const layers = panels.map(panel => ({
    stat: panel.querySelector('.hsp__stat'),
    text: panel.querySelector('.hsp__text'),
    detail: panel.querySelector('.hsp__detail'),
  }));
  const last = panels.length - 1;
  const floatUntil = Math.max(...HSP_MODULES.map(m => m.to));
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia(HSP_PIN_QUERY) : null;
  const scene = hspCollectSofa(sofaSvg);

  // Stacked layout: each panel gets a still copy of the sofa at its own stage of assembly.
  panels.forEach((panel, i) => {
    const slot = panel.querySelector('.hsp__figure');
    if (!slot) return;
    const clone = sofaSvg.cloneNode(true);
    slot.replaceChildren(clone);
    hspPoseSofa(hspCollectSofa(clone), i, null);
  });

  let pinned = false;
  let visible = true;
  let raf = 0;
  let lastTime = 0;
  let distance = 0;
  let scrollRange = 1;
  let target = 0;
  let current = 0;
  let active = -1;

  const measure = () => {
    distance = Math.max(0, track.scrollWidth - viewport.clientWidth);
    root.style.height = `${Math.round(distance + pin.clientHeight)}px`;
    scrollRange = Math.max(1, root.offsetHeight - pin.clientHeight);
  };

  const readTarget = () => hspClamp01(-root.getBoundingClientRect().top / scrollRange);
  const scrollTopFor = index => window.scrollY + root.getBoundingClientRect().top + (index / last) * scrollRange;

  const setActive = index => {
    active = index;
    if (nowIndex) nowIndex.textContent = String(index + 1).padStart(2, '0');
    if (nowLabel) nowLabel.textContent = hspSay(labels[index]);
    ticks.forEach((tick, i) => {
      if (i === index) tick.setAttribute('aria-current', 'step');
      else tick.removeAttribute('aria-current');
    });
  };

  const render = time => {
    const p = current * last;
    track.style.transform = `translate3d(${hspRound(-current * distance)}px,0,0)`;
    if (fill) fill.style.transform = `scaleX(${current.toFixed(4)})`;
    layers.forEach(({ stat, text, detail }, i) => {
      const d = i - p;
      const away = Math.abs(d);
      const base = d * HSP_TEXT_PARALLAX;
      const fade = String(hspRound(1 - hspClamp01((away - HSP_FADE_START) / HSP_FADE_RANGE)));
      if (stat) stat.style.transform = `translate3d(${hspRound(base - away * HSP_NUM_SPREAD)}px,0,0)`;
      if (text) {
        text.style.transform = `translate3d(${hspRound(base)}px,0,0)`;
        text.style.opacity = fade;
      }
      if (detail) {
        detail.style.transform = `translate3d(${hspRound(base + away * HSP_DETAIL_SPREAD)}px,0,0)`;
        detail.style.opacity = fade;
      }
    });
    ticks.forEach((tick, i) => tick.classList.toggle('is-passed', i <= p + 0.01));
    const index = Math.min(last, Math.max(0, Math.round(p)));
    if (index !== active) setActive(index);
    root.classList.toggle('is-hint-off', current > HSP_HINT_HIDE);
    hspPoseSofa(scene, p, time);
  };

  const frame = now => {
    raf = 0;
    if (!pinned || !visible || document.hidden) return;
    const dt = lastTime ? Math.min(64, now - lastTime) : 16.7;
    lastTime = now;
    target = readTarget();
    current += (target - current) * (1 - Math.pow(1 - HSP_SMOOTHING, dt / 16.7));
    if (Math.abs(target - current) < HSP_SETTLE) current = target;
    render(now);
    // Keep running while the track is catching up or a loose module is still bobbing.
    if (current !== target || current * last < floatUntil) raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (raf || !pinned || !visible || document.hidden) return;
    lastTime = 0;
    raf = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const snap = () => {
    current = target = readTarget();
    render(performance.now());
    wake();
  };

  const clearInline = () => {
    root.style.height = '';
    track.style.transform = '';
    if (fill) fill.style.transform = '';
    layers.forEach(layer => Object.values(layer).forEach(el => {
      if (!el) return;
      el.style.transform = '';
      el.style.opacity = '';
    }));
    root.classList.remove('is-hint-off');
  };

  const setMode = () => {
    pinned = Boolean(mq && mq.matches);
    if (pinned) {
      measure();
      active = -1;
      snap();
    } else {
      stop();
      clearInline();
    }
  };

  const onScroll = () => { if (pinned) wake(); };
  const onResize = () => { if (pinned) { measure(); snap(); } };
  const onVisibility = () => { if (!document.hidden) wake(); };

  const onClick = event => {
    const button = event.target.closest('[data-hsp-go]');
    if (!button || !root.contains(button)) return;
    const index = Number(button.dataset.hspGo);
    if (pinned) window.scrollTo({ top: scrollTopFor(index), behavior: 'smooth' });
    else if (panels[index]) panels[index].scrollIntoView();
  };

  // Keyboard focus inside a panel that is off to the side scrolls the page to that panel.
  const onFocusIn = event => {
    viewport.scrollLeft = 0;
    if (!pinned) return;
    const panel = event.target.closest('.hsp__panel');
    const index = panels.indexOf(panel);
    if (index < 0 || Math.abs(index - current * last) < 0.5) return;
    window.scrollTo({ top: scrollTopFor(index), behavior: 'auto' });
  };

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      root.classList.toggle('is-offscreen', !visible);
      if (visible && pinned) snap();
    })
    : null;
  const ro = 'ResizeObserver' in window ? new ResizeObserver(onResize) : null;

  window.addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  root.addEventListener('click', onClick);
  root.addEventListener('focusin', onFocusIn);
  if (io) io.observe(root);
  if (ro) ro.observe(pin);
  else window.addEventListener('resize', onResize);
  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', setMode);
    else if (typeof mq.addListener === 'function') mq.addListener(setMode);
  }

  setMode();

  return () => {
    stop();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    root.removeEventListener('click', onClick);
    root.removeEventListener('focusin', onFocusIn);
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    if (mq) {
      if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', setMode);
      else if (typeof mq.removeListener === 'function') mq.removeListener(setMode);
    }
    clearInline();
    root.classList.remove('is-offscreen');
  };
}

document.querySelectorAll(HSP_SELECTOR).forEach(root => initHorizontalScrollPanels(root));
