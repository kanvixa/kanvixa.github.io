/* Solmere Coffee · cinematic coffee page.
   One three.js scene sits behind the whole page and the scroll position is its timeline: beans fall and funnel into the
   grinder hopper of an espresso machine, the portafilter locks in, the gauge climbs, two streams fill the cup and the
   camera ends on it. The machine is an original design built in code from bevelled boxes, tubes and turned parts
   (no model files, no video); the light is a small studio drawn here and baked into an environment map.
   Without WebGL the poster image stays and the page still reads from top to bottom. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- Options ---------- */
const BEANS = 220;                    // beans in the falling cloud; they end up in the hopper
const LOOSE_BEANS = 14;               // beans resting on the counter
const BEAN_SIZE = 0.085;              // scene units for half the length of a bean in the cloud
const BEAN_IN_HOPPER = 0.42;          // how much smaller a bean is drawn once it sits in the hopper
const FALL_END = 0.22;                // scroll progress by which every bean is in the hopper
const LOCK = [0.3, 0.42];             // the portafilter swings in and locks between these two moments
const PRESSURE = [0.42, 0.54, 0.76, 0.84]; // the gauge: starts to rise, at nine bars, starts to drop, back to zero
const POUR = [0.52, 0.56, 0.74, 0.78];     // the two streams: start, full, start to end, gone
const FILL = [0.54, 0.77];            // the cup fills between these two moments
const SHOT_SECONDS = 25;              // what the display counts up to during the pour
const STEAM = 26;                     // puffs of steam over the cup
const FOLLOW = 0.085;                 // share of the remaining scroll distance the film covers per 60 Hz frame
const FOV = 30;
const EXPOSURE = 1.0;
const MAX_DPR = 2;
const NARROW = 820;                   // below this width the scene is centred and the camera pulls back
const PULL_BACK = 1.7;                // camera distance multiplier on narrow screens
const SHIFT = 0.22;                   // share of the width the scene is moved to the right on wide screens
const SCALE = 0.5;                    // the machine is modelled in its own units and scaled into the scene
const FALLBACK_PARAM = 'fallback';    // ?fallback=1 keeps the poster
const COLORS = { bean: 0x3A2114, steel: 0xD6D9DE, black: 0x141518, coffee: 0x2B1408, crema: 0x9A6A35, cup: 0xF4EEE2, display: '#FFB067' };
// The camera path: scroll progress, where the camera is, what it looks at. One entry per screen of the page.
const SHOTS = [
  [0.00, [0.0, 5.6, 7.0], [0.0, 5.3, 0.0]],     // the cloud of beans
  [0.25, [2.5, 3.3, 4.3], [0.0, 1.75, 0.0]],    // the hopper, from above
  [0.50, [-1.7, 1.4, 3.5], [0.0, 1.2, 0.35]],   // the front: gauge and portafilter
  [0.75, [1.55, 0.95, 2.8], [0.0, 0.7, 0.38]],  // the pour, just above cup height
  [1.00, [-0.95, 1.2, 2.05], [-0.16, 0.5, 0.4]],    // the cup, from the front left and above the rim; the handle points away
];

const root = document.documentElement;
const film = document.querySelector('[data-film]');
const canvas = film.querySelector('[data-canvas]');
const rail = document.querySelector('[data-rail]');
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const span = (p, a, b) => clamp((p - a) / (b - a));
const window4 = (p, [a, b, c, d]) => Math.min(span(p, a, b), 1 - span(p, c, d)); // 0 before a, 1 from b to c, 0 after d

/* ---------- Page: progress, entrances ---------- */
root.classList.add('js');
document.querySelectorAll('.scene__text').forEach(t => [...t.children].forEach((el, i) => el.style.setProperty('--i', i)));
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(list => list.forEach(e => e.target.classList.toggle('is-in', e.isIntersecting)), { threshold: 0.35 });
  document.querySelectorAll('.scene').forEach(s => io.observe(s));
} else document.querySelectorAll('.scene').forEach(s => s.classList.add('is-in'));
const progress = () => { const max = root.scrollHeight - innerHeight; return max > 0 ? clamp(scrollY / max) : 0; };
// The rail follows the scroll on its own, so it also works when the film cannot run.
const paintRail = () => rail?.style.setProperty('--p', progress().toFixed(4));
addEventListener('scroll', paintRail, { passive: true }); paintRail();

