/* Isometric Workspace Room: a low-poly studio built from three.js primitives.
   three 0.185.0 is loaded through the import map in index.html. Without WebGL the SVG drawing stays. */
const t = (s) => (typeof window.kxT === 'function' ? window.kxT(s) : s);

/* ---------- Options ---------- */
const CONFIG = {
  VIEW_HEIGHT: 10.6,          // world units visible vertically at zoom 1
  MIN_VIEW_WIDTH: 10.8,       // narrow screens: widen the frustum so the whole room fits
  MIN_VIEW_WIDTH_WIDE: 14,    // wide screens leave room for the intro on the left
  WIDE_MIN_PX: 900,
  FRAME_FRAC: 0.64,           // where the room center sits horizontally on wide screens
  FRAME_FRAC_PANEL: 0.36,     // same while the panel is open on the right
  CAMERA_AZIMUTH: Math.PI / 4,
  CAMERA_ELEVATION: 0.6,      // radians
  CAMERA_DISTANCE: 30,
  BASE_FOCUS: [0, 1.0, 0],
  FOCUS_ZOOM: 1.3,
  FOCUS_PULL: 0.45,           // how far the camera slides toward the clicked object (0 to 1)
  YAW_LIMIT: 0.42,
  PITCH_LIMIT: 0.12,
  DRAG_YAW_PER_PX: 0.0045,
  DRAG_PITCH_PER_PX: 0.0018,
  KEY_YAW_STEP: 0.1,
  KEY_PITCH_STEP: 0.04,
  DAMPING: 7,
  CLICK_SLOP_PX: 6,
  NIGHT_MS: 900,
  TYPE_CPS: 24,               // characters per second on the monitor
  HOLD_SECONDS: 3.2,          // pause on a finished file before the next one
  BLINK_MS: 530,
  DPR_CAP: 2,
  SHADOW_MAP: 1024,
  HIGHLIGHT_INTENSITY: 0.22,
  PIN_GAP_PX: 4,              // minimum space between two hotspot labels; lower ones are nudged down
  PIN_EDGE_PX: 8,             // a label that would come closer than this to the right edge flips to the left of its dot
};

const PALETTE = {
  cream: '#FDF0D5', red: '#C1121F', navy: '#003049', blue: '#669BBC', amber: '#F4A261',
  wallBack: '#FBE9C9', wallLeft: '#F1D9AF', floor: '#EDB985', seam: '#DDA26C', wood: '#D98C52',
  terracotta: '#E07A3F', leaf: '#2F7D5E', leafDark: '#245F49', soil: '#4A2F22', paper: '#FFF6E4', bezel: '#0A2433',
};

// Day hemi and fill are lifted so the cream walls in the window's shadow stay warm instead of muddy.
const LIGHTING = {
  day:   { hemiSky: '#FFF4E0', hemiGround: '#B4C4D0', hemi: 1.3, sunColor: '#FFE2B8', sun: 2.1, fill: 0.85, lamp: 0, bulb: 0, screen: 0.25 },
  night: { hemiSky: '#3A5A80', hemiGround: '#0A1A26', hemi: 0.28, sunColor: '#9DB8FF', sun: 0.4, fill: 0.08, lamp: 3.6, bulb: 3, screen: 0.8 },
};

const EDITOR = {
  bg: '#062A3E', chrome: '#031D2B', gutter: '#4F7590', gutterActive: '#C9DCE8', lineHi: 'rgba(102,155,188,.13)',
  text: '#FDF0D5', keyword: '#F4A261', string: '#9CCBE6', comment: '#7C9DB3', number: '#FFB4A2', fn: '#FF6B76',
  prop: '#B9D7EA', punct: '#C9D6DF', cursor: '#F4A261', status: '#C1121F', statusText: '#FFF6E6',
};

const SNIPPETS = [
  { name: 'room.js', lines: [
    '// A tiny studio, typed live',
    "import { createRoom } from './studio.js';",
    '',
    'const room = createRoom({',
    "  mood: 'cozy',",
    "  palette: ['#FDF0D5', '#C1121F'],",
    '  plants: 1,',
    '  coffee: 2,',
    '});',
    '',
    "room.on('click', (thing) => {",
    '  openPanel(thing.section);',
    '});',
  ] },
  { name: 'lamp.js', lines: [
    '// Night shift: warm light, cool sky',
    'export function toggleLamp(room) {',
    '  const on = !room.lamp.on;',
    '  room.lamp.set({ on, warmth: 0.8 });',
    "  room.sky.fade(on ? 'night' : 'day');",
    '  return on;',
    '}',
    '',
    '// Ship it, then make tea',
    "deploy({ target: 'portfolio' });",
  ] },
];

const SECTIONS = ['projects', 'about', 'now', 'contact'];
const SECTION_NAMES = { projects: 'Projects', about: 'About', now: 'Now', contact: 'Contact' };
const HOTSPOT_ANCHORS = {
  projects: [1.15, 2.62, -2.55],
  about: [-1.7, 3.1, -2.8],
  now: [2.45, 1.85, -0.85],
  contact: [-3.0, 2.95, 0.6],
  lamp: [2.05, 2.3, -2.2],
};

/* ---------- DOM ---------- */
const $ = (sel, root = document) => root.querySelector(sel);
const body = document.body;
const sceneEl = $('#scene');
const canvasHost = $('#scene-canvas');
const pinsEl = $('#pins');
const noteEl = $('#scene-note');
const panel = $('#panel');
const panelBody = $('#panel-body');
const kickerEl = $('#panel-kicker');
const countEl = $('#panel-count');
const prevLabel = $('#prev-label');
const nextLabel = $('#next-label');
const modeSwitch = $('#mode-switch');
const lampPin = $('[data-hotspot="lamp"]');
const openers = [...document.querySelectorAll('[data-open]')];
const reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

let sceneApi = null;
let currentSection = null;
let lastOpener = null;
let isNight = false;

