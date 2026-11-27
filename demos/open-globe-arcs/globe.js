// Open Globe Arcs: a cobe 2.0.1 globe with city markers, route arcs, focus-on-route, drag and keyboard.
import createGlobe from './vendor/index.esm.js';

// ---- Customization -------------------------------------------------------
const CITIES = {
  sfo: { name: 'San Francisco', location: [37.77, -122.42] },
  nyc: { name: 'New York', location: [40.71, -74.01] },
  sao: { name: 'São Paulo', location: [-23.55, -46.63] },
  lis: { name: 'Lisbon', location: [38.72, -9.14] },
  lon: { name: 'London', location: [51.51, -0.13] },
  lag: { name: 'Lagos', location: [6.52, 3.38] },
  dxb: { name: 'Dubai', location: [25.2, 55.27] },
  sin: { name: 'Singapore', location: [1.35, 103.82] },
  tyo: { name: 'Tokyo', location: [35.68, 139.65] },
  syd: { name: 'Sydney', location: [-33.87, 151.21] },
};
// Brazilian Portuguese city names when the storefront asks for it (window.KX_LANG is set by ../i18n.js; undefined anywhere else).
const PT = window.KX_LANG === 'pt';
if (PT) for (const [id, name] of Object.entries({ sfo: 'São Francisco', nyc: 'Nova York', lis: 'Lisboa', lon: 'Londres', sin: 'Singapura', tyo: 'Tóquio' })) CITIES[id].name = name;
const ROUTES = [
  ['sao', 'lis'], ['nyc', 'lon'], ['sao', 'nyc'], ['sfo', 'nyc'], ['lis', 'lag'], ['lon', 'dxb'],
  ['lag', 'dxb'], ['dxb', 'sin'], ['sin', 'tyo'], ['sin', 'syd'], ['tyo', 'sfo'],
];
const START_VIEW = [18, -18];      // [lat, lng] at the centre of the globe on load
const AUTO_SPEED = 0.0022;         // radians per frame while drifting
const FOCUS_EASE = 0.07;           // 0..1, share of the remaining angle covered per frame
const MAX_TILT = 0.9;              // radians, limit for theta
const COLORS = {
  base: [0.26, 0.2, 0.5],
  glow: [0.49, 0.23, 0.93],
  marker: [0.13, 0.83, 0.93],
  arc: [1, 0.18, 0.53],
  arcActive: [1, 0.48, 0.1],
};
// --------------------------------------------------------------------------

const root = document.getElementById('globe-arcs');
const box = root.querySelector('#globe');
const canvas = root.querySelector('#canvas');
const list = root.querySelector('#routes');
const pins = root.querySelector('#pins');
const toggle = root.querySelector('#toggle');
const status = root.querySelector('#status');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

// Angles that put [lat, lng] at the centre: phi = -PI/2 - lng, theta = lat (matches cobe's projection).
const toAngles = ([lat, lng]) => [-Math.PI / 2 - (lng * Math.PI) / 180, (lat * Math.PI) / 180];
const rad = (d) => (d * Math.PI) / 180;
function distanceKm([la1, lo1], [la2, lo2]) {
  const h = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(h)));
}
// Middle of a route on the sphere, as [lat, lng].
function midpoint(a, b) {
  const v = [a, b].map(([la, lo]) => [Math.cos(rad(la)) * Math.cos(rad(lo)), Math.cos(rad(la)) * Math.sin(rad(lo)), Math.sin(rad(la))]);
  const m = [0, 1, 2].map((i) => v[0][i] + v[1][i]);
  return [(Math.atan2(m[2], Math.hypot(m[0], m[1])) * 180) / Math.PI, (Math.atan2(m[1], m[0]) * 180) / Math.PI];
}

let [phi, theta] = toAngles(START_VIEW);
let target = null;                 // [phi, theta] while flying to a route
let auto = !reduced.matches;       // drifting on its own
let active = -1;                   // index of the selected route
let drag = null;
let frame = 0;

const markers = Object.entries(CITIES).map(([id, c]) => ({ id, location: c.location, size: 0.035 }));
const arcs = () => ROUTES.map(([a, b], i) => ({
  from: CITIES[a].location,
  to: CITIES[b].location,
  ...(i === active ? { color: COLORS.arcActive } : {}),
}));

const hasWebGL = (() => {
  const c = document.createElement('canvas');
  return !!(c.getContext('webgl2') || c.getContext('webgl'));
})();

