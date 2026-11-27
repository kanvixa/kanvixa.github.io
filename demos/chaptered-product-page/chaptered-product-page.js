// Chaptered Product Page: one 3D product crosses the page and the scroll works as the camera.
// Usage: const stop = mount(rootElement, { autoRotate: false });  ...  stop();  (or dispose() for all instances)
// The root needs: [data-chapters] (the tall area) > [data-stage] (the pinned stage) > <canvas> and one
// [data-chapter] per entry of CONFIG.chapters. Optional: [data-word], [data-bar], [data-dots],
// [data-controls] with [data-view] buttons and a [data-auto] switch, and a hidden [data-fallback] note.
// Scroll is read with a scroll listener and applied inside requestAnimationFrame; the page scroller is the window.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProduct } from './product.js';

const TURN = Math.PI * 2;
// Storefront language, set by ../i18n.js when it is on the page. Without it every text stays in English.
const pt = window.KX_LANG === 'pt', T = s => window.kxT ? window.kxT(s) : s;

export const CONFIG = {
  // One entry per [data-chapter] element, in the same order. Texts live in the HTML.
  // pose: the camera orbits `target` at `dist`; az 0 is the front (+z), el is the height angle, both in rad.
  // word: color of the giant word. Captions are drawn over it, so keep it close to bg.
  chapters: [
    { bg: '#ddd2b4', word: '#cd9f7d', pose: { az: -0.5, el: 0.16, dist: 7.1, target: [0, 0.14, 0] } },        // whole
    { bg: '#a9b592', word: '#8b9778', pose: { az: 0.35, el: 1.08, dist: 4.3, target: [0, 1.15, 0.05] } },     // top detail
    { bg: '#46503c', word: '#5c664f', pose: { az: 1.45, el: 0.05, dist: 4.6, target: [0, 0.55, 0] } },        // side
    { bg: '#b5532a', word: '#874526', pose: { az: 2.69, el: -0.42, dist: 5.6, target: [0, -0.35, 0] } },      // behind, from below
    { bg: '#1d231c', word: '#363e2f', pose: { az: TURN - 0.5, el: 0.16, dist: 7.4, target: [0, 0.14, 0] } },  // whole again, free to turn
  ],
  text: { dark: '#1d231c', light: '#fbf7ea' },  // caption color; picked per background for the higher contrast
  // View buttons of the last chapter: yaw is measured from "front facing the camera", el replaces the pose height angle.
  views: { front: { yaw: 0, el: 0.1 }, top: { yaw: 0, el: 1.2 }, side: { yaw: -Math.PI / 2, el: 0.1 } },
  createProduct,             // ({ colors, anisotropy }) => THREE.Object3D; see product.js for the contract
  productColors: {},         // partial override of PRODUCT_COLORS in product.js
  normalizeProduct: false,   // true = scale the object to 2.72 units tall and center it (for imported models)
  lights: { ambient: 0.9, key: 1.6, rim: 0.8, env: 0.4 },
  shadowOpacity: 0.3,        // soft spot under the product; fades when the camera goes below it
  fov: 30,
  tailHold: 0.6,             // extra scroll (in stage heights) where the last chapter stays pinned
  hold: 0.12,                // share of each chapter, at both ends, where the camera rests
  smoothing: 7,              // how fast the camera catches up with the scroll; higher = tighter
  offsetWide: 0.15,          // wide layout: product moved right by this share of the stage width
  offsetNarrow: 0.17,        // narrow layout: product moved up by this share of the stage height
  wordWidth: 0.94,           // giant word width as a share of the page width
  autoRotate: true,
  autoRotateSpeed: 0.35,     // rad/s, last chapter only
  dragSpeed: 0.008,          // rad per dragged pixel
  snapshot: [1200, 900],     // size of the still images made for reduced motion
  maxPixelRatio: 2,
  reducedMotion: null,       // null = follow the OS setting; true / false = force
  forceFallback: false,      // true = behave as if WebGL were missing
};

