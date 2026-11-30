import * as THREE from 'three';

const T = (s) => (typeof window.kxT === 'function' ? window.kxT(s) : s);

/* ---------- Tunables ---------- */
const BALL_RADIUS = 1;                 // scene units; the ball is a size 7 ball (radius 12 cm)
const UNIT_METERS = 0.12;              // meters per scene unit, used for gravity and the HUD
const GRAVITY = 9.81 / UNIT_METERS;    // units per second squared
const TIME_SCALE = 0.55;               // slow motion; the badge in index.html quotes this value
const RESTITUTION = 0.8;               // rebound speed / impact speed
const MIN_REBOUND = 3;                 // units/s; below this the ball settles
const DROP_HEIGHT = 2.2;               // units above the resting position
const LIFT_TIME = 0.45;                // seconds to raise the ball before the drop
const PHYSICS_STEP = 1 / 240;

const SQUASH_GAIN = 0.32;              // squash velocity per unit of impact speed
const SQUASH_STIFFNESS = 900;
const SQUASH_DAMPING = 16;
const SQUASH_MAX = 0.26;
const STRETCH_GAIN = 0.003;
const STRETCH_MAX = 0.06;

const IDLE_SPIN = 0.35;                // rad/s around the vertical axis
const SPIN_DAMPING = 0.7;              // how fast inertia relaxes back to the idle spin
const MAX_SPIN = 30;                   // rad/s
const DRAG_SPEED = 0.008;              // radians per pixel
const KEY_IMPULSE = 2.4;               // rad/s added per arrow key press
const STEP_ANGLE = Math.PI / 12;       // reduced motion: 15 degrees per step
const VARIANT_SPIN_KICK = 3;

const TEX_W = 2048;
const TEX_H = 1024;
const PREVIEW_W = 1024;                // quick pass without the pebble grain, shown while the full texture is pressed
const PREVIEW_H = 512;
const PREVIEW_PEBBLE = 0.6;            // flat stand-in for the grain term in the preview
const SLICE_MS = 12;                   // texture generation budget per frame
const SEAM_WIDTH = 0.022;              // half-width of a channel, on the unit sphere
const CURVE_OFFSET = 0.56;             // the two curved seams: |x| = OFFSET + BEND * (y^2 - z^2)
const CURVE_BEND = 0.3;
const CURVE_DIST_SCALE = 0.85;
const INSCRIPTION_Y = 0.55;            // height of the printed logo on the sphere
const BRAND_MARK = 'KORVANE';          // fictional brand printed on the ball
const INITIAL_TILT = new THREE.Euler(0.43, -0.35, 0, 'YXZ');

const FRAME_CLOSE = { height: 3.1, width: 2.7, lookY: 1.1 };   // at rest
const FRAME_WIDE = { height: 5.6, width: 4, lookY: 2.3 };      // while bouncing; keeps the peak below the HUD
const CAMERA_LIFT = 0.14;
const FRAME_EASE = 3;
const REST_ZOOM_DELAY = 0.6;
const SHADOW_OPACITY = 0.8;
const MAX_DPR = 2;
const MAX_DT = 0.05;
const HUD_INTERVAL = 120;
const HUD_MAX_RPM = 240;

const VARIANTS = {
  indoor: { base: [227, 102, 31], seam: [26, 26, 26], ink: 'rgba(26,26,26,0.82)', label: 'COMPOSITE LEATHER',
    grain: 56, ridge: 2.8, variation: 0.06, roughness: 0.62, bumpScale: 1.6, exposure: 1.05,
    key: 3.0, rim: 2.4, rimColor: 0x7fb2ff, hemi: 0.55 },
  outdoor: { base: [168, 68, 24], seam: [18, 16, 15], ink: 'rgba(18,16,15,0.7)', label: 'ALL-SURFACE RUBBER',
    grain: 34, ridge: 2.2, variation: 0.12, roughness: 0.86, bumpScale: 3, exposure: 1,
    key: 3.2, rim: 2.0, rimColor: 0x9cc4ff, hemi: 0.5 },
  night: { base: [84, 34, 14], seam: [58, 30, 10], glow: [255, 179, 71], ink: null, label: 'GLOW SERIES',
    grain: 56, ridge: 2.8, variation: 0.06, roughness: 0.5, bumpScale: 1.4, exposure: 0.9,
    key: 1.1, rim: 3.4, rimColor: 0x6c8cff, hemi: 0.2, emissive: 2.2 },
  retro: { base: [227, 102, 31], alt: [245, 230, 211], seam: [26, 26, 26], ink: 'rgba(26,26,26,0.8)', label: 'HERITAGE PANEL',
    grain: 48, ridge: 2.6, variation: 0.05, roughness: 0.58, bumpScale: 1.5, exposure: 1.05,
    key: 3.0, rim: 2.4, rimColor: 0x7fb2ff, hemi: 0.55 },
};

