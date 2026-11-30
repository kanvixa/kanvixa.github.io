'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-tsc]';
  const INTERVAL_MS = 7000;   // how long a story stays up while autoplay runs
  const LEAVE_MS = 240;       // blur-out of the outgoing story; copied into --tsc-leave
  const SWIPE_PX = 48;        // horizontal travel that counts as a swipe
  const MAX_FRAME_MS = 100;   // caps the timer step after a stalled frame

  const T = typeof window.kxT === 'function' ? window.kxT : s => s;

  /* ---------- Content (fictional customers) ---------- */
  const TESTIMONIALS = [
    {
      name: 'Amara Okafor',
      role: 'Head of Support',
      company: 'Trevalo Freight',
      industry: 'Logistics',
      logo: 'trevalo',
      quote: 'Monday mornings used to mean four hundred shipment emails and a lot of guesswork. Calvessa sorts every thread by lane and urgency before we log in, so our first hour goes to customers instead of triage.',
      metric: { value: '41%', label: 'faster first replies', before: { text: '3h 10m', n: 190 }, after: { text: '1h 52m', n: 112 }, period: 'First 90 days' },
      face: { bg: '#FFD6C9', skin: '#8D5524', hair: 'curly', hairColor: '#1F1F1F', shirt: '#2D1B69' },
      spot: [18, 22],
    },
    {
      name: 'Diego Varela',
      role: 'Patient Support Lead',
      company: 'Veyrin Health',
      industry: 'Healthcare',
      logo: 'veyrin',
      quote: 'People write to us when they are worried. Suggested replies and one shared inbox let six of us sound calm, consistent and genuinely human, even at two in the morning.',
      metric: { value: '96%', label: 'patient satisfaction score', before: { text: '81%', n: 81 }, after: { text: '96%', n: 96 }, period: 'Q3 compared with Q1' },
      face: { bg: '#CFC4F5', skin: '#C68642', hair: 'short', hairColor: '#2B1A12', shirt: '#FF7A59', glasses: true },
      spot: [78, 16],
    },
    {
      name: 'Hana Sato',
      role: 'VP of Customer Experience',
      company: 'Strummly',
      industry: 'Creator platform',
      logo: 'strummly',
      quote: 'Creators expect answers in minutes, not days. Skill-based routing puts the right specialist on every ticket, and our backlog went from three days to zero in a single quarter.',
      metric: { value: '2.6×', label: 'tickets resolved per agent', before: { text: '18 a day', n: 18 }, after: { text: '47 a day', n: 47 }, period: 'Six months after launch' },
      face: { bg: '#FFB199', skin: '#F1C27D', hair: 'long', hairColor: '#1F1F1F', shirt: '#2D1B69' },
      spot: [30, 86],
    },
    {
      name: 'Tomás Lindqvist',
      role: 'Service Operations Manager',
      company: 'Obrena Bank',
      industry: 'Digital banking',
      logo: 'obrena',
      quote: 'Compliance used to slow down every reply. Now approved macros and a full audit trail live inside the conversation, so agents answer with confidence and our reviewers finally sleep at night.',
      metric: { value: '58%', label: 'fewer compliance escalations', before: { text: '212 a month', n: 212 }, after: { text: '89 a month', n: 89 }, period: 'Year over year' },
      face: { bg: '#FFE6A8', skin: '#FFDBAC', hair: 'side', hairColor: '#B7793D', shirt: '#1F1F1F', glasses: true },
      spot: [68, 80],
    },
    {
      name: 'Priya Raman',
      role: 'Co-founder',
      company: 'Raddovi Mobility',
      industry: 'Micromobility',
      logo: 'raddovi',
      quote: 'We switched over on a Friday afternoon and nobody noticed except our riders. Replies got faster, the tone got warmer, and I stopped answering tickets from my phone at dinner.',
      metric: { value: '1h 04m', label: 'median time to resolution', before: { text: '6h 40m', n: 400 }, after: { text: '1h 04m', n: 64 }, period: 'First 60 days' },
      face: { bg: '#9B8BE0', skin: '#A86B3C', hair: 'bun', hairColor: '#2B1A12', shirt: '#FFF8F1' },
      spot: [12, 62],
    },
    {
      name: 'Léa Fontaine',
      role: 'Community Manager',
      company: 'Plimsk Studio',
      industry: 'Design tools',
      logo: 'plimsk',
      quote: 'Calvessa turned our help center into something people actually read. Half of our questions now get answered before anyone opens a ticket, and the other half arrive with context.',
      metric: { value: '52%', label: 'questions solved by self-service', before: { text: '14%', n: 14 }, after: { text: '52%', n: 52 }, period: 'Since the help center relaunch' },
      face: { bg: '#FFE0D4', skin: '#E8B98E', hair: 'buzz', hairColor: '#C2410C', shirt: '#7C5CE0' },
      spot: [84, 44],
    },
  ];

  /* ---------- Drawn marks ---------- */
  const LOGOS = {
    trevalo: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 4a8 8 0 0 1 0 16z"/></svg>',
    veyrin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M4.5 19.5C4.5 10.5 10 4.5 19.5 4.5c0 9.5-6 15-15 15z"/></svg>',
    strummly: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3.5" y="9" width="3.2" height="6" rx="1.6"/><rect x="8.4" y="4.5" width="3.2" height="15" rx="1.6"/><rect x="13.3" y="7.5" width="3.2" height="9" rx="1.6"/><rect x="18.2" y="10" width="3.2" height="4" rx="1.6"/></svg>',
    obrena: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6.5" y="6.5" width="11" height="11" rx="2" transform="rotate(45 12 12)"/></svg>',
    raddovi: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.5 18 12 5.5 20.5 18h-5.2L12 13.1 8.7 18z"/></svg>',
    plimsk: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="4" y="4.5" width="16" height="4" rx="2"/><rect x="4" y="10.5" width="11" height="4" rx="2"/><rect x="4" y="16.5" width="6" height="4" rx="2"/></svg>',
  };

  const HAIR_BACK = {
    long: c => `<path d="M19.5 30c0-9 5-15.5 12.5-15.5S44.5 21 44.5 30v14c-3 2-7.5 3-12.5 3s-9.5-1-12.5-3z" fill="${c}"/>`,
    curly: c => `<g fill="${c}"><circle cx="21" cy="25" r="5.2"/><circle cx="24.5" cy="19.5" r="5.2"/><circle cx="29.5" cy="16" r="5.2"/><circle cx="34.5" cy="16" r="5.2"/><circle cx="39.5" cy="19.5" r="5.2"/><circle cx="43" cy="25" r="5.2"/></g>`,
    bun: c => `<circle cx="32" cy="12.5" r="5.4" fill="${c}"/>`,
  };
  const HAIR_FRONT = {
    short: c => `<path d="M20.6 27.5C20.2 20 25 15.5 32 15.5S43.8 20 43.4 27.5c-2.4-3.6-6.6-5.6-11.4-5.6s-9 2-11.4 5.6z" fill="${c}"/>`,
    long: c => `<path d="M21 27.5c.8-7 5.2-11.5 11-11.5 5.6 0 10.2 4.5 11 11.5-4.6-.6-8.4-3-11-6.6-2.6 3.6-6.4 6-11 6.6z" fill="${c}"/>`,
    curly: c => `<path d="M21.5 24c1.5-5 5.5-8 10.5-8s9 3 10.5 8c-3-1.6-6.6-2.4-10.5-2.4S24.5 22.4 21.5 24z" fill="${c}"/>`,
    bun: c => `<path d="M21 26.5C21 20 25.8 16 32 16s11 4 11 10.5c-3.2-2.6-7-3.6-11-3.6s-7.8 1-11 3.6z" fill="${c}"/>`,
    side: c => `<path d="M20.8 29C19.8 21 24.6 15.5 32 15.5c6.6 0 11.4 4.2 11.4 10.6-5.8.2-11.6-1.6-15.2-5.4-1.2 3.6-3.8 6.4-7.4 8.3z" fill="${c}"/>`,
    buzz: c => `<path d="M21.4 25.6c.9-5.8 5.1-9.6 10.6-9.6s9.7 3.8 10.6 9.6c-3-1.4-6.6-2.1-10.6-2.1s-7.6.7-10.6 2.1z" fill="${c}" opacity=".88"/>`,
  };

  function faceSVG(f) {
    const back = HAIR_BACK[f.hair] ? HAIR_BACK[f.hair](f.hairColor) : '';
    const front = HAIR_FRONT[f.hair] ? HAIR_FRONT[f.hair](f.hairColor) : '';
    const glasses = f.glasses
      ? '<g fill="none" stroke="#1F1F1F" stroke-width="1.6"><circle cx="27.6" cy="29.5" r="3.4"/><circle cx="36.4" cy="29.5" r="3.4"/><path d="M31 29.5h2"/></g>'
      : '';
    return `<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" fill="${f.bg}"/>
      <path d="M8 66c2-12 11-18.5 24-18.5S54 54 56 66z" fill="${f.shirt}"/>
      ${back}
      <rect x="28" y="34" width="8" height="13" rx="3.5" fill="${f.skin}"/>
      <rect x="28" y="38" width="8" height="3" fill="#000" opacity=".12"/>
      <circle cx="21.2" cy="29.5" r="2.4" fill="${f.skin}"/>
      <circle cx="42.8" cy="29.5" r="2.4" fill="${f.skin}"/>
      <circle cx="32" cy="28" r="11" fill="${f.skin}"/>
      ${front}${glasses}
    </svg>`;
  }

  const pad = n => String(n).padStart(2, '0');
  const isKeyboardFocus = el => { try { return el.matches(':focus-visible'); } catch { return false; } };

  /* ---------- Carousel ---------- */
  function mount(root, items = TESTIMONIALS) {
    const q = sel => root.querySelector(sel);
    const carousel = q('[data-tsc-carousel]');
    const panel = q('[data-tsc-panel]');
    const slide = q('[data-tsc-slide]');
    const stage = q('[data-tsc-stage]');
    const quote = q('[data-tsc-quote]');
    const quoteSr = q('[data-tsc-quote-sr]');
    const face = q('[data-tsc-face]');
    const bylineEl = q('[data-tsc-byline]');
    const logoEl = q('[data-tsc-logo]');
    const companyEl = q('[data-tsc-company]');
    const valueEl = q('[data-tsc-value]');
    const labelEl = q('[data-tsc-label]');
    const beforeEl = q('[data-tsc-before]');
    const afterEl = q('[data-tsc-after]');
    const beforeBar = q('[data-tsc-before-bar]');
    const afterBar = q('[data-tsc-after-bar]');
    const periodEl = q('[data-tsc-period]');
    const people = q('[data-tsc-people]');
    const indexEl = q('[data-tsc-index]');
    const totalEl = q('[data-tsc-total]');
    const prevBtn = q('[data-tsc-prev]');
    const nextBtn = q('[data-tsc-next]');
    const toggleBtn = q('[data-tsc-toggle]');
    const toggleText = q('[data-tsc-toggle-text]');

    const count = items.length;
    const ac = new AbortController();
    const on = (target, type, fn, opts) => target.addEventListener(type, fn, Object.assign({}, opts, { signal: ac.signal }));
    const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    let reduced = !!(motionQuery && motionQuery.matches);
    let current = 0;
    let playing = !reduced;
    let elapsed = 0;
    let last = 0;
    let raf = 0;
    let swapTimer = 0;
    let inView = true;
    let hoverHold = false;
    let focusHold = false;

    root.style.setProperty('--tsc-leave', LEAVE_MS + 'ms');
    carousel.setAttribute('aria-roledescription', T('carousel'));
    slide.setAttribute('aria-roledescription', T('slide'));
    totalEl.textContent = pad(count);

    for (const item of items) {
      const ghost = document.createElement('p');
      ghost.className = 'tsc__ghost';
      ghost.setAttribute('aria-hidden', 'true');
      ghost.textContent = T(item.quote);
      stage.append(ghost);
    }

    const persons = items.map((item, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tsc__person';
      b.setAttribute('aria-label', T('Show story from {name}').replace('{name}', item.name));
      b.innerHTML = `<span class="tsc__person-face">${faceSVG(item.face)}</span>
        <svg class="tsc__ring" viewBox="0 0 68 68" aria-hidden="true" focusable="false">
          <circle class="tsc__ring-track" cx="34" cy="34" r="32" pathLength="100"/>
          <circle class="tsc__ring-progress" cx="34" cy="34" r="32" pathLength="100"/>
        </svg>`;
      on(b, 'click', () => goTo(i));
      people.append(b);
      return b;
    });
    const rings = persons.map(b => b.querySelector('.tsc__ring-progress'));

    function fill(item, index) {
      const text = T(item.quote);
      const frag = document.createDocumentFragment();
      text.split(/\s+/).filter(Boolean).forEach((word, i) => {
        const span = document.createElement('span');
        span.className = 'tsc__word';
        span.style.setProperty('--i', i);
        span.textContent = word;
        frag.append(span, ' ');
      });
      quote.replaceChildren(frag);
      quoteSr.textContent = text;

      // Proper names stay as written; they are always combined with translated text.
      face.innerHTML = faceSVG(item.face);
      bylineEl.textContent = `${item.name}\n${T(item.role)} · ${item.company}`;
      logoEl.innerHTML = LOGOS[item.logo] || '';
      companyEl.textContent = `${item.company} · ${T(item.industry)}`;

      const m = item.metric;
      const max = Math.max(m.before.n, m.after.n) || 1;
      valueEl.textContent = T(m.value);
      labelEl.textContent = T(m.label);
      beforeEl.textContent = T(m.before.text);
      afterEl.textContent = T(m.after.text);
      beforeBar.style.setProperty('--w', (m.before.n / max).toFixed(3));
      afterBar.style.setProperty('--w', (m.after.n / max).toFixed(3));
      periodEl.textContent = T(m.period);

      slide.setAttribute('aria-label', T('{n} of {total}').replace('{n}', index + 1).replace('{total}', count));
    }

    function show(animate) {
      fill(items[current], current);
      slide.classList.remove('is-revealing');
      if (!animate) return;
      void slide.offsetWidth; // restart the reveal keyframes on reused elements
      slide.classList.add('is-revealing');
    }

    function drawProgress() {
      rings[current].style.strokeDashoffset = String(100 - Math.min(elapsed / INTERVAL_MS, 1) * 100);
    }

    function syncNav() {
      persons.forEach((b, i) => {
        if (i === current) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
        rings[i].style.strokeDashoffset = '100';
      });
      indexEl.textContent = pad(current + 1);
      const [x, y] = items[current].spot;
      panel.style.setProperty('--tsc-spot-x', x + '%');
      panel.style.setProperty('--tsc-spot-y', y + '%');
      drawProgress();
    }

    function goTo(index) {
      const next = ((index % count) + count) % count;
      if (next === current) return;
      current = next;
      elapsed = 0;
      last = 0;
      syncNav();
      clearTimeout(swapTimer);
      if (reduced) { show(true); return; }
      slide.classList.remove('is-revealing');
      slide.classList.add('is-leaving');
      swapTimer = setTimeout(() => {
        slide.classList.remove('is-leaving');
        show(true);
      }, LEAVE_MS);
    }

    /* Autoplay timer: advances only while playing, visible, on screen and not held by hover or keyboard focus. */
    const shouldRun = () => playing && inView && !document.hidden && !hoverHold && !focusHold;

    function tick(now) {
      raf = 0;
      if (!shouldRun()) { last = 0; return; }
      if (last) elapsed += Math.min(now - last, MAX_FRAME_MS);
      last = now;
      if (elapsed >= INTERVAL_MS) goTo(current + 1);
      else drawProgress();
      raf = requestAnimationFrame(tick);
    }

    function schedule() {
      if (shouldRun()) {
        if (!raf) { last = 0; raf = requestAnimationFrame(tick); }
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        last = 0;
      }
    }

    function setPlaying(value) {
      playing = value;
      toggleBtn.dataset.playing = String(value);
      toggleText.textContent = T(value ? 'Pause' : 'Play');
      toggleBtn.setAttribute('aria-label', T(value ? 'Pause story rotation' : 'Play story rotation'));
      panel.setAttribute('aria-live', value ? 'off' : 'polite');
      schedule();
    }

    on(prevBtn, 'click', () => goTo(current - 1));
    on(nextBtn, 'click', () => goTo(current + 1));
    on(toggleBtn, 'click', () => setPlaying(!playing));

    on(people, 'keydown', e => {
      const targets = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: count - 1 };
      if (!(e.key in targets)) return;
      e.preventDefault();
      goTo(targets[e.key]);
      persons[current].focus();
    });

    on(panel, 'pointerenter', e => { if (e.pointerType === 'mouse') { hoverHold = true; schedule(); } });
    on(panel, 'pointerleave', e => { if (e.pointerType === 'mouse') { hoverHold = false; schedule(); } });

    // Keyboard focus inside the carousel holds the rotation; the play/pause button itself does not.
    on(carousel, 'focusin', e => { focusHold = e.target !== toggleBtn && isKeyboardFocus(e.target); schedule(); });
    on(carousel, 'focusout', () => { focusHold = false; schedule(); });

    let startX = 0;
    let startY = 0;
    let tracking = false;
    on(panel, 'pointerdown', e => {
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      tracking = true;
      startX = e.clientX;
      startY = e.clientY;
    });
    on(panel, 'pointerup', e => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) >= SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.2) goTo(current + (dx < 0 ? 1 : -1));
    });
    on(panel, 'pointercancel', () => { tracking = false; });

    on(document, 'visibilitychange', schedule);

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        inView = entries[entries.length - 1].isIntersecting;
        schedule();
      }, { threshold: 0.25 });
      io.observe(carousel);
    }

    if (motionQuery && typeof motionQuery.addEventListener === 'function') {
      on(motionQuery, 'change', e => {
        reduced = e.matches;
        if (reduced) setPlaying(false);
      });
    }

    syncNav();
    show(false);
    setPlaying(playing);

    return {
      goTo,
      setPlaying,
      destroy() {
        ac.abort();
        if (io) io.disconnect();
        if (raf) cancelAnimationFrame(raf);
        clearTimeout(swapTimer);
        raf = 0;
        playing = false;
      },
    };
  }

  document.querySelectorAll(ROOT_SELECTOR).forEach(root => {
    root.spotlightCarousel = mount(root);
  });
})();
