/* 3D Mechanical Keyboard (Tactil T60).
   A three.js keyboard whose keys sink as the visitor types, with a backlight wave rippling out from every press.
   three.js is loaded with a dynamic import, so a missing CDN or missing WebGL 2 falls back to a CSS keyboard. */

const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);

/* ---------- Options ---------- */
const DEFAULT_THEME = 'coral';
const FORCE_CSS_PARAM = 'renderer';   // ?renderer=css shows the CSS keyboard even where WebGL works
const MAX_CHARS = 160;                // typed line keeps the last 160 characters
const WPM_WINDOW_MS = 12000;          // rolling window for the words-per-minute meter
const WPM_MIN_CHARS = 4;
const KEY_STRENGTH = { enter: 1.5, space: 1.35, back: 1.1, default: 1 };  // wave strength per key action

const DEMO = {                        // attract mode: types on its own until the visitor takes over
  startMs: 1100,
  charMs: [70, 150],
  keyHoldMs: 90,
  holdMs: 1700,
  eraseMs: 34,
  gapMs: 650,
  phrases: ['hello from the tactil t60', 'gasket mount, soft thock', 'every key sends a wave'],
};

const WAVE = { speed: 8.5, width: 0.9, life: 1.5, themeLife: 2.6, max: 24, lift: 0.035, colorSpan: 9 };
const KEY = { gap: 0.1, height: 0.42, radius: 0.1, stem: 0.12, travel: 0.16, stiffness: 520, damping: 24 };
const BACKLIGHT = {
  base: 0.16, breathe: 0.05, breathePeriod: 4.2,   // resting glow and its slow breathing
  flash: 1.1, flashFade: 0.45, hover: 0.22, max: 1.4,
  under: 0.35, underGain: 0.03, underMax: 0.6,     // halo under the case
};
const CASE = { w: 15.6, h: 0.75, front: 0.3, back: 0.85, radius: 0.28, tilt: 0.05 };
// Elevation and yaw ease from their narrow values (viewport aspect at or below narrowAspect) to the wide ones
// (at or above wideAspect). On tall, narrow viewports the board turns to a three-quarter view and looks more
// top-down, so it fills more of the height; wide viewports see it straight on.
const CAMERA = {
  fov: 28, elevation: 47, elevationNarrow: 60, yaw: 0, yawNarrow: 14, narrowAspect: 1.2, wideAspect: 2.4,
  margin: 1.06, parallax: 0.08, float: 0.05,
};
const LIGHTS = { environment: 0.5, hemi: 0.45, key: 1.25, rim: 0.6 };
const LEGEND = { px: 128, atlasW: 2048, inset: 0.1, word: 0.25, family: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' };

// capGlow: how strongly the backlight tints each cap group. Dark caps get less so they stay clean instead of muddy.
const THEMES = {
  coral: {
    swatch: ['#F2E9E4', '#383842', '#FF6B6B'],
    alpha: '#F2E9E4', mod: '#383842', accent: '#FF6B6B',
    legAlpha: '#2A2A31', legMod: '#F2E9E4', legAccent: '#2A1416',
    case: '#26262D', plate: '#121216', badge: '#F2E9E4',
    waveA: '#FF6B6B', waveB: '#FFE66D', capGlow: { alpha: 0.3, mod: 0.1, accent: 0.16 },
  },
  lagoon: {
    swatch: ['#2C2E36', '#4ECDC4', '#FFE66D'],
    alpha: '#2C2E36', mod: '#4ECDC4', accent: '#FFE66D',
    legAlpha: '#4ECDC4', legMod: '#0E2E2C', legAccent: '#2B2610',
    case: '#1A1B21', plate: '#0D0E12', badge: '#4ECDC4',
    waveA: '#4ECDC4', waveB: '#F2E9E4', capGlow: { alpha: 0.45, mod: 0.2, accent: 0.16 },
  },
  sherbet: {
    swatch: ['#FFF4EE', '#4ECDC4', '#FF6B6B'],
    alpha: '#FFF4EE', mod: '#4ECDC4', accent: '#FF6B6B',
    legAlpha: '#3A3640', legMod: '#0E2E2C', legAccent: '#FFF4EE',
    case: '#EDE2DB', plate: '#D6CAC3', badge: '#3A3640',
    waveA: '#FF6B6B', waveB: '#4ECDC4', capGlow: { alpha: 0.22, mod: 0.14, accent: 0.14 },
  },
  midnight: {
    swatch: ['#24242B', '#FF6B6B', '#4ECDC4'],
    alpha: '#24242B', mod: '#1A1A20', accent: '#FF6B6B',
    legAlpha: '#FFE66D', legMod: '#4ECDC4', legAccent: '#24161A',
    case: '#141418', plate: '#09090C', badge: '#FF6B6B',
    waveA: '#FF6B6B', waveB: '#4ECDC4', capGlow: { alpha: 0.65, mod: 0.5, accent: 0.28 },
  },
};
const THEME_VARS = {
  alpha: '--kb-alpha', mod: '--kb-mod', accent: '--kb-accent',
  legAlpha: '--kb-leg-alpha', legMod: '--kb-leg-mod', legAccent: '--kb-leg-accent',
  case: '--kb-case', plate: '--kb-plate', badge: '--kb-badge',
  waveA: '--accent', waveB: '--accent-2',
};

/* ---------- Layout: ANSI 60 %, widths in key units ---------- */
const letter = c => ({ codes: ['Key' + c], main: c, ch: c.toLowerCase(), sh: c });
const sym = (ch, sh, code) => ({ codes: [code], main: ch, top: sh, ch, sh });
const mod = (word, codes, w, g = 'mod', action = null) => ({ codes, main: word, word: true, w, g, action });
const DIGIT_SHIFT = '!@#$%^&*()';

const ROWS = [
  [
    mod('esc', ['Escape', 'Backquote'], 1, 'accent', 'clear'),
    ...[...'1234567890'].map((d, i) => sym(d, DIGIT_SHIFT[i], 'Digit' + d)),
    sym('-', '_', 'Minus'), sym('=', '+', 'Equal'),
    mod('backspace', ['Backspace'], 2, 'mod', 'back'),
  ],
  [
    mod('tab', ['Tab'], 1.5),
    ...[...'QWERTYUIOP'].map(letter),
    sym('[', '{', 'BracketLeft'), sym(']', '}', 'BracketRight'),
    { ...sym('\\', '|', 'Backslash'), w: 1.5 },
  ],
  [
    mod('caps', ['CapsLock'], 1.75, 'mod', 'caps'),
    ...[...'ASDFGHJKL'].map(letter),
    sym(';', ':', 'Semicolon'), sym("'", '"', 'Quote'),
    mod('enter', ['Enter', 'NumpadEnter'], 2.25, 'accent', 'enter'),
  ],
  [
    mod('shift', ['ShiftLeft'], 2.25, 'mod', 'shift'),
    ...[...'ZXCVBNM'].map(letter),
    sym(',', '<', 'Comma'), sym('.', '>', 'Period'), sym('/', '?', 'Slash'),
    mod('shift', ['ShiftRight'], 2.75, 'mod', 'shift'),
  ],
  [
    mod('ctrl', ['ControlLeft'], 1.25), mod('meta', ['MetaLeft', 'OSLeft'], 1.25), mod('alt', ['AltLeft'], 1.25),
    { codes: ['Space'], main: '', ch: ' ', sh: ' ', w: 6.25, action: 'space' },
    mod('alt', ['AltRight'], 1.25), mod('meta', ['MetaRight', 'OSRight'], 1.25),
    mod('fn', ['ContextMenu'], 1.25), mod('ctrl', ['ControlRight'], 1.25),
  ],
];

const KEYS = [];
ROWS.forEach((row, r) => {
  let col = 0;
  for (const def of row) {
    const w = def.w || 1;
    KEYS.push({ g: 'alpha', action: null, ...def, w, index: KEYS.length, row: r, col, x: col + w / 2 - 7.5, z: r - 2 });
    col += w;
  }
});
const N = KEYS.length;

const CODE_TO_KEY = new Map();
const CHAR_TO_KEY = new Map();
for (const k of KEYS) {
  k.codes.forEach(code => CODE_TO_KEY.set(code, k));
  if (k.ch && !CHAR_TO_KEY.has(k.ch)) CHAR_TO_KEY.set(k.ch, { index: k.index, shift: false });
  if (k.sh && k.sh !== k.ch && !CHAR_TO_KEY.has(k.sh)) CHAR_TO_KEY.set(k.sh, { index: k.index, shift: true });
}

// Distance in key units between every pair of keys; the waves and the theme sweep read it.
const DIST = new Float32Array(N * N);
for (let i = 0; i < N; i++) {
  for (let j = 0; j < N; j++) DIST[i * N + j] = Math.hypot(KEYS[i].x - KEYS[j].x, KEYS[i].z - KEYS[j].z);
}
const BACKSPACE = KEYS.findIndex(k => k.action === 'back');
const SHIFT = KEYS.findIndex(k => k.action === 'shift');
const THEME_ORIGIN = 0;                                // the theme repaint ripples out from Esc
const INTRO_ORIGIN = CODE_TO_KEY.get('KeyG').index;

const strengthOf = key => KEY_STRENGTH[key.action] ?? KEY_STRENGTH.default;

/* ---------- WebGL board ---------- */
function legendPlaneSize(k) {
  return [k.w - KEY.gap - 2 * LEGEND.inset, 1 - KEY.gap - 2 * LEGEND.inset];
}

function buildLegendAtlas(THREE) {
  const P = LEGEND.px;
  const cells = [];
  let x = 0;
  let y = 0;
  for (const k of KEYS) {
    if (!k.main) { cells.push(null); continue; }
    const [pw, pd] = legendPlaneSize(k);
    const cw = Math.round((P * pw) / pd);
    if (x + cw > LEGEND.atlasW) { x = 0; y += P; }
    cells.push({ x, y, w: cw, h: P });
    x += cw;
  }
  const canvas = document.createElement('canvas');
  canvas.width = LEGEND.atlasW;
  canvas.height = y + P;
  const ctx = canvas.getContext('2d');
  const font = size => `600 ${Math.round(size)}px ${LEGEND.family}`;
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  KEYS.forEach((k, i) => {
    const c = cells[i];
    if (!c) return;
    if (k.word) {
      ctx.font = font(P * LEGEND.word);
      ctx.textAlign = 'left';
      ctx.fillText(T(k.main), c.x + P * 0.08, c.y + P * 0.72, c.w - P * 0.16);
    } else if (k.top) {
      ctx.font = font(P * 0.3);
      ctx.textAlign = 'center';
      ctx.fillText(k.top, c.x + c.w / 2, c.y + P * 0.3);
      ctx.fillText(k.main, c.x + c.w / 2, c.y + P * 0.7);
    } else {
      ctx.font = font(P * 0.42);
      ctx.textAlign = 'center';
      ctx.fillText(k.main, c.x + c.w / 2, c.y + P * 0.53);
    }
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { texture, cells, w: canvas.width, h: canvas.height };
}

function radialTexture(THREE, stops, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function brandTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  ctx.font = `800 40px ${LEGEND.family}`;
  const name = T('TACTIL');
  ctx.fillText(name, 4, 34);
  const nameWidth = ctx.measureText(name).width;
  ctx.globalAlpha = 0.6;
  ctx.font = `500 34px ${LEGEND.family}`;
  ctx.fillText('T60', 4 + nameWidth + 18, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

async function createGLBoard(host, opts) {
  const THREE = await import('three');
  const [{ RoundedBoxGeometry }, { RoomEnvironment }] = await Promise.all([
    import('three/addons/geometries/RoundedBoxGeometry.js'),
    import('three/addons/environments/RoomEnvironment.js'),
  ]);

  const PLATE_TOP = 0.03;
  const REST_Y = PLATE_TOP + KEY.stem + KEY.height / 2;
  const CASE_D = 5 + CASE.front + CASE.back;
  const CASE_Z = (CASE.front - CASE.back) / 2;
  const MARGIN_Z = -2.5 - CASE.back / 2;   // centre line of the back margin (brand and LEDs)

  let reduced = opts.reduced;
  let backlightOn = opts.backlight;
  let capGlow = opts.theme.capGlow;
  let capsOn = false;
  let hover = -1;
  let ledFlash = 0;
  let inView = true;
  let raf = 0;
  let last = 0;
  let yaw = 0;
  const waves = [];
  const pose = { x: 0, y: 0, tx: 0, ty: 0 };
  const owned = [];
  const own = o => { owned.push(o); return o; };

  /* Renderer, scene, light */
  const canvas = document.createElement('canvas');
  canvas.className = 'stage__canvas';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.setClearColor(0x000000, 0);
  host.append(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.5, 200);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envTarget = own(pmrem.fromScene(room, 0.04));
  if (typeof room.dispose === 'function') room.dispose();
  pmrem.dispose();
  scene.environment = envTarget.texture;
  scene.environmentIntensity = LIGHTS.environment;

  const keyLight = new THREE.DirectionalLight(0xffffff, LIGHTS.key);
  keyLight.position.set(-6, 14, 9);
  const rimLight = new THREE.DirectionalLight(0xffffff, LIGHTS.rim);
  rimLight.position.set(8, 5, -10);
  scene.add(new THREE.HemisphereLight(0xf2e9e4, 0x1e1e24, LIGHTS.hemi), keyLight, rimLight);

  const group = new THREE.Group();
  scene.add(group);

  /* Case, plate, brand and LEDs */
  const caseMat = own(new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.3 }));
  const caseMesh = new THREE.Mesh(own(new RoundedBoxGeometry(CASE.w, CASE.h, CASE_D, 4, CASE.radius)), caseMat);
  caseMesh.position.set(0, -CASE.h / 2, CASE_Z);
  const plateMat = own(new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.1 }));
  const plate = new THREE.Mesh(own(new RoundedBoxGeometry(15.2, 0.06, 5.2, 2, 0.03)), plateMat);
  group.add(caseMesh, plate);

  const badgeMat = own(new THREE.MeshBasicMaterial({ map: own(brandTexture(THREE)), transparent: true, depthWrite: false, toneMapped: false }));
  const badge = new THREE.Mesh(own(new THREE.PlaneGeometry(2.4, 0.3)), badgeMat);
  badge.rotation.x = -Math.PI / 2;
  badge.position.set(-6.1, 0.003, MARGIN_Z);
  group.add(badge);

  const ledGeo = own(new RoundedBoxGeometry(0.34, 0.06, 0.12, 2, 0.03));
  const leds = [6.1, 6.6, 7.1].map(x => {
    const mat = own(new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.4 }));
    const mesh = new THREE.Mesh(ledGeo, mat);
    mesh.position.set(x, 0.03, MARGIN_Z);
    group.add(mesh);
    return mat;
  });
  const [ledActivity, ledCaps, ledLight] = leds;

  /* Keycaps with legends */
  const atlas = buildLegendAtlas(THREE);
  own(atlas.texture);
  atlas.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const capGeos = new Map();
  const capGeo = w => {
    if (!capGeos.has(w)) capGeos.set(w, own(new RoundedBoxGeometry(w - KEY.gap, KEY.height, 1 - KEY.gap, 3, KEY.radius)));
    return capGeos.get(w);
  };
  const keyMeshes = [];
  const states = KEYS.map((k, i) => {
    const mat = own(new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0 }));
    const mesh = new THREE.Mesh(capGeo(k.w), mat);
    mesh.position.set(k.x, REST_Y, k.z);
    mesh.userData.index = i;
    let legMat = null;
    const cell = atlas.cells[i];
    if (cell) {
      const [pw, pd] = legendPlaneSize(k);
      const geo = own(new THREE.PlaneGeometry(pw, pd));
      const uv = geo.attributes.uv;
      for (let j = 0; j < uv.count; j++) {
        const u = uv.getX(j);
        const v = uv.getY(j);
        uv.setXY(j, (cell.x + u * cell.w) / atlas.w, 1 - (cell.y + (1 - v) * cell.h) / atlas.h);
      }
      legMat = own(new THREE.MeshBasicMaterial({ map: atlas.texture, transparent: true, depthWrite: false, toneMapped: false }));
      const legend = new THREE.Mesh(geo, legMat);
      legend.rotation.x = -Math.PI / 2;
      legend.position.y = KEY.height / 2 + 0.002;
      legend.renderOrder = 2;
      mesh.add(legend);
    }
    group.add(mesh);
    keyMeshes.push(mesh);
    return { mesh, mat, legMat, x: 0, v: 0, down: false, flash: 0, swapAt: 0 };
  });

  /* Backlight: one additive quad per key under its cap, drawn as a single instanced mesh */
  const glowTex = own(radialTexture(THREE, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]));
  const glowMat = own(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  const glow = new THREE.InstancedMesh(own(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), glowMat, N);
  const m4 = new THREE.Matrix4();
  const tmp = new THREE.Color();
  KEYS.forEach((k, i) => {
    m4.makeScale(k.w + 0.7, 1, 1.7);
    m4.setPosition(k.x, PLATE_TOP + 0.004, k.z);
    glow.setMatrixAt(i, m4);
    glow.setColorAt(i, tmp.setRGB(0, 0, 0));
  });
  glow.renderOrder = 1;
  group.add(glow);

  const shadowMat = own(new THREE.MeshBasicMaterial({
    map: own(radialTexture(THREE, [[0, 'rgba(0,0,0,.75)'], [0.55, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']])),
    transparent: true, depthWrite: false, toneMapped: false,
  }));
  const shadow = new THREE.Mesh(own(new THREE.PlaneGeometry(CASE.w * 1.25, CASE_D * 1.7).rotateX(-Math.PI / 2)), shadowMat);
  shadow.position.set(0, -CASE.h - 0.02, CASE_Z + 0.4);
  shadow.renderOrder = -2;
  const underMat = own(new THREE.MeshBasicMaterial({
    map: own(radialTexture(THREE, [[0, 'rgba(255,255,255,.9)'], [0.4, 'rgba(255,255,255,.35)'], [0.75, 'rgba(255,255,255,0)']])),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  const under = new THREE.Mesh(own(new THREE.PlaneGeometry(CASE.w * 1.3, CASE_D * 2.2).rotateX(-Math.PI / 2)), underMat);
  under.position.set(0, -CASE.h - 0.01, CASE_Z);
  under.renderOrder = -1;
  group.add(shadow, under);

  /* Theme colors */
  const colors = { a: new THREE.Color(), b: new THREE.Color(), cap: {}, leg: {} };
  const fade = { caseFrom: new THREE.Color(), caseTo: new THREE.Color(), plateFrom: new THREE.Color(), plateTo: new THREE.Color(), t0: 0, dur: 0 };

  function readTheme(th) {
    colors.a.set(th.waveA);
    colors.b.set(th.waveB);
    for (const g of ['alpha', 'mod', 'accent']) {
      (colors.cap[g] ||= new THREE.Color()).set(th[g]);
      (colors.leg[g] ||= new THREE.Color()).set(th['leg' + g[0].toUpperCase() + g.slice(1)]);
    }
    capGlow = th.capGlow;
    badgeMat.color.set(th.badge);
    fade.caseTo.set(th.case);
    fade.plateTo.set(th.plate);
  }
  function paintKey(i) {
    const g = KEYS[i].g;
    states[i].mat.color.copy(colors.cap[g]);
    if (states[i].legMat) states[i].legMat.color.copy(colors.leg[g]);
  }
  function paintAll() {
    states.forEach((s, i) => { s.swapAt = 0; paintKey(i); });
    fade.dur = 0;
    caseMat.color.copy(fade.caseTo);
    plateMat.color.copy(fade.plateTo);
  }
  readTheme(opts.theme);
  paintAll();

  /* Camera framing: the eight corners of the board's bounding box are projected exactly, so the board fills the
     viewport at any aspect and yaw, and the view is re-centred on the projected box. */
  const FIT_LOCAL = [];
  {
    const top = REST_Y + KEY.height / 2 + WAVE.lift + CAMERA.float;
    const bottom = -CASE.h - CAMERA.float;
    for (const x of [-CASE.w / 2, CASE.w / 2]) {
      for (const y of [bottom, top]) {
        for (const z of [CASE_Z - CASE_D / 2, CASE_Z + CASE_D / 2]) FIT_LOCAL.push(new THREE.Vector3(x, y, z));
      }
    }
  }
  const fitPts = FIT_LOCAL.map(p => p.clone());
  const fitEuler = new THREE.Euler();
  const fitTarget = new THREE.Vector3();
  const fitDir = new THREE.Vector3();
  const fitUp = new THREE.Vector3();
  const fitQ = new THREE.Vector3();

  // Smallest camera distance that keeps every corner inside the frustum, plus the projected box's off-centre.
  function frameBoard(tanH, tanV) {
    let d = 0;
    for (const p of fitPts) {
      fitQ.subVectors(p, fitTarget);
      const toward = fitQ.dot(fitDir);
      d = Math.max(d, Math.abs(fitQ.x) / tanH + toward, Math.abs(fitQ.dot(fitUp)) / tanV + toward);
    }
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    for (const p of fitPts) {
      fitQ.subVectors(p, fitTarget);
      const depth = d - fitQ.dot(fitDir);
      const sx = fitQ.x / depth;
      const sy = fitQ.dot(fitUp) / depth;
      x0 = Math.min(x0, sx); x1 = Math.max(x1, sx);
      y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
    }
    return { d, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }

  function fit() {
    const w = Math.max(1, host.clientWidth);
    const h = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const { clamp, lerp, degToRad } = THREE.MathUtils;
    const wide = clamp((camera.aspect - CAMERA.narrowAspect) / (CAMERA.wideAspect - CAMERA.narrowAspect), 0, 1);
    const elev = degToRad(lerp(CAMERA.elevationNarrow, CAMERA.elevation, wide));
    yaw = degToRad(lerp(CAMERA.yawNarrow, CAMERA.yaw, wide));
    const tanV = Math.tan(degToRad(CAMERA.fov / 2)) / CAMERA.margin;
    const tanH = tanV * camera.aspect;

    fitEuler.set(CASE.tilt, yaw, 0);
    fitTarget.set(0, 0, 0);
    fitPts.forEach((p, i) => fitTarget.add(p.copy(FIT_LOCAL[i]).applyEuler(fitEuler)));
    fitTarget.multiplyScalar(1 / fitPts.length);
    fitDir.set(0, Math.sin(elev), Math.cos(elev));
    fitUp.set(0, Math.cos(elev), -Math.sin(elev));

    let f = frameBoard(tanH, tanV);
    for (let pass = 0; pass < 2; pass++) {
      fitTarget.x += f.cx * f.d;
      fitTarget.addScaledVector(fitUp, f.cy * f.d);
      f = frameBoard(tanH, tanV);
    }
    camera.position.copy(fitTarget).addScaledVector(fitDir, f.d);
    camera.lookAt(fitTarget);
    camera.updateProjectionMatrix();
  }

  /* Waves */
  function addWave(i, strength, life, t0 = performance.now() / 1000) {
    if (waves.length >= WAVE.max) waves.shift();
    waves.push({ i, s: strength, life, t0 });
  }

  /* Per-frame update; returns true while something is still moving */
  function update(t, dt) {
    let busy = false;
    if (reduced) {
      group.rotation.set(CASE.tilt, yaw, 0);
      group.position.y = 0;
    } else {
      const k = 1 - Math.exp(-dt * 4);
      pose.x += (pose.tx - pose.x) * k;
      pose.y += (pose.ty - pose.y) * k;
      group.rotation.set(CASE.tilt + pose.y * CAMERA.parallax * 0.6, yaw + pose.x * CAMERA.parallax, 0);
      group.position.y = Math.sin(t * 0.7) * CAMERA.float;
    }

    for (let w = waves.length - 1; w >= 0; w--) if (t - waves[w].t0 > waves[w].life) waves.splice(w, 1);
    if (waves.length) busy = true;

    if (fade.dur > 0) {
      const p = Math.min(1, (t - fade.t0) / fade.dur);
      caseMat.color.lerpColors(fade.caseFrom, fade.caseTo, p);
      plateMat.color.lerpColors(fade.plateFrom, fade.plateTo, p);
      if (p >= 1) fade.dur = 0; else busy = true;
    }

    const breathe = reduced ? 0 : Math.sin((t / BACKLIGHT.breathePeriod) * Math.PI * 2) * BACKLIGHT.breathe;
    const baseI = backlightOn ? BACKLIGHT.base + breathe : 0;
    const A = colors.a;
    const B = colors.b;
    let energy = 0;
    let anyDown = false;

    for (let i = 0; i < N; i++) {
      const s = states[i];
      const target = s.down ? 1 : 0;
      if (s.down) anyDown = true;
      if (reduced) {
        s.x = target;
        s.v = 0;
      } else {
        s.v += ((target - s.x) * KEY.stiffness - s.v * KEY.damping) * dt;
        s.x += s.v * dt;
        if (Math.abs(target - s.x) < 1e-3 && Math.abs(s.v) < 1e-2) { s.x = target; s.v = 0; } else busy = true;
      }
      if (s.down) s.flash = 1;
      else if (s.flash > 0) {
        s.flash = reduced ? 0 : Math.max(0, s.flash - dt / BACKLIGHT.flashFade);
        if (s.flash > 0) busy = true;
      }
      if (s.swapAt) {
        if (t >= s.swapAt) { s.swapAt = 0; paintKey(i); } else busy = true;
      }

      let r = A.r * baseI;
      let g = A.g * baseI;
      let b = A.b * baseI;
      let lift = 0;
      if (backlightOn) {
        for (const w of waves) {
          const d = DIST[w.i * N + i];
          const age = Math.max(0, t - w.t0);
          const x = (d - age * WAVE.speed) / WAVE.width;
          if (x > 3 || x < -3) continue;
          const life = 1 - age / w.life;
          const amp = w.s * Math.exp(-x * x) * life * life;
          const m = Math.min(d / WAVE.colorSpan, 1);
          r += (A.r + (B.r - A.r) * m) * amp;
          g += (A.g + (B.g - A.g) * m) * amp;
          b += (A.b + (B.b - A.b) * m) * amp;
          lift += amp;
        }
        const f = s.flash * BACKLIGHT.flash;
        r += A.r * f; g += A.g * f; b += A.b * f;
      }
      if (i === hover) { r += A.r * BACKLIGHT.hover; g += A.g * BACKLIGHT.hover; b += A.b * BACKLIGHT.hover; }
      r = Math.min(r, BACKLIGHT.max); g = Math.min(g, BACKLIGHT.max); b = Math.min(b, BACKLIGHT.max);
      energy += lift;

      const cg = capGlow[KEYS[i].g];
      glow.setColorAt(i, tmp.setRGB(r, g, b));
      s.mat.emissive.setRGB(r * cg, g * cg, b * cg);
      s.mesh.position.y = REST_Y - Math.min(s.x, 1.06) * KEY.travel + (reduced ? 0 : Math.min(lift, 1) * WAVE.lift);
    }
    glow.instanceColor.needsUpdate = true;
    underMat.color.copy(A).multiplyScalar(backlightOn ? BACKLIGHT.under + Math.min(energy * BACKLIGHT.underGain, BACKLIGHT.underMax) : 0);

    const activity = Math.max(ledFlash, anyDown ? 1 : 0);
    ledActivity.emissive.copy(A).multiplyScalar(0.15 + activity * 1.6);
    ledCaps.emissive.copy(colors.b).multiplyScalar(capsOn ? 1.4 : 0);
    ledLight.emissive.copy(A).multiplyScalar(backlightOn ? 0.9 : 0);
    if (ledFlash > 0) {
      ledFlash = reduced ? 0 : Math.max(0, ledFlash - dt * 3.5);
      if (ledFlash > 0) busy = true;
    }
    return busy;
  }

  /* Render loop: runs while visible; with reduced motion it only runs until the scene settles */
  const running = () => inView && !document.hidden;
  function frame(now) {
    raf = 0;
    const t = now / 1000;
    const dt = Math.min(Math.max(t - last, 0), 1 / 30);
    last = t;
    const busy = update(t, dt);
    renderer.render(scene, camera);
    if (running() && (busy || !reduced)) raf = requestAnimationFrame(frame);
  }
  function invalidate() {
    if (raf || !running()) return;
    last = performance.now() / 1000;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* Pointer: press keys, hover highlight, parallax */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pointerKeys = new Map();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return -1;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(keyMeshes, false)[0];
    return hit ? hit.object.userData.index : -1;
  }
  function onDown(e) {
    if (e.button > 0) return;
    const i = pick(e);
    if (i < 0) return;
    pointerKeys.set(e.pointerId, i);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
    opts.onPointerKey(i, true);
  }
  function onUp(e) {
    const i = pointerKeys.get(e.pointerId);
    if (i === undefined) return;
    pointerKeys.delete(e.pointerId);
    opts.onPointerKey(i, false);
  }
  function onHover(e) {
    if (e.pointerType !== 'mouse') return;
    const i = pick(e);
    if (i === hover) return;
    hover = i;
    canvas.style.cursor = i >= 0 ? 'pointer' : '';
    invalidate();
  }
  function onLeave() {
    if (hover === -1) return;
    hover = -1;
    canvas.style.cursor = '';
    invalidate();
  }
  function onParallax(e) {
    if (e.pointerType !== 'mouse' || reduced) return;
    const r = host.getBoundingClientRect();
    if (!r.width || !r.height) return;
    pose.tx = Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / (r.width / 2)));
    pose.ty = Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / (r.height / 2)));
  }
  function onPageLeave() { pose.tx = 0; pose.ty = 0; }
  function onVisibility() { if (document.hidden) stop(); else invalidate(); }

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('pointermove', onHover);
  canvas.addEventListener('pointerleave', onLeave);
  window.addEventListener('pointermove', onParallax, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPageLeave);
  document.addEventListener('visibilitychange', onVisibility);

  let resizeObserver = null;
  const onResize = () => { fit(); invalidate(); };
  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(host);
  } else {
    window.addEventListener('resize', onResize);
  }
  let viewObserver = null;
  if ('IntersectionObserver' in window) {
    viewObserver = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      if (inView) invalidate(); else stop();
    });
    viewObserver.observe(host);
  }

  fit();
  invalidate();

  return {
    press(i, strength = 1) {
      const s = states[i];
      s.down = true;
      ledFlash = 1;
      if (!reduced && backlightOn) addWave(i, strength, WAVE.life);
      invalidate();
    },
    release(i) {
      states[i].down = false;
      invalidate();
    },
    pulse(i, strength = 1) {
      if (!reduced && backlightOn) addWave(i, strength, WAVE.life);
      invalidate();
    },
    setTheme(th) {
      const now = performance.now() / 1000;
      fade.caseFrom.copy(caseMat.color);
      fade.plateFrom.copy(plateMat.color);
      readTheme(th);
      if (reduced || !running()) {
        paintAll();
      } else {
        let maxD = 0;
        states.forEach((s, i) => {
          const d = DIST[THEME_ORIGIN * N + i];
          s.swapAt = now + d / WAVE.speed;
          maxD = Math.max(maxD, d);
        });
        fade.t0 = now;
        fade.dur = maxD / WAVE.speed;
        if (backlightOn) addWave(THEME_ORIGIN, 1.3, WAVE.themeLife, now);
      }
      invalidate();
    },
    setBacklight(on) {
      backlightOn = on;
      if (!on) waves.length = 0;
      invalidate();
    },
    setReduced(on) {
      reduced = on;
      waves.length = 0;
      pose.tx = pose.ty = pose.x = pose.y = 0;
      if (on) paintAll();
      invalidate();
    },
    setIndicator(name, on) {
      if (name === 'caps') capsOn = on;
      invalidate();
    },
    destroy() {
      stop();
      resizeObserver?.disconnect();
      viewObserver?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onParallax);
      document.documentElement.removeEventListener('pointerleave', onPageLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      glow.dispose();
      owned.forEach(o => o.dispose());
      renderer.dispose();
      canvas.remove();
    },
  };
}

/* ---------- CSS board (no WebGL) ---------- */
function createCSSBoard(host, opts) {
  let reduced = opts.reduced;
  let backlightOn = opts.backlight;
  const glowBase = BACKLIGHT.base * 1.6;
  const make = (tag, cls) => { const el = document.createElement(tag); if (cls) el.className = cls; return el; };

  const root = make('div', 'kbcss');
  root.setAttribute('aria-hidden', 'true');
  root.style.setProperty('--glow-base', glowBase.toFixed(2));
  const shell = make('div', 'kbcss__case');
  const brand = make('span', 'kbcss__brand');
  const model = make('span');
  model.textContent = 'T60';
  brand.append(T('TACTIL'), ' ', model);
  const ledWrap = make('span', 'kbcss__leds');
  const leds = [0, 1, 2].map(() => ledWrap.appendChild(make('i')));
  const plate = make('div', 'kbcss__plate');

  const glows = [];
  const caps = [];
  for (const k of KEYS) {
    const pos = `--x:${k.col};--y:${k.row};--w:${k.w}`;
    const glowEl = make('span', 'kbcss__glow');
    glowEl.style.cssText = pos;
    glows.push(glowEl);
    const cap = make('span', 'kbcss__key');
    cap.style.cssText = pos;
    cap.dataset.g = k.g;
    cap.dataset.index = String(k.index);
    if (k.word) {
      const s = make('span', 'kbcss__word');
      s.textContent = T(k.main);
      cap.append(s);
    } else if (k.top) {
      const a = make('span', 'kbcss__top');
      a.textContent = k.top;
      const b = make('span', 'kbcss__main is-dual');
      b.textContent = k.main;
      cap.append(a, b);
    } else if (k.main) {
      const s = make('span', 'kbcss__main');
      s.textContent = k.main;
      cap.append(s);
    }
    caps.push(cap);
  }
  plate.append(...glows, ...caps);
  shell.append(brand, ledWrap, plate);
  root.append(shell);
  host.append(root);

  function ripple(origin, strength) {
    if (reduced || !backlightOn) return;
    for (let j = 0; j < N; j++) {
      const el = glows[j];
      if (typeof el.animate !== 'function') return;
      const d = DIST[origin * N + j];
      const amp = Math.min(1, strength * (1 - d / 20));
      if (amp <= 0) continue;
      el.style.setProperty('--t', Math.min(d / WAVE.colorSpan, 1).toFixed(2));
      el.animate(
        [{ opacity: glowBase }, { opacity: Math.max(glowBase, amp), offset: 0.3 }, { opacity: glowBase }],
        { duration: 700, delay: (d / WAVE.speed) * 1000, easing: 'ease-out' },
      );
    }
  }

  const pointerKeys = new Map();
  function onDown(e) {
    if (e.button > 0) return;
    const cap = e.target instanceof Element ? e.target.closest('.kbcss__key') : null;
    if (!cap) return;
    const i = Number(cap.dataset.index);
    pointerKeys.set(e.pointerId, i);
    try { root.setPointerCapture(e.pointerId); } catch { /* capture is optional */ }
    opts.onPointerKey(i, true);
  }
  function onUp(e) {
    const i = pointerKeys.get(e.pointerId);
    if (i === undefined) return;
    pointerKeys.delete(e.pointerId);
    opts.onPointerKey(i, false);
  }
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);

  leds[2].classList.toggle('is-on', backlightOn);
  root.classList.toggle('is-off', !backlightOn);

  return {
    press(i, strength = 1) {
      caps[i].classList.add('is-down');
      glows[i].classList.add('is-lit');
      if (!reduced && typeof leds[0].animate === 'function') leds[0].animate([{ opacity: 1 }, { opacity: 0.35 }], { duration: 320 });
      ripple(i, strength);
    },
    release(i) {
      caps[i].classList.remove('is-down');
      glows[i].classList.remove('is-lit');
    },
    pulse(i, strength = 1) { ripple(i, strength); },
    setTheme() { ripple(THEME_ORIGIN, 1.2); },
    setBacklight(on) {
      backlightOn = on;
      root.classList.toggle('is-off', !on);
      leds[2].classList.toggle('is-on', on);
    },
    setReduced(on) { reduced = on; },
    setIndicator(name, on) { if (name === 'caps') leds[1].classList.toggle('is-on', on); },
    destroy() { root.remove(); },
  };
}

