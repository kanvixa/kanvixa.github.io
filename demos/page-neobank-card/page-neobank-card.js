'use strict';

(() => {
  /* ---------- Options ---------- */
  const TILT_MAX_DEG = 9;              // hero card tilt when the pointer reaches an edge
  const SHEEN_LERP = 0.14;             // share of the remaining distance the sheen covers per frame
  const SHEEN_REST = { x: 0.3, y: 0.24 };
  const SHEEN_ANGLE_BASE = 115;        // deg, also the frozen reduced-motion angle in the stylesheet
  const SHEEN_ANGLE_RANGE = 70;        // deg swept from the left edge to the right edge
  const COUNT_MS = 480;                // monthly cashback count-up duration
  const LIVE_DELAY_MS = 700;           // wait before the screen-reader summary is updated
  const FLAT_RATE = 0.5;               // % of the flat card used in the comparison note
  const CAROUSEL_MOBILE_QUERY = '(max-width: 759px)'; // keep in sync with the stylesheet
  const CAROUSEL_START = 2;            // centred screen on wide viewports (Home)
  const SWIPE_PX = 40;
  const SIGNUP_DELAY_MS = 700;
  const REVEAL_MARGIN = '0px 0px 6% 0px'; // reveal slightly before a block enters, so it is never caught blank

  // Share of monthly spend per category; ids match data-bar in the markup.
  const SPEND_MIX = [
    { id: 'groceries', share: 0.30 },
    { id: 'dining', share: 0.18 },
    { id: 'travel', share: 0.14 },
    { id: 'transport', share: 0.10 },
    { id: 'bills', share: 0.08 },
    { id: 'other', share: 0.20 },
  ];
  // Cashback % per category and monthly cap in dollars; caps match the plan cards.
  const PLANS = {
    core: { name: 'Core', cap: 15, next: 'plus', rates: { groceries: 1, dining: 1, travel: 0.5, transport: 0.5, bills: 0.5, other: 0.5 } },
    plus: { name: 'Plus', cap: 60, next: 'metal', rates: { groceries: 3, dining: 2, travel: 2, transport: 1, bills: 1, other: 1 } },
    metal: { name: 'Metal', cap: 200, next: null, rates: { groceries: 4, dining: 4, travel: 5, transport: 2, bills: 2, other: 1.5 } },
  };

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fill = (tpl, map) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // Amounts stay US dollars in US format to match the static copy; percentages follow the page language.
  const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
  const money0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const pct2 = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const pctShort = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
  const fmtFlexible = v => (Number.isInteger(v) ? money0.format(v) : money.format(v));
  const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
  const onMedia = (mq, fn) => {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', fn);
    else if (typeof mq.addListener === 'function') mq.addListener(fn);
  };
  const reduced = media('(prefers-reduced-motion: reduce)');
  const hasIO = 'IntersectionObserver' in window;

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = document.querySelector('[data-nav]');
    if (!nav) return;
    const toggle = nav.querySelector('[data-nav-toggle]');
    const menu = nav.querySelector('#nav-menu');
    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Pause CSS loops off screen and in hidden tabs ---------- */
  function initLoops() {
    const root = document.documentElement;
    document.addEventListener('visibilitychange', () => root.classList.toggle('tab-hidden', document.hidden));
    if (!hasIO) return;
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => e.target.classList.toggle('is-paused', !e.isIntersecting));
    });
    document.querySelectorAll('[data-loop]').forEach(el => io.observe(el));
  }

  /* ---------- Reveal on scroll ---------- */
  function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!hasIO) { items.forEach(el => el.classList.add('is-in')); return; }
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { rootMargin: REVEAL_MARGIN, threshold: 0 });
    items.forEach(el => io.observe(el));
  }

  /* ---------- Hero card: flip and pointer sheen ---------- */
  function initCard() {
    const tilt = document.querySelector('[data-card-tilt]');
    const card = tilt && tilt.querySelector('[data-card]');
    if (!card) return;

    // A native button: click, Enter and Space all flip it.
    card.addEventListener('click', () => {
      const flipped = card.getAttribute('aria-pressed') !== 'true';
      card.setAttribute('aria-pressed', String(flipped));
      tilt.classList.toggle('is-flipped', flipped);
    });

    const rest = () => ({ x: SHEEN_REST.x, y: SHEEN_REST.y, rx: 0, ry: 0 });
    let cur = rest();
    let target = rest();
    let raf = 0;

    const apply = () => {
      const s = tilt.style;
      s.setProperty('--mx', `${(cur.x * 100).toFixed(2)}%`);
      s.setProperty('--my', `${(cur.y * 100).toFixed(2)}%`);
      s.setProperty('--sheen-p', `${(cur.x * 100).toFixed(2)}%`);
      s.setProperty('--sheen-a', `${(SHEEN_ANGLE_BASE + (cur.x - 0.5) * SHEEN_ANGLE_RANGE).toFixed(1)}deg`);
      s.setProperty('--rx', `${cur.rx.toFixed(2)}deg`);
      s.setProperty('--ry', `${cur.ry.toFixed(2)}deg`);
    };
    // Eases toward the target and stops as soon as it arrives: no idle loop.
    const step = () => {
      raf = 0;
      let moving = false;
      for (const k of Object.keys(cur)) {
        const d = target[k] - cur[k];
        if (Math.abs(d) > 0.001) { cur[k] += d * SHEEN_LERP; moving = true; } else cur[k] = target[k];
      }
      apply();
      if (moving && !document.hidden) raf = requestAnimationFrame(step);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(step); };

    card.addEventListener('pointermove', e => {
      if (reduced.matches) return;
      const r = card.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = clamp((e.clientX - r.left) / r.width, 0, 1);
      const y = clamp((e.clientY - r.top) / r.height, 0, 1);
      target = { x, y, rx: (0.5 - y) * 2 * TILT_MAX_DEG, ry: (x - 0.5) * 2 * TILT_MAX_DEG };
      kick();
    });
    card.addEventListener('pointerleave', () => {
      if (reduced.matches) return;
      target = rest();
      kick();
    });

    const reset = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      cur = rest();
      target = rest();
      ['--mx', '--my', '--sheen-p', '--sheen-a', '--rx', '--ry'].forEach(p => tilt.style.removeProperty(p));
    };
    onMedia(reduced, reset);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden || !raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
      cur = { ...target };
      apply();
    });
  }

  /* ---------- Cashback calculator ---------- */
  function niceCeil(v) {
    if (!(v > 0)) return 1;
    const exp = 10 ** Math.floor(Math.log10(v));
    const f = v / exp;
    const n = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
    return n * exp;
  }

  function initCalculator() {
    const root = document.querySelector('[data-calc]');
    if (!root) return;
    const q = s => root.querySelector(s);
    const range = q('[data-calc-range]');
    const out = {
      spend: q('[data-calc-spend]'),
      monthly: q('[data-calc-monthly]'),
      yearly: q('[data-calc-yearly]'),
      rate: q('[data-calc-rate]'),
      note: q('[data-calc-note]'),
      live: q('[data-calc-live]'),
    };
    const bars = new Map(Array.from(root.querySelectorAll('[data-bar]'), el => [el.dataset.bar, el]));
    const ticks = root.querySelectorAll('[data-tick]');
    const min = Number(range.min);
    const max = Number(range.max);
    let shown = null;
    let countRaf = 0;
    let liveTimer = 0;

    const showMonthly = to => {
      cancelAnimationFrame(countRaf);
      if (shown === null || reduced.matches || document.hidden) {
        shown = to;
        out.monthly.textContent = money.format(to);
        return;
      }
      const from = shown;
      const t0 = performance.now();
      const step = now => {
        const p = Math.min(1, (now - t0) / COUNT_MS);
        shown = from + (to - from) * (1 - (1 - p) ** 3);
        out.monthly.textContent = money.format(shown);
        countRaf = p < 1 ? requestAnimationFrame(step) : 0;
      };
      countRaf = requestAnimationFrame(step);
    };

    const update = announce => {
      const spend = Number(range.value);
      const checked = root.querySelector('input[name="plan"]:checked');
      const plan = PLANS[checked ? checked.value : 'plus'];
      const raw = SPEND_MIX.map(c => spend * c.share * plan.rates[c.id] / 100);
      const total = raw.reduce((a, b) => a + b, 0);
      const capped = total > plan.cap;
      const monthly = Math.min(total, plan.cap);
      const k = total > 0 ? monthly / total : 0;
      const values = raw.map(v => v * k);
      const peak = Math.max(...values);
      const top = niceCeil(peak);

      SPEND_MIX.forEach((c, i) => {
        const bar = bars.get(c.id);
        if (!bar) return;
        bar.style.setProperty('--h', (values[i] / top).toFixed(4));
        bar.classList.toggle('is-top', values[i] === peak && peak > 0);
        bar.querySelector('[data-bar-value]').textContent = money.format(values[i]);
      });
      ticks.forEach(t => { t.textContent = fmtFlexible(top * Number(t.dataset.tick) / 2); });

      range.style.setProperty('--fill', `${((spend - min) / (max - min) * 100).toFixed(2)}%`);
      range.setAttribute('aria-valuetext', fill(T('{amount} a month'), { amount: money0.format(spend) }));
      out.spend.textContent = money0.format(spend);
      out.yearly.textContent = money.format(monthly * 12);
      out.rate.textContent = `${pct2.format(spend > 0 ? monthly / spend * 100 : 0)}%`;

      const next = plan.next ? PLANS[plan.next] : null;
      if (capped && next) {
        out.note.textContent = fill(T('You hit the {cap} monthly cap. {plan} lifts it to {nextCap}.'),
          { cap: money0.format(plan.cap), plan: next.name, nextCap: money0.format(next.cap) });
      } else if (capped) {
        out.note.textContent = fill(T('You hit the {cap} monthly cap, the highest we offer.'), { cap: money0.format(plan.cap) });
      } else {
        const diff = Math.max(0, (monthly - spend * FLAT_RATE / 100) * 12);
        out.note.textContent = fill(T('{diff} more a year than a flat {flat} card.'), { diff: money.format(diff), flat: `${pctShort.format(FLAT_RATE)}%` });
      }
      root.classList.toggle('is-capped', capped);
      showMonthly(monthly);

      if (announce) {
        clearTimeout(liveTimer);
        liveTimer = setTimeout(() => {
          out.live.textContent = fill(T('{monthly} cashback a month, {yearly} a year, on the {plan} plan.'),
            { monthly: money.format(monthly), yearly: money.format(monthly * 12), plan: plan.name });
        }, LIVE_DELAY_MS);
      }
    };

    range.addEventListener('input', () => update(true));
    root.querySelectorAll('input[name="plan"]').forEach(r => r.addEventListener('change', () => update(true)));
    update(false);
  }

  /* ---------- App screens carousel ---------- */
  function initCarousel() {
    const root = document.querySelector('[data-carousel]');
    if (!root) return;
    const track = root.querySelector('[data-track]');
    const slides = Array.from(track.querySelectorAll('[data-slide]'));
    const dots = Array.from(root.querySelectorAll('[data-dot]'));
    const prev = root.querySelector('[data-prev]');
    const next = root.querySelector('[data-next]');
    const mobile = media(CAROUSEL_MOBILE_QUERY);
    const last = slides.length - 1;
    let index = mobile.matches ? 0 : Math.min(CAROUSEL_START, last);
    let syncRaf = 0;
    let swipeX = null;
    let swiped = false;

    const render = () => {
      slides.forEach((slide, i) => {
        const o = i - index;
        const a = Math.abs(o);
        slide.style.setProperty('--o', String(o));
        slide.style.setProperty('--ao', String(a));
        slide.style.zIndex = String(slides.length - a);
        slide.classList.toggle('is-active', o === 0);
        slide.classList.toggle('is-far', a > 2);
      });
      dots.forEach((d, i) => d.setAttribute('aria-current', i === index ? 'true' : 'false'));
      // aria-disabled instead of disabled keeps keyboard focus on the button at either end.
      prev.setAttribute('aria-disabled', String(index === 0));
      next.setAttribute('aria-disabled', String(index === last));
    };
    const scrollToIndex = smooth => {
      const s = slides[index];
      track.scrollTo({
        left: s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2,
        behavior: smooth && !reduced.matches ? 'smooth' : 'auto',
      });
    };
    const go = (i, smooth = true) => {
      index = clamp(i, 0, last);
      render();
      if (mobile.matches) scrollToIndex(smooth);
    };

    prev.addEventListener('click', () => go(index - 1));
    next.addEventListener('click', () => go(index + 1));
    dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
    root.addEventListener('keydown', e => {
      const map = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last };
      if (!(e.key in map)) return;
      e.preventDefault();
      go(map[e.key]);
    });

    // Phones: the row scrolls natively with scroll-snap; the nearest-to-centre slide becomes current.
    track.addEventListener('scroll', () => {
      if (!mobile.matches || syncRaf) return;
      syncRaf = requestAnimationFrame(() => {
        syncRaf = 0;
        const centre = track.scrollLeft + track.clientWidth / 2;
        let best = index;
        let dist = Infinity;
        slides.forEach((s, i) => {
          const d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - centre);
          if (d < dist) { dist = d; best = i; }
        });
        if (best !== index) { index = best; render(); }
      });
    }, { passive: true });

    // Wider screens: swipe the stacked carousel, or click a side screen to bring it forward.
    track.addEventListener('pointerdown', e => {
      if (mobile.matches || e.button !== 0) return;
      swipeX = e.clientX;
      swiped = false;
    });
    track.addEventListener('pointerup', e => {
      if (swipeX === null) return;
      const dx = e.clientX - swipeX;
      swipeX = null;
      if (Math.abs(dx) > SWIPE_PX) { swiped = true; go(index + (dx < 0 ? 1 : -1)); }
    });
    track.addEventListener('pointercancel', () => { swipeX = null; });
    slides.forEach((s, i) => s.addEventListener('click', () => {
      if (swiped) { swiped = false; return; }
      if (!mobile.matches && i !== index) go(i);
    }));

    onMedia(mobile, () => {
      render();
      if (mobile.matches) requestAnimationFrame(() => scrollToIndex(false));
    });
    render();
    if (mobile.matches) requestAnimationFrame(() => scrollToIndex(false));
  }

  /* ---------- Security: card controls ---------- */
  function initSecurity() {
    const root = document.querySelector('[data-controls]');
    if (!root) return;
    const card = root.querySelector('[data-mini-card]');
    const status = root.querySelector('[data-controls-status]');
    const switches = root.querySelectorAll('[data-control]');
    const state = {};

    const message = () => {
      if (state.freeze) return T('Card frozen. Every payment is declined until you unfreeze it.');
      if (!state.online && !state.contactless) return T('Online and contactless payments are off. Chip and PIN still works.');
      if (!state.online) return T('Online payments are off. In-store payments still work.');
      if (!state.contactless) return T('Contactless is off. Insert the card or pay online.');
      return T('Card active. All payment types are allowed.');
    };
    const render = () => {
      card.classList.toggle('is-frozen', !!state.freeze);
      root.classList.toggle('is-frozen', !!state.freeze);
      status.textContent = message();
    };
    switches.forEach(sw => {
      state[sw.dataset.control] = sw.getAttribute('aria-checked') === 'true';
      sw.addEventListener('click', () => {
        const on = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', String(on));
        state[sw.dataset.control] = on;
        render();
      });
    });
    render();
  }

  /* ---------- Plans: billing toggle ---------- */
  function initPricing() {
    const sw = document.querySelector('[data-billing]');
    if (!sw) return;
    const prices = document.querySelectorAll('[data-price]');
    const render = (yearly, bump) => {
      prices.forEach(el => {
        const m = Number(el.dataset.monthly);
        const y = Number(el.dataset.yearly);
        const note = el.closest('.plan').querySelector('[data-price-note]');
        el.textContent = fmtFlexible(yearly ? Math.round(y / 12 * 100) / 100 : m);
        note.textContent = m === 0 ? T('Free forever')
          : yearly ? fill(T('Billed {amount} once a year'), { amount: money0.format(y) })
          : T('Billed monthly');
        if (bump && m > 0) {
          el.classList.remove('is-bump');
          void el.offsetWidth; // restart the keyframe
          el.classList.add('is-bump');
        }
      });
    };
    sw.addEventListener('click', () => {
      const on = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', String(on));
      render(on, true);
    });
    render(false, false);
  }

  /* ---------- Sign-up form (demo only, nothing is sent) ---------- */
  function initSignup() {
    const form = document.querySelector('[data-signup]');
    if (!form) return;
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const label = form.querySelector('[data-signup-label]');
    const msg = form.querySelector('[data-signup-msg]');
    let timer = 0;

    form.addEventListener('submit', e => {
      e.preventDefault();
      const value = input.value.trim();
      const ok = value !== '' && input.checkValidity();
      input.setAttribute('aria-invalid', String(!ok));
      form.classList.toggle('is-error', !ok);
      form.classList.remove('is-done');
      if (!ok) {
        msg.textContent = T('Enter a valid email address, like you@example.com.');
        input.focus();
        return;
      }
      clearTimeout(timer);
      button.disabled = true;
      label.textContent = T('Sending…');
      timer = setTimeout(() => {
        button.disabled = false;
        label.textContent = T('Get started');
        form.classList.add('is-done');
        msg.textContent = fill(T('You are on the list. A sign-up link is on its way to {email}.'), { email: value });
      }, SIGNUP_DELAY_MS);
    });
  }

  initNav();
  initLoops();
  initReveal();
  initCard();
  initCalculator();
  initCarousel();
  initSecurity();
  initPricing();
  initSignup();
})();
