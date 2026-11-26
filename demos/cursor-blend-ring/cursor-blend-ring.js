/* Cursor Blend Ring — plain JavaScript, no dependencies.
   A ring follows the pointer with a delay, grows over links and inverts what is under it (the blending is CSS).
   It runs only with a fine pointer and without reduced motion. The native cursor is never hidden. */
const RING_SELECTOR = '.cbr-ring';
const HOVER_SELECTOR = 'a, button, [data-cursor-grow]';   // elements the ring grows over
const FOLLOW_EASE = 0.16;        // share of the remaining distance covered per frame at 60 fps (1 = no delay)
const HOVER_SCALE = 2.4;         // ring size over a HOVER_SELECTOR element
const PRESS_SCALE = 0.8;         // ring size while the button is held down
const AUTOPILOT_DELAY_MS = 600;  // with no pointer on the page, the ring starts to wander after this
const AUTOPILOT_MS = 9000;       // and stops wandering after this; 0 turns the wander off

(() => {
  const ring = document.querySelector(RING_SELECTOR);
  if (!ring) return;
  const fine = matchMedia('(pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  let x = 0, y = 0, tx = 0, ty = 0, scale = 1, target = 1;
  let raf = 0, last = 0, placed = false, pressed = false, hovering = false;
  let autoStart = 0, autoTimer = 0, running = false;

  const setHover = (el) => {
    hovering = !!(el && el.closest && el.closest(HOVER_SELECTOR));
    ring.classList.toggle('is-hover', hovering);
  };
  const kick = () => { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function frame(now) {
    raf = 0;
    const k = 1 - Math.pow(1 - FOLLOW_EASE, Math.min(64, now - last) / 16.67);
    last = now;
    if (autoStart) {
      const t = (now - autoStart) / 1000;
      if (t * 1000 > AUTOPILOT_MS) autoStart = 0;            // the ring stays where the wander ended
      else {
        tx = innerWidth * (0.5 + 0.36 * Math.sin(t * 0.8));
        ty = innerHeight * (0.56 + 0.3 * Math.sin(t * 1.3 + 0.9));
        setHover(document.elementFromPoint(tx, ty));
      }
    }
    target = pressed ? PRESS_SCALE : hovering ? HOVER_SCALE : 1;
    x += (tx - x) * k; y += (ty - y) * k; scale += (target - scale) * k;
    ring.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`;
    const settled = Math.abs(tx - x) < 0.1 && Math.abs(ty - y) < 0.1 && Math.abs(target - scale) < 0.002;
    if (autoStart || !settled) kick();                       // the loop sleeps when there is nothing to move
  }

  function place(px, py) {
    tx = px; ty = py;
    if (!placed) { x = px; y = py; placed = true; }
    ring.classList.add('is-visible');
  }
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    autoStart = 0; clearTimeout(autoTimer);
    place(e.clientX, e.clientY);
    setHover(e.target);
    kick();
  };
  const onDown = () => { pressed = true; kick(); };
  const onUp = () => { pressed = false; kick(); };
  const onLeave = () => ring.classList.remove('is-visible');
  const onVisibility = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (autoStart) kick(); };

  function start() {
    if (running) return;
    running = true;
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerdown', onDown, { passive: true });
    addEventListener('pointerup', onUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    document.addEventListener('visibilitychange', onVisibility);
    if (AUTOPILOT_MS > 0) autoTimer = setTimeout(() => {
      autoStart = performance.now();
      place(innerWidth * 0.5, innerHeight * 0.56);
      kick();
    }, AUTOPILOT_DELAY_MS);
  }
  function stop() {
    if (!running) return;
    running = false;
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerdown', onDown);
    removeEventListener('pointerup', onUp);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
    clearTimeout(autoTimer); cancelAnimationFrame(raf);
    raf = 0; autoStart = 0; placed = false;
    ring.classList.remove('is-visible', 'is-hover');
  }
  const sync = () => (fine.matches && !reduced.matches ? start() : stop());
  fine.addEventListener('change', sync);
  reduced.addEventListener('change', sync);
  sync();
})();
