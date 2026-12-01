// Developer portfolio page: theme switch, scroll progress and section spy, project filter, copy email, local clock,
// contribution heatmap, uptime bars and entrance on scroll. One IIFE, no dependencies.
(() => {
  const TIME_ZONE = 'Europe/Lisbon';   // the clock in the hero
  const COPY_RESET_MS = 1800;          // how long a copy button says "Copied"
  const HEAT_WEEKS = 53;               // columns of the contribution grid
  const HEAT_SEED = 20261;             // same seed, same grid on every load
  const UPTIME_BARS = 44;              // bars in the Tidewatch preview
  const UPTIME_WARN = [17, 31];        // bars drawn as incidents
  const REVEAL_STEP_MS = 70;           // stagger between blocks of one section
  const REVEAL_DONE_MS = 2200;         // after this the entrance classes come off, so hover and resting styles are the card's own

  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const t = s => (window.kxT ? window.kxT(s) : s);
  const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  // Theme: starts from the system preference, the button flips it. Nothing is stored.
  const themeBtn = $('#theme');
  const setTheme = dark => {
    root.dataset.theme = dark ? 'dark' : 'light';
    themeBtn.setAttribute('aria-label', t(dark ? 'Switch to light theme' : 'Switch to dark theme'));
  };
  setTheme(matchMedia('(prefers-color-scheme: dark)').matches);
  themeBtn.addEventListener('click', () => setTheme(root.dataset.theme !== 'dark'));

  // Scroll progress under the nav, and the nav link of the section on screen.
  const bar = $('#bar'), links = $$('.nav__links a'), sections = links.map(a => $(a.getAttribute('href')));
  const strip = $('.nav__links');
  let ticking = false, was = -1;
  const onScroll = () => {
    ticking = false;
    const max = root.scrollHeight - innerHeight;
    bar.style.setProperty('--p', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0);
    const line = innerHeight * 0.35;
    let on = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) on = i; });
    links.forEach((a, i) => (i === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    // On phones the links are a strip that scrolls sideways: keep the current one in view.
    if (on !== was) { was = on; if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: on < 0 ? 0 : links[on].offsetLeft - 16, behavior: reduced.matches ? 'auto' : 'smooth' }); }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  // Project filter.
  const cases = $$('#work-list .case'), live = $('#live');
  $$('[data-filter]').forEach(chip => chip.addEventListener('click', () => {
    const f = chip.dataset.filter;
    $$('[data-filter]').forEach(c => c.setAttribute('aria-pressed', c === chip));
    let n = 0;
    cases.forEach(c => { const show = f === 'all' || c.dataset.kind === f; c.hidden = !show; if (show) { n++; c.classList.add('in'); } });
    live.textContent = `${n} ${t(n === 1 ? 'project shown' : 'projects shown')}`;
  }));

  // Copy email, with a fallback for pages without clipboard permission.
  const copy = async text => {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;opacity:0';
    document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch {}
    ta.remove(); return ok;
  };
  $$('[data-copy]').forEach(btn => {
    const label = $('[data-copy-label]', btn), idle = label.textContent;
    let timer;
    btn.addEventListener('click', async () => {
      const ok = await copy(btn.dataset.copy);
      btn.focus(); // the fallback moves focus to a temporary field
      label.textContent = ok ? t('Copied') : btn.dataset.copy;
      live.textContent = t(ok ? 'Copied' : 'Could not copy, select the address');
      clearTimeout(timer); timer = setTimeout(() => { label.textContent = idle; }, COPY_RESET_MS);
    });
  });

  // Local clock.
  const clock = $('#clock'), fmt = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIME_ZONE });
  const tick = () => { clock.textContent = fmt.format(new Date()); };
  tick(); setInterval(tick, 20000);

  // Contribution heatmap: a seeded generator, quieter on weekends, with a few busy streaks.
  let seed = HEAT_SEED;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  let total = 0, html = '';
  for (let w = 0; w < HEAT_WEEKS; w++) {
    const busy = rnd() < 0.3 ? 1.9 : 1;
    for (let d = 0; d < 7; d++) {
      const weekend = d === 0 || d === 6, r = rnd();
      const n = r < (weekend ? 0.62 : 0.14) ? 0 : Math.round(r * r * 9 * busy * (weekend ? 0.5 : 1));
      total += n;
      html += `<i data-l="${n === 0 ? 0 : n < 3 ? 1 : n < 5 ? 2 : n < 8 ? 3 : 4}"></i>`;
    }
  }
  $('#heat').innerHTML = html;
  $('#heat-n').textContent = total.toLocaleString(locale);

  // Uptime bars of the Tidewatch preview.
  $('#up').innerHTML = Array.from({ length: UPTIME_BARS }, (_, i) =>
    `<i${UPTIME_WARN.includes(i) ? ' class="warn"' : ''} style="--i:${i};--h:${UPTIME_WARN.includes(i) ? 46 : 78 + Math.round(rnd() * 22)}%"></i>`).join('');

  // Entrance on scroll. With reduced motion nothing is hidden in the first place.
  if (!reduced.matches && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(list => list.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); setTimeout(() => e.target.classList.remove('rv', 'in'), REVEAL_DONE_MS); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.hero > *, .sec__head, .case, .repos li, .heat, .jobs li, .kitbox, .posts li, .quote, .contact .wrap > *').forEach(el => {
      const i = [...el.parentElement.children].indexOf(el);
      el.style.setProperty('--d', `${Math.min(i, 5) * REVEAL_STEP_MS}ms`);
      el.classList.add('rv'); io.observe(el);
    });
  }
})();
