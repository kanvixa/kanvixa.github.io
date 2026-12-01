/* Kestrin E-GT · 3D car showcase.
   Loads a glTF car (Draco geometry, KTX2 textures), lights it with a generated studio environment and lets the visitor
   turn it, change the paint through the model's own material variants, open the doors and switch the lights.
   The poster image stays when WebGL, the CDN or the model is unavailable. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-coupe]';
const MODEL_URL = new URL('./model/CarConcept.gltf', import.meta.url).href;
const DECODERS = 'https://cdn.jsdelivr.net/npm/three@0.185.0/examples/jsm/libs/'; // draco/gltf/ and basis/ live under it
const PAINTS = { carmine: 'Carmine Candy', pearl: 'Pearly Swirly', graphite: 'Torched Graphite' }; // control value -> variant name in the model
const DOORS = { left: 'BodyDoorLColor1', right: 'BodyDoorRColor1' };   // node names in the model
const DOOR_ANGLE = 1.05;              // radians a door swings open
const DOOR_AXIS = 'z';                // the model is authored Z-up; doors hinge on their local up axis
const LIGHT_MATERIALS = ['Headlight', 'Brakelight', 'Signallight'];
const LIGHTS_OFF = 0.03;              // share of the emissive strength kept when the lights are off
const HIDE_NODES = ['License Plate']; // the plate carried a logo texture; the blank plate is hidden
const CAR_LENGTH = 4.6;               // scene units the car is scaled to
const VIEWS = {                       // yaw and pitch in radians, distance in car lengths
  front: { yaw: 0.62, pitch: 0.16, dist: 1.95 },
  side: { yaw: Math.PI / 2, pitch: 0.08, dist: 1.9 },
  rear: { yaw: Math.PI - 0.62, pitch: 0.2, dist: 2 },
  top: { yaw: 0.35, pitch: 1.12, dist: 2.7 },
};
const START_VIEW = 'front';
const PITCH_MIN = 0.02;
const PITCH_MAX = 1.25;
const DRAG_SPEED = 0.006;             // radians per pixel
const KEY_STEP = 0.22;
const FOLLOW = 0.085;                 // share of the remaining angle covered per 60 Hz frame
const SPIN_SPEED = 0.12;              // turntable, radians per second
const SPIN_RESUME_MS = 2500;          // the turntable waits this long after a drag
const TARGET_HEIGHT = 0.42;           // camera looks at this height above the floor, in scene units
const FOV = 32;
const EXPOSURE = 1.05;
const ENV_INTENSITY = 1.15;
const MAX_DPR = 2;
const NARROW = 760;                   // below this width the car sits higher and the camera pulls back
const FALLBACK_PARAM = 'fallback';    // ?fallback=1 forces the poster

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const isReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function hasWebGL2() {
  try { return 'WebGL2RenderingContext' in window && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  r.addColorStop(0, 'rgba(0,0,0,.95)'); r.addColorStop(0.5, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function mountCoupe(root) {
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const viewer = $('[data-viewer]'), canvas = $('[data-canvas]'), status = $('[data-status]'), progress = $('[data-progress]'), loaderText = $('[data-loader-text]');
  const off = [];
  const on = (el, type, fn, opts) => { el.addEventListener(type, fn, opts); off.push(() => el.removeEventListener(type, fn, opts)); };
  const say = text => { status.textContent = text; };

  const fallback = () => { root.classList.add('is-fallback'); loaderText.textContent = T('3D view unavailable on this device'); say(loaderText.textContent); viewer.removeAttribute('tabindex'); };
  if (new URLSearchParams(location.search).has(FALLBACK_PARAM) || !hasWebGL2()) { fallback(); return () => {}; }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.03).texture;
  scene.environmentIntensity = ENV_INTENSITY;
  room.dispose?.(); pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 7, 5); scene.add(key);

  const shadowMap = shadowTexture();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: shadowMap, transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005; shadow.scale.set(CAR_LENGTH * 0.7, CAR_LENGTH * 1.3, 1); shadow.renderOrder = -1;
  scene.add(shadow);

  const state = { yaw: VIEWS[START_VIEW].yaw - 0.9, pitch: 0.5, dist: 2.8, to: { ...VIEWS[START_VIEW] }, doors: 0, doorsTo: 0, spin: true, lights: true, lastDrag: -1e9 };
  let car = null, parser = null, variants = [], doorNodes = [], lightMats = [], raf = 0, running = false, visible = true, last = 0, disposed = false, lost = false, paintSeq = 0, bandMid = 0;
  const target = new THREE.Vector3(0, TARGET_HEIGHT, 0), reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');

  // The bar counts files (scene, geometry, textures), since the scene file alone is a small part of the download.
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_, loaded, total) => progress.style.setProperty('--p', clamp(loaded / total, 0.04, 1).toFixed(3));
  const draco = new DRACOLoader(manager).setDecoderPath(DECODERS + 'draco/gltf/');
  const ktx2 = new KTX2Loader(manager).setTranscoderPath(DECODERS + 'basis/').detectSupport(renderer);
  const loader = new GLTFLoader(manager).setDRACOLoader(draco).setKTX2Loader(ktx2);

  /* The model lists its paints with KHR_materials_variants. GLTFLoader keeps the mappings on each mesh; this swaps the materials. */
  async function setPaint(key) {
    const index = variants.findIndex(v => v.name === PAINTS[key]);
    if (!car || index < 0) return false;
    const id = ++paintSeq, jobs = [];
    car.traverse(o => {
      const ext = o.isMesh && o.userData.gltfExtensions?.KHR_materials_variants;
      if (!ext) return;
      o.userData.baseMaterial ??= o.material;
      const map = ext.mappings.find(m => m.variants.includes(index));
      if (!map) { o.material = o.userData.baseMaterial; return; }
      jobs.push(parser.getDependency('material', map.material).then(mat => { if (id !== paintSeq) return; o.material = mat; parser.assignFinalMaterial(o); }));
    });
    await Promise.all(jobs);
    if (id !== paintSeq) return false;
    root.dataset.paint = key;
    return true;
  }

  function setLights(onNow) {
    state.lights = onNow;
    lightMats.forEach(m => { m.emissiveIntensity = m.userData.fullEmissive * (onNow ? 1 : LIGHTS_OFF); });
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const reduced = reducedQuery.matches, k = reduced ? 1 : 1 - Math.pow(1 - FOLLOW, dt * 60);
    if (state.spin && !reduced && now - state.lastDrag > SPIN_RESUME_MS) state.to.yaw += SPIN_SPEED * dt;
    state.yaw += (state.to.yaw - state.yaw) * k;
    state.pitch += (state.to.pitch - state.pitch) * k;
    state.dist += (state.to.dist - state.dist) * k;
    state.doors += (state.doorsTo - state.doors) * k;
    doorNodes.forEach(d => { d.node.rotation[DOOR_AXIS] = d.rest + d.sign * DOOR_ANGLE * state.doors; });

    const narrow = viewer.clientWidth < NARROW, tall = camera.aspect < 1 ? 1 / camera.aspect : 1;
    const dist = state.dist * CAR_LENGTH * (narrow ? 0.7 + 0.66 * tall : 1);
    const cp = Math.cos(state.pitch);
    camera.position.set(Math.sin(state.yaw) * cp * dist, TARGET_HEIGHT + Math.sin(state.pitch) * dist, Math.cos(state.yaw) * cp * dist);
    camera.lookAt(target);
    // Shift the picture inside the frame: right of the copy on wide screens; on narrow ones, into the free band between the copy and the controls.
    const w = viewer.clientWidth, h = viewer.clientHeight;
    camera.setViewOffset(w, h, narrow ? 0 : -w * 0.1, narrow ? h / 2 - bandMid : -h * 0.08, w, h);
    renderer.render(scene, camera);
  }
  const start = () => { if (!running && !lost && visible && !document.hidden && car) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };

  function resize() {
    const w = viewer.clientWidth, h = viewer.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const top = root.querySelector('.copy').getBoundingClientRect().bottom, bottom = root.querySelector('.panel').getBoundingClientRect().top, y = viewer.getBoundingClientRect().top;
    bandMid = (top + bottom) / 2 - y + (bottom - top) * 0.06;
  }

  function setView(name, announce = true) {
    const v = VIEWS[name]; if (!v) return;
    // Take the short way round from the current angle.
    const turns = Math.round((state.to.yaw - v.yaw) / (Math.PI * 2));
    state.to = { yaw: v.yaw + turns * Math.PI * 2, pitch: v.pitch, dist: v.dist };
    $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name));
    if (announce) say(T('View: {name}').replace('{name}', T(name.charAt(0).toUpperCase() + name.slice(1))));
  }
  const freeView = () => $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', 'false'));

  /* ---------- Controls ---------- */
  let drag = null;
  on(viewer, 'pointerdown', e => { if (e.button) return; drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; viewer.setPointerCapture(e.pointerId); });
  on(viewer, 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (e.pointerType === 'touch' && Math.abs(dy) > Math.abs(dx) * 1.4) return; // let a vertical swipe scroll the page
    state.to.yaw -= dx * DRAG_SPEED;
    state.to.pitch = clamp(state.to.pitch + dy * DRAG_SPEED, PITCH_MIN, PITCH_MAX);
    drag.x = e.clientX; drag.y = e.clientY; state.lastDrag = performance.now(); freeView();
  });
  const release = e => { if (drag && e.pointerId === drag.id) drag = null; };
  on(viewer, 'pointerup', release); on(viewer, 'pointercancel', release);
  on(viewer, 'keydown', e => {
    const move = { ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP / 2], ArrowDown: [0, -KEY_STEP / 2] }[e.key];
    if (e.key === 'Home') { setView(START_VIEW); e.preventDefault(); return; }
    if (!move) return;
    e.preventDefault();
    state.to.yaw += move[0]; state.to.pitch = clamp(state.to.pitch + move[1], PITCH_MIN, PITCH_MAX);
    state.lastDrag = performance.now(); freeView();
  });
  $$('[data-view]').forEach(b => on(b, 'click', () => { state.lastDrag = performance.now(); setView(b.dataset.view); }));
  $$('input[name="paint"]').forEach(i => on(i, 'change', () => setPaint(i.value).then(done => done && say(T('Paint: {name}').replace('{name}', T(i.nextElementSibling.nextElementSibling.textContent))))));
  $$('[data-toggle]').forEach(b => on(b, 'click', () => {
    const onNow = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', onNow);
    if (b.dataset.toggle === 'doors') { state.doorsTo = onNow ? 1 : 0; say(T(onNow ? 'Doors open' : 'Doors closed')); }
    if (b.dataset.toggle === 'lights') { setLights(onNow); say(T(onNow ? 'Lights on' : 'Lights off')); }
    if (b.dataset.toggle === 'spin') { state.spin = onNow; state.lastDrag = -1e9; say(T(onNow ? 'Turntable on' : 'Turntable off')); }
  }));

  on(document, 'visibilitychange', () => (document.hidden ? stop() : start()));
  let io = null, ro = null;
  if ('IntersectionObserver' in window) { io = new IntersectionObserver(list => { visible = list.at(-1).isIntersecting; visible ? start() : stop(); }, { rootMargin: '80px' }); io.observe(viewer); }
  if ('ResizeObserver' in window) { ro = new ResizeObserver(resize); ro.observe(viewer); } else on(window, 'resize', resize);
  on(canvas, 'webglcontextlost', () => { lost = true; stop(); fallback(); root.classList.remove('is-ready'); });
  resize();

  /* ---------- Model ---------- */
  loader.load(MODEL_URL, gltf => ready(gltf).catch(() => fallback()), undefined, () => fallback());

  async function ready(gltf) {
    if (disposed) return;
    parser = gltf.parser;
    variants = parser.json.extensions?.KHR_materials_variants?.variants || [];
    car = gltf.scene;
    HIDE_NODES.forEach(n => { const o = car.getObjectByName(n.replace(/ /g, '_')) || car.getObjectByName(n); if (o) o.visible = false; });

    // Stand the car on the floor, centred, nose toward +Z, scaled to CAR_LENGTH. The source is Z-up with the nose toward -Y.
    const holder = new THREE.Group(); holder.add(car); holder.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(holder), size = box.getSize(new THREE.Vector3());
    holder.scale.setScalar(CAR_LENGTH / Math.max(size.x, size.z));
    holder.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(holder);
    const centre = box.getCenter(new THREE.Vector3());
    holder.position.set(-centre.x, -box.min.y, -centre.z);
    scene.add(holder);

    doorNodes = Object.entries(DOORS).map(([side, name]) => { const node = car.getObjectByName(name); return node && { node, rest: node.rotation[DOOR_AXIS], sign: side === 'left' ? -1 : 1 }; }).filter(Boolean);
    const seen = new Set();
    car.traverse(o => { if (o.isMesh && LIGHT_MATERIALS.includes(o.material.name) && !seen.has(o.material)) { seen.add(o.material); o.material.userData.fullEmissive = o.material.emissiveIntensity; } });
    lightMats = [...seen];

    await setPaint($('input[name="paint"]:checked').value);
    await renderer.compileAsync(scene, camera);
    if (disposed) return;
    root.classList.add('is-ready');
    if (isReduced()) { Object.assign(state, VIEWS[START_VIEW]); const spin = $('[data-toggle="spin"]'); state.spin = false; spin.setAttribute('aria-pressed', 'false'); }
    start();
  }

  function destroy() {
    if (disposed) return;
    disposed = true; stop(); off.forEach(fn => fn()); io?.disconnect(); ro?.disconnect();
    scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material, o.userData.baseMaterial || []).forEach(m => { Object.values(m).forEach(v => v?.isTexture && v.dispose()); m.dispose(); }); } });
    scene.environment?.dispose(); shadowMap.dispose(); draco.dispose(); ktx2.dispose(); renderer.dispose();
  }
  on(window, 'pagehide', destroy);
  return destroy;
}

const root = document.querySelector(ROOT_SELECTOR);
if (root) mountCoupe(root);
