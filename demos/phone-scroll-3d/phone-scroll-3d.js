// Phone Scroll 3D: a three.js phone that turns, recolors its light and swaps its screen
// as the page scrolls past the captions, then flips to show the camera module.

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-phone-scroll]';
const NARROW_QUERY = '(max-width:759px),(max-aspect-ratio:19/20)'; // keep in sync with the CSS
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const DPR_CAP = 2;
const DAMPING = 6;              // how fast the phone catches up with the scroll (higher is snappier)
const EASE_START = 0.15;        // within each scroll segment the pose holds until here...
const EASE_END = 0.85;          // ...and has fully arrived here
const FLIP_LIFT = 0.9;          // world units the phone comes toward the camera during the final flip
const FLIP_LIFT_NARROW = 0.4;   // smaller arc on narrow layouts, so the phone stays clear of the bar
const FLIP_RISE = 0.03;         // fraction of the view height it rises during the flip
const FLOAT_AMPLITUDE = 0.012;  // idle bob, fraction of the view height
const FLOAT_SPEED = 1.1;        // radians per second
const TILT_MAX = 0.1;           // pointer tilt in radians
const SCREEN_FADE_MS = 520;
const RESERVE_DELAY_MS = 700;
const CAMERA_FOV = 30;
const CAMERA_Z = 6;
const HEIGHT_WIDE = 0.72;       // phone height as a fraction of the stage height
const HEIGHT_NARROW = 0.36;     // matches the fallback's height in the narrow layout
const MAX_PHONE_PX = 640;
const WIDTH_LIMIT_WIDE = 0.34;  // phone width never exceeds this fraction of the stage width
const WIDTH_LIMIT_NARROW = 0.7;
const NARROW_TOP_PX = 76;       // matches the fallback's top offset in the narrow layout
const CAPTION_FADE_START = 0.04; // a caption may travel this fraction of the stage height above its resting place...
const CAPTION_FADE_END = 0.2;    // ...and is fully faded here, so it never sits on the phone or the bar
const NARROW_CARD_GAP = 24;      // matches the bottom padding of .ps-step in the narrow layout

const PHONE = { w: 0.74, h: 1.52, d: 0.085, r: 0.12, bevel: 0.018 };
const SCREEN_INSET = 0.03;
const SCREEN_ROUGHNESS = 0.45;  // soft glass sheen; a sharp clearcoat here blows the screen out to white
const SW = 600;                 // screen texture size; ratio matches the screen mesh
const SH = 1284;
// Room reflections per surface. Flat panels facing the camera mirror the room's light boxes,
// so the screen, the back and the camera parts take a fraction of the environment the frame gets.
const ENV_INTENSITY = 0.55;
const SCREEN_ENV = 0.2;
const BACK_ENV = 0.4;
const MODULE_ENV = 0.35;
const RING_ENV = 0.35;
const LENS_ENV = 0.14;          // low, so the glass stays dark instead of mirroring the light boxes as white discs

const TONES = { violet: [123, 97, 255], cyan: [0, 209, 255], pink: [255, 77, 141] };
// Two light colors per step: rim A (dominant) and rim B. They also drive --glow-a and --glow-b.
const STEP_LIGHTS = [
  [TONES.violet, TONES.cyan],
  [TONES.violet, TONES.pink],
  [TONES.cyan, TONES.violet],
  [TONES.pink, TONES.violet],
];
// x is a fraction of the visible width; y a fraction of the visible height; z in world units.
const POSES = [
  { x: 0.23, y: 0, z: 0, rx: 0.1, ry: -0.48, rz: 0.1, scale: 1 },
  { x: 0.22, y: 0.01, z: 0, rx: -0.06, ry: -0.16, rz: -0.05, scale: 1 },
  { x: -0.23, y: 0, z: 0, rx: 0.08, ry: 0.42, rz: 0.06, scale: 1 },
  { x: 0.22, y: 0, z: 0, rx: -0.12, ry: Math.PI + 0.38, rz: -0.1, scale: 1.05 },
];
const POSE_KEYS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'scale'];
const FINISHES = {
  violet: { frame: '#8a83b8', back: '#251c45' },
  glacier: { frame: '#dfe6ee', back: '#b9c7d8' },
  flare: { frame: '#c07a93', back: '#4a1430' },
};
const DEFAULT_FINISH = 'violet';

/* ---------- Helpers ---------- */
const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);
const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
function watch(mql, fn) {
  if (mql.addEventListener) { mql.addEventListener('change', fn); return () => mql.removeEventListener('change', fn); }
  if (mql.addListener) { mql.addListener(fn); return () => mql.removeListener(fn); }
  return () => {};
}

