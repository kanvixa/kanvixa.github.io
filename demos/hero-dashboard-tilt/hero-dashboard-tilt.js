'use strict';

/*
 * Dashboard Tilt Reveal Hero
 * Scroll progress p (0 = tilted back, 1 = facing the viewer) is written to --p on the stage. The stylesheet turns it
 * into the tilt, the scale, the dimming and the reflected glow. Once the dashboard is flat its data starts to move.
 */
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-hdt]';
  const FLAT_LINE = 0.12;          // the dashboard is flat when its top edge reaches this fraction of the viewport height
  const MIN_SCROLL_RANGE = 120;    // px; with less scroll room than this the dashboard is simply shown flat
  const SMOOTHING = 0.16;          // share of the remaining distance covered per frame, 0 to 1
  const LIVE_ON = 0.97;            // progress at which the live data starts
  const LIVE_OFF = 0.9;            // progress below which it stops again
  const MAX_FRAME_MS = 64;         // longest step the live loop accepts, so a stalled tab does not jump
  const SEED = 4821;               // seeds the first hour of data so the first frame always looks the same

  const CHART_POINTS = 60;
  const CHART_TICK_MS = 1100;
  // CHART_W and CHART_H match the chart viewBox in index.html; its y-axis labels assume CHART_MIN and CHART_MAX.
  const CHART_W = 600;
  const CHART_H = 180;
  const CHART_MIN = 100;
  const CHART_MAX = 900;
  const SLO_MS = 400;              // also written in the "SLO 400 ms" tag
  const INCIDENT_CHANCE = 0.035;   // chance per tick that a new latency incident starts
  const RPM_POINTS = 24;
  const RPM_START = 48200;         // matches the 48.2K in index.html

  const ALERT_EVERY_MS = 4600;
  const MAX_ALERTS = 6;
  const BARS_EVERY_MS = 2600;
  const BAR_SCALE_MAX = 3.5;       // error rate (%) at full bar height
  const BAR_HOT = 2;               // error rate (%) drawn in the alert color
  const PACKET_MS = 2400;          // time a packet takes to cross one edge of the service map
  const HOT_PACKET_SLOWDOWN = 1.8; // packets on degraded edges are this much slower
  const MOVE_MS = 520;
  const MOVE_EASE = 'cubic-bezier(.2,.8,.2,1)';

  const ALERT_POOL = [
    { sev: 'sev1', title: 'auth-svc 5xx rate above 2%', service: 'auth', state: 'Triggered' },
    { sev: 'sev2', title: 'redis-cache evictions up 6x', service: 'redis', state: 'Acked' },
    { sev: 'sev3', title: 'TLS certificate expires in 6 days', service: 'gateway', state: 'Acked' },
    { sev: 'sev2', title: 'Kafka consumer lag at 40k on orders', service: 'kafka', state: 'Triggered' },
    { sev: 'sev3', title: 'inventory-sync failed 3 times in a row', service: 'cart', state: 'Resolved' },
    { sev: 'sev2', title: 'CPU at 91% on edge-eu-3', service: 'gateway', state: 'Triggered' },
    { sev: 'sev3', title: 'Slow queries on pg-replica-2', service: 'postgres', state: 'Acked' },
  ];
  const SEV_LABEL = { sev1: 'SEV1', sev2: 'SEV2', sev3: 'SEV3' };
  const STATE_CLASS = { Triggered: 'triggered', Acked: 'acked', Resolved: 'resolved' };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const fmtCompact = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
  const fmtPct = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function seeded(seed) {
    let a = seed | 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- p95 latency chart: scrolls one point per tick, the part above the SLO turns orange ---------- */
  function createChart(root) {
    const q = s => root.querySelector(s);
    const series = q('[data-hdt-series]');
    const line = q('[data-hdt-line]');
    const area = q('[data-hdt-area]');
    const lineHot = q('[data-hdt-line-hot]');
    const areaHot = q('[data-hdt-area-hot]');
    if (!series || !line || !area || !lineHot || !areaHot) return null;
    const dot = q('[data-hdt-dot]');
    const now = q('[data-hdt-now]');
    // One point sits beyond the right edge and slides in during the tick.
    const step = CHART_W / (CHART_POINTS - 2);
    const yOf = v => CHART_H - ((clamp(v, CHART_MIN, CHART_MAX) - CHART_MIN) / (CHART_MAX - CHART_MIN)) * CHART_H;

    const sloY = yOf(SLO_MS);
    const slo = q('[data-hdt-slo]');
    if (slo) { slo.setAttribute('y1', sloY); slo.setAttribute('y2', sloY); }
    const over = q('[data-hdt-over]');
    if (over) over.setAttribute('height', sloY);
    const sloTag = q('[data-hdt-slo-tag]');
    if (sloTag) sloTag.style.top = `${(sloY / CHART_H) * 100}%`;

    // A quiet hour, then the checkout incident that is open in the alerts list.
    const rand = seeded(SEED);
    const values = Array.from({ length: CHART_POINTS }, (_, i) => 275 + clamp((i - 44) / 10, 0, 1) * 470 + (rand() - 0.5) * 70);
    let level = values[CHART_POINTS - 1];
    let incident = 9;
    let elapsed = 0;

    function nextValue() {
      if (incident > 0) incident -= 1;
      else if (Math.random() < INCIDENT_CHANCE) incident = 12 + Math.floor(Math.random() * 12);
      const goal = incident > 0 ? 730 : 285;
      level = clamp(level + (goal - level) * 0.22 + (Math.random() - 0.5) * 70, CHART_MIN + 40, CHART_MAX - 40);
      return level;
    }

    function render() {
      let d = `M0 ${yOf(values[0]).toFixed(1)}`;
      for (let i = 1; i < values.length; i++) {
        const x = i * step;
        const xm = (x - step / 2).toFixed(1);
        const y0 = yOf(values[i - 1]).toFixed(1);
        const y1 = yOf(values[i]).toFixed(1);
        d += `C${xm} ${y0} ${xm} ${y1} ${x.toFixed(1)} ${y1}`;
      }
      const fill = `${d}L${((values.length - 1) * step).toFixed(1)} ${CHART_H}L0 ${CHART_H}Z`;
      line.setAttribute('d', d);
      lineHot.setAttribute('d', d);
      area.setAttribute('d', fill);
      areaHot.setAttribute('d', fill);
      if (now) now.textContent = String(Math.round(values[CHART_POINTS - 2]));
    }

    function place(phase) {
      series.setAttribute('transform', `translate(${(-phase * step).toFixed(2)} 0)`);
      if (!dot) return;
      const a = values[CHART_POINTS - 2];
      const v = a + (values[CHART_POINTS - 1] - a) * phase;
      dot.style.top = `${((yOf(v) / CHART_H) * 100).toFixed(2)}%`;
      dot.classList.toggle('is-hot', v > SLO_MS);
    }

    render();
    place(0);
    return {
      advance(dt) {
        elapsed += dt;
        if (elapsed >= CHART_TICK_MS) {
          elapsed %= CHART_TICK_MS;
          values.shift();
          values.push(nextValue());
          render();
        }
        place(elapsed / CHART_TICK_MS);
      },
    };
  }

  /* ---------- Requests per minute KPI and its sparkline ---------- */
  function createRpm(root) {
    const value = root.querySelector('[data-hdt-rpm]');
    const line = root.querySelector('[data-hdt-spark]');
    const fill = root.querySelector('[data-hdt-spark-fill]');
    if (!value || !line) return null;
    const rand = seeded(SEED + 1);
    const values = Array.from({ length: RPM_POINTS }, (_, i) => RPM_START - 2400 + Math.sin(i / 2.6) * 1500 + rand() * 1800);
    values[RPM_POINTS - 1] = RPM_START;
    let elapsed = 0;

    function render() {
      const lo = Math.min(...values);
      const span = Math.max(...values) - lo || 1;
      const points = values.map((v, i) => `${((i / (RPM_POINTS - 1)) * 100).toFixed(2)} ${(26 - ((v - lo) / span) * 22).toFixed(2)}`);
      const d = `M${points.join('L')}`;
      line.setAttribute('d', d);
      if (fill) fill.setAttribute('d', `${d}L100 28L0 28Z`);
      value.textContent = fmtCompact.format(values[RPM_POINTS - 1]);
    }

    render();
    return {
      advance(dt) {
        elapsed += dt;
        if (elapsed < CHART_TICK_MS) return;
        elapsed %= CHART_TICK_MS;
        const last = values[RPM_POINTS - 1];
        values.shift();
        values.push(clamp(last + (RPM_START - last) * 0.15 + (Math.random() - 0.5) * 2200, RPM_START * 0.8, RPM_START * 1.2));
        render();
      },
    };
  }

  /* ---------- Alerts list: a new alert slides in at the top, older ones age and move down ---------- */
  function createAlerts(root, isReduced) {
    const list = root.querySelector('[data-hdt-alerts]');
    if (!list) return null;
    let elapsed = 0;
    let next = 0;
    const ageText = minutes => (minutes === 0 ? tr('now') : `${minutes} min`);
    const el = (tag, className, text) => {
      const node = document.createElement(tag);
      node.className = className;
      if (text != null) node.textContent = text;
      return node;
    };

    function build(alert) {
      const li = el('li', `db-alert db-alert--${alert.sev} is-new`);
      li.dataset.age = '0';
      const meta = el('span', 'db-alert-meta');
      meta.append(el('span', 'db-alert-svc', alert.service), el('span', 'db-alert-age', ageText(0)));
      const main = el('span', 'db-alert-main');
      main.append(el('span', 'db-alert-title', tr(alert.title)), meta);
      li.append(el('span', 'db-sev', SEV_LABEL[alert.sev]), main, el('span', `db-state db-state--${STATE_CLASS[alert.state]}`, tr(alert.state)));
      return li;
    }

    function push() {
      const items = Array.from(list.children);
      const before = items.map(li => li.offsetTop);
      items.forEach(li => {
        const age = (Number(li.dataset.age) || 0) + 1 + Math.floor(Math.random() * 2);
        li.dataset.age = String(age);
        const slot = li.querySelector('.db-alert-age');
        if (slot) slot.textContent = ageText(age);
      });
      const fresh = build(ALERT_POOL[next]);
      next = (next + 1) % ALERT_POOL.length;
      list.prepend(fresh);
      while (list.children.length > MAX_ALERTS) list.lastElementChild.remove();

      if (isReduced() || typeof fresh.animate !== 'function') return;
      // FLIP: each remaining row slides from where it was to its new place.
      items.forEach((li, i) => {
        if (!li.isConnected) return;
        const dy = before[i] - li.offsetTop;
        if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: MOVE_MS, easing: MOVE_EASE });
      });
      fresh.animate([{ opacity: 0, transform: 'translateY(-40%)' }, { opacity: 1, transform: 'none' }], { duration: MOVE_MS, easing: MOVE_EASE });
    }

    return {
      advance(dt) {
        elapsed += dt;
        if (elapsed < ALERT_EVERY_MS) return;
        elapsed = 0;
        push();
      },
    };
  }

  /* ---------- Error rate by region ---------- */
  function createBars(root) {
    const bars = Array.from(root.querySelectorAll('[data-hdt-bars] .db-bar'));
    if (!bars.length) return null;
    const peak = root.querySelector('[data-hdt-peak]');
    const limit = root.querySelector('[data-hdt-bars-limit]');
    if (limit) limit.style.bottom = `${(BAR_HOT / BAR_SCALE_MAX) * 100}%`;
    const state = bars.map(bar => {
      const base = Number(bar.dataset.value) || 0.5;
      return { bar, base, value: base };
    });
    let elapsed = 0;

    function render() {
      let top = state[0];
      for (const s of state) {
        s.bar.style.setProperty('--v', clamp(s.value / BAR_SCALE_MAX, 0.04, 1).toFixed(3));
        s.bar.classList.toggle('is-hot', s.value >= BAR_HOT);
        if (s.value > top.value) top = s;
      }
      if (peak) peak.textContent = `${top.bar.dataset.region} ${fmtPct.format(top.value)}%`;
    }

    render();
    return {
      advance(dt) {
        elapsed += dt;
        if (elapsed < BARS_EVERY_MS) return;
        elapsed = 0;
        for (const s of state) s.value = clamp(s.value + (s.base - s.value) * 0.45 + (Math.random() - 0.5) * s.base * 0.6, 0.1, BAR_SCALE_MAX);
        render();
      },
    };
  }

  /* ---------- Service map: packets travel along each edge, slower on the degraded checkout path ---------- */
  function createPackets(root) {
    const layer = root.querySelector('[data-hdt-packets]');
    const svg = layer && layer.ownerSVGElement;
    if (!svg) return null;
    const packets = [];
    Array.from(svg.querySelectorAll('.db-edge')).forEach((edge, i) => {
      const [x1, y1, x2, y2] = ['x1', 'y1', 'x2', 'y2'].map(name => Number(edge.getAttribute(name)));
      const hot = edge.classList.contains('is-hot');
      const count = hot ? 2 : 1;
      for (let k = 0; k < count; k++) {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('class', hot ? 'db-packet is-hot' : 'db-packet');
        dot.setAttribute('r', hot ? '2.4' : '2');
        layer.append(dot);
        packets.push({ dot, x1, y1, x2, y2, t: (i * 0.37 + k / count) % 1, speed: 1 / (hot ? PACKET_MS * HOT_PACKET_SLOWDOWN : PACKET_MS) });
      }
    });

    const place = p => {
      p.dot.setAttribute('cx', (p.x1 + (p.x2 - p.x1) * p.t).toFixed(1));
      p.dot.setAttribute('cy', (p.y1 + (p.y2 - p.y1) * p.t).toFixed(1));
      p.dot.setAttribute('opacity', Math.min(1, Math.sin(Math.PI * p.t) * 3).toFixed(2));
    };
    packets.forEach(place);

    return {
      advance(dt) {
        for (const p of packets) {
          p.t = (p.t + dt * p.speed) % 1;
          place(p);
        }
      },
    };
  }

  /* ---------- Small-screen menu: toggles, closes on a link, on Escape and on a click outside ---------- */
  function initMenu(section, on) {
    const button = section.querySelector('[data-hdt-menu]');
    const panel = section.querySelector('[data-hdt-links]');
    if (!button || !panel) return;
    const isOpen = () => button.getAttribute('aria-expanded') === 'true';
    const set = open => {
      button.setAttribute('aria-expanded', String(open));
      section.classList.toggle('is-menu-open', open);
    };
    on(button, 'click', () => set(!isOpen()));
    on(panel, 'click', event => { if (event.target.closest('a')) set(false); });
    on(document, 'click', event => {
      if (isOpen() && !button.contains(event.target) && !panel.contains(event.target)) set(false);
    });
    on(section, 'keydown', event => {
      if (event.key === 'Escape' && isOpen()) { set(false); button.focus(); }
    });
  }

  /* ---------- One hero instance ---------- */
  function init(section) {
    const stage = section.querySelector('[data-hdt-stage]');
    const frame = section.querySelector('[data-hdt-frame]');
    if (!stage || !frame) return null;
    const toggle = section.querySelector('[data-hdt-toggle]');
    const toggleLabel = section.querySelector('[data-hdt-toggle-label]');
    const reduceMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    const cleanups = [];
    const on = (target, type, fn, options) => {
      target.addEventListener(type, fn, options);
      cleanups.push(() => target.removeEventListener(type, fn, options));
    };

    let reduced = false;
    let userPaused = false;
    let flat = false;
    let inView = true;
    let running = false;
    let destroyed = false;
    let begin = 0;
    let end = 1;
    let staticFlat = false;
    let target = 0;
    let current = 0;
    let progressRaf = 0;
    let liveRaf = 0;
    let resizeRaf = 0;
    let last = 0;

    const parts = [
      createChart(section),
      createRpm(section),
      createAlerts(section, () => reduced),
      createBars(section),
      createPackets(section),
    ].filter(Boolean);

    initMenu(section, on);

    /* Scroll progress */
    function measure() {
      const vh = window.innerHeight;
      const top = stage.getBoundingClientRect().top + window.scrollY;
      const maxScroll = document.documentElement.scrollHeight - vh;
      begin = Math.max(0, top - vh);
      end = Math.min(top - vh * FLAT_LINE, maxScroll);
      staticFlat = end - begin < MIN_SCROLL_RANGE;
    }

    function readTarget() {
      return staticFlat ? 1 : clamp((window.scrollY - begin) / (end - begin), 0, 1);
    }

    function apply() {
      stage.style.setProperty('--p', current.toFixed(4));
      if (current >= LIVE_ON) setFlat(true);
      else if (current <= LIVE_OFF) setFlat(false);
    }

    function stepProgress() {
      current += (target - current) * SMOOTHING;
      if (Math.abs(target - current) < 0.0005) current = target;
      apply();
      progressRaf = current === target ? 0 : requestAnimationFrame(stepProgress);
    }

    function update(jump) {
      if (reduced || destroyed) return;
      target = readTarget();
      if (jump) {
        current = target;
        apply();
      } else if (!progressRaf) {
        progressRaf = requestAnimationFrame(stepProgress);
      }
    }

    function setFlat(next) {
      if (flat === next) return;
      flat = next;
      section.classList.toggle('is-flat', flat);
      if (flat && !reduced) {
        frame.classList.remove('is-sheen');
        void frame.offsetWidth; // restart the sweep
        frame.classList.add('is-sheen');
      }
      syncLive();
    }

    /* Live data loop */
    function liveFrame(now) {
      const dt = clamp(now - last, 0, MAX_FRAME_MS);
      last = now;
      for (const part of parts) part.advance(dt);
      liveRaf = requestAnimationFrame(liveFrame);
    }

    function syncLive() {
      const should = flat && inView && !document.hidden && !userPaused && !destroyed;
      if (should && !running) {
        running = true;
        last = performance.now();
        liveRaf = requestAnimationFrame(liveFrame);
      } else if (!should && running) {
        running = false;
        cancelAnimationFrame(liveRaf);
        liveRaf = 0;
      }
      section.classList.toggle('is-live', running);
      if (toggleLabel) {
        const label = tr(userPaused ? 'Play live data' : 'Pause live data');
        if (toggleLabel.textContent !== label) toggleLabel.textContent = label;
      }
    }

    function applyMotionMode() {
      reduced = !!(reduceMQ && reduceMQ.matches);
      userPaused = reduced; // reduced motion: nothing plays until the visitor asks for it
      if (progressRaf) { cancelAnimationFrame(progressRaf); progressRaf = 0; }
      if (reduced) {
        stage.style.removeProperty('--p'); // the stylesheet sets --p: 1
        current = target = 1;
        setFlat(true);
      } else {
        measure();
        update(true);
      }
      syncLive();
    }

    function onResize() {
      if (resizeRaf || destroyed) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        if (reduced) return;
        measure();
        update(false);
      });
    }

    on(window, 'scroll', () => update(false), { passive: true });
    on(window, 'resize', onResize);
    on(window, 'load', onResize);
    on(document, 'visibilitychange', syncLive);
    on(frame, 'animationend', event => { if (event.animationName === 'hdt-sheen') frame.classList.remove('is-sheen'); });
    if (toggle) on(toggle, 'click', () => { userPaused = !userPaused; syncLive(); });

    if (reduceMQ) {
      if (typeof reduceMQ.addEventListener === 'function') on(reduceMQ, 'change', applyMotionMode);
      else if (typeof reduceMQ.addListener === 'function') {
        reduceMQ.addListener(applyMotionMode);
        cleanups.push(() => reduceMQ.removeListener(applyMotionMode));
      }
    }
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(onResize);
      ro.observe(section);
      cleanups.push(() => ro.disconnect());
    }
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        inView = entries[entries.length - 1].isIntersecting;
        syncLive();
      });
      io.observe(stage);
      cleanups.push(() => io.disconnect());
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);

    applyMotionMode();

    return function destroy() {
      destroyed = true;
      cleanups.forEach(fn => fn());
      [progressRaf, liveRaf, resizeRaf].forEach(id => { if (id) cancelAnimationFrame(id); });
      running = false;
      section.classList.remove('is-live', 'is-flat', 'is-menu-open');
    };
  }

  const destroyers = Array.from(document.querySelectorAll(SELECTOR), init).filter(Boolean);
  window.addEventListener('pagehide', event => {
    if (!event.persisted) destroyers.forEach(destroy => destroy());
  });
})();
