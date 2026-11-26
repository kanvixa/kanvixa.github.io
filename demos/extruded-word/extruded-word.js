// Extruded word: one giant 3D word standing behind an HTML title, with a soft real shadow
// on an invisible wall and a light parallax toward the pointer.
// Usage: const stop = mount(rootElement, { word: 'HUB' });  ...  stop();  (or dispose() for all instances)
// The root needs a <canvas> inside and, optionally, a hidden element with [data-fallback].
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import antonGlyphs from './nome_fonte.js';

export const CONFIG = {
  word: 'RISE',              // every character must exist in `font` (see below)
  font: antonGlyphs,         // three.js typeface JSON. The bundled file has only: R U A N S I Q E H B and space
  colors: {
    face: '#efe8d2',         // front of the letters
    side: '#b5532a',         // extruded walls
    shadow: '#1d231c',
  },
  shadowOpacity: 0.3,
  depth: 0.3,                // extrusion, as a fraction of the font size
  widthFraction: 0.86,       // share of the stage width the word may take
  maxHeightFraction: 0.42,   // share of the stage height the word may take
  lift: 0.34,                // vertical position: 0 = centered, 1 = top edge
  baseTurn: [0.12, 0.3],     // resting rotation [x, y] in rad: shows the top and one flank
  parallax: 0.16,            // extra turn at the stage edge, rad (mouse only)
  sway: 0.05,                // idle swing, rad; 0 = none
  swaySpeed: 0.5,            // rad/s of the swing cycle
  wallGap: 0.55,             // distance from the back of the letters to the shadow wall, scene units
  maxPixelRatio: 2,
  reducedMotion: null,       // null = follow the OS setting; true / false = force
  forceFallback: false,      // true = behave as if WebGL were missing
};

// The visible height of the stage is 2 * HALF_H (5.36 scene units).
const FOV = 30, DIST = 10, HALF_H = Math.tan(FOV * Math.PI / 360) * DIST;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const live = new Set();
/** Tears down every mounted instance. */
export function dispose() { for (const off of [...live]) off(); }

/** Builds the scene inside `root` and returns a teardown function. */
export function mount(root, options = {}) {
  const cfg = { ...CONFIG, ...options, colors: { ...CONFIG.colors, ...options.colors } };
  const missing = [...new Set(cfg.word)].filter(ch => !cfg.font.glyphs[ch]);
  if (missing.length) {
    throw new Error(`extruded-word: the font has no glyph for "${missing.join('')}". Available: ${Object.keys(cfg.font.glyphs).join(' ')}`);
  }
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
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 60);
  camera.position.z = DIST;

  // One ambient and one directional light. On the front face they add up to pi
  // (2.0 + 1.4 x 0.81), so `face` renders as the exact color and the walls come out darker.
  scene.add(new THREE.AmbientLight(0xffffff, 2.0));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4);
  sun.position.set(-3, 5, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 5, bottom: -5, near: 1, far: 30 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 4;
  scene.add(sun);

  // The word: one extruded geometry, centered on its own box. Group 0 = faces, group 1 = walls.
  const geometry = new TextGeometry(cfg.word, { font: new FontLoader().parse(cfg.font), size: 1, depth: cfg.depth, curveSegments: 8 });
  geometry.center();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const letters = new THREE.Mesh(geometry, [
    new THREE.MeshLambertMaterial({ color: cfg.colors.face }),
    new THREE.MeshLambertMaterial({ color: cfg.colors.side }),
  ]);
  letters.castShadow = true;
  const word = new THREE.Group();
  word.add(letters);
  scene.add(word);

  // Invisible wall that only shows the shadow; the page background stays CSS.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ color: cfg.colors.shadow, opacity: cfg.shadowOpacity }));
  wall.receiveShadow = true;
  scene.add(wall);

  let turnX = 0, turnY = 0, clock = 0;
  const pointer = { x: 0, y: 0 };

  const layout = (w, h) => {
    const s = Math.min(2 * HALF_H * (w / h) * cfg.widthFraction / size.x, 2 * HALF_H * cfg.maxHeightFraction / size.y);
    word.scale.setScalar(s);
    word.position.y = HALF_H * cfg.lift;
    wall.position.z = -(size.z * s / 2 + cfg.wallGap);
  };
  const update = dt => {
    const k = Math.min(1, dt * 5);
    turnX += (pointer.y - turnX) * k;
    turnY += (pointer.x - turnY) * k;
    const sway = Math.sin(clock * cfg.swaySpeed) * cfg.sway;
    word.rotation.set(cfg.baseTurn[0] + turnX * cfg.parallax * 0.5, cfg.baseTurn[1] + turnY * cfg.parallax + sway, 0);
    word.position.x = turnY * cfg.parallax * 0.6;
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
      o.shadow?.dispose();
    });
    renderer.dispose();
    root.classList.remove('is-live', 'is-still');
    live.delete(off);
  };
  live.add(off);
  return off;
}
