// Laptop 3D: a notebook modeled entirely in code. No model files, no images:
// the keyboard, the glow and the screen content are drawn on 2D canvases.
// Usage: const stop = mount(rootElement, { spinSpeed: 0 });  ...  stop();  (or dispose() for all instances)
// The root needs a <canvas> inside and, optionally, a hidden element with [data-fallback].
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export const CONFIG = {
  colors: {
    body: '#70756d',         // lid and base
    bezel: '#08090a',        // screen frame, hinge, keyboard well
    keys: '#1e2023',
    glow: '#c8f060',         // soft light under the base
    screenBg: '#10120e',     // the five below are handed to drawScreen
    screenPanel: '#1a1d16',
    screenText: '#f1f3ec',
    screenMuted: '#8d927f',
    accent: '#c8f060',
  },
  spinSpeed: 0.22,           // idle turn, rad/s; 0 = stand still
  startAngle: -0.5,          // yaw at mount and in the still frame, rad
  tilt: 0.34,                // fixed pitch toward the viewer, rad
  lidAngle: 108,             // degrees; 0 = closed
  openDuration: 1.8,         // seconds the lid takes to open on load
  pointerTilt: 0.12,         // lean toward the pointer at the stage edge, rad (mouse only)
  dragSpeed: 0.008,          // rad per dragged pixel
  scale: 1.05,               // upper limit; the laptop shrinks to fit narrow stages
  glowOpacity: 0.34,
  maxPixelRatio: 2,
  drawScreen: drawDashboard, // (ctx, width, height, colors) => void; the canvas is 1280 x 800
  reducedMotion: null,       // null = follow the OS setting; true / false = force
  forceFallback: false,      // true = behave as if WebGL were missing
};

// Laptop measures in scene units. The visible height of the stage is 2 * HALF_H (5.36).
const W = 3.2, D = 2.15, BASE_T = 0.085, LID_H = 2.1, LID_T = 0.05, CORNER = 0.14;
const FOV = 30, DIST = 10, HALF_H = Math.tan(FOV * Math.PI / 360) * DIST;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const live = new Set();
/** Tears down every mounted instance. */
export function dispose() { for (const off of [...live]) off(); }

