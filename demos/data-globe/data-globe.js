// Data globe: a sphere of evenly spread dots (Fibonacci lattice, no map data), pulsing markers
// and arcs that travel between them. It turns on its own and can be dragged with mouse or touch.
// Usage: const stop = mount(rootElement, { spinSpeed: 0.2 });  ...  stop();  (or dispose() for all instances)
// The root needs a <canvas> inside and, optionally, a hidden element with [data-fallback].
import * as THREE from 'three';

export const CONFIG = {
  colors: {
    globe: '#11140e',        // the solid body that hides the far side
    dots: '#f1f3ec',
    arc: '#c8f060',
    marker: '#c8f060',
  },
  dotCount: 2600,
  dotSize: 0.014,            // dot diameter, in globe radii
  dotOpacity: 0.6,
  // Fictional points, [latitude, longitude] in degrees. Longitude 0 faces the viewer at startAngle 0.
  markers: [[41, -28], [14, 22], [-22, -44], [55, 58], [-33, 36], [22, -82], [3, 112], [-12, 168]],
  // Routes as pairs of marker indexes.
  arcs: [[0, 1], [0, 2], [1, 3], [1, 4], [5, 0], [3, 6], [6, 7]],
  arcLift: 0.22,             // arc height per radian of distance, in globe radii
  arcWidth: 0.006,           // tube radius, in globe radii
  arcSpeed: 0.28,            // trips per second
  arcTail: 0.35,             // length of the traveling stroke, as a share of the arc
  trackOpacity: 0.2,         // the faint full route under each stroke
  pulseSpeed: 0.6,           // marker pulses per second
  spinSpeed: 0.12,           // idle turn, rad/s; 0 = stand still
  startAngle: 0,             // yaw at mount, rad
  tilt: 0.3,                 // fixed lean of the axis toward the viewer, rad
  dragSpeed: 0.006,          // rad per dragged pixel
  fill: 0.72,                // share of the free space the globe radius may take
  stillTime: 1.7,            // moment (seconds) shown in the reduced-motion still frame
  maxPixelRatio: 2,
  reducedMotion: null,       // null = follow the OS setting; true / false = force
  forceFallback: false,      // true = behave as if WebGL were missing
};

// The visible height of the stage is 2 * HALF_H (5.36 scene units). The globe has radius 1 before scaling.
const FOV = 30, DIST = 10, TAN = Math.tan(FOV * Math.PI / 360), HALF_H = TAN * DIST;
const ARC_STEPS = 64, ARC_SIDES = 5, FRONT = new THREE.Vector3(0, 0, 1);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const onSphere = ([lat, lon]) => {
  const p = lat * Math.PI / 180, l = lon * Math.PI / 180;
  return new THREE.Vector3(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l));
};

