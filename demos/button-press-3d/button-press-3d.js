'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-key]';
const DOWN_CLASS = 'is-down';
const PRESS_KEYS = [' ', 'Enter'];   // keys that push the face down while held
const MIN_DOWN_MS = 90;              // a very quick tap still shows the full travel

// CSS :active covers the mouse. The script adds the same pressed look for touch and for the keyboard,
// keeps it on screen for at least MIN_DOWN_MS, and flips aria-pressed on toggle keys.
function bind(button) {
  let downAt = 0;
  let timer = 0;

  const press = () => {
    clearTimeout(timer);
    downAt = performance.now();
    button.classList.add(DOWN_CLASS);
  };
  const lift = () => {
    if (!button.classList.contains(DOWN_CLASS)) return;
    const wait = Math.max(0, MIN_DOWN_MS - (performance.now() - downAt));
    clearTimeout(timer);
    timer = setTimeout(() => button.classList.remove(DOWN_CLASS), wait);
  };

  button.addEventListener('pointerdown', (event) => { if (event.button === 0) press(); });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel', 'blur']) button.addEventListener(type, lift);
  button.addEventListener('keydown', (event) => { if (PRESS_KEYS.includes(event.key) && !event.repeat) press(); });
  button.addEventListener('keyup', (event) => { if (PRESS_KEYS.includes(event.key)) lift(); });

  if (button.hasAttribute('aria-pressed')) {
    button.addEventListener('click', () => {
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'));
    });
  }
}

document.querySelectorAll(SELECTOR).forEach(bind);
