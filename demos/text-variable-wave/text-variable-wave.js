/* Text Variable Wave: a wave travels through the letters of every
   [data-variable-wave] element. When the font in use has a weight axis the
   letters get heavier and wider at the crest (font-variation-settings);
   otherwise they are lifted and stretched with a transform. */

// ---- Options -------------------------------------------------------------
const SPEED = 1.7;         // radians per second; 0 = frozen
const PHASE = 0.55;        // radians between one letter and the next (shorter wave = larger value)
const SHARPNESS = 1.6;     // 1 = soft sine, higher = a narrower crest
const START_TIME = 0.9;    // seconds; the first frame, and the still frame under reduced motion
// 'auto' measures the font; 'variable' or 'transform' forces one mode.
// Add ?mode=transform to the page URL to see the fallback on a variable font.
const MODE = new URLSearchParams(window.location.search).get('mode') || 'auto';
// Weights, widths, lift and colors are CSS variables on .wave.
// ---------------------------------------------------------------------------

(() => {
  const roots = Array.from(document.querySelectorAll('[data-variable-wave]'));
  if (!roots.length) return;

  // A variable font renders three nearby weights at three different widths;
  // a static family snaps at least two of them to the same face.
  function hasWeightAxis(el) {
    const probe = document.createElement('span');
    probe.textContent = 'HamburgHamburg';
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;letter-spacing:0;font-size:100px';
    el.appendChild(probe);
    const widths = [400, 430, 460].map((weight) => {
      probe.style.fontWeight = weight;
      return probe.getBoundingClientRect().width;
    });
    probe.remove();
    return Math.abs(widths[1] - widths[0]) > 0.2 && Math.abs(widths[2] - widths[1]) > 0.2;
  }

  // AI Library Hub storefront in Portuguese: the text must be in place before it is split into letters.
  if (window.KX_LANG === 'pt') roots.forEach((root) => { root.textContent = window.kxT(root.textContent); });
  const groups = roots.map((root) => {
    const text = root.textContent.replace(/\s+/g, ' ').trim();
    const mode = MODE === 'auto' ? (hasWeightAxis(root) ? 'variable' : 'transform') : MODE;
    // Real text for screen readers, one span per letter for everyone else.
    const sr = document.createElement('span');
    sr.className = 'wave__sr';
    sr.textContent = text;
    const fx = document.createElement('span');
    fx.setAttribute('aria-hidden', 'true');
    const letters = [];
    Array.from(text).forEach((ch) => {
      if (ch === ' ') { fx.appendChild(document.createTextNode(' ')); return; }
      const span = document.createElement('span');
      span.className = 'wave__ch';
      span.textContent = ch;
      fx.appendChild(span);
      letters.push(span);
    });
    root.textContent = '';
    root.append(sr, fx);
    root.setAttribute('data-variable-wave', mode);
    return { root, letters, visible: true };
  });

  let time = START_TIME, last = 0, frame = 0, running = false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  function render() {
    let offset = 0;   // the wave runs on from one element to the next
    groups.forEach((group) => {
      if (group.visible) {
        group.letters.forEach((letter, i) => {
          const wave = 0.5 + 0.5 * Math.sin(time * SPEED - (offset + i) * PHASE);
          letter.style.setProperty('--w', Math.pow(wave, SHARPNESS).toFixed(3));
        });
      }
      offset += group.letters.length;
    });
  }

  function tick(now) {
    const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
    last = now;
    time += dt;
    render();
    frame = requestAnimationFrame(tick);
  }

  // The loop runs only while some element is on screen, the tab is visible and
  // the visitor has not asked for reduced motion. Otherwise one still frame stays.
  function sync() {
    const should = groups.some((group) => group.visible) && !document.hidden && !reduce.matches;
    if (should && !running) {
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (!should && running) {
      running = false;
      cancelAnimationFrame(frame);
    }
    if (reduce.matches) { time = START_TIME; render(); }
  }

  document.addEventListener('visibilitychange', sync);
  reduce.addEventListener('change', sync);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const group = groups.find((g) => g.root === entry.target);
        if (group) group.visible = entry.isIntersecting;
      });
      sync();
    });
    roots.forEach((root) => observer.observe(root));
  }

  render();
  sync();
})();