/* ---------- Shapes ---------- */
// Profiles are a few [radius, height] points, rounded by corner cutting (Chaikin), so no turned part has a hard cut.
function rounded(points, rounds = 3) {
  let pts = points;
  for (let r = 0; r < rounds; r++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      next.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
    }
    next.push(pts.at(-1)); pts = next;
  }
  return pts;
}
const lathe = (points, segments = 96, rounds = 3) => new THREE.LatheGeometry(rounded(points, rounds).map(([x, y]) => new THREE.Vector2(x, y)), segments);
const tube = (points, radius, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed), 64, radius, 16, closed);
const box = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 5, r);
// A coffee bean: an ellipsoid, flat on one side, with the crease along it.
function beanGeometry() {
  const g = new THREE.SphereGeometry(1, 28, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 0.64, z = p.getZ(i);
    let y = p.getY(i);
    y = y > 0 ? y * 0.3 - 0.2 * Math.exp(-(x * x) / 0.014) * Math.sqrt(Math.max(0, 1 - z * z)) : y * 0.5;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g.scale(BEAN_SIZE, BEAN_SIZE, BEAN_SIZE);
}
function softDot(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
// The face of the pressure gauge: a white dial with ticks, numbers and a green band at nine bars.
function dialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#F4F1EA'; g.beginPath(); g.arc(256, 256, 256, 0, 7); g.fill();
  g.translate(256, 256);
  g.strokeStyle = '#2E9E6B'; g.lineWidth = 26; g.beginPath(); g.arc(0, 0, 196, -Math.PI * 0.5, -Math.PI * 0.27); g.stroke(); // the green band: 8 to 10.5 bar
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI * 0.75 + (Math.PI * 1.5 * i) / 32, big = i % 4 === 0;
    g.strokeStyle = '#17181C'; g.lineWidth = big ? 9 : 4; g.beginPath();
    g.moveTo(Math.cos(a) * (big ? 168 : 186), Math.sin(a) * (big ? 168 : 186)); g.lineTo(Math.cos(a) * 216, Math.sin(a) * 216); g.stroke();
    if (big) { g.fillStyle = '#17181C'; g.font = '600 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i / 2), Math.cos(a) * 126, Math.sin(a) * 126); }
  }
  g.fillStyle = '#6B6E76'; g.font = '500 34px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('bar', 0, 92);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.center.set(0.5, 0.5); t.rotation = Math.PI / 2; return t;
}

/* ---------- Light: a small studio, baked into the environment ---------- */
function studio() {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.BoxGeometry(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x35312D, side: THREE.BackSide })));
  const panel = (w, h, pos, rot, strength, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); s.add(m);
  };
  panel(9, 6, [-7, 3, 5], [0, Math.PI / 2.7, 0], 9, 0xFFF0DA);     // large warm key, front left
  panel(2.2, 8, [8, 2.5, 1], [0, -Math.PI / 2, 0], 7, 0xE6EEFF);   // tall cool strip, right: the long highlight on the steel
  panel(12, 12, [0, 6.5, 0], [Math.PI / 2, 0, 0], 2.4);            // soft top
  panel(7, 1.2, [0, 0.6, 9], [0, Math.PI, 0], 3, 0xFFE2C2);        // low strip in front, like light off the counter
  panel(12, 7, [1, 3, 11], [0, Math.PI, 0], 1.5, 0xFFF6EA);        // wide soft fill behind the camera, so the front is never dark
  panel(10, 0.5, [0, -0.2, 0], [-Math.PI / 2, 0, 0], 6, 0xF1E9DA);  // the counter itself, bouncing the page colour up
  return s;
}

