/* Pricing Toggle Cards — plain JavaScript, no dependencies.
   The prices live in the markup: data-monthly and data-annual on each .ptc-price__num and .ptc-billed.
   This script flips the switch, counts each price to its new value and announces the change. */
const ROOT_SELECTOR = '.ptc';
const COUNT_MS = 600;            // duration of the price count; 0 swaps the numbers at once
const START_ANNUAL = false;      // true shows annual prices on load
const STATUS_TEXT = {            // announced to screen readers after each change
  monthly: 'Showing monthly prices.',
  annual: 'Showing annual prices, per seat each month.',
};

(() => {
  const root = document.querySelector(ROOT_SELECTOR);
  const toggle = root && root.querySelector('.ptc-switch');
  if (!toggle) return;
  const status = root.querySelector('#ptc-status');
  const prices = [...root.querySelectorAll('.ptc-price__num')];
  const notes = [...root.querySelectorAll('.ptc-billed')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;

  function setBilling(annual, animate) {
    const key = annual ? 'annual' : 'monthly';
    toggle.setAttribute('aria-checked', String(annual));
    root.dataset.billing = key;
    notes.forEach((el) => { el.textContent = el.dataset[key]; });
    if (animate && status) status.textContent = STATUS_TEXT[key];

    cancelAnimationFrame(raf);
    const from = prices.map((el) => Number(el.textContent) || 0);
    const to = prices.map((el) => Number(el.dataset[key]));
    const write = (k) => prices.forEach((el, i) => { el.textContent = Math.round(from[i] + (to[i] - from[i]) * k); });
    if (!animate || reduced.matches || COUNT_MS <= 0) { write(1); return; }
    const t0 = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / COUNT_MS);
      write(1 - Math.pow(1 - p, 3));       // slows down at the end
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  toggle.addEventListener('click', () => setBilling(toggle.getAttribute('aria-checked') !== 'true', true));
  setBilling(START_ANNUAL, false);
})();
