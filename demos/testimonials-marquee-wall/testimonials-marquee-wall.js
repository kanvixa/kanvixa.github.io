/* Testimonials Marquee Wall — the movement is a CSS animation. This script does three small things:
   copies the cards of each column once (so the loop has no seam), wires the pause button,
   and pauses the wall while it is off screen. Without it the wall is a static grid of every card. */
const ROOT_SELECTOR = '.tmw';
const COLUMN_SELECTOR = '.tmw-col';
const PAUSE_LABELS = { running: 'Pause motion', paused: 'Play motion' };
const START_PAUSED = false;      // true: the wall waits for the visitor to press play

(() => {
  const root = document.querySelector(ROOT_SELECTOR);
  if (!root) return;
  const wall = root.querySelector('.tmw-wall'), button = root.querySelector('.tmw-pause');

  /* AI Library Hub storefront in Portuguese: the brand opens the sentence ("Com a Yondrel, o time entrega mais rápido."). */
  if (window.KX_LANG === 'pt') {
    const title = root.querySelector('h1'), brand = title && title.querySelector('span');
    if (brand) title.prepend(brand, ' ');
  }

  /* The copies are for the eye only: hidden from assistive technology and removed from layout with reduced motion (CSS). */
  root.querySelectorAll(COLUMN_SELECTOR).forEach((col) => {
    [...col.children].forEach((card) => {
      const copy = card.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      col.appendChild(copy);
    });
  });
  root.classList.add('is-ready');

  function setPaused(paused) {
    root.classList.toggle('is-paused', paused);
    if (!button) return;
    button.setAttribute('aria-pressed', String(paused));
    const label = paused ? PAUSE_LABELS.paused : PAUSE_LABELS.running;
    button.textContent = window.kxT ? window.kxT(label) : label;   // kxT: AI Library Hub storefront language, absent elsewhere
  }
  if (button) {
    button.hidden = false;
    button.addEventListener('click', () => setPaused(!root.classList.contains('is-paused')));
  }
  setPaused(START_PAUSED);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => root.classList.toggle('is-offscreen', !entry.isIntersecting)).observe(wall);
  }
})();