/** Builds the scene inside `root` and returns a teardown function. */
export function mount(root, options = {}) {
  const cfg = { ...CONFIG, ...options, colors: { ...CONFIG.colors, ...options.colors } };
  const c = cfg.colors;
  const canvas = root.querySelector('canvas');
  const note = root.querySelector('[data-fallback]');
  const fallback = () => {
    root.classList.add('is-fallback');
    if (note) note.hidden = false;
    return () => { root.classList.remove('is-fallback'); if (note) note.hidden = true; };
  };
  if (cfg.forceFallback || !document.createElement('canvas').getContext('webgl2')) return fallback();
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch { return fallback(); }
  const reduced = cfg.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 60);
  camera.position.z = DIST;

  // Studio reflections generated in code, used only by the metal materials.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  pmrem.dispose();
  room.dispose?.();
  scene.add(new THREE.AmbientLight(0xffffff, 2.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-3, 5, 8);
  scene.add(sun);

  // Rounded rectangle outline, and a slab with thickness and a softened edge (front face at z = 0).
  const outline = (w, h, r) => {
    const x = w / 2, y = h / 2, s = new THREE.Shape();
    s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
    return s;
  };
  const slab = (w, h, t, r) => {
    const q = 0.012;
    return new THREE.ExtrudeGeometry(outline(w - 2 * q, h - 2 * q, r - q),
      { depth: t - 2 * q, bevelEnabled: true, bevelThickness: q, bevelSize: q, bevelSegments: 3, curveSegments: 10 })
      .translate(0, 0, q - t);
  };

  const shine = { envMap: env.texture, envMapIntensity: 0.6 };
  const metal = new THREE.MeshStandardMaterial({ color: c.body, metalness: 0.6, roughness: 0.45, ...shine });
  const dark = new THREE.MeshStandardMaterial({ color: c.bezel, metalness: 0.2, roughness: 0.35, ...shine });

  // The origin of the laptop is the center of the base top, so the spin looks natural.
  const laptop = new THREE.Group();
  scene.add(laptop);
  laptop.add(new THREE.Mesh(slab(W, D, BASE_T, CORNER).rotateX(-Math.PI / 2), metal));

  const deck = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: keyboardTexture(c), transparent: true, depthWrite: false, metalness: 0.3, roughness: 0.6, ...shine }));
  deck.position.y = 0.002;
  laptop.add(deck);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.3, D * 2.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: glowTexture(c.glow), transparent: true, depthWrite: false, opacity: cfg.glowOpacity, toneMapped: false }));
  glow.position.y = -BASE_T - 0.03;
  laptop.add(glow);

  // Real hinge: the lid group turns on the x axis at the back edge of the base.
  const lid = new THREE.Group();
  lid.position.set(0, 0.014, -D / 2 + 0.03);
  laptop.add(lid);
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, W * 0.72, 16).rotateZ(Math.PI / 2), dark);
  hinge.position.copy(lid.position);
  laptop.add(hinge);
  lid.add(new THREE.Mesh(slab(W, LID_H, LID_T, CORNER).translate(0, LID_H / 2, 0), metal));
  const bezel = new THREE.Mesh(new THREE.ShapeGeometry(outline(W - 0.04, LID_H - 0.04, CORNER - 0.02), 10), dark);
  bezel.position.set(0, LID_H / 2, 0.0015);
  lid.add(bezel);

  // Screen: a 2D canvas painted once, shown unlit so the colors stay exact.
  const SCREEN_W = W - 0.16, SCREEN_H = SCREEN_W / 1.6;
  const paper = document.createElement('canvas');
  paper.width = 1280; paper.height = 800;
  cfg.drawScreen(paper.getContext('2d'), paper.width, paper.height, c);
  const screenMap = new THREE.CanvasTexture(paper);
  screenMap.colorSpace = THREE.SRGBColorSpace;
  screenMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({ map: screenMap, toneMapped: false }));
  screen.position.set(0, LID_H - 0.08 - SCREEN_H / 2, 0.003);
  lid.add(screen);

  // State
  let yaw = cfg.startAngle, pitch = 0, spin = 0, leanX = 0, leanY = 0, clock = 0, drag = null;
  const pointer = { x: 0, y: 0 };

  const layout = (w, h) => {
    const halfW = HALF_H * w / h, wide = w >= 720 && w >= h;
    root.classList.toggle('is-wide', wide);
    const s = Math.min(cfg.scale, halfW * (wide ? 1.1 : 1.62) / 3.5);
    laptop.scale.setScalar(s);
    laptop.position.set(wide ? halfW * 0.3 : 0, wide ? -0.8 * s : -1.45 * s, 0);
  };
  const update = dt => {
    if (!drag) {
      if (Math.abs(spin) > 0.0005) { yaw += spin * dt * 60; spin *= 0.94; } // inertia after a drag
      else yaw += cfg.spinSpeed * dt;
    }
    const k = Math.min(1, dt * 6);
    leanX += (pointer.y * cfg.pointerTilt - leanX) * k;
    leanY += (pointer.x * cfg.pointerTilt * 1.6 - leanY) * k;
    const open = reduced ? 1 : 1 - (1 - clamp(clock / cfg.openDuration)) ** 3;
    lid.rotation.x = Math.PI / 2 - cfg.lidAngle * Math.PI / 180 * open;
    laptop.rotation.set(cfg.tilt + pitch + leanX, yaw + leanY, 0);
  };

  // Loop: runs only while the stage is on screen and motion is allowed.
  let raf = 0, last = 0, onScreen = true;
  const draw = () => renderer.render(scene, camera);
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; clock += dt;
    update(dt); draw();
  };
  const play = () => { if (!raf && !reduced && onScreen) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const pause = () => { cancelAnimationFrame(raf); raf = 0; };
  const resize = () => {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, cfg.maxPixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    layout(w, h);
    if (!raf) { update(0); draw(); } // still frame (reduced motion, or paused off screen)
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(root);
  const sight = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) play(); else pause(); });
  sight.observe(root);

  // Input (none in the still frame).
  const wires = new AbortController(), on = { signal: wires.signal };
  if (!reduced) {
    canvas.tabIndex = 0;
    root.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = root.getBoundingClientRect();
      pointer.x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
      pointer.y = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
    }, on);
    root.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; }, on);
    canvas.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' };
      spin = 0;
      canvas.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
    }, on);
    canvas.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      yaw += dx * cfg.dragSpeed;
      spin = dx * cfg.dragSpeed;
      if (!drag.touch) pitch = clamp(pitch + dy * cfg.dragSpeed * 0.5, -0.25, 0.4); // on touch, the vertical gesture scrolls the page
    }, on);
    const drop = () => { drag = null; root.classList.remove('is-dragging'); };
    canvas.addEventListener('pointerup', drop, on);
    canvas.addEventListener('pointercancel', drop, on);
    canvas.addEventListener('keydown', e => {
      const dir = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      spin = dir * 0.03;
    }, on);
  }

  root.classList.add('is-live');
  root.classList.toggle('is-still', reduced);
  resize();
  play();

  const off = () => {
    pause();
    sizes.disconnect();
    sight.disconnect();
    wires.abort();
    scene.traverse(o => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material ?? [])) { m.map?.dispose(); m.dispose(); }
    });
    env.dispose();
    renderer.dispose();
    canvas.removeAttribute('tabindex');
    root.classList.remove('is-live', 'is-still', 'is-wide', 'is-dragging');
    live.delete(off);
  };
  live.add(off);
  return off;
}

