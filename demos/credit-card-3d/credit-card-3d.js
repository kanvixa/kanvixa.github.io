/* Kessaro Noir 3D metal credit card.
   The page wiring (finish radios, flip button, pointer tilt of the CSS card) works with or without WebGL.
   three.js is loaded with a dynamic import, so a blocked CDN or a browser without WebGL2 keeps the CSS card. */

const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);

/* ---------- Options ---------- */
const OPTIONS = {
  variant: 'steel',            // 'steel' | 'gold' | 'glass', used when no radio is checked
  tiltX: 0.3,                  // max pitch toward the pointer, radians
  tiltY: 0.42,                 // max yaw toward the pointer, radians
  sweepEvery: 5.2,             // seconds between automatic highlight sweeps
  sweepDuration: 1.6,          // seconds one sweep takes to cross the card
  idleFloat: true,             // slow drift while the pointer is away
  brand: 'KESSARO',            // bold half of the wordmark (fictional bank)
  tier: 'NOIR',                // light half of the wordmark
  network: 'ORVIQ',            // fictional card network, bottom right of the front
  servicePhone: '+1 555-0148', // printed on the back
  holder: 'ISADORA VALE',
  number: '5190 2417 0083 7716',
  expiry: '09/31',
  cvv: '418',
};

/* ---------- Card geometry and texture layout ---------- */
const CARD = { w: 3.37, h: 2.125, radius: 0.15, depth: 0.034 };  // ID-1 proportions (85.6 x 53.98 mm)
const TEX = { w: 1600, h: 1009 };                                   // canvas size of each face, same 1.586 ratio
const CHIP = { x: 150, y: 318, w: 212, h: 164 };                    // chip rectangle in texture pixels
const SANS = '"Sora", ui-sans-serif, system-ui, sans-serif';
const MONO = '"Space Mono", ui-monospace, Menlo, Consolas, monospace';

const VARIANTS = {
  steel: {
    base: ['#7c8086', '#c6c9cd', '#979ba1', '#d6d8db', '#83878d'], brush: 0.08, guilloche: 'rgba(255,255,255,0.10)',
    ink: '#1c1e21', inkSoft: 'rgba(22,24,27,0.8)', engraveLight: 'rgba(255,255,255,0.45)',
    emboss: '#f1f3f5', embossShade: 'rgba(0,0,0,0.42)', embossLight: 'rgba(255,255,255,0.75)',
    accent: '#00e5a0', recess: '#6f7379',
    metalness: 1, roughness: 0.34, anisotropy: 0.8, clearcoat: 0.12, clearcoatRoughness: 0.3,
    edge: '#b7bbc0', sheen: [1, 1, 1.08], sheenStrength: 0.75, glass: false,
  },
  gold: {
    base: ['#9a7317', '#e2bd52', '#b58c27', '#f2d47c', '#a27a1c'], brush: 0.07, guilloche: 'rgba(255,244,210,0.12)',
    ink: '#3a2905', inkSoft: 'rgba(50,35,4,0.82)', engraveLight: 'rgba(255,244,205,0.45)',
    emboss: '#fff4d2', embossShade: 'rgba(60,40,0,0.5)', embossLight: 'rgba(255,255,240,0.8)',
    accent: '#111111', recess: '#8a6a18',
    metalness: 1, roughness: 0.27, anisotropy: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.2,
    edge: '#d4af37', sheen: [1.15, 0.92, 0.6], sheenStrength: 0.7, glass: false,
  },
  glass: {
    base: ['rgba(0,229,160,0.55)', 'rgba(0,160,118,0.40)', 'rgba(8,70,56,0.50)', 'rgba(0,229,160,0.48)'], brush: 0, guilloche: 'rgba(255,255,255,0.12)',
    ink: '#f0fff9', inkSoft: 'rgba(236,255,248,0.88)', engraveLight: 'rgba(0,0,0,0.25)',
    emboss: '#ffffff', embossShade: 'rgba(0,40,30,0.55)', embossLight: 'rgba(255,255,255,0.5)',
    accent: '#00e5a0', recess: 'rgba(0,40,30,0.6)',
    metalness: 0, roughness: 0.06, anisotropy: 0, clearcoat: 1, clearcoatRoughness: 0.04,
    edge: '#00e5a0', sheen: [0.7, 1, 0.9], sheenStrength: 0.65, glass: true,
  },
};

