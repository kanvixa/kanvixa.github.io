'use strict';

/* ---------- Options ---------- */
const DECK_SELECTOR = '[data-deck]';
const CARD_SELECTOR = '.deck__card';
const LOOP = true;               // true: a dismissed card goes to the bottom of the stack; false: it is removed
const VISIBLE = 3;               // cards shown at once; the rest wait hidden underneath
const THRESHOLD_PX = 110;        // drag distance that dismisses the card
const FLICK_VELOCITY = 0.55;     // px per ms; a fast flick dismisses below the threshold
const DRAG_LIFT = 0.35;          // share of the vertical drag the card follows
const EXIT_MS = 320;             // keep equal to --exit-ms in the stylesheet
// The storefront can show this demo in Portuguese (window.KX_LANG and window.kxT, set by ../i18n.js). On its own the demo stays in English.
const PT = typeof window !== 'undefined' && window.KX_LANG === 'pt';
const LABELS = PT ? { keep: 'Guardado', skip: 'Pulado' } : { keep: 'Kept', skip: 'Skipped' };

// Demo only: the top card leans to the side on load to show that it can be dragged.
const INTRO_PEEK = { dx: 86, dy: -10, delayMs: 500, holdMs: 5000 };

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function setup(deck) {
  const stack = deck.querySelector('[data-deck-stack]');
  const all = Array.from(stack.querySelectorAll(CARD_SELECTOR));
  const status = deck.querySelector('[data-deck-status]');
  const countNode = deck.querySelector('[data-deck-count]');
  const empty = deck.querySelector('[data-deck-empty]');
  let order = all.slice();       // order[0] is the top card
  let counts = { keep: 0, skip: 0 };
  let drag = null;
  let busy = false;
  let introTimer = 0;

  const titleOf = (card) => (PT ? window.kxT(card.dataset.title || '') : card.dataset.title || '');
  if (PT && stack.hasAttribute('aria-roledescription')) stack.setAttribute('aria-roledescription', 'pilha de cards');

  function place(card, dx, dy) {
    card.style.setProperty('--dx', String(Math.round(dx)));
    card.style.setProperty('--dy', String(Math.round(dy)));
  }

  function layout() {
    order.forEach((card, index) => {
      card.style.setProperty('--i', String(Math.min(index, VISIBLE)));
      card.style.zIndex = String(order.length - index);
      card.classList.toggle('is-top', index === 0);
      card.classList.toggle('is-buried', index >= VISIBLE);
      // Only the top card is exposed to assistive technology.
      if (index === 0) card.removeAttribute('aria-hidden');
      else card.setAttribute('aria-hidden', 'true');
    });
    if (empty) empty.hidden = order.length > 0;
    if (countNode) {
      countNode.textContent = PT
        ? 'Guardei ' + counts.keep + ' · Pulei ' + counts.skip
        : LABELS.keep + ' ' + counts.keep + ' · ' + LABELS.skip + ' ' + counts.skip;
    }
  }

  function endIntro() {
    if (!introTimer) return;
    clearTimeout(introTimer);
    introTimer = 0;
    if (order[0] && !drag) place(order[0], 0, 0);
  }

  // direction: 1 = keep (right), -1 = skip (left)
  function dismiss(direction) {
    const card = order[0];
    if (!card || busy) return;
    endIntro();
    busy = true;
    const action = direction > 0 ? 'keep' : 'skip';
    counts[action] += 1;
    const dy = Number(card.style.getPropertyValue('--dy')) || 0;
    card.classList.remove('is-dragging');
    card.classList.add('is-leaving');
    place(card, direction * stack.offsetWidth * 1.5, dy);

    setTimeout(() => {
      order.shift();
      // Put the card back without animating its trip across the screen.
      card.classList.add('is-placing');
      card.classList.remove('is-leaving');
      place(card, 0, 0);
      if (LOOP) order.push(card);
      else card.hidden = true;
      layout();
      void card.offsetWidth;
      card.classList.remove('is-placing');
      busy = false;
      const next = order[0];
      if (status) {
        status.textContent = LABELS[action] + ': ' + titleOf(card) + '. ' +
          (next ? (PT ? 'Agora: ' : 'Now showing: ') + titleOf(next) + '.' : PT ? 'Não há mais cards.' : 'No cards left.');
      }
    }, reduceMotion.matches ? 0 : EXIT_MS);
  }

  function reset() {
    order = all.slice();
    counts = { keep: 0, skip: 0 };
    for (const card of all) {
      card.hidden = false;
      place(card, 0, 0);
    }
    layout();
    if (status) status.textContent = (PT ? 'Pilha restaurada. Agora: ' : 'Stack restored. Now showing: ') + titleOf(order[0]) + '.';
    stack.focus({ preventScroll: true });
  }

  /* ---------- Drag with mouse, pen or touch ---------- */
  stack.addEventListener('pointerdown', (event) => {
    const card = order[0];
    if (busy || drag || event.button > 0 || !card || !card.contains(event.target)) return;
    endIntro();
    drag = { id: event.pointerId, card, startX: event.clientX, startY: event.clientY, dx: 0, lastX: event.clientX, lastT: event.timeStamp, velocity: 0 };
    card.setPointerCapture(event.pointerId);
    card.classList.add('is-dragging');
  });

  stack.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const elapsed = event.timeStamp - drag.lastT;
    if (elapsed > 0) drag.velocity = (event.clientX - drag.lastX) / elapsed;
    drag.lastX = event.clientX;
    drag.lastT = event.timeStamp;
    drag.dx = event.clientX - drag.startX;
    place(drag.card, drag.dx, (event.clientY - drag.startY) * DRAG_LIFT);
  });

  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const { card, dx, velocity } = drag;
    drag = null;
    card.classList.remove('is-dragging');
    const cancelled = event.type === 'pointercancel';
    const flicked = Math.abs(velocity) > FLICK_VELOCITY && Math.sign(velocity) === Math.sign(dx) && Math.abs(dx) > 20;
    if (!cancelled && (Math.abs(dx) > THRESHOLD_PX || flicked)) dismiss(dx > 0 ? 1 : -1);
    else place(card, 0, 0); // springs back through the CSS transition
  }
  stack.addEventListener('pointerup', endDrag);
  stack.addEventListener('pointercancel', endDrag);

  /* ---------- Keyboard and buttons ---------- */
  stack.addEventListener('keydown', (event) => {
    if (event.target !== stack) return;
    if (event.key === 'ArrowRight') dismiss(1);
    else if (event.key === 'ArrowLeft') dismiss(-1);
    else return;
    event.preventDefault();
  });
  const on = (selector, handler) => {
    const node = deck.querySelector(selector);
    if (node) node.addEventListener('click', handler);
  };
  on('[data-deck-keep]', () => dismiss(1));
  on('[data-deck-skip]', () => dismiss(-1));
  on('[data-deck-reset]', reset);

  layout();

  if (!reduceMotion.matches && INTRO_PEEK.holdMs > 0) {
    introTimer = setTimeout(() => {
      if (drag || busy || !order[0]) return;
      place(order[0], INTRO_PEEK.dx, INTRO_PEEK.dy);
      introTimer = setTimeout(endIntro, INTRO_PEEK.holdMs);
    }, INTRO_PEEK.delayMs);
  }

  return { dismiss, reset };
}

if (typeof document !== 'undefined') {
  window.cardDecks = Array.from(document.querySelectorAll(DECK_SELECTOR), setup);
}