const LAST = POSES.length - 1;
function segment(s) {
  const c = clamp(s, 0, LAST);
  const i = Math.min(Math.floor(c), LAST - 1);
  return { i, f: smoothstep(EASE_START, EASE_END, c - i) };
}
function poseAt(s, lift = FLIP_LIFT) {
  const { i, f } = segment(s);
  const out = {};
  for (const k of POSE_KEYS) out[k] = lerp(POSES[i][k], POSES[i + 1][k], f);
  if (i === LAST - 1) { // signature flip: arc toward the viewer while turning over
    const arc = Math.sin(Math.PI * f);
    out.z += arc * lift;
    out.y += arc * FLIP_RISE;
  }
  return out;
}
function lightsAt(s) {
  const { i, f } = segment(s);
  return [0, 1].map(n => STEP_LIGHTS[i][n].map((c, k) => lerp(c, STEP_LIGHTS[i + 1][n][k], f)));
}
// 0 while the first step covers the viewport, i when step i reaches the top, LAST at the end.
function readProgress(steps) {
  const tops = steps.map(el => el.getBoundingClientRect().top);
  if (tops[0] >= 0) return 0;
  for (let i = 0; i < tops.length - 1; i++) {
    if (tops[i + 1] > 0) return i + -tops[i] / Math.max(1, tops[i + 1] - tops[i]);
  }
  return tops.length - 1;
}
function supportsWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_lose_context');
    if (ext) ext.loseContext();
    return true;
  } catch { return false; }
}

/* ---------- Screen texture (2D canvas) ---------- */
const FONT_STACK = 'Sora, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';
const font = (weight, size) => `${weight} ${size}px ${FONT_STACK}`;
const RGB = { violet: '123,97,255', cyan: '0,209,255', pink: '255,77,141', moon: '255,233,196' };
const MUTED = 'rgba(255,255,255,.62)';

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const HORIZON = 860;
const SKYLINE = (() => {
  const rnd = mulberry32(11);
  const out = [];
  let x = -20;
  while (x < SW + 20) {
    const w = 44 + rnd() * 70;
    const h = 110 + rnd() * 300;
    const lit = [];
    for (let wy = HORIZON - h + 22; wy < HORIZON - 20; wy += 26)
      for (let wx = x + 12; wx < x + w - 14; wx += 18)
        if (rnd() < 0.32) lit.push([wx, wy, 0.4 + rnd() * 0.6]);
    out.push({ x, w, h, lit });
    x += w + 4 + rnd() * 10;
  }
  return out;
})();

function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function glow(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SW, SH);
}
function label(ctx, str, x, y, fnt, color, align = 'left', maxW) {
  ctx.font = fnt;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  if (maxW) ctx.fillText(tr(str), x, y, maxW); else ctx.fillText(tr(str), x, y);
}
function dot(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function card(ctx, x, y, w, h) { ctx.fillStyle = 'rgba(255,255,255,.07)'; rr(ctx, x, y, w, h, 36); ctx.fill(); }
function homeBar(ctx) { ctx.fillStyle = 'rgba(255,255,255,.85)'; rr(ctx, 240, 1244, 120, 8, 4); ctx.fill(); }
function statusBar(ctx) {
  label(ctx, '10:24', 64, 64, font(600, 26), '#fff');
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 4; i++) { rr(ctx, 428 + i * 12, 64 - (8 + i * 4), 7, 8 + i * 4, 2); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5;
  rr(ctx, 490, 44, 44, 22, 7); ctx.stroke();
  rr(ctx, 495, 49, 26, 12, 3); ctx.fill();
  ctx.fillRect(536, 50, 3, 10);
  dot(ctx, SW / 2, 52, 15, '#000'); // punch-hole camera
}

function drawLock(ctx, p) {
  ctx.fillStyle = '#150f36'; ctx.fillRect(0, 0, SW, SH);
  glow(ctx, 90, 420, 460, RGB.violet, 0.95);
  glow(ctx, 600, 820, 460, RGB.cyan, 0.75);
  glow(ctx, 180, 1300, 520, RGB.pink, 0.85);
  statusBar(ctx);
  label(ctx, 'Thursday, June 12', SW / 2, 250, font(500, 30), 'rgba(255,255,255,.88)', 'center', 520);
  label(ctx, '10:24', SW / 2, 420, font(600, 172), '#fff', 'center');
  const lift = (1 - p) * 60;
  ctx.globalAlpha = p;
  ctx.fillStyle = 'rgba(12,10,26,.55)'; rr(ctx, 64, 1030 + lift, 472, 160, 48); ctx.fill();
  const g = ctx.createLinearGradient(96, 1074 + lift, 168, 1146 + lift);
  g.addColorStop(0, '#FF4D8D'); g.addColorStop(1, '#7B61FF');
  ctx.fillStyle = g; rr(ctx, 96, 1074 + lift, 72, 72, 20); ctx.fill();
  label(ctx, 'Kaevo Health', 192, 1102 + lift, font(600, 30), '#fff', 'left', 220);
  label(ctx, 'now', 504, 1102 + lift, font(500, 24), 'rgba(255,255,255,.7)', 'right');
  label(ctx, 'Daily goal reached', 192, 1146 + lift, font(400, 27), 'rgba(255,255,255,.85)', 'left', 312);
  ctx.globalAlpha = 1;
  homeBar(ctx);
}

function tile(ctx, x, y, value, caption) {
  card(ctx, x, y, 236, 180);
  label(ctx, value, x + 28, y + 88, font(600, 56), '#fff', 'left', 190);
  label(ctx, caption, x + 28, y + 138, font(500, 24), MUTED, 'left', 190);
}
function drawFocus(ctx, p) {
  ctx.fillStyle = '#0c0a1c'; ctx.fillRect(0, 0, SW, SH);
  glow(ctx, 300, 260, 560, RGB.violet, 0.55);
  glow(ctx, 620, 1180, 420, RGB.pink, 0.22);
  statusBar(ctx);
  label(ctx, 'Focus', 64, 164, font(600, 52), '#fff', 'left', 470);
  label(ctx, 'Deep work', 64, 210, font(500, 26), '#A390FF', 'left', 470);
  const cx = 300, cy = 500, r = 180;
  ctx.lineWidth = 30; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.08)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  g.addColorStop(0, '#7B61FF'); g.addColorStop(1, '#FF4D8D');
  ctx.strokeStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.62 * Math.max(0.001, p)); ctx.stroke();
  label(ctx, '42:18', cx, cy + 26, font(600, 96), '#fff', 'center');
  label(ctx, 'remaining', cx, cy + 76, font(500, 26), MUTED, 'center', 300);
  card(ctx, 56, 760, 488, 104);
  dot(ctx, 100, 812, 10, '#7B61FF');
  label(ctx, 'Write launch brief', 128, 822, font(600, 28), '#fff', 'left', 390);
  tile(ctx, 56, 888, '14', 'Alerts held');
  tile(ctx, 308, 888, '2h 10m', 'Deep work today');
  ctx.fillStyle = '#6A4DF5'; rr(ctx, 56, 1100, 488, 100, 50); ctx.fill();
  label(ctx, 'End session', 300, 1161, font(600, 30), '#fff', 'center', 420);
  homeBar(ctx);
}