/* ---------- Controller: typing, readout, stats, attract mode ---------- */
const $ = id => document.getElementById(id);
const ui = {
  readout: $('kb-readout'), line: $('kb-line'), text: $('kb-text'), prev: $('kb-prev'), hint: $('kb-hint'),
  wpm: $('kb-wpm'), keys: $('kb-keys'), stage: $('kb-stage'), view: $('kb-view'),
  loading: $('kb-loading'), note: $('kb-note'), status: $('kb-status'), statusText: $('kb-status-text'),
  backlight: $('kb-backlight'), clear: $('kb-clear'),
};
const themeInputs = [...document.querySelectorAll('input[name="kb-theme"]')];
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const coarseQuery = window.matchMedia('(hover: none) and (pointer: coarse)');

const state = { text: '', prev: '', count: 0, stamps: [], shiftLatch: false, capsLatch: false, capsLock: false, backlight: true, interacted: false };
const down = new Set();      // keys currently held, by index
const latched = new Set();   // Shift keys held by a pointer click until the next character
const demo = { active: false, timer: 0, taps: new Set(), phrase: 0, pos: 0, erasing: false };
let board = null;
let reduced = motionQuery.matches;
let stageInView = true;
let wpmTimer = 0;

/* Text and stats */
function renderText() {
  ui.text.textContent = state.text;
  ui.line.classList.toggle('is-empty', !state.text);
  ui.line.scrollLeft = ui.line.scrollWidth;
  ui.prev.textContent = state.prev;
  ui.prev.hidden = !state.prev;
  ui.hint.hidden = !!state.prev;
  ui.clear.disabled = !state.text && !state.prev;
}
function insert(str, fromDemo = false) {
  state.text = (state.text + str).slice(-MAX_CHARS);
  if (!fromDemo) {
    const now = performance.now();
    for (let i = 0; i < str.length; i++) state.stamps.push(now);
    updateWpm();
  }
  renderText();
}
function erase() {
  if (!state.text) return;
  state.text = Array.from(state.text).slice(0, -1).join('');
  renderText();
}
function commit() {
  if (!state.text.trim()) return;
  state.prev = state.text;
  state.text = '';
  renderText();
  ui.readout.classList.remove('is-sent');
  void ui.readout.offsetWidth;   // restart the slide-in of the sent line
  ui.readout.classList.add('is-sent');
}
function clearLine() {
  state.text = '';
  renderText();
}
function bump() {
  state.count += 1;
  ui.keys.textContent = state.count.toLocaleString(LOCALE);
}
function updateWpm() {
  const now = performance.now();
  while (state.stamps.length && now - state.stamps[0] > WPM_WINDOW_MS) state.stamps.shift();
  const n = state.stamps.length;
  if (n < WPM_MIN_CHARS) ui.wpm.textContent = '—';
  else ui.wpm.textContent = String(Math.round(n / 5 / (Math.max(now - state.stamps[0], 3000) / 60000)));
  if (n && !wpmTimer) wpmTimer = setInterval(updateWpm, 1000);
  if (!n && wpmTimer) { clearInterval(wpmTimer); wpmTimer = 0; }
}

