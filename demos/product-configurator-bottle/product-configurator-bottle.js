/* Kelvaro · 3D bottle configurator. The form and the flat SVG preview work on their own; three.js is loaded on top when WebGL2 is available. */

/* ---------- Options ---------- */
const BASE_PRICE = 38;
const ENGRAVING_PRICE = 8;
const DEFAULT_ENGRAVING = 'Keep it cold';

const COLORS = {
  ember:  { name: 'Ember',  body: '#FF5F40', disc: '#FFD9CE', word: '#FFC4B3', print: 'rgb(255,213,203)', etch: '#C9CED4' },
  fern:   { name: 'Fern',   body: '#2D6A4F', disc: '#CFE3D6', word: '#B5D3C0', print: '#A9CDB8', etch: '#C9CED4' },
  cobalt: { name: 'Cobalt', body: '#4361EE', disc: '#D6DCFB', word: '#BFC9F8', print: '#C7D0FA', etch: '#C9CED4' },
  ink:    { name: 'Ink',    body: '#1A1A1A', disc: '#D9D4CC', word: '#C9C3BA', print: '#8C877F', etch: '#C9CED4' },
  chalk:  { name: 'Chalk',  body: '#F2EFEA', disc: '#F8F6F2', word: '#DDD7CE', print: '#A8A196', etch: '#8E949B' },
  dune:   { name: 'Dune',   body: '#D9B98C', disc: '#F1E3CC', word: '#E6D0AE', print: '#F5E8D4', etch: '#9DA3AA' },
};
const FINISHES = {
  matte: { label: 'Matte', price: 0, roughness: .82, metalness: 0,  clearcoat: 0,  clearcoatRoughness: .6 },
  gloss: { label: 'Gloss', price: 0, roughness: .42, metalness: 0,  clearcoat: 1,  clearcoatRoughness: .06 },
  metal: { label: 'Metal', price: 6, roughness: .3,  metalness: .7, clearcoat: .5, clearcoatRoughness: .12 },
};
const CAPS = {
  loop:  { label: 'Loop cap',    price: 0 },
  sport: { label: 'Sport spout', price: 4 },
  flat:  { label: 'Steel lid',   price: 5 },
};
const FONTS = {
  grotesk: { css: s => `800 ${s}px "Bricolage Grotesque", system-ui, sans-serif`, spacing: .06 },
  serif:   { css: s => `italic 600 ${s}px Georgia, "Times New Roman", serif`, spacing: 0 },
  mono:    { css: s => `600 ${s}px ui-monospace, Menlo, Consolas, monospace`, spacing: .02 },
};
const PRESETS = {
  trail:   { color: 'fern',   finish: 'matte', cap: 'sport' },
  studio:  { color: 'ink',    finish: 'matte', cap: 'flat' },
  glacier: { color: 'cobalt', finish: 'gloss', cap: 'loop' },
  coastal: { color: 'chalk',  finish: 'metal', cap: 'flat' },
};

// Scene geometry, in scene units
const BODY_R = .5;
const NECK_R = .36;
const SHOULDER_Y = 1.72;
const SHOULDER_TOP = 2.0;
const CAP_Y = 2.08;
const BOTTLE_H = 2.55;
const BAND = {
  wrap:    { theta: 2.3, height: .5,  y: .95 },
  upright: { theta: .95, height: 1.36, y: .96 },
};
const MARK = { theta: .36, height: .18, y: .3 };   // printed logo mark near the base
const TEX_LONG = 1024;          // long side of each engraving canvas, in px

// Camera and motion
const CAMERA_FOV = 28;
const FILL_H = .72;             // share of the view height the bottle fills
const FILL_W = .55;             // share of the view width on narrow stages
const AUTO_SPEED = .32;         // rad/s
const INTRO_HOLD = 2600;        // ms the engraving faces the camera before auto-rotate starts
const DRAG_SPEED = .0105;       // rad per px
const INERTIA_DAMPING = 4.5;
const RESUME_DELAY = 2600;      // ms after interaction before auto-rotate resumes
const KEY_STEP = 15;            // degrees per arrow key
const PAGE_STEP = 45;
const TINT_RATE = 7;            // color and finish easing speed
const CAP_DROP = .35;
const CAP_DURATION = .6;        // s
const CTA_BUSY_MS = 700;
const CTA_DONE_MS = 1600;

