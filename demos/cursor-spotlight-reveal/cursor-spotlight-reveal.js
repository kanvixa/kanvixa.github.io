/* Cursor Spotlight Reveal — plain JavaScript, no dependencies.
   The content is always there in full color. A veil (CSS backdrop-filter + mask) drains the color outside a circle;
   this script only moves the circle: with the mouse, with a tap or drag on touch screens, and with keyboard focus.
   With reduced motion the veil stays off and the page is shown in full color. The native cursor is never hidden. */
const STAGE_SELECTOR = '.csr-stage';
const TOGGLE_SELECTOR = '.csr-toggle';   // optional button that shows everything (aria-pressed)
const FOLLOW_EASE = 0.2;         // share of the remaining distance covered per frame at 60 fps (1 = no delay)
const FOLLOW_FOCUS = true;       // move the light to the element that receives keyboard focus
const AUTOPILOT_DELAY_MS = 500;  // with no pointer on the stage, the light starts to wander after this
const AUTOPILOT_MS = 10000;      // and stops after this; 0 turns the wander off

(() => {
  const stage = document.querySelector(STAGE_SELECTOR);
  if (!stage) return;
  const toggle = stage.querySelector(TOGGLE_SELECTOR);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let x = 0, y = 0, tx = 0, ty = 0;
  let raf = 0, last = 0, placed = false, visible = true, revealAll = false;
  let autoStart = 0, autoTimer = 0, running = false;

  const kick = () => { if (running && visible && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function frame(now) {
    raf = 0;
    const k = 1 - Math.pow(1 - FOLLOW_EASE, Math.min(64, now - last) / 16.67);
    last = now;
    if (autoStart) {
      const t = (now - autoStart) / 1000;
      if (t * 1000 > AUTOPILOT_MS) autoStart = 0;            // the light stays where the wander ended
      else {
        tx = stage.clientWidth * (0.5 + 0.34 * Math.sin(t * 0.7));
        ty = Math.min(stage.clientHeight, innerHeight) * (0.5 + 0.28 * Math.sin(t * 1.1 + 1.2));
      }
    }
    x += (tx - x) * k; y += (ty - y) * k;
    stage.style.setProperty('--csr-x', x.toFixed(1) + 'px');
    stage.style.setProperty('--csr-y', y.toFixed(1) + 'px');
    if (autoStart || Math.abs(tx - x) > 0.2 || Math.abs(ty - y) > 0.2) kick();   // sleeps when the light has arrived
  }

  function aim(px, py) {           // px, py are stage coordinates
    autoStart = 0; clearTimeout(autoTimer);
    tx = px; ty = py;
    if (!placed) { x = px; y = py; placed = true; }
    kick();
  }
  const onPointer = (e) => {
    const r = stage.getBoundingClientRect();
    aim(e.clientX - r.left, e.clientY - r.top);
  };
  const onFocus = (e) => {
    if (!FOLLOW_FOCUS || !e.target.matches(':focus-visible')) return;
    const r = stage.getBoundingClientRect(), f = e.target.getBoundingClientRect();
    aim(f.left + f.width / 2 - r.left, f.top + f.height / 2 - r.top);
  };
  const onVisibility = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else kick(); };

  /* The loop also pauses while the stage is scrolled out of view. */
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) kick(); else { cancelAnimationFrame(raf); raf = 0; }
  }) : null;

  function start() {
    if (running) return;
    running = true;
    stage.classList.add('is-spot');
    stage.addEventListener('pointermove', onPointer, { passive: true });
    stage.addEventListener('pointerdown', onPointer, { passive: true });
    stage.addEventListener('focusin', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    if (io) io.observe(stage);
    if (AUTOPILOT_MS > 0 && !placed) autoTimer = setTimeout(() => {
      x = tx = stage.clientWidth / 2; y = ty = Math.min(stage.clientHeight, innerHeight) / 2;
      placed = true; autoStart = performance.now();
      kick();
    }, AUTOPILOT_DELAY_MS);
  }
  function stop() {
    if (!running) return;
    running = false;
    stage.classList.remove('is-spot');
    stage.removeEventListener('pointermove', onPointer);
    stage.removeEventListener('pointerdown', onPointer);
    stage.removeEventListener('focusin', onFocus);
    document.removeEventListener('visibilitychange', onVisibility);
    if (io) io.disconnect();
    clearTimeout(autoTimer); cancelAnimationFrame(raf);
    raf = 0; autoStart = 0;
  }
  const sync = () => {
    if (toggle) toggle.hidden = reduced.matches;             // nothing to reveal when the veil is off
    if (reduced.matches || revealAll) stop(); else start();
  };
  if (toggle) toggle.addEventListener('click', () => {
    revealAll = !revealAll;
    toggle.setAttribute('aria-pressed', String(revealAll));
    sync();
  });
  reduced.addEventListener('change', sync);
  sync();
})();