const STATUS = {
  steel: 'Brushed steel finish selected.',
  gold: 'Gold finish selected.',
  glass: 'Colored glass finish selected.',
};

/* ---------- Small helpers ---------- */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeInOut = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const track = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = `${px}px`; };

function rng(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ---------- Texture painting (2D canvas) ---------- */
function paintBase(ctx, v, seed) {
  const { width: w, height: h } = ctx.canvas;
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  v.base.forEach((c, i) => g.addColorStop(i / (v.base.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rand = rng(seed);
  if (v.brush > 0) {
    for (let y = 0; y < h; y++) {
      const a = (rand() * v.brush).toFixed(3);
      ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      ctx.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = `rgba(255,255,255,${(rand() * v.brush * 1.4).toFixed(3)})`;
      ctx.fillRect(rand() * w, rand() * h, 80 + rand() * 520, 1);
    }
  } else {
    const r = ctx.createRadialGradient(w * 0.25, h * 0.2, 0, w * 0.25, h * 0.2, w * 0.8);
    r.addColorStop(0, 'rgba(255,255,255,0.16)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, w, h);
  }
  // Guilloche: fine security waves across the lower half.
  ctx.save();
  ctx.strokeStyle = v.guilloche;
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 26; k++) {
    ctx.beginPath();
    for (let x = 0; x <= w; x += 16) {
      const y = h * 0.62 + Math.sin((x / w) * Math.PI * 3 + k * 0.24) * h * 0.16 + (k - 13) * 7;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function paintBumpBase(ctx, v, seed) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, w, h);
  if (v.brush > 0) {
    const rand = rng(seed + 3);
    for (let y = 0; y < h; y++) {
      const g = 128 + Math.round((rand() - 0.5) * 14);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.fillRect(0, y, w, 1);
    }
  }
}

function drawEmblem(ctx, x, y, r, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = r * 0.13;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.48, y + r * 0.45);
  ctx.lineTo(x, y - r * 0.55);
  ctx.lineTo(x + r * 0.48, y + r * 0.45);
  ctx.moveTo(x - r * 0.26, y + r * 0.12);
  ctx.lineTo(x + r * 0.26, y + r * 0.12);
  ctx.stroke();
  ctx.restore();
}

function drawContactless(ctx, x, y, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    ctx.globalAlpha = 1 - i * 0.14;
    ctx.beginPath();
    ctx.arc(x - 20, y, 22 + i * 17, -0.85, 0.85);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNetwork(ctx, xRight, y, v, name) {
  ctx.save();
  ctx.textAlign = 'right';
  ctx.font = `italic 700 50px ${SANS}`;
  track(ctx, 2);
  ctx.fillStyle = v.ink;
  ctx.fillText(name, xRight, y);
  const tw = ctx.measureText(name).width;
  ctx.translate(xRight - tw - 52, y - 18);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = v.ink;
  ctx.fillRect(-15, -15, 30, 30);
  ctx.strokeStyle = v.accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(-2, -30, 30, 30);
  ctx.restore();
}

function drawHologram(ctx, x, y, w, h) {
  ctx.save();
  rr(ctx, x, y, w, h, 16);
  ctx.clip();
  const g = typeof ctx.createConicGradient === 'function'
    ? ctx.createConicGradient(0.8, x + w * 0.35, y + h * 0.6)
    : ctx.createLinearGradient(x, y, x + w, y + h);
  ['#ff7ad9', '#ffd66b', '#7dffcf', '#79c8ff', '#b98bff', '#ff7ad9'].forEach((c, i, a) => g.addColorStop(i / (a.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 10; i++) {
    ctx.beginPath();
    ctx.arc(x + w * 0.35, y + h * 0.6, i * 16, 0, Math.PI * 2);
    ctx.stroke();
  }
  drawEmblem(ctx, x + w * 0.7, y + h * 0.42, 34, 'rgba(255,255,255,0.85)');
  ctx.restore();
}

function paintFront(ctx, v, o, bump) {
  const w = ctx.canvas.width;
  ctx.save();
  if (bump) paintBumpBase(ctx, v, 7); else paintBase(ctx, v, 7);
  if (bump && 'filter' in ctx) ctx.filter = 'blur(2px)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Embossed: raised characters with a light top edge and a shadow below. In the bump map they are white.
  const emb = (text, x, y, maxW) => {
    if (bump) { ctx.fillStyle = '#ffffff'; ctx.fillText(text, x, y, maxW); return; }
    ctx.fillStyle = v.embossShade; ctx.fillText(text, x + 2.5, y + 3.5, maxW);
    ctx.fillStyle = v.embossLight; ctx.fillText(text, x - 1.5, y - 1.5, maxW);
    ctx.fillStyle = v.emboss; ctx.fillText(text, x, y, maxW);
  };
  // Engraved: cut into the surface, darker in the bump map.
  const eng = (text, x, y, maxW) => {
    if (bump) { ctx.fillStyle = '#4a4a4a'; ctx.fillText(text, x, y, maxW); return; }
    ctx.fillStyle = v.engraveLight; ctx.fillText(text, x, y + 2, maxW);
    ctx.fillStyle = v.ink; ctx.fillText(text, x, y, maxW);
  };

  track(ctx, 16);
  ctx.font = `700 62px ${SANS}`;
  eng(o.brand, 124, 172);
  const aw = ctx.measureText(o.brand).width;
  ctx.font = `400 62px ${SANS}`;
  eng(o.tier, 124 + aw + 24, 172);
  track(ctx, 0);
  drawEmblem(ctx, w - 168, 146, 54, bump ? '#4a4a4a' : v.ink);

  if (!bump) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 5;
    ctx.fillStyle = v.recess;
    rr(ctx, CHIP.x - 4, CHIP.y - 4, CHIP.w + 8, CHIP.h + 8, 26);
    ctx.fill();
    ctx.restore();
    drawContactless(ctx, CHIP.x + CHIP.w + 66, CHIP.y + CHIP.h / 2, v.ink);
    drawNetwork(ctx, w - 128, 898, v, o.network);
  }

  ctx.font = `600 24px ${SANS}`;
  track(ctx, 3);
  const label = T('VALID THRU');
  const lw = Math.min(250, ctx.measureText(label).width);
  if (!bump) { ctx.fillStyle = v.inkSoft; ctx.fillText(label, 560, 752, 250); }

  ctx.font = `700 96px ${MONO}`; track(ctx, 4); emb(o.number, 150, 652, w - 300);
  ctx.font = `700 54px ${MONO}`; track(ctx, 2); emb(o.expiry, 560 + lw + 22, 768);
  ctx.font = `700 56px ${MONO}`; track(ctx, 4); emb(T(o.holder), 150, 900, 860);
  ctx.restore();
}

function paintBack(ctx, v, o, bump) {
  const { width: w } = ctx.canvas;
  ctx.save();
  if (bump) {
    paintBumpBase(ctx, v, 11);
    ctx.fillStyle = '#767676';
    ctx.fillRect(0, 110, w, 190);
    ctx.fillStyle = '#8e8e8e';
    rr(ctx, 124, 390, 860, 118, 10); ctx.fill();
    rr(ctx, 1004, 390, 170, 118, 10); ctx.fill();
    ctx.restore();
    return;
  }
  paintBase(ctx, v, 11);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  const sg = ctx.createLinearGradient(0, 110, 0, 300);
  sg.addColorStop(0, '#1a1a1c'); sg.addColorStop(0.5, '#070708'); sg.addColorStop(1, '#141416');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 110, w, 190);

  ctx.font = `600 22px ${SANS}`; track(ctx, 3);
  ctx.fillStyle = v.inkSoft;
  ctx.fillText(T('AUTHORIZED SIGNATURE'), 124, 372, 820);
  track(ctx, 0);

  ctx.save();
  ctx.fillStyle = '#f1efe8';
  rr(ctx, 124, 390, 860, 118, 10); ctx.fill(); ctx.clip();
  ctx.strokeStyle = 'rgba(30,30,40,0.07)';
  ctx.lineWidth = 6;
  for (let x = 60; x < 1100; x += 22) { ctx.beginPath(); ctx.moveTo(x, 380); ctx.lineTo(x - 140, 520); ctx.stroke(); }
  ctx.strokeStyle = '#2c3a96';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const x = 170 + t * 430;
    const y = 452 - Math.sin(t * Math.PI * 7) * 22 * (1 - t * 0.4) - Math.sin(t * Math.PI * 2.2) * 10;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.moveTo(190, 486);
  ctx.quadraticCurveTo(420, 470, 640, 482);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  rr(ctx, 1004, 390, 170, 118, 10); ctx.fill();
  ctx.font = `italic 700 52px ${MONO}`;
  ctx.fillStyle = '#1b1b1b';
  ctx.fillText(o.cvv, 1038, 466);

  drawHologram(ctx, 1240, 360, 236, 166);

  // These sentences name the fictional bank; keep them in sync with OPTIONS.brand and pt.js.
  ctx.font = `400 27px ${SANS}`;
  ctx.fillStyle = v.inkSoft;
  ctx.fillText(T('This card is issued by Kessaro Private Bank and remains its property.'), 124, 620, w - 248);
  ctx.fillText(T('If found, please return it to any Kessaro branch.'), 124, 664, w - 248);
  ctx.font = `600 27px ${SANS}`;
  ctx.fillStyle = v.ink;
  ctx.fillText(T('Card services, 24 hours'), 124, 744, 700);
  ctx.font = `700 30px ${MONO}`;
  ctx.fillText(o.servicePhone, 124, 790);

  const wordmark = `${o.brand} ${o.tier}`;
  ctx.font = `700 34px ${SANS}`; track(ctx, 10);
  ctx.fillStyle = v.engraveLight; ctx.fillText(wordmark, 124, 907);
  ctx.fillStyle = v.ink; ctx.fillText(wordmark, 124, 905);
  ctx.font = `700 34px ${MONO}`; track(ctx, 4);
  ctx.textAlign = 'right';
  ctx.fillStyle = v.inkSoft;
  ctx.fillText(`•••• ${o.number.slice(-4)}`, w - 124, 905);
  ctx.restore();
}

function paintChip(ctx) {
  const { width: w, height: h } = ctx.canvas;
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#f6dc8c'); g.addColorStop(0.45, '#c9a23e'); g.addColorStop(0.7, '#efd07a'); g.addColorStop(1, '#a88429');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(92,66,12,0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  rr(ctx, 10, 10, w - 20, h - 20, 26); ctx.stroke();
  const cx = w / 2, cy = h / 2;
  rr(ctx, cx - 48, cy - 40, 96, 80, 16); ctx.stroke();
  ctx.beginPath();
  for (const y of [h * 0.34, h * 0.66]) { ctx.moveTo(10, y); ctx.lineTo(cx - 48, y); ctx.moveTo(cx + 48, y); ctx.lineTo(w - 10, y); }
  ctx.moveTo(cx, 10); ctx.lineTo(cx, cy - 40);
  ctx.moveTo(cx, cy + 40); ctx.lineTo(cx, h - 10);
  ctx.stroke();
}

/* ---------- three.js scene ---------- */
function roundedRectShape(THREE, w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

// ShapeGeometry UVs equal the shape coordinates; remap them to 0..1 so a canvas covers the face exactly.
function fitUV(geo, w, h) {
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h);
  uv.needsUpdate = true;
}

// A dark studio with bright strip lights, baked into a PMREM environment. The metal reflects these strips.
function buildStudio(THREE) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: 0x141416, side: THREE.BackSide })));
  const panel = (w, h, color, power, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(16, 5, 0xffffff, 2.4, 0, 9, 6);
  panel(1.6, 14, 0xffffff, 5, -8, 1, 7);
  panel(1.2, 14, 0xfff0dc, 3.2, 8, -1, 6);
  panel(10, 6, 0xd9dde6, 0.9, 0, 0, 14);
  panel(12, 1.2, 0x00e5a0, 2, 0, -8, 5);
  panel(12, 8, 0x6f7f99, 0.5, 0, 2, -12);
  return s;
}

function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
  });
}

