/* Mega Footer with Brand Reveal — plain JavaScript, no dependencies.
   1) The giant brand rises letter by letter when it enters the screen (the movement itself is CSS).
   2) The newsletter field is validated here and nothing is sent: connect onSubscribe to your own service. */
const FOOTER_SELECTOR = '.fmr';
const REVEAL_AT = 0.35;          // share of the brand that must be on screen before it rises (0..1)
const REPLAY = true;             // true: the brand hides again when it leaves the screen and rises on return
const MESSAGES = {
  missing: 'Enter your email address.',
  invalid: 'That address looks incomplete. Use the format name@company.com.',
  done: 'You are on the list. This demo did not send anything.',
};
/* Called with a valid address. Replace the body with your request; return or throw as your service needs. */
function onSubscribe(email) { /* demo: nothing is sent */ }

(() => {
  const footer = document.querySelector(FOOTER_SELECTOR);
  if (!footer) return;

  /* ---------- brand reveal ---------- */
  const mark = footer.querySelector('.fmr-mark');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (mark && !reduced.matches && 'IntersectionObserver' in window) {
    footer.classList.add('is-armed');
    const io = new IntersectionObserver(([entry]) => {
      const on = entry.isIntersecting && entry.intersectionRatio >= REVEAL_AT;
      if (on) footer.classList.add('is-revealed');
      else if (REPLAY && !entry.isIntersecting) footer.classList.remove('is-revealed');
      if (on && !REPLAY) io.disconnect();
    }, { threshold: [0, REVEAL_AT] });
    io.observe(mark);
  }

  /* ---------- newsletter ---------- */
  const form = footer.querySelector('.fmr-news');
  if (!form) return;
  const input = form.querySelector('input[type="email"]'), msg = form.querySelector('.fmr-msg');
  const say = (text, error) => {
    msg.textContent = window.kxT ? window.kxT(text) : text;   // kxT: AI Library Hub storefront language, absent elsewhere
    msg.classList.toggle('is-error', error);
    if (error) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();                                    // the form never leaves the page
    const email = input.value.trim();
    if (!email) { say(MESSAGES.missing, true); input.focus({ preventScroll: true }); return; }
    if (!input.checkValidity() || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      say(MESSAGES.invalid, true); input.focus({ preventScroll: true }); return;
    }
    onSubscribe(email);
    form.reset();
    say(MESSAGES.done, false);
  });
  input.addEventListener('input', () => { if (input.hasAttribute('aria-invalid')) say('', false); });
})();