/* ---------- Panel ---------- */
function openSection(id, opener) {
  if (!SECTIONS.includes(id)) return;
  if (!currentSection) lastOpener = opener || document.activeElement;
  currentSection = id;
  let target = null;
  for (const sec of panel.querySelectorAll('[data-section]')) {
    const match = sec.dataset.section === id;
    sec.hidden = !match;
    if (match) target = sec;
  }
  const i = SECTIONS.indexOf(id);
  kickerEl.textContent = t(target.dataset.kicker);
  countEl.textContent = `${i + 1} / ${SECTIONS.length}`;
  prevLabel.textContent = t(SECTION_NAMES[SECTIONS[(i + SECTIONS.length - 1) % SECTIONS.length]]);
  nextLabel.textContent = t(SECTION_NAMES[SECTIONS[(i + 1) % SECTIONS.length]]);
  panel.dataset.open = 'true';
  panelBody.scrollTop = 0;
  for (const b of openers) b.setAttribute('aria-expanded', String(b.dataset.open === id));
  target.querySelector('h2').focus({ preventScroll: true });
  sceneApi?.focus(id);
}

function closePanel() {
  if (!currentSection) return;
  currentSection = null;
  panel.dataset.open = 'false';
  for (const b of openers) b.setAttribute('aria-expanded', 'false');
  sceneApi?.focus(null);
  if (lastOpener && document.contains(lastOpener) && typeof lastOpener.focus === 'function') lastOpener.focus({ preventScroll: true });
  lastOpener = null;
}

function stepSection(dir) {
  if (!currentSection) return;
  const i = SECTIONS.indexOf(currentSection);
  openSection(SECTIONS[(i + dir + SECTIONS.length) % SECTIONS.length]);
}

function setNight(on) {
  isNight = on;
  body.dataset.mode = on ? 'night' : 'day';
  modeSwitch.setAttribute('aria-checked', String(on));
  lampPin.setAttribute('aria-pressed', String(on));
  sceneApi?.setNight(on);
}

for (const b of openers) b.addEventListener('click', () => openSection(b.dataset.open, b));
$('#panel-close').addEventListener('click', closePanel);
$('#panel-prev').addEventListener('click', () => stepSection(-1));
$('#panel-next').addEventListener('click', () => stepSection(1));
modeSwitch.addEventListener('click', () => setNight(!isNight));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && currentSection) closePanel(); });

for (const pin of pinsEl.querySelectorAll('.pin')) {
  const id = pin.dataset.hotspot;
  pin.addEventListener('click', () => (id === 'lamp' ? setNight(!isNight) : openSection(id, pin)));
  pin.addEventListener('pointerenter', () => sceneApi?.highlight(id));
  pin.addEventListener('pointerleave', () => sceneApi?.highlight(null));
  pin.addEventListener('focus', () => sceneApi?.highlight(id));
  pin.addEventListener('blur', () => sceneApi?.highlight(null));
}

/* ---------- Contact ---------- */
const form = $('#contact-form');
const formStatus = $('#form-status');
const submitBtn = $('#form-submit');
const copyBtn = $('#copy-mail');
const SEND_DELAY_MS = 900;
let copyTimer = 0;

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const email = $('#f-email');
  const message = $('#f-message');
  formStatus.dataset.tone = 'error';
  if (!email.value.trim() || !email.checkValidity()) {
    email.setAttribute('aria-invalid', 'true');
    formStatus.textContent = t('Add a valid email so I can reply.');
    email.focus();
    return;
  }
  email.removeAttribute('aria-invalid');
  if (message.value.trim().length < 10) {
    message.setAttribute('aria-invalid', 'true');
    formStatus.textContent = t('Add a line or two about the project.');
    message.focus();
    return;
  }
  message.removeAttribute('aria-invalid');
  formStatus.dataset.tone = '';
  formStatus.textContent = '';
  submitBtn.disabled = true;
  submitBtn.textContent = t('Sending…');
  setTimeout(() => {
    submitBtn.disabled = false;
    submitBtn.textContent = t('Send message');
    formStatus.dataset.tone = 'ok';
    formStatus.textContent = t('Thanks! Your note is in the queue. Expect a reply within two working days.');
    form.reset();
  }, SEND_DELAY_MS);
});

copyBtn.addEventListener('click', async () => {
  const addrEl = $('#mail-addr');
  const addr = addrEl.textContent.trim();
  const policy = document.permissionsPolicy || document.featurePolicy;
  const allowed = !policy || typeof policy.allowsFeature !== 'function' || policy.allowsFeature('clipboard-write');
  let ok = false;
  if (allowed && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try { await navigator.clipboard.writeText(addr); ok = true; } catch { ok = false; }
  }
  if (!ok) {
    const range = document.createRange();
    range.selectNodeContents(addrEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }
  copyBtn.textContent = t(ok ? 'Copied' : 'Selected, press Ctrl+C');
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copyBtn.textContent = t('Copy email'); }, 1800);
});

/* ---------- Helpers ---------- */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let r = Math.imul(a ^ (a >>> 15), 1 | a);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

/* ---------- Monitor: a live mini code editor drawn on a canvas ---------- */
function colorize(text) {
  const KEYWORDS = new Set(['import', 'from', 'const', 'let', 'export', 'function', 'return', 'await', 'if', 'new']);
  const colors = new Array(text.length).fill(EDITOR.text);
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') colors[i++] = EDITOR.comment;
    } else if (ch === "'") {
      colors[i++] = EDITOR.string;
      while (i < text.length && text[i] !== '\n') { const c = text[i]; colors[i++] = EDITOR.string; if (c === "'") break; }
    } else if (/[A-Za-z_$]/.test(ch)) {
      let j = i;
      while (j < text.length && /[\w$]/.test(text[j])) j++;
      const word = text.slice(i, j);
      let k = j;
      while (text[k] === ' ') k++;
      let color = EDITOR.text;
      if (KEYWORDS.has(word)) color = EDITOR.keyword;
      else if (text[k] === '(') color = EDITOR.fn;
      else if (text[i - 1] === '.' || text[k] === ':') color = EDITOR.prop;
      for (let p = i; p < j; p++) colors[p] = color;
      i = j;
    } else if (/\d/.test(ch)) {
      while (i < text.length && /[\d.]/.test(text[i])) colors[i++] = EDITOR.number;
    } else {
      colors[i++] = /[{}()[\];,.:=>!?]/.test(ch) ? EDITOR.punct : EDITOR.text;
    }
  }
  return colors;
}

