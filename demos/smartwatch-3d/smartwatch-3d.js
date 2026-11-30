/* Horvane One · 3D smartwatch showcase.
   A three.js watch built from primitives with a live canvas face on the visitor's local time,
   and a CSS watch carrying the same canvas face: a poster while three.js loads, and the flat
   preview when WebGL or the CDN is unavailable. */

const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-smartwatch]';
const FONT = '"Sora", ui-sans-serif, system-ui, sans-serif';
const FACE_W = 512;                   // face canvas; must keep the 4:5 ratio of DISPLAY.w : DISPLAY.h
const FACE_H = 640;
const FACE_FPS = 30;                  // redraw rate of the sweeping second hand and the seconds bar
const COLORS = { accent: '#FF5E3A', teal: '#00C2A8', ink: '#F2F2F2', dim: '#8C8C93' };
const BANDS = {
  ember:    { name: 'Ember',    color: '#FF5E3A', glow: '#FF5E3A' },
  lagoon:   { name: 'Lagoon',   color: '#00C2A8', glow: '#00C2A8' },
  graphite: { name: 'Graphite', color: '#4A4A50', glow: '#8A8A92' },
  chalk:    { name: 'Chalk',    color: '#E8E5DF', glow: '#D9D2C5' },
};
const FACES = { arcs: 'Arcs', analog: 'Analog', bold: 'Bold' };
const DEFAULT_BAND = 'ember';
const DEFAULT_FACE = 'arcs';
const HEART_RATE = 72;
const STEPS = 8412;
const BATTERY = 86;
const ARC_START = Math.PI * 0.75;     // Arcs face: open 270° gauges running from 7:30 round to 4:30
const ARC_SWEEP = Math.PI * 1.5;

const START_YAW = -0.55;              // radians; negative turns the crown side toward the camera
const START_PITCH = 0.1;
const ENTRANCE_YAW = -0.9;            // extra turn the watch eases out of when it first appears
const ENTRANCE_LIFT = -0.25;
const PITCH_LIMIT = 0.55;
const DRAG_SPEED = 0.008;             // radians per pixel
const KEY_STEP = 0.26;
const INERTIA = 0.94;                 // velocity kept per 60 Hz frame after release
const FOLLOW = 0.12;                  // share of the remaining angle covered per 60 Hz frame
const FLOAT_AMPLITUDE = 0.07;
const FLOAT_SPEED = 0.9;
const SWAY = 0.05;
const RING_FILL_MS = 1400;            // how long the gauges take to fill after the face changes
const BAND_TWEEN = 0.08;
const FOV = 30;
const EXPOSURE = 0.95;
const FRAME_RADIUS = 1.62;            // scene radius kept inside the frame at any aspect ratio
const MAX_DPR = 2;
const FALLBACK_PARAM = 'fallback';    // ?fallback=1 forces the CSS watch

/* Model dimensions, scene units */
const CASE = { w: 1.38, h: 1.7, r: 0.36, depth: 0.26, bevel: 0.1 };
const DISPLAY = { w: 1.18, h: 1.475, r: 0.26 };
const STRAP = { width: 1.22, thickness: 0.11, ry: 1.25, rz: 1.0, zc: -0.75, start: 0.8, steps: 360, sides: 32, ridgeEvery: 6, ridgeDepth: 0.012 };
const CLASP = { w: 1.3, h: 0.24, r: 0.08, depth: 0.06, bevel: 0.03, sink: 0.04 }; // sink: how far it sits into the outer face of the strap
const PUSHER = { r: 0.055, length: 0.07, ys: [-0.1, -0.38] }; // two round side pushers below the crown
const PIVOT_Z = 0.55;                 // pushes the case forward so rotation centers on the whole loop

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- Time and text ---------- */
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
const HOUR12 = (() => {
  try {
    const o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
    if (typeof o.hour12 === 'boolean') return o.hour12;
    return o.hourCycle === 'h12' || o.hourCycle === 'h11';
  } catch { return false; }
})();
const weekdayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'short' });
const numberFmt = new Intl.NumberFormat(LOCALE);
// Localized zone name ("Brasilia Time" / "Horário de Brasília"); older engines reject longGeneric.
const zoneFmt = (() => {
  try { return new Intl.DateTimeFormat(LOCALE, { timeZoneName: 'longGeneric' }); } catch { return null; }
})();

