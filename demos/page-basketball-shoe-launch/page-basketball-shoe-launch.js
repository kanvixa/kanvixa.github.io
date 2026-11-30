'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '.lv';
  const TRACTION_SCORE = 96;        // score shown on the flipped outsole
  const COUNT_DURATION = 1100;      // ms for the count-up
  const MOBILE_QUERY = '(max-width: 760px)';   // matches the carousel breakpoint in the CSS
  const PRICES = { shoe: 160, socks: 24, bag: 68 };
  const BUNDLE_SAVING = 20;         // applied when every add-on is checked
  const RESERVE_DELAY = 1400;       // simulated reservation request, ms
  const SCROLLED_AT = 8;            // px before the nav gets its backdrop
  const REVEAL_THRESHOLD = 0;       // reveal as soon as a block touches the extended viewport
  const REVEAL_MARGIN = '0px 0px 10% 0px';   // start fading in slightly before a block scrolls into view
  const COLORWAYS = {
    home: { name: 'Home Court', sku: 'LFT-1-001', desc: 'Our home colorway. Blaze upper, black heel and toe, a mint pod in the heel. Loud on purpose.' },
    volt: { name: 'Ion Night', sku: 'LFT-1-002', desc: 'Built for late runs under bad lighting. Stealth black upper, volt strap and a volt outsole you can spot from the stands.' },
    uv: { name: 'Ultraviolet', sku: 'LFT-1-003', desc: 'Violet upper with a mint strap and pod. The one people ask about in the layup line.' },
    chalk: { name: 'Chalk', sku: 'LFT-1-004', desc: 'Bone white with a blaze strap. Clean enough for the walk in, tough enough for the next three hours.' },
  };

  const root = document.querySelector(ROOT_SELECTOR);
  if (!root) return;

  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const $ = (sel, el = root) => el.querySelector(sel);
  const $$ = (sel, el = root) => Array.from(el.querySelectorAll(sel));
  const hasMM = typeof window.matchMedia === 'function';
  const reducedMQ = hasMM ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(reducedMQ && reducedMQ.matches);
  const hasIO = 'IntersectionObserver' in window;
  const money = n => '$' + n.toLocaleString('en-US');
  const onMediaChange = (mq, fn) => {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', fn);
    else if (typeof mq.addListener === 'function') mq.addListener(fn);
  };

  root.classList.add('js');

  /* ---------- One drawn shoe, cloned into every slot ---------- */
  function cloneShoes() {
    const src = $('[data-shoe-src]');
    if (!src) return;
    $$('[data-shoe-slot]').forEach(slot => {
      const copy = src.cloneNode(true);
      copy.removeAttribute('data-shoe-src');
      slot.replaceWith(copy);
    });
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = $('[data-nav]');
    const toggle = $('[data-nav-toggle]');
    const links = $('#nav-links');
    if (!nav || !toggle || !links) return;

    const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > SCROLLED_AT);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', t(open ? 'Close menu' : 'Open menu'));
    };
    toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
    links.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
  }

  /* ---------- Outsole flip with traction count-up ---------- */
  function initFlip() {
    const card = $('[data-flip]');
    if (!card) return;
    const num = $('[data-score]', card);
    const live = $('[data-score-live]');
    if (!num) return;
    let hovered = false;
    let focused = false;
    let explicit = null;   // set by click or Enter; null means follow hover and focus
    let flipped = false;
    let raf = 0;

    const finish = () => {
      num.textContent = String(TRACTION_SCORE);
      if (live) live.textContent = t('Outsole view. Traction score') + ' ' + TRACTION_SCORE + ' ' + t('out of 100.');
    };
    const countUp = () => {
      if (reduced()) { finish(); return; }
      const start = performance.now();
      const step = now => {
        const p = Math.min(1, (now - start) / COUNT_DURATION);
        num.textContent = String(Math.round(TRACTION_SCORE * (1 - Math.pow(1 - p, 3))));
        if (p < 1) raf = requestAnimationFrame(step);
        else finish();
      };
      raf = requestAnimationFrame(step);
    };
    const render = () => {
      const next = explicit === null ? (hovered || focused) : explicit;
      if (next === flipped) return;
      flipped = next;
      card.classList.toggle('is-flipped', next);
      card.setAttribute('aria-pressed', String(next));
      cancelAnimationFrame(raf);
      if (next) countUp();
      else { num.textContent = '0'; if (live) live.textContent = ''; }
    };

    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hovered = true; render(); } });
    card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hovered = false; explicit = null; render(); } });
    card.addEventListener('focus', () => { focused = card.matches(':focus-visible'); render(); });
    card.addEventListener('blur', () => { focused = false; explicit = null; render(); });
    card.addEventListener('click', () => { explicit = !flipped; render(); });
  }

  /* ---------- Performance tabs + phone carousel ---------- */
  function initPerf() {
    const wrap = $('[data-perf]');
    if (!wrap) return;
    const tablist = $('[role="tablist"]', wrap);
    const tabs = $$('[role="tab"]', wrap);
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    const track = $('[data-fx-track]', wrap);
    const slides = $$('.fx__slide', wrap);
    const dots = $$('.fx__dot', wrap);
    const mobile = hasMM ? window.matchMedia(MOBILE_QUERY) : { matches: false };
    let current = -1;
    let target = -1;      // slide a programmatic scroll is heading to
    let unlockTimer = 0;
    let seen = !hasIO;    // meters animate the first time the section is on screen

    const showMeter = i => {
      if (!seen || !panels[i]) return;
      requestAnimationFrame(() => requestAnimationFrame(() => panels[i].classList.add('is-shown')));
    };

    function activate(i, { focus = false, scroll = true } = {}) {
      if (i === current) { if (focus) tabs[i].focus(); return; }
      current = i;
      tabs.forEach((tab, k) => {
        tab.setAttribute('aria-selected', String(k === i));
        tab.tabIndex = k === i ? 0 : -1;
      });
      panels.forEach((panel, k) => {
        if (!panel) return;
        panel.hidden = k !== i;
        panel.classList.remove('is-shown');
      });
      slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
      dots.forEach((d, k) => d.classList.toggle('is-active', k === i));
      showMeter(i);
      if (focus) tabs[i].focus();
      if (scroll && mobile.matches && track) {
        target = i;
        clearTimeout(unlockTimer);
        unlockTimer = setTimeout(() => { target = -1; }, 900);
        track.scrollTo({ left: i * track.clientWidth, behavior: reduced() ? 'auto' : 'smooth' });
      }
    }

    tabs.forEach((tab, i) => tab.addEventListener('click', () => activate(i)));
    tablist.addEventListener('keydown', e => {
      const last = tabs.length - 1;
      let i = current;
      if (e.key === 'ArrowRight') i = current === last ? 0 : current + 1;
      else if (e.key === 'ArrowLeft') i = current === 0 ? last : current - 1;
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = last;
      else return;
      e.preventDefault();
      activate(i, { focus: true });
    });

    if (track) {
      let pending = 0;
      track.addEventListener('scroll', () => {
        if (!mobile.matches || pending) return;
        pending = requestAnimationFrame(() => {
          pending = 0;
          const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
          if (target >= 0) { if (i === target) target = -1; return; }
          if (i !== current && slides[i]) activate(i, { scroll: false });
        });
      }, { passive: true });

      const realign = () => { if (mobile.matches) track.scrollTo({ left: current * track.clientWidth }); };
      onMediaChange(mobile, realign);
      let rz = 0;
      window.addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(realign); });
    }

    if (hasIO) {
      const io = new IntersectionObserver(entries => {
        if (!entries.some(e => e.isIntersecting)) return;
        seen = true;
        showMeter(current);
        io.disconnect();
      }, { threshold: 0.3 });
      io.observe(wrap);
    }

    activate(0, { scroll: false });
  }

  /* ---------- Colorways recolor every shoe on the page ---------- */
  function initColorways() {
    const desc = $('[data-cw-desc]');
    const apply = key => {
      const cw = COLORWAYS[key];
      if (!cw) return;
      root.dataset.colorway = key;
      $$('[data-cw-name]').forEach(el => { el.textContent = t(cw.name); });
      $$('[data-cw-sku]').forEach(el => { el.textContent = cw.sku; });
      if (desc) desc.textContent = t(cw.desc);
    };
    $$('input[name="colorway"]').forEach(radio => {
      radio.addEventListener('change', () => { if (radio.checked) apply(radio.value); });
    });
  }

  /* ---------- Indoor / outdoor durability ---------- */
  function initDurability() {
    const sec = $('[data-dura]');
    if (!sec) return;
    const panels = $$('[data-surface-panel]', sec);
    $$('input[name="surface"]', sec).forEach(radio => {
      radio.addEventListener('change', () => {
        if (!radio.checked) return;
        sec.dataset.surface = radio.value;
        panels.forEach(p => { p.hidden = p.dataset.surfacePanel !== radio.value; });
      });
    });
  }

  /* ---------- Bundle calculator and pre-order ---------- */
  function initBundle() {
    const form = $('[data-bundle]');
    if (!form) return;
    const size = $('select[name="size"]', form);
    const sizeError = $('[data-size-error]', form);
    const addons = $$('input[name="addon"]', form);
    const sub = $('[data-sum="subtotal"]', form);
    const saving = $('[data-sum="saving"]', form);
    const savingRow = $('[data-saving-row]', form);
    const total = $('[data-sum="total"]', form);
    const btn = $('[data-submit]', form);
    const label = $('[data-submit-label]', form);
    const status = $('[data-status]', form);

    const calc = () => {
      let subtotal = PRICES.shoe;
      let picked = 0;
      addons.forEach(a => { if (a.checked) { subtotal += PRICES[a.value] || 0; picked += 1; } });
      const off = picked === addons.length ? BUNDLE_SAVING : 0;
      sub.textContent = money(subtotal);
      saving.textContent = '−' + money(off);
      savingRow.hidden = off === 0;
      total.textContent = money(subtotal - off);
    };
    addons.forEach(a => a.addEventListener('change', calc));

    size.addEventListener('change', () => {
      if (!size.value) return;
      size.removeAttribute('aria-invalid');
      sizeError.textContent = '';
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      if (btn.disabled) return;
      if (!size.value) {
        size.setAttribute('aria-invalid', 'true');
        sizeError.textContent = t('Pick a size to reserve your pair.');
        size.focus();
        return;
      }
      btn.disabled = true;
      btn.classList.add('is-loading');
      label.textContent = t('Reserving your pair…');
      status.className = 'status';
      status.textContent = '';
      setTimeout(() => {
        const code = 'LFT-1-' + Math.random().toString(36).slice(2, 8).toUpperCase();
        btn.disabled = false;
        btn.classList.remove('is-loading');
        label.textContent = t('Update pre-order');
        status.className = 'status is-ok';
        status.textContent = t('You are in. Your pre-order code is') + ' ' + code + '. ' + t('We charge your card when your pair ships on March 14.');
      }, RESERVE_DELAY);
    });

    calc();
  }

  /* ---------- Newsletter ---------- */
  function initNewsletter() {
    const form = $('[data-news]');
    if (!form) return;
    const input = $('input[type="email"]', form);
    const msg = $('[data-news-msg]', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      if (!input.value.trim() || !input.checkValidity()) {
        input.setAttribute('aria-invalid', 'true');
        msg.textContent = t('Enter a valid email, like you@example.com.');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      msg.textContent = t("You're on the list. Drop alerts are on the way.");
      form.reset();
    });
  }

  /* ---------- Sticky pre-order bar (phones only, via CSS) ---------- */
  function initStickyBar() {
    const bar = $('[data-sticky]');
    if (!bar || !hasIO) return;
    const visible = new Set();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      bar.classList.toggle('is-shown', visible.size === 0);
    });
    $$('[data-sticky-hide]').forEach(el => io.observe(el));
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    const els = $$('[data-reveal]');
    if (!hasIO || reduced()) { els.forEach(el => el.classList.add('is-in')); return; }
    root.classList.add('js-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }), { threshold: REVEAL_THRESHOLD, rootMargin: REVEAL_MARGIN });
    els.forEach(el => io.observe(el));
  }

  /* ---------- Pause infinite loops off screen or in a hidden tab ---------- */
  function initLoops() {
    const sync = () => root.classList.toggle('is-tab-hidden', document.hidden);
    document.addEventListener('visibilitychange', sync);
    sync();
    if (!hasIO) return;
    const io = new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('is-paused', !e.isIntersecting)));
    $$('[data-loop]').forEach(el => io.observe(el));
  }

  cloneShoes();
  initNav();
  initFlip();
  initPerf();
  initColorways();
  initDurability();
  initBundle();
  initNewsletter();
  initStickyBar();
  initReveal();
  initLoops();
})();