function ecg(ph) { // one heartbeat per unit phase
  if (ph > 0.42 && ph < 0.46) return -70 * Math.sin(((ph - 0.42) / 0.04) * Math.PI);
  if (ph >= 0.46 && ph < 0.5) return 26 * Math.sin(((ph - 0.46) / 0.04) * Math.PI);
  if (ph > 0.6 && ph < 0.76) return -12 * Math.sin(((ph - 0.6) / 0.16) * Math.PI);
  return 0;
}
function drawHealth(ctx, p) {
  ctx.fillStyle = '#06141a'; ctx.fillRect(0, 0, SW, SH);
  glow(ctx, 520, 180, 520, RGB.cyan, 0.42);
  glow(ctx, 0, 1080, 460, RGB.violet, 0.3);
  statusBar(ctx);
  label(ctx, 'Health', 64, 164, font(600, 52), '#fff', 'left', 470);
  label(ctx, 'Today', 64, 210, font(500, 26), '#6FE3FF', 'left', 470);

  card(ctx, 56, 248, 488, 236);
  label(ctx, 'Morning score', 92, 306, font(500, 26), MUTED, 'left', 260);
  label(ctx, '86', 92, 436, font(600, 112), '#fff');
  ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.1)';
  ctx.beginPath(); ctx.arc(440, 366, 66, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#00D1FF';
  ctx.beginPath(); ctx.arc(440, 366, 66, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.86 * Math.max(0.001, p)); ctx.stroke();

  card(ctx, 56, 508, 488, 300);
  label(ctx, 'Heart rate', 92, 566, font(500, 26), MUTED, 'left', 260);
  label(ctx, '62 bpm', 508, 568, font(600, 32), '#fff', 'right');
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, 92 + 416 * p, SH); ctx.clip();
  ctx.strokeStyle = '#00D1FF'; ctx.lineWidth = 4; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(0,209,255,.8)'; ctx.shadowBlur = 16;
  ctx.beginPath();
  for (let i = 0; i <= 208; i++) {
    const t = i / 208;
    const y = 712 + ecg((t * 3.4 + 0.1) % 1);
    i ? ctx.lineTo(92 + t * 416, y) : ctx.moveTo(92, y);
  }
  ctx.stroke();
  ctx.restore();

  card(ctx, 56, 832, 488, 236);
  label(ctx, 'Sleep', 92, 890, font(500, 26), MUTED, 'left', 260);
  label(ctx, '7h 32m', 92, 966, font(600, 56), '#fff');
  const parts = [[0.22, '#7B61FF', 'Deep'], [0.55, '#00D1FF', 'Light'], [0.23, '#FF4D8D', 'REM']];
  let bx = 92;
  for (const [share, color] of parts) {
    const w = Math.max(0, 416 * share * p - 4);
    if (w > 1) { ctx.fillStyle = color; rr(ctx, bx, 994, w, 22, 11); ctx.fill(); }
    bx += 416 * share * p;
  }
  parts.forEach(([, color, name], i) => {
    dot(ctx, 100 + i * 140, 1040, 7, color);
    label(ctx, name, 116 + i * 140, 1049, font(500, 22), MUTED, 'left', 112);
  });

  card(ctx, 56, 1092, 488, 108);
  label(ctx, 'Steps', 92, 1157, font(500, 26), MUTED, 'left', 220);
  label(ctx, '8,412', 508, 1161, font(600, 44), '#fff', 'right');
  homeBar(ctx);
}

