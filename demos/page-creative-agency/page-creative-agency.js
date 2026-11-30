'use strict';

/* Brennara Studio · creative agency landing page.
   Generative covers and portraits, fullscreen menu, work filter, case dialog, services accordion,
   process tabs with a firing curve, team carousel, contact form, footer clock and the View cursor. */

/* ---------- Options ---------- */
const MENU_CLOSE_MS = 700;            // keep in sync with --menu-dur in the stylesheet
const MENU_CLOSE_MS_REDUCED = 200;
const CURSOR_LERP = 0.2;              // share of the remaining distance the cursor covers per frame
const CARD_STAGGER_MS = 70;
const REVEAL_MARGIN = '0px 0px 15% 0px'; // a block starts revealing when it is 15% of the viewport height below the fold
const SUBMIT_DELAY_MS = 1200;         // simulated send time of the demo form
const SCROLLED_AT = 24;               // px of scroll before the nav gets its backdrop
const CLOCK_ZONE = 'Europe/Amsterdam';
const CLOCK_INTERVAL_MS = 30000;
const COVER_W = 400;
const COVER_H = 500;
const COVER_BLEED = 10;               // shapes run past the cover edge so no anti-aliased seam shows
// End points of the four firing-curve segments; coupled with the path data in index.html.
const CURVE_ENDS = [[170, 170], [330, 70], [500, 60], [620, 150]];

const COLORS = { ink: '#0E0E0E', ink2: '#161616', ink3: '#1F1F1F', paper: '#F2F2F2', fire: '#FF4D00', lime: '#B8FF5C', ash: '#6B6B6B' };
const PALETTES = {
  fire: { bg: COLORS.fire, a: COLORS.ink, b: COLORS.lime, c: COLORS.paper },
  lime: { bg: COLORS.lime, a: COLORS.ink, b: COLORS.fire, c: COLORS.paper },
  ink: { bg: COLORS.ink2, a: COLORS.fire, b: COLORS.lime, c: COLORS.paper },
  paper: { bg: COLORS.paper, a: COLORS.ink, b: COLORS.fire, c: COLORS.lime },
};
const TONES = { fire: COLORS.fire, lime: COLORS.lime, paper: COLORS.paper, ink: COLORS.ink3 };
const SKIN = ['#F2C9A7', '#E0A87E', '#B97A52', '#8A5638', '#5E3A27', '#F5D3B8'];
const HAIR = ['#0E0E0E', '#2E1D14', '#5B3A24', '#B8471C', '#6B6B6B'];

const PROJECTS = {
  northvane: {
    client: 'Northvane Transit', discipline: 'Branding', year: '2025',
    summary: 'A wayfinding identity for a coastal transit network of 64 stations: one modular arrow, a tide-based color code and a typeface tuned for reading on the move.',
    metrics: [['64', 'stations rebranded in 11 months'], ['−41%', 'missed connections reported'], ['3', 'languages on every sign']],
  },
  otterly: {
    client: 'Otterly', discipline: 'Product', year: '2025',
    summary: 'A banking app that teaches kids aged 8 to 14 to save, with goals they can watch grow and parent controls that never feel like surveillance.',
    metrics: [['310k', 'families onboarded in year one'], ['+52%', 'average weekly savings per child'], ['9', 'usability rounds with real families']],
  },
  mirafon: {
    client: 'Mirafon', discipline: 'Motion', year: '2024',
    summary: 'Launch film and sonic identity for the M2 speaker: a 90-second film, 40 interface sounds and a motion language shared by packaging and app.',
    metrics: [['90s', 'launch film cut in six formats'], ['40', 'interface sounds composed'], ['2M+', 'views in launch week']],
  },
  fernhouse: {
    client: 'Fernhouse', discipline: 'Branding', year: '2024',
    summary: 'A refillable packaging system for plant-based skincare: one bottle, twelve labels and a print process that cut ink use by a third.',
    metrics: [['12', 'products on one bottle form'], ['−33%', 'ink per unit'], ['100%', 'recyclable mono-material']],
  },
  lithica: {
    client: 'Lithica', discipline: 'Product', year: '2024',
    summary: 'A design system for a geology data platform: 180 components, dense map views and a token pipeline that ships to web and desktop from one source.',
    metrics: [['180', 'documented components'], ['2×', 'faster feature delivery'], ['1', 'token source for three apps']],
  },
  tidewell: {
    client: 'Tidewell Festival', discipline: 'Motion', year: '2023',
    summary: 'A kinetic type system for a sailing festival, where every letter leans with the live wind reading from the harbor.',
    metrics: [['26', 'animated letterforms'], ['48h', 'of live wind-driven screens'], ['12k', 'visitors across the weekend']],
  },
};

