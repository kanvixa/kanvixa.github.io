/* Particle Galaxy: a spiral galaxy of tens of thousands of points rendered with three.js.
   Drag to orbit, wheel or pinch to zoom, reshape the arms with the panel, and Regenerate to swirl
   the stars into a new seed. Without WebGL 2 the static SVG in the markup stays on screen. */

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-galaxy]';
const COUNT_FULL = 60000;
const COUNT_COMPACT = 36000;          // used when the window is narrower than COMPACT_BELOW
const COMPACT_BELOW = 700;
const RADIUS = 5;                     // galaxy radius in world units
const RADIUS_POWER = 1.35;            // above 1 packs more stars toward the core
const SCATTER = 0.24;                 // arm thickness as a share of the radius
const SCATTER_POWER = 2.6;            // higher keeps most stars close to the arm spine
const BULGE = 0.85;                   // extra round spread at the core
const DISK_FLATNESS = 0.42;
const DUST_RATIO = 0.14;              // share of stars spread between the arms
const DUST_SPREAD = 2.4;
const DUST_WIND = 0.4;
const DUST_GAIN = 0.45;
const HOT_STAR_RATIO = 0.025;         // share of large white stars
const CORE_WHITE = 0.1;               // radius share where colors blend toward white
const CORE_DIM = 0.5;                 // brightness of the innermost stars, so the core does not blow out
const POINT_SIZE = 30;
const REFERENCE_HEIGHT = 800;         // viewport height at which POINT_SIZE is used as is
const BRIGHTNESS = 0.62;
const TWINKLE = 0.22;
const ROTATION_SPEED = 0.06;          // radians per second
const DISK_TILT = 0.22;
const SQUEEZE = 0.72;                 // how far the swirl pulls stars toward the core
const LIFT = 2.4;                     // vertical burst during the swirl
const SWIRL_SIZE_GAIN = 0.4;          // point growth at the peak of a swirl
const SWIRL_DIM = 0.45;               // brightness drop at the peak of a swirl, so the squeezed core does not blow out
// The intro winds the arms in from a slightly larger, less wound and dimmer disk, so every frame reads as a galaxy.
const INTRO = { twist: 0.9, scale: 1.22, dim: 0.3 };
const COLORS = { core: '#FFB86C', mid: '#BD93F9', outer: '#8BE9FD', hot: '#FFFFFF' };
const PRESETS = {
  classic: { arms: 3, spin: 1.15 },
  grand: { arms: 2, spin: 1.6 },
  pinwheel: { arms: 5, spin: 0.85 },
  starburst: { arms: 8, spin: 0.3 },
};
const DEFAULT_PRESET = 'classic';
const INITIAL_SEED = 0x2f9a41;
const MORPH = {
  intro: { duration: 2200, swirl: 0, span: 0.5 },
  regenerate: { duration: 2400, swirl: 1, span: 0.5 },
  preset: { duration: 900, swirl: 0, span: 0.35 },
  reshape: { duration: 420, swirl: 0, span: 0.15 },
};
const CAMERA = { fov: 50, minHorizontalFov: 62, position: [0, 4.8, 9.2], minDistance: 3.2, maxDistance: 20 };
const RESET_DURATION = 750;
const KEY_ORBIT_STEP = 0.14;
const KEY_ZOOM_STEP = 0.88;
const GLOW = { scale: 3.4, opacity: 0.75, pulse: 0.6 };
const STARFIELD = { count: 1600, inner: 30, outer: 70, size: 1.3, opacity: 0.55, color: 0xd9dcff };
const DPR_CAP = 2;
const DESKTOP_QUERY = '(min-width: 1000px)';
const PANEL_GAP = 48;
const VIEW_DROP = 0.09;               // share of the height the galaxy sits below centre on desktop, clear of the intro

/* ---------- Helpers ---------- */
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = t => t * t * (3 - 2 * t);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
const hexToRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const catalogId = v => `PG-${v.toString(16).toUpperCase().padStart(6, '0')}`;
const RGB = { core: hexToRgb(COLORS.core), mid: hexToRgb(COLORS.mid), outer: hexToRgb(COLORS.outer), hot: hexToRgb(COLORS.hot) };

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function supportsWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    const gl = window.WebGL2RenderingContext ? canvas.getContext('webgl2') : null;
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

