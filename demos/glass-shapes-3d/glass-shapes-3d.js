// Floating Glass Shapes
// Five MeshPhysicalMaterial shapes float in front of a plane that carries the gradient and the headline as one
// canvas texture, so the transmission pass refracts the words. The headline is copied word by word from the
// laid-out h1, so the live scene lines up exactly with the CSS version. Without WebGL the CSS version stays.

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-glass-shapes]';
const FALLBACK_PARAM = 'fallback';          // ?fallback=1 forces the static CSS version
const THREE_MODULE = 'three';
const ENVIRONMENT_MODULE = 'three/addons/environments/RoomEnvironment.js';

const CAMERA_FOV = 35;
const CAMERA_Z = 9;
const MAX_DPR = 2;
const MAX_TEXTURE_SIDE = 2560;              // longest side of the backdrop texture, in device pixels
const MAX_FRAME_DT = 0.05;
const FONT_TIMEOUT_MS = 1500;

const GLASS = {
  ior: 1.5,
  thickness: 1.4,
  dispersion: 0.4,
  roughness: 0.05,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  attenuationDistance: 3,
  environmentIntensity: 0.9,
};
const KEY_LIGHT = 1.6;

const POINTER_LEAN = 0.42;                  // radians of tilt at the edge of the scene
const POINTER_SHIFT = 0.2;                  // world units of drift toward the pointer
const POINTER_EASE = 5;
const DRIFT_AMPLITUDE = 0.12;
const DRIFT_SPEED = 0.6;
const IDLE_SPIN = 0.16;                     // radians per second while motion plays
const SPIN_IMPULSE = 14;                    // radians per second added by a click
const SPIN_MAX = 30;
const SPIN_DAMPING = 1.4;
const SPIN_REST = 0.02;
const POP_KICK = 2.4;
const POP_STIFFNESS = 170;
const POP_DAMPING = 13;
const HOVER_SCALE = 1.06;
const HOVER_EASE = 12;
const DRAG_TOLERANCE = 6;                   // px a press may travel and still count as a click
const REDUCED_TURN = Math.PI / 2;
const REDUCED_TURN_MS = 450;
const PRESET_FADE_MS = 900;                 // --gs-preset-fade in the stylesheet
const WIPE_SOFTNESS = 0.35;

const TALL_STAGE = 1.25;                    // stage width / height below this uses the tall layout
const UNIT_HEIGHT_RATIO = 1.45;

const ASCENT_SHARE = 0.8;                   // baseline position in a text box when the browser has no font metrics
const GRID_STEP = 56;                       // --gs-grid-step in the stylesheet
const GRID_ALPHA = 0.08;                    // --gs-grid-alpha in the stylesheet
const GRAIN_SIZE = 128;
const GRAIN_ALPHA = 0.06;
const BLOBS = [                             // mirrors the radial gradients of .gs__backdrop
  { color: 'c1', x: 0.16, y: 0.2, r: 0.62 },
  { color: 'c2', x: 0.9, y: 0.12, r: 0.46 },
  { color: 'c3', x: 0.78, y: 1.02, r: 0.55 },
];

// size: radius as a share of the stage unit. wide / tall: anchor in stage half-extents, y up.
// The two large shapes overlap only the corners of the headline, so it stays legible while it bends.
const SHAPES = [
  { id: 'torus', kind: 'torus', size: 0.19, z: 1.6, wide: [-0.72, 0.5], tall: [-0.42, 0.6], tint: '#ddd6fe', tilt: [1.1, 0.3, 0.2], phase: 0 },
  { id: 'capsule', kind: 'capsule', size: 0.18, z: 2.0, wide: [0.72, -0.4], tall: [0.62, -0.42], tint: '#fde68a', tilt: [0.2, 0.4, 0.75], phase: 1.7 },
  { id: 'icosahedron', kind: 'icosahedron', size: 0.13, z: 2.3, wide: [0.04, -0.66], tall: [-0.32, -0.62], tint: '#a7f3d0', tilt: [0.4, 0.6, 0], phase: 3.1 },
  { id: 'torus-small', kind: 'torus', size: 0.075, z: 1.2, wide: [0.32, 0.74], tall: [0.62, 0.78], tint: '#fef3c7', tilt: [0.5, 1.2, 0], phase: 4.2 },
  { id: 'icosahedron-small', kind: 'icosahedron', size: 0.06, z: 1.4, wide: [-0.22, 0.7], tall: [0.18, -0.88], tint: '#f5f3ff', tilt: [0.9, 0.2, 0.4], phase: 5.3 },
];

