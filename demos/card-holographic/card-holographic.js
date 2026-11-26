'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-holo]';
const FEATURED_SELECTOR = '[data-holo-featured]';  // this card orbits on load until the visitor interacts
const MAX_TILT = 14;          // degrees at the card edge
const ORBIT_MS = 5200;        // one lap of the light while a card has keyboard focus
const ORBIT_RADIUS = 0.3;     // lap size, as a share of the card
const STILL_POSE = { x: 0.7, y: 0.26 };  // where the light sits when motion is reduced
const LIVE_CLASS = 'is-live';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const orbits = new Map(); // card -> animation frame id

// Lights the card at a point: x and y run from 0 (left / top) to 1 (right / bottom).
function pose(card, x, y, glow) {
  const style = card.style;
  style.setProperty('--px', (x * 100).toFixed(1) + '%');
  style.setProperty('--py', (y * 100).toFixed(1) + '%');
  style.setProperty('--rx', ((0.5 - y) * 2 * MAX_TILT).toFixed(2) + 'deg');
  style.setProperty('--ry', ((x - 0.5) * 2 * MAX_TILT).toFixed(2) + 'deg');
  style.setProperty('--glow', String(glow));
}

function rest(card) {
  card.classList.remove(LIVE_CLASS);
  pose(card, 0.5, 0.5, 0);
}

function stopOrbit(card) {
  if (!orbits.has(card)) return;
  cancelAnimationFrame(orbits.get(card));
  orbits.delete(card);
}

function startOrbit(card) {
  if (orbits.has(card)) return;
  if (reduceMotion.matches) {
    pose(card, STILL_POSE.x, STILL_POSE.y, 1);
    return;
  }
  card.classList.add(LIVE_CLASS);
  const start = performance.now();
  const step = (now) => {
    const angle = ((now - start) / ORBIT_MS) * Math.PI * 2 - 0.9;
    pose(card, 0.5 + Math.cos(angle) * ORBIT_RADIUS, 0.5 + Math.sin(angle) * ORBIT_RADIUS, 1);
    orbits.set(card, requestAnimationFrame(step));
  };
  orbits.set(card, requestAnimationFrame(step));
}

function poseFromPointer(card, event) {
  const rect = card.getBoundingClientRect();
  const x = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
  const y = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
  card.classList.add(LIVE_CLASS);
  pose(card, x, y, 1);
}

const cards = Array.from(document.querySelectorAll(SELECTOR));
const featured = document.querySelector(FEATURED_SELECTOR);
let introRunning = false;
let lastTouched = null;

function endIntro() {
  if (!introRunning) return;
  introRunning = false;
  if (featured && document.activeElement !== featured) {
    stopOrbit(featured);
    rest(featured);
  }
}

for (const card of cards) {
  const focused = () => document.activeElement === card && card.matches(':focus-visible');

  card.addEventListener('pointerenter', () => { endIntro(); stopOrbit(card); });
  card.addEventListener('pointerdown', (event) => {
    endIntro();
    stopOrbit(card);
    if (event.pointerType === 'touch' && lastTouched && lastTouched !== card) rest(lastTouched);
    if (event.pointerType === 'touch') lastTouched = card;
    poseFromPointer(card, event);
  });
  card.addEventListener('pointermove', (event) => { if (!orbits.has(card)) poseFromPointer(card, event); });
  card.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'touch') return; // on touch the light stays where the finger left it
    if (focused()) startOrbit(card);
    else rest(card);
  });
  card.addEventListener('focus', () => { if (card.matches(':focus-visible')) { endIntro(); startOrbit(card); } });
  card.addEventListener('blur', () => { stopOrbit(card); rest(card); });
  // Demo only: the cards are links to nowhere.
  card.addEventListener('click', (event) => event.preventDefault());
}

if (featured) {
  introRunning = true;
  pose(featured, STILL_POSE.x, STILL_POSE.y, 1); // lit from the first paint
  startOrbit(featured);
}