/* Key state */
function pressKey(i, strength = 1) {
  if (down.has(i)) return;
  down.add(i);
  board?.press(i, strength);
}
function releaseKey(i) {
  if (!down.has(i) || latched.has(i)) return;
  down.delete(i);
  board?.release(i);
}
function releaseAll() {
  latched.clear();
  state.shiftLatch = false;
  for (const i of down) board?.release(i);
  down.clear();
}
function endShiftLatch() {
  state.shiftLatch = false;
  for (const i of [...latched]) { latched.delete(i); releaseKey(i); }
}
function syncCaps(e) {
  if (typeof e.getModifierState === 'function') state.capsLock = e.getModifierState('CapsLock');
  board?.setIndicator('caps', state.capsLock || state.capsLatch);
}

/* Status line */
function updateStatus() {
  let mode = 'idle';
  let text = 'Click the board, then type';
  if (demo.active) {
    mode = 'demo';
    text = coarseQuery.matches ? 'Demo typing. Tap a key to take over.' : 'Demo typing. Press any key to take over.';
  } else if (coarseQuery.matches) { mode = 'live'; text = 'Tap the keys to type'; }
  else if (document.hasFocus()) { mode = 'live'; text = 'Listening. Type away.'; }
  ui.status.dataset.mode = mode;
  const label = T(text);
  if (ui.statusText.textContent !== label) ui.statusText.textContent = label;
}

