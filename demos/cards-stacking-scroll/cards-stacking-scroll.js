'use strict';

/* ---------- Options ---------- */
const STACK_ROOT = '[data-stack-root]';
// Keep identical to the stacking @media rule in cards-stacking-scroll.css.
const STACK_QUERY = '(prefers-reduced-motion: no-preference) and (min-height: 36rem)';
const MOTION_QUERY = '(prefers-reduced-motion: no-preference)';
const SCALE_STEP = 0.025;   // scale a card loses for each card stacked on top of it
const MIN_SCALE = 0.925;
const DIM_STEP = 0.1;       // brightness a card loses for each card stacked on top of it
const MAX_DIM = 0.3;
const FRONT_AT = 0.5;       // arrival progress at which a card becomes the front card
const REVEAL_AT = 0.85;     // a card's mock animates in when its top passes this fraction of the viewport
const JUMP_PADDING = 16;    // space kept above a tab when jumping to a card in list mode
const FIT_SELECTOR = '.cs-mock';   // illustration that may not fit a short card
const CLIPPED_CLASS = 'is-clipped'; // styled in the stacking @media rule as a fade at the cut

const clamp01 = v => Math.min(1, Math.max(0, v));
const smooth = t => t * t * (3 - 2 * t);
const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);

// True when the last block of the mock ends below its padding box. Uses layout offsets,
// so the reveal transforms on unrevealed children do not count as overflow.
function overflows(mock) {
  const last = mock.lastElementChild;
  if (!last) return false;
  const padBottom = parseFloat(getComputedStyle(mock).paddingBottom) || 0;
  return last.offsetTop + last.offsetHeight > mock.clientHeight - padBottom + 1;
}