function drawCamera(ctx, p) {
  ctx.fillStyle = '#07050f'; ctx.fillRect(0, 0, SW, SH);
  ctx.save();
  const zoom = 1.08 - 0.08 * p;
  ctx.translate(SW / 2, SH * 0.45); ctx.scale(zoom, zoom); ctx.translate(-SW / 2, -SH * 0.45);
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON);
  sky.addColorStop(0, '#0f0a26'); sky.addColorStop(0.5, '#3a1452'); sky.addColorStop(0.85, '#c2386f'); sky.addColorStop(1, '#ff8a6b');
  ctx.fillStyle = sky; ctx.fillRect(-40, -40, SW + 80, HORIZON + 40);
  glow(ctx, 430, 330, 160, RGB.moon, 0.35);
  dot(ctx, 430, 330, 54, '#ffe9c4');
  for (const b of SKYLINE) {
    ctx.fillStyle = '#0b0718'; ctx.fillRect(b.x, HORIZON - b.h, b.w, b.h);
    for (const [wx, wy, a] of b.lit) { ctx.fillStyle = `rgba(255,210,122,${a})`; ctx.fillRect(wx, wy, 6, 9); }
  }
  const refl = ctx.createLinearGradient(0, HORIZON, 0, 1000);
  refl.addColorStop(0, 'rgba(255,93,143,.28)'); refl.addColorStop(1, 'rgba(255,93,143,0)');
  ctx.fillStyle = refl; ctx.fillRect(-40, HORIZON, SW + 80, 140);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const x of [SW / 3, (SW * 2) / 3]) { ctx.moveTo(x, 110); ctx.lineTo(x, 1000); }
  for (const y of [110 + 890 / 3, 110 + (890 * 2) / 3]) { ctx.moveTo(0, y); ctx.lineTo(SW, y); }
  ctx.stroke();

  const half = 75 * (1.25 - 0.25 * p), fx = 300, fy = 600, arm = 24;
  ctx.globalAlpha = p; ctx.strokeStyle = '#FFD60A'; ctx.lineWidth = 4; ctx.lineCap = 'butt';
  ctx.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = fx + sx * half, cy = fy + sy * half;
    ctx.moveTo(cx - sx * arm, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy - sy * arm);
  }
  ctx.stroke(); ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, 0, SW, 110);
  statusBar(ctx);
  ctx.fillStyle = 'rgba(255,214,10,.92)'; rr(ctx, 244, 128, 112, 44, 22); ctx.fill();
  label(ctx, 'Night', 300, 158, font(600, 22), '#1a1400', 'center', 92);

  [['0.5×', 220, false], ['1×', 300, false], ['3×', 380, true]].forEach(([z, x, on]) => {
    dot(ctx, x, 940, on ? 36 : 30, 'rgba(0,0,0,.5)');
    label(ctx, z, x, 948, font(600, on ? 24 : 20), on ? '#FFD60A' : '#fff', 'center');
  });
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 1000, SW, SH - 1000);
  [['Night', 170, false], ['Photo', 300, true], ['Video', 430, false]].forEach(([m, x, on]) =>
    label(ctx, m, x, 1062, font(600, 24), on ? '#FFD60A' : '#fff', 'center', 120));
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(300, 1160, 62, 0, Math.PI * 2); ctx.stroke();
  dot(ctx, 300, 1160, 50, '#fff');
  const thumb = ctx.createLinearGradient(80, 1124, 152, 1196);
  thumb.addColorStop(0, '#FF4D8D'); thumb.addColorStop(1, '#3a1452');
  ctx.fillStyle = thumb; rr(ctx, 80, 1124, 72, 72, 18); ctx.fill();
  dot(ctx, 520, 1160, 36, 'rgba(255,255,255,.14)');
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(520, 1160, 16, Math.PI * 0.15, Math.PI * 0.95); ctx.stroke();
  ctx.beginPath(); ctx.arc(520, 1160, 16, Math.PI * 1.15, Math.PI * 1.95); ctx.stroke();
  homeBar(ctx);
}

const SCREENS = [drawLock, drawFocus, drawHealth, drawCamera];
function drawScreen(ctx, index, p) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.textBaseline = 'alphabetic';
  SCREENS[clamp(index, 0, SCREENS.length - 1)](ctx, p);
  ctx.restore();
}

