/* Preloader Vinyl: a record that spins faster as the progress grows, with a
   list of steps that light up one by one. At 100% ink spreads from the hole of
   the record over the whole screen, then the screen fades and shows the page.
   API: window.vinylLoader.start(), .progress(n) and .finish(). */

// ---- Options -------------------------------------------------------------
const MIN_RPM = 18;          // turns per minute at 0%
const MAX_RPM = 150;         // turns per minute at 100%
const AUTO = true;           // true = progress is simulated for DURATION; false = you call progress(n)
const DURATION = 2800;       // ms of the simulated load
const MAX_WAIT = 8000;       // ms; the preloader finishes on its own after this, whatever progress() said
const SMOOTHING = 0.1;       // 0 to 1 per frame, how quickly the record follows the real progress
const FLOOD_MS = 760;        // ms the ink takes to cover the screen; at least --vinyl-flood
const EXIT_MS = 500;         // ms until the preloader is removed; at least --vinyl-exit
const REDUCED_HOLD = 700;    // ms the finished record stays under reduced motion, before the fade
const STILL_ANGLE = 28;      // degrees; rotation of the record in a still copy
const AUTO_START = true;     // false = nothing shows until you call start()
// Steps: the <li> items of .vinyl__steps in the HTML; each lights at an equal share of the progress.
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-vinyl]');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0));

  // Writes one progress value (0 to 100) and one record angle into a preloader, live or still.
  function paint(host, value, degrees) {
    host.style.setProperty('--vinyl-progress', (value / 100).toFixed(3));
    host.style.setProperty('--vinyl-angle', degrees.toFixed(1) + 'deg');
    const steps = host.querySelectorAll('.vinyl__steps li');
    steps.forEach((step, i) => step.classList.toggle('is-on', value >= (i / steps.length) * 100 && value > 0));
    const num = host.querySelector('.vinyl__num');
    if (num) num.textContent = Math.round(value);
  }

  // Still copies for previews: same markup, frozen at the given progress.
  document.querySelectorAll('[data-vinyl-still]').forEach((host) => {
    host.innerHTML = root.innerHTML;
    paint(host, clamp(host.getAttribute('data-vinyl-still') || 50), STILL_ANGLE);
  });

  let target = 0, shown = 0, angle = 0, began = 0, last = 0, frame = 0, timer = 0, phase = 'idle';

  function set(value) {
    shown = value;
    paint(root, value, angle);
    root.setAttribute('aria-valuenow', Math.round(value));
  }

  function done() {
    root.hidden = true;
    phase = 'done';
    root.dispatchEvent(new CustomEvent('vinyl:done', { bubbles: true }));
  }

  function leave() {
    phase = 'leaving';
    root.classList.add('is-leaving');
    timer = setTimeout(done, EXIT_MS);
  }

  // The ink is a small circle in the middle of the record; scale it until it
  // reaches the farthest corner of the preloader.
  function flood() {
    phase = 'flooding';
    const ink = root.querySelector('.vinyl__ink');
    const box = root.getBoundingClientRect();
    const deck = root.querySelector('.vinyl__deck').getBoundingClientRect();
    const cx = deck.left + deck.width / 2 - box.left;
    const cy = deck.top + deck.height / 2 - box.top;
    const reach = Math.hypot(Math.max(cx, box.width - cx), Math.max(cy, box.height - cy));
    const radius = Math.max(1, ink.offsetWidth / 2);
    root.style.setProperty('--vinyl-ink-scale', (reach / radius * 1.05).toFixed(2));
    root.classList.add('is-flooding');
    timer = setTimeout(leave, FLOOD_MS);
  }

  function tick(now) {
    const elapsed = now - began;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    if (AUTO) target = Math.max(target, 100 * Math.min(1, elapsed / DURATION));
    if (elapsed > MAX_WAIT) target = 100;
    const value = target - shown < 0.4 ? target : shown + (target - shown) * SMOOTHING;
    angle = (angle + dt * 6 * (MIN_RPM + (MAX_RPM - MIN_RPM) * value / 100)) % 360;   // 1 rpm = 6 degrees per second
    set(value);
    if (value >= 100) return flood();
    frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    root.classList.remove('is-flooding', 'is-leaving');
    root.hidden = false;
    target = 0;
    angle = 0;
    began = last = performance.now();
    phase = 'loading';
    if (reduce.matches) {
      // Reduced motion: no spin and no flood. Show the finished record briefly, then fade out.
      angle = STILL_ANGLE;
      set(100);
      timer = setTimeout(leave, REDUCED_HOLD);
      return;
    }
    set(0);
    frame = requestAnimationFrame(tick);
  }

  window.vinylLoader = {
    start,
    progress(n) { if (phase === 'loading') target = Math.max(target, clamp(n)); },
    finish() { this.progress(100); },
  };

  document.querySelectorAll('[data-vinyl-replay]').forEach((button) => button.addEventListener('click', start));
  if (AUTO_START) start();
})();
