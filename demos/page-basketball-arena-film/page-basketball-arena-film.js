/* Kovara Arena · basketball arena page with a film.
   A drone-style clip of an arena was cut into still frames, and the scroll position chooses which frame is on screen: scroll down
   and the camera flies from high above the court down to the hoop, and a ball drops through the net; scroll up and it all runs backwards.
   It is not one continuous shot: frames f243 to f256 hold a dissolve baked into the clip, from the view beside the backboard to the
   view in front of the rim. There is no hard cut, so CUTS stays empty and the blend runs through the dissolve.
   It is a 2D canvas drawing images, so it needs no WebGL and no video player.
   Without JavaScript the first frame stays as a still picture and the page reads from top to bottom. */

/* ---------- Options ---------- */
const FRAMES = 360;                    // how many stills the clip was cut into
const FRAME = n => `frames/f${String(n + 1).padStart(3, '0')}.webp`; // file of frame n (0-based)
const FIRST_PASS = 8;                  // every 8th frame is loaded first, so the whole scroll works early; the rest fill in after
const PARALLEL = 16;                   // frames requested at the same time
const FOLLOW = 0.055;                  // share of the remaining scroll distance the film covers per 60 Hz frame: low, so the film keeps
                                       // gliding between two notches of a mouse wheel instead of moving in bursts
const BLEND = true;                    // between two frames, the next one fades in over the current one, so the motion never steps
const CUTS = [];                       // frames (0-based) where a new shot starts: nothing is blended across a cut
const ZOOM = 0.04;                     // the picture grows by this much from the top of the page to the bottom (a slow push-in)
const FOCUS = [0.5, 0.5];              // which point of the picture stays in view when it is cropped, on wide screens
const FOCUS_NARROW = [0.5, 0.5];       // the same on phones: the court and the hoop sit in the centre
const NARROW = 820;                    // up to this width the phone focus is used (the same breakpoint as the CSS)
const NARROW_STEP = 2;                 // on phones only every 2nd frame is loaded: half the download and half the memory
const MAX_WIDTH = 1440;                // the canvas is never wider than this in pixels: the clip is 1280 wide, more would only cost speed

const root = document.documentElement;
const film = document.querySelector('[data-film]');
const canvas = film.querySelector('[data-canvas]');
const rail = document.querySelector('[data-rail]');
const ctx = canvas.getContext('2d');
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/* ---------- Page: text entrances and the progress rail ---------- */
root.classList.add('js');
document.querySelectorAll('.scene__text').forEach(t => [...t.children].forEach((c, i) => c.style.setProperty('--i', i)));
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-in', e.isIntersecting)), { threshold: 0.35 });
  document.querySelectorAll('.scene').forEach(s => io.observe(s));
} else document.querySelectorAll('.scene').forEach(s => s.classList.add('is-in'));
const progress = () => { const max = root.scrollHeight - innerHeight; return max > 0 ? clamp(scrollY / max) : 0; };

/* ---------- Frames: loaded coarse first, then every one ---------- */
const frames = new Array(FRAMES).fill(null); // an <img> once it is ready to draw
function load(n) {
  return new Promise(done => {
    const img = new Image();
    img.onload = () => { frames[n] = img; dirty = true; wake(); done(); };
    img.onerror = done; // a missing frame is skipped: the nearest loaded one is drawn in its place
    img.src = FRAME(n);
  });
}
// The nearest frame that has arrived, looking both ways from the one the scroll asks for.
function nearest(n) {
  for (let d = 0; d < FRAMES; d++) {
    if (frames[n - d]) return frames[n - d];
    if (frames[n + d]) return frames[n + d];
  }
  return null;
}

/* ---------- Drawing ---------- */
const STEP = film.clientWidth <= NARROW ? NARROW_STEP : 1; // the spacing of the frames this visit loads
let shown = progress(), last = 0, raf = 0, dirty = true, drawnAt = -1;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, MAX_WIDTH / film.clientWidth), w = Math.round(film.clientWidth * dpr), h = Math.round(film.clientHeight * dpr);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  dirty = true; wake();
}
function draw(img, p, alpha = 1) {
  // Cover the canvas, keep the focus point in view, and push in a little as the page goes down
  const W = canvas.width, H = canvas.height, [fx, fy] = film.clientWidth <= NARROW ? FOCUS_NARROW : FOCUS;
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight) * (1 + ZOOM * p), w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, clamp(W / 2 - w * fx, W - w, 0), clamp(H / 2 - h * fy, H - h, 0), w, h);
  ctx.globalAlpha = 1;
}
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000) || 0.016); last = now; // the first frame after a wake can start before the wake itself
  const target = progress(), gap = target - shown, reduced = reducedQuery.matches;
  if (reduced || Math.abs(gap) < 0.0002) shown = target; else shown += gap * (1 - Math.pow(1 - FOLLOW, dt * 60));
  rail?.style.setProperty('--p', shown.toFixed(4));
  // The two loaded frames the position falls between, and how far it is from the first to the second
  const at = shown * (FRAMES - 1), a = Math.floor(at / STEP) * STEP, b = Math.min(FRAMES - 1, a + STEP), mix = b > a ? (at - a) / (b - a) : 0;
  if (dirty || Math.abs(at - drawnAt) > 0.01) {
    const first = nearest(a), cut = CUTS.some(c => c > a && c <= b);
    const next = BLEND && !reduced && !cut && mix > 0.02 ? frames[b] : null; // the next frame fades in over this one
    if (first) {
      draw(first, shown);
      if (next && next !== first) draw(next, shown, mix);
      drawnAt = at; root.classList.add('is-ready');
    }
  }
  dirty = false;
  if (shown !== target) wake(); // still catching up with the scroll
}
// The loop only runs while something has to change: a scroll, a resize or a frame that just arrived.
function wake() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

addEventListener('scroll', wake, { passive: true });
addEventListener('resize', resize);
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
resize();

(async () => {
  const start = Math.round(progress() * (FRAMES - 1));
  await load(start); // what is on screen first
  const coarse = [], fine = [];
  for (let n = 0; n < FRAMES; n++) if (n !== start && (n % STEP === 0 || n === FRAMES - 1)) (n % FIRST_PASS === 0 || n === FRAMES - 1 ? coarse : fine).push(n);
  // Nearest to the current position first, a few at a time so the connection is not flooded
  const near = (a, b) => Math.abs(a - start) - Math.abs(b - start);
  for (const list of [coarse.sort(near), fine.sort(near)]) {
    for (let i = 0; i < list.length; i += PARALLEL) await Promise.all(list.slice(i, i + PARALLEL).map(load));
  }
})();
