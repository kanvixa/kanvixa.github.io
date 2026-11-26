/* Preloader Orbit Dots: colored dots circle the center; the more progress, the
   tighter and faster the orbit, until they meet and become a logo ring.
   API: window.orbitDots.start(), .progress(n) and .finish(). */

// ---- Options -------------------------------------------------------------
const COLORS = ['#7c3aed', '#ff2d87', '#ff7a1a', '#ffd60a', '#2dd4a7', '#22d3ee'];  // one dot per color
const ORBIT = 0.38;          // radius of the orbit at 0%, as a share of the stage (--od-size)
const TURNS = 0.35;          // turns per second at 0%
const TURNS_FULL = 1.1;      // turns per second near 100%
const WOBBLE = 0.06;         // how much each dot breathes in and out of the orbit
const AUTO = true;           // true = progress is simulated for DURATION; false = you call progress(n)
const DURATION = 2600;       // ms of the simulated load
const MAX_WAIT = 8000;       // ms; the preloader finishes on its own after this, whatever progress() said
const SMOOTHING = 0.1;       // 0 to 1 per frame, how quickly the dots follow the real progress
const MERGE_MS = 750;        // ms the logo ring stays before the exit; at least --od-merge
const EXIT_MS = 600;         // ms until the preloader is removed; at least --od-exit
const REDUCED_HOLD = 700;    // ms the logo stays under reduced motion, before the fade
const STILL_TIME = 0.6;      // seconds; the moment frozen in a still copy
const AUTO_START = true;     // false = nothing shows until you call start()
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-orbit-dots]');
  if (!root) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n) => Math.max(0, Math.min(100, Number(n) || 0));
  const TAU = Math.PI * 2;
  // Share of the stage taken by one dot, read from --od-dot (for example "15%").
  const dotShare = (parseFloat(getComputedStyle(root).getPropertyValue('--od-dot')) || 15) / 100;

  function build(host) {
    const holder = host.querySelector('.od__dots');
    holder.textContent = '';
    return COLORS.map((color) => {
      const dot = document.createElement('i');
      dot.className = 'od__dot';
      dot.style.background = color;
      holder.appendChild(dot);
      return dot;
    });
  }

  // Places the dots for one progress value (0 to 100) and one orbit angle (in turns).
  function paint(host, dots, value, turns, seconds) {
    const p = value / 100;
    const pull = p * p * (3 - 2 * p);             // slow start, slow arrival
    dots.forEach((dot, i) => {
      const angle = (turns + i / dots.length) * TAU;
      const radius = ORBIT * (1 - pull) * (1 + WOBBLE * Math.sin(seconds * 2.2 + i * 1.9));
      // translate() percentages refer to the dot itself, so divide by its share of the stage.
      const x = Math.cos(angle) * radius / dotShare * 100;
      const y = Math.sin(angle) * radius / dotShare * 100;
      dot.style.transform = 'translate(' + x.toFixed(1) + '%,' + y.toFixed(1) + '%) scale(' + (1 + 0.35 * pull).toFixed(3) + ')';
    });
    const num = host.querySelector('.od__num');
    if (num) num.textContent = Math.round(value);
  }

  // Still copies for previews: same markup, frozen at the given progress.
  document.querySelectorAll('[data-orbit-dots-still]').forEach((host) => {
    host.innerHTML = root.innerHTML;
    host.querySelector('.od__defs').remove();     // the filter of the live preloader serves both
    const value = clamp(host.getAttribute('data-orbit-dots-still') || 50);
    paint(host, build(host), value, STILL_TIME * TURNS, STILL_TIME);
  });

  const dots = build(root);
  let target = 0, shown = 0, turns = 0, began = 0, last = 0, frame = 0, timer = 0, phase = 'idle';

  function set(value, seconds) {
    shown = value;
    paint(root, dots, value, turns, seconds);
    root.setAttribute('aria-valuenow', Math.round(value));
  }

  function done() {
    root.hidden = true;
    phase = 'done';
    root.dispatchEvent(new CustomEvent('orbit-dots:done', { bubbles: true }));
  }

  // The dots have met: show the logo ring, hold it, then fade the preloader out.
  function merge(hold) {
    phase = 'merged';
    root.classList.add('is-merged');
    timer = setTimeout(() => {
      phase = 'leaving';
      root.classList.add('is-leaving');
      timer = setTimeout(done, EXIT_MS);
    }, hold);
  }

  function tick(now) {
    const elapsed = now - began;
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    if (AUTO) target = Math.max(target, 100 * Math.min(1, elapsed / DURATION));
    if (elapsed > MAX_WAIT) target = 100;
    const value = target - shown < 0.4 ? target : shown + (target - shown) * SMOOTHING;
    turns += dt * (TURNS + (TURNS_FULL - TURNS) * value / 100);
    set(value, elapsed / 1000);
    if (value >= 100) return merge(MERGE_MS);
    frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    root.classList.remove('is-merged', 'is-leaving');
    root.hidden = false;
    target = 0;
    turns = 0;
    began = last = performance.now();
    phase = 'loading';
    if (reduce.matches) {
      // Reduced motion: no orbit. Show the logo ring briefly, then fade out.
      set(100, 0);
      merge(REDUCED_HOLD);
      return;
    }
    set(0, 0);
    frame = requestAnimationFrame(tick);
  }

  window.orbitDots = {
    start,
    progress(n) { if (phase === 'loading') target = Math.max(target, clamp(n)); },
    finish() { this.progress(100); },
  };

  document.querySelectorAll('[data-orbit-dots-replay]').forEach((button) => button.addEventListener('click', start));
  if (AUTO_START) start();
})();