function createEditor(THREE) {
  const W = 768, H = 456, TAB_H = 38, STATUS_H = 28, PAD_TOP = 12, LINE_H = 22, GUTTER = 52, FONT_SIZE = 15, MINIMAP_W = 70;
  const MONO = 'ui-monospace,"SFMono-Regular",Menlo,Consolas,"Liberation Mono",monospace';
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  ctx.font = `${FONT_SIZE}px ${MONO}`;
  const charW = ctx.measureText('M').width;

  const files = SNIPPETS.map(({ name, lines }) => {
    const localized = lines.map((line) => {
      const idx = line.indexOf('// ');
      return idx === -1 ? line : line.slice(0, idx + 3) + t(line.slice(idx + 3));
    });
    const text = localized.join('\n');
    const lineStarts = [];
    let pos = 0;
    for (const l of localized) { lineStarts.push(pos); pos += l.length + 1; }
    return { name, text, colors: colorize(text), lineStarts, lineLens: localized.map((l) => l.length) };
  });

  let fileIdx = 0, shown = 0, acc = 0, phase = 'typing', hold = 0, blinkOn = true, blinkClock = 0, reduced = false;
  const nextDelay = (ch) => (ch === '\n' ? 6 : 0.55 + Math.random() * 0.9) / CONFIG.TYPE_CPS;
  let delay = nextDelay();

  function draw() {
    const f = files[fileIdx];
    ctx.fillStyle = EDITOR.bg;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = EDITOR.chrome;
    ctx.fillRect(0, 0, W, TAB_H);
    ctx.font = `600 ${FONT_SIZE - 1}px ${MONO}`;
    ctx.textBaseline = 'middle';
    let x = 0;
    files.forEach((file, i) => {
      const w = 40 + file.name.length * charW;
      if (i === fileIdx) {
        ctx.fillStyle = EDITOR.bg; ctx.fillRect(x, 0, w, TAB_H);
        ctx.fillStyle = EDITOR.status; ctx.fillRect(x, 0, w, 3);
      }
      ctx.fillStyle = i === fileIdx ? EDITOR.text : EDITOR.gutter;
      ctx.fillText(file.name, x + 20, TAB_H / 2 + 1);
      x += w;
    });
    const live = t('Live');
    ctx.font = `700 ${FONT_SIZE - 3}px ${MONO}`;
    const liveW = ctx.measureText(live).width;
    ctx.fillStyle = EDITOR.fn;
    ctx.beginPath(); ctx.arc(W - liveW - 30, TAB_H / 2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = EDITOR.gutterActive;
    ctx.fillText(live, W - liveW - 18, TAB_H / 2 + 1);

    const typed = f.text.slice(0, shown);
    const rows = typed.split('\n').length;
    const maxRows = Math.floor((H - TAB_H - STATUS_H - PAD_TOP) / LINE_H);
    const first = Math.max(0, rows - maxRows);
    const curRow = rows - 1;
    const curCol = shown - f.lineStarts[curRow];

    ctx.font = `${FONT_SIZE}px ${MONO}`;
    ctx.textBaseline = 'alphabetic';
    for (let r = first; r < rows; r++) {
      const top = TAB_H + PAD_TOP + (r - first) * LINE_H;
      const baseline = top + LINE_H - 6;
      if (r === curRow) { ctx.fillStyle = EDITOR.lineHi; ctx.fillRect(0, top, W - MINIMAP_W, LINE_H); }
      ctx.textAlign = 'right';
      ctx.fillStyle = r === curRow ? EDITOR.gutterActive : EDITOR.gutter;
      ctx.fillText(String(r + 1), GUTTER - 16, baseline);
      ctx.textAlign = 'left';
      const start = f.lineStarts[r];
      const len = Math.max(0, Math.min(f.lineLens[r], shown - start));
      let runStart = 0;
      for (let c = 1; c <= len; c++) {
        if (c === len || f.colors[start + c] !== f.colors[start + runStart]) {
          ctx.fillStyle = f.colors[start + runStart];
          ctx.fillText(f.text.slice(start + runStart, start + c), GUTTER + runStart * charW, baseline);
          runStart = c;
        }
      }
      if (r === curRow && blinkOn) {
        ctx.fillStyle = EDITOR.cursor;
        ctx.fillRect(GUTTER + curCol * charW, top + 3, 2.5, LINE_H - 6);
      }
    }

    const mx = W - MINIMAP_W + 14;
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(W - MINIMAP_W, TAB_H, MINIMAP_W, H - TAB_H - STATUS_H);
    f.lineLens.forEach((len, r) => {
      if (!len) return;
      const start = f.lineStarts[r];
      const indent = f.text.slice(start, start + len).search(/\S/);
      ctx.globalAlpha = start < shown ? 0.75 : 0.12;
      ctx.fillStyle = f.colors[start + Math.max(0, indent)];
      ctx.fillRect(mx + indent * 1.2, TAB_H + 14 + r * 5, Math.min(44, len * 1.2), 3);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = EDITOR.status;
    ctx.fillRect(0, H - STATUS_H, W, STATUS_H);
    ctx.fillStyle = EDITOR.statusText;
    ctx.font = `600 ${FONT_SIZE - 2}px ${MONO}`;
    ctx.textBaseline = 'middle';
    ctx.fillText(phase === 'typing' ? `● ${t('Typing…')}` : `✓ ${t('Saved')}`, 16, H - STATUS_H / 2 + 1);
    ctx.textAlign = 'right';
    ctx.fillText(`${t('Line')} ${curRow + 1}, ${t('Col')} ${curCol + 1}    UTF-8    JS`, W - 16, H - STATUS_H / 2 + 1);
    ctx.textAlign = 'left';
    texture.needsUpdate = true;
  }

  function update(dt) {
    if (reduced) return false;
    const f = files[fileIdx];
    let dirty = false;
    if (phase === 'typing') {
      acc += dt;
      while (acc >= delay && shown < f.text.length) {
        acc -= delay;
        shown++;
        delay = nextDelay(f.text[shown]);
        dirty = true;
      }
      if (shown >= f.text.length) { phase = 'hold'; hold = CONFIG.HOLD_SECONDS; acc = 0; dirty = true; }
    } else {
      hold -= dt;
      if (hold <= 0) { fileIdx = (fileIdx + 1) % files.length; shown = 0; phase = 'typing'; delay = nextDelay(); dirty = true; }
    }
    blinkClock += dt;
    const blink = phase === 'typing' || Math.floor((blinkClock * 1000) / CONFIG.BLINK_MS) % 2 === 0;
    if (blink !== blinkOn) { blinkOn = blink; dirty = true; }
    if (dirty) draw();
    return true;
  }

  function setReduced(on) {
    reduced = on;
    if (on) { fileIdx = 0; shown = files[0].text.length; phase = 'hold'; blinkOn = false; }
    else { phase = 'hold'; hold = 1; blinkOn = true; }
    draw();
  }

  return { texture, update, setReduced, draw, dispose: () => texture.dispose() };
}

/* ---------- Window sky ---------- */
function skyTexture(THREE, night) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 208;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, c.height);
  if (night) { grad.addColorStop(0, '#001826'); grad.addColorStop(1, '#0B3A57'); }
  else { grad.addColorStop(0, '#79B3D6'); grad.addColorStop(1, '#D8ECF5'); }
  g.fillStyle = grad;
  g.fillRect(0, 0, c.width, c.height);
  const rnd = mulberry32(night ? 7 : 3);
  if (night) {
    for (let i = 0; i < 46; i++) {
      g.globalAlpha = 0.35 + rnd() * 0.65;
      g.fillStyle = '#FDF0D5';
      g.fillRect(rnd() * c.width, rnd() * c.height * 0.75, 1.5 + rnd() * 1.5, 1.5 + rnd() * 1.5);
    }
    g.globalAlpha = 1;
    g.fillStyle = '#FDF0D5';
    g.beginPath(); g.arc(78, 62, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#022235';
    g.beginPath(); g.arc(90, 54, 20, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#04293F';
  } else {
    const sun = g.createRadialGradient(70, 60, 4, 70, 60, 70);
    sun.addColorStop(0, 'rgba(255,243,214,1)'); sun.addColorStop(0.25, 'rgba(255,226,184,.9)'); sun.addColorStop(1, 'rgba(255,226,184,0)');
    g.fillStyle = sun; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = 'rgba(255,255,255,.92)';
    for (const [cx, cy, s] of [[170, 52, 1], [118, 96, 0.7]]) {
      g.beginPath();
      g.ellipse(cx, cy, 34 * s, 12 * s, 0, 0, Math.PI * 2);
      g.ellipse(cx - 16 * s, cy - 6 * s, 18 * s, 12 * s, 0, 0, Math.PI * 2);
      g.ellipse(cx + 14 * s, cy - 8 * s, 16 * s, 11 * s, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#669BBC';
  }
  g.beginPath();
  g.moveTo(0, 170); g.quadraticCurveTo(60, 138, 120, 164); g.quadraticCurveTo(190, 128, 256, 156);
  g.lineTo(256, 208); g.lineTo(0, 208); g.closePath(); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- The 3D room ---------- */
function createRoom(THREE, hooks) {
  const ac = new AbortController();
  const listen = (el, type, fn, opts = {}) => el.addEventListener(type, fn, { ...opts, signal: ac.signal });
  const geometries = [], materials = [], textures = [];
  const keep = (list, item) => { list.push(item); return item; };
  const UP = new THREE.Vector3(0, 1, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CONFIG.DPR_CAP));
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const pivot = new THREE.Group();
  const room = new THREE.Group();
  scene.add(pivot);
  pivot.add(room);

  const mat = (color, extra = {}) => keep(materials, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra }));
  function add(geo, material, pos, parent = room, opts = {}) {
    keep(geometries, geo);
    const m = new THREE.Mesh(geo, typeof material === 'string' ? mat(material) : material);
    m.position.set(pos[0], pos[1], pos[2]);
    if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
    m.castShadow = opts.cast !== false;
    m.receiveShadow = opts.receive !== false;
    parent.add(m);
    return m;
  }
  const box = (w, h, d, material, pos, parent, opts) => add(new THREE.BoxGeometry(w, h, d), material, pos, parent, opts);
  const cyl = (rt, rb, h, seg, material, pos, parent, opts) => add(new THREE.CylinderGeometry(rt, rb, h, seg), material, pos, parent, opts);
  function rod(a, b, r, material, parent) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const m = add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), material, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], parent);
    m.quaternion.setFromUnitVectors(UP, B.sub(A).normalize());
    return m;
  }
  const hotspotGroup = (id) => { const g = new THREE.Group(); g.userData.hotspot = id; room.add(g); return g; };
  const P = PALETTE;

  // Plinth, floor, rug
  box(6.9, 0.5, 6.9, P.navy, [0, -0.55, 0]);
  box(6.94, 0.06, 6.94, P.red, [0, -0.32, 0]);
  box(6.4, 0.3, 6.4, P.floor, [0, -0.15, 0]);
  for (let i = 1; i < 8; i++) box(0.015, 0.004, 6.2, P.seam, [-3.2 + i * 0.8, 0.002, 0.1], room, { cast: false });
  cyl(1.6, 1.6, 0.03, 14, P.navy, [0.4, 0.015, 0.5], room, { cast: false });
  cyl(1.45, 1.45, 0.036, 14, P.paper, [0.4, 0.018, 0.5], room, { cast: false });
  cyl(1.38, 1.38, 0.042, 14, P.blue, [0.4, 0.021, 0.5], room, { cast: false });

  // Walls: the left one is four boxes around the window opening
  box(6.4, 3.6, 0.2, P.wallBack, [0, 1.8, -3.1]);
  box(0.2, 1.35, 6.2, P.wallLeft, [-3.1, 0.675, 0.1]);
  box(0.2, 0.95, 6.2, P.wallLeft, [-3.1, 3.125, 0.1]);
  box(0.2, 1.3, 2.8, P.wallLeft, [-3.1, 2.0, -1.6]);
  box(0.2, 1.3, 1.8, P.wallLeft, [-3.1, 2.0, 2.3]);
  box(6.4, 0.05, 0.2, P.red, [0, 3.625, -3.1], room, { cast: false });
  box(0.2, 0.05, 6.2, P.red, [-3.1, 3.625, 0.1], room, { cast: false });
  box(6.4, 1.0, 0.04, P.blue, [0, 0.5, -2.98]);
  box(6.4, 0.06, 0.08, P.paper, [0, 1.02, -2.96]);
  box(0.04, 1.0, 6.2, P.blue, [-2.98, 0.5, 0.1]);
  box(0.08, 0.06, 6.2, P.paper, [-2.96, 1.02, 0.1]);

  // Wall art and clock
  box(0.05, 0.95, 0.75, P.navy, [-2.97, 2.3, -1.9]);
  box(0.02, 0.85, 0.65, P.amber, [-2.94, 2.3, -1.9]);
  cyl(0.18, 0.18, 0.02, 18, P.red, [-2.925, 2.42, -1.9], room, { rot: [0, 0, Math.PI / 2] });
  box(0.02, 0.06, 0.5, P.navy, [-2.925, 2.05, -1.9]);
  cyl(0.29, 0.29, 0.04, 20, P.navy, [2.55, 2.95, -2.98], room, { rot: [Math.PI / 2, 0, 0] });
  cyl(0.25, 0.25, 0.05, 20, P.paper, [2.55, 2.95, -2.96], room, { rot: [Math.PI / 2, 0, 0] });
  const now = new Date();
  const hands = new THREE.Group();
  hands.position.set(2.55, 2.95, -2.925);
  room.add(hands);
  const hourHand = box(0.03, 0.13, 0.015, P.navy, [0, 0.055, 0], new THREE.Group());
  const minuteHand = box(0.02, 0.2, 0.015, P.red, [0, 0.09, 0.005], new THREE.Group());
  const hourPivot = hourHand.parent, minutePivot = minuteHand.parent;
  hands.add(hourPivot, minutePivot);
  hourPivot.rotation.z = -((now.getHours() % 12) + now.getMinutes() / 60) * (Math.PI / 6);
  minutePivot.rotation.z = -now.getMinutes() * (Math.PI / 30);

  // Window (opens Contact)
  const windowGroup = hotspotGroup('contact');
  box(0.28, 0.08, 1.76, P.navy, [-3.1, 2.69, 0.6], windowGroup);
  box(0.28, 0.08, 1.76, P.navy, [-3.1, 1.31, 0.6], windowGroup);
  box(0.28, 1.46, 0.08, P.navy, [-3.1, 2.0, -0.24], windowGroup);
  box(0.28, 1.46, 0.08, P.navy, [-3.1, 2.0, 1.44], windowGroup);
  box(0.06, 1.3, 0.05, P.navy, [-3.1, 2.0, 0.6], windowGroup);
  box(0.06, 0.05, 1.6, P.navy, [-3.1, 2.0, 0.6], windowGroup);
  box(0.42, 0.06, 1.9, P.red, [-2.88, 1.27, 0.6], windowGroup);
  add(new THREE.ConeGeometry(0.1, 0.34, 3), P.paper, [-2.85, 1.37, 1.05], windowGroup, { rot: [0, 0.4, -Math.PI / 2] });
  const dayTex = keep(textures, skyTexture(THREE, false));
  const nightTex = keep(textures, skyTexture(THREE, true));
  const skyNightMat = keep(materials, new THREE.MeshBasicMaterial({ map: nightTex, toneMapped: false }));
  const skyDayMat = keep(materials, new THREE.MeshBasicMaterial({ map: dayTex, toneMapped: false, transparent: true }));
  add(new THREE.PlaneGeometry(1.6, 1.3), skyNightMat, [-3.16, 2.0, 0.6], windowGroup, { rot: [0, Math.PI / 2, 0], cast: false, receive: false });
  add(new THREE.PlaneGeometry(1.6, 1.3), skyDayMat, [-3.14, 2.0, 0.6], windowGroup, { rot: [0, Math.PI / 2, 0], cast: false, receive: false });

  // Shelf (opens About)
  const shelf = hotspotGroup('about');
  for (const y of [1.75, 2.55]) {
    box(1.9, 0.07, 0.42, P.wood, [-1.7, y, -2.79], shelf);
    box(0.06, 0.18, 0.3, P.navy, [-2.45, y - 0.12, -2.86], shelf);
    box(0.06, 0.18, 0.3, P.navy, [-0.95, y - 0.12, -2.86], shelf);
  }
  const bookColors = [P.red, P.navy, P.blue, P.amber, P.paper, '#8E1B24'];
  function bookRow(y, x0, x1, seed) {
    const rnd = mulberry32(seed);
    let x = x0;
    while (x < x1) {
      const w = 0.08 + rnd() * 0.07, h = 0.28 + rnd() * 0.18;
      if (x + w > x1) break;
      box(w, h, 0.3, bookColors[Math.floor(rnd() * bookColors.length)], [x + w / 2, y + h / 2, -2.8], shelf);
      x += w + 0.012;
    }
    const lw = 0.1, lh = 0.36;
    box(lw, lh, 0.3, P.blue, [x + 0.08, y + lh / 2 - 0.01, -2.8], shelf, { rot: [0, 0, -0.32] });
  }
  bookRow(1.785, -2.58, -1.75, 11);
  bookRow(2.585, -2.1, -1.2, 29);
  add(new THREE.IcosahedronGeometry(0.17, 1), P.blue, [-1.15, 2.03, -2.8], shelf);
  cyl(0.02, 0.02, 0.1, 6, P.navy, [-1.15, 1.83, -2.8], shelf);
  cyl(0.08, 0.1, 0.03, 10, P.navy, [-1.15, 1.8, -2.8], shelf);
  cyl(0.09, 0.07, 0.16, 8, P.terracotta, [-2.4, 2.665, -2.8], shelf);
  add(new THREE.CapsuleGeometry(0.05, 0.14, 3, 6), P.leaf, [-2.4, 2.85, -2.8], shelf);

  // Desk, drawer unit, chair, mug, notebook
  box(2.7, 0.1, 1.15, P.wood, [1.15, 1.05, -2.3]);
  for (const [x, z] of [[2.42, -2.8], [2.42, -1.8], [-0.12, -2.8]]) box(0.08, 1.0, 0.08, P.navy, [x, 0.5, z]);
  box(0.7, 0.72, 1.0, P.paper, [0.2, 0.36, -2.3]);
  box(0.22, 0.04, 0.03, P.red, [0.2, 0.55, -1.79]);
  box(0.22, 0.04, 0.03, P.red, [0.2, 0.2, -1.79]);
  const mug = cyl(0.09, 0.08, 0.2, 12, P.red, [0.15, 1.2, -1.98]);
  add(new THREE.TorusGeometry(0.055, 0.016, 6, 12), mug.material, [0.25, 1.2, -1.98]);
  box(0.36, 0.025, 0.46, P.amber, [0.32, 1.112, -2.5], room, { rot: [0, 0.25, 0] });
  const chair = new THREE.Group();
  chair.position.set(1.15, 0, -1.25);
  chair.rotation.y = 0.28;
  room.add(chair);
  cyl(0.36, 0.4, 0.05, 5, P.navy, [0, 0.06, 0], chair);
  cyl(0.04, 0.04, 0.6, 8, P.navy, [0, 0.38, 0], chair);
  box(0.74, 0.1, 0.7, P.blue, [0, 0.72, 0], chair);
  box(0.7, 0.78, 0.08, '#4F86A8', [0, 1.18, 0.34], chair, { rot: [-0.08, 0, 0] });

  // Monitor, keyboard and mouse (open Projects)
  const monitor = hotspotGroup('projects');
  box(0.5, 0.04, 0.3, P.navy, [1.15, 1.12, -2.6], monitor);
  box(0.08, 0.5, 0.06, P.navy, [1.15, 1.36, -2.68], monitor);
  box(1.62, 0.98, 0.07, P.bezel, [1.15, 1.95, -2.6], monitor);
  box(0.9, 0.5, 0.1, P.bezel, [1.15, 1.95, -2.68], monitor);
  const editor = createEditor(THREE);
  const screenMat = keep(materials, new THREE.MeshBasicMaterial({ map: editor.texture, toneMapped: false }));
  add(new THREE.PlaneGeometry(1.5, 0.89), screenMat, [1.15, 1.95, -2.562], monitor, { cast: false, receive: false });
  box(0.9, 0.04, 0.3, P.paper, [1.05, 1.12, -2.02], monitor);
  box(0.82, 0.012, 0.22, '#E5CFA8', [1.05, 1.146, -2.02], monitor, { cast: false });
  box(0.1, 0.045, 0.16, P.paper, [1.72, 1.122, -2.0], monitor);

  // Desk lamp (toggles night)
  const lamp = hotspotGroup('lamp');
  const lampRed = mat(P.red);
  cyl(0.14, 0.16, 0.05, 14, P.navy, [2.2, 1.125, -2.45], lamp);
  rod([2.2, 1.14, -2.45], [2.3, 1.75, -2.65], 0.025, lampRed, lamp);
  add(new THREE.SphereGeometry(0.045, 10, 8), P.navy, [2.3, 1.75, -2.65], lamp);
  rod([2.3, 1.75, -2.65], [2.0, 1.97, -2.2], 0.022, lampRed, lamp);
  const shadeMat = mat(P.red, { side: THREE.DoubleSide });
  add(new THREE.ConeGeometry(0.2, 0.26, 14, 1, true), shadeMat, [2.0, 1.9, -2.2], lamp, { rot: [0.25, 0, 0.3] });
  const bulbMat = mat('#FFE9C7', { emissive: '#FFB15C', emissiveIntensity: 0 });
  const bulb = add(new THREE.SphereGeometry(0.07, 12, 8), bulbMat, [1.99, 1.82, -2.18], lamp, { cast: false });
  bulb.userData.ownGlow = true;

  // Floor plant (opens Now)
  const plant = hotspotGroup('now');
  cyl(0.3, 0.22, 0.55, 10, P.terracotta, [2.45, 0.275, -0.85], plant);
  cyl(0.33, 0.33, 0.07, 10, P.terracotta, [2.45, 0.53, -0.85], plant);
  cyl(0.28, 0.28, 0.02, 10, P.soil, [2.45, 0.565, -0.85], plant, { cast: false });
  const leaves = new THREE.Group();
  leaves.position.set(2.45, 0.56, -0.85);
  plant.add(leaves);
  const leafRnd = mulberry32(5);
  for (let i = 0; i < 9; i++) {
    const h = 0.75 + leafRnd() * 0.55;
    const geo = new THREE.ConeGeometry(0.13, h, 4);
    geo.translate(0, h / 2, 0);
    geo.scale(1, 1, 0.35);
    const holder = new THREE.Group();
    holder.rotation.y = i * 2.4;
    leaves.add(holder);
    add(geo, i % 2 ? P.leafDark : P.leaf, [0, 0, 0], holder, { rot: [0, 0, 0.25 + leafRnd() * 0.45] });
  }

  // Lights live in the pivot so the lighting turns with the room
  const hemi = new THREE.HemisphereLight(LIGHTING.day.hemiSky, LIGHTING.day.hemiGround, LIGHTING.day.hemi);
  pivot.add(hemi);
  const sun = new THREE.DirectionalLight(LIGHTING.day.sunColor, LIGHTING.day.sun);
  sun.position.set(-9, 6.5, 3.5);
  sun.target.position.set(0.5, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(CONFIG.SHADOW_MAP, CONFIG.SHADOW_MAP);
  Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 30 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  pivot.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#FFFFFF', LIGHTING.day.fill);
  fill.position.set(6, 8, 8);
  scene.add(fill);
  const lampLight = new THREE.PointLight('#FFB366', 0, 0, 2);
  lampLight.position.set(1.99, 1.78, -2.15);
  room.add(lampLight);
  const screenLight = new THREE.PointLight('#8EC1E0', LIGHTING.day.screen, 3, 2);
  screenLight.position.set(1.15, 1.95, -2.2);
  room.add(screenLight);

  const spots = {};
  room.children.forEach((g) => { if (g.userData.hotspot) spots[g.userData.hotspot] = { group: g, anchor: new THREE.Vector3(...HOTSPOT_ANCHORS[g.userData.hotspot]) }; });
  const pickables = [];
  Object.values(spots).forEach(({ group }) => group.traverse((o) => { if (o.isMesh) pickables.push(o); }));

  /* ----- State ----- */
  let reduced = !!(reduceMQ && reduceMQ.matches);
  const baseFocus = new THREE.Vector3(...CONFIG.BASE_FOCUS);
  const cur = { yaw: 0, pitch: 0, zoom: 1, frac: 0.5, focus: baseFocus.clone() };
  const target = { yaw: 0, pitch: 0, zoom: 1, focus: baseFocus.clone() };
  let panelOpen = false;
  let width = 1, height = 1;
  let night = { from: 0, to: 0, value: 0, start: 0, active: false };
  let hovered = null;
  let raf = 0, last = 0, inView = true;
  const tmp = new THREE.Vector3();
  const pins = [...pinsEl.querySelectorAll('.pin')];
  // x, y: anchor on screen; w, h, dot: cached pill size and dot offset; left: pill's left edge after a possible flip
  const pinBoxes = pins.map((pin) => ({ pin, x: 0, y: 0, w: 0, h: 0, dot: 0, left: 0, flip: false }));
  const cDayHemi = new THREE.Color(LIGHTING.day.hemiSky), cNightHemi = new THREE.Color(LIGHTING.night.hemiSky);
  const cDayGround = new THREE.Color(LIGHTING.day.hemiGround), cNightGround = new THREE.Color(LIGHTING.night.hemiGround);
  const cDaySun = new THREE.Color(LIGHTING.day.sunColor), cNightSun = new THREE.Color(LIGHTING.night.sunColor);

  function applyNight(k) {
    const D = LIGHTING.day, N = LIGHTING.night;
    hemi.color.lerpColors(cDayHemi, cNightHemi, k);
    hemi.groundColor.lerpColors(cDayGround, cNightGround, k);
    hemi.intensity = lerp(D.hemi, N.hemi, k);
    sun.color.lerpColors(cDaySun, cNightSun, k);
    sun.intensity = lerp(D.sun, N.sun, k);
    fill.intensity = lerp(D.fill, N.fill, k);
    lampLight.intensity = lerp(D.lamp, N.lamp, k);
    bulbMat.emissiveIntensity = lerp(D.bulb, N.bulb, k);
    screenLight.intensity = lerp(D.screen, N.screen, k);
    skyDayMat.opacity = 1 - k;
  }

  function isWide() { return width >= CONFIG.WIDE_MIN_PX; }

  function updateCamera() {
    const aspect = width / height;
    const minW = isWide() ? CONFIG.MIN_VIEW_WIDTH_WIDE : CONFIG.MIN_VIEW_WIDTH;
    const viewH = Math.max(CONFIG.VIEW_HEIGHT, minW / aspect);
    const fullW = viewH * aspect;
    camera.left = -fullW * cur.frac;
    camera.right = fullW * (1 - cur.frac);
    camera.top = viewH / 2;
    camera.bottom = -viewH / 2;
    camera.zoom = cur.zoom;
    camera.updateProjectionMatrix();
    const el = CONFIG.CAMERA_ELEVATION + cur.pitch, az = CONFIG.CAMERA_AZIMUTH, d = CONFIG.CAMERA_DISTANCE;
    camera.position.set(cur.focus.x + Math.cos(el) * Math.sin(az) * d, cur.focus.y + Math.sin(el) * d, cur.focus.z + Math.cos(el) * Math.cos(az) * d);
    camera.lookAt(cur.focus);
  }

  // Sizes are read once per resize, not per frame. The dot offset is the pill's negative left margin from the stylesheet.
  function measurePins() {
    for (const b of pinBoxes) {
      b.w = b.pin.offsetWidth;
      b.h = b.pin.offsetHeight;
      b.dot = -parseFloat(getComputedStyle(b.pin).marginLeft) || 0;
    }
  }

  // Projects each anchor, flips labels that would touch the right edge, then nudges labels down so no two pills overlap.
  function updatePins() {
    const edge = width - CONFIG.PIN_EDGE_PX;
    for (const b of pinBoxes) {
      tmp.copy(spots[b.pin.dataset.hotspot].anchor);
      room.localToWorld(tmp);
      tmp.project(camera);
      b.x = ((tmp.x + 1) / 2) * width;
      b.y = ((1 - tmp.y) / 2) * height;
      b.flip = b.x - b.dot + b.w > edge;
      b.left = b.flip ? b.x + b.dot - b.w : b.x - b.dot;
    }
    const order = [...pinBoxes].sort((a, b) => a.y - b.y);
    const gap = CONFIG.PIN_GAP_PX;
    for (let i = 1; i < order.length; i++) {
      const p = order[i];
      for (let j = 0; j < i; j++) {
        const q = order[j];
        const overlapX = p.left < q.left + q.w + gap && q.left < p.left + p.w + gap;
        if (overlapX && p.y < q.y + q.h + gap && p.y > q.y - p.h - gap) p.y = q.y + q.h + gap;
      }
    }
    for (const b of pinBoxes) {
      b.pin.classList.toggle('is-flipped', b.flip);
      const tx = b.flip ? b.x - b.w + 2 * b.dot : b.x;
      b.pin.style.transform = `translate3d(${tx.toFixed(1)}px,${b.y.toFixed(1)}px,0)`;
    }
  }

  function render() {
    pivot.rotation.y = cur.yaw;
    updateCamera();
    renderer.render(scene, camera);
    updatePins();
  }

  function step(dt, now) {
    const k = reduced ? 1 : 1 - Math.exp(-CONFIG.DAMPING * dt);
    const fracTarget = isWide() ? (panelOpen ? CONFIG.FRAME_FRAC_PANEL : CONFIG.FRAME_FRAC) : 0.5;
    cur.yaw += (target.yaw - cur.yaw) * k;
    cur.pitch += (target.pitch - cur.pitch) * k;
    cur.zoom += (target.zoom - cur.zoom) * k;
    cur.frac += (fracTarget - cur.frac) * k;
    cur.focus.lerp(target.focus, k);
    const settled = Math.abs(target.yaw - cur.yaw) < 1e-4 && Math.abs(target.pitch - cur.pitch) < 1e-4 &&
      Math.abs(target.zoom - cur.zoom) < 1e-4 && Math.abs(fracTarget - cur.frac) < 1e-4 && cur.focus.distanceTo(target.focus) < 1e-4;

    if (night.active) {
      const p = reduced ? 1 : clamp((now - night.start) / CONFIG.NIGHT_MS, 0, 1);
      night.value = lerp(night.from, night.to, easeInOut(p));
      applyNight(night.value);
      if (p >= 1) night.active = false;
    }
    const typing = editor.update(dt);
    if (!reduced) leaves.rotation.z = Math.sin(now / 900) * 0.035;
    return !settled || night.active || typing;
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const busy = step(dt, now);
    render();
    if (busy && inView && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function kick() {
    if (raf || !inView || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    width = Math.max(1, canvasHost.clientWidth);
    height = Math.max(1, canvasHost.clientHeight);
    renderer.setSize(width, height, false);
    if (reduced) cur.frac = isWide() ? (panelOpen ? CONFIG.FRAME_FRAC_PANEL : CONFIG.FRAME_FRAC) : 0.5;
    measurePins();
    render();
    kick();
  }

  function highlight(id) {
    if (id === hovered) return;
    hovered = id;
    for (const [key, spot] of Object.entries(spots)) {
      spot.group.traverse((o) => {
        if (!o.isMesh || o.userData.ownGlow || !o.material.emissive) return;
        o.material.emissive.set(key === id ? PALETTE.red : 0x000000);
        o.material.emissiveIntensity = key === id ? CONFIG.HIGHLIGHT_INTENSITY : 1;
      });
    }
    for (const pin of pins) pin.classList.toggle('is-hot', pin.dataset.hotspot === id);
    render();
  }

  /* ----- Picking and drag ----- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function pick(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(pickables, false)[0];
    let o = hit ? hit.object : null;
    while (o && !o.userData.hotspot) o = o.parent;
    return o ? o.userData.hotspot : null;
  }

  const drag = { active: false, moved: false, x: 0, y: 0, yaw: 0, pitch: 0, id: -1 };
  listen(renderer.domElement, 'pointerdown', (e) => {
    if (e.button !== 0) return;
    Object.assign(drag, { active: true, moved: false, x: e.clientX, y: e.clientY, yaw: target.yaw, pitch: target.pitch, id: e.pointerId });
  });
  listen(renderer.domElement, 'pointermove', (e) => {
    if (drag.active && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) > CONFIG.CLICK_SLOP_PX) {
        drag.moved = true;
        canvasHost.classList.add('is-dragging');
        try { renderer.domElement.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
      }
      if (drag.moved) {
        target.yaw = clamp(drag.yaw + dx * CONFIG.DRAG_YAW_PER_PX, -CONFIG.YAW_LIMIT, CONFIG.YAW_LIMIT);
        target.pitch = clamp(drag.pitch + dy * CONFIG.DRAG_PITCH_PER_PX, -CONFIG.PITCH_LIMIT, CONFIG.PITCH_LIMIT);
        kick();
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      const id = pick(e);
      canvasHost.classList.toggle('is-hovering', !!id);
      highlight(id);
    }
  });
  const endDrag = (e, cancelled) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    const wasClick = !drag.moved && !cancelled;
    drag.active = false;
    canvasHost.classList.remove('is-dragging');
    if (wasClick) {
      const id = pick(e);
      if (id) hooks.onHotspot(id);
      else hooks.onEmpty();
    }
  };
  listen(renderer.domElement, 'pointerup', (e) => endDrag(e, false));
  listen(renderer.domElement, 'pointercancel', (e) => endDrag(e, true));
  listen(renderer.domElement, 'pointerleave', () => { if (!drag.active) { canvasHost.classList.remove('is-hovering'); highlight(null); } });

  listen(canvasHost, 'keydown', (e) => {
    const moves = {
      ArrowLeft: [-CONFIG.KEY_YAW_STEP, 0], ArrowRight: [CONFIG.KEY_YAW_STEP, 0],
      ArrowUp: [0, CONFIG.KEY_PITCH_STEP], ArrowDown: [0, -CONFIG.KEY_PITCH_STEP],
    };
    if (e.key === 'Home') { target.yaw = 0; target.pitch = 0; }
    else if (moves[e.key]) {
      target.yaw = clamp(target.yaw + moves[e.key][0], -CONFIG.YAW_LIMIT, CONFIG.YAW_LIMIT);
      target.pitch = clamp(target.pitch + moves[e.key][1], -CONFIG.PITCH_LIMIT, CONFIG.PITCH_LIMIT);
    } else return;
    e.preventDefault();
    kick();
  });

  /* ----- Lifecycle ----- */
  // Watching the pins too re-measures them when they are unhidden, translated or restyled by the web font.
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(resize) : null;
  if (ro) { ro.observe(canvasHost); pins.forEach((pin) => ro.observe(pin)); }
  else listen(window, 'resize', resize);
  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; if (inView) kick(); })
    : null;
  if (io) io.observe(sceneEl);
  listen(document, 'visibilitychange', () => { if (!document.hidden) kick(); });
  if (reduceMQ && typeof reduceMQ.addEventListener === 'function') {
    listen(reduceMQ, 'change', (e) => { reduced = e.matches; editor.setReduced(reduced); kick(); });
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!ac.signal.aborted) resize(); }, () => {});

  editor.setReduced(reduced);
  applyNight(0);
  resize();

  return {
    focus(id) {
      panelOpen = !!id;
      if (id && spots[id]) {
        tmp.copy(spots[id].anchor);
        room.localToWorld(tmp);
        target.focus.copy(baseFocus).lerp(tmp, CONFIG.FOCUS_PULL);
        target.zoom = CONFIG.FOCUS_ZOOM;
      } else {
        target.focus.copy(baseFocus);
        target.zoom = 1;
      }
      kick();
    },
    setNight(on, instant = false) {
      const to = on ? 1 : 0;
      night = { from: night.value, to, value: night.value, start: performance.now(), active: true };
      if (instant || reduced) { night.value = to; night.active = false; applyNight(to); render(); }
      kick();
    },
    highlight,
    relayout: resize,
    destroy() {
      cancelAnimationFrame(raf);
      raf = 0;
      ac.abort();
      if (ro) ro.disconnect();
      if (io) io.disconnect();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((x) => x.dispose());
      editor.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}

/* ---------- Boot ---------- */
function showFallback() {
  sceneEl.dataset.state = 'fallback';
  pinsEl.hidden = true;
  canvasHost.removeAttribute('tabindex');
  noteEl.textContent = t('3D is unavailable here, so this is a still drawing of the room. The menu above opens every section.');
}

async function boot() {
  const forced = new URLSearchParams(location.search).has('fallback');
  if (forced || !hasWebGL()) { showFallback(); return; }
  try {
    const THREE = await import('three');
    sceneApi = createRoom(THREE, {
      onHotspot: (id) => (id === 'lamp' ? setNight(!isNight) : openSection(id, canvasHost)),
      onEmpty: () => closePanel(),
    });
    sceneApi.setNight(isNight, true);
    sceneEl.dataset.state = 'ready';
    pinsEl.hidden = false;
    sceneApi.relayout(); // pins were measured while hidden; measure and place them now that they have a size
    canvasHost.tabIndex = 0;
    noteEl.textContent = '';
    addEventListener('pagehide', (e) => { if (!e.persisted && sceneApi) { sceneApi.destroy(); sceneApi = null; } });
  } catch {
    if (sceneApi) { sceneApi.destroy(); sceneApi = null; }
    showFallback();
  }
}

boot();