function timeParts(d) {
  const hours24 = d.getHours();
  const h = HOUR12 ? (hours24 % 12 || 12) : hours24;
  return {
    hours24, h, hh: String(h).padStart(2, '0'), minutes: d.getMinutes(),
    mm: String(d.getMinutes()).padStart(2, '0'), s: d.getSeconds(), ms: d.getMilliseconds(),
    suffix: HOUR12 ? (hours24 < 12 ? 'AM' : 'PM') : '',
  };
}
const clockText = p => (HOUR12 ? `${p.h}:${p.mm} ${p.suffix}` : `${p.hh}:${p.mm}`);
const dateText = d => `${weekdayFmt.format(d).replace(/\./g, '').toUpperCase()} ${d.getDate()}`;

function zoneText(d) {
  const off = -d.getTimezoneOffset();
  const mins = Math.abs(off) % 60;
  const utc = `UTC${off >= 0 ? '+' : '−'}${Math.floor(Math.abs(off) / 60)}${mins ? ':' + String(mins).padStart(2, '0') : ''}`;
  let name = '';
  if (zoneFmt && typeof zoneFmt.formatToParts === 'function') {
    try {
      const part = zoneFmt.formatToParts(d).find(p => p.type === 'timeZoneName');
      name = part ? part.value : '';
    } catch { name = ''; }
  }
  // Zones without a generic name come back as an offset; the UTC label already says that.
  return name && !/^(GMT|UTC)/.test(name) ? `${name} · ${utc}` : utc;
}

/* ---------- Watch face (2D canvas, shared by the 3D texture and the CSS watch) ---------- */
function createFaceCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  canvas.setAttribute('aria-hidden', 'true');
  return { canvas, ctx: canvas.getContext('2d') };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function withSpacing(ctx, px, draw) {
  const has = 'letterSpacing' in ctx;
  if (has) ctx.letterSpacing = `${px}px`;
  draw();
  if (has) ctx.letterSpacing = '0px';
}

// A dimmed track plus a filled share of it; a full circle by default, an open gauge when sweep < TAU.
function drawGauge(ctx, x, y, r, width, progress, color, start = -Math.PI / 2, sweep = TAU) {
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.22;
  ctx.beginPath(); ctx.arc(x, y, r, start, start + sweep); ctx.stroke();
  ctx.globalAlpha = 1;
  if (progress > 0.002) {
    ctx.beginPath(); ctx.arc(x, y, r, start, start + sweep * progress); ctx.stroke();
  }
}

function drawBattery(ctx, right, baseline) {
  const w = 32, h = 18, x = right - w - 6, y = baseline - 19;
  ctx.font = `600 22px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(`${BATTERY}%`, x - 10, baseline);
  ctx.strokeStyle = COLORS.dim;
  ctx.lineWidth = 2.5;
  roundRect(ctx, x, y, w, h, 5); ctx.stroke();
  ctx.fillStyle = COLORS.teal;
  roundRect(ctx, x + 3.5, y + 3.5, (w - 7) * BATTERY / 100, h - 7, 2.5); ctx.fill();
  ctx.fillStyle = COLORS.dim;
  ctx.fillRect(x + w + 1.5, y + 6, 3, 6);
}

function drawHand(ctx, cx, cy, angle, length, width, color, tail) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(0,0,0,.6)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, tail); ctx.lineTo(0, -length); ctx.stroke();
  ctx.restore();
}

function drawHeart(ctx, x, y, size, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-15, -3, -9, -16, 0, -7);
  ctx.bezierCurveTo(9, -16, 15, -3, 0, 7);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function drawArcsFace(ctx, d, p, k, showSeconds, activity) {
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 26px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(dateText(d), 48, 84);
  drawBattery(ctx, 464, 84);

  const time = `${HOUR12 ? p.h : p.hh}:${p.mm}`;
  ctx.font = `600 120px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(time, 248, 214);
  const edge = 248 + ctx.measureText(time).width / 2 + 10;
  ctx.font = `600 26px ${FONT}`;
  ctx.textAlign = 'left';
  if (showSeconds) { ctx.fillStyle = COLORS.accent; ctx.fillText(String(p.s).padStart(2, '0'), edge, 130); }
  if (p.suffix) { ctx.fillStyle = COLORS.dim; ctx.fillText(p.suffix, edge, 212); }

  const cx = 256, cy = 440;
  activity.slice(0, 3).forEach((a, i) =>
    drawGauge(ctx, cx, cy, 146 - i * 38, 28, Math.min(a.value / a.goal, 1) * k, a.color, ARC_START, ARC_SWEEP));

  // Energy readout inside the innermost gauge, counting up with the fill.
  const energy = activity[0];
  if (energy) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 40px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(numberFmt.format(Math.round(energy.value * k)), cx, cy - 6);
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    withSpacing(ctx, 3, () => ctx.fillText(T('KCAL'), cx, cy + 28));
    ctx.textBaseline = 'alphabetic';
  }
}

