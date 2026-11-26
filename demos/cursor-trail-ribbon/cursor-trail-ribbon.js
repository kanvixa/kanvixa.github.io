/* Cursor Trail Ribbon — plain JavaScript and one 2D canvas, no dependencies.
   A chain of points follows the pointer: the first chases the pointer, each next one chases the point before it.
   It runs only with a fine pointer and without reduced motion. The native cursor is never hidden. */
const CANVAS_SELECTOR = '.ctr-canvas';
const POINTS = 34;               // length of the chain; more points = longer tail
const HEAD_EASE = 0.38;          // how fast the head reaches the pointer (per frame at 60 fps, 0..1)
const TAIL_EASE = 0.46;          // how fast each point reaches the one before it; lower = longer, lazier tail
const MAX_WIDTH = 30;            // ribbon width at the head, in CSS pixels; it tapers to 0 at the tail
const GLOW = 22;                 // canvas shadow blur, in CSS pixels; 0 turns the glow off
const COLORS = ['#ff2d87', '#ff7a1a', '#ffd60a', '#2dd4a7', '#22d3ee', '#7c3aed'];   // head to tail
const MAX_DPR = 2;               // cap for the canvas resolution
const AUTOPILOT_DELAY_MS = 500;  // with no pointer on the page, the ribbon starts to wander after this
const AUTOPILOT_MS = 12000;      // and stops after this; 0 turns the wander off

(() => {
  const canvas = document.querySelector(CANVAS_SELECTOR);
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;
  const fine = matchMedia('(pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /* One color per point, blended along COLORS. */
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const stops = COLORS.map(rgb);
  const shade = Array.from({ length: POINTS }, (_, i) => {
    const f = i / (POINTS - 1) * (stops.length - 1), a = Math.min(stops.length - 2, Math.floor(f)), t = f - a;
    return 'rgb(' + stops[a].map((v, c) => Math.round(v + (stops[a + 1][c] - v) * t)).join(',') + ')';
  });

  const pts = Array.from({ length: POINTS }, () => ({ x: 0, y: 0 }));
  let tx = 0, ty = 0, w = 0, h = 0, dpr = 1;
  let raf = 0, last = 0, placed = false, autoStart = 0, autoTimer = 0, running = false;

  function resize() {
    dpr = Math.min(MAX_DPR, devicePixelRatio || 1);
    w = innerWidth; h = innerHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    kick();
  }
  const kick = () => { if (running && !raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };

  function frame(now) {
    raf = 0;
    const dt = Math.min(64, now - last) / 16.67;
    last = now;
    if (autoStart) {
      const t = (now - autoStart) / 1000;
      if (t * 1000 > AUTOPILOT_MS) autoStart = 0;
      else { tx = w * (0.5 + 0.36 * Math.sin(t * 1.15)); ty = h * (0.5 + 0.3 * Math.sin(t * 2.3)); }   // figure of eight
    }
    const kh = 1 - Math.pow(1 - HEAD_EASE, dt), kt = 1 - Math.pow(1 - TAIL_EASE, dt);
    pts[0].x += (tx - pts[0].x) * kh; pts[0].y += (ty - pts[0].y) * kh;
    for (let i = 1; i < POINTS; i++) {
      pts[i].x += (pts[i - 1].x - pts[i].x) * kt;
      pts[i].y += (pts[i - 1].y - pts[i].y) * kt;
    }
    draw();
    const tail = pts[POINTS - 1];
    const settled = Math.hypot(tx - pts[0].x, ty - pts[0].y) < 0.3 && Math.hypot(pts[0].x - tail.x, pts[0].y - tail.y) < 0.6;
    if (autoStart || !settled) kick(); else ctx.clearRect(0, 0, canvas.width, canvas.height);   // caught up: clear and sleep
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.shadowBlur = GLOW * dpr;
    /* Tail first, so the head is painted on top. Each piece is a curve between two midpoints. */
    for (let i = POINTS - 2; i >= 1; i--) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1];
      ctx.beginPath();
      ctx.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
      ctx.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2);
      ctx.lineWidth = Math.max(0.5, MAX_WIDTH * Math.pow(1 - i / (POINTS - 1), 0.85));
      ctx.strokeStyle = ctx.shadowColor = shade[i];
      ctx.stroke();
    }
  }

  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    autoStart = 0; clearTimeout(autoTimer);
    tx = e.clientX; ty = e.clientY;
    if (!placed) { pts.forEach((p) => { p.x = tx; p.y = ty; }); placed = true; }
    kick();
  };
  const onVisibility = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else kick(); };

  function start() {
    if (running) return;
    running = true;
    resize();
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);
    if (AUTOPILOT_MS > 0) autoTimer = setTimeout(() => {
      tx = w / 2; ty = h / 2;
      pts.forEach((p) => { p.x = tx; p.y = ty; });
      placed = true; autoStart = performance.now();
      kick();
    }, AUTOPILOT_DELAY_MS);
  }
  function stop() {
    if (!running) return;
    running = false;
    removeEventListener('pointermove', onMove);
    removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVisibility);
    clearTimeout(autoTimer); cancelAnimationFrame(raf);
    raf = 0; autoStart = 0; placed = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  const sync = () => (fine.matches && !reduced.matches ? start() : stop());
  fine.addEventListener('change', sync);
  reduced.addEventListener('change', sync);
  sync();
})();