/* Wires one stacking section. Returns a teardown function for single-page apps. */
function initStack(root) {
  const list = root.querySelector('[data-stack-list]');
  const items = Array.from(root.querySelectorAll('[data-stack-item]'));
  if (!list || !items.length) return () => {};
  const cards = items.map(item => item.querySelector('[data-stack-card]'));
  const tabs = items.map(item => item.querySelector('[data-stack-tab]'));
  const mocks = items.map(item => item.querySelector(FIT_SELECTOR));
  const stackMq = media(STACK_QUERY);
  const motionMq = media(MOTION_QUERY);

  let metrics = [];
  let stacking = false;
  let inView = true;
  let listening = false;
  let frame = 0;
  let front = -1;
  let alive = true;

  // Natural (unstuck) offsets inside the list, sticky tops and tab centres, read once per layout change.
  function measure() {
    const listStyle = getComputedStyle(list);
    const gap = parseFloat(listStyle.rowGap) || 0;
    let offset = parseFloat(listStyle.paddingTop) || 0;
    metrics = items.map((item, i) => {
      const style = getComputedStyle(item);
      const tab = tabs[i];
      const card = cards[i];
      const entry = {
        offset,
        stickyTop: parseFloat(style.top) || 0,
        height: Math.max(1, item.offsetHeight),
        tabCenter: tab && card ? tab.offsetLeft + tab.offsetWidth / 2 - card.offsetWidth / 2 : 0,
      };
      offset += item.offsetHeight + (parseFloat(style.marginBottom) || 0) + gap;
      return entry;
    });
    // The class only changes a mask, so toggling it between reads causes no extra layout.
    mocks.forEach(mock => { if (mock) mock.classList.toggle(CLIPPED_CLASS, overflows(mock)); });
  }

  function setFront(index) {
    if (index === front) return;
    front = index;
    items.forEach((item, i) => {
      const on = i === index;
      item.classList.toggle('is-front', on);
      if (!tabs[i]) return;
      if (on) tabs[i].setAttribute('aria-current', 'true');
      else tabs[i].removeAttribute('aria-current');
    });
  }

  function update() {
    frame = 0;
    if (!stacking || !inView || metrics.length !== items.length) return;

    // Read every position first, then write, to avoid layout thrashing.
    const arrival = items.map((item, i) => {
      if (i === 0) return 1;
      const m = metrics[i];
      return smooth(clamp01(1 - (item.getBoundingClientRect().top - m.stickyTop) / m.height));
    });

    let above = 0; // how much of the following cards already covers this one
    for (let i = items.length - 1; i >= 0; i--) {
      const scale = Math.max(MIN_SCALE, 1 - above * SCALE_STEP);
      const dim = Math.min(MAX_DIM, above * DIM_STEP);
      // Counter-shift so the scaled card's tab stays where it was and never slides under its neighbour.
      const shift = metrics[i].tabCenter * (1 - scale) / scale;
      const style = items[i].style;
      style.setProperty('--stack-scale', scale.toFixed(4));
      style.setProperty('--stack-dim', dim.toFixed(3));
      style.setProperty('--tab-shift', shift.toFixed(2) + 'px');
      above += arrival[i];
    }

    let lead = 0;
    arrival.forEach((value, i) => { if (value >= FRONT_AT) lead = i; });
    setFront(lead);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function reset() {
    items.forEach(item => {
      item.style.removeProperty('--stack-scale');
      item.style.removeProperty('--stack-dim');
      item.style.removeProperty('--tab-shift');
    });
    mocks.forEach(mock => { if (mock) mock.classList.remove(CLIPPED_CLASS); });
    setFront(-1);
  }

  function applyMode() {
    stacking = !!stackMq && stackMq.matches;
    if (stacking) { measure(); update(); }
    else reset();
  }

  function setListening(on) {
    if (on === listening) return;
    listening = on;
    if (on) window.addEventListener('scroll', schedule, { passive: true });
    else window.removeEventListener('scroll', schedule);
  }

  // Also runs after web fonts and translated text settle, since both change what fits in a mock.
  function onResize() {
    if (!alive || !stacking) return;
    measure();
    schedule();
  }

  // Tabs jump to the scroll position where their card has just become the front card.
  function onClick(event) {
    const tab = event.target instanceof Element ? event.target.closest('[data-stack-tab]') : null;
    const index = tabs.indexOf(tab);
    if (index < 0) return;
    event.preventDefault();
    let top;
    if (stacking) {
      measure();
      top = list.getBoundingClientRect().top + window.scrollY + metrics[index].offset - metrics[index].stickyTop;
    } else {
      top = items[index].getBoundingClientRect().top + window.scrollY - tab.offsetHeight - JUMP_PADDING;
    }
    if (cards[index]) cards[index].focus({ preventScroll: true });
    window.scrollTo({ top: Math.max(0, top), behavior: motionMq && motionMq.matches ? 'smooth' : 'auto' });
  }

  /* Mock reveal: cards already on screen start revealed, so nothing waits on an animation at load. */
  const reveal = card => { if (card) card.classList.add('is-revealed'); };
  let revealIo = null;
  if (motionMq && motionMq.matches && 'IntersectionObserver' in window) {
    const limit = window.innerHeight * REVEAL_AT;
    cards.forEach(card => { if (card && card.getBoundingClientRect().top < limit) reveal(card); });
    revealIo = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      reveal(entry.target);
      revealIo.unobserve(entry.target);
    }), { rootMargin: `0px 0px -${Math.round((1 - REVEAL_AT) * 100)}% 0px` });
    cards.forEach(card => { if (card && !card.classList.contains('is-revealed')) revealIo.observe(card); });
    root.dataset.motion = 'on';
  } else {
    cards.forEach(reveal);
  }

  /* Only listen to scroll while the section is on screen. */
  let viewIo = null;
  if ('IntersectionObserver' in window) {
    viewIo = new IntersectionObserver(entries => {
      inView = entries[entries.length - 1].isIntersecting;
      setListening(inView);
      if (inView) schedule();
      else setFront(-1);
    });
    viewIo.observe(root);
  } else {
    setListening(true);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver === 'function') {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(list);
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('load', onResize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize, () => {});
  list.addEventListener('click', onClick);
  if (stackMq && typeof stackMq.addEventListener === 'function') stackMq.addEventListener('change', applyMode);

  applyMode();

  return function destroy() {
    alive = false;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    setListening(false);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('load', onResize);
    list.removeEventListener('click', onClick);
    if (stackMq && typeof stackMq.removeEventListener === 'function') stackMq.removeEventListener('change', applyMode);
    if (viewIo) viewIo.disconnect();
    if (resizeObserver) resizeObserver.disconnect();
    if (revealIo) revealIo.disconnect();
    reset();
    delete root.dataset.motion;
  };
}

document.querySelectorAll(STACK_ROOT).forEach(initStack);
