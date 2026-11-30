/* Hero Kinetic Type: three rows of type, each inside a color block. On every
   step the words roll to the next one, the blocks change color and width, and
   the rows slide to a new arrangement. */

// ---- Options -------------------------------------------------------------
// One list of words per row (the HTML must have the same number of rows).
// Step n shows word n of every list; lists may have different lengths.
const ROWS = [
  ['Design', 'Build', 'Launch', 'Scale'],
  ['bolder', 'faster', 'louder', 'smarter'],
  ['pages', 'brands', 'stories', 'products'],
];
// AI Library Hub storefront in Portuguese: Portuguese word order (verb, noun, adjective), words of similar length.
if (window.KX_LANG === 'pt') ROWS.splice(0, ROWS.length,
  ['Crie', 'Construa', 'Lance', 'Escale'],
  ['páginas', 'marcas', 'histórias', 'produtos'],
  ['ousadas', 'fortes', 'vibrantes', 'melhores']);
// Block color and text color, picked in turn.
const BLOCKS = [
  ['#7c3aed', '#ffffff'],
  ['#ff2d87', '#ffffff'],
  ['#ffd60a', '#0a0a12'],
  ['#22d3ee', '#0a0a12'],
  ['#ff7a1a', '#0a0a12'],
  ['#3b82f6', '#ffffff'],
  ['#2dd4a7', '#0a0a12'],
];
// Where each row sits on a step: 0 = left edge, 1 = right edge of the title.
const LAYOUTS = [
  [0, 0.55, 0.18],
  [0.4, 0, 1],
  [1, 0.3, 0],
  [0.12, 1, 0.5],
];
const TILTS = [0, -1.5, 1.5, 0, 1];   // degrees, picked in turn
const STEP_MS = 2300;                 // time one arrangement stays
const MOVE_MS = 700;                  // coupled with --kin-move in the CSS
const STAGGER_MS = 110;               // delay between one row and the next
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-kinetic-type]');
  const title = root && root.querySelector('.kin__title');
  if (!title) return;
  const blocks = Array.from(title.querySelectorAll('.kin__block'));
  if (blocks.length !== ROWS.length) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let step = 0, timer = 0, onScreen = true;

  const currentWord = (block) => block.querySelector('.kin__word:not(.is-out)');

  // Width of the block and its place inside the title, both from the current word.
  function place(block, row) {
    const word = currentWord(block);
    const padding = parseFloat(getComputedStyle(block).paddingLeft) || 0;
    const width = word.offsetWidth + padding * 2;
    const room = Math.max(0, title.clientWidth - width);
    block.style.width = width + 'px';
    block.style.setProperty('--tx', (room * LAYOUTS[step % LAYOUTS.length][row]).toFixed(1) + 'px');
  }

  function apply(block, row, animate) {
    const text = ROWS[row][step % ROWS[row].length];
    const colors = BLOCKS[(step + row * 2) % BLOCKS.length];
    const old = currentWord(block);
    if (old.textContent !== text) {
      const next = document.createElement('span');
      next.className = 'kin__word';
      next.textContent = text;
      block.appendChild(next);
      if (animate) {
        next.classList.add('is-in');
        old.classList.add('is-out');
        setTimeout(() => old.remove(), MOVE_MS);
      } else {
        old.remove();
      }
    }
    block.style.setProperty('--bg', colors[0]);
    block.style.setProperty('--fg', colors[1]);
    block.style.setProperty('--rot', TILTS[(step + row) % TILTS.length] + 'deg');
    place(block, row);
  }

  function show(animate) {
    blocks.forEach((block, row) => {
      if (animate) setTimeout(() => apply(block, row, true), row * STAGGER_MS);
      else apply(block, row, false);
    });
  }

  function next() {
    step += 1;
    show(true);
    timer = setTimeout(next, STEP_MS);
  }

  // The cycle runs only when the hero is on screen, the tab is visible and the
  // visitor has not asked for reduced motion. Otherwise the current step stays.
  function sync() {
    const should = onScreen && !document.hidden && !reduce.matches;
    clearTimeout(timer);
    timer = should ? setTimeout(next, STEP_MS) : 0;
  }

  root.setAttribute('data-kinetic-type', 'live');
  show(false);

  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(root);
  }
  const refit = () => blocks.forEach((block, row) => place(block, row));
  if ('ResizeObserver' in window) new ResizeObserver(refit).observe(title);
  else window.addEventListener('resize', refit);
  sync();
})();
