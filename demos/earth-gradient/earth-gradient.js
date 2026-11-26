/* Earth Gradient: the color fields are pure CSS; this script paints the grain
   tile on a 2D canvas, applies the options and pauses everything off screen. */

// ---- Options -------------------------------------------------------------
const COLORS = {
  sage: '#a9b592',   // gradient start
  sand: '#ddd2b4',   // gradient end
  moss: '#7f9070',   // deep field, top left
  cream: '#efe7cf',  // light field, bottom right
  rust: '#b5532a',   // warm accent field, top right
  ink: '#1d231c',    // text
};
const DRIFT_SECONDS = 26;   // one sweep of the color fields (they alternate back and forth)
const GRAIN_SIZE = 128;     // px, side of the repeating noise tile
const GRAIN_OPACITY = 0.22; // 0 = no grain, 0.4 = heavy
const GRAIN_FPS = 12;       // how often the grain jumps; 0 keeps it still
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-earth-gradient]');
  if (!root) return;

  for (const name in COLORS) root.style.setProperty('--earth-' + name, COLORS[name]);
  root.style.setProperty('--earth-drift', DRIFT_SECONDS + 's');
  root.style.setProperty('--earth-grain-size', GRAIN_SIZE + 'px');
  root.style.setProperty('--earth-grain-opacity', GRAIN_OPACITY);

  const grain = root.querySelector('.earth__grain');
  if (grain && GRAIN_FPS > 0) root.style.setProperty('--earth-grain-cycle', 6 / GRAIN_FPS + 's'); // six offsets per cycle
  else if (grain) grain.style.animation = 'none';

  // Neutral gray noise: with mix-blend-mode: overlay, mid gray leaves the
  // color untouched, lighter pixels lift it and darker pixels deepen it.
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const side = Math.round(GRAIN_SIZE * scale);
  const tile = document.createElement('canvas');
  tile.width = tile.height = side;
  const ctx = tile.getContext('2d');
  if (ctx && GRAIN_OPACITY > 0) {
    const image = ctx.createImageData(side, side);
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = data[i + 1] = data[i + 2] = (Math.random() * 256) | 0;
      data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    root.style.setProperty('--earth-grain-image', `url(${tile.toDataURL('image/png')})`);
  }

  // Pause the CSS animations while the tab is hidden or the block is off screen.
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