/* ---------- DOM ---------- */
const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const $ = (s, r = document) => r.querySelector(s);
const app = $('[data-app]');
const viewer = $('[data-viewer]', app);
const form = $('[data-config]', app);
const word = $('[data-word]', app);
const fallback = $('[data-fallback]', app);
const fbText = $('[data-fb-text]', app);
const fbCaps = [...app.querySelectorAll('[data-fb-cap]')];
const gl = $('[data-gl]', app);
const tools = $('[data-tools]', app);
const motionBtn = $('[data-motion]', app);
const resetBtn = $('[data-reset]', app);
const note = $('[data-note]', app);
const loading = $('[data-loading]', app);
const hint = $('[data-hint]', app);
const engraveInput = $('[data-engrave]', app);
const clearBtn = $('[data-clear]', app);
const cta = $('[data-cta]', app);
const bagCount = $('[data-bag-count]', app);
const status = $('[data-status]', app);
const presetBtns = [...app.querySelectorAll('[data-preset]')];
const outs = {};
app.querySelectorAll('[data-out]').forEach(el => { outs[el.dataset.out] = el; });

const MAX_CHARS = engraveInput.maxLength > 0 ? engraveInput.maxLength : 20;
const rmQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const reduced = () => !!(rmQuery && rmQuery.matches);

/* ---------- State ---------- */
const state = { color: 'ember', finish: 'gloss', cap: 'loop', font: 'grotesk', place: 'wrap', text: '' };
let scene = null;   // set once the 3D view is ready
let bag = 0;

function readForm() {
  const f = form.elements;
  state.color = f.color.value;
  state.finish = f.finish.value;
  state.cap = f.cap.value;
  state.font = f.font.value;
  state.place = f.place.value;
  state.text = engraveInput.value.trim();
}

const money = n => `$${n}`;
const total = () => BASE_PRICE + FINISHES[state.finish].price + CAPS[state.cap].price + (state.text ? ENGRAVING_PRICE : 0);
const summaryLine = () => {
  const parts = [t(COLORS[state.color].name), t(FINISHES[state.finish].label), t(CAPS[state.cap].label)];
  if (state.text) parts.push(`“${state.text}”`);
  return parts.join(' · ');
};

function announce(msg) {
  status.textContent = '';
  requestAnimationFrame(() => { status.textContent = msg; });
}

function bump(el) {
  el.classList.remove('is-bump');
  void el.offsetWidth;
  el.classList.add('is-bump');
}
document.addEventListener('animationend', e => { if (e.animationName === 'bump') e.target.classList.remove('is-bump'); });

/* ---------- UI and flat preview ---------- */
function updateUI() {
  const c = COLORS[state.color];
  const name = t(c.name);
  app.style.setProperty('--body', c.body);
  app.style.setProperty('--disc', c.disc);
  app.style.setProperty('--word', c.word);
  app.style.setProperty('--print', c.print);
  app.style.setProperty('--len', String(Math.max(4, [...name].length)));
  word.textContent = name;

  outs.color.textContent = name;
  outs.finish.textContent = t(FINISHES[state.finish].label);
  outs.cap.textContent = t(CAPS[state.cap].label);
  outs.count.textContent = String(engraveInput.value.length);
  outs.max.textContent = String(MAX_CHARS);
  const price = money(total());
  if (outs.price.textContent !== price) { outs.price.textContent = price; bump(outs.price); }
  outs.line.textContent = summaryLine();

  for (const btn of presetBtns) {
    const p = PRESETS[btn.dataset.preset];
    const on = !!p && p.color === state.color && p.finish === state.finish && p.cap === state.cap;
    btn.setAttribute('aria-pressed', String(on));
  }
}

function updateFallback() {
  fallback.dataset.finish = state.finish;
  for (const g of fbCaps) g.classList.toggle('is-on', g.dataset.fbCap === state.cap);
  fbText.textContent = state.text;
  fbText.dataset.face = state.font;
  fbText.style.fill = COLORS[state.color].etch;
  fitFallbackText();
}

function fitFallbackText() {
  const upright = state.place === 'upright';
  const base = upright ? 26 : 30;
  const max = upright ? 270 : 128;
  fbText.setAttribute('y', upright ? '350' : '324');
  if (upright) fbText.setAttribute('transform', 'rotate(-90 120 350)');
  else fbText.removeAttribute('transform');
  fbText.setAttribute('font-size', String(base));
  if (!state.text) return;
  let len = 0;
  try { len = fbText.getComputedTextLength(); } catch { len = 0; }
  if (len > max) fbText.setAttribute('font-size', (base * max / len).toFixed(2));
}