const SHEEN_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The signature highlight: a narrow bright core, a soft halo and a thin trailing glint on a diagonal,
// broken into fine horizontal lines on brushed finishes. Composited with screen blending and capped below
// white, so the embossed number and name stay readable while the highlight passes over them.
const SHEEN_FRAG = /* glsl */`
uniform float uPos;
uniform float uStrength;
uniform float uGrain;
uniform vec3 uTint;
uniform vec2 uTilt;
varying vec2 vUv;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
void main() {
  float s = vUv.x * 0.78 + vUv.y * 0.42 + uTilt.x * 0.35 - uTilt.y * 0.25;
  float d = s - uPos;
  float core = exp(-d * d * 620.0);
  float glow = exp(-d * d * 55.0) * 0.16;
  float trail = exp(-(d + 0.09) * (d + 0.09) * 1400.0) * 0.35;
  float lines = mix(1.0, 0.6 + 0.7 * hash(floor(vUv.y * 540.0)), uGrain);
  vec3 c = uTint * (core + glow + trail) * lines * uStrength;
  gl_FragColor = vec4(min(c, vec3(0.82)), 0.0);
}`;

export function createCardScene(THREE, host, opts = {}) {
  const mq = opts.reducedMotion || null;
  const reduced = () => !!(mq && mq.matches);
  const o = { ...OPTIONS, ...(opts.content || {}) };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping !== undefined ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.5, 60);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const studio = buildStudio(THREE);
  const envRT = pmrem.fromScene(studio, 0.04);
  scene.environment = envRT.texture;
  disposeTree(studio);
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(-3, 4, 6);
  scene.add(key);

  /* Canvas textures */
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const cv = {
    front: makeCanvas(TEX.w, TEX.h), back: makeCanvas(TEX.w, TEX.h),
    frontBump: makeCanvas(TEX.w, TEX.h), backBump: makeCanvas(TEX.w, TEX.h), chip: makeCanvas(320, 248),
  };
  const ctx = {};
  for (const k of Object.keys(cv)) ctx[k] = cv[k].getContext('2d');
  const makeTex = (c, color) => {
    const t = new THREE.CanvasTexture(c);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };
  const tex = {
    front: makeTex(cv.front, true), back: makeTex(cv.back, true),
    frontBump: makeTex(cv.frontBump, false), backBump: makeTex(cv.backBump, false), chip: makeTex(cv.chip, true),
  };
  paintChip(ctx.chip);
  tex.chip.needsUpdate = true;

  /* Geometry */
  const shape = roundedRectShape(THREE, CARD.w, CARD.h, CARD.radius);
  const faceGeo = new THREE.ShapeGeometry(shape, 18);
  fitUV(faceGeo, CARD.w, CARD.h);
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: CARD.depth, bevelEnabled: false, curveSegments: 18 });
  bodyGeo.translate(0, 0, -CARD.depth / 2);
  const chipW = (CHIP.w / TEX.w) * CARD.w, chipH = (CHIP.h / TEX.h) * CARD.h;
  const chipGeo = new THREE.ShapeGeometry(roundedRectShape(THREE, chipW, chipH, chipH * 0.14), 6);
  fitUV(chipGeo, chipW, chipH);

  /* Materials */
  const frontMat = new THREE.MeshPhysicalMaterial({ map: tex.front, bumpMap: tex.frontBump, bumpScale: 1.2 });
  const backMat = new THREE.MeshPhysicalMaterial({ map: tex.back, bumpMap: tex.backBump, bumpScale: 1.2 });
  const edgeMat = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.22 });
  const capMat = new THREE.MeshBasicMaterial({ visible: false }); // the extrusion caps sit under the textured faces
  const chipMat = new THREE.MeshPhysicalMaterial({ map: tex.chip, metalness: 1, roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.2 });
  const sheenMat = new THREE.ShaderMaterial({
    uniforms: {
      uPos: { value: 2 }, uStrength: { value: 0.75 }, uGrain: { value: 1 },
      uTint: { value: new THREE.Color(1, 1, 1) }, uTilt: { value: new THREE.Vector2() },
    },
    vertexShader: SHEEN_VERT,
    fragmentShader: SHEEN_FRAG,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    // Screen blend: result = src + dst * (1 - src), which brightens without flattening light text into white.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcColorFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });

  /* Card: tilt group (pointer) > flip group (click) > meshes */
  const tilt = new THREE.Group();
  const flipper = new THREE.Group();
  tilt.add(flipper);
  scene.add(tilt);
  const zFace = CARD.depth / 2 + 0.0005;
  const body = new THREE.Mesh(bodyGeo, [capMat, edgeMat]);
  const front = new THREE.Mesh(faceGeo, frontMat);
  front.position.z = zFace;
  const back = new THREE.Mesh(faceGeo, backMat);
  back.rotation.y = Math.PI;
  back.position.z = -zFace;
  const chip = new THREE.Mesh(chipGeo, chipMat);
  chip.position.set(((CHIP.x + CHIP.w / 2) / TEX.w) * CARD.w - CARD.w / 2, CARD.h / 2 - ((CHIP.y + CHIP.h / 2) / TEX.h) * CARD.h, zFace + 0.0013);
  const sheenFront = new THREE.Mesh(faceGeo, sheenMat);
  sheenFront.position.z = zFace + 0.0025;
  const sheenBack = new THREE.Mesh(faceGeo, sheenMat);
  sheenBack.rotation.y = Math.PI;
  sheenBack.position.z = -zFace - 0.0025;
  front.renderOrder = back.renderOrder = 1;
  chip.renderOrder = 2;
  sheenFront.renderOrder = sheenBack.renderOrder = 3;
  flipper.add(body, front, back, chip, sheenFront, sheenBack);

  let current = VARIANTS[OPTIONS.variant];
  function applyVariant(name) {
    const v = VARIANTS[name] || VARIANTS[OPTIONS.variant];
    current = v;
    paintFront(ctx.front, v, o, false);
    paintFront(ctx.frontBump, v, o, true);
    paintBack(ctx.back, v, o, false);
    paintBack(ctx.backBump, v, o, true);
    for (const t of [tex.front, tex.back, tex.frontBump, tex.backBump]) t.needsUpdate = true;
    for (const m of [frontMat, backMat]) {
      m.metalness = v.metalness;
      m.roughness = v.roughness;
      m.anisotropy = v.anisotropy;
      m.clearcoat = v.clearcoat;
      m.clearcoatRoughness = v.clearcoatRoughness;
      m.transparent = v.glass;
      m.needsUpdate = true;
    }
    edgeMat.color.set(v.edge);
    edgeMat.metalness = v.glass ? 0.1 : 1;
    edgeMat.roughness = v.glass ? 0.12 : 0.22;
    edgeMat.transparent = v.glass;
    edgeMat.opacity = v.glass ? 0.85 : 1;
    edgeMat.emissive.set(v.glass ? v.edge : '#000000');
    edgeMat.emissiveIntensity = v.glass ? 0.25 : 0;
    edgeMat.needsUpdate = true;
    sheenMat.uniforms.uTint.value.setRGB(v.sheen[0], v.sheen[1], v.sheen[2]);
    sheenMat.uniforms.uGrain.value = v.glass ? 0 : 1;
  }

  /* Motion state */
  const st = { rx: 0, ry: 0, px: 0, py: 0, hover: false, hoverMix: 0, time: 0, sweep: OPTIONS.sweepEvery - 0.6, flip: 0, flipTarget: 0, flipVel: 0 };
  if (opts.flipped) st.flip = st.flipTarget = Math.PI;

  function update(dt) {
    const u = sheenMat.uniforms;
    if (reduced()) {
      st.hover = false; st.hoverMix = 0;
      st.flip = st.flipTarget; st.flipVel = 0;
      tilt.rotation.set(-0.06, 0.16, 0);
      tilt.position.set(0, 0, 0);
      flipper.rotation.set(0, st.flip, 0);
      u.uPos.value = 0.55;
      u.uStrength.value = current.sheenStrength * 0.55;
      u.uTilt.value.set(0.16, -0.06);
      key.position.set(-3, 4, 6);
      if (scene.environmentRotation) scene.environmentRotation.y = 0;
      return;
    }
    st.time += dt;
    const damp = rate => 1 - Math.exp(-rate * dt);
    st.hoverMix += ((st.hover ? 1 : 0) - st.hoverMix) * damp(5);
    const float = OPTIONS.idleFloat;
    const tx = st.hover ? st.py * OPTIONS.tiltX : float ? Math.sin(st.time * 0.7) * 0.07 - 0.04 : 0;
    const ty = st.hover ? st.px * OPTIONS.tiltY : float ? Math.sin(st.time * 0.45) * 0.16 + 0.08 : 0;
    st.rx += (tx - st.rx) * damp(6);
    st.ry += (ty - st.ry) * damp(6);

    // Flip: a damped spring with a small overshoot; the card lifts toward the camera mid-turn.
    st.flipVel += (st.flipTarget - st.flip) * 95 * dt;
    st.flipVel *= Math.exp(-12.5 * dt);
    st.flip += st.flipVel * dt;
    const lift = Math.abs(Math.sin(st.flip));
    tilt.rotation.set(st.rx, st.ry, 0);
    tilt.position.set(0, float ? Math.sin(st.time * 0.9) * 0.035 * (1 - st.hoverMix) : 0, lift * 0.5);
    flipper.rotation.set(-lift * 0.1, st.flip, 0);

    // Sheen: an automatic sweep every sweepEvery seconds, blended toward the pointer while hovering.
    st.sweep += dt;
    if (st.sweep >= OPTIONS.sweepEvery) st.sweep = 0;
    const k = st.sweep / OPTIONS.sweepDuration;
    const auto = k < 1 ? -0.45 + easeInOut(k) * 2.1 : 1.8;
    const follow = 0.6 + st.px * 0.5 + st.py * 0.15;
    u.uPos.value = auto + (follow - auto) * st.hoverMix;
    u.uStrength.value = current.sheenStrength;
    u.uTilt.value.set(st.ry, st.rx);
    key.position.set(-3 + st.px * 4 * st.hoverMix, 4 - st.py * 3 * st.hoverMix, 6);
    if (scene.environmentRotation) scene.environmentRotation.y = Math.sin(st.time * 0.3) * 0.25;
  }

  /* Size */
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    const distH = (CARD.h * 1.55) / 2 / half;
    const distW = (CARD.w * 1.3) / 2 / (half * camera.aspect);
    camera.position.set(0, 0, Math.max(distH, distW));
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }

  /* Loop: runs only while visible, on screen and without reduced motion; otherwise renders single frames on change. */
  let raf = 0, last = 0, inView = true, destroyed = false;
  const shouldRun = () => !destroyed && inView && !document.hidden && !reduced();
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 0;
    last = now;
    update(dt);
    renderer.render(scene, camera);
    if (shouldRun()) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  const kick = () => { if (!raf && !destroyed) raf = requestAnimationFrame(frame); };

  const io = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => { inView = entries[entries.length - 1].isIntersecting; kick(); })
    : null;
  if (io) io.observe(host);
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { resize(); kick(); }) : null;
  const onWinResize = () => { resize(); kick(); };
  if (ro) ro.observe(host); else window.addEventListener('resize', onWinResize);
  const onVisibility = () => kick();
  document.addEventListener('visibilitychange', onVisibility);
  const onReduce = () => { st.hover = false; kick(); };
  if (mq && typeof mq.addEventListener === 'function') mq.addEventListener('change', onReduce);
  const onLost = e => { e.preventDefault(); if (typeof opts.onContextLost === 'function') opts.onContextLost(); };
  canvas.addEventListener('webglcontextlost', onLost);

  applyVariant(opts.variant || OPTIONS.variant);
  resize();
  // Draw the first frame synchronously, so the canvas is complete the moment the page swaps out the CSS card.
  update(0);
  renderer.render(scene, camera);
  kick();

  return {
    setVariant(name) {
      applyVariant(name);
      if (!reduced()) st.sweep = 0;
      kick();
    },
    setFlipped(flipped) {
      const showingBack = Math.round(st.flipTarget / Math.PI) % 2 === 1;
      if (!!flipped !== showingBack) st.flipTarget += Math.PI; // always turns the same way
      kick();
    },
    setPointer(nx, ny, active) {
      st.px = clamp(nx, -1, 1);
      st.py = clamp(ny, -1, 1);
      st.hover = !!active && !reduced();
      kick();
    },
    sweep() { if (!reduced()) { st.sweep = 0; kick(); } },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (io) io.disconnect();
      if (ro) ro.disconnect(); else window.removeEventListener('resize', onWinResize);
      document.removeEventListener('visibilitychange', onVisibility);
      if (mq && typeof mq.removeEventListener === 'function') mq.removeEventListener('change', onReduce);
      canvas.removeEventListener('webglcontextlost', onLost);
      [faceGeo, bodyGeo, chipGeo].forEach(g => g.dispose());
      [frontMat, backMat, edgeMat, capMat, chipMat, sheenMat].forEach(m => m.dispose());
      Object.values(tex).forEach(t => t.dispose());
      envRT.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}