function mount() {
  if (new URLSearchParams(location.search).has(FALLBACK_PARAM)) return;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch { return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, MAX_DPR));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.03).texture;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  // The key light casts real shadows on a counter that is otherwise invisible: only the shadows show on the page colour.
  const sun = new THREE.DirectionalLight(0xFFF2DE, 1.5); sun.position.set(-3.5, 6.5, 4.5); sun.target.position.set(0.4, 0.4, 0.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 8; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -2.5, near: 1, far: 16 });
  scene.add(sun, sun.target);
  const counter = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.ShadowMaterial({ opacity: 0.22, color: 0x3A2010 }));
  counter.rotation.x = -Math.PI / 2; counter.receiveShadow = true; scene.add(counter);

  const physical = o => new THREE.MeshPhysicalMaterial(o);
  const mat = {
    bean: physical({ color: COLORS.bean, roughness: 0.48, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    steel: physical({ color: COLORS.steel, metalness: 1, roughness: 0.26, anisotropy: 0.5 }),       // brushed body
    chrome: physical({ color: 0xE6E8EC, metalness: 1, roughness: 0.07 }),                           // group head, wand, rails
    black: physical({ color: COLORS.black, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    panel: physical({ color: 0x0B0C0E, roughness: 0.06, clearcoat: 1 }),                            // the glass front
    rubber: new THREE.MeshStandardMaterial({ color: 0x121214, roughness: 0.8 }),
    glass: physical({ color: 0xffffff, roughness: 0.03, transmission: 1, thickness: 0.12, ior: 1.5, transparent: true }),
    coffee: physical({ color: COLORS.coffee, roughness: 0.15, clearcoat: 0.6, envMapIntensity: 0.6 }),
    cup: physical({ color: COLORS.cup, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  };

  /* ---------- The machine, in its own units (about 2.6 wide, 3.7 tall, 3 deep), scaled into the scene ---------- */
  const machine = new THREE.Group(); machine.scale.setScalar(SCALE);
  const put = (geometry, material, x = 0, y = 0, z = 0, parent = machine) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); parent.add(m); return m; };
  // Body: a base with the drip tray, a column at the back and a head that hangs over the cup
  put(box(2.6, 0.5, 3.0, 0.1), mat.steel, 0, 0.37);
  put(box(2.6, 3.5, 1.45, 0.12), mat.steel, 0, 1.87, -0.775);
  put(box(2.6, 1.25, 3.0, 0.12), mat.steel, 0, 3.0, 0);
  for (const [x, z] of [[-1.05, 1.2], [1.05, 1.2], [-1.05, -1.2], [1.05, -1.2]]) put(new THREE.CylinderGeometry(0.13, 0.11, 0.12, 24), mat.rubber, x, 0.06, z);
  // Drip tray: a black well and a chrome grid of slats
  put(box(2.3, 0.08, 1.5, 0.03), mat.black, 0, 0.6, 0.68);
  for (let i = 0; i < 15; i++) put(box(2.2, 0.05, 0.045, 0.02), mat.chrome, 0, 0.665, 0.02 + i * 0.095);
  put(tube([[-1.1, 0.665, 0.0], [1.1, 0.665, 0.0], [1.1, 0.665, 1.38], [-1.1, 0.665, 1.38]], 0.03, true), mat.chrome);
  // Front of the head: a black glass panel with the gauge, the display and the knob
  put(box(2.3, 0.86, 0.06, 0.03), mat.panel, 0, 3.0, 1.5);
  const dial = put(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 64), [mat.chrome, new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.5 }), mat.chrome], -0.72, 3.0, 1.56);
  dial.rotation.x = Math.PI / 2;
  put(new THREE.TorusGeometry(0.31, 0.03, 16, 64), mat.chrome, -0.72, 3.0, 1.61);
  const needle = new THREE.Group(); needle.position.set(-0.72, 3.0, 1.625); machine.add(needle);
  put(box(0.03, 0.27, 0.012, 0.005), new THREE.MeshStandardMaterial({ color: 0xC2311F, roughness: 0.4 }), 0, 0.1, 0, needle);
  put(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 24), mat.black, 0, 0, 0, needle).rotation.x = Math.PI / 2;
  const screen = document.createElement('canvas'); screen.width = 256; screen.height = 96;
  const screenMap = new THREE.CanvasTexture(screen); screenMap.colorSpace = THREE.SRGBColorSpace;
  put(new THREE.PlaneGeometry(0.62, 0.23), new THREE.MeshBasicMaterial({ map: screenMap, toneMapped: false }), 0.02, 3.0, 1.535);
  const knob = put(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 40), mat.chrome, 0.74, 3.0, 1.62); knob.rotation.x = Math.PI / 2;
  // Group head and portafilter (the portafilter turns on the head's axis)
  put(new THREE.CylinderGeometry(0.5, 0.46, 0.24, 64), mat.chrome, 0, 2.27, 0.68);
  put(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 64), mat.black, 0, 2.11, 0.68);
  const porta = new THREE.Group(); porta.position.set(0, 0, 0.68); machine.add(porta);
  put(lathe([[0, 1.78], [0.3, 1.78], [0.4, 1.86], [0.44, 2.0], [0.46, 2.07], [0.4, 2.07], [0, 2.07]], 64), mat.chrome, 0, 0, 0, porta);
  put(tube([[0, 1.97, 0.4], [0, 1.95, 0.7], [0, 1.9, 0.95]], 0.07), mat.chrome, 0, 0, 0, porta);
  const grip = put(new THREE.CapsuleGeometry(0.105, 0.72, 8, 24), mat.rubber, 0, 1.86, 1.38, porta); grip.rotation.x = Math.PI / 2 - 0.07;
  put(box(0.34, 0.1, 0.2, 0.04), mat.chrome, 0, 1.74, 0, porta);
  for (const x of [-0.11, 0.11]) put(new THREE.CylinderGeometry(0.035, 0.028, 0.1, 16), mat.chrome, x, 1.66, 0, porta);
  // Steam wand, on the right
  put(tube([[1.0, 2.36, 0.9], [1.0, 2.1, 0.92], [1.08, 1.5, 1.08], [1.16, 1.02, 1.24]], 0.045), mat.chrome);
  put(new THREE.CylinderGeometry(0.06, 0.04, 0.12, 20), mat.chrome, 1.17, 0.98, 1.25).rotation.set(0.32, 0, -0.16);
  put(new THREE.CylinderGeometry(0.16, 0.16, 0.14, 32), mat.black, 1.36, 2.9, 0.9).rotation.z = Math.PI / 2;
  // On top: a rail for cups and the grinder hopper
  put(tube([[-1.16, 3.74, 0.2], [1.16, 3.74, 0.2], [1.16, 3.74, 1.36], [-1.16, 3.74, 1.36]], 0.03, true), mat.chrome);
  for (const [x, z] of [[-1.16, 0.2], [1.16, 0.2], [1.16, 1.36], [-1.16, 1.36]]) put(new THREE.CylinderGeometry(0.03, 0.03, 0.12, 12), mat.chrome, x, 3.68, z);
  put(new THREE.CylinderGeometry(0.62, 0.7, 0.16, 64), mat.black, 0, 3.7, -0.72);
  put(lathe([[0.5, 3.78], [0.56, 3.78], [0.8, 4.7], [0.84, 4.82], [0.8, 4.82], [0.75, 4.7], [0.5, 3.84]], 96, 2), mat.glass, 0, 0, -0.72);
  scene.add(machine);

  /* Cup on the tray, and the coffee in it */
  const cup = new THREE.Group(); cup.position.set(0, 0.69, 0.68); cup.scale.setScalar(0.84); machine.add(cup);
  put(lathe([[0, 0.03], [0.26, 0.03], [0.3, 0.012], [0.34, 0.012], [0.52, 0.05], [0.68, 0.1], [0.74, 0.135], [0.735, 0.155], [0.66, 0.125], [0.5, 0.075], [0.34, 0.045], [0.3, 0.06], [0, 0.06]]), mat.cup, 0, 0, 0, cup);
  const CUP_INNER = rounded([[0, 0.16], [0.22, 0.16], [0.3, 0.23], [0.375, 0.42], [0.43, 0.6], [0.455, 0.75]]); // the liquid follows it
  put(lathe([[0, 0.02], [0.17, 0.02], [0.2, 0], [0.25, 0], [0.28, 0.04], [0.33, 0.16], [0.4, 0.36], [0.455, 0.54], [0.475, 0.66], [0.48, 0.69], [0.455, 0.69], [0.43, 0.54], [0.375, 0.36], [0.3, 0.17], [0.22, 0.1], [0, 0.1]]), mat.cup, 0, 0.06, 0, cup);
  put(tube([[0.44, 0.66, 0], [0.64, 0.66, 0], [0.7, 0.5, 0], [0.6, 0.34, 0], [0.36, 0.32, 0]], 0.03), mat.cup, 0, 0, 0, cup).rotation.y = -0.6;
  const cremaMat = new THREE.MeshStandardMaterial({ color: COLORS.coffee, roughness: 0.45 });
  const drink = put(new THREE.CircleGeometry(1, 64), cremaMat, 0, 0.2, 0, cup); drink.rotation.x = -Math.PI / 2;
  const cupRadius = y => { for (let i = 1; i < CUP_INNER.length; i++) { const [x0, y0] = CUP_INNER[i - 1], [x1, y1] = CUP_INNER[i]; if (y <= y1 && y1 > y0) return x0 + (x1 - x0) * clamp((y - y0) / (y1 - y0)); } return CUP_INNER.at(-1)[0]; };
  // Two streams from the spouts: unit cylinders hanging from their top
  const streamGeometry = new THREE.CylinderGeometry(1, 0.7, 1, 12, 1, true).translate(0, -0.5, 0);
  const streams = [-0.11, 0.11].map(x => put(streamGeometry, mat.coffee, x, 1.61, 0.68));

  /* Beans: one instanced mesh. Each bean travels from its place in the cloud to its place in the hopper. */
  const beans = new THREE.InstancedMesh(beanGeometry(), mat.bean, BEANS);
  beans.frustumCulled = false; // its bounds are measured once; a page opened half way down would cull the whole cloud for good
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const HOPPER = [0, 3.86 * SCALE, -0.72 * SCALE]; // floor of the hopper, in scene units
  const cloud = Array.from({ length: BEANS }, () => {
    const a = rnd() * 6.283, h = rnd(), r = Math.sqrt(rnd()) * (0.5 + h * 0.2) * SCALE;
    return {
      x: (rnd() - 0.24) * 7, y: 3.6 + rnd() * 5, z: -3 + rnd() * 7.2, late: rnd() * 0.5, size: 0.8 + rnd() * 0.9,
      ex: HOPPER[0] + Math.cos(a) * r, ey: HOPPER[1] + 0.03 + h * 0.3, ez: HOPPER[2] + Math.sin(a) * r,
      axis: new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), turn: rnd() * 6.3, spin: 3 + rnd() * 9, idle: 0.2 + rnd() * 0.5,
    };
  });
  scene.add(beans);
  const loose = new THREE.InstancedMesh(beans.geometry, mat.bean, LOOSE_BEANS), dummy = new THREE.Object3D();
  for (let i = 0; i < LOOSE_BEANS; i++) {
    dummy.position.set(0.85 + rnd() * 1.1, 0.02, 0.35 + rnd() * 1.1); dummy.rotation.set(rnd() < 0.5 ? 0 : Math.PI, rnd() * 6.3, 0); dummy.scale.setScalar(0.5 + rnd() * 0.2);
    dummy.updateMatrix(); loose.setMatrixAt(i, dummy.matrix);
  }
  scene.add(loose);

  scene.traverse(o => { if (o.isMesh && o !== counter && o.material !== mat.glass) { o.castShadow = true; o.receiveShadow = !o.isInstancedMesh; } });

  /* Steam over the cup */
  const puff = softDot('rgba(255,255,255,.5)', 'rgba(255,255,255,0)');
  const cupSteam = Array.from({ length: STEAM }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0 }));
    s.userData = { x: 0, y: (0.69 + 0.75 * 0.84) * SCALE, z: 0.68 * SCALE, phase: i / STEAM, drift: rnd() * 6.3, speed: 0.12 + rnd() * 0.08 }; scene.add(s); return s;
  });

  /* ---------- Timeline ---------- */
  const from = new THREE.Vector3(), to = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3();
  const dark = new THREE.Color(COLORS.coffee), crema = new THREE.Color(COLORS.crema);
  let shown = progress(), clock = 0, last = performance.now(), raf = 0, running = false, dirty = true, settled = false, lost = false, label = '';

  function display(text, lit) { // the little screen on the front: redrawn only when what it says changes
    if (text + lit === label) return; label = text + lit;
    const g = screen.getContext('2d');
    g.fillStyle = '#060607'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = lit ? COLORS.display : '#5A4632'; g.font = '600 54px ui-monospace, Consolas, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, 52); screenMap.needsUpdate = true;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const reduced = reducedQuery.matches, target = progress(), gap = target - shown;
    if (reduced || Math.abs(gap) < 0.0004) shown = target; else shown += gap * (1 - Math.pow(1 - FOLLOW, dt * 60));
    if (reduced && !dirty && shown === target) return; // nothing moves on its own: draw only when the scroll does
    dirty = false;
    if (!reduced) clock += dt;
    const p = shown, w = film.clientWidth, h = film.clientHeight, narrow = w < NARROW;

    // Camera: between two shots, eased
    let i = 1; while (i < SHOTS.length - 1 && p > SHOTS[i][0]) i++;
    const [p0, e0, a0] = SHOTS[i - 1], [p1, e1, a1] = SHOTS[i], k = smooth(span(p, p0, p1));
    eye.copy(from.set(...e0)).lerp(to.set(...e1), k); aim.copy(from.set(...a0)).lerp(to.set(...a1), k);
    if (narrow) eye.sub(aim).multiplyScalar(PULL_BACK).add(aim);
    if (!reduced) { eye.x += Math.sin(clock * 0.35) * 0.05; eye.y += Math.sin(clock * 0.27) * 0.03; }
    camera.position.copy(eye); camera.lookAt(aim);
    camera.setViewOffset(w, h, narrow ? 0 : -w * SHIFT, narrow ? -h * 0.2 : 0, w, h);

    // Beans: each one eases from the cloud into the hopper, a little later than the one before, and settles there
    const falling = p < FALL_END + 0.02;
    if (falling || !settled) {
      for (let n = 0; n < BEANS; n++) {
        const b = cloud[n], e = smooth(span(p / FALL_END, b.late, 1));
        dummy.position.set(b.x + (b.ex - b.x) * e, b.y + (b.ey - b.y) * e, b.z + (b.ez - b.z) * e);
        dummy.quaternion.setFromAxisAngle(b.axis, b.turn + e * b.spin + (1 - e) * clock * b.idle);
        dummy.scale.setScalar(b.size + (BEAN_IN_HOPPER - b.size) * smooth(span(e, 0.55, 1)));
        dummy.updateMatrix(); beans.setMatrixAt(n, dummy.matrix);
      }
      beans.instanceMatrix.needsUpdate = true; settled = !falling; // once they rest in the hopper they are not touched again
    }

    // The portafilter swings in, the gauge climbs, the screen counts the shot
    porta.rotation.y = -1.05 + 1.75 * smooth(span(p, LOCK[0], LOCK[1])); // locks a little past centre, so the handle never hides the cup
    const pressure = window4(p, PRESSURE);
    needle.rotation.z = Math.PI * 0.75 - Math.PI * 1.5 * (9 / 16) * smooth(pressure) + (reduced || pressure < 0.98 ? 0 : Math.sin(clock * 11) * 0.012);
    const pour = span(p, POUR[0], POUR[3]);
    display(p < LOCK[1] ? '93°C' : p < POUR[0] ? 'READY' : p < POUR[3] ? `${String(Math.round(pour * SHOT_SECONDS)).padStart(2, '0')} s` : 'ENJOY', p >= LOCK[0]);

    // Two streams into the cup; the coffee rises and turns from dark to crema
    const filled = smooth(span(p, FILL[0], FILL[1])), level = 0.2 + filled * 0.5;
    const grow = smooth(span(p, POUR[0], POUR[1])), leave = smooth(span(p, POUR[2], POUR[3]));
    const bottom = 0.69 + (level + 0.01) * 0.84, top = 1.61 - (1.61 - bottom) * leave, length = (top - bottom) * grow;
    streams.forEach((s, n) => {
      s.visible = length > 0.01; s.position.y = top;
      s.scale.set(0.03 * (1 + (reduced ? 0 : Math.sin(clock * 10 + n) * 0.12)), length, 0.03);
    });
    drink.visible = p > POUR[0]; drink.position.y = level; drink.scale.setScalar(cupRadius(level));
    cremaMat.color.copy(dark).lerp(crema, smooth(span(filled, 0.25, 1)));

    const hot = reduced ? 0 : span(p, 0.7, 0.86);
    for (const s of cupSteam) {
      const u = s.userData, life = (clock * u.speed + u.phase) % 1;
      s.position.set(u.x + Math.sin(u.drift + life * 5) * 0.07 * life, u.y + life * 0.55, u.z + Math.cos(u.drift + life * 4) * 0.05 * life);
      s.scale.setScalar(0.1 + life * 0.3); s.material.opacity = hot * Math.sin(life * Math.PI) * 0.5;
    }
    renderer.render(scene, camera);
  }
  const start = () => { if (!running && !lost && !document.hidden) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  const resize = () => { const w = film.clientWidth, h = film.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); dirty = true; };
  addEventListener('scroll', () => { dirty = true; }, { passive: true });
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  canvas.addEventListener('webglcontextlost', () => { lost = true; stop(); root.classList.remove('is-ready'); }); // the poster comes back
  resize();
  renderer.compileAsync(scene, camera).then(() => { root.classList.add('is-ready'); start(); });
}
mount();
