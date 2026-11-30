'use strict';

/*
  Gooey Floating Action Menu
  The colored shapes are drawn in one SVG per menu and filtered by #gfab-goo (blur, then an alpha threshold),
  so shapes that come close melt into one blob and thin necks disappear. That threshold is what makes a
  bridge look like it snaps. Focusable HTML buttons sit above the SVG and follow the same coordinates.
*/
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-gfab]';
  const SCOPE_SELECTOR = '[data-gfab-scope]';  // clicks inside the scope but outside the menu close it
  const FILTER_ID = 'gfab-goo';

  // Radii, gaps and stagger in px / ms. order: which item leaves first ('forward' = index 0 first).
  const LAYOUTS = {
    radial:  { fab: 30, item: 23, radius: 112, from: 162, to: 18, stagger: 40, order: 'forward' },
    up:      { fab: 30, item: 22, firstGap: 20, gap: 14, stagger: 50, order: 'reverse' },
    toolbar: { fab: 28, item: 21, firstGap: 18, gap: 3, stagger: 40, order: 'reverse' },
  };
  const EDGE = 24;          // distance from the surface edge to the main blob
  const SIDE_ROOM = 12;     // radial: breathing room left and right of the arc
  const LABEL_ROOM = 40;    // radial: room above the arc for the current label
  const MIN_SCALE = 0.72;   // layouts shrink to fit narrow containers, never below this
  const MIN_HIT = 40;       // smallest button hit area in px

  const OPEN_SPRING = { k: 340, zeta: 0.5 };       // bouncy flight out
  const CLOSE_SPRING = { k: 420, zeta: 0.8 };      // firmer pull home
  const MAIN_SPRING = { k: 380, zeta: 0.3 };       // jelly wobble of the main blob
  const ITEM_SCALE_SPRING = { k: 420, zeta: 0.38 };

  const SNAP_AT = 0.72;         // fraction of the travel at which an item's bridge breaks
  const CAPTURE_AT = 0.6;       // on close, a bridge reaches out once the item is inside this fraction
  const BRIDGE_START = 0.8;     // bridge width at departure, as a fraction of the item diameter
  const BRIDGE_SNAP = 11;       // bridge width (px) when it breaks; the filter erases anything under about 8 px
  const BRIDGE_HOLD = 12;       // width of the link to the current item (data-tether="true")
  const BRIDGE_OVERLAP = 6;     // the two halves of a connected bridge overlap by this much
  const CAPTURE_WIDTH = 0.6;    // capture bridge width, as a fraction of the departure width
  const STRETCH_CURVE = 0.8;    // how fast the neck thins while stretching (1 = linear)
  const EXTEND_RATE = 12;       // per second, a bridge growing toward its partner
  const RETRACT_RATE = 24;      // per second, the broken halves recoiling
  const WIDTH_RATE = 12;

  const OPEN_KICK = 2.6;        // squash of the main blob on open / close, in scale units per second
  const CLOSE_KICK = 1.8;
  const SNAP_RECOIL = 0.9;      // main blob swell each time a bridge breaks
  const SNAP_BULGE = 2.2;       // item bulge when it pulls free
  const PRESS_KICK = 2.4;
  const SELECT_KICK = 3;
  const HOVER_SCALE = 1.06;
  const PRESS_SCALE = 0.92;
  const CURRENT_SCALE = 1.14;
  const ICON_HIDE = 0.55;       // icons stay hidden until an item is this many main radii out...
  const ICON_FADE = 0.6;        // ...and fade in over this many more

  const TOAST_MS = 2400;
  const MAX_DT = 1 / 30;
  const EPS = 0.002;
  const EPS_POS = 0.15;
  const EPS_SPEED = 0.5;
  const EPS_RATE = 0.01;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const lerp = (a, b, k) => a + (b - a) * k;
  const rad = deg => (deg * Math.PI) / 180;
  const px = v => `${v.toFixed(2)}px`;
  const approach = (value, target, rate, dt) => value + (target - value) * (1 - Math.exp(-rate * dt));
  let uid = 0;

  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG_NS, name);
    if (attrs) setAttrs(el, attrs);
    return el;
  }
  function setAttrs(el, attrs) {
    for (const key in attrs) {
      const v = attrs[key];
      el.setAttribute(key, typeof v === 'number' ? v.toFixed(2) : v);
    }
  }
  // Damped spring, semi-implicit Euler. body[key] chases target, body[velKey] is its velocity.
  function spring(body, key, velKey, target, { k, zeta }, dt) {
    const damping = 2 * zeta * Math.sqrt(k);
    body[velKey] += (k * (target - body[key]) - damping * body[velKey]) * dt;
    body[key] += body[velKey] * dt;
  }

  // Each layout returns a scale factor, the main blob center and one slot per item, in container px.
  const GEOMETRY = {
    radial(cfg, w, h, n) {
      const spanX = cfg.radius * Math.max(Math.abs(Math.cos(rad(cfg.from))), Math.abs(Math.cos(rad(cfg.to)))) + cfg.item;
      const needH = EDGE + cfg.fab + cfg.radius + cfg.item + LABEL_ROOM;
      const s = Math.max(MIN_SCALE, Math.min(1, (w - 2 * SIDE_ROOM) / (2 * spanX), h / needH));
      const mx = w / 2;
      const my = h - EDGE - cfg.fab * s;
      const slots = [];
      for (let i = 0; i < n; i++) {
        const a = rad(lerp(cfg.from, cfg.to, n > 1 ? i / (n - 1) : 0.5));
        slots.push({ x: mx + Math.cos(a) * cfg.radius * s, y: my - Math.sin(a) * cfg.radius * s });
      }
      return { s, mx, my, slots };
    },
    up(cfg, w, h, n) {
      const need = 2 * EDGE + 2 * cfg.fab + cfg.firstGap + n * 2 * cfg.item + (n - 1) * cfg.gap;
      const s = Math.max(MIN_SCALE, Math.min(1, h / need));
      const mx = w - EDGE - cfg.fab * s;
      const my = h - EDGE - cfg.fab * s;
      const first = (cfg.fab + cfg.firstGap + cfg.item) * s;
      const step = (2 * cfg.item + cfg.gap) * s;
      const slots = [];
      for (let i = 0; i < n; i++) slots.push({ x: mx, y: my - first - i * step });
      return { s, mx, my, slots };
    },
    toolbar(cfg, w, h, n) {
      const need = 2 * EDGE + 2 * cfg.fab + cfg.firstGap + n * 2 * cfg.item + (n - 1) * cfg.gap;
      const s = Math.max(MIN_SCALE, Math.min(1, w / need));
      const mx = EDGE + cfg.fab * s;
      const my = h - EDGE - cfg.fab * s;
      const first = (cfg.fab + cfg.firstGap + cfg.item) * s;
      const step = (2 * cfg.item + cfg.gap) * s;
      const slots = [];
      for (let i = 0; i < n; i++) slots.push({ x: mx + first + i * step, y: my });
      return { s, mx, my, slots };
    },
  };

  class GooeyMenu {
    constructor(root) {
      this.root = root;
      this.layout = LAYOUTS[root.dataset.layout] ? root.dataset.layout : 'radial';
      this.cfg = LAYOUTS[this.layout];
      this.toggle = root.querySelector('.gfab__toggle');
      this.menu = root.querySelector('.gfab__menu');
      this.buttons = Array.from(this.menu.querySelectorAll('.gfab__item'));
      this.toastEl = root.querySelector('.gfab__toast');
      this.scope = root.closest(SCOPE_SELECTOR) || document.documentElement;
      this.tether = root.dataset.tether === 'true';
      this.closeOnSelect = root.dataset.closeOnSelect !== 'false';
      this.open = root.hasAttribute('data-open');
      this.calm = Boolean(reduceMotion && reduceMotion.matches);
      this.visible = true;
      this.raf = 0;
      this.last = 0;
      this.toastTimer = 0;
      this.itemR = this.cfg.item;
      this.main = { x: 0, y: 0, r: this.cfg.fab, scale: 1, scaleV: 0, scaleT: 1 };

      const n = this.buttons.length;
      this.items = this.buttons.map((el, i) => ({
        el, i, rank: this.cfg.order === 'reverse' ? n - 1 - i : i,
        x: 0, y: 0, vx: 0, vy: 0, scale: 1, scaleV: 0,
        reach: 0, width: BRIDGE_HOLD, snapped: false, out: false, releaseAt: 0,
        slot: { x: 0, y: 0 }, slotDist: 1, circle: null, lineA: null, lineB: null,
      }));
      const start = parseInt(root.dataset.current, 10);
      this.current = this.open && start >= 0 && start < n ? start : -1;

      this.ac = new AbortController();
      this.tick = this.tick.bind(this);

      root.classList.toggle('gfab--calm', this.calm);
      this.items.forEach(it => it.el.style.setProperty('--i', it.rank));
      this.markCurrent();
      this.buildSvg();
      this.applyState();
      this.bindEvents();
      this.measure();
      this.settle();
    }

    buildSvg() {
      const gradId = `gfab-main-${++uid}`;
      const cs = getComputedStyle(this.root);
      const c1 = cs.getPropertyValue('--gfab-main').trim() || '#FF5C8A';
      const c2 = cs.getPropertyValue('--gfab-main-2').trim() || c1;
      this.mainColor = c1;

      this.svg = svgEl('svg', { class: 'gfab__goo', 'aria-hidden': 'true', focusable: 'false' });
      const defs = svgEl('defs');
      const grad = svgEl('linearGradient', { id: gradId, x1: '0', y1: '0', x2: '1', y2: '1' });
      grad.append(svgEl('stop', { offset: '0', 'stop-color': c1 }), svgEl('stop', { offset: '1', 'stop-color': c2 }));
      defs.append(grad);

      const goo = svgEl('g', { filter: `url(#${FILTER_ID})` });
      // An empty full-size rect makes the filter region cover the whole container, whatever the blobs do.
      this.frame = svgEl('rect', { x: '0', y: '0', width: '0', height: '0', fill: 'none' });
      const bridges = svgEl('g', { class: 'gfab__goo-bridges', 'stroke-linecap': 'round' });
      const blobs = svgEl('g', { class: 'gfab__goo-items' });
      for (const it of this.items) {
        const fill = this.fillOf(it.el);
        it.lineA = svgEl('line', { stroke: c1, 'stroke-width': '0' });
        it.lineB = svgEl('line', { stroke: fill, 'stroke-width': '0' });
        it.circle = svgEl('circle', { fill, r: '0' });
        bridges.append(it.lineA, it.lineB);
        blobs.append(it.circle);
      }
      this.mainCircle = svgEl('circle', { fill: `url(#${gradId})`, r: '0' });
      goo.append(this.frame, bridges, blobs, this.mainCircle);
      this.svg.append(defs, goo);
      this.root.prepend(this.svg);
    }

    fillOf(el) {
      const cs = getComputedStyle(el);
      const read = name => cs.getPropertyValue(name).trim();
      const base = read('--fill') || read('--gfab-item-fill') || this.mainColor;
      if (el.getAttribute('aria-checked') !== 'true') return base;
      return read('--fill-on') || read('--gfab-item-fill-on') || base;
    }

    bindEvents() {
      const signal = this.ac.signal;
      const on = (target, type, fn) => target.addEventListener(type, fn, { signal });
      const { toggle, menu, main } = this;

      on(toggle, 'click', e => {
        const viaKeyboard = e.detail === 0;
        this.setOpen(!this.open);
        if (this.open && viaKeyboard) this.focusItem(0);
      });
      on(toggle, 'keydown', e => {
        if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
        e.preventDefault();
        this.setOpen(true);
        this.focusItem(0);
      });
      on(toggle, 'pointerenter', () => { main.scaleT = HOVER_SCALE; this.kick(); });
      on(toggle, 'pointerleave', () => { main.scaleT = 1; this.kick(); });
      on(toggle, 'pointerdown', () => { main.scaleT = PRESS_SCALE; this.kick(); });
      on(toggle, 'pointerup', () => { main.scaleT = HOVER_SCALE; this.kick(); });

      on(this.root, 'keydown', e => {
        if (e.key !== 'Escape' || !this.open) return;
        e.preventDefault();
        this.setOpen(false);
        toggle.focus();
      });
      on(menu, 'keydown', e => this.onMenuKey(e));
      on(menu, 'focusout', e => {
        if (this.open && !this.root.contains(e.relatedTarget)) this.setOpen(false);
      });

      this.items.forEach(it => {
        on(it.el, 'click', () => this.select(it.i));
        on(it.el, 'focus', () => this.setCurrent(it.i));
        on(it.el, 'pointerenter', () => this.setCurrent(it.i));
        on(it.el, 'pointerleave', () => this.setCurrent(this.focusedIndex()));
        on(it.el, 'pointerdown', () => { it.scaleV -= PRESS_KICK; this.kick(); });
      });

      on(document, 'pointerdown', e => {
        if (this.open && this.scope.contains(e.target) && !this.root.contains(e.target)) this.setOpen(false);
      });
      on(document, 'visibilitychange', () => { if (document.hidden) this.settle(); });

      if (typeof ResizeObserver === 'function') {
        this.ro = new ResizeObserver(() => this.onResize());
        this.ro.observe(this.root);
      } else {
        on(window, 'resize', () => this.onResize());
      }
      if (typeof IntersectionObserver === 'function') {
        this.io = new IntersectionObserver(entries => {
          this.visible = entries[entries.length - 1].isIntersecting;
          if (!this.visible) this.settle();
        });
        this.io.observe(this.root);
      }
      if (reduceMotion) {
        const onMotionChange = () => {
          this.calm = reduceMotion.matches;
          this.root.classList.toggle('gfab--calm', this.calm);
          this.settle();
        };
        if (typeof reduceMotion.addEventListener === 'function') reduceMotion.addEventListener('change', onMotionChange, { signal });
        else if (typeof reduceMotion.addListener === 'function') reduceMotion.addListener(onMotionChange);
      }
    }

    onMenuKey(e) {
      const n = this.buttons.length;
      const i = this.buttons.indexOf(document.activeElement);
      if (i < 0) return;
      // In the vertical stack, ArrowUp moves away from the button, like the stack itself.
      const forward = this.layout === 'up' ? ['ArrowUp', 'ArrowRight'] : ['ArrowRight', 'ArrowDown'];
      const back = this.layout === 'up' ? ['ArrowDown', 'ArrowLeft'] : ['ArrowLeft', 'ArrowUp'];
      let next = -1;
      if (forward.includes(e.key)) next = (i + 1) % n;
      else if (back.includes(e.key)) next = (i - 1 + n) % n;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = n - 1;
      if (next < 0) return;
      e.preventDefault();
      this.focusItem(next);
    }

    focusItem(i) {
      const btn = this.buttons[i];
      if (btn) btn.focus();
    }

    focusedIndex() {
      const i = this.buttons.indexOf(document.activeElement);
      if (i < 0) return -1;
      try { return this.buttons[i].matches(':focus-visible') ? i : -1; } catch { return i; }
    }

    setOpen(next) {
      next = Boolean(next);
      if (next === this.open) return;
      // Move focus out before the menu turns inert, so it is never stranded on a hidden item.
      if (!next && this.menu.contains(document.activeElement)) this.toggle.focus();
      this.open = next;
      if (!next) this.setCurrent(-1);
      this.applyState();
      const now = performance.now();
      const last = this.items.length - 1;
      for (const it of this.items) it.releaseAt = now + (next ? it.rank : last - it.rank) * this.cfg.stagger;
      this.main.scaleV -= next ? OPEN_KICK : CLOSE_KICK;
      this.kick();
    }

    applyState() {
      this.root.classList.toggle('is-open', this.open);
      this.toggle.setAttribute('aria-expanded', String(this.open));
      if ('inert' in this.menu) this.menu.inert = !this.open;
    }

    setCurrent(i) {
      if (!this.open) i = -1;
      if (i === this.current) return;
      this.current = i;
      this.markCurrent();
      this.kick();
    }

    markCurrent() {
      this.buttons.forEach((btn, j) => btn.classList.toggle('is-current', j === this.current));
    }

    select(i) {
      const it = this.items[i];
      const btn = it.el;
      const checkable = btn.getAttribute('role') === 'menuitemcheckbox';
      let checked = null;
      if (checkable) {
        checked = btn.getAttribute('aria-checked') !== 'true';
        btn.setAttribute('aria-checked', String(checked));
        const fill = this.fillOf(btn);
        it.circle.setAttribute('fill', fill);
        it.lineB.setAttribute('stroke', fill);
      }
      it.scaleV += SELECT_KICK;
      if (btn.dataset.toast) this.showToast(btn.dataset.toast);
      this.root.dispatchEvent(new CustomEvent('gfab:select', {
        bubbles: true,
        detail: { index: i, action: btn.dataset.action || '', checked },
      }));
      if (this.closeOnSelect && !checkable) this.setOpen(false);
      this.kick();
    }

    showToast(message) {
      if (!this.toastEl) return;
      this.toastEl.textContent = tr(message);
      this.toastEl.classList.add('is-visible');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => this.toastEl.classList.remove('is-visible'), TOAST_MS);
    }

    measure() {
      const w = this.root.clientWidth;
      const h = this.root.clientHeight;
      if (!w || !h) return;
      this.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      setAttrs(this.frame, { width: String(w), height: String(h) });
      const geo = GEOMETRY[this.layout](this.cfg, w, h, this.items.length);
      this.main.x = geo.mx;
      this.main.y = geo.my;
      this.main.r = this.cfg.fab * geo.s;
      this.itemR = this.cfg.item * geo.s;
      this.items.forEach((it, i) => {
        it.slot = geo.slots[i];
        it.slotDist = Math.hypot(it.slot.x - geo.mx, it.slot.y - geo.my) || 1;
      });
      const style = this.root.style;
      style.setProperty('--gfab-fab-size', `${Math.round(Math.max(MIN_HIT, 2 * this.main.r))}px`);
      style.setProperty('--gfab-hit', `${Math.round(Math.max(MIN_HIT, 2 * this.itemR))}px`);
      style.setProperty('--gfab-blob', `${Math.round(2 * this.itemR)}px`);
    }

    onResize() {
      this.measure();
      if (!this.raf) this.settle();
    }

    holdsBridge(it) {
      return this.tether && this.open && it.out && it.snapped && this.current === it.i;
    }

    scaleTargetOf(it) {
      return this.open && this.current === it.i ? CURRENT_SCALE : 1;
    }

    // Jumps straight to the resting state of the current open/closed/current values and stops the loop.
    settle() {
      if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
      const { main } = this;
      main.scale = main.scaleT;
      main.scaleV = 0;
      for (const it of this.items) {
        it.out = this.open;
        it.snapped = this.open;
        it.releaseAt = 0;
        const target = it.out ? it.slot : main;
        it.x = target.x;
        it.y = target.y;
        it.vx = it.vy = 0;
        it.reach = this.holdsBridge(it) ? 1 : 0;
        it.width = BRIDGE_HOLD;
        it.scale = this.scaleTargetOf(it);
        it.scaleV = 0;
      }
      this.render();
    }

    kick() {
      if (this.calm || !this.visible || document.hidden) { this.settle(); return; }
      if (!this.raf) {
        this.last = performance.now();
        this.raf = requestAnimationFrame(this.tick);
      }
    }

    tick(now) {
      const dt = Math.min(MAX_DT, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      const busy = this.step(dt, now);
      this.render();
      this.raf = busy ? requestAnimationFrame(this.tick) : 0;
    }

    step(dt, now) {
      const { main } = this;
      let busy = false;
      spring(main, 'scale', 'scaleV', main.scaleT, MAIN_SPRING, dt);
      if (Math.abs(main.scaleV) > EPS_RATE || Math.abs(main.scale - main.scaleT) > EPS) busy = true;
      const startWidth = BRIDGE_START * 2 * this.itemR;

      for (const it of this.items) {
        if (now >= it.releaseAt && it.out !== this.open) {
          it.out = this.open;
          if (it.out) it.snapped = false;
        }
        if (it.out !== this.open) busy = true;

        const target = it.out ? it.slot : main;
        const motion = it.out ? OPEN_SPRING : CLOSE_SPRING;
        spring(it, 'x', 'vx', target.x, motion, dt);
        spring(it, 'y', 'vy', target.y, motion, dt);
        const d = Math.hypot(it.x - main.x, it.y - main.y);

        // The bridge: stretches thinner as the item leaves, breaks at SNAP_AT, re-forms for the current item
        // (tether) and reaches out again to swallow the item on close.
        let reachTarget = 0;
        let widthTarget = it.width;
        if (it.out && !it.snapped) {
          const p = clamp01(d / (it.slotDist * SNAP_AT));
          it.reach = reachTarget = 1;
          it.width = widthTarget = lerp(startWidth, BRIDGE_SNAP, Math.pow(p, STRETCH_CURVE));
          if (p >= 1) {
            it.snapped = true;
            reachTarget = 0;
            main.scaleV += SNAP_RECOIL;
            it.scaleV += SNAP_BULGE;
            busy = true;
          }
        } else if (this.holdsBridge(it)) {
          reachTarget = 1;
          widthTarget = BRIDGE_HOLD;
        } else if (!it.out && d > 1 && d < it.slotDist * CAPTURE_AT) {
          reachTarget = 1;
          widthTarget = startWidth * CAPTURE_WIDTH;
        }
        it.reach = approach(it.reach, reachTarget, reachTarget > it.reach ? EXTEND_RATE : RETRACT_RATE, dt);
        it.width = approach(it.width, widthTarget, WIDTH_RATE, dt);

        const scaleTarget = this.scaleTargetOf(it);
        spring(it, 'scale', 'scaleV', scaleTarget, ITEM_SCALE_SPRING, dt);

        if (Math.abs(it.vx) + Math.abs(it.vy) > EPS_SPEED
          || Math.abs(it.x - target.x) + Math.abs(it.y - target.y) > EPS_POS
          || Math.abs(it.reach - reachTarget) > EPS
          || (it.reach > EPS && Math.abs(it.width - widthTarget) > 0.05)
          || Math.abs(it.scaleV) > EPS_RATE || Math.abs(it.scale - scaleTarget) > EPS) busy = true;
      }
      return busy;
    }

    render() {
      const { main } = this;
      setAttrs(this.mainCircle, { cx: main.x, cy: main.y, r: Math.max(0, main.r * main.scale) });
      this.toggle.style.transform = `translate3d(${px(main.x)},${px(main.y)},0) scale(${main.scale.toFixed(3)})`;

      for (const it of this.items) {
        const btn = it.el;
        if (this.calm) {
          btn.style.transform = `translate3d(${px(it.slot.x)},${px(it.slot.y)},0)`;
          btn.style.opacity = '';
          continue;
        }
        const dx = it.x - main.x;
        const dy = it.y - main.y;
        const d = Math.hypot(dx, dy);
        setAttrs(it.circle, { cx: it.x, cy: it.y, r: Math.max(0, this.itemR * it.scale) });
        if (it.reach > 0.01 && d > 0.5) {
          const len = it.reach * (d / 2 + BRIDGE_OVERLAP);
          const ux = dx / d;
          const uy = dy / d;
          setAttrs(it.lineA, { x1: main.x, y1: main.y, x2: main.x + ux * len, y2: main.y + uy * len, 'stroke-width': it.width });
          setAttrs(it.lineB, { x1: it.x, y1: it.y, x2: it.x - ux * len, y2: it.y - uy * len, 'stroke-width': it.width });
        } else if (it.lineA.getAttribute('stroke-width') !== '0') {
          it.lineA.setAttribute('stroke-width', '0');
          it.lineB.setAttribute('stroke-width', '0');
        }
        btn.style.transform = `translate3d(${px(it.x)},${px(it.y)},0)`;
        btn.style.opacity = clamp01((d - main.r * ICON_HIDE) / (main.r * ICON_FADE)).toFixed(3);
      }
    }

    // For hosts that mount and unmount the menu (frameworks): removes listeners, observers, timers and the SVG.
    destroy() {
      this.ac.abort();
      if (this.ro) this.ro.disconnect();
      if (this.io) this.io.disconnect();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      clearTimeout(this.toastTimer);
      this.svg.remove();
    }
  }

  document.querySelectorAll(SELECTOR).forEach(root => { root.gooeyMenu = new GooeyMenu(root); });

  /* ---------- Demo wiring: the toolbar formats the selected phrase ---------- */
  const FORMAT_CLASSES = { bold: 'is-bold', italic: 'is-italic', highlight: 'is-highlight', link: 'is-link' };
  const phrase = document.querySelector('[data-doc-target]');
  if (phrase) {
    document.querySelectorAll('.gfab__item[data-action][aria-checked]').forEach(btn => {
      const cls = FORMAT_CLASSES[btn.dataset.action];
      if (cls) phrase.classList.toggle(cls, btn.getAttribute('aria-checked') === 'true');
    });
    document.addEventListener('gfab:select', e => {
      const cls = FORMAT_CLASSES[e.detail.action];
      if (cls && typeof e.detail.checked === 'boolean') phrase.classList.toggle(cls, e.detail.checked);
    });
  }
})();