function sync(changed) {
  readForm();
  updateUI();
  updateFallback();
  if (scene) scene.apply(changed);
}

/* ---------- Form events ---------- */
form.addEventListener('change', e => {
  const name = e.target && e.target.name;
  if (!name) return;
  sync(name);
  if (name !== 'font' && name !== 'place') announce(`${summaryLine()}. ${t('Total')} ${money(total())}`);
});
engraveInput.addEventListener('input', () => sync('text'));
engraveInput.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
clearBtn.addEventListener('click', () => {
  engraveInput.value = '';
  sync('text');
  engraveInput.focus();
  announce(t('Engraving cleared'));
});
for (const btn of presetBtns) {
  btn.addEventListener('click', () => {
    const p = PRESETS[btn.dataset.preset];
    if (!p) return;
    for (const key of ['color', 'finish', 'cap']) {
      const input = form.querySelector(`input[name="${key}"][value="${p[key]}"]`);
      if (input) input.checked = true;
    }
    sync('preset');
    announce(`${summaryLine()}. ${t('Total')} ${money(total())}`);
  });
}

let ctaTimer = 0;
form.addEventListener('submit', e => {
  e.preventDefault();
  if (cta.classList.contains('is-busy')) return;
  clearTimeout(ctaTimer);
  cta.classList.remove('is-done');
  cta.classList.add('is-busy');
  cta.setAttribute('aria-disabled', 'true');
  ctaTimer = setTimeout(() => {
    cta.classList.remove('is-busy');
    cta.classList.add('is-done');
    cta.removeAttribute('aria-disabled');
    bag += 1;
    bagCount.textContent = String(bag);
    bump(bagCount);
    announce(t('Added to bag'));
    ctaTimer = setTimeout(() => cta.classList.remove('is-done'), CTA_DONE_MS);
  }, CTA_BUSY_MS);
});

/* ---------- Init form ---------- */
engraveInput.value = t(DEFAULT_ENGRAVING).slice(0, MAX_CHARS);
sync('init');
if (document.fonts && typeof document.fonts.load === 'function') {
  document.fonts.load(FONTS.grotesk.css(100)).then(() => {
    fitFallbackText();
    if (scene) scene.redrawText();
  }).catch(() => {});
}