/* ---------- Galaxy data ---------- */
// Everything random about a galaxy comes from its seed, so arms and spin can change without reshuffling stars.
function buildSeed(value, count) {
  const rng = mulberry32(value);
  const f = new Float32Array(count);
  const sx = new Float32Array(count);
  const sy = new Float32Array(count);
  const sz = new Float32Array(count);
  const angle = new Float32Array(count);
  const dust = new Uint8Array(count);
  const colors = new Float32Array(count * 4); // rgb + point scale
  const signed = () => Math.pow(rng(), SCATTER_POWER) * (rng() < 0.5 ? -1 : 1);

  for (let i = 0; i < count; i++) {
    const fi = Math.pow(rng(), RADIUS_POWER);
    f[i] = fi;
    sx[i] = signed();
    sy[i] = signed();
    sz[i] = signed();
    angle[i] = rng() * TAU;
    const isDust = rng() < DUST_RATIO;
    dust[i] = isDust ? 1 : 0;

    let rgb = fi < 0.5 ? mix3(RGB.core, RGB.mid, smooth(fi / 0.5)) : mix3(RGB.mid, RGB.outer, smooth((fi - 0.5) / 0.5));
    rgb = mix3(rgb, RGB.hot, Math.max(0, 1 - fi / CORE_WHITE) * 0.55);
    let gain = (CORE_DIM + (1 - CORE_DIM) * smooth(Math.min(1, fi / 0.25))) * (0.8 + rng() * 0.35);
    let scale = 0.55 + rng() * 0.85;
    if (isDust) {
      rgb = mix3(RGB.mid, RGB.outer, rng() * 0.6);
      gain *= DUST_GAIN;
      scale *= 0.85;
    }
    if (rng() < HOT_STAR_RATIO) {
      rgb = mix3(rgb, RGB.hot, 0.7);
      gain = 1;
      scale = 1.9 + rng() * 1.3;
    }
    const i4 = i * 4;
    colors[i4] = rgb[0] * gain;
    colors[i4 + 1] = rgb[1] * gain;
    colors[i4 + 2] = rgb[2] * gain;
    colors[i4 + 3] = scale;
  }
  return { value, f, sx, sy, sz, angle, dust, colors };
}

function layout(seed, { arms, spin }, out, count) {
  for (let i = 0; i < count; i++) {
    const f = seed.f[i];
    const r = f * RADIUS;
    const bulge = BULGE * Math.pow(1 - f, 4);
    const isDust = seed.dust[i] === 1;
    const spread = (r * SCATTER + bulge) * (isDust ? DUST_SPREAD : 1);
    const theta = isDust ? seed.angle[i] + r * spin * DUST_WIND : ((i % arms) / arms) * TAU + r * spin;
    const i3 = i * 3;
    out[i3] = Math.cos(theta) * r + seed.sx[i] * spread;
    out[i3 + 1] = seed.sy[i] * (r * SCATTER * DISK_FLATNESS + bulge * 0.8);
    out[i3 + 2] = Math.sin(theta) * r + seed.sz[i] * spread;
  }
}

/* ---------- Shaders ---------- */
const VERTEX_SHADER = /* glsl */ `
#define PG_PI 3.14159265
#define PG_TAU 6.2831853
#define SQUEEZE ${SQUEEZE.toFixed(3)}
#define LIFT ${LIFT.toFixed(3)}
#define TWINKLE ${TWINKLE.toFixed(3)}
#define SWIRL_SIZE_GAIN ${SWIRL_SIZE_GAIN.toFixed(3)}
#define SWIRL_DIM ${SWIRL_DIM.toFixed(3)}
uniform float uTime;
uniform float uMorph;
uniform float uSwirl;
uniform float uSpan;
uniform float uSize;
uniform float uPR;
attribute vec3 aFrom;
attribute vec4 aColA;
attribute vec4 aColB;
attribute float aDelay;
attribute float aRand;
varying vec3 vColor;

float easeInOut(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }

void main() {
  // Inner stars start first, so a morph ripples from the core outward.
  float l = clamp((uMorph - aDelay * uSpan) / (1.0 - uSpan), 0.0, 1.0);
  float e = easeInOut(l);
  vec3 p = mix(aFrom, position, e);
  float bump = sin(PG_PI * e) * uSwirl;
  p.xz *= 1.0 - SQUEEZE * bump;
  p.y += (aRand - 0.5) * LIFT * bump;
  float a = PG_TAU * e * uSwirl;
  float c = cos(a);
  float s = sin(a);
  p.xz = vec2(c * p.x + s * p.z, -s * p.x + c * p.z);
  vec4 col = mix(aColA, aColB, e);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uSize * col.a * uPR * (1.0 + SWIRL_SIZE_GAIN * bump) / -mv.z, 1.0, 64.0 * uPR);
  float twinkle = 1.0 + TWINKLE * sin(uTime * (1.2 + aRand * 2.8) + aRand * 40.0);
  vColor = col.rgb * twinkle * (1.0 - SWIRL_DIM * bump);
}`;

