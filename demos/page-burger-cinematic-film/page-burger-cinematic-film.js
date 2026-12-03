/* Quillmont Burger Co. · craft burger restaurant page with a film.
   Six shots (the street at night and through the door into the dining room, the open kitchen, the griddle, the cheese melting,
   the burger built layer by layer, the finished burger) were cut into still frames and joined with hard cuts. Each story scene of the page names the frame that is on screen when it arrives (data-frame in
   index.html), and so does each interlude, an empty screen that gives a long stretch of film room to play. The scroll position
   between two of them chooses the frames in between: scroll down and you walk in from the
   street to the plate; scroll up and it all runs backwards. After the last scene the film holds its final frame, darker and softer,
   behind the menu. It is a 2D canvas drawing images, so it needs no WebGL and no video player.
   Without JavaScript the opening frame stays as a still picture and the page reads from top to bottom, every menu category included. */

/* ---------- Options ---------- */
const FRAMES = 787;                    // how many stills the shots were cut into, all shots together
const FRAME = n => `frames/f${String(n + 1).padStart(3, '0')}.webp`; // file of frame n (0-based)
// One entry per shot, in film order: its first frame (0-based) and the point of the picture that stays in view when it is cropped,
// on wide screens (focus) and on phones (focusNarrow), as [x, y] from 0 to 1. Every start after the first is a hard cut: nothing is
// blended across it, in either direction. Which frame each scene shows is not set here but on the scene: data-frame in index.html.
const SHOTS = [
  { start: 0,   focus: [0.5, 0.5], focusNarrow: [0.5, 0.5] },   // 1 the facade at night, through the open door, across the dining room
  { start: 192, focus: [0.5, 0.5], focusNarrow: [0.66, 0.5] },  // 2 the open kitchen: flames on the grill and the cook (both on a phone)
  { start: 236, focus: [0.4, 0.5], focusNarrow: [0.45, 0.55] }, // 3 the griddle: two patties searing, fire and smoke (on wide
                                                                // screens it leans right, so the text does not cover the left patty)
  { start: 299, focus: [0.5, 0.5], focusNarrow: [0.42, 0.55] }, // 4 the cheddar laid on the patty and melting
  { start: 405, focus: [0.4, 0.5], focusNarrow: [0.45, 0.5] },  // 5 the layers floating over the plate, then landing one by one;
                                                                // on wide screens the burger leans right, away from the text
  { start: 643, focus: [0.4, 0.5], focusNarrow: [0.5, 0.5] },   // 6 the finished burger, steam and a slow drift (leaning right too)
];
const FIRST_PASS = 8;                  // the first pass loads every 8th frame (after each shot's first frame and each scene's own frame),
                                       // so the whole scroll works early; the rest fill in after, nearest to the scroll first
const NEAR = 12;                       // frames on each side of the scroll position that the first pass loads in full
const PARALLEL = 6;                    // frames requested at the same time: few, so after a jump the new position never waits long
const FOLLOW = 0.055;                  // share of the remaining scroll distance the film covers per 60 Hz frame: low, so the film keeps
                                       // gliding between two notches of a mouse wheel instead of moving in bursts
const MAX_LAG = 0.35;                  // but it never trails the scroll by more than this share of the window height, so after a
                                       // jump (a link, the scrollbar, a fast fling) it arrives with the page instead of seconds later
const BLEND = true;                    // between two frames, the next one fades in over the current one, so the motion never steps
const ZOOM = 0.04;                     // each shot grows by this much from its first frame to its last (a slow push-in); 0 turns it off
const NARROW = 820;                    // up to this width the phone focus is used (the same breakpoint as the CSS)
const NARROW_STEP = 2;                 // on phones only every 2nd frame is loaded: half the download and half the memory
const MAX_WIDTH = 1440;                // the canvas is never wider than this in pixels: the clip is 1280 wide, more would only cost speed

const root = document.documentElement;
const film = document.querySelector('[data-film]');
const canvas = film.querySelector('[data-canvas]');
const rail = document.querySelector('[data-rail]');
const ctx = canvas.getContext('2d');
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const SAVE_DATA = !!navigator.connection?.saveData; // the visitor asked to save data: only the first pass and the frames near the scroll load
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const say = window.kxT || (s => s);    // Portuguese for the text this script writes (see ../i18n.js)

/* ---------- Page: text entrances ---------- */
root.classList.add('js');
document.querySelectorAll('.scene__text').forEach(t => [...t.children].forEach((c, i) => c.style.setProperty('--i', i)));
const stages = document.querySelectorAll('.scene, .section');
if ('IntersectionObserver' in window) {
  // On stage while any part of the section is above the bottom fifth of the window. A share-of-the-section threshold would never
  // be met by the menu, which is taller than a phone screen.
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-in', e.isIntersecting)), { rootMargin: '0px 0px -20% 0px' });
  stages.forEach(s => io.observe(s));
} else stages.forEach(s => s.classList.add('is-in'));