// Poses are written for a product region 0.9 times as wide as tall; narrower regions move the camera back.
const FIT_ASPECT = 0.9;
const WIDE_REGION = [0.56, 0.86], NARROW_REGION = [1, 0.5]; // share of the stage (width, height) left to the product
const PRODUCT_HEIGHT = 2.72, PRODUCT_MID = 0.12;            // used by normalizeProduct
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = a => a - TURN * Math.round(a / TURN);
const luminance = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; // THREE.Color holds linear values

const live = new Set();
/** Tears down every mounted instance. */
export function dispose() { for (const off of [...live]) off(); }

/** Wires the page inside `root` and returns a teardown function. */
export function mount(root, options = {}) {
  const cfg = { ...CONFIG, ...options, text: { ...CONFIG.text, ...options.text },
    lights: { ...CONFIG.lights, ...options.lights }, views: { ...CONFIG.views, ...options.views } };
  const section = root.querySelector('[data-chapters]');
  const stage = root.querySelector('[data-stage]');
  const canvas = stage.querySelector('canvas');
  const note = root.querySelector('[data-fallback]');
  const bar = root.querySelector('[data-bar]');
  const dotsBox = root.querySelector('[data-dots]');
  const controls = root.querySelector('[data-controls]');
  const autoSwitch = root.querySelector('[data-auto]');
  const articles = [...root.querySelectorAll('[data-chapter]')].slice(0, cfg.chapters.length);
  const N = articles.length;
  if (!N) return () => {};
  const chapters = cfg.chapters.slice(0, N);
  const words = articles.map(a => a.querySelector('[data-word]'));
  const bgs = chapters.map(ch => new THREE.Color(ch.bg));
  const textOn = color => luminance(color) < 0.2 ? cfg.text.light : cfg.text.dark; // 0.2: where both texts contrast equally

  // Giant words: tinted per chapter and sized so each one spans the page, whatever font the system picks.
  words.forEach((w, i) => { if (w) { w.textContent = T(w.textContent); w.style.color = chapters[i].word; } }); // translated here, before the words are measured
  const fitWords = () => {
    const target = root.clientWidth * cfg.wordWidth, list = words.filter(Boolean);
    for (const w of list) w.style.fontSize = '100px';
    const widths = list.map(w => w.offsetWidth);
    list.forEach((w, i) => { if (widths[i]) w.style.fontSize = `${100 * target / widths[i]}px`; });
  };

  const wires = new AbortController(), on = { signal: wires.signal };
  let onSize = fitWords;
  const sizes = new ResizeObserver(() => onSize());
  sizes.observe(root);
  const undo = [() => { sizes.disconnect(); wires.abort(); words.forEach(w => w?.removeAttribute('style')); }];
  const off = () => { for (const fn of undo.splice(0).reverse()) fn(); live.delete(off); };
  live.add(off);

  // Static layout (the CSS default): every chapter is a block with its own colors, optionally with a still image.
  const makeStatic = shots => {
    const label = T(canvas.getAttribute('aria-label') ?? '');
    articles.forEach((a, i) => {
      a.style.backgroundColor = chapters[i].bg;
      a.style.color = textOn(bgs[i]);
      if (!shots) return;
      const img = new Image();
      img.className = 'cpp__shot';
      img.alt = pt ? `${label}, vista ${i + 1} de ${N}` : `${label}, view ${i + 1} of ${N}`;
      img.src = shots[i];
      a.prepend(img);
    });
    undo.push(() => articles.forEach(a => {
      a.style.backgroundColor = a.style.color = '';
      a.querySelector('.cpp__shot')?.remove();
    }));
  };
  const fallback = () => {
    root.classList.add('is-fallback');
    if (note) note.hidden = false;
    makeStatic(null);
    undo.push(() => { root.classList.remove('is-fallback'); if (note) note.hidden = true; });
    return off;
  };
  if (cfg.forceFallback || !document.createElement('canvas').getContext('webgl2')) return fallback();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return fallback(); }
  const reduced = cfg.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(cfg.fov, 1, 0.5, 80);
  scene.add(camera);

  // Studio reflections generated in code. The two lights ride on the camera, so every chapter is lit from the viewer's side.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  pmrem.dispose();
  room.dispose?.();
  scene.environment = env.texture;
  scene.environmentIntensity = cfg.lights.env;
  scene.add(new THREE.AmbientLight(0xffffff, cfg.lights.ambient));
  const key = new THREE.DirectionalLight(0xffffff, cfg.lights.key);
  key.position.set(-3, 4, 3);
  const rim = new THREE.DirectionalLight(0xffffff, cfg.lights.rim);
  rim.position.set(5, 3, -14);
  camera.add(key, rim);

  const turn = new THREE.Group(); // the drag of the last chapter turns this, not the camera
  scene.add(turn);
  const product = cfg.createProduct({ colors: cfg.productColors, anisotropy: renderer.capabilities.getMaxAnisotropy() });
  if (cfg.normalizeProduct) {
    const box = new THREE.Box3().setFromObject(product);
    const s = PRODUCT_HEIGHT / box.getSize(new THREE.Vector3()).y;
    product.scale.multiplyScalar(s);
    product.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-s);
    product.position.y += PRODUCT_MID;
  }
  turn.add(product);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: spotTexture(), transparent: true, depthWrite: false, toneMapped: false }));
  shadow.position.y = -1.24;
  scene.add(shadow);
  const destroy = () => {
    scene.traverse(o => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material ?? [])) { m.map?.dispose(); m.dispose(); }
    });
    env.dispose();
    renderer.dispose();
  };

  // Camera: blend(f) mixes two neighboring poses (and backgrounds) for a chapter position f in 0 .. N - 1.
  const poses = chapters.map(({ pose: p }) => ({ az: p.az, el: p.el, dist: p.dist, tx: p.target[0], ty: p.target[1], tz: p.target[2] }));
  const P = { ...poses[0] }, tint = new THREE.Color();
  const blend = f => {
    const i = clamp(Math.floor(f), 0, Math.max(0, N - 2)), j = Math.min(i + 1, N - 1);
    const t = ease(clamp((f - i - cfg.hold) / (1 - 2 * cfg.hold)));
    for (const k in P) P[k] = lerp(poses[i][k], poses[j][k], t);
    tint.copy(bgs[i]).lerp(bgs[j], t);
  };
  const place = mul => {
    const d = P.dist * mul, flat = Math.cos(P.el);
    camera.position.set(P.tx + d * flat * Math.sin(P.az), P.ty + d * Math.sin(P.el), P.tz + d * flat * Math.cos(P.az));
    camera.lookAt(P.tx, P.ty, P.tz);
    shadow.material.opacity = cfg.shadowOpacity * clamp(Math.sin(P.el) * 6);
  };

  // Reduced motion: no pinned stage and no loop. One still image per chapter, then the 3D scene is released.
  if (reduced) {
    const [sw, sh] = cfg.snapshot;
    renderer.setPixelRatio(1);
    renderer.setSize(sw, sh, false);
    camera.aspect = sw / sh;
    camera.updateProjectionMatrix();
    const mul = Math.max(1, FIT_ASPECT * sh / sw);
    const shots = poses.map((_, i) => {
      blend(i); place(mul);
      renderer.render(scene, camera);
      return canvas.toDataURL('image/png'); // read in the same task as the render, so no preserved buffer is needed
    });
    destroy();
    root.classList.add('is-still');
    makeStatic(shots);
    undo.push(() => root.classList.remove('is-still'));
    return off;
  }

  // Live: the chapters area becomes tall and the stage sticks to the top of the window.
  section.style.setProperty('--cpp-screens', N + cfg.tailHold);
  root.classList.add('is-live');

  let target = 0, f = 0, active = -1, mul = 1, darkBg = null;   // target: scroll position in chapters; f: eased
  let yaw = 0, yawGoal = null, spin = 0, drag = null, auto = false;
  let el = poses[N - 1].el, elGoal = el;                        // height angle of the free chapter
  let dirty = true, stale = true, nav = { i: 0, until: 0 };
  const freedom = () => N > 1 ? ease(clamp((f - (N - 1.4)) / 0.4)) : 1; // 0 .. 1 as the last chapter settles

  const span = () => {
    const r = section.getBoundingClientRect();
    return { top: r.top, bottom: r.bottom, step: (r.height - stage.offsetHeight) / (N - 1 + cfg.tailHold) };
  };
  const measure = () => {
    const s = span();
    target = s.step > 0 ? clamp(-s.top / s.step, 0, N - 1) : 0;
    stale = false;
  };
  const goTo = i => {
    const s = span();
    nav = { i, until: performance.now() + 900 };
    scrollTo({ top: scrollY + s.top + i * s.step, behavior: 'smooth' });
  };

  const dots = articles.map((a, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cpp__dot';
    b.setAttribute('aria-label', `${pt ? 'Capítulo' : 'Chapter'} ${i + 1}: ${T(a.querySelector('h1, h2, h3')?.textContent.trim() ?? '')}`);
    b.addEventListener('click', () => goTo(i), on);
    dotsBox?.append(b);
    return b;
  });
  const setActive = i => {
    active = i;
    const last = i === N - 1;
    articles.forEach((a, k) => a.classList.toggle('is-active', k === i));
    dots.forEach((d, k) => { if (k === i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    root.classList.toggle('is-free', last);
    if (controls) controls.inert = !last;
    canvas.tabIndex = last ? 0 : -1;
  };

  // advance: moves the state by dt and says whether anything changed. paint: applies the state and renders.
  const advance = dt => {
    let moving = dirty;
    dirty = false;
    if (Math.abs(target - f) > 0.0004) { f += (target - f) * (1 - Math.exp(-dt * cfg.smoothing)); moving = true; }
    else if (f !== target) { f = target; moving = true; }
    const free = freedom();
    if (free > 0) {
      if (!drag) {
        const gap = yawGoal === null ? 0 : wrap(yawGoal - yaw);
        if (Math.abs(spin) > 0.0005) { yaw += spin * dt * 60; spin *= 0.92; moving = true; }           // inertia after a drag
        else if (Math.abs(gap) > 0.001) { yaw += gap * Math.min(1, dt * 5); moving = true; }            // toward a view button
        else if (auto && yawGoal === null && active === N - 1) { yaw += cfg.autoRotateSpeed * dt; moving = true; }
      }
      if (Math.abs(elGoal - el) > 0.001) { el += (elGoal - el) * Math.min(1, dt * 5); moving = true; }
      if (free > 0.999) yaw = wrap(yaw); // keeps the turn short when the page scrolls back up
    }
    return moving;
  };
  const paint = () => {
    const free = freedom(), i = Math.round(f);
    if (i !== active) setActive(i);
    blend(f);
    P.el = lerp(P.el, el, free);
    place(mul);
    turn.rotation.y = yaw * free;
    stage.style.setProperty('--cpp-bg', tint.getStyle());
    const dark = luminance(tint) < 0.2;
    if (dark !== darkBg) { darkBg = dark; stage.style.color = dark ? cfg.text.light : cfg.text.dark; }
    if (bar) bar.style.transform = `scaleX(${N > 1 ? f / (N - 1) : 1})`;
    renderer.render(scene, camera);
  };

  // Loop: runs only while the chapters area is on screen, and renders only when something moved.
  let raf = 0, last = 0, onScreen = true;
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (stale) measure();
    if (advance(dt)) paint();
  };
  const play = () => { if (!raf && onScreen) { last = performance.now(); dirty = stale = true; raf = requestAnimationFrame(frame); } };
  const pause = () => { cancelAnimationFrame(raf); raf = 0; };
  const resize = () => {
    fitWords();
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const wide = w >= 860 && w >= h * 1.1;
    root.classList.toggle('is-wide', wide);
    renderer.setPixelRatio(Math.min(devicePixelRatio, cfg.maxPixelRatio));
    renderer.setSize(w, h, false);
    // The view offset slides the picture: right in the wide layout, up in the narrow one. The poses stay centered.
    camera.setViewOffset(w, h, wide ? -cfg.offsetWide * w : 0, wide ? 0 : cfg.offsetNarrow * h, w, h);
    const [rw, rh] = wide ? WIDE_REGION : NARROW_REGION;
    mul = Math.max(1 / rh, FIT_ASPECT * h / (rw * w));
    measure();
    paint(); // right away, so a resize never shows an empty canvas
  };
  const sight = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) play(); else pause(); });

  // Input
  addEventListener('scroll', () => { stale = true; }, { passive: true, signal: wires.signal });
  addEventListener('keydown', e => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
    const dir = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (!dir) return;
    const s = span();
    if (s.top > 1 || s.bottom < stage.offsetHeight - 1) return;       // only while the stage is pinned
    const next = (performance.now() < nav.until ? nav.i : Math.round(target)) + dir;
    if (next < 0 || next > N - 1) return;                              // past the ends the page scrolls as usual
    e.preventDefault();
    goTo(next);
  }, on);
  canvas.addEventListener('pointerdown', e => {
    if (active !== N - 1) return;
    drag = { x: e.clientX };
    spin = 0; yawGoal = null;
    canvas.setPointerCapture(e.pointerId);
    root.classList.add('is-dragging');
  }, on);
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    drag.x = e.clientX;
    yaw += dx * cfg.dragSpeed;
    spin = dx * cfg.dragSpeed;
    dirty = true;
  }, on);
  const drop = () => { drag = null; root.classList.remove('is-dragging'); };
  canvas.addEventListener('pointerup', drop, on);
  canvas.addEventListener('pointercancel', drop, on); // a vertical touch gesture hands over to page scrolling
  canvas.addEventListener('keydown', e => {
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!dir || active !== N - 1) return;
    e.preventDefault();
    spin = dir * 0.03; yawGoal = null; dirty = true;
  }, on);
  const setAuto = value => {
    auto = value;
    autoSwitch?.setAttribute('aria-checked', String(value));
    if (value) yawGoal = null;
    dirty = true;
  };
  setAuto(cfg.autoRotate);
  autoSwitch?.addEventListener('click', () => setAuto(!auto), on);
  for (const b of root.querySelectorAll('[data-view]')) b.addEventListener('click', () => {
    const view = cfg.views[b.dataset.view];
    if (!view) return;
    setAuto(false);
    spin = 0;
    yawGoal = poses[N - 1].az + view.yaw; // turning the product by the camera's own angle brings its front to the camera
    elGoal = view.el;
  }, on);

  measure();
  f = target; // a reload in the middle of the page starts on the right chapter
  onSize = resize;
  resize();
  sizes.observe(stage);
  sight.observe(section);
  play();

  undo.push(() => {
    pause();
    sight.disconnect();
    destroy();
    for (const d of dots) d.remove();
    for (const a of articles) a.classList.remove('is-active');
    if (controls) controls.inert = false;
    if (bar) bar.style.transform = '';
    canvas.removeAttribute('tabindex');
    stage.style.removeProperty('--cpp-bg');
    stage.style.color = '';
    section.style.removeProperty('--cpp-screens');
    root.classList.remove('is-live', 'is-wide', 'is-free', 'is-dragging');
  });
  return off;
}

// Round spot that fades to nothing: the soft shadow under the product.
function spotTexture() {
  const el = document.createElement('canvas');
  el.width = el.height = 256;
  const g = el.getContext('2d');
  const fade = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
  fade.addColorStop(0.5, 'rgba(0, 0, 0, 0.35)');
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(el);
}