/* ---------- DOM ---------- */
const stage = document.querySelector('.stage');
const viewport = document.getElementById('viewport');
const bounceBtn = document.getElementById('bounce');
const motionNote = document.getElementById('motion-note');
const glNote = document.getElementById('gl-note');
const loadingEl = document.getElementById('loading');
const loadingPct = document.getElementById('loading-pct');
const statusEl = document.getElementById('status');
const fallbackSvg = viewport.querySelector('.fallback');
const hud = {
  spin: document.getElementById('hud-spin'),
  spinBar: document.getElementById('hud-spin-bar'),
  height: document.getElementById('hud-height'),
  peak: document.getElementById('hud-peak'),
  bounces: document.getElementById('hud-bounces'),
};

const listeners = new AbortController();
const on = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal: listeners.signal });

const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
let reduced = !!(motionQuery && motionQuery.matches);
let variantKey = document.querySelector('input[name="finish"]:checked')?.value || 'indoor';

const announce = (msg) => { statusEl.textContent = msg; };
const setText = (el, value) => { const s = String(value); if (el.textContent !== s) el.textContent = s; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const toHex = ([r, g, b]) => (r << 16) | (g << 8) | b;
const nextSlice = () => new Promise((resolve) => setTimeout(resolve, 0));

// The pill and the is-loading class go together; on phones the class hides the hint so the pill can take its place.
function setLoading(isOn) {
  loadingEl.hidden = !isOn;
  viewport.classList.toggle('is-loading', isOn);
  if (isOn) setText(loadingPct, '');
}

function hash3(x, y, z) {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/* ---------- 3D scene ---------- */
function start3D() {
  if (!hasWebGL()) return null;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch { return null; }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'gl';
  canvas.setAttribute('aria-hidden', 'true');
  fallbackSvg.after(canvas);
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  const hemi = new THREE.HemisphereLight(0xffe8d2, 0x1a0f0a, 0.55);
  const keyLight = new THREE.DirectionalLight(0xffc58a, 3);
  keyLight.position.set(4, 6, 5);
  const rimLight = new THREE.DirectionalLight(0x7fb2ff, 2.4);
  rimLight.position.set(-4, 3, -5);
  scene.add(hemi, keyLight, rimLight);

  // Ball: the root takes position and squash along world Y, the mesh carries the spin.
  const ballRoot = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: toHex(VARIANTS[variantKey].base), roughness: 0.6, metalness: 0 });
  const geometry = new THREE.SphereGeometry(BALL_RADIUS, 128, 96);
  const ball = new THREE.Mesh(geometry, material);
  ball.quaternion.setFromEuler(INITIAL_TILT);
  ballRoot.add(ball);
  scene.add(ballRoot);

  // Floor with a faint court arc, a contact shadow and an additive glow for Night Glow.
  const floorTex = new THREE.CanvasTexture((() => {
    const c = makeCanvas(1024, 1024);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(512, 512, 0, 512, 512, 512);
    g.addColorStop(0, 'rgba(46,40,44,1)');
    g.addColorStop(0.55, 'rgba(30,27,31,0.7)');
    g.addColorStop(1, 'rgba(20,18,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 1024);
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(227,102,31,0.35)';
    ctx.beginPath(); ctx.arc(512, 512, 250, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(245,230,211,0.12)';
    ctx.beginPath(); ctx.moveTo(40, 512); ctx.lineTo(984, 512); ctx.stroke();
    return c;
  })());
  floorTex.colorSpace = THREE.SRGBColorSpace;
  const radial = (stops) => {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => g.addColorStop(o, col));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12),
    new THREE.MeshStandardMaterial({ map: floorTex, transparent: true, roughness: 0.9, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,1)'], [0.45, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6),
    new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]), color: 0xffb347, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  floorGlow.rotation.x = -Math.PI / 2;
  floorGlow.position.y = 0.01;
  scene.add(floor, floorGlow, shadow);

  /* ---------- Procedural ball textures ---------- */
  // Each finish is pressed twice: a quick smooth preview (seams and print only), then the full pebbled set that replaces it.
  const fullTex = new Map();
  const previewTex = new Map();
  let jobToken = 0;        // a newer job makes older ones stop at their next row
  let activeJob = null;    // key of the job in progress
  let destroyed = false;

  const disposeSet = (t) => { if (!t) return; t.map.dispose(); t.bump.dispose(); t.glow?.dispose(); };

  function drawInscription(ctx, v, ink, W, H) {
    const k = W / TEX_W;
    const theta = Math.acos(INSCRIPTION_Y);
    const row = (theta / Math.PI) * H;
    const stretch = 1 / Math.sin(theta); // equirect pixels shrink by sin(theta) on the sphere
    const font = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
    const prints = [
      [0.25, BRAND_MARK, T(v.label)],
      [0.75, T('SIZE 7'), T('OFFICIAL GAME BALL')],
    ];
    ctx.save();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [u, big, small] of prints) {
      ctx.save();
      ctx.translate(u * W, row);
      ctx.scale(stretch * k, k);
      ctx.font = `800 54px ${font}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
      ctx.fillText(big, 0, -8);
      ctx.font = `700 16px ${font}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
      ctx.fillText(small, 0, 34);
      ctx.restore();
    }
    ctx.restore();
  }

  // detailed: compute the Worley pebble grain; otherwise the panels are smooth (fast preview).
  async function buildTextures(v, W, H, alive, detailed, onProgress) {
    const colorCanvas = makeCanvas(W, H);
    const heightCanvas = makeCanvas(W, H);
    const glowCanvas = v.glow ? makeCanvas(W, H) : null;
    const colorImg = new ImageData(W, H);
    const heightImg = new ImageData(W, H);
    const glowImg = glowCanvas ? new ImageData(W, H) : null;
    const cd = colorImg.data, hd = heightImg.data, gd = glowImg ? glowImg.data : null;

    const cosP = new Float32Array(W), sinP = new Float32Array(W);
    for (let i = 0; i < W; i++) { const p = ((i + 0.5) / W) * Math.PI * 2; cosP[i] = Math.cos(p); sinP[i] = Math.sin(p); }

    const g = v.grain, base = v.base, alt = v.alt || v.base, seam = v.seam, glow = v.glow;
    const swIn = SEAM_WIDTH * 0.55, swOut = SEAM_WIDTH * 2.4;
    const JIT_MIN = 0.1, JIT_SCALE = 0.8 / 1023;
    let sliceStart = performance.now();

    for (let j = 0; j < H; j++) {
      if (!alive()) return null;
      const theta = ((j + 0.5) / H) * Math.PI;
      const st = Math.sin(theta), y = Math.cos(theta);
      for (let i = 0; i < W; i++) {
        // Same mapping as THREE.SphereGeometry, so the pattern is seamless in 3D.
        const x = -cosP[i] * st, z = sinP[i] * st;

        let pebble = PREVIEW_PEBBLE, shade = 0;
        if (detailed) {
          // Worley noise in 3D: pebbles are the cells, the grain lines are where F2 meets F1.
          const px = x * g, py = y * g, pz = z * g;
          const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
          let f1 = 8, f2 = 8, id = 0;
          for (let dz = -1; dz <= 1; dz++) {
            const cz = iz + dz;
            for (let dy = -1; dy <= 1; dy++) {
              const cy = iy + dy;
              for (let dx = -1; dx <= 1; dx++) {
                const cx = ix + dx;
                const h = hash3(cx, cy, cz);
                const fx = cx + JIT_MIN + (h & 1023) * JIT_SCALE - px;
                const fy = cy + JIT_MIN + ((h >>> 10) & 1023) * JIT_SCALE - py;
                const fz = cz + JIT_MIN + ((h >>> 20) & 1023) * JIT_SCALE - pz;
                const d = fx * fx + fy * fy + fz * fz;
                if (d < f1) { f2 = f1; f1 = d; id = h; } else if (d < f2) f2 = d;
              }
            }
          }
          f1 = Math.sqrt(f1); f2 = Math.sqrt(f2);
          pebble = Math.min(1, (f2 - f1) * v.ridge) * Math.max(0, 1 - 0.45 * f1 * f1);
          shade = (((id >>> 24) & 255) / 255 - 0.5) * v.variation;
        }

        // Eight panels: two perpendicular great circles plus two curved seams around the X poles.
        const ax = Math.abs(x);
        const curve = CURVE_OFFSET + CURVE_BEND * (y * y - z * z);
        const d = Math.min(Math.abs(y), Math.abs(z), Math.abs(ax - curve) * CURVE_DIST_SCALE);
        const seamAmt = 1 - smooth(swIn, SEAM_WIDTH, d);
        const shoulder = smooth(swIn, swOut, d);
        const altPanel = ((y > 0) ^ (z > 0) ^ (ax > curve)) === 1;
        const pc = altPanel ? alt : base;

        const tone = 0.74 + 0.26 * pebble + shade;
        const o = (j * W + i) * 4;
        const r = pc[0] * tone, gg = pc[1] * tone, b = pc[2] * tone;
        cd[o] = r + (seam[0] - r) * seamAmt;
        cd[o + 1] = gg + (seam[1] - gg) * seamAmt;
        cd[o + 2] = b + (seam[2] - b) * seamAmt;
        cd[o + 3] = 255;
        const hv = shoulder * (0.3 + 0.7 * pebble) * 255;
        hd[o] = hd[o + 1] = hd[o + 2] = hv;
        hd[o + 3] = 255;
        if (gd) {
          const gl = Math.max(seamAmt, (1 - smooth(0, SEAM_WIDTH * 1.8, d)) * 0.35);
          gd[o] = glow[0] * gl; gd[o + 1] = glow[1] * gl; gd[o + 2] = glow[2] * gl; gd[o + 3] = 255;
        }
      }
      if (performance.now() - sliceStart > SLICE_MS) {
        if (onProgress) onProgress((j + 1) / H);
        await nextSlice();
        sliceStart = performance.now();
      }
    }
    if (!alive()) return null;

    const cctx = colorCanvas.getContext('2d');
    cctx.putImageData(colorImg, 0, 0);
    heightCanvas.getContext('2d').putImageData(heightImg, 0, 0);
    if (glowCanvas) {
      const gctx = glowCanvas.getContext('2d');
      gctx.putImageData(glowImg, 0, 0);
      drawInscription(gctx, v, 'rgba(255,179,71,0.9)', W, H);
      drawInscription(cctx, v, 'rgba(255,214,160,0.5)', W, H);
    } else {
      drawInscription(cctx, v, v.ink, W, H);
    }

    const prep = (tex, srgb) => {
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.anisotropy = anisotropy;
      return tex;
    };
    return {
      map: prep(new THREE.CanvasTexture(colorCanvas), true),
      bump: prep(new THREE.CanvasTexture(heightCanvas), false),
      glow: glowCanvas ? prep(new THREE.CanvasTexture(glowCanvas), true) : null,
    };
  }

  async function ensureTextures(key) {
    if (activeJob === key) return;
    const token = ++jobToken;
    activeJob = key;
    const alive = () => !destroyed && token === jobToken;
    const v = VARIANTS[key];
    try {
      if (!previewTex.has(key)) {
        const preview = await buildTextures(v, PREVIEW_W, PREVIEW_H, alive, false);
        if (!preview) return;
        previewTex.set(key, preview);
        if (variantKey === key) { useTextures(preview, v); wake(); }
      }
      const progress = (p) => { if (variantKey === key) setText(loadingPct, `${Math.round(p * 100)}%`); };
      const full = await buildTextures(v, TEX_W, TEX_H, alive, true, progress);
      if (!full) return;
      fullTex.set(key, full);
      if (variantKey === key) { useTextures(full, v); setLoading(false); wake(); }
      disposeSet(previewTex.get(key));
      previewTex.delete(key);
    } finally {
      if (token === jobToken) activeJob = null;
    }
  }

  function useTextures(tex, v) {
    material.map = tex.map;
    material.color.set(0xffffff);
    material.bumpMap = tex.bump;
    material.bumpScale = v.bumpScale;
    if (tex.glow) {
      material.emissiveMap = tex.glow;
      material.emissive.set(0xffffff);
      material.emissiveIntensity = v.emissive;
    } else {
      material.emissiveMap = null;
      material.emissive.set(0x000000);
    }
    material.needsUpdate = true;
  }

  function applyVariant(key, kick) {
    const v = VARIANTS[key];
    hemi.intensity = v.hemi;
    keyLight.intensity = v.key;
    rimLight.intensity = v.rim;
    rimLight.color.setHex(v.rimColor);
    renderer.toneMappingExposure = v.exposure;
    material.roughness = v.roughness;
    floorGlow.visible = !!v.glow;
    const tex = fullTex.get(key) || previewTex.get(key);
    if (tex) {
      useTextures(tex, v);
    } else {
      material.map = material.bumpMap = material.emissiveMap = null;
      material.color.setHex(toHex(v.base));
      material.emissive.set(0x000000);
      material.needsUpdate = true;
    }
    const ready = fullTex.has(key);
    setLoading(!ready);
    if (!ready) ensureTextures(key).catch(() => { if (variantKey === key) setLoading(false); });
    if (kick && !reduced) omega.y += VARIANT_SPIN_KICK;
    wake();
  }

  /* ---------- Motion state ---------- */
  const omega = new THREE.Vector3(0, reduced ? 0 : IDLE_SPIN, 0);
  const idleOmega = new THREE.Vector3(0, IDLE_SPIN, 0);
  const axis = new THREE.Vector3();
  const dq = new THREE.Quaternion();
  const qx = new THREE.Quaternion();
  const qy = new THREE.Quaternion();
  const AXIS_X = new THREE.Vector3(1, 0, 0);
  const AXIS_Y = new THREE.Vector3(0, 1, 0);

  let phase = 'rest';                 // 'rest' | 'lift' | 'air'
  let posY = BALL_RADIUS, vy = 0;
  let liftFrom = BALL_RADIUS, liftT = 0;
  let squash = 0, squashVel = 0;
  let restTime = Infinity;
  let lastPeak = null, bounceCount = 0;
  let zoom = 0;
  let dragging = false, pointerId = null, lastX = 0, lastY = 0, lastMove = 0;
  let inView = true, rafId = 0, lastTime = 0, hudTime = 0, revealed = false, elapsed = 0;

  function rotateBy(ax, ay) {
    qx.setFromAxisAngle(AXIS_X, ax);
    qy.setFromAxisAngle(AXIS_Y, ay);
    ball.quaternion.premultiply(qx).premultiply(qy);
  }

  function clampSpin() { if (omega.length() > MAX_SPIN) omega.setLength(MAX_SPIN); }

  function turn(dx, dy) {
    if (reduced) rotateBy(dy * STEP_ANGLE, dx * STEP_ANGLE);
    else { omega.x += dy * KEY_IMPULSE; omega.y += dx * KEY_IMPULSE; clampSpin(); }
    wake();
  }

  function bounce() {
    if (reduced) return;
    phase = 'lift';
    liftFrom = posY;
    liftT = 0;
    vy = 0;
    bounceCount = 0;
    restTime = 0;
    announce(T('Dropping the ball'));
    wake();
  }

  function settle() {
    phase = 'rest';
    vy = 0;
    posY = BALL_RADIUS;
    restTime = 0;
    announce(`${T('Ball at rest after')} ${bounceCount} ${T('bounces')}`);
  }

  function stepPhysics(simDt) {
    let remaining = simDt;
    while (remaining > 1e-6) {
      const h = Math.min(PHYSICS_STEP, remaining);
      remaining -= h;
      if (phase === 'air') {
        const prev = vy;
        vy -= GRAVITY * h;
        posY += vy * h;
        if (prev > 0 && vy <= 0) lastPeak = posY - BALL_RADIUS;
        if (posY <= BALL_RADIUS && vy < 0) {
          posY = BALL_RADIUS;
          const impact = -vy;
          squashVel += impact * SQUASH_GAIN;
          bounceCount++;
          vy = impact * RESTITUTION;
          if (vy < MIN_REBOUND) settle();
        }
      }
      squashVel += (-SQUASH_STIFFNESS * squash - SQUASH_DAMPING * squashVel) * h;
      squash = Math.min(SQUASH_MAX, Math.max(-0.12, squash + squashVel * h));
    }
  }

  function frameCamera() {
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const h = lerp(FRAME_CLOSE.height, FRAME_WIDE.height, zoom);
    const w = lerp(FRAME_CLOSE.width, FRAME_WIDE.width, zoom);
    const lookY = lerp(FRAME_CLOSE.lookY, FRAME_WIDE.lookY, zoom);
    const dist = Math.max(h / 2 / t, w / 2 / (t * camera.aspect));
    camera.position.set(0, lookY + dist * CAMERA_LIFT, dist);
    camera.lookAt(0, lookY, 0);
  }

  function update(dt) {
    elapsed += dt;
    if (!dragging && !reduced) {
      omega.lerp(idleOmega, 1 - Math.exp(-SPIN_DAMPING * dt));
      const speed = omega.length();
      if (speed > 1e-5) {
        axis.copy(omega).divideScalar(speed);
        dq.setFromAxisAngle(axis, speed * dt);
        ball.quaternion.premultiply(dq);
      }
    }

    if (phase === 'lift') {
      liftT += dt;
      const k = Math.min(1, liftT / LIFT_TIME);
      posY = lerp(liftFrom, BALL_RADIUS + DROP_HEIGHT, 1 - Math.pow(1 - k, 3));
      if (k >= 1) { phase = 'air'; vy = 0; lastPeak = DROP_HEIGHT; }
    }
    stepPhysics(dt * TIME_SCALE);
    if (phase === 'rest') restTime += dt;

    const stretch = phase === 'air' ? Math.min(STRETCH_MAX, Math.abs(vy) * STRETCH_GAIN) : 0;
    const s = squash - stretch;
    const sy = 1 - s, sxz = 1 / Math.sqrt(sy);
    ballRoot.scale.set(sxz, sy, sxz);
    ballRoot.position.y = posY - BALL_RADIUS * s; // keeps the bottom of the ball on the floor

    const lift = Math.max(0, posY - BALL_RADIUS);
    shadow.scale.setScalar((1 + lift * 0.35) * sxz);
    shadow.material.opacity = SHADOW_OPACITY / (1 + lift * 0.9);
    const v = VARIANTS[variantKey];
    if (v.glow) {
      floorGlow.material.opacity = 0.55 / (1 + lift * 0.7);
      if (material.emissiveMap) material.emissiveIntensity = v.emissive * (reduced ? 1 : 1 + 0.12 * Math.sin(elapsed * 1.7));
    }

    const target = reduced || (phase === 'rest' && restTime > REST_ZOOM_DELAY) ? 0 : 1;
    zoom = reduced ? 0 : lerp(zoom, target, 1 - Math.exp(-FRAME_EASE * dt));
    frameCamera();
  }

  function renderHud(now, force) {
    if (!force && now - hudTime < HUD_INTERVAL) return;
    hudTime = now;
    const rpm = reduced ? 0 : (omega.length() * 60) / (Math.PI * 2);
    setText(hud.spin, Math.round(rpm));
    hud.spinBar.style.transform = `scaleX(${Math.min(1, rpm / HUD_MAX_RPM).toFixed(3)})`;
    setText(hud.height, Math.round(Math.max(0, posY - BALL_RADIUS) * UNIT_METERS * 100));
    setText(hud.peak, lastPeak == null ? '–' : Math.round(lastPeak * UNIT_METERS * 100));
    setText(hud.bounces, bounceCount);
  }

  const canRun = () => inView && !document.hidden && !destroyed;

  function tick(now) {
    rafId = 0;
    const dt = lastTime ? Math.min(MAX_DT, (now - lastTime) / 1000) : 0;
    lastTime = now;
    update(dt);
    renderer.render(scene, camera);
    // The illustration stays until the ball has its first texture, so no flat sphere is ever shown.
    if (!revealed && material.map) { revealed = true; viewport.classList.add('is-3d'); }
    renderHud(now, reduced);
    // Reduced motion renders on demand only; otherwise loop while visible.
    if (!reduced && canRun()) rafId = requestAnimationFrame(tick);
    else lastTime = 0;
  }

  function wake() {
    if (!rafId && canRun()) rafId = requestAnimationFrame(tick);
  }

  function resize() {
    const w = Math.max(1, Math.round(viewport.clientWidth));
    const h = Math.max(1, Math.round(viewport.clientHeight));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    frameCamera();
    wake();
  }

  /* ---------- Input ---------- */
  on(viewport, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
    try { viewport.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
    viewport.classList.add('is-dragging');
  });
  on(viewport, 'pointermove', (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastMove) / 1000);
    lastX = e.clientX; lastY = e.clientY; lastMove = now;
    rotateBy(dy * DRAG_SPEED, dx * DRAG_SPEED);
    if (!reduced) {
      omega.lerp(axis.set((dy * DRAG_SPEED) / dt, (dx * DRAG_SPEED) / dt, 0), 0.5);
      clampSpin();
    }
    wake();
  });
  const endDrag = (e) => {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    viewport.classList.remove('is-dragging');
    if (reduced || performance.now() - lastMove > 90) omega.set(0, 0, 0); // a held pointer releases without a throw
    wake();
  };
  on(viewport, 'pointerup', endDrag);
  on(viewport, 'pointercancel', endDrag);

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(viewport);
  } else on(window, 'resize', resize);

  let io = null;
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver((entries) => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) wake();
    });
    io.observe(viewport);
  }
  on(document, 'visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(rafId); rafId = 0; lastTime = 0; }
    else wake();
  });

  function onMotionChange() {
    if (reduced) {
      omega.set(0, 0, 0);
      phase = 'rest';
      posY = BALL_RADIUS; vy = 0; squash = 0; squashVel = 0; zoom = 0;
    }
    renderHud(performance.now(), true);
    wake();
  }

  function destroy() {
    destroyed = true;
    cancelAnimationFrame(rafId);
    io?.disconnect();
    resizeObserver?.disconnect();
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      if (o.material.map) o.material.map.dispose();
      o.material.dispose();
    });
    for (const t of fullTex.values()) disposeSet(t);
    for (const t of previewTex.values()) disposeSet(t);
    renderer.dispose();
    canvas.remove();
  }

  resize();
  applyVariant(variantKey, false);
  return { applyVariant, turn, bounce, onMotionChange, destroy };
}

