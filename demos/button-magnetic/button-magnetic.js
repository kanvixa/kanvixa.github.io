'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-magnetic]';
const RADIUS = 130;        // px beyond the button's half size where the pull starts
const STRENGTH = 0.6;      // share of the pointer distance the button travels (fades to 0 at the field edge)
const STIFFNESS = 0.14;    // spring pull per frame
const DAMPING = 0.72;      // velocity kept per frame; lower = less bounce
const FOCUS_KICK = 7;      // px per frame of upward impulse when focused from the keyboard
const REST_EPSILON = 0.05;

// Demo only: a stand-in pointer parked next to the first button until the visitor does something.
const INTRO_MS = 7000;
const INTRO_OFFSET = { x: 0.5, y: -1.15 }; // from the button center, in button widths / heights

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const items = Array.from(document.querySelectorAll(SELECTOR), (el) => ({ el, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 }));
let pointer = null; // { x, y } in viewport px, or null when there is nothing to follow
let frame = 0;

function aim(item) {
  item.tx = 0;
  item.ty = 0;
  if (!pointer || reduceMotion.matches) return;
  const rect = item.el.getBoundingClientRect();
  const dx = pointer.x - (rect.left + rect.width / 2 - item.x);  // rect includes the current offset
  const dy = pointer.y - (rect.top + rect.height / 2 - item.y);
  const field = Math.max(rect.width, rect.height) / 2 + RADIUS;
  const distance = Math.hypot(dx, dy);
  if (distance >= field) return;
  const pull = STRENGTH * (1 - distance / field);
  item.tx = dx * pull;
  item.ty = dy * pull;
}

// ponytail: the spring is integrated per frame, so it runs faster on 120 Hz screens.
// Multiply by a delta-time factor if the feel has to match across refresh rates.
function tick() {
  frame = 0;
  let moving = false;
  for (const item of items) {
    aim(item);
    item.vx = (item.vx + (item.tx - item.x) * STIFFNESS) * DAMPING;
    item.vy = (item.vy + (item.ty - item.y) * STIFFNESS) * DAMPING;
    item.x += item.vx;
    item.y += item.vy;
    const settled =
      Math.abs(item.vx) + Math.abs(item.vy) < REST_EPSILON &&
      Math.abs(item.tx - item.x) + Math.abs(item.ty - item.y) < REST_EPSILON;
    if (settled) {
      item.x = item.tx;
      item.y = item.ty;
    } else {
      moving = true;
    }
    item.el.style.setProperty('--mx', item.x.toFixed(2));
    item.el.style.setProperty('--my', item.y.toFixed(2));
    item.el.classList.toggle('is-pulled', Math.hypot(item.tx, item.ty) > 1);
  }
  if (moving) wake();
}

function wake() {
  if (!frame) frame = requestAnimationFrame(tick);
}

function follow(x, y) {
  pointer = { x, y };
  wake();
}

function release() {
  pointer = null;
  wake();
}

/* ---------- Demo intro ---------- */
const ghost = document.getElementById('ghost-pointer');
let introTimer = 0;

function endIntro() {
  if (!introTimer) return;
  clearTimeout(introTimer);
  introTimer = 0;
  if (ghost) ghost.hidden = true;
  release();
}

function startIntro() {
  if (reduceMotion.matches || !items.length || !ghost) return;
  const rect = items[0].el.getBoundingClientRect();
  const x = rect.left + rect.width / 2 + rect.width * INTRO_OFFSET.x;
  const y = rect.top + rect.height / 2 + rect.height * INTRO_OFFSET.y;
  ghost.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
  ghost.hidden = false;
  introTimer = setTimeout(endIntro, INTRO_MS);
  follow(x, y);
}

/* ---------- Wiring ---------- */
window.addEventListener('pointermove', (event) => {
  endIntro();
  if (event.pointerType === 'touch') return; // touch pulls only while a finger is down, see below
  follow(event.clientX, event.clientY);
});
window.addEventListener('pointerdown', (event) => {
  endIntro();
  if (event.pointerType === 'touch') follow(event.clientX, event.clientY);
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (event) => {
    if (event.pointerType === 'touch') release();
  });
}
document.documentElement.addEventListener('pointerleave', release);
window.addEventListener('blur', release);
window.addEventListener('scroll', endIntro, { passive: true });
window.addEventListener('keydown', endIntro);

// Keyboard equivalent: a short spring hop when a button receives visible focus.
for (const item of items) {
  item.el.addEventListener('focus', () => {
    if (reduceMotion.matches || !item.el.matches(':focus-visible')) return;
    item.vy -= FOCUS_KICK;
    wake();
  });
}

// In Portuguese the labels are translated at DOMContentLoaded, so the intro waits for the final size of the button.
if (window.KX_LANG === 'pt' && document.readyState === 'loading') window.addEventListener('DOMContentLoaded', startIntro);
else startIntro();
