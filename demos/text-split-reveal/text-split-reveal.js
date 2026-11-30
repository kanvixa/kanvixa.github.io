/* Text Split Reveal: splits the text of every [data-split-reveal] element into
   letters or words, each inside its own mask, and lets them rise into place
   when the element enters the screen. Inline markup inside the text is kept. */

// ---- Options -------------------------------------------------------------
const DEFAULT_MODE = 'chars';   // 'chars' or 'words'; an element overrides it with data-split-reveal="words"
const STAGGER_CHARS = 28;       // ms between one letter and the next
const STAGGER_WORDS = 55;       // ms between one word and the next
const MAX_TOTAL = 900;          // ms; long texts get a smaller stagger so the last piece never starts later than this
const THRESHOLD = 0.3;          // share of the element that must be on screen
const ONCE = false;             // true = reveal only the first time
// Duration, easing, tilt and the <mark> color are CSS variables on .reveal.
// ---------------------------------------------------------------------------

(() => {
  const items = Array.from(document.querySelectorAll('[data-split-reveal]'));
  if (!items.length) return;

  function split(el) {
    const mode = el.getAttribute('data-split-reveal') || DEFAULT_MODE;
    let count = 0;

    const piece = (text) => {
      const mask = document.createElement('span');
      mask.className = 'reveal__mask';
      const inner = document.createElement('span');
      inner.className = 'reveal__piece';
      inner.style.setProperty('--i', count++);
      inner.textContent = text;
      mask.appendChild(inner);
      return mask;
    };

    // Replace every text node by word wrappers; walk into child elements.
    const walk = (node) => {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === 1) return walk(child);
        if (child.nodeType !== 3) return;
        const fragment = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { fragment.appendChild(document.createTextNode(' ')); return; }
          const word = document.createElement('span');
          word.className = 'reveal__word';
          if (mode === 'words') word.appendChild(piece(part));
          else Array.from(part).forEach((ch) => word.appendChild(piece(ch)));
          fragment.appendChild(word);
        });
        child.replaceWith(fragment);
      });
    };

    // Real text for screen readers, the split copy for everyone else.
    const sr = document.createElement('span');
    sr.className = 'reveal__sr';
    sr.textContent = el.textContent.replace(/\s+/g, ' ').trim();
    const fx = document.createElement('span');
    fx.setAttribute('aria-hidden', 'true');
    while (el.firstChild) fx.appendChild(el.firstChild);
    walk(fx);
    el.append(sr, fx);

    const base = mode === 'words' ? STAGGER_WORDS : STAGGER_CHARS;
    el.style.setProperty('--reveal-stagger', Math.min(base, MAX_TOTAL / Math.max(1, count)).toFixed(1) + 'ms');
    el.classList.add('is-split');
  }

  // AI Library Hub storefront in Portuguese: the text must be in place before it is split.
  if (window.KX_LANG === 'pt') items.forEach((el) => {
    const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node; (node = texts.nextNode());) node.nodeValue = window.kxT(node.nodeValue);
  });
  items.forEach(split);

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          if (ONCE) observer.unobserve(entry.target);
        } else if (!ONCE) {
          entry.target.classList.remove('is-in');
        }
      });
    }, { threshold: THRESHOLD });
    items.forEach((el) => observer.observe(el));
  } else {
    items.forEach((el) => el.classList.add('is-in'));
  }

  // Replay: reset every element that is on screen, then reveal it again.
  document.querySelectorAll('[data-split-reveal-replay]').forEach((button) => {
    button.addEventListener('click', () => {
      const shown = items.filter((el) => el.classList.contains('is-in'));
      shown.forEach((el) => el.classList.remove('is-in'));
      void document.body.offsetHeight;   // apply the reset before the next change
      shown.forEach((el) => el.classList.add('is-in'));
    });
  });
})();
