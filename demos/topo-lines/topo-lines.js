/* Topo Lines: contour rings drawn once as SVG paths, animated by CSS. */

// ---- Options -------------------------------------------------------------
const COLORS = { background: '#ddd2b4', line: '#1d231c', accent: '#b5532a' };
const LINE_OPACITY = 0.34;     // opacity of the regular rings
const LINE_WIDTH = 1.1;        // px, in the 1600 x 1000 drawing space
const ACCENT_EVERY = 5;        // every Nth ring uses the accent color; 0 turns it off
const ROTATE_SECONDS = 240;    // one full turn
const BREATHE_SECONDS = 16;    // one full breath (out and back)
const BREATHE_SCALE = 1.06;    // size at the top of the breath
const WOBBLE = 0.16;           // 0 = perfect circles, 0.2 = very irregular
const DRIFT = 0.07;            // how much the shape changes from one ring to the next
const SEED = 7;                // same seed, same terrain
// Each peak is a family of rings. x / y are in the 1600 x 1000 drawing space,
// gap is the distance between rings, direction is 1 (clockwise) or -1.
const PEAKS = [
  { x: 1090, y: 440, rings: 28, gap: 44, direction: 1 },
  { x: 250, y: 930, rings: 7, gap: 34, direction: -1 },
];
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-topo-lines]');
  const svg = root && root.querySelector('svg');
  if (!svg) return;

  const vars = {
    '--topo-bg': COLORS.background,
    '--topo-line': COLORS.line,
    '--topo-accent': COLORS.accent,
    '--topo-line-opacity': LINE_OPACITY,
    '--topo-line-width': LINE_WIDTH + 'px',
    '--topo-accent-width': LINE_WIDTH * 1.5 + 'px',
    '--topo-rotate': ROTATE_SECONDS + 's',
    '--topo-breathe': BREATHE_SECONDS / 2 + 's',
    '--topo-scale': BREATHE_SCALE,
  };
  for (const name in vars) root.style.setProperty(name, vars[name]);

  // Small seeded generator, so the terrain is identical on every visit.
  let seed = SEED;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const add = (name, attrs, parent) => {
    const node = document.createElementNS(SVG_NS, name);
    for (const key in attrs) node.setAttribute(key, attrs[key]);
    return parent.appendChild(node);
  };

  const HARMONICS = [2, 3, 5];
  const POINTS = 144;

  for (const peak of PEAKS) {
    const phases = HARMONICS.map(() => random() * Math.PI * 2);
    const place = add('g', { transform: `translate(${peak.x} ${peak.y})` }, svg);
    const spin = add('g', { class: 'topo__spin' }, place);
    if (peak.direction < 0) spin.style.animationDirection = 'reverse';
    const breathe = add('g', { class: 'topo__breathe' }, spin);

    // Outermost ring first: it is filled with the background color, so a
    // smaller peak drawn later covers the lines of the one underneath.
    for (let k = peak.rings - 1; k >= 0; k--) {
      const radius = peak.gap * (k + 0.6);
      let d = '';
      for (let i = 0; i < POINTS; i++) {
        const angle = (i / POINTS) * Math.PI * 2;
        let factor = 1;
        for (let j = 0; j < HARMONICS.length; j++) {
          factor += (WOBBLE / HARMONICS[j]) * Math.sin(HARMONICS[j] * angle + phases[j] + k * DRIFT);
        }
        d += (i ? 'L' : 'M') + (Math.cos(angle) * radius * factor).toFixed(1) + ' ' + (Math.sin(angle) * radius * factor).toFixed(1);
      }
      let cls = 'topo__ring';
      if (ACCENT_EVERY > 0 && k % ACCENT_EVERY === ACCENT_EVERY - 1) cls += ' topo__ring--accent';
      if (k === peak.rings - 1) cls += ' topo__ring--base';
      add('path', { d: d + 'Z', class: cls }, breathe);
    }
  }

  // Pause the CSS animation while the tab is hidden or the block is off screen.
  let onScreen = true;
  const sync = () => root.toggleAttribute('data-paused', document.hidden || !onScreen);
  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(root);
  }
})();