const CHIP_TEXT = { loading: 'Warming up…', webgl: 'Live WebGL', fallback: 'Static preview' };

/* ---------- Shaders: two backdrop textures and a diagonal wipe between them ---------- */
const BACKDROP_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const BACKDROP_FRAGMENT = `
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform float uMix;
uniform float uSoft;
varying vec2 vUv;
void main() {
  float edge = vUv.x * 0.65 + (1.0 - vUv.y) * 0.35;
  float m = smoothstep(edge, edge + uSoft, uMix * (1.0 + uSoft));
  gl_FragColor = mix(texture2D(uFrom, vUv), texture2D(uTo, vUv), m);
  #include <colorspace_fragment>
}`;

const t = text => (typeof window.kxT === 'function' ? window.kxT(text) : text);
const clamp = (value, min = -1, max = 1) => Math.min(max, Math.max(min, value));

/* ---------- Page wiring: presets, pause, spin buttons, mode switch ---------- */
async function start(root) {
  const ui = {
    canvas: root.querySelector('[data-gs-canvas]'),
    stage: root.querySelector('[data-gs-stage]'),
    title: root.querySelector('[data-gs-title]'),
    chip: root.querySelector('[data-gs-chip]'),
    pause: root.querySelector('[data-gs-pause]'),
    pauseText: root.querySelector('[data-gs-pause-text]'),
    readouts: root.querySelectorAll('[data-gs-readout]'),
    presets: root.querySelectorAll('[data-gs-preset]'),
    spinButtons: root.querySelectorAll('[data-gs-spin]'),
    needsWebgl: root.querySelectorAll('[data-needs-webgl]'),
  };
  const reduceQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  let motion = !reduceQuery.matches;
  let glass = null;

  const setMode = mode => {
    root.dataset.mode = mode;
    ui.chip.textContent = t(CHIP_TEXT[mode]);
    // While the scene loads, its controls are visible but dimmed and out of the tab order.
    ui.needsWebgl.forEach(el => el.toggleAttribute('inert', mode === 'loading'));
    if (mode === 'webgl') ui.canvas.removeAttribute('aria-hidden');
    else ui.canvas.setAttribute('aria-hidden', 'true');
  };
  const syncPause = () => {
    ui.pause.dataset.state = motion ? 'playing' : 'paused';
    ui.pauseText.textContent = t(motion ? 'Pause motion' : 'Play motion');
  };

  ui.readouts.forEach(el => { el.textContent = GLASS[el.dataset.gsReadout].toFixed(2); });
  const checked = [...ui.presets].find(input => input.checked);
  if (checked) root.dataset.preset = checked.value;

  ui.presets.forEach(input => input.addEventListener('change', () => {
    if (!input.checked) return;
    root.dataset.preset = input.value;
    glass?.setPreset();
  }));
  ui.pause.addEventListener('click', () => {
    motion = !motion;
    syncPause();
    glass?.setMotion(motion);
  });
  ui.spinButtons.forEach(button => button.addEventListener('click', () => glass?.spinById(button.dataset.gsSpin)));
  const onReduceChange = () => {
    if (!reduceQuery.matches) return;
    motion = false;
    syncPause();
    glass?.setMotion(false);
  };
  if (typeof reduceQuery.addEventListener === 'function') reduceQuery.addEventListener('change', onReduceChange);
  syncPause();

  if (new URLSearchParams(location.search).has(FALLBACK_PARAM) || !supportsWebGL2()) {
    setMode('fallback');
    return;
  }
  setMode('loading');
  try {
    const [THREE, environmentModule] = await Promise.all([
      import(THREE_MODULE),
      import(ENVIRONMENT_MODULE),
      waitForFont(ui.title),
    ]);
    glass = await createGlass({
      THREE,
      RoomEnvironment: environmentModule.RoomEnvironment,
      root,
      ui,
      reduceQuery,
      onLost: () => { glass?.destroy(); glass = null; setMode('fallback'); },
    });
    glass.setMotion(motion);
    setMode('webgl');
  } catch {
    glass?.destroy();
    glass = null;
    setMode('fallback');
  }
  addEventListener('pagehide', event => { if (!event.persisted) glass?.destroy(); });
}

function supportsWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function titleFont(title, size) {
  const style = getComputedStyle(title);
  return `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
}

function waitForFont(title) {
  if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
  const loading = document.fonts.load(titleFont(title, 100)).catch(() => {});
  return Promise.race([loading, new Promise(resolve => setTimeout(resolve, FONT_TIMEOUT_MS))]);
}

// Reads where the browser placed each word of the h1, relative to the root, plus the font it used.
function measureHeadline(title, box) {
  const style = getComputedStyle(title);
  const size = parseFloat(style.fontSize) || 0;
  const words = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  for (let node; (node = walker.nextNode());) {
    for (const match of node.nodeValue.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      if (rect.width && rect.height) words.push({ text: match[0], x: rect.left - box.left, y: rect.top - box.top, h: rect.height });
    }
  }
  return { font: titleFont(title, size), tracking: parseFloat(style.letterSpacing) || 0, words };
}

/* ---------- The WebGL scene ---------- */
async function createGlass({ THREE, RoomEnvironment, root, ui, reduceQuery, onLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x111827, 1);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 50);
  camera.position.z = CAMERA_Z;
  const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04).texture;
  room.dispose?.();
  pmrem.dispose();
  scene.environment = environment;
  scene.environmentIntensity = GLASS.environmentIntensity;

  const keyLight = new THREE.DirectionalLight(0xffffff, KEY_LIGHT);
  keyLight.position.set(3, 5, 6);
  scene.add(keyLight);

  // Backdrop: one opaque plane filling the view at z = 0, so the transmission pass sees the headline.
  const canvases = [document.createElement('canvas'), document.createElement('canvas')];
  const textures = [null, null];
  const uniforms = { uFrom: { value: null }, uTo: { value: null }, uMix: { value: 0 }, uSoft: { value: WIPE_SOFTNESS } };
  const backdropMaterial = new THREE.ShaderMaterial({ uniforms, vertexShader: BACKDROP_VERTEX, fragmentShader: BACKDROP_FRAGMENT, depthWrite: false });
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backdropMaterial);
  backdrop.renderOrder = -1;
  scene.add(backdrop);

  const geometries = new Map();
  const shapes = SHAPES.map(def => {
    if (!geometries.has(def.kind)) geometries.set(def.kind, makeGeometry(THREE, def.kind));
    const material = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: GLASS.roughness,
      transmission: 1,
      thickness: GLASS.thickness,
      ior: GLASS.ior,
      dispersion: GLASS.dispersion,
      clearcoat: GLASS.clearcoat,
      clearcoatRoughness: GLASS.clearcoatRoughness,
      attenuationColor: new THREE.Color(def.tint),
      attenuationDistance: GLASS.attenuationDistance,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometries.get(def.kind), material);
    const shape = {
      def,
      mesh,
      base: new THREE.Vector3(),
      scale: 1,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(...def.tilt)),
      idleAxis: new THREE.Vector3(Math.sin(def.phase) * 0.6, 1, Math.cos(def.phase) * 0.4).normalize(),
      spin: new THREE.Vector3(),
      turn: null,
      pop: 0,
      popV: 0,
      hover: 1,
      hoverTarget: 1,
      flip: 1,
    };
    mesh.userData.shape = shape;
    scene.add(mesh);
    return shape;
  });
  const meshes = shapes.map(shape => shape.mesh);

  const view = { w: 1, h: 1, stage: { x: 0, y: 0, w: 1, h: 1 }, headline: { font: '', tracking: 0, words: [] } };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const axis = new THREE.Vector3();
  const stepQ = new THREE.Quaternion();
  const turnQ = new THREE.Quaternion();
  const leanQ = new THREE.Quaternion();
  const leanEuler = new THREE.Euler();
  const listeners = new AbortController();
  const on = (target, type, handler) => target.addEventListener(type, handler, { signal: listeners.signal });

  let palette = null;
  let active = 0;
  let fade = null;
  let motion = true;
  let time = 0;
  let raf = 0;
  let last = 0;
  let relayoutFrame = 0;
  let inView = true;
  let alive = true;
  let hovered = null;
  let downAt = null;

  const rotate = (q, rotationAxis, angle) => { stepQ.setFromAxisAngle(rotationAxis, angle); q.premultiply(stepQ).normalize(); };
  const halfExtents = z => { const h = tanHalfFov * (CAMERA_Z - z); return { w: h * camera.aspect, h }; };

  function layout() {
    const box = root.getBoundingClientRect();
    const stageBox = ui.stage.getBoundingClientRect();
    view.w = Math.max(1, box.width);
    view.h = Math.max(1, box.height);
    view.stage = { x: stageBox.left - box.left, y: stageBox.top - box.top, w: Math.max(1, stageBox.width), h: Math.max(1, stageBox.height) };
    view.headline = measureHeadline(ui.title, box);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
    renderer.setSize(view.w, view.h, false);
    camera.aspect = view.w / view.h;
    camera.updateProjectionMatrix();

    const plane = halfExtents(0);
    backdrop.scale.set(plane.w * 2, plane.h * 2, 1);

    const tall = view.stage.w / view.stage.h < TALL_STAGE;
    const unit = Math.min(view.stage.w, view.stage.h * UNIT_HEIGHT_RATIO);
    for (const shape of shapes) {
      const [ax, ay] = tall ? shape.def.tall : shape.def.wide;
      const px = view.stage.x + view.stage.w * (0.5 + ax / 2);
      const py = view.stage.y + view.stage.h * (0.5 - ay / 2);
      const half = halfExtents(shape.def.z);
      shape.base.set((px / view.w * 2 - 1) * half.w, (1 - py / view.h * 2) * half.h, shape.def.z);
      shape.scale = unit * shape.def.size * (2 * half.h / view.h); // pixels to world units at the shape's depth
    }
  }

  function paint(index) {
    const canvas = canvases[index];
    const k = Math.min(Math.min(window.devicePixelRatio || 1, MAX_DPR), MAX_TEXTURE_SIDE / Math.max(view.w, view.h));
    const width = Math.max(1, Math.round(view.w * k));
    const height = Math.max(1, Math.round(view.h * k));
    const resized = canvas.width !== width || canvas.height !== height;
    if (resized) { canvas.width = width; canvas.height = height; }
    const ctx = canvas.getContext('2d');
    if (ctx) drawBackdrop(ctx, width / view.w, view, palette);
    // A texture cannot change size after upload, so a resized canvas gets a fresh one.
    if (resized || !textures[index]) {
      textures[index]?.dispose();
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      textures[index] = texture;
    } else {
      textures[index].needsUpdate = true;
    }
    return textures[index];
  }

  function finishFade() {
    if (!fade) return;
    active = fade.next;
    fade = null;
    uniforms.uFrom.value = uniforms.uTo.value = textures[active];
    uniforms.uMix.value = 0;
  }

  function setPreset() {
    palette = readPalette(root);
    finishFade();
    if (reduceQuery.matches) {
      uniforms.uFrom.value = uniforms.uTo.value = paint(active);
      wake();
      return;
    }
    const next = 1 - active;
    uniforms.uFrom.value = textures[active];
    uniforms.uTo.value = paint(next);
    uniforms.uMix.value = 0;
    fade = { start: performance.now(), next };
    wake();
  }

  function relayout() {
    relayoutFrame = 0;
    if (!alive) return;
    layout();
    finishFade();
    uniforms.uFrom.value = uniforms.uTo.value = paint(active);
    wake();
  }
  function requestRelayout() {
    if (!relayoutFrame) relayoutFrame = requestAnimationFrame(relayout);
  }

  function update(dt, now) {
    let busy = motion;
    if (motion) time += dt;

    const targetX = motion ? pointer.tx : 0;
    const targetY = motion ? pointer.ty : 0;
    const follow = 1 - Math.exp(-POINTER_EASE * dt);
    pointer.x += (targetX - pointer.x) * follow;
    pointer.y += (targetY - pointer.y) * follow;
    if (Math.abs(targetX - pointer.x) + Math.abs(targetY - pointer.y) > 1e-3) busy = true;
    leanEuler.set(-pointer.y * POINTER_LEAN, pointer.x * POINTER_LEAN, 0);
    leanQ.setFromEuler(leanEuler);

    const hoverFollow = 1 - Math.exp(-HOVER_EASE * dt);
    for (const shape of shapes) {
      const depth = shape.def.z / 2;
      const phase = shape.def.phase;
      shape.mesh.position.set(
        shape.base.x + Math.cos(time * DRIFT_SPEED * 0.7 + phase) * DRIFT_AMPLITUDE * 0.5 + pointer.x * POINTER_SHIFT * depth,
        shape.base.y + Math.sin(time * DRIFT_SPEED + phase) * DRIFT_AMPLITUDE + pointer.y * POINTER_SHIFT * depth,
        shape.base.z,
      );

      if (motion) rotate(shape.q, shape.idleAxis, IDLE_SPIN * dt);
      const speed = shape.spin.length();
      if (speed > SPIN_REST) {
        axis.copy(shape.spin).divideScalar(speed);
        rotate(shape.q, axis, speed * dt);
        shape.spin.multiplyScalar(Math.exp(-SPIN_DAMPING * dt));
        busy = true;
      } else {
        shape.spin.set(0, 0, 0);
      }
      if (shape.turn) {
        const p = clamp((now - shape.turn.start) / REDUCED_TURN_MS, 0, 1);
        turnQ.setFromAxisAngle(shape.turn.axis, REDUCED_TURN * (1 - (1 - p) ** 3));
        shape.q.copy(shape.turn.from).premultiply(turnQ);
        if (p >= 1) shape.turn = null; else busy = true;
      }

      if (Math.abs(shape.pop) > 1e-4 || Math.abs(shape.popV) > 1e-3) {
        shape.popV += (-POP_STIFFNESS * shape.pop - POP_DAMPING * shape.popV) * dt;
        shape.pop += shape.popV * dt;
        busy = true;
      } else {
        shape.pop = 0;
        shape.popV = 0;
      }
      shape.hover += (shape.hoverTarget - shape.hover) * hoverFollow;
      if (Math.abs(shape.hoverTarget - shape.hover) > 1e-3) busy = true; else shape.hover = shape.hoverTarget;

      shape.mesh.quaternion.copy(leanQ).multiply(shape.q);
      shape.mesh.scale.setScalar(shape.scale * (1 + shape.pop) * shape.hover);
    }

    if (fade) {
      const p = clamp((now - fade.start) / PRESET_FADE_MS, 0, 1);
      uniforms.uMix.value = p * p * (3 - 2 * p);
      if (p >= 1) finishFade(); else busy = true;
    }
    return busy;
  }

  // The loop only runs while something moves, the scene is on screen and the tab is visible.
  function frame(now) {
    raf = 0;
    const dt = clamp((now - last) / 1000, 0, MAX_FRAME_DT);
    last = now;
    const busy = update(dt, now);
    renderer.render(scene, camera);
    if (busy) schedule();
  }
  function schedule() {
    if (!raf && alive && inView && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf) last = performance.now();
    schedule();
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function pick(clientX, clientY) {
    const box = root.getBoundingClientRect();
    ndc.set(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2);
    raycaster.setFromCamera(ndc, camera);
    return raycaster.intersectObjects(meshes, false)[0] || null;
  }

  function setHovered(shape) {
    if (shape === hovered) return;
    if (hovered) hovered.hoverTarget = 1;
    hovered = shape;
    if (shape) shape.hoverTarget = HOVER_SCALE;
    ui.canvas.style.cursor = shape ? 'pointer' : '';
    wake();
  }

  // dx, dy: where the shape was hit, in its own radius units. A poke off-center spins it around the matching axis.
  function spin(shape, dx, dy) {
    axis.set(-dy, dx, 0);
    if (axis.lengthSq() < 0.01) axis.set(0.3, 1, 0.15);
    axis.normalize();
    if (reduceQuery.matches) {
      shape.turn = { from: shape.q.clone(), axis: axis.clone(), start: performance.now() };
    } else {
      shape.spin.addScaledVector(axis, SPIN_IMPULSE);
      if (shape.spin.length() > SPIN_MAX) shape.spin.setLength(SPIN_MAX);
      shape.popV += POP_KICK;
    }
    wake();
  }

  function spinById(id) {
    const shape = shapes.find(item => item.def.id === id);
    if (!shape) return;
    shape.flip = -shape.flip;
    spin(shape, shape.flip * 0.8, 0.25);
  }

  function setMotion(on) {
    motion = on;
    wake();
  }

  function destroy() {
    if (!alive) return;
    alive = false;
    stop();
    if (relayoutFrame) cancelAnimationFrame(relayoutFrame);
    listeners.abort();
    resizeObserver?.disconnect();
    titleObserver?.disconnect();
    intersection?.disconnect();
    geometries.forEach(geometry => geometry.dispose());
    shapes.forEach(shape => shape.mesh.material.dispose());
    backdrop.geometry.dispose();
    backdropMaterial.dispose();
    textures.forEach(texture => texture?.dispose());
    environment.dispose();
    renderer.dispose();
    ui.canvas.style.cursor = '';
  }

  // First frame: paint, compile, render, then start listening.
  palette = readPalette(root);
  layout();
  uniforms.uFrom.value = uniforms.uTo.value = paint(active);
  update(0, performance.now());
  if (typeof renderer.compileAsync === 'function') {
    try { await renderer.compileAsync(scene, camera); } catch { /* the first render compiles instead */ }
  }
  renderer.render(scene, camera);

  on(root, 'pointermove', event => {
    const box = root.getBoundingClientRect();
    pointer.tx = clamp(((event.clientX - box.left) / box.width) * 2 - 1);
    pointer.ty = clamp(1 - ((event.clientY - box.top) / box.height) * 2);
    if (event.pointerType === 'mouse') {
      setHovered(event.target === ui.canvas ? pick(event.clientX, event.clientY)?.object.userData.shape ?? null : null);
    }
    if (motion) wake();
  });
  on(root, 'pointerleave', () => {
    pointer.tx = 0;
    pointer.ty = 0;
    setHovered(null);
    wake();
  });
  on(ui.canvas, 'pointerdown', event => { downAt = { x: event.clientX, y: event.clientY }; });
  on(ui.canvas, 'click', event => {
    if (downAt && Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > DRAG_TOLERANCE) return;
    const hit = pick(event.clientX, event.clientY);
    if (!hit) return;
    const shape = hit.object.userData.shape;
    const local = hit.point.sub(shape.mesh.position).divideScalar(shape.mesh.scale.x || 1);
    spin(shape, local.x, local.y);
  });
  on(ui.canvas, 'webglcontextlost', event => { event.preventDefault(); onLost(); });
  on(document, 'visibilitychange', () => (document.hidden ? stop() : wake()));

  // The stage is watched too: it changes size when the header or the footer reflows while the root keeps its size.
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(requestRelayout) : null;
  if (resizeObserver) { resizeObserver.observe(root); resizeObserver.observe(ui.stage); }
  else on(window, 'resize', requestRelayout);

  // A translated or edited headline is repainted into the texture.
  const titleObserver = typeof MutationObserver === 'function' ? new MutationObserver(requestRelayout) : null;
  titleObserver?.observe(ui.title, { childList: true, characterData: true, subtree: true });

  const intersection = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) wake(); else stop();
    })
    : null;
  intersection?.observe(root);

  // The headline repaints once the display face arrives if it missed FONT_TIMEOUT_MS.
  document.fonts?.ready?.then(() => { if (alive) requestRelayout(); });

  return { setPreset, setMotion, spinById, destroy };
}

function makeGeometry(THREE, kind) {
  // Each geometry has an outer radius (or half length) of 1, so SHAPES[].size maps straight to screen size.
  if (kind === 'torus') return new THREE.TorusGeometry(0.68, 0.32, 40, 96);
  if (kind === 'capsule') return new THREE.CapsuleGeometry(0.42, 1.16, 12, 32);
  return new THREE.IcosahedronGeometry(1, 0);
}

/* ---------- Backdrop painting ---------- */
function drawBackdrop(ctx, k, view, palette) {
  const { w, h, headline } = view;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.fillStyle = rgba(palette.base, 1);
  ctx.fillRect(0, 0, w, h);

  const span = Math.max(w, h);
  for (const blob of BLOBS) {
    const x = blob.x * w;
    const y = blob.y * h;
    const color = palette[blob.color];
    const glow = ctx.createRadialGradient(x, y, 0, x, y, blob.r * span);
    glow.addColorStop(0, rgba(color, 1));
    glow.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  // Grid lines make the refraction readable across the whole scene, not only on the letters.
  ctx.globalAlpha = GRID_ALPHA;
  ctx.strokeStyle = rgba(palette.headline, 1);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x <= w; x += GRID_STEP) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, h); }
  for (let y = 0; y <= h; y += GRID_STEP) { ctx.moveTo(0, y + 0.5); ctx.lineTo(w, y + 0.5); }
  ctx.stroke();

  // Each word goes exactly where the browser laid it out in the h1.
  ctx.globalAlpha = 1;
  if (headline.words.length) {
    const tracking = 'letterSpacing' in ctx;
    ctx.font = headline.font;
    if (tracking) ctx.letterSpacing = `${headline.tracking}px`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = rgba(palette.headline, 1);
    const metrics = ctx.measureText('Hg');
    const ascent = metrics.fontBoundingBoxAscent;
    const descent = metrics.fontBoundingBoxDescent;
    const share = ascent > 0 && descent >= 0 ? ascent / (ascent + descent) : ASCENT_SHARE;
    for (const word of headline.words) ctx.fillText(word.text, word.x, word.y + word.h * share);
    if (tracking) ctx.letterSpacing = '0px';
  }

  const grain = grainPattern(ctx);
  if (grain) {
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = GRAIN_ALPHA;
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

let grainSource = null;
function grainPattern(ctx) {
  if (!grainSource) {
    grainSource = document.createElement('canvas');
    grainSource.width = grainSource.height = GRAIN_SIZE;
    const g = grainSource.getContext('2d');
    if (!g) return null;
    const image = g.createImageData(GRAIN_SIZE, GRAIN_SIZE);
    for (let i = 0; i < image.data.length; i += 4) {
      const v = Math.random() * 255;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = v;
      image.data[i + 3] = 255;
    }
    g.putImageData(image, 0, 0);
  }
  return ctx.createPattern(grainSource, 'repeat');
}

/* ---------- Palette: read from the swatch of the chosen preset, which never transitions ---------- */
const probe = document.createElement('canvas').getContext('2d');

function readPalette(root) {
  const swatch = root.querySelector(`[data-swatch="${root.dataset.preset}"]`) || root;
  const style = getComputedStyle(swatch);
  const read = name => toRgb(style.getPropertyValue(name).trim());
  return { base: read('--gs-base'), c1: read('--gs-c1'), c2: read('--gs-c2'), c3: read('--gs-c3'), headline: read('--gs-headline') };
}

// The canvas normalizes any CSS color to #rrggbb or rgba(), which is easy to split into channels.
function toRgb(color) {
  if (!probe) return [17, 24, 39];
  probe.fillStyle = '#111827';
  probe.fillStyle = color || '#111827';
  const value = String(probe.fillStyle);
  if (value[0] === '#') return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
  const parts = value.match(/[\d.]+/g) || ['17', '24', '39'];
  return parts.slice(0, 3).map(Number);
}

function rgba([r, g, b], alpha) {
  return `rgba(${r},${g},${b},${alpha})`;
}

/* ---------- Boot ---------- */
const stageRoot = document.querySelector(ROOT_SELECTOR);
if (stageRoot) start(stageRoot);