/* ---------- Geometry helpers ---------- */
function roundedRect(THREE, w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
function flatPanel(THREE, w, h, r) { // ShapeGeometry with 0..1 UVs across its bounds
  const geo = new THREE.ShapeGeometry(roundedRect(THREE, w, h, r), 24);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / w + 0.5, pos.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return geo;
}

/* ---------- Showcase ---------- */
function mountPhoneScroll(root) {
  const steps = [...root.querySelectorAll('[data-step]')];
  if (!steps.length) return () => {};
  const cards = steps.map(step => step.querySelector('.ps-card') || step);
  const rail = [...root.querySelectorAll('[data-goto]')];
  const stage = root.querySelector('[data-stage]');
  const canvas = root.querySelector('[data-canvas]');
  const finishInputs = [...root.querySelectorAll('input[name="finish"]')];
  // The buy section sits outside the showcase root in the demo, so these are looked up page-wide.
  const preorderBtn = document.querySelector('[data-preorder]');
  const replayBtn = document.querySelector('[data-replay]');
  const statusEl = document.querySelector('[data-status]');

  const reducedMq = media(REDUCED_QUERY);
  const narrowMq = media(NARROW_QUERY);
  const state = { reduced: reducedMq.matches, narrow: narrowMq.matches, target: 0, active: -1, finish: FINISHES[DEFAULT_FINISH] };
  const cleanups = [];
  const on = (el, type, fn, opts) => { if (!el) return; el.addEventListener(type, fn, opts); cleanups.push(() => el.removeEventListener(type, fn, opts)); };
  let view = null;
  let destroyed = false;
  let scrollQueued = 0;
  let reserveTimer = 0;

  root.setAttribute('data-js', '');

  function applyCss(s) {
    const pose = poseAt(s);
    const [a, b] = lightsAt(s);
    const st = root.style;
    st.setProperty('--glow-x', state.narrow ? '50%' : `${(50 + pose.x * 100).toFixed(2)}%`);
    st.setProperty('--glow-a', a.map(Math.round).join(' '));
    st.setProperty('--glow-b', b.map(Math.round).join(' '));
    st.setProperty('--ps-progress', (clamp(s, 0, LAST) / LAST).toFixed(4));
  }

  // Captions fade out as they scroll above their resting place (centered on wide screens,
  // at the bottom on narrow ones), so a passing card never covers the phone or the bar.
  function fadeCaptions() {
    const vh = (stage && stage.clientHeight) || window.innerHeight;
    const rects = cards.map(c => c.getBoundingClientRect());
    rects.forEach((r, n) => {
      const rest = state.narrow ? vh - NARROW_CARD_GAP - r.height : (vh - r.height) / 2;
      const travelled = (rest - r.top) / vh;
      const vis = 1 - smoothstep(CAPTION_FADE_START, CAPTION_FADE_END, travelled);
      steps[n].style.setProperty('--step-vis', vis.toFixed(3));
    });
  }

  function setActive(i) {
    state.active = i;
    root.dataset.active = String(i);
    steps.forEach((el, n) => el.classList.toggle('is-active', n === i));
    rail.forEach((btn, n) => (n === i ? btn.setAttribute('aria-current', 'step') : btn.removeAttribute('aria-current')));
    if (view) view.setScreen(i);
  }

  function syncScroll() {
    scrollQueued = 0;
    state.target = readProgress(steps);
    fadeCaptions();
    const a = clamp(Math.round(state.target), 0, steps.length - 1);
    if (a !== state.active) setActive(a);
    if (view) view.update();
    else applyCss(state.reduced ? state.active : state.target);
  }
  const queueScroll = () => { if (!scrollQueued) scrollQueued = requestAnimationFrame(syncScroll); };

  function goTo(i) {
    const step = steps[clamp(i, 0, steps.length - 1)];
    const top = step.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: state.reduced ? 'auto' : 'smooth' });
  }

  function applyFinish(value) {
    state.finish = FINISHES[value] || FINISHES[DEFAULT_FINISH];
    root.style.setProperty('--finish-frame', state.finish.frame);
    root.style.setProperty('--finish-back', state.finish.back);
    if (view) view.setFinish(state.finish);
  }
  function finishName() {
    const checked = finishInputs.find(i => i.checked);
    const name = checked && checked.parentElement.querySelector('.ps-swatch__name');
    return name ? name.textContent.trim() : '';
  }

  on(window, 'scroll', queueScroll, { passive: true });
  on(window, 'resize', queueScroll);
  rail.forEach(btn => on(btn, 'click', () => goTo(Number(btn.dataset.goto))));
  finishInputs.forEach(input => on(input, 'change', () => { if (input.checked) applyFinish(input.value); }));

  on(preorderBtn, 'click', () => {
    const st = preorderBtn.dataset.state;
    if (st === 'loading') return;
    if (st === 'reserved') {
      delete preorderBtn.dataset.state;
      preorderBtn.textContent = tr('Pre-order now');
      if (statusEl) statusEl.textContent = tr('Reservation released.');
      return;
    }
    preorderBtn.dataset.state = 'loading';
    preorderBtn.setAttribute('aria-busy', 'true');
    preorderBtn.textContent = tr('Reserving…');
    if (statusEl) statusEl.textContent = '';
    reserveTimer = setTimeout(() => {
      preorderBtn.dataset.state = 'reserved';
      preorderBtn.removeAttribute('aria-busy');
      preorderBtn.textContent = tr('Reserved');
      if (statusEl) statusEl.textContent = tr('Reserved in {finish}. We will email you before it ships on June 26.').replace('{finish}', finishName());
    }, RESERVE_DELAY_MS);
  });
  on(replayBtn, 'click', () => {
    goTo(0);
    if (rail[0]) rail[0].focus({ preventScroll: true });
  });

  cleanups.push(watch(reducedMq, e => {
    state.reduced = e.matches;
    if (view) view.update(); else applyCss(state.reduced ? state.active : state.target);
  }));
  cleanups.push(watch(narrowMq, e => {
    state.narrow = e.matches;
    fadeCaptions();
    if (view) view.relayout(); else applyCss(state.reduced ? state.active : state.target);
  }));

  const checked = finishInputs.find(i => i.checked);
  applyFinish(checked ? checked.value : DEFAULT_FINISH);
  syncScroll();

  /* ---------- WebGL ---------- */
  async function start3D() {
    const fail = () => { if (!destroyed) root.dataset.mode = 'fallback'; };
    if (!canvas || !stage || !supportsWebGL2()) return fail();
    let THREE, RoomEnvironment;
    try {
      THREE = await import('three');
      ({ RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js'));
    } catch { return fail(); }
    if (destroyed) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch { return fail(); }
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    if (typeof room.dispose === 'function') room.dispose();
    const envTex = envRT.texture;
    scene.environment = envTex;
    scene.environmentIntensity = ENV_INTENSITY;

    const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, 0.1, 50);
    camera.position.set(0, 0, CAMERA_Z);

    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(2.5, 3, 5);
    const rimA = new THREE.DirectionalLight(0xffffff, 3.2); rimA.position.set(-5, 1.5, 1);
    const rimB = new THREE.DirectionalLight(0xffffff, 2.4); rimB.position.set(5, -2, -1.5);
    const fill = new THREE.PointLight(0xffffff, 6, 12, 2); fill.position.set(0, -1.5, 3.5);
    scene.add(key, rimA, rimB, fill);

    // Screen texture
    const scr = document.createElement('canvas'); scr.width = SW; scr.height = SH;
    const sctx = scr.getContext('2d');
    const prev = document.createElement('canvas'); prev.width = SW; prev.height = SH;
    const pctx = prev.getContext('2d');
    const tex = new THREE.CanvasTexture(scr);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    let screenIndex = state.active, screenStart = 0, screenAnim = false, hasPrev = false;
    drawScreen(sctx, screenIndex, 1);

    // Materials. Surfaces that face the camera head-on (screen, back, camera parts) get their own
    // dimmer environment and a soft clearcoat, so the room lights never wash them out to a flat white.
    const frameMat = new THREE.MeshPhysicalMaterial({ color: state.finish.frame, metalness: 1, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.2 });
    const ringMat = new THREE.MeshPhysicalMaterial({ color: state.finish.frame, metalness: 1, roughness: 0.42, envMap: envTex, envMapIntensity: RING_ENV });
    const backMat = new THREE.MeshPhysicalMaterial({ color: state.finish.back, metalness: 0, roughness: 0.55, specularIntensity: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.45, envMap: envTex, envMapIntensity: BACK_ENV });
    const moduleMat = new THREE.MeshPhysicalMaterial({ color: state.finish.back, metalness: 0.15, roughness: 0.35, specularIntensity: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.25, envMap: envTex, envMapIntensity: MODULE_ENV });
    const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x050508, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05 });
    const screenMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, metalness: 0, roughness: SCREEN_ROUGHNESS, envMap: envTex, envMapIntensity: SCREEN_ENV, toneMapped: false });
    const lensMat = new THREE.MeshPhysicalMaterial({ color: 0x06070d, metalness: 0.3, roughness: 0.1, clearcoat: 0.7, clearcoatRoughness: 0.12, iridescence: 0.7, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 600], envMap: envTex, envMapIntensity: LENS_ENV });
    const flashMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffe9c4, emissiveIntensity: 0.35, roughness: 0.3 });
    const frameTarget = new THREE.Color(state.finish.frame);
    const backTarget = new THREE.Color(state.finish.back);

    // Phone
    const phone = new THREE.Group();
    const b = PHONE.bevel;
    const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(THREE, PHONE.w - 2 * b, PHONE.h - 2 * b, PHONE.r - b),
      { depth: PHONE.d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 5, curveSegments: 24 });
    bodyGeo.translate(0, 0, -(PHONE.d - 2 * b) / 2);
    phone.add(new THREE.Mesh(bodyGeo, frameMat));

    const capW = PHONE.w - 2 * b - 0.002, capH = PHONE.h - 2 * b - 0.002, capR = PHONE.r - b;
    const front = new THREE.Mesh(flatPanel(THREE, capW, capH, capR), glassMat);
    front.position.z = PHONE.d / 2 + 0.0008;
    const screenMesh = new THREE.Mesh(flatPanel(THREE, PHONE.w - 2 * SCREEN_INSET, PHONE.h - 2 * SCREEN_INSET, PHONE.r - SCREEN_INSET), screenMat);
    screenMesh.position.z = PHONE.d / 2 + 0.0016;
    const back = new THREE.Mesh(flatPanel(THREE, capW, capH, capR), backMat);
    back.rotation.y = Math.PI;
    back.position.z = -PHONE.d / 2 - 0.0008;
    phone.add(front, screenMesh, back);

    // Camera module: a vertical capsule near the edge with three stacked lenses.
    // Seen from the back, local +x is the viewer's left.
    const mod = { x: 0.235, y: 0.48, w: 0.17, h: 0.46, lensStep: 0.135 };
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedRect(THREE, mod.w, mod.h, mod.w / 2 - 0.005),
      { depth: 0.008, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 3, curveSegments: 16 }), moduleMat);
    plate.rotation.y = Math.PI;
    plate.position.set(mod.x, mod.y, -PHONE.d / 2 - 0.001);
    phone.add(plate);
    const plateFace = -PHONE.d / 2 - 0.015;
    const ringGeo = new THREE.CylinderGeometry(0.054, 0.054, 0.024, 48); ringGeo.rotateX(Math.PI / 2);
    const lensGeo = new THREE.CylinderGeometry(0.041, 0.041, 0.004, 48); lensGeo.rotateX(Math.PI / 2);
    const innerGeo = new THREE.TorusGeometry(0.028, 0.003, 8, 48);
    for (const oy of [mod.lensStep, 0, -mod.lensStep]) {
      const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.set(mod.x, mod.y + oy, plateFace - 0.012);
      const lens = new THREE.Mesh(lensGeo, lensMat); lens.position.set(mod.x, mod.y + oy, plateFace - 0.026);
      const inner = new THREE.Mesh(innerGeo, ringMat); inner.position.set(mod.x, mod.y + oy, plateFace - 0.0285);
      phone.add(ring, lens, inner);
    }
    const flashGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.006, 24); flashGeo.rotateX(Math.PI / 2);
    const flash = new THREE.Mesh(flashGeo, flashMat);
    flash.position.set(mod.x - mod.w / 2 - 0.045, mod.y + 0.17, -PHONE.d / 2 - 0.003);
    // Brand mark in the lower third of the back
    const logo = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.004, 12, 64), ringMat);
    logo.position.set(0, -0.42, -PHONE.d / 2 - 0.0012);
    const logoDot = new THREE.Mesh(new THREE.CircleGeometry(0.01, 24), ringMat);
    logoDot.rotation.y = Math.PI; logoDot.position.set(0, -0.42, -PHONE.d / 2 - 0.0012);
    phone.add(flash, logo, logoDot);

    // Side buttons
    const btnGeo = (len) => { const g = new THREE.CapsuleGeometry(0.009, len, 4, 12); g.scale(1, 1, 1.8); return g; };
    const power = new THREE.Mesh(btnGeo(0.16), frameMat); power.position.set(PHONE.w / 2 + 0.002, 0.3, 0);
    const volUp = new THREE.Mesh(btnGeo(0.1), frameMat); volUp.position.set(-PHONE.w / 2 - 0.002, 0.4, 0);
    const volDown = new THREE.Mesh(btnGeo(0.1), frameMat); volDown.position.set(-PHONE.w / 2 - 0.002, 0.24, 0);
    phone.add(power, volUp, volDown);
    scene.add(phone);

    // Layout
    const fit = { visW: 1, visH: 1, scale: 1, baseY: 0 };
    function layout() {
      const w = stage.clientWidth || window.innerWidth;
      const h = stage.clientHeight || window.innerHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      fit.visH = 2 * CAMERA_Z * Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
      fit.visW = fit.visH * camera.aspect;
      if (state.narrow) {
        fit.scale = Math.min((HEIGHT_NARROW * fit.visH) / PHONE.h, (WIDTH_LIMIT_NARROW * fit.visW) / PHONE.w);
        const centerPx = NARROW_TOP_PX + (HEIGHT_NARROW * h) / 2;
        fit.baseY = (0.5 - centerPx / h) * fit.visH;
      } else {
        const frac = Math.min(HEIGHT_WIDE, MAX_PHONE_PX / h);
        fit.scale = Math.min((frac * fit.visH) / PHONE.h, (WIDTH_LIMIT_WIDE * fit.visW) / PHONE.w);
        fit.baseY = 0;
      }
    }

    // Loop
    const cur = { s: state.reduced ? state.active : state.target, tiltX: 0, tiltY: 0 };
    const tiltTarget = { x: 0, y: 0 };
    const white = new THREE.Color(1, 1, 1);
    let raf = 0, last = 0, inView = true, lost = false;

    function updateScreen(now) {
      if (!screenAnim) return;
      const p = clamp((now - screenStart) / SCREEN_FADE_MS, 0, 1);
      drawScreen(sctx, screenIndex, easeOutCubic(p));
      if (hasPrev && p < 1) { sctx.globalAlpha = 1 - p; sctx.drawImage(prev, 0, 0); sctx.globalAlpha = 1; }
      tex.needsUpdate = true;
      if (p >= 1) screenAnim = false;
    }
    function place(now) {
      const t = now / 1000;
      const p = poseAt(cur.s, state.narrow ? FLIP_LIFT_NARROW : FLIP_LIFT);
      const motion = !state.reduced;
      const bob = motion ? Math.sin(t * FLOAT_SPEED) * FLOAT_AMPLITUDE : 0;
      phone.scale.setScalar(fit.scale * p.scale);
      phone.position.set(state.narrow ? 0 : p.x * fit.visW, fit.baseY + (p.y + bob) * fit.visH, p.z);
      phone.rotation.set(p.rx + cur.tiltX, p.ry + cur.tiltY, p.rz + (motion ? Math.sin(t * FLOAT_SPEED * 0.7) * 0.012 : 0));
      const [a, c] = lightsAt(cur.s);
      rimA.color.setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace);
      rimB.color.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);
      fill.color.copy(rimA.color).lerp(white, 0.5);
      applyCss(cur.s);
    }
    function renderOnce() {
      if (lost) return;
      place(performance.now());
      renderer.render(scene, camera);
    }
    function copyColors(k) { // k = 1 snaps, smaller values ease toward the selected finish
      frameMat.color.lerp(frameTarget, k);
      ringMat.color.lerp(frameTarget, k);
      backMat.color.lerp(backTarget, k);
      moduleMat.color.lerp(backTarget, k);
    }
    const shouldRun = () => inView && !document.hidden && !state.reduced && !lost && !destroyed;
    function tick(now) {
      raf = 0;
      const dt = Math.min(0.1, (now - (last || now)) / 1000);
      last = now;
      const k = 1 - Math.exp(-DAMPING * dt);
      cur.s += (state.target - cur.s) * k;
      cur.tiltX += (tiltTarget.x - cur.tiltX) * k;
      cur.tiltY += (tiltTarget.y - cur.tiltY) * k;
      copyColors(k);
      updateScreen(now);
      place(now);
      renderer.render(scene, camera);
      if (shouldRun()) raf = requestAnimationFrame(tick); else last = 0;
    }
    function wake() { if (!raf && shouldRun()) raf = requestAnimationFrame(tick); }
    function snapColors() {
      copyColors(1);
      renderOnce();
    }
    function snap() { // reduced motion: discrete pose per step, no tilt, no fades
      cur.s = state.active; cur.tiltX = cur.tiltY = 0;
      copyColors(1);
      if (screenAnim) { screenAnim = false; drawScreen(sctx, screenIndex, 1); tex.needsUpdate = true; }
      renderOnce();
    }

    const ctrl = {
      update() { state.reduced ? snap() : wake(); },
      relayout() { layout(); state.reduced || !raf ? renderOnce() : wake(); },
      setScreen(i) {
        if (i === screenIndex) return;
        pctx.clearRect(0, 0, SW, SH); pctx.drawImage(scr, 0, 0); hasPrev = true;
        screenIndex = i; screenStart = performance.now();
        if (state.reduced) { screenAnim = false; drawScreen(sctx, i, 1); tex.needsUpdate = true; }
        else screenAnim = true;
      },
      setFinish(f) {
        frameTarget.set(f.frame); backTarget.set(f.back);
        state.reduced || !raf ? snapColors() : wake();
      },
      destroy() {
        cancelAnimationFrame(raf); raf = 0;
        scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
        [frameMat, ringMat, backMat, moduleMat, glassMat, screenMat, lensMat, flashMat].forEach(m => m.dispose());
        tex.dispose(); envRT.dispose(); pmrem.dispose(); renderer.dispose();
      },
    };

    on(root, 'pointermove', e => {
      if (e.pointerType !== 'mouse' || state.reduced) return;
      tiltTarget.y = ((e.clientX / window.innerWidth) * 2 - 1) * TILT_MAX;
      tiltTarget.x = ((e.clientY / window.innerHeight) * 2 - 1) * TILT_MAX * 0.6;
    }, { passive: true });
    on(root, 'pointerleave', () => { tiltTarget.x = tiltTarget.y = 0; });
    on(document, 'visibilitychange', () => { if (!document.hidden) { last = 0; wake(); } });
    on(canvas, 'webglcontextlost', () => {
      lost = true; cancelAnimationFrame(raf); raf = 0;
      root.dataset.mode = 'fallback';
    });
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) { last = 0; wake(); }
      }, { rootMargin: '100px' });
      io.observe(root);
      cleanups.push(() => io.disconnect());
    }
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => ctrl.relayout());
      ro.observe(stage);
      cleanups.push(() => ro.disconnect());
    } else {
      on(window, 'resize', () => ctrl.relayout());
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (destroyed || lost || screenAnim) return;
        drawScreen(sctx, screenIndex, 1); tex.needsUpdate = true;
        if (!raf) renderOnce();
      });
    }

    layout();
    view = ctrl;
    renderOnce();
    root.dataset.mode = '3d';
    wake();
  }

  start3D();

  return function destroy() {
    destroyed = true;
    cancelAnimationFrame(scrollQueued);
    clearTimeout(reserveTimer);
    cleanups.forEach(fn => fn());
    if (view) view.destroy();
    view = null;
  };
}

document.querySelectorAll(ROOT_SELECTOR).forEach(el => mountPhoneScroll(el));

export { mountPhoneScroll };