// Great-circle path between two unit vectors, raised in the middle.
class Arc extends THREE.Curve {
  constructor(a, b, lift) {
    super();
    this.a = a; this.b = b;
    this.angle = a.angleTo(b);
    this.lift = lift * this.angle;
  }
  getPoint(t, target = new THREE.Vector3()) {
    const s = Math.sin(this.angle);
    return target.copy(this.a).multiplyScalar(Math.sin((1 - t) * this.angle) / s)
      .addScaledVector(this.b, Math.sin(t * this.angle) / s)
      .multiplyScalar(1 + this.lift * Math.sin(Math.PI * t));
  }
}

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
  const globe = new THREE.Group();
  scene.add(globe);

  // Body: an unlit sphere slightly smaller than the dots, so the far side stays hidden.
  globe.add(new THREE.Mesh(new THREE.SphereGeometry(0.985, 64, 40), new THREE.MeshBasicMaterial({ color: c.globe })));

  // Dots on a Fibonacci lattice: even coverage with no poles and no map data.
  const spots = new Float32Array(cfg.dotCount * 3);
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < cfg.dotCount; i++) {
    const y = 1 - 2 * (i + 0.5) / cfg.dotCount, r = Math.sqrt(1 - y * y), a = i * golden;
    spots.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
  }
  const dotGeometry = new THREE.BufferGeometry();
  dotGeometry.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const dot = dotTexture();
  const dotMaterial = new THREE.PointsMaterial({ color: c.dots, map: dot, alphaTest: 0.5, transparent: true, opacity: cfg.dotOpacity, depthWrite: false });
  globe.add(new THREE.Points(dotGeometry, dotMaterial));

  // Markers: a solid dot and a ring that grows and fades, both lying flat on the surface.
  const places = cfg.markers.map(onSphere);
  const discGeometry = new THREE.CircleGeometry(0.016, 20), ringGeometry = new THREE.RingGeometry(0.022, 0.03, 32);
  const discMaterial = new THREE.MeshBasicMaterial({ color: c.marker });
  const pulses = places.map(p => {
    const flat = new THREE.Quaternion().setFromUnitVectors(FRONT, p);
    const disc = new THREE.Mesh(discGeometry, discMaterial);
    disc.position.copy(p).multiplyScalar(1.006);
    disc.quaternion.copy(flat);
    const ring = new THREE.Mesh(ringGeometry, new THREE.MeshBasicMaterial({ color: c.marker, transparent: true, depthWrite: false }));
    ring.position.copy(p).multiplyScalar(1.004);
    ring.quaternion.copy(flat);
    globe.add(disc, ring);
    return ring;
  });

  // Arcs: a faint full track plus a thin tube of which only a moving window is drawn.
  const trackMaterial = new THREE.LineBasicMaterial({ color: c.arc, transparent: true, opacity: cfg.trackOpacity });
  const strokeMaterial = new THREE.MeshBasicMaterial({ color: c.arc });
  const strokes = cfg.arcs.map(([from, to]) => {
    const path = new Arc(places[from], places[to], cfg.arcLift);
    globe.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(path.getPoints(ARC_STEPS)), trackMaterial));
    const tube = new THREE.TubeGeometry(path, ARC_STEPS, cfg.arcWidth, ARC_SIDES, false);
    globe.add(new THREE.Mesh(tube, strokeMaterial));
    return tube;
  });

  // State
  let yaw = cfg.startAngle, pitch = 0, spin = 0, clock = reduced ? cfg.stillTime : 0, drag = null;

  const layout = (w, h) => {
    const halfW = HALF_H * w / h, wide = w >= 720 && w >= h;
    root.classList.toggle('is-wide', wide);
    const s = Math.min(HALF_H, halfW * (wide ? 0.62 : 1)) * cfg.fill;
    globe.scale.setScalar(s);
    globe.position.set(wide ? halfW * 0.3 : 0, wide ? 0 : -0.55, 0);
    // Point size is not scaled by the group, and three measures it for a 90 degree field of view.
    dotMaterial.size = cfg.dotSize * s / TAN;
  };
  const update = dt => {
    if (!drag) {
      if (Math.abs(spin) > 0.0005) { yaw += spin * dt * 60; spin *= 0.94; } // inertia after a drag
      else yaw += cfg.spinSpeed * dt;
    }
    globe.rotation.set(cfg.tilt + pitch, yaw, 0);
    pulses.forEach((ring, i) => {
      const p = (clock * cfg.pulseSpeed + i * 0.23) % 1;
      ring.scale.setScalar(1 + p * 2.4);
      ring.material.opacity = (1 - p) * 0.9;
    });
    // Each tube segment owns ARC_SIDES * 6 indexes, in order along the path: draw only [tail, head].
    strokes.forEach((tube, i) => {
      const head = (clock * cfg.arcSpeed + i * 0.37) % 1 * (1 + cfg.arcTail);
      const first = Math.floor(Math.max(0, head - cfg.arcTail) * ARC_STEPS);
      const end = Math.ceil(Math.min(1, head) * ARC_STEPS);
      tube.setDrawRange(first * ARC_SIDES * 6, Math.max(0, end - first) * ARC_SIDES * 6);
    });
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
      if (!drag.touch) pitch = clamp(pitch + dy * cfg.dragSpeed, -0.7, 0.7); // on touch, the vertical gesture scrolls the page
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
      for (const m of [].concat(o.material ?? [])) m.dispose();
    });
    dot.dispose();
    renderer.dispose();
    canvas.removeAttribute('tabindex');
    root.classList.remove('is-live', 'is-still', 'is-wide', 'is-dragging');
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
