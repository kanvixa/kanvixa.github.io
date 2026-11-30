/* Hero Split Marquee: two bands of giant text that run in opposite directions.
   The movement itself is a CSS animation; this script repeats the words until
   each band is full, sets the speed and pauses the bands when nobody sees them. */

// ---- Options -------------------------------------------------------------
const SPEED = 110;        // pixels per second, same for both bands
const MIN_COPIES = 2;     // word groups per half of a track, at least
// Direction: add data-reverse to a .split__band in the HTML to run it left to right.
// ---------------------------------------------------------------------------

(() => {
  const root = document.querySelector('[data-split-marquee]');
  if (!root) return;
  const bands = Array.from(root.querySelectorAll('.split__band'));
  // AI Library Hub storefront in Portuguese: the words must be in place before the bands are measured.
  if (window.KX_LANG === 'pt') root.querySelectorAll('.split__group > span').forEach((word) => { word.textContent = window.kxT(word.textContent); });
  // Keep the authored words of each band so it can be rebuilt after a resize.
  const seeds = bands.map((band) => band.querySelector('.split__group').cloneNode(true));

  function build() {
    bands.forEach((band, index) => {
      const track = band.querySelector('.split__track');
      const group = seeds[index].cloneNode(true);
      track.textContent = '';
      track.appendChild(group);
      const unit = group.getBoundingClientRect().width;
      if (!unit) return;
      // Repeat the words until one group is at least as wide as the band.
      const copies = Math.max(MIN_COPIES, Math.ceil(band.clientWidth / unit));
      for (let n = 1; n < copies; n++) {
        Array.from(seeds[index].children).forEach((child) => group.appendChild(child.cloneNode(true)));
      }
      // Two identical groups: sliding the track by half its width loops without a seam.
      track.appendChild(group.cloneNode(true));
      track.style.setProperty('--split-duration', (group.getBoundingClientRect().width / SPEED).toFixed(2) + 's');
    });
    root.setAttribute('data-split-marquee', 'ready');
  }

  let builtWidth = -1;
  function resize() {
    const width = root.clientWidth;
    if (width === builtWidth) return;   // height changes do not need a rebuild
    builtWidth = width;
    build();
  }

  let onScreen = true;
  function sync() { root.toggleAttribute('data-paused', !onScreen || document.hidden); }

  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(root);
  }
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(root);
  else window.addEventListener('resize', resize);
  resize();
})();