/* ---------- 3D ---------- */
function hasWebGL2() {
  try {
    if (!window.WebGL2RenderingContext) return false;
    const c = document.createElement('canvas');
    const ctx = c.getContext('webgl2');
    if (!ctx) return false;
    const lose = ctx.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch { return false; }
}

function showFallback() {
  loading.hidden = true;
  note.hidden = false;
  gl.hidden = true;
  tools.hidden = true;
  hint.hidden = true;
  viewer.classList.remove('is-3d');
}

async function initScene() {
  const THREE = await import('three');
  const { RoomEnvironment } = await import('three/addons/environments/RoomEnvironment.js');
  const TAU = Math.PI * 2;
  const V2 = THREE.Vector2;

  gl.hidden = false;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  gl.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const sceneObj = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, .04);
  sceneObj.environment = envRT.texture;
  sceneObj.environmentIntensity = .9;
  room.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 1, .1, 50);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight(0xfff1e8, 1.2);
  rim.position.set(-3, 2, -4);
  sceneObj.add(key, rim);

  const root = new THREE.Group();
  root.position.y = -BOTTLE_H / 2;
  sceneObj.add(root);
  const bottle = new THREE.Group();
  root.add(bottle);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // Contact shadow
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d');
  const grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(26,26,26,.42)');
  grad.addColorStop(.45, 'rgba(26,26,26,.16)');
  grad.addColorStop(1, 'rgba(26,26,26,0)');
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.8),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = .002;
  root.add(shadow);

  // Body
  const profile = [new V2(0, 0)];
  const foot = .07;
  for (let i = 0; i <= 8; i++) {
    const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2);
    profile.push(new V2(BODY_R - foot + Math.cos(a) * foot, foot + Math.sin(a) * foot));
  }
  profile.push(new V2(BODY_R, SHOULDER_Y));
  for (let i = 1; i <= 14; i++) {
    const k = i / 14;
    profile.push(new V2(NECK_R + (BODY_R - NECK_R) * (.5 + .5 * Math.cos(Math.PI * k)), SHOULDER_Y + k * (SHOULDER_TOP - SHOULDER_Y)));
  }
  profile.push(new V2(0, SHOULDER_TOP));
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: COLORS[state.color].body });
  Object.assign(bodyMat, pick(FINISHES[state.finish]));
  bottle.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 96), bodyMat));

  const steelMat = new THREE.MeshStandardMaterial({ color: '#D4D8DD', metalness: 1, roughness: .28 });
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(NECK_R + .01, NECK_R + .01, .13, 64), steelMat);
  neck.position.y = SHOULDER_TOP + .055;
  bottle.add(neck);

  // Engraving bands: one canvas, texture and mesh per placement, so a canvas never changes size after upload
  function makeBand(theta, height, y, color) {
    const arc = BODY_R * theta;
    const canvas = document.createElement('canvas');
    canvas.width = arc >= height ? TEX_LONG : Math.round(TEX_LONG * arc / height);
    canvas.height = arc >= height ? Math.round(TEX_LONG * height / arc) : TEX_LONG;
    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = aniso;
    const mat = new THREE.MeshStandardMaterial({
      color, metalness: 1, roughness: .32, alphaMap: tex, transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const r = BODY_R + .003;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 64, 1, true, -theta / 2, theta), mat);
    mesh.position.y = y;
    bottle.add(mesh);
    return { canvas, ctx: canvas.getContext('2d'), tex, mat, mesh };
  }
  const bands = {
    wrap: makeBand(BAND.wrap.theta, BAND.wrap.height, BAND.wrap.y, COLORS[state.color].etch),
    upright: makeBand(BAND.upright.theta, BAND.upright.height, BAND.upright.y, COLORS[state.color].etch),
  };
  const mark = makeBand(MARK.theta, MARK.height, MARK.y, COLORS[state.color].print);
  mark.mat.metalness = 0;
  mark.mat.roughness = .6;
  drawMark(mark);

  // The logo mark from the header, drawn on its 24-unit grid as a printed alpha mask.
  function drawMark(band) {
    const { canvas, ctx, tex } = band;
    const W = canvas.width, H = canvas.height;
    const s = Math.min(W, H) / 24;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate((W - 24 * s) / 2, (H - 24 * s) / 2);
    ctx.scale(s, s);
    ctx.strokeStyle = '#fff';
    ctx.fillStyle = '#fff';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(12, 12, 7.5, 0, 305 * Math.PI / 180);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(19, 6.4, 2.6, 0, TAU);
    ctx.fill();
    ctx.restore();
    tex.needsUpdate = true;
  }

  function drawText(band, text, fontKey, upright, fill) {
    const { canvas, ctx, tex } = band;
    const W = canvas.width, H = canvas.height;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (text) {
      const font = FONTS[fontKey];
      const long = upright ? H : W;
      const short = upright ? W : H;
      let size = short * fill;
      const measure = s => {
        ctx.font = font.css(s);
        if ('letterSpacing' in ctx) ctx.letterSpacing = `${(s * font.spacing).toFixed(1)}px`;
        return ctx.measureText(text).width;
      };
      const w = measure(size);
      const max = long * .86;
      if (w > max) { size *= max / w; measure(size); }
      ctx.save();
      ctx.translate(W / 2, H / 2);
      if (upright) ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 0, 0);
      ctx.restore();
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
    tex.needsUpdate = true;
  }
  function redrawText() {
    const upright = state.place === 'upright';
    drawText(bands[state.place], state.text, state.font, upright, upright ? .6 : .5);
    bands.wrap.mesh.visible = !upright && !!state.text;
    bands.upright.mesh.visible = upright && !!state.text;
    invalidate();
  }

  // Caps
  const roundedCylinder = (r, h, bevel) => {
    const pts = [new V2(0, 0), new V2(r - bevel, 0)];
    for (let i = 1; i <= 6; i++) { const a = -Math.PI / 2 + (i / 6) * (Math.PI / 2); pts.push(new V2(r - bevel + Math.cos(a) * bevel, bevel + Math.sin(a) * bevel)); }
    for (let i = 0; i <= 6; i++) { const a = (i / 6) * (Math.PI / 2); pts.push(new V2(r - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel)); }
    pts.push(new V2(0, h));
    return new THREE.LatheGeometry(pts, 72);
  };
  const capDark = new THREE.MeshStandardMaterial({ color: '#1C1C1E', roughness: .5 });
  const capLight = new THREE.MeshStandardMaterial({ color: '#ECE7DF', roughness: .6 });
  const accentMat = new THREE.MeshStandardMaterial({ color: '#FF5F40', roughness: .45 });
  const knurlCanvas = document.createElement('canvas');
  knurlCanvas.width = 64; knurlCanvas.height = 4;
  const kctx = knurlCanvas.getContext('2d');
  kctx.fillStyle = '#fff'; kctx.fillRect(0, 0, 64, 4);
  kctx.fillStyle = '#9da2a8'; kctx.fillRect(0, 0, 14, 4);
  const knurl = new THREE.CanvasTexture(knurlCanvas);
  knurl.colorSpace = THREE.SRGBColorSpace;
  knurl.wrapS = THREE.RepeatWrapping;
  knurl.repeat.set(48, 1);
  const lidMat = new THREE.MeshStandardMaterial({ color: '#E2E5E9', metalness: 1, roughness: .32, map: knurl });

  const caps = {};
  caps.loop = new THREE.Group();
  caps.loop.add(new THREE.Mesh(roundedCylinder(.41, .28, .06), capDark));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.15, .045, 16, 48, Math.PI), capDark);
  handle.position.y = .27;
  caps.loop.add(handle);

  caps.sport = new THREE.Group();
  caps.sport.add(new THREE.Mesh(roundedCylinder(.41, .18, .05), capLight));
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .025, 48), accentMat);
  ring.position.y = .185;
  const spout = new THREE.Mesh(new THREE.LatheGeometry([
    new V2(0, 0), new V2(.2, 0), new V2(.2, .05), new V2(.14, .2), new V2(.11, .24), new V2(.11, .3), new V2(.09, .32), new V2(0, .32),
  ], 48), capDark);
  spout.position.y = .18;
  caps.sport.add(ring, spout);

  caps.flat = new THREE.Group();
  caps.flat.add(new THREE.Mesh(roundedCylinder(.415, .24, .04), lidMat));

  for (const k of Object.keys(caps)) {
    caps[k].position.y = CAP_Y;
    caps[k].visible = k === state.cap;
    bottle.add(caps[k]);
  }

  /* ----- Tweens ----- */
  const targetBody = new THREE.Color(COLORS[state.color].body);
  const targetEtch = new THREE.Color(COLORS[state.color].etch);
  const targetPrint = new THREE.Color().setStyle(COLORS[state.color].print);
  mark.mat.color.copy(targetPrint);
  let targetFinish = pick(FINISHES[state.finish]);
  let tinting = false;
  let capAnim = 1;

  function pick(f) { return { roughness: f.roughness, metalness: f.metalness, clearcoat: f.clearcoat, clearcoatRoughness: f.clearcoatRoughness }; }

  function applyLook(instant) {
    const c = COLORS[state.color];
    targetBody.set(c.body);
    targetEtch.set(c.etch);
    targetPrint.setStyle(c.print);
    targetFinish = pick(FINISHES[state.finish]);
    if (instant) {
      bodyMat.color.copy(targetBody);
      bands.wrap.mat.color.copy(targetEtch);
      bands.upright.mat.color.copy(targetEtch);
      mark.mat.color.copy(targetPrint);
      Object.assign(bodyMat, targetFinish);
      tinting = false;
    } else tinting = true;
    invalidate();
  }

  function stepTint(dt) {
    if (!tinting) return false;
    const k = 1 - Math.exp(-TINT_RATE * dt);
    bodyMat.color.lerp(targetBody, k);
    bands.wrap.mat.color.lerp(targetEtch, k);
    bands.upright.mat.color.lerp(targetEtch, k);
    mark.mat.color.lerp(targetPrint, k);
    let diff = Math.abs(bodyMat.color.r - targetBody.r) + Math.abs(bodyMat.color.g - targetBody.g) + Math.abs(bodyMat.color.b - targetBody.b);
    for (const p in targetFinish) {
      bodyMat[p] += (targetFinish[p] - bodyMat[p]) * k;
      diff += Math.abs(targetFinish[p] - bodyMat[p]);
    }
    if (diff < .002) applyLook(true);
    return tinting;
  }

  function setCap() {
    for (const k of Object.keys(caps)) caps[k].visible = k === state.cap;
    capAnim = reduced() ? 1 : 0;
    placeCap();
    invalidate();
  }
  function placeCap() {
    const e = 1 - Math.pow(1 - Math.min(1, capAnim), 3);
    const cap = caps[state.cap];
    cap.position.y = CAP_Y + CAP_DROP * (1 - e);
    cap.rotation.y = (1 - e) * 1.2;
  }

  /* ----- Rotation ----- */
  let angle = 0;
  let velocity = 0;
  let snapTo = null;
  let autoRotate = !reduced();
  let resumeAt = 0;
  let dragging = false;
  let lastX = 0, lastT = 0;
  motionBtn.setAttribute('aria-pressed', String(autoRotate));

  const toDeg = rad => ((Math.round(rad * 180 / Math.PI) % 360) + 360) % 360;
  function updateAria(rad) {
    const d = toDeg(rad);
    gl.setAttribute('aria-valuenow', String(d));
    gl.setAttribute('aria-valuetext', `${d}°`);
  }
  function hideHint() { hint.classList.add('is-gone'); }
  function rotateTo(rad) {
    velocity = 0;
    resumeAt = performance.now() + RESUME_DELAY;
    if (reduced()) { angle = rad; snapTo = null; } else snapTo = rad;
    updateAria(rad);
    invalidate();
  }

  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    snapTo = null;
    velocity = 0;
    lastX = e.clientX;
    lastT = performance.now();
    gl.classList.add('is-dragging');
    try { gl.setPointerCapture(e.pointerId); } catch {}
    hideHint();
  }
  function onMove(e) {
    if (!dragging) return;
    const now = performance.now();
    const d = (e.clientX - lastX) * DRAG_SPEED;
    const dt = Math.max(1, now - lastT) / 1000;
    angle += d;
    velocity = velocity * .6 + (d / dt) * .4;
    lastX = e.clientX;
    lastT = now;
    invalidate();
  }
  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    gl.classList.remove('is-dragging');
    try { gl.releasePointerCapture(e.pointerId); } catch {}
    if (reduced() || performance.now() - lastT > 80) velocity = 0;
    resumeAt = performance.now() + RESUME_DELAY;
    updateAria(angle);
    invalidate();
  }
  function onKey(e) {
    const steps = { ArrowRight: KEY_STEP, ArrowUp: KEY_STEP, ArrowLeft: -KEY_STEP, ArrowDown: -KEY_STEP, PageUp: PAGE_STEP, PageDown: -PAGE_STEP };
    const from = snapTo ?? angle;
    if (e.key in steps) rotateTo(from + steps[e.key] * Math.PI / 180);
    else if (e.key === 'Home') rotateTo(Math.round(from / TAU) * TAU);
    else if (e.key === 'End') rotateTo(Math.round(from / TAU) * TAU + Math.PI);
    else return;
    e.preventDefault();
    hideHint();
  }
  function onMotion() {
    autoRotate = !autoRotate;
    motionBtn.setAttribute('aria-pressed', String(autoRotate));
    resumeAt = 0;
    announce(t(autoRotate ? 'Auto-rotate on' : 'Auto-rotate off'));
    invalidate();
  }
  function onReset() {
    rotateTo(Math.round(angle / TAU) * TAU);
    announce(t('View reset'));
  }
  function onReducedChange() {
    if (reduced()) {
      autoRotate = false;
      velocity = 0;
      if (snapTo !== null) { angle = snapTo; snapTo = null; }
      capAnim = 1;
      placeCap();
      applyLook(true);
      motionBtn.setAttribute('aria-pressed', 'false');
    }
    invalidate();
  }

  gl.addEventListener('pointerdown', onDown);
  gl.addEventListener('pointermove', onMove);
  gl.addEventListener('pointerup', onUp);
  gl.addEventListener('pointercancel', onUp);
  gl.addEventListener('keydown', onKey);
  motionBtn.addEventListener('click', onMotion);
  resetBtn.addEventListener('click', onReset);
  if (rmQuery && typeof rmQuery.addEventListener === 'function') rmQuery.addEventListener('change', onReducedChange);

  /* ----- Loop ----- */
  let raf = 0;
  let last = 0;
  let inView = true;
  const running = () => inView && !document.hidden;

  function step(dt, now) {
    let busy = false;
    if (!dragging && Math.abs(velocity) > .002) {
      angle += velocity * dt;
      velocity *= Math.exp(-INERTIA_DAMPING * dt);
      busy = true;
    } else if (!dragging) velocity = 0;

    if (snapTo !== null) {
      angle += (snapTo - angle) * (1 - Math.exp(-9 * dt));
      if (Math.abs(snapTo - angle) < .001) { angle = snapTo; snapTo = null; }
      busy = true;
    } else if (autoRotate && !dragging && velocity === 0) {
      if (now >= resumeAt) angle += AUTO_SPEED * dt;
      busy = true;
    }
    bottle.rotation.y = angle;

    if (stepTint(dt)) busy = true;
    if (capAnim < 1) {
      capAnim = Math.min(1, capAnim + dt / CAP_DURATION);
      placeCap();
      busy = true;
    }
    return busy;
  }
  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
    last = now;
    const busy = step(dt, now);
    renderer.render(sceneObj, camera);
    // step() may already have queued the next frame through invalidate(); never run two chains.
    if (busy && running() && !raf) raf = requestAnimationFrame(frame);
  }
  function invalidate() {
    if (raf || !running()) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function fit() {
    const w = gl.clientWidth, h = gl.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const tan = Math.tan(THREE.MathUtils.degToRad(CAMERA_FOV / 2));
    const dist = Math.max((BOTTLE_H / 2) / (tan * FILL_H), (BODY_R * 1.15) / (tan * camera.aspect * FILL_W));
    camera.position.set(0, dist * .1, dist);
    camera.lookAt(0, .02, 0);
    camera.updateProjectionMatrix();
    invalidate();
  }

  let ro = null;
  if (typeof ResizeObserver === 'function') { ro = new ResizeObserver(fit); ro.observe(gl); }
  else window.addEventListener('resize', fit);
  let io = null;
  if (typeof IntersectionObserver === 'function') {
    io = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) invalidate();
      else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    });
    io.observe(viewer);
  }
  function onVisibility() {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else invalidate();
  }
  document.addEventListener('visibilitychange', onVisibility);

  function onLost(e) {
    e.preventDefault();
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    scene = null;
    showFallback();
  }
  renderer.domElement.addEventListener('webglcontextlost', onLost);

  function destroy() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    if (ro) ro.disconnect(); else window.removeEventListener('resize', fit);
    if (io) io.disconnect();
    document.removeEventListener('visibilitychange', onVisibility);
    if (rmQuery && typeof rmQuery.removeEventListener === 'function') rmQuery.removeEventListener('change', onReducedChange);
    gl.removeEventListener('pointerdown', onDown);
    gl.removeEventListener('pointermove', onMove);
    gl.removeEventListener('pointerup', onUp);
    gl.removeEventListener('pointercancel', onUp);
    gl.removeEventListener('keydown', onKey);
    motionBtn.removeEventListener('click', onMotion);
    resetBtn.removeEventListener('click', onReset);
    renderer.domElement.removeEventListener('webglcontextlost', onLost);
    sceneObj.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        for (const k of ['map', 'alphaMap']) if (o.material[k]) o.material[k].dispose();
        o.material.dispose();
      }
    });
    envRT.dispose();
    renderer.dispose();
    scene = null;
  }
  window.addEventListener('pagehide', e => { if (!e.persisted) destroy(); });

  /* ----- Ready ----- */
  // Open with the engraving facing the camera, then let auto-rotate take over.
  resumeAt = performance.now() + INTRO_HOLD;
  redrawText();
  fit();
  renderer.render(sceneObj, camera);
  updateAria(angle);

  return {
    redrawText,
    apply(changed) {
      if (changed === 'cap' || changed === 'preset' || changed === 'init') {
        if (!caps[state.cap].visible) setCap();
      }
      if (changed !== 'cap') applyLook(reduced() || changed === 'init');
      redrawText();
    },
  };
}

async function boot() {
  if (!hasWebGL2()) { showFallback(); return; }
  try {
    scene = await initScene();
    loading.hidden = true;
    tools.hidden = false;
    hint.hidden = false;
    requestAnimationFrame(() => viewer.classList.add('is-3d'));
    announce(t('3D preview ready. Drag or use the arrow keys to rotate.'));
  } catch {
    scene = null;
    const canvas = gl.querySelector('canvas');
    if (canvas) canvas.remove();
    showFallback();
  }
}
boot();
