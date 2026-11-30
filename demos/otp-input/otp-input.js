'use strict';

(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-otp]';
  const VERIFY_DELAY = 1200;   // ms the demo verifier waits before answering
  const ERROR_HOLD = 900;      // ms the wrong code stays on screen before the boxes clear
  const RESEND_SECONDS = 30;   // countdown used when data-otp-resend is missing
  const TYPE_STEP = 120;       // ms between digits when the demo replays typing

  const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReduced = () => !!(motionQuery && motionQuery.matches);
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  /**
   * Turns a .otp form into a one-time code input.
   * options.verify(code) may return a boolean or a Promise<boolean>. Without it the demo
   * compares against data-otp-code after VERIFY_DELAY.
   * Digits already present in the cells at init are kept and the input starts in the filling state.
   * With data-otp-initial="success" and every cell filled, it starts in the success state instead,
   * without calling verify and without firing otp:success.
   * Returns { reset, play, focus, destroy, state, value }.
   */
  function initOtp(root, options = {}) {
    const cells = Array.from(root.querySelectorAll('.otp__cell'));
    const size = cells.length;
    const valueInput = root.querySelector('.otp__value');
    const msg = root.querySelector('.otp__msg');
    const msgText = root.querySelector('.otp__msg-text');
    const resend = root.querySelector('.otp__resend');
    const timeEl = root.querySelector('.otp__time');
    const ringFill = root.querySelector('.otp__ring-fill');
    const ringLength = ringFill ? 2 * Math.PI * parseFloat(ringFill.getAttribute('r') || '8') : 0;

    const expected = root.dataset.otpCode || '';
    const resendSeconds = Math.max(1, parseInt(root.dataset.otpResend, 10) || RESEND_SECONDS);
    const successText = root.dataset.otpSuccess || 'Code verified.';
    const initial = root.dataset.otpInitial || '';

    const ac = new AbortController();
    const on = (el, type, fn) => { if (el) el.addEventListener(type, fn, { signal: ac.signal }); };
    const timeouts = new Set();
    const later = (fn, ms) => {
      const id = setTimeout(() => { timeouts.delete(id); fn(); }, ms);
      timeouts.add(id);
      return id;
    };

    let state = 'idle';
    let run = 0;          // ticket: bumps on reset/replay so stale verify answers are ignored
    let interval = 0;
    let deadline = 0;
    let lastShown = -1;
    let script = [];

    const verify = typeof options.verify === 'function'
      ? options.verify
      : code => new Promise(resolve => later(() => resolve(code === expected), VERIFY_DELAY));

    const code = () => cells.map(c => c.value).join('');
    const firstEmpty = () => cells.findIndex(c => !c.value);
    const locked = () => state === 'verifying' || state === 'success';

    function setState(next) {
      state = next;
      root.dataset.state = next;
      const lock = locked();
      cells.forEach(c => {
        c.readOnly = lock;
        c.tabIndex = next === 'success' ? -1 : 0;
        c.setAttribute('aria-invalid', String(next === 'error'));
      });
    }

    function say(text, tone) {
      if (!msg || !msgText) return;
      msg.dataset.tone = tone || '';
      msgText.textContent = text ? tr(text) : '';
    }

    function paint() {
      cells.forEach(c => c.classList.toggle('is-filled', c.value !== ''));
      if (valueInput) valueInput.value = code();
    }

    function focusCell(i) {
      const c = cells[Math.max(0, Math.min(size - 1, i))];
      if (c) c.focus();
    }

    function fillFrom(start, digits) {
      let i = start;
      for (const d of digits) { if (i >= size) break; cells[i].value = d; i++; }
      return i;
    }

    function stopScript() {
      script.forEach(id => { clearTimeout(id); timeouts.delete(id); });
      script = [];
    }

    // Called after any change to the digits.
    function changed() {
      paint();
      if (locked()) return;
      const value = code();
      if (value && msg && (msg.dataset.tone === 'error' || msg.dataset.tone === 'info')) say('');
      setState(value ? 'filling' : 'idle');
      if (value.length === size) submit();
    }

    function submit() {
      const value = code();
      if (value.length !== size || locked()) return;
      const ticket = ++run;
      root.classList.remove('is-shaking');
      setState('verifying');
      say('Checking code…', 'busy');
      Promise.resolve()
        .then(() => verify(value))
        .then(ok => { if (ticket === run) (ok ? succeed(value) : fail()); },
              () => { if (ticket === run) fail(); });
    }

    function succeed(value) {
      setState('success');
      say(successText, 'success');
      root.dispatchEvent(new CustomEvent('otp:success', { bubbles: true, detail: { code: value } }));
    }

    function fail() {
      const ticket = run;
      setState('error');
      say("That code didn't match. Check the latest message and try again.", 'error');
      root.classList.remove('is-shaking');
      void root.offsetWidth; // restart the shake
      root.classList.add('is-shaking');
      later(() => {
        if (ticket !== run || state !== 'error') return;
        root.classList.remove('is-shaking');
        const refocus = root.contains(document.activeElement);
        cells.forEach(c => { c.value = ''; });
        paint();
        setState('idle');
        if (refocus) focusCell(0);
      }, ERROR_HOLD);
    }

    /* ---------- Resend countdown (deadline based, paused while the tab is hidden) ---------- */
    function draw(left) {
      if (left === lastShown) return;
      lastShown = left;
      if (timeEl) timeEl.textContent = fmt(left);
      if (ringFill) ringFill.style.strokeDashoffset = String(ringLength * (1 - left / resendSeconds));
    }
    function tick() {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      draw(left);
      if (left === 0) {
        pause();
        root.classList.remove('is-counting');
        if (resend) resend.setAttribute('aria-disabled', 'false');
      }
    }
    function pause() { clearInterval(interval); interval = 0; }
    function resume() {
      if (!interval && root.classList.contains('is-counting') && !document.hidden) interval = setInterval(tick, 250);
    }
    function startTimer() {
      pause();
      deadline = Date.now() + resendSeconds * 1000;
      lastShown = -1;
      root.classList.add('is-counting');
      if (resend) resend.setAttribute('aria-disabled', 'true');
      tick();
      resume();
    }

    /* ---------- Public actions ---------- */
    function clearDigits() {
      run++;
      stopScript();
      root.classList.remove('is-shaking');
      cells.forEach(c => { c.value = ''; });
      paint();
      setState('idle');
      say('');
    }

    function reset() {
      timeouts.forEach(clearTimeout);
      timeouts.clear();
      clearDigits();
      startTimer();
    }

    // Replays typing (or a paste) of `value`; used by the demo controls.
    function play(value, mode) {
      clearDigits();
      const digits = String(value || '').replace(/\D/g, '').slice(0, size);
      if (mode === 'paste' || prefersReduced()) { fillFrom(0, digits); changed(); return; }
      [...digits].forEach((d, k) => {
        script.push(later(() => { cells[k].value = d; changed(); }, TYPE_STEP * (k + 1)));
      });
    }

    /* ---------- Cell behavior ---------- */
    cells.forEach((cell, i) => {
      on(cell, 'focus', () => { if (!cell.readOnly) cell.select(); });

      // A click past the first empty box jumps back to it; clicks on earlier boxes stay put.
      on(cell, 'click', () => {
        const f = firstEmpty();
        if (!locked() && f !== -1 && i > f) focusCell(f);
        else if (!cell.readOnly) cell.select();
      });

      on(cell, 'beforeinput', e => {
        if (e.inputType === 'insertText' && e.data && !/\d/.test(e.data)) e.preventDefault();
        // Some virtual keyboards skip keydown for Backspace; handle the empty box here.
        if (e.inputType === 'deleteContentBackward' && !cell.value && !locked() && i > 0) {
          e.preventDefault();
          stopScript();
          cells[i - 1].value = '';
          focusCell(i - 1);
          changed();
        }
      });

      on(cell, 'input', e => {
        if (locked()) return;
        stopScript();
        const raw = cell.value.replace(/\D/g, '');
        if (!raw) { cell.value = ''; changed(); return; }
        const typed = e.inputType === 'insertText' && e.data ? e.data.replace(/\D/g, '') : '';
        if (raw.length === 1 || typed.length === 1) {
          cell.value = raw.length === 1 ? raw : typed;
          if (i < size - 1) focusCell(i + 1);
          changed();
          return;
        }
        // Autofill (one-time-code) or IME dropped several digits into one box: spread them.
        const start = raw.length >= size ? 0 : i;
        const next = fillFrom(start, raw.slice(0, size - start));
        focusCell(Math.min(next, size - 1));
        changed();
      });

      on(cell, 'keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        switch (e.key) {
          case 'ArrowLeft': e.preventDefault(); focusCell(i - 1); break;
          case 'ArrowRight': e.preventDefault(); focusCell(i + 1); break;
          case 'Home': e.preventDefault(); focusCell(0); break;
          case 'End': e.preventDefault(); focusCell(size - 1); break;
          case 'Backspace':
            if (locked()) return;
            e.preventDefault();
            stopScript();
            if (cell.value) cell.value = '';
            else if (i > 0) { cells[i - 1].value = ''; focusCell(i - 1); }
            changed();
            break;
          case 'Delete':
            if (locked()) return;
            e.preventDefault();
            stopScript();
            cell.value = '';
            changed();
            break;
          case 'Enter':
            e.preventDefault();
            submit();
            break;
        }
      });

      on(cell, 'paste', e => {
        e.preventDefault();
        if (locked()) return;
        stopScript();
        const text = e.clipboardData ? e.clipboardData.getData('text') : '';
        const digits = text.replace(/\D/g, '');
        if (!digits) { say('Only digits can be pasted here.', 'info'); return; }
        const start = digits.length >= size ? 0 : i;
        const next = fillFrom(start, digits.slice(0, size - start));
        focusCell(Math.min(next, size - 1));
        changed();
      });
    });

    on(root, 'submit', e => { e.preventDefault(); submit(); });

    on(resend, 'click', () => {
      if (resend.getAttribute('aria-disabled') === 'true' || locked()) return;
      reset();
      say('A new code is on its way.', 'info');
      focusCell(0);
    });

    on(document, 'visibilitychange', () => {
      if (document.hidden) pause();
      else if (root.classList.contains('is-counting')) { tick(); resume(); }
    });

    if (ringFill) ringFill.style.strokeDasharray = String(ringLength);
    // Keep only digits that were already in the markup; a prefilled code does not auto-submit.
    cells.forEach(c => { c.value = c.value.replace(/\D/g, '').slice(0, 1); });
    paint();
    if (initial === 'success' && code().length === size) {
      setState('success');
      say(successText, 'success');
    } else {
      setState(code() ? 'filling' : 'idle');
    }
    startTimer();

    return {
      reset,
      play,
      focus: () => focusCell(Math.max(0, firstEmpty())),
      destroy() {
        run++;
        ac.abort();
        pause();
        timeouts.forEach(clearTimeout);
        timeouts.clear();
        script = [];
      },
      get state() { return state; },
      get value() { return code(); },
    };
  }

  /* ---------- Demo wiring ---------- */
  const instances = new Map();
  document.querySelectorAll(SELECTOR).forEach(root => {
    const api = initOtp(root);
    if (root.id) instances.set(root.id, api);
  });

  document.querySelectorAll('[data-otp-reset]').forEach(btn => {
    btn.addEventListener('click', () => {
      const api = instances.get(btn.dataset.otpReset);
      if (!api) return;
      api.reset();
      if (btn.hasAttribute('data-otp-focus')) api.focus();
    });
  });

  document.querySelectorAll('[data-otp-play]').forEach(btn => {
    btn.addEventListener('click', () => {
      const api = instances.get(btn.dataset.otpTarget);
      if (api) api.play(btn.dataset.otpPlay, btn.dataset.otpMode);
    });
  });
})();
