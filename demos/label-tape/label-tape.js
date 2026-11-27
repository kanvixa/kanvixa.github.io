'use strict';

/* ---------- Options ---------- */
const DEFAULT_TEXT = (window.kxT || ((s) => s))('HANDLE WITH CARE');   // kxT: storefront translation, absent elsewhere
const MAX_CHARS = 18;     // also sets the input maxlength and the width of the tape window
const STEP_MS = 90;       // time per character cell
const UPPERCASE = true;
const AUTO_PRINT = true;  // print DEFAULT_TEXT on load
const SHELF_SIZE = 3;     // how many earlier labels stay on the shelf

const rig = document.getElementById('tape-rig');
const strip = document.getElementById('tape-strip');
const lcd = document.getElementById('tape-screen');
const form = document.getElementById('tape-form');
const input = document.getElementById('tape-input');
const statusEl = document.getElementById('tape-status');
const shelf = document.getElementById('tape-shelf');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let current = '';

function shelve(text) {
  const item = document.createElement('li');
  item.className = 'tape';
  item.textContent = text;
  shelf.prepend(item);
  while (shelf.children.length > SHELF_SIZE) shelf.lastElementChild.remove();
}

function announceDone() {
  statusEl.textContent = (window.KX_LANG === 'pt' ? 'Etiqueta impressa: ' : 'Label printed: ') + current;
}

// The whole cycle (feed, cut, settle) is CSS on `.rig.is-printing`.
// JS only sets the text, the cell count (--n) and restarts the animation.
function printLabel(raw) {
  let chars = Array.from(String(raw).trim()).slice(0, MAX_CHARS);
  if (!chars.length) return;
  let text = chars.join('');
  if (UPPERCASE) text = text.toUpperCase();

  if (current) shelve(current);
  current = text;
  strip.textContent = text;
  lcd.textContent = text;
  rig.style.setProperty('--n', Array.from(text).length + 2); // +2: one blank cell of margin on each end

  rig.classList.remove('is-printing');
  if (reducedMotion.matches) { announceDone(); return; }
  void rig.offsetWidth; // restart the CSS animations
  rig.classList.add('is-printing');
}

strip.addEventListener('animationend', (event) => {
  if (event.animationName === 'tape-settle') announceDone();
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  printLabel(input.value);
});

rig.style.setProperty('--step', STEP_MS + 'ms');
rig.style.setProperty('--max-cells', MAX_CHARS + 2);
input.maxLength = MAX_CHARS;
input.value = DEFAULT_TEXT;
if (AUTO_PRINT) printLabel(DEFAULT_TEXT);