(() => {
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const root = document.querySelector('[data-kiln]');
  if (!root) return;
  root.classList.add('is-ready');

  const mq = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : { matches: false });
  const reducedQuery = mq('(prefers-reduced-motion: reduce)');
  const finePointer = mq('(hover: hover) and (pointer: fine)');
  const reduced = () => reducedQuery.matches;
  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

  /* ---------- SVG helpers ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const r1 = n => Math.round(n * 10) / 10;
  const rect = fill => `<rect x="${-COVER_BLEED}" y="${-COVER_BLEED}" width="${COVER_W + COVER_BLEED * 2}" height="${COVER_H + COVER_BLEED * 2}" fill="${fill}"/>`;
  const circle = (cx, cy, r, fill) => `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fill}"/>`;

  /* ---------- Generative covers: one function per style, all seeded ---------- */
  const COVERS = {
    waves(rand, p) {
      const bands = 8, step = COVER_H / bands, fills = [p.a, p.b, p.c];
      const freq = 0.011 + rand() * 0.012, amp = 14 + rand() * 20, phase = rand() * Math.PI * 2;
      const x0 = -COVER_BLEED, x1 = COVER_W + COVER_BLEED, bottom = COVER_H + COVER_BLEED;
      let out = rect(p.bg);
      for (let i = 0; i < bands; i++) {
        const y0 = step * (i + 0.6);
        let d = `M${x0} ${bottom}`;
        for (let x = x0; x <= x1; x += 10) d += `L${x} ${r1(y0 + Math.sin(x * freq + phase + i * 0.7) * amp)}`;
        out += `<path d="${d}L${x1} ${bottom}Z" fill="${fills[i % fills.length]}"/>`;
      }
      return out;
    },
    dots(rand, p) {
      const cols = 12, cell = COVER_W / cols, rows = Math.ceil(COVER_H / cell);
      const fx = COVER_W * (0.2 + rand() * 0.6), fy = COVER_H * (0.2 + rand() * 0.6);
      const reach = Math.hypot(COVER_W, COVER_H) * 0.62;
      let out = rect(p.bg);
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const cx = (col + 0.5) * cell, cy = (row + 0.5) * cell;
          const t = Math.max(0, 1 - Math.hypot(cx - fx, cy - fy) / reach);
          const radius = cell * 0.48 * Math.pow(t, 0.9);
          if (radius >= 0.8) out += circle(cx, cy, radius, rand() < 0.07 ? p.b : p.a);
        }
      }
      return out;
    },
    rings(rand, p) {
      const cx = COVER_W * (0.3 + rand() * 0.4), cy = COVER_H * (0.3 + rand() * 0.25);
      let out = rect(p.bg);
      for (let i = 16; i > 0; i--) out += circle(cx, cy, i * 30, i % 2 ? p.a : p.bg);
      const cx2 = COVER_W * (0.25 + rand() * 0.5), cy2 = COVER_H * (0.68 + rand() * 0.14);
      for (let i = 7; i > 0; i--) out += circle(cx2, cy2, i * 14, i % 2 ? p.b : p.c);
      return out;
    },
    blocks(rand, p) {
      const cell = 100, fills = [p.a, p.b, p.c];
      let out = rect(p.bg);
      for (let y = 0; y < COVER_H; y += cell) {
        for (let x = 0; x < COVER_W; x += cell) {
          const fill = fills[Math.floor(rand() * fills.length)];
          // A hairline stroke in the fill color closes the seam where two same-colored shapes meet.
          const paint = `fill="${fill}" stroke="${fill}" stroke-width="1"`;
          const turn = `transform="rotate(${Math.floor(rand() * 4) * 90} ${x + 50} ${y + 50})"`;
          const shape = Math.floor(rand() * 5);
          if (shape === 0) out += `<path ${turn} d="M${x} ${y}H${x + cell}A${cell} ${cell} 0 0 1 ${x} ${y + cell}Z" ${paint}/>`;
          else if (shape === 1) out += circle(x + 50, y + 50, 42, fill);
          else if (shape === 2) out += `<path ${turn} d="M${x} ${y + cell}A50 50 0 0 1 ${x + cell} ${y + cell}Z" ${paint}/>`;
          else if (shape === 3) out += `<path ${turn} d="M${x} ${y}H${x + cell}L${x} ${y + cell}Z" ${paint}/>`;
          // shape 4 leaves the cell empty, which keeps the pattern breathing
        }
      }
      return out;
    },
    stripes(rand, p) {
      const fills = [p.a, p.b, p.bg, p.a, p.c];
      let bars = '';
      for (let x = -360; x < COVER_W + 360;) {
        const w = 10 + rand() * 46;
        // Each bar is 1 unit wider than its step, so neighbors overlap instead of leaving a hairline gap.
        bars += `<rect x="${r1(x)}" y="-360" width="${r1(w + 1)}" height="${COVER_H + 720}" fill="${fills[Math.floor(rand() * fills.length)]}"/>`;
        x += w;
      }
      const cx = COVER_W / 2, cy = COVER_H * (0.4 + rand() * 0.2);
      return rect(p.bg)
        + `<g transform="rotate(${r1(-24 - rand() * 20)} ${cx} ${COVER_H / 2})">${bars}</g>`
        + circle(cx, cy, 96, p.bg)
        + `<circle cx="${cx}" cy="${r1(cy)}" r="96" fill="none" stroke="${p.b}" stroke-width="10"/>`
        + circle(cx, cy, 28, p.c);
    },
    orbit(rand, p) {
      const cx = COVER_W / 2, cy = COVER_H / 2;
      let out = rect(p.bg) + `<circle cx="${cx}" cy="${cy}" r="${COVER_H * 0.46}" fill="${p.c}" fill-opacity=".14"/>`;
      for (let i = 0; i < 7; i++) {
        const rx = 70 + i * 24, ry = rx * (0.32 + rand() * 0.22), t = rand() * Math.PI * 2;
        out += `<g transform="rotate(${r1(rand() * 180)} ${cx} ${cy})">`
          + `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${r1(ry)}" fill="none" stroke="${p.a}" stroke-width="${i % 3 ? 1.5 : 4}"/>`
          + circle(cx + rx * Math.cos(t), cy + ry * Math.sin(t), 5 + rand() * 9, i % 2 ? p.b : p.c) + '</g>';
      }
      return out + circle(cx, cy, 38, p.a) + circle(cx, cy, 16, p.b);
    },
  };

  function coverSVG(kind, seed, palette) {
    const gen = COVERS[kind];
    if (!gen) return '';
    return `<svg viewBox="0 0 ${COVER_W} ${COVER_H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${gen(rng(seed), PALETTES[palette] || PALETTES.fire)}</svg>`;
  }

  /* ---------- Generative portraits ---------- */
  const HAIRCUTS = {
    short: h => `<path d="M58 104C54 64 78 48 100 48s48 14 42 56c-8-20-26-30-46-28-16 2-30 12-38 28Z" fill="${h}"/>`,
    bun: h => `${circle(100, 40, 18, h)}<path d="M60 98C58 66 78 52 100 52s42 14 40 46c-10-16-24-24-40-24s-30 8-40 24Z" fill="${h}"/>`,
    curly: h => {
      let s = '';
      for (let a = 190; a <= 350; a += 20) { const rad = a * Math.PI / 180; s += circle(100 + Math.cos(rad) * 42, 100 + Math.sin(rad) * 46, 17, h); }
      return s;
    },
    long: h => `<path d="M60 100C58 64 78 50 100 50s42 14 40 50c-12-14-26-20-40-20s-28 6-40 20Z" fill="${h}"/>`,
    buzz: h => `<path d="M62 96C62 66 80 56 100 56s38 10 38 40c-10-12-24-16-38-16s-28 4-38 16Z" fill="${h}" fill-opacity=".85"/>`,
  };

  function avatarSVG(seed, tone) {
    const rand = rng(seed);
    const pick = list => list[Math.floor(rand() * list.length)];
    const bg = TONES[tone] || TONES.fire;
    const skin = pick(SKIN), hair = pick(HAIR);
    const shirt = pick([COLORS.ink, COLORS.paper, COLORS.fire, COLORS.lime, COLORS.ash].filter(c => c !== bg));
    const cut = pick(Object.keys(HAIRCUTS));
    const glasses = rand() < 0.4;
    const smile = 130 + rand() * 5;
    let s = `<rect x="-10" y="-10" width="220" height="260" fill="${bg}"/>`;
    s += `<circle cx="100" cy="112" r="84" fill="none" stroke="${COLORS.ink}" stroke-opacity=".08" stroke-width="24"/>`;
    if (cut === 'long') s += `<rect x="56" y="62" width="88" height="128" rx="44" fill="${hair}"/>`;
    s += `<path d="M18 250C22 188 62 168 100 168s78 20 82 82Z" fill="${shirt}"/>`;
    s += `<rect x="86" y="132" width="28" height="44" rx="12" fill="${skin}"/>`;
    s += `<ellipse cx="100" cy="104" rx="40" ry="48" fill="${skin}"/>`;
    s += HAIRCUTS[cut](hair);
    s += circle(86, 108, 3, COLORS.ink) + circle(114, 108, 3, COLORS.ink);
    if (glasses) s += `<g fill="none" stroke="${COLORS.ink}" stroke-width="3"><circle cx="86" cy="108" r="11"/><circle cx="114" cy="108" r="11"/><path d="M97 108h6"/></g>`;
    s += `<path d="M91 130Q100 ${r1(smile)} 109 130" fill="none" stroke="${COLORS.ink}" stroke-width="3" stroke-linecap="round"/>`;
    return `<svg viewBox="0 0 200 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">${s}</svg>`;
  }

  function renderArt() {
    $$('[data-cover]').forEach(el => { el.innerHTML = coverSVG(el.dataset.cover, Number(el.dataset.seed) || 1, el.dataset.palette); });
    $$('[data-avatar]').forEach(el => { el.innerHTML = avatarSVG(Number(el.dataset.avatar) || 1, el.dataset.tone); });
  }

  /* ---------- Nav backdrop on scroll ---------- */
  function initNavState() {
    const nav = $('[data-nav]');
    if (!nav) return;
    let queued = false;
    const update = () => { queued = false; nav.classList.toggle('is-scrolled', window.scrollY > SCROLLED_AT); };
    window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }

  /* ---------- Fullscreen menu ---------- */
  function initMenu() {
    const nav = $('[data-nav]'), toggle = $('[data-menu-toggle]'), menu = $('[data-menu]'), label = $('[data-menu-label]');
    if (!nav || !toggle || !menu || !label) return;
    const background = [$('main'), $('footer')].filter(Boolean);
    let open = false, hideTimer = 0;

    const setInert = on => background.forEach(el => {
      if ('inert' in el) el.inert = on;
      else if (on) el.setAttribute('aria-hidden', 'true');
      else el.removeAttribute('aria-hidden');
    });

    function show() {
      clearTimeout(hideTimer);
      const r = toggle.getBoundingClientRect();
      menu.style.setProperty('--mx', `${r.left + r.width / 2}px`);
      menu.style.setProperty('--my', `${r.top + r.height / 2}px`);
      menu.hidden = false;
      void menu.offsetWidth; // commit the closed state so the clip-path transition runs
      menu.classList.add('is-open');
      nav.classList.add('is-menu');
      toggle.setAttribute('aria-expanded', 'true');
      label.textContent = T('Close');
      setInert(true);
      document.body.classList.add('is-locked');
      open = true;
    }

    function hide(returnFocus) {
      if (!open) return;
      open = false;
      menu.classList.remove('is-open');
      nav.classList.remove('is-menu');
      toggle.setAttribute('aria-expanded', 'false');
      label.textContent = T('Menu');
      setInert(false);
      document.body.classList.remove('is-locked');
      hideTimer = setTimeout(() => { menu.hidden = true; }, reduced() ? MENU_CLOSE_MS_REDUCED : MENU_CLOSE_MS);
      if (returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', () => (open ? hide(false) : show()));
    $$('[data-menu-link]', menu).forEach(link => link.addEventListener('click', () => hide(false)));
    document.addEventListener('keydown', e => { if (open && e.key === 'Escape') { e.preventDefault(); hide(true); } });
  }

  /* ---------- Work filter ---------- */
  function initFilter() {
    const chips = $$('[data-filter]'), cards = $$('[data-grid] [data-project]'), status = $('[data-filter-status]');
    if (!chips.length || !cards.length) return;

    function apply(filter) {
      chips.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter)));
      let shown = 0;
      cards.forEach(card => {
        const match = filter === 'all' || card.dataset.discipline === filter;
        card.hidden = !match;
        card.classList.remove('is-entering');
        if (!match) return;
        if (!reduced()) {
          card.style.setProperty('--d', `${shown * CARD_STAGGER_MS}ms`);
          void card.offsetWidth; // restart the entrance animation
          card.classList.add('is-entering');
        }
        shown++;
      });
      if (status) status.textContent = shown === 1 ? T('Showing 1 project') : T('Showing {n} projects').replace('{n}', shown);
    }

    chips.forEach(chip => chip.addEventListener('click', () => apply(chip.dataset.filter)));
    cards.forEach(card => card.addEventListener('animationend', () => card.classList.remove('is-entering')));
  }

  /* ---------- Case study dialog ---------- */
  function initCases() {
    const dialog = $('[data-case]');
    if (!dialog) return;
    const cover = $('[data-case-cover]', dialog), meta = $('[data-case-meta]', dialog), title = $('[data-case-title]', dialog);
    const summary = $('[data-case-summary]', dialog), metrics = $('[data-case-metrics]', dialog), cta = $('[data-case-cta]', dialog);
    const canModal = typeof dialog.showModal === 'function';
    let opener = null;

    function open(btn) {
      const card = btn.closest('[data-project]');
      const p = card && PROJECTS[card.dataset.project];
      if (!p) return;
      opener = btn;
      const art = $('.card__cover svg', card);
      cover.replaceChildren(...(art ? [art.cloneNode(true)] : []));
      meta.textContent = `${T(p.discipline)} · ${p.year} · ${p.client}`;
      title.textContent = btn.textContent.trim();
      summary.textContent = T(p.summary);
      metrics.replaceChildren(...p.metrics.map(([value, text]) => {
        const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = T(text);
        dd.textContent = value;
        row.append(dt, dd);
        return row;
      }));
      if (canModal) dialog.showModal(); else dialog.setAttribute('open', '');
      document.body.classList.add('is-locked');
    }

    function onClosed() {
      document.body.classList.remove('is-locked');
      if (opener) opener.focus({ preventScroll: true });
      opener = null;
    }

    function close() {
      if (canModal) { if (dialog.open) dialog.close(); }
      else { dialog.removeAttribute('open'); onClosed(); }
    }

    $$('[data-open-case]').forEach(btn => btn.addEventListener('click', () => open(btn)));
    $$('[data-case-close]', dialog).forEach(btn => btn.addEventListener('click', close));
    if (cta) cta.addEventListener('click', () => { opener = null; close(); }); // let the anchor scroll to the form
    dialog.addEventListener('close', onClosed);
    dialog.addEventListener('click', e => { if (e.target === dialog) close(); });
    if (!canModal) document.addEventListener('keydown', e => { if (e.key === 'Escape' && dialog.hasAttribute('open')) close(); });
  }

  /* ---------- Services accordion ---------- */
  function initServices() {
    $$('[data-svc-btn]').forEach(btn => btn.addEventListener('click', () => {
      const next = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(next));
      btn.closest('.svc__row').classList.toggle('is-open', next);
    }));
  }

  /* ---------- Process tabs and firing curve ---------- */
  function initProcess() {
    const tabs = $$('[data-tab]'), panels = $$('[data-panel]'), segs = $$('[data-seg]'), bands = $$('[data-band]');
    const marker = $('[data-curve-marker]');
    if (!tabs.length || tabs.length !== panels.length) return;

    function select(index, focus) {
      tabs.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        panels[i].hidden = !on;
      });
      segs.forEach((seg, i) => { seg.classList.toggle('is-past', i < index); seg.classList.toggle('is-active', i === index); });
      bands.forEach((band, i) => band.classList.toggle('is-active', i === index));
      if (marker && CURVE_ENDS[index]) marker.style.transform = `translate(${CURVE_ENDS[index][0]}px, ${CURVE_ENDS[index][1]}px)`;
      if (focus) tabs[index].focus();
    }

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i, false));
      tab.addEventListener('keydown', e => {
        const last = tabs.length - 1;
        const moves = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: last };
        if (!(e.key in moves)) return;
        e.preventDefault();
        select((moves[e.key] + tabs.length) % tabs.length, true);
      });
    });
    select(0, false);
  }

  /* ---------- Team carousel ---------- */
  function initTeam() {
    const strip = $('[data-team-strip]'), prev = $('[data-team-prev]'), next = $('[data-team-next]');
    if (!strip || !prev || !next) return;
    let queued = false;

    const step = () => {
      const card = strip.firstElementChild;
      const gap = parseFloat(getComputedStyle(strip).columnGap) || 16;
      return card ? card.getBoundingClientRect().width + gap : 300;
    };
    const update = () => {
      queued = false;
      const max = strip.scrollWidth - strip.clientWidth;
      prev.setAttribute('aria-disabled', String(strip.scrollLeft <= 4));
      next.setAttribute('aria-disabled', String(strip.scrollLeft >= max - 4));
    };
    const move = dir => strip.scrollBy({ left: dir * step(), behavior: reduced() ? 'auto' : 'smooth' });

    prev.addEventListener('click', () => { if (prev.getAttribute('aria-disabled') !== 'true') move(-1); });
    next.addEventListener('click', () => { if (next.getAttribute('aria-disabled') !== 'true') move(1); });
    strip.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(update).observe(strip);
    else window.addEventListener('resize', update);
    update();
  }

  /* ---------- Contact form (demo: nothing is sent) ---------- */
  function initForm() {
    const form = $('[data-form]');
    if (!form) return;
    const status = $('[data-form-status]', form), label = $('[data-submit-label]', form), submit = $('[data-submit]', form);
    const name = form.elements.namedItem('name'), email = form.elements.namedItem('email');
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    let busy = false;

    function check(input, valid, message) {
      const error = document.getElementById(`${input.id}-err`);
      input.setAttribute('aria-invalid', String(!valid));
      if (error) error.textContent = valid ? '' : T(message);
      return valid;
    }
    const checkName = () => check(name, name.value.trim().length > 1, 'Tell us your name.');
    const checkEmail = () => check(email, EMAIL_RE.test(email.value.trim()), 'Enter a valid email address.');

    [[name, checkName], [email, checkEmail]].forEach(([input, fn]) =>
      input.addEventListener('input', () => { if (input.getAttribute('aria-invalid') === 'true') fn(); }));

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (busy) return;
      const ok = [checkName(), checkEmail()].every(Boolean);
      if (!ok) { const first = $('[aria-invalid="true"]', form); if (first) first.focus(); return; }
      busy = true;
      status.textContent = '';
      form.classList.add('is-loading');
      submit.setAttribute('aria-disabled', 'true');
      label.textContent = T('Sending…');
      setTimeout(() => {
        const first = name.value.trim().split(/\s+/)[0];
        busy = false;
        form.classList.remove('is-loading');
        submit.removeAttribute('aria-disabled');
        label.textContent = T('Send brief');
        status.textContent = T('Thanks, {name}. Your brief is in the kiln. Expect a reply within two working days.').replace('{name}', first);
        form.reset();
        [name, email].forEach(input => input.removeAttribute('aria-invalid'));
      }, SUBMIT_DELAY_MS);
    });
  }

  /* ---------- Footer clock ---------- */
  function initClock() {
    const el = $('[data-clock]');
    if (!el) return;
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: CLOCK_ZONE });
    } catch { return; }
    let timer = 0;
    const tick = () => { el.textContent = fmt.format(new Date()); };
    const start = () => { tick(); clearInterval(timer); timer = setInterval(tick, CLOCK_INTERVAL_MS); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) { clearInterval(timer); timer = 0; } else start(); });
    start();
  }

  /* ---------- Scroll reveal ---------- */
  // Threshold 0 with a positive bottom margin: blocks start fading in just before they scroll into view,
  // so a fast scroll never lands on an empty section.
  function initReveal() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduced()) { els.forEach(el => el.classList.add('in')); return; }
    let io = null;
    const onChange = entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('in');
      io.unobserve(entry.target);
    });
    // The document root keeps rootMargin in effect inside a cross-origin iframe; older engines reject it.
    try { io = new IntersectionObserver(onChange, { root: document, threshold: 0, rootMargin: REVEAL_MARGIN }); }
    catch { io = new IntersectionObserver(onChange, { threshold: 0, rootMargin: REVEAL_MARGIN }); }
    els.forEach(el => io.observe(el));
  }

  /* ---------- Pause hero loops off screen or in a hidden tab ---------- */
  function initHeroPause() {
    const hero = $('[data-hero]');
    if (hero && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => hero.classList.toggle('is-paused', !entry.isIntersecting)).observe(hero);
    }
    document.addEventListener('visibilitychange', () => root.classList.toggle('is-tab-hidden', document.hidden));
  }

  /* ---------- View cursor: mouse only; keyboard users get the focus ring and card badge ---------- */
  function initCursor() {
    const layer = $('[data-cursor-layer]'), pos = $('[data-cursor]');
    if (!layer || !pos) return;
    if (!finePointer.matches) { layer.hidden = true; return; }
    root.classList.add('has-cursor');
    let x = 0, y = 0, tx = 0, ty = 0, raf = 0, placed = false, scrollQueued = false;

    const frame = () => {
      const k = reduced() ? 1 : CURSOR_LERP;
      x += (tx - x) * k;
      y += (ty - y) * k;
      if (Math.abs(tx - x) < 0.2 && Math.abs(ty - y) < 0.2) { x = tx; y = ty; }
      pos.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      raf = x !== tx || y !== ty ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };

    const setMode = target => {
      let mode = 'dot', tone = 'fire';
      if (target instanceof Element) {
        if (target.closest('[data-cursor="view"]')) mode = 'view';
        else if (target.closest('input, textarea, select')) mode = 'hidden';
        else if (target.closest('a, button, label, [role="tab"]')) mode = 'link';
        const toned = target.closest('[data-cursor-tone]');
        if (toned) tone = toned.dataset.cursorTone;
      }
      if (pos.dataset.mode !== mode) pos.dataset.mode = mode;
      if (pos.dataset.tone !== tone) pos.dataset.tone = tone;
    };

    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') { layer.classList.remove('is-on'); return; }
      tx = e.clientX; ty = e.clientY;
      if (!placed) { x = tx; y = ty; placed = true; }
      layer.classList.add('is-on');
      setMode(e.target);
      kick();
    }, { passive: true });
    document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') pos.classList.add('is-pressed'); });
    document.addEventListener('pointerup', () => pos.classList.remove('is-pressed'));
    document.documentElement.addEventListener('mouseleave', () => { layer.classList.remove('is-on'); placed = false; });
    document.addEventListener('keydown', () => layer.classList.remove('is-on'));
    // Content scrolls under a still pointer, so re-check what is under it.
    window.addEventListener('scroll', () => {
      if (scrollQueued || !placed) return;
      scrollQueued = true;
      requestAnimationFrame(() => { scrollQueued = false; setMode(document.elementFromPoint(tx, ty)); });
    }, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; } });
  }

  renderArt();
  initNavState();
  initMenu();
  initFilter();
  initCases();
  initServices();
  initProcess();
  initTeam();
  initForm();
  initClock();
  initReveal();
  initHeroPause();
  initCursor();
})();
