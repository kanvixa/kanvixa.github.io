// Orbit rings: concentric dotted rings, each tumbling on its own axis around a matte sphere.
// Usage: const stop = mount(rootElement, { rings: 4 });  ...  stop();  (or dispose() for all instances)
// The root needs a <canvas> inside and, optionally, a hidden element with [data-fallback].
import * as THREE from 'three';

export const CONFIG = {
  colors: {
    core: '#b5532a',         // the sphere
    dots: '#1d231c',         // ring dots
    accent: '#b5532a',       // dots of the accent ring
  },
  rings: 5,                  // how many rings
  accentRing: 2,             // index of the ring drawn in the accent color; -1 = none
  coreRadius: 0.85,          // scene units, before the fit to the stage
  innerRadius: 1.3,          // radius of the first ring
  ringGap: 0.3,              // distance between one ring and the next
  dotSpacing: 0.13,          // distance between dots along a ring
  dotSize: 0.05,             // dot diameter, scene units
  spinSpeed: 0.35,           // how fast the dots travel along their ring, rad/s
  tumbleSpeed: 0.12,         // how fast each ring plane turns on its own axis, rad/s
  parallax: 0.2,             // lean of the whole system toward the pointer, rad (mouse only)
  fill: 0.9,                 // share of the free space the outer ring may take
  maxPixelRatio: 2,
  reducedMotion: null,       // null = follow the OS setting; true / false = force
  forceFallback: false,      // true = behave as if WebGL were missing
};

// The visible height of the stage is 2 * HALF_H (5.36 scene units).
const FOV = 30, DIST = 10, TAN = Math.tan(FOV * Math.PI / 360), HALF_H = TAN * DIST;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const live = new Set();
/** Tears down every mounted instance. */
export function dispose() { for (const off of [...live]) off(); }

/** Builds the scene inside `root` and returns a teardown function. */
export function mount(root, options = {}) {
  const cfg = { ...CONFIG, ...options, colors: { ...CONFIG.colors, ...options.colors } };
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
  scene.add(new THREE.AmbientLight(0xffffff, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(-4, 5, 6);
  scene.add(sun);

  const system = new THREE.Group();
  scene.add(system);
  system.add(new THREE.Mesh(new THREE.SphereGeometry(cfg.coreRadius, 64, 40), new THREE.MeshLambertMaterial({ color: cfg.colors.core })));

  // Each ring: a pivot that holds the plane (and tumbles) with the dots inside (traveling along the circle).
  const dot = dotTexture();
  const rings = Array.from({ length: cfg.rings }, (_, i) => {
    const radius = cfg.innerRadius + i * cfg.ringGap;
    const count = Math.round(2 * Math.PI * radius / cfg.dotSpacing);
    const spots = new Float32Array(count * 3);
    for (let j = 0; j < count; j++) {
      const a = j / count * Math.PI * 2;
      spots[j * 3] = Math.cos(a) * radius;
      spots[j * 3 + 2] = Math.sin(a) * radius;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
    const material = new THREE.PointsMaterial({ color: i === cfg.accentRing ? cfg.colors.accent : cfg.colors.dots, map: dot, alphaTest: 0.5 });
    const dots = new THREE.Points(geometry, material);
    const pivot = new THREE.Group();
    const side = i % 2 ? -1 : 1;
    pivot.rotation.set(0.35 + i * 0.5, 0, side * (0.25 + i * 0.22)); // a different starting plane per ring
    pivot.add(dots);
    system.add(pivot);
    return {
      dots, pivot, material,
      axis: new THREE.Vector3(Math.sin(i * 1.7), Math.cos(i * 2.3) * 0.4, Math.cos(i * 1.1)).normalize(),
      spin: cfg.spinSpeed * side * (1 - i * 0.1),
      tumble: cfg.tumbleSpeed * -side * (1 + i * 0.15),
    };
  });
  const outer = cfg.innerRadius + (cfg.rings - 1) * cfg.ringGap;

  let leanX = 0, leanY = 0;
  const pointer = { x: 0, y: 0 };

  const layout = (w, h) => {
    const halfW = HALF_H * w / h, wide = w >= 720 && w >= h;
    root.classList.toggle('is-wide', wide);
    const s = Math.min(HALF_H, halfW * (wide ? 0.62 : 1)) * cfg.fill / outer;
    system.scale.setScalar(s);
    system.position.set(wide ? halfW * 0.3 : 0, wide ? 0 : -0.45, 0);
    // Point size is not scaled by the group, and three measures it for a 90 degree field of view.
    for (const r of rings) r.material.size = cfg.dotSize * s / TAN;
  };
  const update = dt => {
    for (const r of rings) {
      r.dots.rotation.y += r.spin * dt;
      r.pivot.rotateOnWorldAxis(r.axis, r.tumble * dt);
    }
    const k = Math.min(1, dt * 5);
    leanX += (pointer.y * cfg.parallax - leanX) * k;
    leanY += (pointer.x * cfg.parallax - leanY) * k;
    system.rotation.set(leanX, leanY, 0);
  };

  // Loop: runs only while the stage is on screen and motion is allowed.
  let raf = 0, last = 0, onScreen = true;
  const draw = () => renderer.render(scene, camera);
  const frame = now => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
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

  // Input (none in the still frame). Listens on the root so text above the canvas does not block it.
  const wires = new AbortController(), on = { signal: wires.signal };
  if (!reduced) {
    root.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = root.getBoundingClientRect();
      pointer.x = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
      pointer.y = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
    }, on);
    root.addEventListener('pointerleave', () => { pointer.x = pointer.y = 0; }, on);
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
      for (const m of [].concat(o.material ?? [])) m.dispose();
    });
    dot.dispose();
    renderer.dispose();
    root.classList.remove('is-live', 'is-still', 'is-wide');
    live.delete(off);
  };
  live.add(off);
  return off;
}

// A white disc: gives the square points a round shape (alphaTest cuts the corners).
function dotTexture() {
  const el = document.createElement('canvas');
  el.width = el.height = 64;
  const g = el.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(32, 32, 30, 0, Math.PI * 2);
  g.fill();
  return new THREE.CanvasTexture(el);
}
