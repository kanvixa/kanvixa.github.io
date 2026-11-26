/* Preloader Counter Curtain: a giant counter runs from 0 to 100, then three
   color curtains lift one after the other and reveal the page.
   API: window.counterCurtain.start(), .progress(n) and .finish(). */

// ---- Options -------------------------------------------------------------
const AUTO = true;           // true = the counter runs by itself for DURATION; false = you call progress(n)
const DURATION = 2400;       // ms from 0 to 100 when AUTO is true
const MAX_WAIT = 8000;       // ms; the preloader finishes on its own after this, whatever progress() said
const SMOOTHING = 0.14;      // 0 to 1 per frame, how quickly the number follows the real progress
const EXIT_MS = 1150;        // ms until the preloader is removed; at least --cc-exit + 2 x --cc-gap
const REDUCED_HOLD = 700;    // ms the final number stays under reduced motion, before the fade
const AUTO_START = true;     // false = nothing shows until you call start()
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-counter-curtain]');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0));
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

  // Writes one progress value (0 to 100) into a preloader, live or still.
  function paint(host, value) {
    const num = host.querySelector('.cc__num');
    if (num) num.textContent = Math.round(value);
    host.style.setProperty('--cc-progress', (value / 100).toFixed(3));
  }

  // Still copies for previews: same markup, frozen at the given number.
  document.querySelectorAll('[data-counter-curtain-still]').forEach((host) => {
    host.innerHTML = root.innerHTML;
    paint(host, clamp(host.getAttribute('data-counter-curtain-still') || 50));
  });

  let target = 0, shown = 0, began = 0, frame = 0, timer = 0, phase = 'idle';

  function set(value) {
    shown = value;
    paint(root, value);
    root.setAttribute('aria-valuenow', Math.round(value));
  }

  function leave() {
    phase = 'leaving';
    root.classList.add('is-leaving');
    timer = setTimeout(() => {
      root.hidden = true;
      phase = 'done';
      root.dispatchEvent(new CustomEvent('counter-curtain:done', { bubbles: true }));
    }, EXIT_MS);
  }

  function tick(now) {
    const elapsed = now - began;
    if (AUTO) target = Math.max(target, 100 * ease(Math.min(1, elapsed / DURATION)));
    if (elapsed > MAX_WAIT) target = 100;
    const value = target - shown < 0.4 ? target : shown + (target - shown) * SMOOTHING;
    set(value);
    if (value >= 100) return leave();
    frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    root.classList.remove('is-leaving');
    root.hidden = false;
    target = 0;
    began = performance.now();
    phase = 'loading';
    if (reduce.matches) {
      // Reduced motion: no counting. Show the final number briefly, then fade out.
      set(100);
      timer = setTimeout(leave, REDUCED_HOLD);
      return;
    }
    set(0);
    frame = requestAnimationFrame(tick);
  }

  window.counterCurtain = {
    start,
    progress(n) { if (phase === 'loading') target = Math.max(target, clamp(n)); },
    finish() { this.progress(100); },
  };

  document.querySelectorAll('[data-counter-curtain-replay]').forEach((button) => button.addEventListener('click', start));
  if (AUTO_START) start();
})();
