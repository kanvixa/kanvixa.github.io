'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-flip]';                 // data-flipped="true|false", optional data-axis="x"
const TOGGLE_SELECTOR = '[data-flip-toggle]';   // one button on each side
const FRONT_SELECTOR = '.flip__face--front';
const BACK_SELECTOR = '.flip__face--back';
const FLIP_ON_CARD_CLICK = true;                // a click anywhere on the card turns it, except on links and controls
const INTERACTIVE = 'a, button, input, select, textarea, label, [data-flip-ignore]';

function isFlipped(card) {
  return card.dataset.flipped === 'true';
}

// Turns the card. The side facing away becomes inert, so it cannot be focused or read while hidden.
// With moveFocus, focus lands on the toggle of the side that is now visible.
function setFlipped(card, flipped, moveFocus) {
  const front = card.querySelector(FRONT_SELECTOR);
  const back = card.querySelector(BACK_SELECTOR);
  card.dataset.flipped = String(flipped);
  front.toggleAttribute('inert', flipped);
  back.toggleAttribute('inert', !flipped);
  if (!moveFocus) return;
  const target = (flipped ? back : front).querySelector(TOGGLE_SELECTOR);
  if (!target) return;
  // The stylesheet keeps the incoming side visibility:hidden until the turn is half done, and a hidden element
  // cannot take focus. Make it visible at once for the focus call (its back face is still not painted), then
  // hand control back to the stylesheet on the next frame.
  const face = flipped ? back : front;
  face.style.transition = 'none';
  face.style.visibility = 'visible';
  target.focus({ preventScroll: true });
  requestAnimationFrame(() => {
    face.style.transition = '';
    face.style.visibility = '';
  });
}

function bind(card) {
  setFlipped(card, isFlipped(card), false); // sync inert with the markup

  card.addEventListener('click', (event) => {
    const toggle = event.target.closest(TOGGLE_SELECTOR);
    if (toggle && card.contains(toggle)) {
      setFlipped(card, !isFlipped(card), true);
      return;
    }
    if (!FLIP_ON_CARD_CLICK || event.target.closest(INTERACTIVE)) return;
    // A pointer click on the card body turns it and moves focus only if focus was inside the side that hides.
    setFlipped(card, !isFlipped(card), card.contains(document.activeElement));
  });

  card.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !isFlipped(card)) return;
    setFlipped(card, false, true);
  });

  // Demo only: the call-to-action links go nowhere.
  card.addEventListener('click', (event) => {
    if (event.target.closest('a[href^="#"]')) event.preventDefault();
  });
}

if (typeof document !== 'undefined') {
  document.querySelectorAll(SELECTOR).forEach(bind);
  window.flipCard = { setFlipped, isFlipped };
}