/* ---------- Page wiring ---------- */
function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

function fontsReady() {
  if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
  const loads = Promise.all([
    document.fonts.load(`700 64px ${SANS}`),
    document.fonts.load(`400 64px ${SANS}`),
    document.fonts.load(`700 64px ${MONO}`),
  ]).catch(() => {});
  return Promise.race([loads, new Promise(resolve => setTimeout(resolve, 1800))]);
}

function setup(root) {
  const hit = root.querySelector('[data-card-hit]');
  const host = root.querySelector('[data-gl-host]');
  const fbCard = root.querySelector('[data-fb-card]');
  const flipBtn = root.querySelector('[data-flip]');
  const flipLabel = root.querySelector('[data-flip-label]');
  const status = root.querySelector('[data-status]');
  const radios = Array.from(root.querySelectorAll('input[name="finish"]'));
  if (!hit || !host) return;

  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(mq && mq.matches);
  const initial = radios.find(r => r.checked);
  const state = { variant: initial && VARIANTS[initial.value] ? initial.value : OPTIONS.variant, flipped: false };
  let card = null;

  const say = msg => { if (status) status.textContent = T(msg); };

  function setFlipped(flipped) {
    state.flipped = flipped;
    root.classList.toggle('is-flipped', flipped);
    hit.setAttribute('aria-label', T(flipped ? 'Kessaro Noir card, back side. Activate to flip.' : 'Kessaro Noir card, front side. Activate to flip.'));
    if (flipLabel) flipLabel.textContent = T(flipped ? 'Show front' : 'Show back');
    say(flipped ? 'Showing the back of the card.' : 'Showing the front of the card.');
    if (card) card.setFlipped(flipped);
  }

  function setVariant(name, announce) {
    if (!VARIANTS[name]) return;
    state.variant = name;
    root.dataset.variant = name;
    if (card) card.setVariant(name);
    if (announce) say(STATUS[name]);
  }

  function resetFallbackTilt() {
    if (!fbCard) return;
    fbCard.style.removeProperty('--rx');
    fbCard.style.removeProperty('--ry');
  }

  hit.addEventListener('click', () => setFlipped(!state.flipped));
  if (flipBtn) flipBtn.addEventListener('click', () => setFlipped(!state.flipped));
  radios.forEach(r => r.addEventListener('change', () => { if (r.checked) setVariant(r.value, true); }));
  hit.addEventListener('focus', () => { if (card && hit.matches(':focus-visible')) card.sweep(); });

  hit.addEventListener('pointermove', e => {
    const r = hit.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
    const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
    if (card) { card.setPointer(nx, ny, true); return; }
    if (fbCard && !reduced()) {
      fbCard.style.setProperty('--rx', `${(-ny * 10).toFixed(2)}deg`);
      fbCard.style.setProperty('--ry', `${(nx * 14).toFixed(2)}deg`);
    }
  });
  const leave = () => { if (card) card.setPointer(0, 0, false); resetFallbackTilt(); };
  hit.addEventListener('pointerleave', leave);
  hit.addEventListener('pointercancel', leave);
  if (mq && typeof mq.addEventListener === 'function') mq.addEventListener('change', resetFallbackTilt);

  // Pauses the CSS sheen of the fallback card while the stage is off screen.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      root.classList.toggle('is-offscreen', !entries[entries.length - 1].isIntersecting);
    }).observe(root);
  }

  function showFallback() {
    root.classList.remove('is-3d');
    root.classList.add('no-webgl');
  }

  async function init3d() {
    if (!webglAvailable()) { showFallback(); return; }
    let THREE;
    try {
      [THREE] = await Promise.all([import('three'), fontsReady()]);
    } catch {
      showFallback();
      return;
    }
    try {
      card = createCardScene(THREE, host, {
        variant: state.variant,
        flipped: state.flipped,
        reducedMotion: mq,
        onContextLost: () => { if (card) { card.destroy(); card = null; } showFallback(); },
      });
    } catch {
      card = null;
      host.textContent = '';
      showFallback();
      return;
    }
    resetFallbackTilt();
    root.classList.add('is-3d');
  }

  window.addEventListener('pagehide', e => { if (!e.persisted && card) { card.destroy(); card = null; } });

  setVariant(state.variant, false);
  init3d();
}

const stageRoot = document.querySelector('[data-card-stage]');
if (stageRoot) setup(stageRoot);