const FRAGMENT_SHADER = /* glsl */ `
uniform float uBright;
varying vec3 vColor;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  float a = 1.0 - d * 2.0;
  gl_FragColor = vec4(vColor * uBright, a * a);
}`;

function makeGlowTexture(THREE) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,246,232,1)');
  g.addColorStop(0.18, 'rgba(255,200,140,.75)');
  g.addColorStop(0.45, 'rgba(255,184,108,.22)');
  g.addColorStop(0.75, 'rgba(189,147,249,.07)');
  g.addColorStop(1, 'rgba(189,147,249,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/* ---------- UI ---------- */
function collectUi(root) {
  const q = s => root.querySelector(s);
  return {
    root,
    viewport: q('[data-galaxy-viewport]'),
    notice: q('[data-galaxy-notice]'),
    hint: q('[data-galaxy-hint]'),
    badgeLabel: q('[data-galaxy-badge]'),
    panel: q('[data-galaxy-panel]'),
    controls: q('[data-galaxy-controls]'),
    presets: [...root.querySelectorAll('[data-preset]')],
    arms: q('[data-param="arms"]'),
    spin: q('[data-param="spin"]'),
    armsOut: q('[data-output="arms"]'),
    spinOut: q('[data-output="spin"]'),
    regen: q('[data-galaxy-regenerate]'),
    play: q('[data-galaxy-play]'),
    playLabel: q('[data-galaxy-play-label]'),
    reset: q('[data-galaxy-reset]'),
    status: q('[data-galaxy-status]'),
    readout: {
      stars: q('[data-readout="stars"]'),
      arms: q('[data-readout="arms"]'),
      spin: q('[data-readout="spin"]'),
      id: q('[data-readout="id"]'),
    },
  };
}

function showFallback(ui) {
  ui.root.classList.add('is-fallback');
  ui.root.classList.remove('is-ready');
  ui.viewport.classList.remove('is-loading', 'is-live');
  for (const name of ['tabindex', 'role', 'aria-label', 'aria-describedby']) ui.viewport.removeAttribute(name);
  ui.notice.hidden = false;
  ui.hint.hidden = true;
  ui.badgeLabel.textContent = tr('Still image');
  ui.controls.disabled = true;
}

/* ---------- Scene ---------- */
async function start(ui) {
  const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);
  const motionQuery = media('(prefers-reduced-motion: reduce)');
  const desktopQuery = media(DESKTOP_QUERY);
  const coarseQuery = media('(pointer: coarse)');
  const coarse = !!(coarseQuery && coarseQuery.matches);
  let reduced = !!(motionQuery && motionQuery.matches);

  if (new URLSearchParams(location.search).has('nowebgl') || !supportsWebGL2()) return showFallback(ui);

  let THREE;
  let OrbitControls;
  try {
    THREE = await import('three');
    ({ OrbitControls } = await import('three/addons/controls/OrbitControls.js'));
  } catch {
    return showFallback(ui);
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return showFallback(ui);
  }
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'pg-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  ui.viewport.prepend(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 200);
  const home = new THREE.Vector3(...CAMERA.position);
  camera.position.copy(home);

  const tilt = new THREE.Group();
  tilt.rotation.set(DISK_TILT * 0.35, 0, DISK_TILT);
  const spinGroup = new THREE.Group();
  tilt.add(spinGroup);
  scene.add(tilt);

  /* Galaxy points */
  const count = window.innerWidth < COMPACT_BELOW ? COUNT_COMPACT : COUNT_FULL;
  const params = { ...PRESETS[DEFAULT_PRESET] };
  let seed = buildSeed(INITIAL_SEED, count);

  const geometry = new THREE.BufferGeometry();
  const dynamic = (name, size) => {
    const attribute = new THREE.BufferAttribute(new Float32Array(count * size), size);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  // position holds the target layout; aFrom the layout a morph starts from.
  const A = {
    position: dynamic('position', 3),
    from: dynamic('aFrom', 3),
    colA: dynamic('aColA', 4),
    colB: dynamic('aColB', 4),
    delay: dynamic('aDelay', 1),
  };
  const rand = new Float32Array(count);
  for (let i = 0; i < count; i++) rand[i] = Math.random();
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));

  const uniforms = {
    uTime: { value: 0 },
    uMorph: { value: 1 },
    uSwirl: { value: 0 },
    uSpan: { value: 0.5 },
    uSize: { value: POINT_SIZE },
    uPR: { value: 1 },
    uBright: { value: BRIGHTNESS * Math.min(1.35, Math.sqrt(COUNT_FULL / count)) },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false; // positions move in the shader
  spinGroup.add(points);

  /* Core glow */
  const glowTexture = makeGlowTexture(THREE);
  let glowMaterial = null;
  let glow = null;
  if (glowTexture) {
    glowMaterial = new THREE.SpriteMaterial({ map: glowTexture, transparent: true, opacity: GLOW.opacity, blending: THREE.AdditiveBlending, depthWrite: false });
    glow = new THREE.Sprite(glowMaterial);
    glow.scale.setScalar(GLOW.scale);
    spinGroup.add(glow);
  }

  /* Distant stars */
  const starPositions = new Float32Array(STARFIELD.count * 3);
  for (let i = 0; i < STARFIELD.count; i++) {
    const u = Math.random() * 2 - 1;
    const th = Math.random() * TAU;
    const r = STARFIELD.inner + Math.random() * (STARFIELD.outer - STARFIELD.inner);
    const s = Math.sqrt(1 - u * u);
    starPositions.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMaterial = new THREE.PointsMaterial({ color: STARFIELD.color, size: STARFIELD.size, sizeAttenuation: false, transparent: true, opacity: STARFIELD.opacity, depthWrite: false });
  scene.add(new THREE.Points(starGeometry, starMaterial));

  /* Controls */
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.rotateSpeed = 0.7;
  controls.zoomSpeed = 0.8;
  controls.minDistance = CAMERA.minDistance;
  controls.maxDistance = CAMERA.maxDistance;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI - 0.08;
  controls.target.set(0, 0, 0);
  controls.update();
  // On touch screens a vertical swipe keeps scrolling the page; sideways drags orbit and pinches zoom.
  if (coarse) canvas.style.touchAction = 'pan-y';

  /* State */
  const morph = { active: false, kind: '', start: 0, duration: 1 };
  const resetTween = { active: false, start: 0, from: new THREE.Spherical(), to: new THREE.Spherical(), dTheta: 0 };
  const offset = new THREE.Vector3();
  const sph = new THREE.Spherical();
  const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const integer = new Intl.NumberFormat(locale);
  const decimal = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ac = new AbortController();
  const on = (target, type, fn, options = {}) => target.addEventListener(type, fn, { ...options, signal: ac.signal });
  let playing = !reduced;
  let userPaused = false;
  let inView = true;
  let live = false;
  let destroyed = false;
  let rafId = 0;
  let inFrame = false;
  let lastTime = 0;
  let reshapeQueued = false;
  let ro = null;
  let io = null;

  /* Morphing */
  const markAll = () => { for (const key of Object.keys(A)) A[key].needsUpdate = true; };

  // Writes what is on screen right now into aFrom and aColA, mirroring the vertex shader.
  function captureCurrent() {
    const from = A.from.array;
    const to = A.position.array;
    const ca = A.colA.array;
    const cb = A.colB.array;
    const d = A.delay.array;
    const m = uniforms.uMorph.value;
    if (m >= 1) {
      from.set(to);
      ca.set(cb);
    } else {
      const swirl = uniforms.uSwirl.value;
      const span = uniforms.uSpan.value;
      for (let i = 0; i < count; i++) {
        const e = easeInOut(clamp((m - d[i] * span) / (1 - span), 0, 1));
        const i3 = i * 3;
        const i4 = i * 4;
        const bump = Math.sin(Math.PI * e) * swirl;
        const k = 1 - SQUEEZE * bump;
        const x = (from[i3] + (to[i3] - from[i3]) * e) * k;
        const y = from[i3 + 1] + (to[i3 + 1] - from[i3 + 1]) * e + (rand[i] - 0.5) * LIFT * bump;
        const z = (from[i3 + 2] + (to[i3 + 2] - from[i3 + 2]) * e) * k;
        const a = TAU * e * swirl;
        const c = Math.cos(a);
        const s = Math.sin(a);
        from[i3] = c * x + s * z;
        from[i3 + 1] = y;
        from[i3 + 2] = -s * x + c * z;
        for (let j = 0; j < 4; j++) ca[i4 + j] += (cb[i4 + j] - ca[i4 + j]) * e;
      }
    }
    A.from.needsUpdate = true;
    A.colA.needsUpdate = true;
  }

  function finishMorph() {
    uniforms.uMorph.value = 1;
    morph.active = false;
    ui.regen.classList.remove('is-busy');
    if (glow) glow.scale.setScalar(GLOW.scale);
  }

  function play(options, kind) {
    uniforms.uSwirl.value = options.swirl;
    uniforms.uSpan.value = options.span;
    if (reduced || options.duration <= 0) {
      finishMorph();
    } else {
      uniforms.uMorph.value = 0;
      Object.assign(morph, { active: true, kind, start: performance.now(), duration: options.duration });
      ui.regen.classList.toggle('is-busy', kind === 'swirl');
    }
    wake();
  }

  function stepMorph(now) {
    if (!morph.active) return false;
    const p = clamp((now - morph.start) / morph.duration, 0, 1);
    uniforms.uMorph.value = p;
    if (glow) glow.scale.setScalar(GLOW.scale * (1 + GLOW.pulse * Math.sin(Math.PI * p) * uniforms.uSwirl.value));
    if (p >= 1) finishMorph();
    return true;
  }

  function reshape(options) {
    if (morph.active && morph.kind === 'swirl') {
      // Retarget the running swirl instead of interrupting it.
      layout(seed, params, A.position.array, count);
      A.position.needsUpdate = true;
      wake();
      return;
    }
    captureCurrent();
    layout(seed, params, A.position.array, count);
    A.position.needsUpdate = true;
    play(options, 'reshape');
  }

  function regenerate() {
    if (destroyed) return;
    const value = Math.floor(Math.random() * 0xffffff);
    captureCurrent();
    seed = buildSeed(value, count);
    layout(seed, params, A.position.array, count);
    A.colB.array.set(seed.colors);
    A.delay.array.set(seed.f);
    markAll();
    play(MORPH.regenerate, 'swirl');
    updateReadout();
    ui.status.textContent = `${tr('New galaxy charted')}: ${catalogId(value)}`;
  }

  /* Camera helpers */
  function orbitBy(dTheta, dPhi, zoom) {
    if (resetTween.active) return;
    offset.copy(camera.position).sub(controls.target);
    sph.setFromVector3(offset);
    sph.theta += dTheta;
    sph.phi = clamp(sph.phi + dPhi, controls.minPolarAngle, controls.maxPolarAngle);
    sph.radius = clamp(sph.radius * zoom, controls.minDistance, controls.maxDistance);
    camera.position.setFromSpherical(sph).add(controls.target);
    camera.lookAt(controls.target);
    controls.update();
    wake();
  }

  function resetView() {
    if (reduced) {
      camera.position.copy(home);
      camera.lookAt(controls.target);
      controls.update();
      wake();
      return;
    }
    offset.copy(camera.position).sub(controls.target);
    resetTween.from.setFromVector3(offset);
    resetTween.to.setFromVector3(home);
    const d = resetTween.to.theta - resetTween.from.theta;
    resetTween.dTheta = Math.atan2(Math.sin(d), Math.cos(d));
    resetTween.start = performance.now();
    resetTween.active = true;
    controls.enabled = false;
    wake();
  }

  function stepReset(now) {
    if (!resetTween.active) return false;
    const p = clamp((now - resetTween.start) / RESET_DURATION, 0, 1);
    const e = easeOut(p);
    const { from, to } = resetTween;
    sph.set(from.radius + (to.radius - from.radius) * e, from.phi + (to.phi - from.phi) * e, from.theta + resetTween.dTheta * e);
    camera.position.setFromSpherical(sph).add(controls.target);
    camera.lookAt(controls.target);
    if (p >= 1) {
      resetTween.active = false;
      controls.enabled = true;
      controls.update();
    }
    return true;
  }

  /* Panel sync */
  const setFill = input => {
    const min = +input.min;
    const max = +input.max;
    input.style.setProperty('--fill', `${((+input.value - min) / (max - min)) * 100}%`);
  };

  function syncControls() {
    ui.arms.value = String(params.arms);
    ui.spin.value = String(params.spin);
    ui.armsOut.textContent = String(params.arms);
    ui.spinOut.textContent = decimal.format(params.spin);
    setFill(ui.arms);
    setFill(ui.spin);
    for (const button of ui.presets) {
      const p = PRESETS[button.dataset.preset];
      button.setAttribute('aria-pressed', String(!!p && p.arms === params.arms && Math.abs(p.spin - params.spin) < 1e-3));
    }
  }

  function updateReadout() {
    ui.readout.stars.textContent = integer.format(count);
    ui.readout.arms.textContent = String(params.arms);
    ui.readout.spin.textContent = decimal.format(params.spin);
    ui.readout.id.textContent = catalogId(seed.value);
  }

  function updatePlay() {
    ui.play.dataset.state = playing ? 'playing' : 'paused';
    ui.playLabel.textContent = tr(playing ? 'Pause rotation' : 'Resume rotation');
  }

  /* Render loop: runs only while something moves, and only when visible */
  const canRun = () => !destroyed && inView && !document.hidden;

  function wake() {
    if (rafId || inFrame || !canRun()) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function goLive() {
    live = true;
    ui.viewport.classList.remove('is-loading');
    ui.viewport.classList.add('is-live');
    ui.root.classList.add('is-ready');
    ui.badgeLabel.textContent = tr('Live');
    ui.controls.disabled = false;
  }

  function frame(now) {
    rafId = 0;
    inFrame = true;
    const dt = clamp((now - lastTime) / 1000, 0, 0.05);
    lastTime = now;
    let busy = false;
    if (playing) {
      spinGroup.rotation.y += ROTATION_SPEED * dt;
      uniforms.uTime.value += dt;
      busy = true;
    }
    if (stepMorph(now)) busy = true;
    if (stepReset(now)) busy = true;
    else if (controls.update()) busy = true;
    renderer.render(scene, camera);
    if (!live) goLive();
    inFrame = false;
    if (busy && canRun()) rafId = requestAnimationFrame(frame);
  }

  function resize() {
    const w = ui.viewport.clientWidth;
    const h = ui.viewport.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // On tall viewports widen the vertical field so the disk still fits horizontally.
    const minVertical = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(CAMERA.minHorizontalFov) / 2) / camera.aspect);
    camera.fov = Math.max(CAMERA.fov, THREE.MathUtils.radToDeg(minVertical));
    if (desktopQuery && desktopQuery.matches) {
      camera.setViewOffset(w, h, (ui.panel.offsetWidth + PANEL_GAP) / 2, -h * VIEW_DROP, w, h);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
    uniforms.uPR.value = dpr;
    uniforms.uSize.value = POINT_SIZE * clamp(h / REFERENCE_HEIGHT, 0.65, 1.4);
    wake();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    ac.abort();
    if (ro) ro.disconnect();
    if (io) io.disconnect();
    controls.dispose();
    geometry.dispose();
    material.dispose();
    starGeometry.dispose();
    starMaterial.dispose();
    if (glowMaterial) glowMaterial.dispose();
    if (glowTexture) glowTexture.dispose();
    renderer.dispose();
  }

  /* Initial galaxy: starts larger, less wound and dim, then the arms wind into place from the core out */
  layout(seed, params, A.position.array, count);
  A.colB.array.set(seed.colors);
  A.delay.array.set(seed.f);
  {
    const from = A.from.array;
    const to = A.position.array;
    const ca = A.colA.array;
    const cb = A.colB.array;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      const a = -INTRO.twist * seed.f[i];
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = to[i3];
      const z = to[i3 + 2];
      from[i3] = (c * x + s * z) * INTRO.scale;
      from[i3 + 1] = to[i3 + 1] * INTRO.scale;
      from[i3 + 2] = (-s * x + c * z) * INTRO.scale;
      ca[i4] = cb[i4] * INTRO.dim;
      ca[i4 + 1] = cb[i4 + 1] * INTRO.dim;
      ca[i4 + 2] = cb[i4 + 2] * INTRO.dim;
      ca[i4 + 3] = cb[i4 + 3];
    }
  }
  markAll();
  syncControls();
  updateReadout();
  updatePlay();
  if (coarse) ui.hint.textContent = tr('Swipe sideways to orbit · Pinch to zoom');

  /* Events */
  for (const button of ui.presets) {
    on(button, 'click', () => {
      const p = PRESETS[button.dataset.preset];
      if (!p) return;
      Object.assign(params, p);
      syncControls();
      updateReadout();
      reshape(MORPH.preset);
    });
  }

  const onParamInput = () => {
    params.arms = Math.round(+ui.arms.value);
    params.spin = +ui.spin.value;
    syncControls();
    updateReadout();
    if (reshapeQueued) return;
    reshapeQueued = true;
    requestAnimationFrame(() => {
      reshapeQueued = false;
      if (!destroyed) reshape(MORPH.reshape);
    });
  };
  on(ui.arms, 'input', onParamInput);
  on(ui.spin, 'input', onParamInput);

  on(ui.regen, 'click', regenerate);
  on(ui.reset, 'click', resetView);
  on(ui.play, 'click', () => {
    playing = !playing;
    userPaused = !playing;
    updatePlay();
    wake();
  });

  on(ui.viewport, 'keydown', e => {
    if (!live || e.ctrlKey || e.metaKey || e.altKey) return;
    let handled = true;
    switch (e.key) {
      case 'ArrowLeft': orbitBy(-KEY_ORBIT_STEP, 0, 1); break;
      case 'ArrowRight': orbitBy(KEY_ORBIT_STEP, 0, 1); break;
      case 'ArrowUp': orbitBy(0, -KEY_ORBIT_STEP, 1); break;
      case 'ArrowDown': orbitBy(0, KEY_ORBIT_STEP, 1); break;
      case '+': case '=': orbitBy(0, 0, KEY_ZOOM_STEP); break;
      case '-': case '_': orbitBy(0, 0, 1 / KEY_ZOOM_STEP); break;
      case 'r': case 'R': regenerate(); break;
      case 'Home': case '0': resetView(); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });

  // At the zoom limits the wheel is kept away from the controls, so the page can scroll on.
  on(ui.viewport, 'wheel', e => {
    const d = camera.position.distanceTo(controls.target);
    const atMin = d <= CAMERA.minDistance * 1.001;
    const atMax = d >= CAMERA.maxDistance * 0.999;
    if ((e.deltaY < 0 && atMin) || (e.deltaY > 0 && atMax)) e.stopPropagation();
  }, { capture: true, passive: true });

  controls.addEventListener('start', () => ui.viewport.classList.add('is-dragging'));
  controls.addEventListener('end', () => ui.viewport.classList.remove('is-dragging'));
  controls.addEventListener('change', wake);

  on(canvas, 'webglcontextlost', () => ui.viewport.classList.remove('is-live'));
  on(canvas, 'webglcontextrestored', () => { ui.viewport.classList.add('is-live'); wake(); });

  on(document, 'visibilitychange', () => { if (!document.hidden) wake(); });

  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    on(motionQuery, 'change', e => {
      reduced = e.matches;
      if (reduced) {
        playing = false;
        if (morph.active) finishMorph();
        if (resetTween.active) {
          resetTween.active = false;
          controls.enabled = true;
          camera.position.copy(home);
          camera.lookAt(controls.target);
          controls.update();
        }
      } else if (!userPaused) {
        playing = true;
      }
      updatePlay();
      wake();
    });
  }
  if (desktopQuery && typeof desktopQuery.addEventListener === 'function') on(desktopQuery, 'change', resize);

  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(resize);
    ro.observe(ui.viewport);
  } else {
    on(window, 'resize', resize);
  }
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) wake();
    });
    io.observe(ui.viewport);
  }
  on(window, 'pagehide', e => { if (!e.persisted) destroy(); });

  resize();
  play(MORPH.intro, 'intro');
}

/* ---------- Boot ---------- */
const root = document.querySelector(ROOT_SELECTOR);
if (root) {
  const ui = collectUi(root);
  start(ui).catch(() => showFallback(ui));
}