const TEXT_FONT = '"Mona Sans", ui-sans-serif, system-ui, "Segoe UI", sans-serif';

/** Default screen content: a small fictional dashboard. Replace it through CONFIG.drawScreen. */
export function drawDashboard(g, w, h, c) {
  const box = (x, y, bw, bh, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, bw, bh, r); g.fill(); };
  // Portuguese screen when the storefront asks for it (window.KX_LANG === 'pt'); anywhere else the English below is drawn as is.
  const PT = window.KX_LANG === 'pt' && {
    Overview: 'Visão geral', Orders: 'Pedidos', Customers: 'Clientes', Reports: 'Relatórios', Settings: 'Ajustes',
    'Sample data · last 30 days': 'Dados de exemplo · últimos 30 dias',
    Revenue: 'Receita', Conversion: 'Conversão', 'Weekly revenue': 'Receita semanal',
    '$48.2k': 'R$ 48,2k', '1,284': '1.284', '3.6%': '3,6%', '+0.4 pt': '+0,4 p.p.',
  };
  const text = (s, x, y, px, fill, weight = 500) => { g.font = `${weight} ${px}px ${TEXT_FONT}`; g.fillStyle = fill; g.fillText((PT && PT[s]) || s, x, y); };
  g.fillStyle = c.screenBg;
  g.fillRect(0, 0, w, h);

  box(0, 0, 250, h, 0, c.screenPanel);                                   // sidebar
  box(40, 44, 44, 44, 12, c.accent);
  text('Console', 100, 78, 34, c.screenText, 700);
  ['Overview', 'Orders', 'Customers', 'Reports', 'Settings'].forEach((label, i) => {
    if (i === 0) box(24, 140, 202, 62, 14, 'rgba(255,255,255,.08)');
    text(label, 48, 182 + i * 72, 30, i === 0 ? c.screenText : c.screenMuted, i === 0 ? 600 : 500);
  });

  text('Overview', 300, 92, 56, c.screenText, 700);                       // header
  text('Sample data · last 30 days', 300, 136, 26, c.screenMuted);

  [['Revenue', '$48.2k', '+12%'], ['Orders', '1,284', '+4%'], ['Conversion', '3.6%', '+0.4 pt']].forEach(([label, value, delta], i) => {
    const x = 300 + i * 316;                                              // three cards
    box(x, 176, 292, 176, 20, c.screenPanel);
    text(label, x + 28, 222, 26, c.screenMuted);
    text(value, x + 28, 292, 62, c.screenText, 700);
    text(delta, x + 28, 332, 24, c.accent, 600);
  });

  box(300, 376, 924, 380, 20, c.screenPanel);                             // bar chart
  text('Weekly revenue', 328, 428, 28, c.screenText, 600);
  const bars = [0.34, 0.42, 0.38, 0.55, 0.5, 0.62, 0.58, 0.7, 0.66, 0.82, 0.76, 1];
  bars.forEach((v, i) => {
    const bh = v * 250;
    box(340 + i * 72, 724 - bh, 44, bh, [8, 8, 0, 0], i === bars.length - 1 ? c.accent : 'rgba(255,255,255,.16)');
  });
}

// Keyboard and trackpad suggested on a transparent canvas (the body color shows around them).
function keyboardTexture(c) {
  const el = document.createElement('canvas');
  el.width = 1024; el.height = 688;
  const g = el.getContext('2d');
  const box = (x, y, w, h, r, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  box(70, 78, 884, 318, 10, c.bezel);
  const cols = 14, rows = 5, gap = 8, kw = (884 - 20 - (cols - 1) * gap) / cols, kh = (318 - 20 - (rows - 1) * gap) / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const space = r === rows - 1 && k >= 4 && k <= 8;                     // the space bar takes five columns
    if (space && k > 4) continue;
    const x = 80 + k * (kw + gap), y = 88 + r * (kh + gap), w = space ? kw * 5 + gap * 4 : kw;
    box(x, y, w, kh, 6, c.keys);
    box(x + 3, y + 1, w - 6, 2, 1, 'rgba(255,255,255,.10)');
  }
  box(352, 438, 320, 206, 14, 'rgba(255,255,255,.06)');                   // trackpad
  g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(352, 438, 320, 206, 14); g.stroke();
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Round spot that fades to nothing, tinted with the glow color.
function glowTexture(color) {
  const el = document.createElement('canvas');
  el.width = el.height = 256;
  const g = el.getContext('2d');
  const fade = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  fade.addColorStop(0, color);
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
