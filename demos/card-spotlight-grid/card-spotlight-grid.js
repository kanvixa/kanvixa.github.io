'use strict';

/* ---------- Options ---------- */
const GRID_SELECTOR = '[data-spotlight]';
const CARD_SELECTOR = '.spot';
const IDLE_DRIFT = true;      // the light wanders over the grid until the visitor interacts
const DRIFT_MS = 9000;        // one lap of the idle drift
const STILL_POINT = { x: 0.36, y: 0.4 };  // where the light parks when motion is reduced (share of the grid)

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setup(grid) {
  const cards = Array.from(grid.querySelectorAll(CARD_SELECTOR));
  let hovering = false;
  let pending = null;   // latest pointer position waiting for the next frame
  let frame = 0;
  let drift = 0;

  // Every card receives the light position in its own coordinates, so borders of neighbors light up too.
  function light(clientX, clientY) {
    for (const card of cards) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--x', (clientX - rect.left).toFixed(1) + 'px');
      card.style.setProperty('--y', (clientY - rect.top).toFixed(1) + 'px');
    }
    grid.style.setProperty('--lit', '1');
  }

  function dim() {
    grid.style.setProperty('--lit', '0');
  }

  function lightCard(card) {
    const rect = card.getBoundingClientRect();
    light(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  function lightGridPoint(x, y) {
    const rect = grid.getBoundingClientRect();
    light(rect.left + rect.width * x, rect.top + rect.height * y);
  }

  function stopDrift() {
    if (!drift) return;
    cancelAnimationFrame(drift);
    drift = 0;
  }

  function startDrift() {
    if (reduceMotion.matches) {
      lightGridPoint(STILL_POINT.x, STILL_POINT.y);
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const t = ((now - start) / DRIFT_MS) * Math.PI * 2;
      lightGridPoint(0.5 + Math.sin(t + 5.6) * 0.36, 0.5 + Math.sin(t * 2 + 5.2) * 0.3);
      drift = requestAnimationFrame(step);
    };
    drift = requestAnimationFrame(step);
  }

  function onPointer(event) {
    stopDrift();
    hovering = true;
    pending = event;
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (hovering && pending) light(pending.clientX, pending.clientY);
    });
  }

  grid.addEventListener('pointermove', onPointer);
  grid.addEventListener('pointerdown', onPointer);
  grid.addEventListener('pointerleave', () => {
    hovering = false;
    const focused = grid.querySelector(CARD_SELECTOR + ':focus-visible');
    if (focused) lightCard(focused);
    else dim();
  });

  // Keyboard equivalent: the light jumps to the center of the focused card.
  grid.addEventListener('focusin', (event) => {
    const card = event.target.closest(CARD_SELECTOR);
    if (!card || !card.matches(':focus-visible')) return;
    stopDrift();
    lightCard(card);
  });
  grid.addEventListener('focusout', (event) => {
    if (!hovering && !grid.contains(event.relatedTarget)) dim();
  });

  // Demo only: the cards are links to nowhere.
  grid.addEventListener('click', (event) => {
    if (event.target.closest(CARD_SELECTOR)) event.preventDefault();
  });

  if (IDLE_DRIFT) startDrift();
}

document.querySelectorAll(GRID_SELECTOR).forEach(setup);
