/* Hero Image Tube: panels painted on 2D canvases, placed on a CSS 3D cylinder
   that turns on its own, with the page scroll and with the pointer. */

// ---- Options -------------------------------------------------------------
const PANELS = 14;            // panels on the ring; coupled with --tube-panel-w in the CSS
const PALETTE = ['#7c3aed', '#ff2d87', '#ff7a1a', '#ffd60a', '#22d3ee', '#2dd4a7', '#3b82f6'];
const INK = '#0a0a12';        // dark color used inside the panel art
const PANEL_PIXELS = 320;     // canvas width of one panel, in pixels
const AUTO_SPEED = 7;         // degrees per second with no input; 0 = only scroll and pointer
const SCROLL_TURN = 0.3;      // degrees per pixel of page scroll
const POINTER_TURN = 24;      // degrees added when the pointer is at the left or right edge
const POINTER_TILT = 5;       // degrees of tilt added at the top or bottom edge
const TILT = -18;             // resting tilt of the ring; negative brings the front edge down
const START_ANGLE = 12;       // degrees; the first frame, and the still frame under reduced motion
const EASING = 0.08;          // 0 to 1, how quickly the ring follows scroll and pointer
const BACK_OPACITY = 0.34;    // opacity of the panel farthest from the viewer
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-image-tube]');
  const ring = root && root.querySelector('.tube__ring');
  if (!ring) return;

  const STEP = 360 / PANELS;
  const RAD = Math.PI / 180;

  // One abstract picture per panel: a two-color gradient plus one of five motifs.
  function paint(canvas, i) {
    const c = canvas.getContext('2d');
    if (!c) return;
    const w = canvas.width, h = canvas.height;
    const a = PALETTE[i % PALETTE.length];
    let b = PALETTE[(i * 3 + 2) % PALETTE.length];
    if (b === a) b = PALETTE[(i + 1) % PALETTE.length];
    const fill = c.createLinearGradient(0, 0, w, h);
    fill.addColorStop(0, a);
    fill.addColorStop(1, b);
    c.fillStyle = fill;
    c.fillRect(0, 0, w, h);

    const motif = i % 5;
    c.fillStyle = INK;
    c.strokeStyle = INK;
    if (motif === 0) {                       // sun
      c.fillStyle = '#ffffff';
      c.beginPath(); c.arc(w * 0.5, h * 0.46, w * 0.27, 0, Math.PI * 2); c.fill();
    } else if (motif === 1) {                // diagonal stripes
      c.lineWidth = w * 0.07;
      for (let x = -h; x < w; x += w * 0.2) { c.beginPath(); c.moveTo(x, h); c.lineTo(x + h, 0); c.stroke(); }
    } else if (motif === 2) {                // dot grid
      for (let y = 1; y <= 4; y++) for (let x = 1; x <= 4; x++) {
        c.beginPath(); c.arc(w * x / 5, h * 0.12 + h * 0.76 * (y - 0.5) / 4, w * 0.055, 0, Math.PI * 2); c.fill();
      }
    } else if (motif === 3) {                // rings from a corner
      c.lineWidth = w * 0.06;
      c.strokeStyle = '#ffffff';
      for (let r = 1; r <= 4; r++) { c.beginPath(); c.arc(0, h, w * 0.23 * r, 0, Math.PI * 2); c.stroke(); }
    } else {                                 // half disc on a bar
      c.beginPath(); c.arc(w * 0.5, h * 0.62, w * 0.32, Math.PI, 0); c.fill();
      c.fillRect(w * 0.12, h * 0.66, w * 0.76, h * 0.08);
    }
    // Frame number, like a contact sheet.
    c.fillStyle = motif === 1 || motif === 2 ? '#ffffff' : INK;
    c.font = '700 ' + Math.round(w * 0.075) + 'px ui-sans-serif, system-ui, sans-serif';
    c.fillText((window.KX_LANG === 'pt' ? 'Nº ' : 'No. ') + String(i + 1).padStart(2, '0'), w * 0.07, h * 0.12);
  }

  const panels = [];
  for (let i = 0; i < PANELS; i++) {
    const canvas = document.createElement('canvas');
    canvas.className = 'tube__panel';
    canvas.width = PANEL_PIXELS;
    canvas.height = Math.round(PANEL_PIXELS * 1.08);
    canvas.style.transform = 'rotateY(' + (i * STEP) + 'deg) translateZ(var(--tube-radius))';
    paint(canvas, i);
    ring.appendChild(canvas);
    panels.push(canvas);
  }

  let spin = 0, last = 0, frame = 0;
  let running = false, onScreen = true;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  let scroll = 0;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function render() {
    const angle = START_ANGLE + spin + scroll * SCROLL_TURN + pointer.x * POINTER_TURN;
    ring.style.transform = 'rotateX(' + (TILT + pointer.y * POINTER_TILT).toFixed(2) + 'deg) rotateY(' + angle.toFixed(2) + 'deg)';
    // Panels fade as they travel to the back of the tube.
    for (let i = 0; i < PANELS; i++) {
      const depth = (Math.cos((i * STEP + angle) * RAD) + 1) / 2; // 1 = front, 0 = back
      panels[i].style.opacity = (BACK_OPACITY + (1 - BACK_OPACITY) * depth).toFixed(3);
    }
  }

  function tick(now) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    spin += AUTO_SPEED * dt;
    pointer.x += (pointer.tx - pointer.x) * EASING;
    pointer.y += (pointer.ty - pointer.y) * EASING;
    scroll += ((window.scrollY || 0) - scroll) * EASING;
    render();
    frame = requestAnimationFrame(tick);
  }

  // The loop runs only when the hero is on screen, the tab is visible and the
  // visitor has not asked for reduced motion. Otherwise one still frame stays.
  function sync() {
    const should = onScreen && !document.hidden && !reduce.matches;
    if (should && !running) {
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(frame);
    }
    if (reduce.matches) {
      spin = 0; scroll = 0; pointer.x = pointer.y = pointer.tx = pointer.ty = 0;
      render();
    }
  }

  root.addEventListener('pointermove', (event) => {
    const box = root.getBoundingClientRect();
    pointer.tx = ((event.clientX - box.left) / box.width - 0.5) * 2;
    pointer.ty = ((event.clientY - box.top) / box.height - 0.5) * 2;
  });
  root.addEventListener('pointerleave', () => { pointer.tx = 0; pointer.ty = 0; });
  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(root);
  }

  render();
  sync();
})();