/* Attract mode */
function demoLater(ms) {
  clearTimeout(demo.timer);
  demo.timer = setTimeout(demoStep, ms);
}
function demoTap(c) {
  const hit = CHAR_TO_KEY.get(c);
  if (!hit) return;
  const ids = hit.shift ? [SHIFT, hit.index] : [hit.index];
  ids.forEach(i => pressKey(i, strengthOf(KEYS[i])));
  const id = setTimeout(() => { demo.taps.delete(id); ids.forEach(releaseKey); }, DEMO.keyHoldMs);
  demo.taps.add(id);
}
function demoStep() {
  if (!demo.active) return;
  if (document.hidden || !stageInView) { demoLater(600); return; }
  const phrase = T(DEMO.phrases[demo.phrase]);
  if (!demo.erasing) {
    if (demo.pos < phrase.length) {
      const c = phrase[demo.pos++];
      demoTap(c);
      insert(c, true);
      const [lo, hi] = DEMO.charMs;
      demoLater((lo + Math.random() * (hi - lo)) * (c === ' ' ? 1.4 : 1));
      return;
    }
    demo.erasing = true;
    demoLater(DEMO.holdMs);
    return;
  }
  if (state.text) {
    pressKey(BACKSPACE, KEY_STRENGTH.back);
    erase();
    demoLater(DEMO.eraseMs);
    return;
  }
  releaseKey(BACKSPACE);
  demo.erasing = false;
  demo.pos = 0;
  demo.phrase = (demo.phrase + 1) % DEMO.phrases.length;
  demoLater(DEMO.gapMs);
}
function startDemo() {
  if (reduced || state.interacted || demo.active || !board) return;
  demo.active = true;
  demo.pos = 0;
  demo.erasing = false;
  demoLater(DEMO.startMs);
  updateStatus();
}
function stopDemo() {
  demo.active = false;
  clearTimeout(demo.timer);
  demo.taps.forEach(clearTimeout);
  demo.taps.clear();
  releaseAll();
  clearLine();
  updateStatus();
}
function takeOver() {
  if (state.interacted) return;
  state.interacted = true;
  if (demo.active) stopDemo();
}

