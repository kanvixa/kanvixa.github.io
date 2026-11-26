/* Laptop Mockup — the laptop itself is CSS. This script only decides when the lid opens:
   it closes each laptop (.is-armed) and opens it (.is-open) when it enters the screen.
   Without this script, or with reduced motion, the laptops are simply open. */
const LAPTOP_SELECTOR = '.mlt';
const OPEN_AT = 0.4;             // share of the laptop that must be on screen before the lid opens (0..1)
const OPEN_DELAY_MS = 250;       // wait after it enters, so the movement is seen
const REPLAY = false;            // true: close again when it leaves the screen and reopen on return

(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const laptops = document.querySelectorAll(LAPTOP_SELECTOR);
  if (!laptops.length || reduced.matches || !('IntersectionObserver' in window)) return;

  const timers = new WeakMap();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const el = entry.target;
      clearTimeout(timers.get(el));
      if (entry.isIntersecting && entry.intersectionRatio >= OPEN_AT) {
        timers.set(el, setTimeout(() => el.classList.add('is-open'), OPEN_DELAY_MS));
        if (!REPLAY) io.unobserve(el);
      } else if (REPLAY && !entry.isIntersecting) {
        el.classList.remove('is-open');
      }
    });
  }, { threshold: [0, OPEN_AT] });

  laptops.forEach((el) => {
    el.classList.add('is-armed');
    io.observe(el);
  });
})();