let globe = null;
if (hasWebGL) {
  const size = box.clientWidth;
  globe = createGlobe(canvas, {
    devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    width: size,
    height: size,
    phi,
    theta,
    dark: 1,
    diffuse: 1.25,
    scale: 1,
    mapSamples: 16000,
    mapBrightness: 6,
    baseColor: COLORS.base,
    markerColor: COLORS.marker,
    glowColor: COLORS.glow,
    markers,
    arcs: arcs(),
    arcColor: COLORS.arc,
    arcWidth: 0.6,
    arcHeight: 0.28,
    markerElevation: 0.02,
  });
  // cobe wraps the canvas in its own div; keep the labels after it so they can anchor to the markers.
  box.append(pins);
  new ResizeObserver(() => {
    const s = box.clientWidth;
    if (s) globe.update({ width: s, height: s });
  }).observe(box);
} else {
  canvas.hidden = true;
  root.querySelector('#fallback').hidden = false;
  toggle.hidden = true;
  root.querySelector('#hint').hidden = true;
}

// City labels. cobe sets --cobe-visible-<id> only while a marker faces the viewer, so the fallback 0 hides the rest.
for (const [id, c] of Object.entries(CITIES)) {
  const el = document.createElement('span');
  el.className = 'pin';
  el.textContent = c.name;
  el.style.setProperty('position-anchor', `--cobe-${id}`);
  el.style.opacity = `var(--cobe-visible-${id}, 0)`;
  pins.append(el);
}

// Route list.
ROUTES.forEach(([a, b], i) => {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'route';
  btn.setAttribute('aria-pressed', 'false');
  btn.append(`${CITIES[a].name} → ${CITIES[b].name}`);
  const km = document.createElement('span');
  km.textContent = `${distanceKm(CITIES[a].location, CITIES[b].location).toLocaleString(PT ? 'pt-BR' : 'en-US')} km`;
  btn.append(km);
  btn.addEventListener('click', () => select(i === active ? -1 : i));
  li.append(btn);
  list.append(li);
});

function select(i) {
  active = i;
  list.querySelectorAll('.route').forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  if (!globe) return;
  globe.update({ arcs: arcs() });
  if (i < 0) { target = null; status.textContent = 'Route cleared.'; return; }
  const [a, b] = ROUTES[i];
  const [tPhi, tTheta] = toAngles(midpoint(CITIES[a].location, CITIES[b].location));
  // Take the short way round.
  const turn = Math.PI * 2;
  const delta = ((((tPhi - phi) % turn) + turn + Math.PI) % turn) - Math.PI;
  target = [phi + delta, Math.max(-MAX_TILT, Math.min(MAX_TILT, tTheta))];
  if (reduced.matches) { [phi, theta] = target; target = null; }
  setAuto(false);
  status.textContent = PT ? `Mostrando de ${CITIES[a].name} a ${CITIES[b].name}.` : `Showing ${CITIES[a].name} to ${CITIES[b].name}.`;
}

function setAuto(on) {
  auto = on;
  toggle.setAttribute('aria-pressed', String(on));
  toggle.textContent = on ? 'Pause rotation' : 'Play rotation';
}
toggle.addEventListener('click', () => { target = null; setAuto(!auto); });
setAuto(auto);

// Drag (pointer) and arrow keys.
canvas.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY };
  target = null;
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('is-dragging');
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag) return;
  phi += (e.clientX - drag.x) / 180;
  theta = Math.max(-MAX_TILT, Math.min(MAX_TILT, theta + (e.clientY - drag.y) / 260));
  drag = { x: e.clientX, y: e.clientY };
});
const endDrag = () => { drag = null; canvas.classList.remove('is-dragging'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
canvas.addEventListener('keydown', (e) => {
  const step = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
  if (!step) return;
  e.preventDefault();
  target = null;
  phi += step[0];
  theta = Math.max(-MAX_TILT, Math.min(MAX_TILT, theta + step[1]));
});

function tick() {
  if (!drag) {
    if (target) {
      phi += (target[0] - phi) * FOCUS_EASE;
      theta += (target[1] - theta) * FOCUS_EASE;
      if (Math.abs(target[0] - phi) + Math.abs(target[1] - theta) < 0.002) target = null;
    } else if (auto) {
      phi += AUTO_SPEED;
    }
  }
  globe.update({ phi, theta });
  frame = requestAnimationFrame(tick);
}
if (globe) frame = requestAnimationFrame(tick);

// Teardown when porting to a framework: cancelAnimationFrame(frame); globe.destroy();
// The demo page never unmounts, so nothing calls it here.
