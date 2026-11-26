/* Dot Wave: a grid of dots on a 2D canvas. Two crossing waves move the dots;
   the pointer pushes them apart and a press sends out a ripple. */

// ---- Options -------------------------------------------------------------
const COLORS = { background: '#0b0c0a', dot: '#f1f3ec', accent: '#c8f060' };
const SPACING = 26;           // px between dots (density)
const DOT_RADIUS = 1.3;       // px, base radius
const WAVE_SPEED = 0.9;       // 0 = frozen, 2 = fast
const WAVE_AMPLITUDE = 8;     // px a dot travels up and down
const WAVE_LENGTH = 340;      // px between wave crests
const POINTER_RADIUS = 190;   // px reach of the pointer
const POINTER_PUSH = 22;      // px a dot is pushed away at the center
const RIPPLE_SPEED = 420;     // px per second
const RIPPLE_WIDTH = 46;      // px thickness of the ripple ring
const RIPPLE_SECONDS = 1.6;   // lifetime of one ripple
const MAX_RIPPLES = 4;
const IDLE_ORBIT = true;      // with no pointer on the block, a soft highlight wanders on its own
const IDLE_POWER = 0.75;      // strength of that highlight, 0 to 1
const MAX_DPR = 2;            // cap on device pixel ratio
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-dot-wave]');
  const canvas = root && root.querySelector('canvas');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;

  const toRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const DOT = toRgb(COLORS.dot);
  const ACCENT = toRgb(COLORS.accent);
  const mix = (t) => {
    const k = Math.min(1, t * 1.4);
    return `rgb(${Math.round(DOT[0] + (ACCENT[0] - DOT[0]) * k)},${Math.round(DOT[1] + (ACCENT[1] - DOT[1]) * k)},${Math.round(DOT[2] + (ACCENT[2] - DOT[2]) * k)})`;
  };
  root.style.setProperty('--dots-bg', COLORS.background);
  root.style.setProperty('--dots-text', COLORS.dot);
  root.style.setProperty('--dots-accent', COLORS.accent);

  let width = 0, height = 0, dpr = 1;
  let time = 0, last = 0, frame = 0;
  let running = false, onScreen = true;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, power: 0, target: 0, active: false };
  const ripples = [];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Where the highlight goes when nobody is pointing at the block.
  function idle() {
    pointer.tx = width * (0.7 + 0.16 * Math.cos(time * 0.23));
    pointer.ty = height * (0.4 + 0.2 * Math.sin(time * 0.31));
    pointer.target = IDLE_ORBIT ? IDLE_POWER : 0;
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    const cols = Math.ceil(width / SPACING) + 1;
    const rows = Math.ceil(height / SPACING) + 1;
    const left = (width - (cols - 1) * SPACING) / 2;
    const top = (height - (rows - 1) * SPACING) / 2;
    const k = (Math.PI * 2) / WAVE_LENGTH;
    const reach2 = POINTER_RADIUS * POINTER_RADIUS;
    const base = `rgb(${DOT[0]},${DOT[1]},${DOT[2]})`;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let x = left + c * SPACING;
        let y = top + r * SPACING;
        const wave = 0.6 * Math.sin((x * 0.8 + y * 0.6) * k - time) + 0.4 * Math.sin((y - x * 0.35) * k * 1.6 + time * 0.7);
        const lift = (wave + 1) / 2;
        let glow = 0;

        const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
        if (pointer.power > 0.01 && d2 < reach2) {
          const d = Math.sqrt(d2) || 1;
          const f = 1 - d / POINTER_RADIUS;
          glow = f * f * pointer.power;
          x += (dx / d) * glow * POINTER_PUSH;
          y += (dy / d) * glow * POINTER_PUSH;
        }
        for (let i = 0; i < ripples.length; i++) {
          const rp = ripples[i];
          const rx = x - rp.x, ry = y - rp.y;
          const d = Math.sqrt(rx * rx + ry * ry) || 1;
          const band = (d - rp.radius) / RIPPLE_WIDTH;
          if (band > -1 && band < 1) {
            const g = (1 - band * band) * rp.life;
            x += (rx / d) * g * POINTER_PUSH * 0.6;
            y += (ry / d) * g * POINTER_PUSH * 0.6;
            if (g > glow) glow = g;
          }
        }

        y += wave * WAVE_AMPLITUDE;
        ctx.globalAlpha = Math.min(1, 0.14 + 0.5 * lift * lift + glow * 0.6);
        ctx.fillStyle = glow > 0.02 ? mix(glow) : base;
        ctx.beginPath();
        ctx.arc(x, y, DOT_RADIUS * (0.7 + 0.9 * lift) + glow * DOT_RADIUS * 1.6, 0, 6.2832);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function tick(now) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    time += dt * WAVE_SPEED;
    if (!pointer.active) idle();
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 8);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 8);
    pointer.power += (pointer.target - pointer.power) * Math.min(1, dt * 5);
    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].radius += RIPPLE_SPEED * dt;
      ripples[i].life -= dt / RIPPLE_SECONDS;
      if (ripples[i].life <= 0) ripples.splice(i, 1);
    }
    draw();
    frame = requestAnimationFrame(tick);
  }

  function resize() {
    const box = root.getBoundingClientRect();
    width = box.width;
    height = box.height;
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    if (!pointer.active) {
      // Snap the idle highlight into place so the first (or only) frame has it.
      idle();
      pointer.x = pointer.tx;
      pointer.y = pointer.ty;
      pointer.power = pointer.target;
    }
    draw();
  }

  // The loop runs only when the block is on screen, the tab is visible and the
  // visitor has not asked for reduced motion. Otherwise the last frame stays.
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
  }

  const locate = (event) => {
    const box = root.getBoundingClientRect();
    pointer.tx = event.clientX - box.left;
    pointer.ty = event.clientY - box.top;
    pointer.target = 1;
    pointer.active = true;
  };
  const release = () => { pointer.active = false; };

  root.addEventListener('pointermove', locate);
  root.addEventListener('pointerdown', (event) => {
    locate(event);
    ripples.push({ x: pointer.tx, y: pointer.ty, radius: 0, life: 1 });
    if (ripples.length > MAX_RIPPLES) ripples.shift();
  });
  root.addEventListener('pointerleave', release);
  root.addEventListener('pointercancel', release);
  root.addEventListener('pointerup', (event) => { if (event.pointerType !== 'mouse') release(); });

  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(root);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(root);
  else window.addEventListener('resize', resize);

  resize();
  sync();
})();