/* Physical keyboard */
const CONTROL_KEYS = new Set([' ', 'Enter', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const isControl = t => t instanceof Element && !!t.closest('input, button, select, textarea, a[href], [contenteditable="true"]');

function onKeyDown(e) {
  if (e.isComposing || e.defaultPrevented) return;
  if (isControl(e.target) && CONTROL_KEYS.has(e.key)) return;   // let focused controls keep Space, Enter, Tab and arrows
  takeOver();
  syncCaps(e);
  const key = CODE_TO_KEY.get(e.code);
  if (key && !e.repeat) {
    pressKey(key.index, strengthOf(key));
    bump();
    // macOS only reports Caps Lock on lock and unlock, so the key is released on a timer.
    if (e.code === 'CapsLock') setTimeout(() => releaseKey(key.index), 160);
  }
  const shortcut = (e.ctrlKey || e.metaKey || e.altKey) && !(typeof e.getModifierState === 'function' && e.getModifierState('AltGraph'));
  if (shortcut) return;
  if (e.key === 'Backspace') { e.preventDefault(); erase(); }
  else if (e.key === 'Enter') { e.preventDefault(); commit(); }
  else if (e.key === 'Escape') clearLine();
  else if (e.key.length === 1) { e.preventDefault(); insert(e.key); }
}
function onKeyUp(e) {
  syncCaps(e);
  const key = CODE_TO_KEY.get(e.code);
  if (key) releaseKey(key.index);
  if (e.key === 'Meta') releaseAll();   // macOS swallows the keyup of keys pressed while Meta is held
}

/* Pointer presses coming from either board */
function onPointerKey(i, isDown) {
  const key = KEYS[i];
  if (!isDown) { releaseKey(i); return; }
  takeOver();
  if (key.action === 'shift') {
    if (state.shiftLatch) { endShiftLatch(); return; }
    state.shiftLatch = true;
    pressKey(i);
    latched.add(i);
    bump();
    return;
  }
  pressKey(i, strengthOf(key));
  bump();
  switch (key.action) {
    case 'back': erase(); break;
    case 'enter': commit(); break;
    case 'clear': clearLine(); break;
    case 'space': insert(' '); break;
    case 'caps':
      state.capsLatch = !state.capsLatch;
      board?.setIndicator('caps', state.capsLock || state.capsLatch);
      break;
    default:
      if (key.ch) {
        const isLetter = /^[a-z]$/.test(key.ch);
        const upper = state.shiftLatch !== (state.capsLatch && isLetter);
        insert(upper ? key.sh : key.ch);
        if (state.shiftLatch) endShiftLatch();
      }
  }
}

/* Theme */
function applyTheme(id) {
  const th = THEMES[id] || THEMES[DEFAULT_THEME];
  const style = document.documentElement.style;
  for (const [prop, cssVar] of Object.entries(THEME_VARS)) style.setProperty(cssVar, th[prop]);
  board?.setTheme(th);
}
function fillSwatches() {
  for (const input of themeInputs) {
    const th = THEMES[input.value];
    const sw = input.parentElement.querySelector('.chip__swatch');
    if (!th || !sw) continue;
    th.swatch.forEach((color, i) => sw.style.setProperty(`--s${i + 1}`, color));
  }
}
const currentTheme = () => themeInputs.find(input => input.checked)?.value || DEFAULT_THEME;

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

/* ---------- Start ---------- */
async function init() {
  fillSwatches();
  applyTheme(currentTheme());
  renderText();
  updateStatus();

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('focus', updateStatus);
  window.addEventListener('blur', () => { releaseAll(); updateStatus(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
  themeInputs.forEach(input => input.addEventListener('change', () => { if (input.checked) applyTheme(input.value); }));
  ui.backlight.addEventListener('click', () => {
    state.backlight = !state.backlight;
    ui.backlight.setAttribute('aria-checked', String(state.backlight));
    board?.setBacklight(state.backlight);
  });
  ui.clear.addEventListener('click', () => {
    takeOver();
    ui.view.focus({ preventScroll: true });   // move focus before the button disables itself
    state.text = '';
    state.prev = '';
    renderText();
  });
  motionQuery.addEventListener('change', e => {
    reduced = e.matches;
    board?.setReduced(reduced);
    if (reduced && demo.active) stopDemo(); else startDemo();
  });
  coarseQuery.addEventListener('change', updateStatus);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { stageInView = entries[entries.length - 1].isIntersecting; }).observe(ui.stage);
  }

  const opts = { theme: THEMES[currentTheme()], reduced, backlight: state.backlight, onPointerKey };
  const forceCss = new URLSearchParams(location.search).get(FORCE_CSS_PARAM) === 'css';
  if (!forceCss && supportsWebGL2()) {
    try {
      board = await createGLBoard(ui.view, opts);
    } catch {
      board = null;
      ui.view.replaceChildren();
    }
  }
  if (!board) {
    board = createCSSBoard(ui.view, opts);
    ui.view.dataset.renderer = 'css';
    ui.note.hidden = false;
  }
  ui.loading.hidden = true;
  board.setIndicator('caps', state.capsLock || state.capsLatch);
  board.pulse(INTRO_ORIGIN, 1.2);
  startDemo();

  window.addEventListener('pagehide', e => {
    if (e.persisted) return;
    stopDemo();
    if (wpmTimer) clearInterval(wpmTimer);
    board?.destroy();
    board = null;
  });
}

init();
