'use strict';

(() => {
  /* ---------- Options ---------- */
  const FIELD_SELECTOR = '[data-orb-field]';
  const LAYER_SELECTOR = '[data-orb-layer]';
  const CARD_SELECTOR = '.glass';
  const IDLE_CLASS = 'is-idle';         // pauses the CSS float while off screen, hidden or paused
  const NUDGE_REACH = 0.26;             // how far past an orb's edge the pointer is felt, as a fraction of the field's mean side
  const NUDGE_MAX = 0.1;                // largest push for the nearest orb, as a fraction of the field's mean side
  const SPRING_STIFFNESS = 110;
  const SPRING_DAMPING = 15;            // below 2 * sqrt(stiffness), so orbs settle with a soft overshoot
  const REST_EPSILON = 0.05;            // px and px/s under which an orb counts as settled
  const MAX_STEP = 1 / 30;              // longest simulated frame, in seconds
  const MAX_DEPTH_BLUR = 5;             // px of blur on an orb at depth 0
  const ALPHA_FAR = 0.62;               // opacity at depth 0; depth 1 adds ALPHA_RANGE
  const ALPHA_RANGE = 0.3;

  // x, y: center in % of the field. s: diameter in % of the field's mean side.
  // c: highlight, body and edge colors. d: depth from 0 (far, blurred) to 1 (near, pushed most).
  // t: float period in seconds. ax, ay: float drift in % of the mean side.
  const ORB_SETS = {
    warm: [
      { x: 18, y: 26, s: 50, d: 1, t: 28, ax: 3, ay: -4, c: ['#FFE6D3', '#FF9A8B', '#B23A6E'] },
      { x: 84, y: 74, s: 44, d: 0.85, t: 33, ax: -4, ay: -3, c: ['#FFD9E4', '#FF6F91', '#4A2A7A'] },
      { x: 80, y: 16, s: 22, d: 0.55, t: 24, ax: -3, ay: 4, c: ['#FFF3DC', '#FFB98A', '#D9536C'] },
      { x: 34, y: 88, s: 20, d: 0.5, t: 21, ax: 4, ay: -3, c: ['#FFEAF1', '#FF99AC', '#6E2C7C'] },
      { x: 4, y: 68, s: 12, d: 0.4, t: 20, ax: 3, ay: -3, c: ['#FFF0E6', '#FFA69E', '#8C3A72'] },
      { x: 56, y: 6, s: 10, d: 0.3, t: 18, ax: 3, ay: 3, c: ['#FFFFFF', '#FFC9A8', '#FF7A8A'] },
    ],
    cool: [
      { x: 16, y: 30, s: 46, d: 1, t: 30, ax: 3, ay: 4, c: ['#EAF4FF', '#A1C4FD', '#3B3FA8'] },
      { x: 86, y: 70, s: 40, d: 0.85, t: 26, ax: -4, ay: -3, c: ['#E6FBFF', '#8EE3F5', '#2F5BBF'] },
      { x: 68, y: 10, s: 18, d: 0.55, t: 22, ax: -3, ay: 3, c: ['#F3E9FF', '#C3B5FF', '#5B4BC4'] },
      { x: 40, y: 94, s: 16, d: 0.45, t: 19, ax: 3, ay: -3, c: ['#F0F7FF', '#9DB8FF', '#30307A'] },
      { x: 96, y: 20, s: 9, d: 0.3, t: 17, ax: -2, ay: 3, c: ['#FFFFFF', '#C2E9FB', '#6E8BFF'] },
    ],
    mono: [
      { x: 20, y: 72, s: 44, d: 1, t: 29, ax: 3, ay: -4, c: ['#FFFFFF', '#C9C6E0', '#302B63'] },
      { x: 82, y: 28, s: 38, d: 0.85, t: 25, ax: -4, ay: 3, c: ['#F6F5FB', '#9C98C2', '#1E1A4A'] },
      { x: 56, y: 94, s: 16, d: 0.5, t: 21, ax: 3, ay: -3, c: ['#FFFFFF', '#E2E0F0', '#5B5788'] },
      { x: 8, y: 14, s: 14, d: 0.4, t: 19, ax: 3, ay: 3, c: ['#EDEBF7', '#8784AD', '#25214F'] },
      { x: 94, y: 86, s: 9, d: 0.3, t: 17, ax: -2, ay: -3, c: ['#FFFFFF', '#BDBAD6', '#3E3A6E'] },
    ],
  };

  // Demo copy written by the script; each string has a Portuguese entry in pt.js.
  const COPY = {
    pause: 'Pause motion',
    resume: 'Resume motion',
    quietOn: '3 alerts are waiting until 8 AM. Favorites can still ring through.',
    quietOff: 'Alerts arrive the moment they happen. Switch on to hold them overnight.',
    chipOn: 'Held until 8 AM',
    chipOff: 'Delivering live',
  };

  const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const reduceQuery = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  // Shared motion state: the OS preference and the demo's pause button.
  const motion = {
    reduced: Boolean(reduceQuery && reduceQuery.matches),
    paused: false,
    get enabled() { return !this.reduced && !this.paused; },
  };

  function makeOrb(o, i) {
    const el = document.createElement('span');
    el.className = 'orb';
    const st = el.style;
    st.setProperty('--x', `${o.x}%`);
    st.setProperty('--y', `${o.y}%`);
    st.setProperty('--s', String(o.s));
    st.setProperty('--c1', o.c[0]);
    st.setProperty('--c2', o.c[1]);
    st.setProperty('--c3', o.c[2]);
    st.setProperty('--alpha', (ALPHA_FAR + o.d * ALPHA_RANGE).toFixed(2));
    st.setProperty('--blur', `${((1 - o.d) * MAX_DEPTH_BLUR).toFixed(1)}px`);
    st.setProperty('--dur', `${o.t}s`);
    // A negative delay starts every orb at a different point of its loop.
    st.setProperty('--delay', `${(-o.t * ((i * 0.618) % 1)).toFixed(2)}s`);
    st.setProperty('--ax', String(o.ax));
    st.setProperty('--ay', String(o.ay));
    return el;
  }

  function mountField(field) {
    const set = ORB_SETS[field.dataset.orbField];
    const layer = field.querySelector(LAYER_SELECTOR);
    if (!set || !layer) return null;
    const card = field.querySelector(CARD_SELECTOR);

    // Far orbs first so nearer ones paint on top.
    const orbs = [...set].sort((a, b) => a.d - b.d).map((data, i) => {
      const el = makeOrb(data, i);
      layer.append(el);
      return { el, depth: data.d, r: 0, cx: 0, cy: 0, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
    });

    let mean = 0;
    let frame = 0;
    let last = 0;
    let onScreen = true;

    function measure() {
      mean = (field.clientWidth + field.clientHeight) / 2;
      field.style.setProperty('--u', `${(mean / 100).toFixed(3)}px`);
      for (const o of orbs) {
        o.r = o.el.offsetWidth / 2;
        o.cx = o.el.offsetLeft + o.r;
        o.cy = o.el.offsetTop + o.r;
      }
    }

    const canMove = () => motion.enabled && onScreen && !document.hidden;

    function render(o) {
      o.el.style.transform = o.x || o.y ? `translate3d(${o.x.toFixed(2)}px, ${o.y.toFixed(2)}px, 0)` : '';
    }

    function step(now) {
      const dt = Math.min(Math.max((now - last) / 1000, 0), MAX_STEP);
      last = now;
      let moving = false;
      for (const o of orbs) {
        o.vx += (SPRING_STIFFNESS * (o.tx - o.x) - SPRING_DAMPING * o.vx) * dt;
        o.vy += (SPRING_STIFFNESS * (o.ty - o.y) - SPRING_DAMPING * o.vy) * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        const settled = Math.abs(o.tx - o.x) < REST_EPSILON && Math.abs(o.ty - o.y) < REST_EPSILON
          && Math.abs(o.vx) < REST_EPSILON && Math.abs(o.vy) < REST_EPSILON;
        if (settled) { o.x = o.tx; o.y = o.ty; o.vx = 0; o.vy = 0; } else moving = true;
        render(o);
      }
      frame = moving && canMove() ? requestAnimationFrame(step) : 0;
    }

    function kick() {
      if (frame || !canMove()) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    }

    function stop() {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    // Each orb gets a target offset away from the pointer; nearer orbs move further.
    function aim(px, py) {
      const reach = NUDGE_REACH * mean;
      const push = NUDGE_MAX * mean;
      for (const o of orbs) {
        const dx = o.cx - px;
        const dy = o.cy - py;
        const d = Math.hypot(dx, dy) || 0.001;
        const range = o.r + reach;
        if (d >= range) { o.tx = 0; o.ty = 0; continue; }
        const f = 1 - d / range;
        const amount = push * f * f * (3 - 2 * f) * (0.5 + 0.5 * o.depth);
        o.tx = (dx / d) * amount;
        o.ty = (dy / d) * amount;
      }
    }

    function release() {
      for (const o of orbs) { o.tx = 0; o.ty = 0; }
      kick();
    }

    function onPointer(e) {
      if (!motion.enabled) return;
      const rect = field.getBoundingClientRect();
      aim(e.clientX - rect.left, e.clientY - rect.top);
      kick();
    }

    // The sheen on the card follows the pointer.
    function onCardPointer(e) {
      if (motion.reduced) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
    }

    function sync() {
      const idle = !onScreen || document.hidden || !motion.enabled;
      field.classList.toggle(IDLE_CLASS, idle);
      if (idle) stop(); else kick();
    }

    function reset() {
      stop();
      for (const o of orbs) { o.x = o.y = o.vx = o.vy = o.tx = o.ty = 0; render(o); }
      if (card) { card.style.removeProperty('--mx'); card.style.removeProperty('--my'); }
    }

    measure();

    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
        for (const entry of entries) onScreen = entry.isIntersecting;
        sync();
      })
      : null;
    if (io) io.observe(field);

    const ro = 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
    if (ro) ro.observe(field);
    else window.addEventListener('resize', measure);

    field.addEventListener('pointermove', onPointer, { passive: true });
    field.addEventListener('pointerdown', onPointer, { passive: true });
    field.addEventListener('pointerleave', release);
    field.addEventListener('pointercancel', release);
    if (card) card.addEventListener('pointermove', onCardPointer, { passive: true });
    sync();

    function destroy() {
      stop();
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', measure);
      field.removeEventListener('pointermove', onPointer);
      field.removeEventListener('pointerdown', onPointer);
      field.removeEventListener('pointerleave', release);
      field.removeEventListener('pointercancel', release);
      if (card) {
        card.removeEventListener('pointermove', onCardPointer);
        card.style.removeProperty('--mx');
        card.style.removeProperty('--my');
      }
      layer.replaceChildren();
      field.classList.remove(IDLE_CLASS);
      field.style.removeProperty('--u');
    }

    return { sync, reset, destroy };
  }

  function startOrbs() {
    const fields = [...document.querySelectorAll(FIELD_SELECTOR)].map(mountField).filter(Boolean);
    const onVisibility = () => fields.forEach(f => f.sync());
    const onReduce = () => {
      motion.reduced = reduceQuery.matches;
      fields.forEach(f => { if (motion.reduced) f.reset(); f.sync(); });
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (reduceQuery && typeof reduceQuery.addEventListener === 'function') reduceQuery.addEventListener('change', onReduce);

    return {
      sync: () => fields.forEach(f => f.sync()),
      stop() {
        document.removeEventListener('visibilitychange', onVisibility);
        if (reduceQuery && typeof reduceQuery.removeEventListener === 'function') reduceQuery.removeEventListener('change', onReduce);
        fields.forEach(f => f.destroy());
      },
    };
  }

  /* ---------- Demo controls ---------- */
  // The visible label states the action ("Pause motion" / "Resume motion"), so the button
  // carries no aria-pressed; data-paused only swaps the icon.
  function bindMotionToggle(button, getOrbs) {
    const label = button.querySelector('[data-motion-label]');
    button.addEventListener('click', () => {
      motion.paused = !motion.paused;
      button.dataset.paused = String(motion.paused);
      if (label) label.textContent = tr(motion.paused ? COPY.resume : COPY.pause);
      getOrbs().sync();
    });
  }

  function bindTabs(list) {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      for (const t of tabs) {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.hidden = !on;
      }
      if (focus) tab.focus();
    };
    list.addEventListener('click', e => {
      const tab = e.target.closest('[role="tab"]');
      if (tab) select(tab, false);
    });
    list.addEventListener('keydown', e => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const keys = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      select(tabs[keys[e.key]], true);
    });
  }

  function bindQuietSwitch(button) {
    const text = document.querySelector('[data-quiet-text]');
    const chip = document.querySelector('[data-quiet-chip]');
    const chipLabel = document.querySelector('[data-quiet-chip-label]');
    button.addEventListener('click', () => {
      const on = button.getAttribute('aria-checked') !== 'true';
      button.setAttribute('aria-checked', String(on));
      if (text) text.textContent = tr(on ? COPY.quietOn : COPY.quietOff);
      if (chip) chip.dataset.state = on ? 'on' : 'off';
      if (chipLabel) chipLabel.textContent = tr(on ? COPY.chipOn : COPY.chipOff);
    });
  }

  let orbs = startOrbs();
  const toggle = document.querySelector('[data-motion-toggle]');
  if (toggle) bindMotionToggle(toggle, () => orbs);
  document.querySelectorAll('[data-tabs]').forEach(bindTabs);
  const quiet = document.querySelector('[data-quiet-switch]');
  if (quiet) bindQuietSwitch(quiet);

  // Tear down on leave; rebuild when the page comes back from the back-forward cache.
  window.addEventListener('pagehide', () => orbs.stop());
  window.addEventListener('pageshow', e => { if (e.persisted) orbs = startOrbs(); });
})();