function drawAnalogFace(ctx, d, p, k, showSeconds, activity) {
  const cx = 256, cy = 320, R = 230;
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R + 60);
  bg.addColorStop(0, '#18181D');
  bg.addColorStop(1, '#000');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, FACE_W, FACE_H);

  ctx.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const a = i / 60 * TAU, major = i % 5 === 0, r0 = R - (major ? 28 : 12);
    ctx.strokeStyle = major ? COLORS.ink : 'rgba(242,242,242,.35)';
    ctx.lineWidth = major ? 6 : 2.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
    ctx.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R);
    ctx.stroke();
  }

  ctx.font = `600 44px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [['12', 0], ['3', 0.25], ['6', 0.5], ['9', 0.75]].forEach(([n, f]) =>
    ctx.fillText(n, cx + Math.sin(f * TAU) * (R - 64), cy - Math.cos(f * TAU) * (R - 64) + 2));

  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  withSpacing(ctx, 5, () => ctx.fillText(T('HORVANE'), cx, cy - 100));
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(dateText(d), cx, cy - 68);

  const energy = activity[0];
  if (energy) {
    const ratio = Math.min(energy.value / energy.goal, 1);
    drawGauge(ctx, cx, cy + 96, 32, 9, ratio * k, energy.color);
    ctx.font = `600 18px ${FONT}`;
    ctx.fillStyle = COLORS.ink;
    ctx.fillText(`${Math.round(ratio * 100 * k)}%`, cx, cy + 97);
  }
  ctx.textBaseline = 'alphabetic';

  const hourA = ((p.hours24 % 12) + p.minutes / 60 + p.s / 3600) / 12 * TAU;
  const minA = (p.minutes + p.s / 60) / 60 * TAU;
  drawHand(ctx, cx, cy, hourA, 128, 14, COLORS.ink, 0);
  drawHand(ctx, cx, cy, minA, 196, 9, COLORS.ink, 0);
  if (showSeconds) drawHand(ctx, cx, cy, (p.s + p.ms / 1000) / 60 * TAU, 212, 3.5, COLORS.accent, 40);
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath(); ctx.arc(cx, cy, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = COLORS.accent;
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.fill();
}

function drawBoldFace(ctx, d, p, k, showSeconds) {
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `700 228px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(p.hh, 28, 262);
  ctx.fillStyle = COLORS.accent;
  ctx.fillText(p.mm, 28, 488);

  ctx.textAlign = 'right';
  drawHeart(ctx, 388, 128, 24, COLORS.teal);
  ctx.font = `600 46px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(String(HEART_RATE), 476, 150);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(T('BPM'), 476, 180);

  ctx.font = `600 34px ${FONT}`;
  ctx.fillStyle = COLORS.ink;
  ctx.fillText(numberFmt.format(STEPS), 476, 300);
  ctx.font = `600 18px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(T('STEPS'), 476, 328);
  if (p.suffix) {
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(p.suffix, 476, 440);
  }

  ctx.textAlign = 'left';
  ctx.font = `600 24px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(dateText(d), 48, 566);
  if (showSeconds) {
    const x = 48, w = 416, y = 594;
    ctx.fillStyle = 'rgba(242,242,242,.14)';
    roundRect(ctx, x, y, w, 6, 3); ctx.fill();
    ctx.fillStyle = COLORS.teal;
    roundRect(ctx, x, y, Math.max(6, w * (p.s + p.ms / 1000) / 60), 6, 3); ctx.fill();
  }
}

function drawFace(ctx, style, d, ringK, showSeconds, activity) {
  const p = timeParts(d);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  if (style === 'analog') drawAnalogFace(ctx, d, p, ringK, showSeconds, activity);
  else if (style === 'bold') drawBoldFace(ctx, d, p, ringK, showSeconds);
  else drawArcsFace(ctx, d, p, ringK, showSeconds, activity);
  ctx.restore();
}

function readActivity(root) {
  return [...root.querySelectorAll('[data-ring]')].map(el => {
    const value = Number(el.dataset.value) || 0;
    const goal = Number(el.dataset.goal) || 1;
    const color = el.dataset.color || COLORS.accent;
    el.style.setProperty('--p', String(Math.min(value / goal, 1)));
    el.style.setProperty('--c', color);
    return { value, goal, color };
  });
}

function hasWebGL2() {
  try {
    if (!('WebGL2RenderingContext' in window)) return false;
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch { return false; }
}

function observeVisibility(target, onChange) {
  if (!('IntersectionObserver' in window)) return null;
  const io = new IntersectionObserver(([entry]) => onChange(entry.isIntersecting), { rootMargin: '80px' });
  io.observe(target);
  return io;
}

/* ---------- three.js scene ---------- */
async function createScene(env) {
  const [THREE, { RoomEnvironment }, { mergeVertices }] = await Promise.all([
    import('three'),
    import('three/addons/environments/RoomEnvironment.js'),
    import('three/addons/utils/BufferGeometryUtils.js'),
  ]);
  const { viewer, canvas, face, state, isReduced, paintFace, onLost } = env;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  // Neutral keeps the band colors close to their swatches; ACES washes saturated hues toward pastel.
  renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;

  const disposables = [];
  const track = o => { disposables.push(o); return o; };
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTexture = pmrem.fromScene(room, 0.04).texture;
  if (typeof room.dispose === 'function') room.dispose();
  pmrem.dispose();
  scene.environment = envTexture;
  scene.environmentIntensity = 0.85;

  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(3, 5, 6);
  const rim = new THREE.DirectionalLight(BANDS[state.band].glow, 4);
  rim.position.set(-5, 2, -4);
  const fill = new THREE.DirectionalLight(COLORS.teal, 1.6);
  fill.position.set(5, -2, -3);
  scene.add(key, rim, fill);

  const faceTexture = track(new THREE.CanvasTexture(face.canvas));
  faceTexture.colorSpace = THREE.SRGBColorSpace;
  faceTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const mats = {
    case: track(new THREE.MeshPhysicalMaterial({ color: '#2C2C31', metalness: 0.9, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25 })),
    knurl: track(new THREE.MeshPhysicalMaterial({ color: '#3B3B42', metalness: 0.95, roughness: 0.35, flatShading: true })),
    accent: track(new THREE.MeshStandardMaterial({ color: COLORS.accent, emissive: COLORS.accent, emissiveIntensity: 0.35, roughness: 0.4 })),
    sensorLed: track(new THREE.MeshStandardMaterial({ color: COLORS.teal, emissive: COLORS.teal, emissiveIntensity: 0.6, roughness: 0.4 })),
    bezel: track(new THREE.MeshPhysicalMaterial({ color: '#050507', roughness: 0.2, metalness: 0, clearcoat: 1 })),
    face: track(new THREE.MeshBasicMaterial({ map: faceTexture, toneMapped: false })),
    // Black diffuse plus additive blending leaves only the reflections: a glass sheen over the face.
    glass: track(new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.06, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })),
    sensor: track(new THREE.MeshPhysicalMaterial({ color: '#111114', roughness: 0.15, clearcoat: 1 })),
    // Sheen tinted with the band color reads as woven fabric without bleaching the hue.
    band: track(new THREE.MeshPhysicalMaterial({ color: BANDS[state.band].color, roughness: 0.62, metalness: 0, sheen: 0.35, sheenRoughness: 0.55, sheenColor: BANDS[state.band].color, clearcoat: 0.12, clearcoatRoughness: 0.5 })),
    shadow: null,
  };

  const roundedShape = (w, h, r) => {
    const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  };
  // ExtrudeGeometry is not indexed, so its bevel shades in facets; merging gives smooth normals.
  const smoothExtrude = (shape, opts) => {
    const raw = new THREE.ExtrudeGeometry(shape, opts);
    raw.deleteAttribute('normal');
    raw.deleteAttribute('uv');
    const merged = mergeVertices(raw, 1e-4);
    raw.dispose();
    merged.computeVertexNormals();
    return track(merged);
  };
  // Flat rounded plate with UVs stretched to 0..1, so the face canvas fills it exactly.
  const plate = (w, h, r) => {
    const g = new THREE.ShapeGeometry(roundedShape(w, h, r), 24);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
    return track(g);
  };

  function strapGeometry() {
    const { width, thickness, ry, rz, zc, start, steps, sides, ridgeEvery, ridgeDepth } = STRAP;
    const end = TAU - start, hw = width / 2, ht = thickness / 2, exp = 2 / 8;
    const section = [];
    for (let k = 0; k < sides; k++) {
      const a = k / sides * TAU, c = Math.cos(a), s = Math.sin(a);
      section.push([hw * Math.sign(c) * Math.abs(c) ** exp, ht * Math.sign(s) * Math.abs(s) ** exp]);
    }
    const positions = new Float32Array((steps + 1) * sides * 3);
    let o = 0;
    for (let i = 0; i <= steps; i++) {
      const th = start + (end - start) * i / steps;
      const py = ry * Math.sin(th), pz = zc + rz * Math.cos(th);
      let ny = Math.sin(th) / ry, nz = Math.cos(th) / rz;
      const len = Math.hypot(ny, nz); ny /= len; nz /= len;
      const ridge = ridgeDepth * (0.5 + 0.5 * Math.cos(i / ridgeEvery * TAU));
      for (const [x, n] of section) {
        const off = n + (n > 0 ? ridge * n / ht : 0);
        positions[o++] = x; positions[o++] = py + ny * off; positions[o++] = pz + nz * off;
      }
    }
    const index = [];
    for (let i = 0; i < steps; i++) {
      for (let k = 0; k < sides; k++) {
        const a = i * sides + k, b = i * sides + (k + 1) % sides;
        const c = (i + 1) * sides + k, d = (i + 1) * sides + (k + 1) % sides;
        index.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return track(g);
  }

  const floatGroup = new THREE.Group();
  const pivot = new THREE.Group();
  const model = new THREE.Group();
  model.position.z = PIVOT_Z;
  pivot.add(model);
  floatGroup.add(pivot);
  scene.add(floatGroup);
  const add = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    model.add(m);
    return m;
  };

  const front = CASE.depth / 2 + CASE.bevel;
  const halfW = CASE.w / 2 + CASE.bevel;
  const caseGeo = smoothExtrude(roundedShape(CASE.w, CASE.h, CASE.r), {
    depth: CASE.depth, bevelEnabled: true, bevelThickness: CASE.bevel, bevelSize: CASE.bevel, bevelSegments: 10, curveSegments: 24,
  });
  caseGeo.translate(0, 0, -CASE.depth / 2);
  add(caseGeo, mats.case);
  add(plate(CASE.w, CASE.h, CASE.r), mats.bezel, 0, 0, front + 0.002);
  add(plate(DISPLAY.w, DISPLAY.h, DISPLAY.r), mats.face, 0, 0, front + 0.004);
  add(plate(CASE.w, CASE.h, CASE.r), mats.glass, 0, 0, front + 0.006).renderOrder = 2;

  add(track(new THREE.CylinderGeometry(0.13, 0.13, 0.12, 40)), mats.knurl, halfW + 0.04, 0.42, 0).rotation.z = Math.PI / 2;
  add(track(new THREE.TorusGeometry(0.1, 0.014, 12, 40)), mats.accent, halfW + 0.102, 0.42, 0).rotation.y = Math.PI / 2;
  const pusherGeo = track(new THREE.CylinderGeometry(PUSHER.r, PUSHER.r, PUSHER.length, 32));
  PUSHER.ys.forEach(y => { add(pusherGeo, mats.case, halfW + PUSHER.length / 2 - 0.015, y, 0).rotation.z = Math.PI / 2; });

  const sensorGeo = track(new THREE.SphereGeometry(0.5, 48, 12, 0, TAU, 0, 0.5));
  sensorGeo.rotateX(-Math.PI / 2);
  sensorGeo.translate(0, 0, 0.5 * Math.cos(0.5) - front + 0.002);
  add(sensorGeo, mats.sensor);
  add(track(new THREE.TorusGeometry(0.17, 0.008, 8, 48)), mats.sensorLed, 0, 0, -front - 0.032);

  add(strapGeometry(), mats.band);
  // The clasp sits on the outer face of the strap's far side, so it never shows through the inside of the loop.
  const claspGeo = smoothExtrude(roundedShape(CLASP.w, CLASP.h, CLASP.r), {
    depth: CLASP.depth, bevelEnabled: true, bevelThickness: CLASP.bevel, bevelSize: CLASP.bevel, bevelSegments: 4, curveSegments: 8,
  });
  claspGeo.translate(0, 0, -CLASP.depth / 2);
  const claspHalf = CLASP.depth / 2 + CLASP.bevel;
  add(claspGeo, mats.case, 0, 0, STRAP.zc - STRAP.rz - STRAP.thickness / 2 - claspHalf + CLASP.sink);

  // Contact shadow: a radial gradient on a plane, so no shadow map is needed.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d');
  const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(0,0,0,.6)');
  grad.addColorStop(0.55, 'rgba(0,0,0,.24)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadowTexture = track(new THREE.CanvasTexture(shadowCanvas));
  mats.shadow = track(new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false, toneMapped: false }));
  const shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), mats.shadow);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.z = PIVOT_Z + STRAP.zc;
  const shadowHolder = new THREE.Group();
  shadowHolder.position.y = -(STRAP.ry + STRAP.thickness) - 0.2;
  shadowHolder.add(shadow);
  scene.add(shadowHolder);

  /* State */
  const bandTarget = new THREE.Color(BANDS[state.band].color);
  const glowTarget = new THREE.Color(BANDS[state.band].glow);
  let yaw = START_YAW + (isReduced() ? 0 : ENTRANCE_YAW);
  let pitch = START_PITCH;
  let lift = isReduced() ? 0 : ENTRANCE_LIFT;
  let targetYaw = START_YAW, targetPitch = START_PITCH, vel = 0;
  let dragging = false, pointerId = null, lastX = 0, lastY = 0, lastMove = 0;
  let elapsed = 0, last = performance.now(), rafId = 0, destroyed = false, shown = false;
  let inView = true, pageVisible = !document.hidden;
  let faceDirty = true, lastFaceKey = '', lastFaceDraw = 0;

  const shouldLoop = () => !destroyed && !isReduced() && inView && pageVisible;
  const request = () => {
    if (destroyed || rafId) return;
    last = Math.min(last, performance.now());
    rafId = requestAnimationFrame(frame);
  };

  function refreshFace(now) {
    const reduced = isReduced();
    const d = new Date();
    const key = `${state.face}|${d.getHours()}:${d.getMinutes()}:${reduced ? 0 : d.getSeconds()}`;
    const filling = !reduced && now - state.ringStart < RING_FILL_MS + 120;
    const sweeping = !reduced && state.face !== 'arcs' && now - lastFaceDraw >= 1000 / FACE_FPS;
    if (faceDirty || filling || sweeping || key !== lastFaceKey) {
      paintFace(now);
      faceTexture.needsUpdate = true;
      faceDirty = false;
      lastFaceKey = key;
      lastFaceDraw = now;
    }
  }

  function step(dt, now) {
    const reduced = isReduced();
    const frames = dt * 60;
    const k = reduced ? 1 : 1 - Math.pow(1 - FOLLOW, frames);
    if (!dragging && !reduced && Math.abs(vel) > 1e-5) {
      targetYaw += vel * frames;
      vel *= Math.pow(INERTIA, frames);
    }
    yaw += (targetYaw - yaw) * k;
    pitch += (targetPitch - pitch) * k;
    lift += (0 - lift) * (reduced ? 1 : 1 - Math.pow(1 - FOLLOW * 0.6, frames));

    const wave = reduced ? 0 : Math.sin(elapsed * FLOAT_SPEED);
    floatGroup.position.y = wave * FLOAT_AMPLITUDE + lift;
    pivot.rotation.x = pitch + (reduced ? 0 : Math.sin(elapsed * FLOAT_SPEED * 0.7) * 0.03);
    pivot.rotation.y = yaw + (reduced ? 0 : Math.sin(elapsed * 0.45) * SWAY);
    pivot.rotation.z = reduced ? 0 : Math.sin(elapsed * 0.6) * 0.015;
    shadowHolder.rotation.y = pivot.rotation.y;
    const spread = 1 - wave * 0.06;
    shadow.scale.set(2.0 * spread, 2.9 * spread, 1);
    mats.shadow.opacity = clamp(0.85 - wave * 0.12 + lift, 0, 1);

    const ck = reduced ? 1 : 1 - Math.pow(1 - BAND_TWEEN, frames);
    mats.band.color.lerp(bandTarget, ck);
    mats.band.sheenColor.lerp(bandTarget, ck);
    rim.color.lerp(glowTarget, ck);
    refreshFace(now);
  }

  function frame(now) {
    rafId = 0;
    const dt = clamp((now - last) / 1000, 0, 1 / 20);
    last = now;
    if (!isReduced()) elapsed += dt;
    step(dt, now);
    renderer.render(scene, camera);
    if (!shown) {
      shown = true;
      viewer.classList.add('is-3d');
      viewer.classList.remove('is-loading');
    }
    if (shouldLoop()) rafId = requestAnimationFrame(frame);
  }

  function resize() {
    const w = viewer.clientWidth, h = viewer.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const vHalf = THREE.MathUtils.degToRad(FOV) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * camera.aspect);
    const dist = FRAME_RADIUS / Math.sin(Math.min(vHalf, hHalf));
    camera.position.set(0, dist * 0.14, dist);
    camera.lookAt(0, -0.05, 0);
    camera.updateProjectionMatrix();
    request();
  }

  function reset() {
    const turns = Math.round((targetYaw - START_YAW) / TAU);
    targetYaw = START_YAW + turns * TAU;
    targetPitch = START_PITCH;
    vel = 0;
    request();
  }

  /* Events */
  const cleanups = [];
  const on = (t, type, fn, opts) => { t.addEventListener(type, fn, opts); cleanups.push(() => t.removeEventListener(type, fn, opts)); };

  on(canvas, 'pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragging = true;
    pointerId = e.pointerId;
    lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
    vel = 0;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    viewer.classList.add('is-dragging');
  });
  on(canvas, 'pointermove', e => {
    if (!dragging || e.pointerId !== pointerId) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY; lastMove = performance.now();
    targetYaw += dx * DRAG_SPEED;
    targetPitch = clamp(targetPitch + dy * DRAG_SPEED * 0.6, -PITCH_LIMIT, PITCH_LIMIT);
    vel = dx * DRAG_SPEED;
    request();
  });
  const endDrag = e => {
    if (!dragging || e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    viewer.classList.remove('is-dragging');
    if (isReduced() || performance.now() - lastMove > 80) vel = 0;
    request();
  };
  on(canvas, 'pointerup', endDrag);
  on(canvas, 'pointercancel', endDrag);
  on(canvas, 'lostpointercapture', endDrag);

  on(viewer, 'keydown', e => {
    if (e.target !== viewer) return;
    switch (e.key) {
      case 'ArrowLeft': targetYaw -= KEY_STEP; break;
      case 'ArrowRight': targetYaw += KEY_STEP; break;
      case 'ArrowUp': targetPitch = clamp(targetPitch - KEY_STEP * 0.6, -PITCH_LIMIT, PITCH_LIMIT); break;
      case 'ArrowDown': targetPitch = clamp(targetPitch + KEY_STEP * 0.6, -PITCH_LIMIT, PITCH_LIMIT); break;
      case 'Home': reset(); break;
      default: return;
    }
    e.preventDefault();
    vel = 0;
    request();
  });

  on(document, 'visibilitychange', () => {
    pageVisible = !document.hidden;
    if (pageVisible) { faceDirty = true; request(); }
  });
  const io = observeVisibility(viewer, visible => {
    inView = visible;
    if (visible) { faceDirty = true; request(); }
  });
  let ro = null;
  if ('ResizeObserver' in window) { ro = new ResizeObserver(resize); ro.observe(viewer); }
  else on(window, 'resize', resize);
  on(canvas, 'webglcontextlost', e => { e.preventDefault(); onLost(); });

  resize();
  request();

  return {
    animatesRings: true,
    reset,
    setBand(id) {
      bandTarget.set(BANDS[id].color);
      glowTarget.set(BANDS[id].glow);
      request();
    },
    setFace() { faceDirty = true; request(); },
    onMinute() { faceDirty = true; request(); },
    onMotionChange() {
      if (isReduced()) { yaw = targetYaw; pitch = targetPitch; lift = 0; vel = 0; }
      faceDirty = true;
      request();
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      cleanups.forEach(fn => fn());
      disposables.forEach(d => d.dispose());
      envTexture.dispose();
      renderer.dispose();
      viewer.classList.remove('is-3d', 'is-dragging', 'is-loading');
    },
  };
}

/* ---------- CSS fallback ---------- */
function createFallback({ viewer, paintFace, isReduced, hintEl, resetBtn }) {
  viewer.classList.remove('is-loading');
  viewer.classList.add('is-fallback');
  viewer.removeAttribute('tabindex');
  viewer.setAttribute('aria-label', T('Horvane One watch preview'));
  if (hintEl) hintEl.textContent = T('3D is unavailable here, so this is a flat preview.');
  if (resetBtn) resetBtn.hidden = true;

  let timer = 0, inView = true;
  // Ticks once a second, or once a minute with reduced motion; stops while hidden or off screen.
  const tick = () => {
    clearTimeout(timer);
    timer = 0;
    if (document.hidden || !inView) return;
    paintFace();
    const d = new Date();
    const wait = isReduced()
      ? 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 20
      : 1000 - d.getMilliseconds() + 10;
    timer = setTimeout(tick, wait);
  };
  document.addEventListener('visibilitychange', tick);
  const io = observeVisibility(viewer, visible => { inView = visible; tick(); });
  tick();

  return {
    animatesRings: false,
    reset() {},
    setBand() {},
    setFace() { paintFace(); },
    onMinute() {},
    onMotionChange: tick,
    destroy() {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      if (io) io.disconnect();
      viewer.classList.remove('is-fallback');
    },
  };
}

/* ---------- Controller ---------- */
async function mountSmartwatch(root) {
  const viewer = root.querySelector('[data-viewer]');
  const canvas = root.querySelector('[data-canvas]');
  if (!viewer || !canvas) return null;
  const clockEl = root.querySelector('[data-clock]');
  const zoneEl = root.querySelector('[data-zone]');
  const statusEl = root.querySelector('[data-status]');
  const hintEl = root.querySelector('[data-hint-text]');
  const resetBtn = root.querySelector('[data-reset]');
  const posterScreen = viewer.querySelector('[data-fallback-screen]');

  const cleanups = [];
  const on = (t, type, fn) => { t.addEventListener(type, fn); cleanups.push(() => t.removeEventListener(type, fn)); };
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduced = Boolean(motionQuery && motionQuery.matches);
  const isReduced = () => reduced;

  const checked = name => (root.querySelector(`input[name="${name}"]:checked`) || {}).value;
  const state = {
    band: BANDS[checked('band')] ? checked('band') : DEFAULT_BAND,
    face: FACES[checked('face')] ? checked('face') : DEFAULT_FACE,
    ringStart: -Infinity,
  };
  const activity = readActivity(root);
  const face = createFaceCanvas();
  let view = null, destroyed = false, minuteTimer = 0;

  const ringProgress = now => {
    const t = clamp((now - state.ringStart) / RING_FILL_MS, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  };
  const paintFace = (now = performance.now()) => drawFace(face.ctx, state.face, new Date(), ringProgress(now), !reduced, activity);
  const refresh = () => { if (view) view.setFace(); else paintFace(); };

  function updateStatus(d = new Date()) {
    if (!statusEl) return;
    statusEl.textContent = T('Horvane One with the {band} band and the {face} face, showing {time}.')
      .replace('{band}', T(BANDS[state.band].name))
      .replace('{face}', T(FACES[state.face]))
      .replace('{time}', clockText(timeParts(d)));
  }
  function updateClock() {
    const d = new Date();
    if (clockEl) clockEl.textContent = clockText(timeParts(d));
    if (zoneEl) zoneEl.textContent = zoneText(d);
    updateStatus(d);
  }
  function scheduleMinute() {
    const d = new Date();
    minuteTimer = setTimeout(() => {
      updateClock();
      if (view) view.onMinute(); else paintFace();
      scheduleMinute();
    }, 60000 - (d.getSeconds() * 1000 + d.getMilliseconds()) + 30);
  }

  function applyBand(id) {
    state.band = id;
    viewer.style.setProperty('--glow', BANDS[id].glow);
    viewer.style.setProperty('--band', BANDS[id].color);
    if (view) view.setBand(id);
    updateStatus();
  }
  function applyFace(id) {
    state.face = id;
    if (!reduced && view && view.animatesRings) state.ringStart = performance.now();
    refresh();
    updateStatus();
  }

  root.querySelectorAll('input[name="band"]').forEach(input =>
    on(input, 'change', () => { if (input.checked && BANDS[input.value]) applyBand(input.value); }));
  root.querySelectorAll('input[name="face"]').forEach(input =>
    on(input, 'change', () => { if (input.checked && FACES[input.value]) applyFace(input.value); }));
  if (resetBtn) on(resetBtn, 'click', () => { if (view) view.reset(); });
  if (motionQuery && typeof motionQuery.addEventListener === 'function') {
    on(motionQuery, 'change', () => {
      reduced = motionQuery.matches;
      if (reduced) state.ringStart = -Infinity;
      if (view) view.onMotionChange(); else paintFace();
    });
  }

  const env = { viewer, canvas, face, state, isReduced, paintFace, hintEl, resetBtn, onLost: () => swapToFallback() };
  function swapToFallback() {
    if (view) view.destroy();
    state.ringStart = -Infinity;
    view = createFallback(env);
  }
  async function createView() {
    const forced = new URLSearchParams(location.search).get(FALLBACK_PARAM) === '1';
    if (!forced && hasWebGL2()) {
      try { return await createScene(env); } catch { /* CDN unreachable or WebGL failed: use the CSS watch */ }
    }
    return createFallback(env);
  }

  // The CSS watch carries the live face from the first frame, so the stage is never empty while three.js loads.
  viewer.classList.add('is-loading');
  paintFace();
  if (posterScreen) posterScreen.replaceChildren(face.canvas);

  applyBand(state.band);
  updateClock();
  scheduleMinute();
  // Redraw once the display face has loaded so the canvas does not keep the system font.
  if (document.fonts && typeof document.fonts.load === 'function') {
    Promise.all([document.fonts.load(`600 40px ${FONT}`), document.fonts.load(`700 40px ${FONT}`)])
      .then(() => { if (!destroyed) refresh(); }, () => {});
  }

  const created = await createView();
  if (destroyed) { created.destroy(); return null; }
  view = created;
  if (view.animatesRings && !reduced) state.ringStart = performance.now();
  view.setBand(state.band);
  view.setFace();

  return {
    destroy() {
      destroyed = true;
      clearTimeout(minuteTimer);
      cleanups.forEach(fn => fn());
      if (view) view.destroy();
      view = null;
      viewer.classList.remove('is-loading');
    },
  };
}

const smartwatchRoot = document.querySelector(ROOT_SELECTOR);
if (smartwatchRoot) mountSmartwatch(smartwatchRoot);
