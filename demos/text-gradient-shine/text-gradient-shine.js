/* Text Gradient Shine: the effect is all CSS (see text-gradient-shine.css).
   This script only pauses the animation of every [data-gradient-shine] element
   while it is off screen, and can offset the elements so they do not move in step. */

// ---- Options -------------------------------------------------------------
const STAGGER = 0.35;           // seconds between the start of one element and the next; 0 = all in step
const ROOT_MARGIN = '80px';     // start a little before the element enters the screen
// Colors, angle, glint and speed are CSS variables at the top of the stylesheet.
// ---------------------------------------------------------------------------

(() => {
  const items = Array.from(document.querySelectorAll('[data-gradient-shine]'));
  if (!items.length) return;

  // A negative delay starts each element part-way through its loop.
  items.forEach((el, i) => { el.style.animationDelay = (-i * STAGGER).toFixed(2) + 's'; });

  if (!('IntersectionObserver' in window)) return;
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.toggleAttribute('data-paused', !entry.isIntersecting));
  }, { rootMargin: ROOT_MARGIN });
  items.forEach((el) => observer.observe(el));
})();
