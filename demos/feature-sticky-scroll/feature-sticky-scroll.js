'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-sticky-story]';
  const FORM_SELECTOR = '[data-trial-form]';
  const ART_WIDTH = 560;                      // design width of .fs-art in px
  const STACK_QUERY = '(max-width: 860px)';   // must match the stacked breakpoint in the CSS
  const ACTIVE_LINE = 0.5;                    // wide screens: a step activates when its top passes this fraction of the viewport
  const STACKED_LINE = 0.4;                   // phones: same, measured in the space below the pinned visual
  const JUMP_LEAD = 24;                       // px a step sits above the active line after a jump
  const STACKED_GAP = 16;                     // px between the pinned visual and the step after a jump on phones
  const JUMP_RELEASE_MS = 1600;               // longest time scroll updates are ignored during a jump
  const GLIDE_MS = 800;                       // how long the lifted shadow stays on during a glide
  const LOADING_MS = 900;                     // simulated trial sign-up
  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const STATE_LABELS = [
    'Brellow inbox showing a new lead from Lena Marsh at Kestrova Logistics',
    "Lena Marsh's profile, filled in automatically with company details and recent activity",
    "Pipeline board where Lena Marsh's $48,000 deal has moved to Proposal",
    "Q3 forecast of $412,600, 18% above plan, with Lena Marsh's deal at the top",
  ];

  const kx = text => (typeof window.kxT === 'function' ? window.kxT(text) : text);
  const clamp01 = n => Math.min(1, Math.max(0, n));

  function mountStickyStory(root) {
    const visual = root.querySelector('.fs-visual');
    const device = root.querySelector('.fs-device');
    const nav = root.querySelector('.fs-tabs');
    const steps = Array.from(root.querySelectorAll('[data-step]'));
    const tabs = Array.from(root.querySelectorAll('[data-step-target]'));
    if (!visual || !device || !steps.length) return () => {};

    const reduceMQ = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stackMQ = window.matchMedia(STACK_QUERY);
    let active = -1;
    let scale = 0;
    let raf = 0;
    let inView = true;
    let destroyed = false;
    let jumpTarget = null;
    let jumpTimer = 0;
    let glideTimer = 0;

    const schedule = () => { if (!raf && !destroyed) raf = requestAnimationFrame(update); };

    function activeLine() {
      const vh = window.innerHeight;
      if (stackMQ.matches) {
        const h = visual.offsetHeight;
        return h + (vh - h) * STACKED_LINE;
      }
      return vh * ACTIVE_LINE;
    }

    function setState(index) {
      if (index === active) return;
      const isFirst = active === -1;
      active = index;
      visual.dataset.state = String(index + 1);
      device.setAttribute('aria-label', kx(STATE_LABELS[index] || STATE_LABELS[0]));
      steps.forEach((step, i) => step.classList.toggle('is-active', i === index));
      tabs.forEach((tab, i) => (i === index ? tab.setAttribute('aria-current', 'step') : tab.removeAttribute('aria-current')));
      if (!isFirst && !reduceMQ.matches) {
        visual.classList.add('is-gliding');
        clearTimeout(glideTimer);
        glideTimer = setTimeout(() => visual.classList.remove('is-gliding'), GLIDE_MS);
      }
    }

    function releaseJump() {
      jumpTarget = null;
      clearTimeout(jumpTimer);
    }

    function update() {
      raf = 0;
      // Reads first, writes after.
      const width = device.clientWidth;
      const line = activeLine();
      const rects = steps.map(step => step.getBoundingClientRect());

      let current = 0;
      let progress = 0;
      rects.forEach((r, i) => {
        if (r.top <= line) {
          current = i;
          progress = i + Math.min(1, (line - r.top) / Math.max(1, r.height));
        }
      });

      const k = width / ART_WIDTH;
      if (k > 0 && Math.abs(k - scale) > 0.001) {
        scale = k;
        device.style.setProperty('--k', k.toFixed(4));
        schedule(); // the pinned height changed, so the active line moves
      }
      steps.forEach((step, i) => step.style.setProperty('--p', clamp01(progress - i).toFixed(3)));
      tabs.forEach((tab, i) => tab.style.setProperty('--p', clamp01(progress - i).toFixed(3)));

      if (jumpTarget !== null) {
        if (current !== jumpTarget) return;
        releaseJump();
      }
      setState(current);
    }

    function jumpTo(index) {
      const step = steps[index];
      if (!step) return;
      const rect = step.getBoundingClientRect();
      const anchor = stackMQ.matches ? visual.offsetHeight + STACKED_GAP : activeLine() - JUMP_LEAD;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const top = Math.max(0, Math.min(max, window.scrollY + rect.top - anchor));
      jumpTarget = index;
      clearTimeout(jumpTimer);
      jumpTimer = setTimeout(() => { releaseJump(); schedule(); }, JUMP_RELEASE_MS);
      setState(index); // go straight to the target instead of passing through every state on the way
      window.scrollTo({ top, behavior: reduceMQ.matches ? 'auto' : 'smooth' });
    }

    const onScroll = () => { if (inView) schedule(); };
    const onClick = e => {
      const tab = e.target.closest('[data-step-target]');
      if (tab) jumpTo(Number(tab.dataset.stepTarget));
    };
    const onKeydown = e => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      let next = null;
      if (e.key === 'ArrowRight') next = (i + 1) % tabs.length;
      else if (e.key === 'ArrowLeft') next = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = tabs.length - 1;
      if (next === null) return;
      e.preventDefault();
      tabs[next].focus();
    };
    const syncPaused = () => root.classList.toggle('is-paused', document.hidden || !inView);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('visibilitychange', syncPaused);
    if (nav) {
      nav.addEventListener('click', onClick);
      nav.addEventListener('keydown', onKeydown);
    }

    const ro = 'ResizeObserver' in window ? new ResizeObserver(schedule) : null;
    if (ro) ro.observe(device);

    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
          inView = entries[entries.length - 1].isIntersecting;
          syncPaused();
          if (inView) schedule();
        })
      : null;
    if (io) io.observe(root);

    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule, () => {});
    update();

    return () => {
      destroyed = true;
      cancelAnimationFrame(raf);
      clearTimeout(jumpTimer);
      clearTimeout(glideTimer);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('visibilitychange', syncPaused);
      if (nav) {
        nav.removeEventListener('click', onClick);
        nav.removeEventListener('keydown', onKeydown);
      }
      if (ro) ro.disconnect();
      if (io) io.disconnect();
    };
  }

  function mountTrialForm(form) {
    const input = form.querySelector('input[type="email"]');
    const button = form.querySelector('button[type="submit"]');
    const label = form.querySelector('.fs-btn__label');
    const status = form.querySelector('.fs-form__status');
    if (!input || !button || !label || !status) return () => {};
    let timer = 0;

    const setStatus = (text, tone) => {
      status.textContent = text;
      if (tone) status.dataset.tone = tone;
      else delete status.dataset.tone;
    };

    const onSubmit = e => {
      e.preventDefault();
      if (form.classList.contains('is-loading')) return;
      if (!EMAIL_PATTERN.test(input.value.trim())) {
        input.setAttribute('aria-invalid', 'true');
        setStatus(kx('Enter a work email like name@example.com.'), 'error');
        input.focus();
        return;
      }
      input.removeAttribute('aria-invalid');
      form.classList.remove('is-done');
      form.classList.add('is-loading');
      button.setAttribute('aria-disabled', 'true');
      label.textContent = kx('Creating workspace…');
      setStatus('', null);
      timer = setTimeout(() => {
        form.classList.remove('is-loading');
        form.classList.add('is-done');
        button.removeAttribute('aria-disabled');
        label.textContent = kx('Workspace ready');
        setStatus(kx('Check your inbox. Your Brellow workspace is warming up.'), 'ok');
      }, LOADING_MS);
    };

    const onInput = () => {
      if (input.hasAttribute('aria-invalid')) {
        input.removeAttribute('aria-invalid');
        setStatus('', null);
      }
      if (form.classList.contains('is-done')) {
        form.classList.remove('is-done');
        label.textContent = kx('Start free trial');
        setStatus('', null);
      }
    };

    form.addEventListener('submit', onSubmit);
    input.addEventListener('input', onInput);

    return () => {
      clearTimeout(timer);
      form.removeEventListener('submit', onSubmit);
      input.removeEventListener('input', onInput);
    };
  }

  const cleanups = [];
  document.querySelectorAll(ROOT_SELECTOR).forEach(root => {
    cleanups.push(mountStickyStory(root));
    root.querySelectorAll(FORM_SELECTOR).forEach(form => cleanups.push(mountTrialForm(form)));
  });

  // Teardown hook for hosts that remove the section without reloading the page.
  window.fsStickyStory = {
    destroy() { cleanups.splice(0).forEach(fn => fn()); },
  };
})();
