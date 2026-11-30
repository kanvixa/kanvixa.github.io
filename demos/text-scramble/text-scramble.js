/* Text Scramble: every [data-scramble] element decodes from random characters to
   its real text, left to right, when it enters the screen and again on hover or
   focus. With data-scramble-cycle="a|b|c" it keeps moving from phrase to phrase. */

// ---- Options -------------------------------------------------------------
const CHARSET = 'ABCDEFGHIJKLNOPQRSTUVXYZ0123456789#%&/<>*+=';  // no M or W: they are much wider
const DURATION = 1100;       // ms to decode one whole text
const FLICKER_MS = 45;       // how often the scrambled characters change
const THRESHOLD = 0.4;       // share of the element that must be on screen to start
const ONCE = true;           // false = decode again every time it comes back on screen
const HOVER = true;          // decode again on pointer enter and on keyboard focus
const CYCLE_PAUSE = 2200;    // ms a phrase stays before the next one (data-scramble-cycle)
// ---------------------------------------------------------------------------

(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const randomChar = () => CHARSET[Math.floor(Math.random() * CHARSET.length)];

  function mount(el) {
    const phrases = (el.getAttribute('data-scramble-cycle') || '').split('|').map((s) => s.trim()).filter(Boolean);
    let text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!phrases.length) phrases.push(text);
    let index = Math.max(0, phrases.indexOf(text));
    let frame = 0, timer = 0, started = 0, lastFlick = 0, noise = [];
    let visible = false, played = false, busy = false;

    // Real text for screen readers, the animated copy for everyone else.
    const sr = document.createElement('span');
    sr.className = 'scr__sr';
    sr.textContent = text;
    const fx = document.createElement('span');
    fx.className = 'scr__fx';
    fx.setAttribute('aria-hidden', 'true');
    const done = document.createElement('span');
    done.textContent = text;
    const rest = document.createElement('span');
    rest.className = 'scr__noise';
    fx.append(done, rest);
    el.textContent = '';
    el.append(sr, fx);

    function settle() {
      busy = false;
      done.textContent = text;
      rest.textContent = '';
      clearTimeout(timer);
      // Cycling goes on only while the element is on screen and the tab is visible.
      if (phrases.length > 1 && visible && !reduce.matches) timer = setTimeout(advance, CYCLE_PAUSE);
    }

    function step(now) {
      const count = Math.floor(Math.min(1, (now - started) / DURATION) * text.length);
      if (now - lastFlick >= FLICKER_MS) {
        lastFlick = now;
        noise = Array.from(text, (ch) => (ch === ' ' ? ' ' : randomChar()));
      }
      done.textContent = text.slice(0, count);
      rest.textContent = noise.slice(count).join('');
      if (count >= text.length) return settle();
      frame = requestAnimationFrame(step);
    }

    function play() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      played = true;
      if (reduce.matches) return settle();   // reduced motion: the text is simply there
      busy = true;
      started = performance.now();
      lastFlick = 0;
      frame = requestAnimationFrame(step);
    }

    function advance() {
      if (document.hidden) { timer = setTimeout(advance, CYCLE_PAUSE); return; }
      index = (index + 1) % phrases.length;
      text = phrases[index];
      sr.textContent = text;
      play();
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
        if (!visible) { clearTimeout(timer); return; }
        if (!played || !ONCE || phrases.length > 1) { if (!busy) play(); }
      }, { threshold: THRESHOLD }).observe(el);
    } else {
      visible = true;
      play();
    }

    if (HOVER) {
      // The hover target is the closest link or button, so the whole control reacts.
      const target = el.closest('a, button') || el;
      const again = () => { if (!busy) play(); };
      target.addEventListener('pointerenter', again);
      target.addEventListener('focus', again);
    }
  }

  // AI Library Hub storefront in Portuguese: the phrases must be in place before they are read.
  if (window.KX_LANG === 'pt') document.querySelectorAll('[data-scramble]').forEach((el) => {
    el.textContent = window.kxT(el.textContent);
    const cycle = el.getAttribute('data-scramble-cycle');
    if (cycle) el.setAttribute('data-scramble-cycle', cycle.split('|').map((phrase) => window.kxT(phrase)).join('|'));
  });
  document.querySelectorAll('[data-scramble]').forEach(mount);
})();