/* ---------- Wiring ---------- */
const gl = start3D();
let fallbackRotation = 0;

function updateMotionUI() {
  motionNote.hidden = !reduced;
  bounceBtn.disabled = reduced || !gl;
}

function turn(dx, dy) {
  if (gl) { gl.turn(dx, dy); return; }
  fallbackRotation += (dx + dy) * 15;
  fallbackSvg.style.setProperty('--fb-rot', `${fallbackRotation}deg`);
}

if (!gl) {
  viewport.classList.add('is-fallback');
  glNote.hidden = false;
}
updateMotionUI();

document.querySelectorAll('input[name="finish"]').forEach((input) => {
  on(input, 'change', () => {
    if (!input.checked) return;
    variantKey = input.value;
    stage.dataset.variant = variantKey;
    gl?.applyVariant(variantKey, true);
  });
});

const TURNS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
document.querySelectorAll('[data-turn]').forEach((btn) => {
  on(btn, 'click', () => turn(...TURNS[btn.dataset.turn]));
});

on(bounceBtn, 'click', () => gl?.bounce());

const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
on(viewport, 'keydown', (e) => {
  if (KEYS[e.key]) { e.preventDefault(); turn(...TURNS[KEYS[e.key]]); }
  else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); if (!bounceBtn.disabled) gl?.bounce(); }
});

if (motionQuery) {
  const onChange = () => { reduced = motionQuery.matches; updateMotionUI(); gl?.onMotionChange(); };
  if (typeof motionQuery.addEventListener === 'function') on(motionQuery, 'change', onChange);
  else if (typeof motionQuery.addListener === 'function') motionQuery.addListener(onChange);
}

on(window, 'pagehide', (e) => {
  if (e.persisted) return;
  gl?.destroy();
  listeners.abort();
});