/* ---------- Menu: the categories become tabs (without the script they are all listed) ---------- */
const tablist = document.querySelector('[data-tabs]');
if (tablist) {
  const tabs = [...tablist.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
  panels.forEach((p, i) => { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', tabs[i].id); p.tabIndex = 0; });
  const select = (i, focus) => {
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === i); t.tabIndex = j === i ? 0 : -1; panels[j].hidden = j !== i; });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => t.addEventListener('click', () => select(i)));
  // Arrow keys move along the tabs (and wrap), Home and End jump to the ends; the tab that gets the focus is shown at once.
  tablist.addEventListener('keydown', e => {
    const i = tabs.indexOf(document.activeElement), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (i < 0 || to === undefined) return;
    e.preventDefault();
    select((to + tabs.length) % tabs.length, true);
  });
  select(tabs.findIndex(t => t.getAttribute('aria-selected') === 'true'));
  tablist.hidden = false;
}

/* ---------- Order: the buttons only say that this is a demo ---------- */
const note = document.querySelector('[data-note]');
document.querySelectorAll('[data-demo]').forEach(b => b.addEventListener('click', () => {
  note.textContent = ''; // emptied first, so a second click on the same button is announced again
  setTimeout(() => { note.textContent = say(b.dataset.demo); }, 60);
}));

/* ---------- Shots ---------- */
const shotOf = n => { let s = 0; while (s + 1 < SHOTS.length && n >= SHOTS[s + 1].start) s++; return s; };
const lastOf = s => (s + 1 < SHOTS.length ? SHOTS[s + 1].start : FRAMES) - 1; // the last frame of shot s

/* ---------- Scenes: which frame sits where on the page ---------- */
// The anchor rule: a scene's data-frame is on screen when the scene sits where a link to it puts it, that is with its top edge at
// the top of the window less its scroll-margin-top (0 for the story scenes, the height of the bar for the menu). Between two anchors
// the frame moves in step with the scroll; before the first it is the first anchor's frame, and past the last the film holds it.
// The positions are measured only when the layout can change (start, load, fonts, resize, a new size of <main>), never per frame.
const scenes = [...document.querySelectorAll('[data-frame]')];
let anchors = [];                      // { y: scroll position, f: frame }, from the top of the page down
function measure() {
  const max = Math.max(0, root.scrollHeight - innerHeight);
  anchors = scenes.map(s => ({
    y: clamp(s.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(s).scrollMarginTop) || 0), 0, max), // out of reach = at the bottom
    f: clamp(Math.round(+s.dataset.frame) || 0, 0, FRAMES - 1),
  })).sort((a, b) => a.y - b.y);
  dirty = true; wake();
}
function frameAt(y) {
  if (!anchors.length) return 0;
  let i = 0;
  while (i + 1 < anchors.length && y >= anchors[i + 1].y) i++;
  const a = anchors[i], b = anchors[i + 1];
  return !b || y <= a.y ? a.f : a.f + (b.f - a.f) * (y - a.y) / (b.y - a.y);
}

/* ---------- Frames: a coarse first pass, then every one, always nearest to the scroll first ---------- */
// Three tiers. 0: the first frame of every shot, the frame of every scene and the last frame, so any shot can be drawn after a few
// requests. 1, the first pass: every FIRST_PASS-th frame, plus every frame within NEAR of the position. 2: the rest. Each free request
// slot takes the frame of the lowest tier nearest to where the scroll is at that moment, so right after a jump (a link, the scrollbar)
// the frames around the new position come next, and only PARALLEL requests are ever waiting ahead of them.
const STEP = film.clientWidth <= NARROW ? NARROW_STEP : 1; // the spacing of the frames this visit loads
const frames = new Array(FRAMES).fill(null);  // an <img> once it is ready to draw
const tier = new Uint8Array(FRAMES).fill(9);  // 9: not wanted on this visit, or already requested
for (let n = 0; n < FRAMES; n += STEP) tier[n] = n % FIRST_PASS ? 2 : 1;
SHOTS.forEach((s, i) => { tier[lastOf(i)] = Math.min(tier[lastOf(i)], 2); }); // each shot's last frame too, so a phone plays it up to the cut
[...SHOTS.map(s => s.start), ...scenes.map(s => Math.round(+s.dataset.frame) || 0), FRAMES - 1]
  .forEach(n => { if (n >= 0 && n < FRAMES) tier[n] = 0; });
