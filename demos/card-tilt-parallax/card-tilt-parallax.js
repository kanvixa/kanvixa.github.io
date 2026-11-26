'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-tilt]';
const FEATURED_SELECTOR = '[data-tilt-featured]';  // sways on load until the visitor interacts
const EASE = 0.14;            // share of the remaining distance covered per frame
const SWAY_MS = 4200;         // one lap of the sway used for keyboard focus and for the intro
const SWAY_AMOUNT = 0.75;     // sway size, 0 to 1
const STILL_POSE = { x: 0.65, y: -0.55 };  // pose used on hover and focus when motion is reduced
const REST_EPSILON = 0.002;

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (value) => Math.min(1, Math.max(-1, value));

function write(card, x, y) {
  card.style.setProperty('--tx', x.toFixed(3));
  card.style.setProperty('--ty', y.toFixed(3));
}

function setup(card) {
  // x, y: current tilt (-1 to 1). goalX, goalY: where it is heading. swayFrom: start time of a sway, or 0.
  const state = { x: 0, y: 0, goalX: 0, goalY: 0, swayFrom: 0, frame: 0 };

  function tick(now) {
    state.frame = 0;
    if (state.swayFrom) {
      const angle = ((now - state.swayFrom) / SWAY_MS) * Math.PI * 2 - 0.7;
      state.goalX = Math.cos(angle) * SWAY_AMOUNT;
      state.goalY = Math.sin(angle) * SWAY_AMOUNT;
    }
    state.x += (state.goalX - state.x) * EASE;
    state.y += (state.goalY - state.y) * EASE;
    const settled = Math.abs(state.goalX - state.x) + Math.abs(state.goalY - state.y) < REST_EPSILON;
    if (settled && !state.swayFrom) {
      state.x = state.goalX;
      state.y = state.goalY;
    } else {
      wake();
    }
    write(card, state.x, state.y);
  }

  function wake() {
    if (!state.frame) state.frame = requestAnimationFrame(tick);
  }

  function head(x, y) {
    state.goalX = x;
    state.goalY = y;
    if (reduceMotion.matches) {
      // No easing loop: jump straight to the pose.
      state.x = x;
      state.y = y;
      write(card, x, y);
      return;
    }
    wake();
  }

  function sway(on) {
    if (reduceMotion.matches) {
      head(on ? STILL_POSE.x : 0, on ? STILL_POSE.y : 0);
      return;
    }
    state.swayFrom = on ? performance.now() : 0;
    if (!on) {
      state.goalX = 0;
      state.goalY = 0;
    }
    wake();
  }

  const focused = () => document.activeElement === card && card.matches(':focus-visible');

  function onPointer(event) {
    state.swayFrom = 0;
    if (reduceMotion.matches) {
      head(STILL_POSE.x, STILL_POSE.y); // one still pose instead of following the pointer
      return;
    }
    const rect = card.getBoundingClientRect();
    head(
      clamp(((event.clientX - rect.left) / rect.width) * 2 - 1),
      clamp(((event.clientY - rect.top) / rect.height) * 2 - 1),
    );
  }

  card.addEventListener('pointermove', onPointer);
  card.addEventListener('pointerdown', onPointer);
  for (const type of ['pointerleave', 'pointercancel']) {
    card.addEventListener(type, () => sway(focused()));
  }
  card.addEventListener('focus', () => { if (card.matches(':focus-visible')) sway(true); });
  card.addEventListener('blur', () => sway(false));
  // Demo only: the cards are links to nowhere.
  card.addEventListener('click', (event) => event.preventDefault());

  return { sway };
}

const cards = Array.from(document.querySelectorAll(SELECTOR));
const controls = new Map(cards.map((card) => [card, setup(card)]));

/* ---------- Demo intro ---------- */
const featured = document.querySelector(FEATURED_SELECTOR);
if (featured && controls.has(featured)) {
  controls.get(featured).sway(true);
  const endIntro = () => {
    window.removeEventListener('pointerdown', endIntro);
    window.removeEventListener('pointermove', endIntro);
    window.removeEventListener('keydown', endIntro);
    if (document.activeElement !== featured && !featured.matches(':hover')) controls.get(featured).sway(false);
  };
  window.addEventListener('pointerdown', endIntro);
  window.addEventListener('pointermove', endIntro);
  window.addEventListener('keydown', endIntro);
}