const OPENING = Math.min(...scenes.map(s => Math.round(+s.dataset.frame) || 0)); // the frames before the first scene's are never on screen
for (let n = 0; n < OPENING; n++) tier[n] = 9;
let want = 0, busy = 0;                       // the frame the scroll asks for; requests in flight
function pick() {
  let best = -1, score = Infinity;
  for (let n = 0; n < FRAMES; n++) {
    if (tier[n] > 2) continue;
    const d = Math.abs(n - want);
    if (SAVE_DATA && tier[n] === 2 && d > NEAR) continue;
    const t = d ? (tier[n] === 2 && d <= NEAR ? 1 : tier[n]) : 0;
    if (t * FRAMES + d < score) { score = t * FRAMES + d; best = n; }
  }
  return best;
}
function pump() {
  for (let n; busy < PARALLEL && (n = pick()) >= 0;) {
    const img = new Image();
    tier[n] = 9; busy++;
    // A missing frame is skipped: the nearest loaded one is drawn in its place
    img.onload = img.onerror = e => { busy--; if (e.type === 'load') { frames[n] = img; dirty = true; wake(); } pump(); };
    img.src = FRAME(n);
  }
}
// The nearest frame that has arrived, looking both ways from the one asked for, but never into another shot: a frame of the wrong
// shot would flash a different picture.
function nearest(n, lo, hi) {
  for (let d = 0; d <= hi - lo; d++) {
    if (n - d >= lo && frames[n - d]) return frames[n - d];
    if (n + d <= hi && frames[n + d]) return frames[n + d];
  }
  return null;
}

/* ---------- Drawing ---------- */
let shownY = scrollY, last = 0, raf = 0, dirty = true, drawnAt = -1;
function resize() {
  const dpr = Math.min(devicePixelRatio || 1, MAX_WIDTH / film.clientWidth), w = Math.round(film.clientWidth * dpr), h = Math.round(film.clientHeight * dpr);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  measure();
}
function draw(img, shot, zoom, alpha = 1) {
  // Cover the canvas and keep the shot's focus point in view
  const W = canvas.width, H = canvas.height, { focus, focusNarrow } = SHOTS[shot], [fx, fy] = film.clientWidth <= NARROW ? focusNarrow : focus;
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom, w = img.naturalWidth * scale, h = img.naturalHeight * scale;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, clamp(W / 2 - w * fx, W - w, 0), clamp(H / 2 - h * fy, H - h, 0), w, h);
  ctx.globalAlpha = 1;
}
function frame(now) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000) || 0.016); last = now; // the first frame after a wake can start before the wake itself
  const target = scrollY, gap = target - shownY, reduced = reducedQuery.matches;
  want = Math.round(frameAt(target)); // the loader works outward from where the scroll is going
  if (reduced || Math.abs(gap) < 0.5) shownY = target;
  else shownY = clamp(shownY + gap * (1 - Math.pow(1 - FOLLOW, dt * 60)), target - innerHeight * MAX_LAG, target + innerHeight * MAX_LAG);
  const max = root.scrollHeight - innerHeight;
  rail?.style.setProperty('--p', (max > 0 ? clamp(shownY / max) : 0).toFixed(4));
  const end = anchors[anchors.length - 1];
  root.classList.toggle('is-held', !!end && target >= end.y - 1); // past the last anchor: the CSS darkens the held frame behind the menu
  // The two frames of the shot on screen that the position falls between, and how far it is from the first to the second.
  // Both always come from the same shot, so no blend is ever drawn across a cut, whichever way the page is scrolled.
  const at = frameAt(shownY);
  if (dirty || Math.abs(at - drawnAt) > 0.01) {
    const shot = shotOf(Math.floor(at)), lo = SHOTS[shot].start, hi = lastOf(shot);
    const a = Math.max(lo, Math.floor(at / STEP) * STEP), b = Math.min(hi, (Math.floor(a / STEP) + 1) * STEP), mix = b > a ? clamp((at - a) / (b - a)) : 0;
    const first = nearest(a, lo, hi), next = BLEND && !reduced && mix > 0.02 ? frames[b] : null; // the next frame fades in over this one
    if (first) {
      const zoom = 1 + ZOOM * (hi > lo ? clamp((at - lo) / (hi - lo)) : 0);
      draw(first, shot, zoom);
      if (next && next !== first) draw(next, shot, zoom, mix);
      drawnAt = at; root.classList.add('is-ready');
    }
  }
  dirty = false;
  if (shownY !== target) wake(); // still catching up with the scroll
}
// The loop only runs while something has to change: a scroll, a resize, a new layout or a frame that just arrived.
function wake() { if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }

addEventListener('scroll', wake, { passive: true });
addEventListener('resize', resize);
addEventListener('load', measure);
document.fonts?.ready.then(measure);
if ('ResizeObserver' in window) new ResizeObserver(measure).observe(document.querySelector('main')); // new fonts, Portuguese text, another menu tab
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
resize();
want = Math.round(frameAt(scrollY));
pump();
