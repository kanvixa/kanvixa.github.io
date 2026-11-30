'use strict';

/* Integrations Orbit Hub
   App icons orbit the Relayvane hub on two rings. Selecting one draws a live connection to the hub,
   and data pulses travel every line in both directions: cyan into the hub, purple out to the app. */
(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-orbit-hub]';
  const ORBIT_SPEED = [0.07, -0.045];          // rad/s for the inner and the outer ring (negative turns counter-clockwise)
  const RING_START = [-Math.PI / 2, -Math.PI / 2 + Math.PI / 8];
  const INNER_RATIO = 0.6;                     // inner ring radius as a share of the outer ring radius
  const RING_GAP = 10;                         // px between the outer icons and the edge of the stage
  const LABEL_FLIP = 0.45;                     // icons lower than this share of the outer radius show their label above
  const SPIN_EASE = 4;                         // how quickly the rings brake on hover and pick up again (1/s)
  const CURVE = 0.12;                          // bend of the connection lines, as a share of their length
  const SWEEP_ARC = 1.1;                       // length in radians of the light that rides each ring
  const SWEEP_STEPS = 10;
  const PULSE_SPEED = 130;                     // px per second along a line
  const PULSE_TAIL = 48;                       // px
  const AMBIENT_RATE = 0.14;                   // pulses per second on every visible line
  const CONNECTED_BOOST = 2;                   // multiplier on that rate for connected apps
  const SELECTED_RATE = 2.4;                   // pulses per second on the selected line, alternating direction
  const CONNECT_BURST = 5;                     // outbound pulses fired when an app gets connected
  const MAX_PULSES = 70;
  const RIPPLE_LIFE = 1.1;                     // seconds
  const RIPPLE_GROW = 34;                      // px a hub ripple grows over its life
  const MAX_RIPPLES = 6;
  const DRAW_IN_MS = 650;                      // the selected line draws itself from the icon to the hub
  const CONNECT_DELAY_MS = 900;
  const MAX_DT = 0.05;
  const COUNTER_START = 2481903;
  const COLOR_IN = '#22D3EE';                  // events flowing into Relayvane
  const COLOR_OUT = '#A855F7';                 // actions flowing out to the app
  const COLOR_HUB = '#F59E0B';                 // ripple when an event reaches the hub
  const DEFAULT_SELECTED = 'tillwren';
  const DEFAULT_CONNECTED = ['huddlecast', 'pipewell', 'stashgrid'];
  const DPR_CAP = 2;

  /* ---------- Integrations (ring 0 = inner, ring 1 = outer) ---------- */
  const APPS = [
    { id: 'payloom', name: 'Payloom', ring: 0, hue: '#22D3EE', cat: 'Payments',
      blurb: 'Turn every charge, refund and payout into a workflow, with amounts and customer IDs mapped for you.',
      trigger: 'Payment succeeded', action: 'Issue a partial refund', sync: 0.8, teams: 9412,
      glyph: ['M5.5 5.5h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z', 'M3.5 10h17', 'M7 15h3.5'] },
    { id: 'huddlecast', name: 'Huddlecast', ring: 0, hue: '#A855F7', cat: 'Team chat',
      blurb: 'Post rich alerts to any channel and let teammates approve a step with a single reaction.',
      trigger: 'Reaction added to a message', action: 'Post a message with buttons', sync: 0.4, teams: 12086,
      glyph: ['M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-7.5l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V6A1.5 1.5 0 0 1 5 4.5z', 'M8 10.5h.01', 'M12 10.5h.01', 'M16 10.5h.01'] },
    { id: 'pipewell', name: 'Pipewell', ring: 0, hue: '#F59E0B', cat: 'CRM',
      blurb: 'Keep deals, contacts and owners in step with billing and support, without a nightly import.',
      trigger: 'Deal moved to a new stage', action: 'Update contact fields', sync: 1.2, teams: 7530,
      glyph: ['M4 5h16l-6 7.5V18l-4 2v-7.5z'] },
    { id: 'quillbox', name: 'Quillbox', ring: 0, hue: '#60A5FA', cat: 'Docs',
      blurb: 'Generate briefs, contracts and meeting notes from templates filled with live data.',
      trigger: 'Page published', action: 'Create a doc from a template', sync: 1.6, teams: 5218,
      glyph: ['M7 3.5h6.5l4.5 4.5v12.5H7z', 'M13.5 3.5V8H18', 'M9.5 12.5h5', 'M9.5 16h5'] },
    { id: 'tallyfern', name: 'Tallyfern', ring: 0, hue: '#34D399', cat: 'Accounting',
      blurb: 'Push invoices and expenses into the right ledger accounts and reconcile them as payments land.',
      trigger: 'Invoice marked as paid', action: 'Create a journal entry', sync: 2.1, teams: 3904,
      glyph: ['M6.5 3.5h11v17l-2.75-1.75L12 20.5l-2.75-1.75L6.5 20.5z', 'M9.5 8.5h5', 'M9.5 12h5', 'M9.5 15.5h3'] },
    { id: 'parcelwing', name: 'Parcelwing', ring: 1, hue: '#FB923C', cat: 'Shipping',
      blurb: 'Buy labels the moment an order is paid and send tracking links before the customer asks.',
      trigger: 'Parcel delivered', action: 'Buy a shipping label', sync: 1.4, teams: 4377,
      glyph: ['M12 3l8 4v10l-8 4-8-4V7z', 'M4 7l8 4 8-4', 'M12 11v10', 'M8 5l8 4'] },
    { id: 'calendrop', name: 'Calendrop', ring: 1, hue: '#38BDF8', cat: 'Scheduling',
      blurb: 'Route booked meetings to the right owner and prepare the agenda before anyone joins.',
      trigger: 'Meeting booked', action: 'Block time on a calendar', sync: 0.7, teams: 6951,
      glyph: ['M5.5 5.5h13a1.5 1.5 0 0 1 1.5 1.5v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5z', 'M4 10h16', 'M8.5 3.5v4', 'M15.5 3.5v4', 'M8.5 14h.01', 'M12 14h.01', 'M15.5 14h.01'] },
    { id: 'ticketmoss', name: 'Ticketmoss', ring: 1, hue: '#F472B6', cat: 'Helpdesk',
      blurb: 'Escalate urgent tickets, tag them by plan and close the loop when the fix ships.',
      trigger: 'Ticket marked urgent', action: 'Add an internal note', sync: 0.9, teams: 5604,
      glyph: ['M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0', 'M8.5 12a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0', 'M6.3 6.3l3.2 3.2', 'M14.5 14.5l3.2 3.2', 'M17.7 6.3l-3.2 3.2', 'M9.5 14.5l-3.2 3.2'] },
    { id: 'stashgrid', name: 'Stashgrid', ring: 1, hue: '#2DD4BF', cat: 'Spreadsheets',
      blurb: 'Append rows, look up values and use any sheet as a lightweight database for your flows.',
      trigger: 'Row added to a sheet', action: 'Update a row by lookup', sync: 1.1, teams: 10733,
      glyph: ['M5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4z', 'M4 9.5h16', 'M4 14.5h16', 'M10 9.5V20'] },
    { id: 'tillwren', name: 'Tillwren', ring: 1, hue: '#F59E0B', cat: 'Storefront',
      blurb: 'Sync orders, stock and discount codes across every channel so nothing oversells.',
      trigger: 'Order paid', action: 'Adjust stock level', sync: 0.6, teams: 8129,
      glyph: ['M3 4.5h2.2l2.3 10.5h10l2-7.5H6.3', 'M8 19.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0', 'M15.3 19.5a1.2 1.2 0 1 0 2.4 0a1.2 1.2 0 1 0-2.4 0'] },
    { id: 'chartlark', name: 'Chartlark', ring: 1, hue: '#818CF8', cat: 'Analytics',
      blurb: 'Send product events in and pull weekly metrics out, straight into reports and alerts.',
      trigger: 'Metric crosses a threshold', action: 'Track a custom event', sync: 1.9, teams: 4862,
      glyph: ['M4 19.5h16', 'M5 15l4.5-5 3.5 3 6-7', 'M15 6h4v4'] },
    { id: 'formkite', name: 'Formkite', ring: 1, hue: '#C084FC', cat: 'Forms',
      blurb: 'Turn every submission into a lead, a ticket or a new user, with fields mapped by name.',
      trigger: 'Form submitted', action: 'Prefill a form link', sync: 0.5, teams: 7248,
      glyph: ['M6 3.5h12A1.5 1.5 0 0 1 19.5 5v14a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19V5A1.5 1.5 0 0 1 6 3.5z', 'M8 9l1.5 1.5L12.5 7.5', 'M14.5 9h2', 'M8 15.5l1.5 1.5 3-3', 'M14.5 15.5h2'] },
    { id: 'mergefinch', name: 'Mergefinch', ring: 1, hue: '#E5E7EB', cat: 'Code',
      blurb: 'React to merges and releases, and open issues automatically when a workflow fails.',
      trigger: 'Pull request merged', action: 'Open an issue', sync: 1.0, teams: 3371,
      glyph: ['M8.5 7.5L4 12l4.5 4.5', 'M15.5 7.5L20 12l-4.5 4.5', 'M13.5 5l-3 14'] },
  ];

  /* ---------- Helpers ---------- */
  const TAU = Math.PI * 2;
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const tpl = (s, vars) => t(s).replace(/\{(\w+)\}/g, (_, key) => vars[key]);
  const fmt = (n, opts) => n.toLocaleString(LOCALE, opts);
  const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const rgba = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
  };
  const glyph = app => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${app.glyph.map(d => `<path d="${d}"/>`).join('')}</svg>`;
  const isFocusVisible = el => { try { return el.matches(':focus-visible'); } catch { return true; } };

  // Point on the quadratic curve of a line: s = 0 at the hub edge, s = 1 at the icon edge.
  const curveX = (g, s) => { const m = 1 - s; return m * m * g.x0 + 2 * m * s * g.x1 + s * s * g.x2; };
  const curveY = (g, s) => { const m = 1 - s; return m * m * g.y0 + 2 * m * s * g.y1 + s * s * g.y2; };

  function makeGlow(color) {
    const size = 64;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const g = sprite.getContext('2d');
    if (!g) return sprite;
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.16, rgba(color, 1));
    grad.addColorStop(0.4, rgba(color, 0.32));
    grad.addColorStop(1, rgba(color, 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return sprite;
  }

  /* ---------- Instance ---------- */
  function initOrbitHub(root) {
    const $ = sel => root.querySelector(sel);
    const orbit = $('[data-orbit]');
    const canvas = orbit.querySelector('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const hub = $('[data-hub]');
    const appsEl = $('[data-apps]');
    const listEl = $('[data-list]');
    const listEmpty = $('[data-list-empty]');
    const input = $('[data-search]');
    const clearBtn = $('[data-clear]');
    const countEl = $('[data-count]');
    const statusEl = $('[data-status]');
    const pauseBtn = $('[data-pause]');
    const pauseLabel = $('[data-pause-label]');
    const counterEl = $('[data-counter]');
    const card = $('[data-card]');
    const cardBody = card.querySelector('[data-body]');
    const cardEmpty = card.querySelector('[data-empty]');
    const connectBtn = card.querySelector('[data-connect]');
    const field = name => card.querySelector(`[data-f="${name}"]`);
    const reducedMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    const ac = new AbortController();
    const on = (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal: ac.signal });

    const ringSize = [0, 0];
    const slotIndex = APPS.map(app => ringSize[app.ring]++);
    const geo = APPS.map(() => ({ x: 0, y: 0, x0: 0, y0: 0, x1: 0, y1: 0, x2: 0, y2: 0, len: 1 }));
    const sprites = { in: makeGlow(COLOR_IN), out: makeGlow(COLOR_OUT), hub: makeGlow(COLOR_HUB) };
    const timers = new Set();

    const state = {
      size: 0, cx: 0, hubR: 0, iconR: 0, radius: [0, 0],
      rot: [0, 0], spin: 1,
      hovered: false, focused: false, userPaused: false, visible: true,
      reduced: Boolean(reducedMQ && reducedMQ.matches),
      selected: -1, drawStart: -Infinity,
      query: '', matches: APPS.map(() => true),
      connected: new Set(DEFAULT_CONNECTED), connecting: new Set(),
      counter: COUNTER_START,
    };
    let pulses = [];
    let ripples = [];
    let pings = [];
    let raf = 0;
    let last = 0;
    let flip = 1;
    let announceTimer = 0;

    /* Orbit buttons, in ring order so Tab follows the rings */
    const slots = APPS.map((app, i) => {
      const li = document.createElement('li');
      li.className = 'ioh-slot';
      li.style.setProperty('--hue', app.hue);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ioh-app';
      btn.dataset.label = app.name;
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML = `<span class="ioh-tile">${glyph(app)}</span>`;
      on(btn, 'click', () => select(state.selected === i ? -1 : i));
      li.append(btn);
      appsEl.append(li);
      return { li, btn, low: false };
    });

    /* List rows for phones, alphabetical */
    const rows = [];
    APPS.map((_, i) => i)
      .sort((a, b) => APPS[a].name.localeCompare(APPS[b].name))
      .forEach(i => {
        const app = APPS[i];
        const li = document.createElement('li');
        li.style.setProperty('--hue', app.hue);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ioh-row';
        btn.setAttribute('aria-pressed', 'false');
        btn.innerHTML = `<span class="ioh-tile">${glyph(app)}</span>`
          + `<span class="ioh-row__text"><span class="ioh-row__name">${app.name}</span><span class="ioh-row__cat">${t(app.cat)}</span></span>`
          + '<span class="ioh-row__state"></span>'
          + '<svg class="ioh-row__chev" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 6l6 6-6 6"/></svg>';
        on(btn, 'click', () => {
          select(i);
          // The card sits above the list: bring it back into view if it scrolled away. Scrolls this window only.
          const top = card.getBoundingClientRect().top;
          if (top < 0) window.scrollBy({ top: top - 16, behavior: state.reduced ? 'auto' : 'smooth' });
        });
        li.append(btn);
        listEl.append(li);
        rows[i] = { li, btn, label: btn.querySelector('.ioh-row__state') };
      });

    /* ---------- Geometry ---------- */
    function measure() {
      const size = orbit.clientWidth;
      if (!size) return;
      const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
      state.size = size;
      state.cx = size / 2;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      state.iconR = slots[0].btn.offsetWidth / 2;
      state.hubR = hub.offsetWidth / 2;
      state.radius[1] = size / 2 - state.iconR - RING_GAP;
      state.radius[0] = state.radius[1] * INNER_RATIO;
      place();
    }

    function place() {
      const c = state.cx;
      const lowLine = state.radius[1] * LABEL_FLIP;
      APPS.forEach((app, i) => {
        const a = RING_START[app.ring] + (slotIndex[i] / ringSize[app.ring]) * TAU + state.rot[app.ring];
        const r = state.radius[app.ring];
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        const g = geo[i];
        g.x = x;
        g.y = y;
        const slot = slots[i];
        slot.li.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
        const low = y > lowLine;
        if (low !== slot.low) {
          slot.low = low;
          slot.li.classList.toggle('is-low', low);
        }

        const ux = Math.cos(a);
        const uy = Math.sin(a);
        g.x0 = c + ux * (state.hubR + 4);
        g.y0 = c + uy * (state.hubR + 4);
        g.x2 = c + x - ux * (state.iconR + 4);
        g.y2 = c + y - uy * (state.iconR + 4);
        g.len = Math.max(r - state.hubR - state.iconR - 8, 1);
        const bend = g.len * CURVE * (i % 2 ? 1 : -1);
        g.x1 = (g.x0 + g.x2) / 2 - uy * bend;
        g.y1 = (g.y0 + g.y2) / 2 + ux * bend;
      });
    }

    /* ---------- Drawing ---------- */
    function tracePath(g, from, to, steps) {
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) {
        const s = from + ((to - from) * k) / steps;
        const x = curveX(g, s);
        const y = curveY(g, s);
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
    }

    function drawRings() {
      const c = state.cx;
      ctx.lineCap = 'round';
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 7]);
      ctx.strokeStyle = 'rgba(229,231,235,0.16)';
      for (const r of state.radius) { ctx.beginPath(); ctx.arc(c, c, r, 0, TAU); ctx.stroke(); }
      ctx.setLineDash([]);

      // A short light rides each ring between two icons, trailing behind its direction of travel.
      ctx.lineWidth = 1.5;
      [0, 1].forEach(ring => {
        const sign = Math.sign(ORBIT_SPEED[ring]) || 1;
        const head = RING_START[ring] + state.rot[ring] + Math.PI / ringSize[ring];
        const color = ring ? COLOR_OUT : COLOR_IN;
        const step = SWEEP_ARC / SWEEP_STEPS;
        for (let k = 0; k < SWEEP_STEPS; k++) {
          const a0 = head - sign * k * step;
          const a1 = head - sign * (k + 1) * step;
          ctx.strokeStyle = rgba(color, 0.55 * (1 - k / SWEEP_STEPS));
          ctx.beginPath();
          ctx.arc(c, c, state.radius[ring], Math.min(a0, a1), Math.max(a0, a1));
          ctx.stroke();
        }
      });
    }

    function drawLines() {
      ctx.lineWidth = 1;
      APPS.forEach((app, i) => {
        if (!state.matches[i]) return;
        const g = geo[i];
        ctx.strokeStyle = state.query ? 'rgba(34,211,238,0.4)'
          : state.connected.has(app.id) ? 'rgba(34,211,238,0.24)' : 'rgba(229,231,235,0.1)';
        ctx.beginPath();
        ctx.moveTo(g.x0, g.y0);
        ctx.quadraticCurveTo(g.x1, g.y1, g.x2, g.y2);
        ctx.stroke();
      });
    }

    function drawSelected(now) {
      const i = state.selected;
      if (i < 0 || !state.matches[i]) return;
      const g = geo[i];
      const progress = isRunning() ? easeOut(clamp((now - state.drawStart) / DRAW_IN_MS, 0, 1)) : 1;
      const end = 1 - progress;
      const grad = ctx.createLinearGradient(g.x2, g.y2, g.x0, g.y0);
      grad.addColorStop(0, APPS[i].hue);
      grad.addColorStop(1, COLOR_IN);
      tracePath(g, 1, end, 32);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 9;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2;
      ctx.stroke();
      if (progress < 1) {
        const s = 34;
        ctx.drawImage(sprites.hub, curveX(g, end) - s / 2, curveY(g, end) - s / 2, s, s);
      }
    }

    function drawPulses() {
      for (const p of pulses) {
        if (p.t < 0 || p.t > 1) continue;
        const g = geo[p.i];
        const sel = p.i === state.selected;
        const inbound = p.dir < 0;
        const color = inbound ? COLOR_IN : COLOR_OUT;
        const tail = clamp(p.t - p.dir * Math.min(PULSE_TAIL / g.len, 0.6), 0, 1);
        const hx = curveX(g, p.t);
        const hy = curveY(g, p.t);
        const grad = ctx.createLinearGradient(curveX(g, tail), curveY(g, tail), hx, hy);
        grad.addColorStop(0, rgba(color, 0));
        grad.addColorStop(1, rgba(color, sel ? 0.95 : 0.6));
        tracePath(g, tail, p.t, 6);
        ctx.strokeStyle = grad;
        ctx.lineWidth = sel ? 2.4 : 1.5;
        ctx.stroke();
        const s = sel ? 24 : 15;
        ctx.drawImage(inbound ? sprites.in : sprites.out, hx - s / 2, hy - s / 2, s, s);
      }
    }

    // Reduced motion: two still dots on the selected line show that data flows both ways.
    function drawMarkers() {
      const i = state.selected;
      if (i < 0 || !state.matches[i]) return;
      const g = geo[i];
      const s = 20;
      ctx.drawImage(sprites.in, curveX(g, 0.36) - s / 2, curveY(g, 0.36) - s / 2, s, s);
      ctx.drawImage(sprites.out, curveX(g, 0.68) - s / 2, curveY(g, 0.68) - s / 2, s, s);
    }

    function drawRipples() {
      const c = state.cx;
      ctx.lineWidth = 1.5;
      for (const r of ripples) {
        const k = r.age / RIPPLE_LIFE;
        ctx.strokeStyle = rgba(COLOR_HUB, 0.5 * (1 - k));
        ctx.beginPath();
        ctx.arc(c, c, state.hubR + 3 + k * RIPPLE_GROW, 0, TAU);
        ctx.stroke();
      }
      for (const p of pings) {
        const g = geo[p.i];
        const k = p.age / RIPPLE_LIFE;
        ctx.strokeStyle = rgba(COLOR_OUT, 0.6 * (1 - k));
        ctx.beginPath();
        ctx.arc(c + g.x, c + g.y, state.iconR + 2 + k * 14, 0, TAU);
        ctx.stroke();
      }
    }

    function draw(now) {
      if (!state.size) return;
      ctx.clearRect(0, 0, state.size, state.size);
      drawRings();
      drawLines();
      drawSelected(now);
      ctx.globalCompositeOperation = 'lighter';
      drawPulses();
      if (state.reduced) drawMarkers();
      drawRipples();
      ctx.globalCompositeOperation = 'source-over';
    }

    /* ---------- Simulation ---------- */
    function arrive(p) {
      if (p.dir < 0) {
        ripples.push({ age: 0 });
        if (ripples.length > MAX_RIPPLES) ripples.shift();
        state.counter += 7 + Math.floor(Math.random() * 37);
        counterEl.textContent = fmt(state.counter);
      } else {
        pings.push({ i: p.i, age: 0 });
        if (pings.length > MAX_RIPPLES) pings.shift();
      }
    }

    function update(dt) {
      const target = state.hovered || state.focused ? 0 : 1;
      state.spin += (target - state.spin) * Math.min(1, dt * SPIN_EASE);
      if (state.spin > 0.0005) {
        state.rot[0] += ORBIT_SPEED[0] * state.spin * dt;
        state.rot[1] += ORBIT_SPEED[1] * state.spin * dt;
        place();
      }

      APPS.forEach((app, i) => {
        if (!state.matches[i] || pulses.length >= MAX_PULSES) return;
        const sel = i === state.selected;
        const rate = sel ? SELECTED_RATE : AMBIENT_RATE * (state.connected.has(app.id) ? CONNECTED_BOOST : 1);
        if (Math.random() < rate * dt) {
          const dir = sel ? (flip = -flip) : Math.random() < 0.5 ? 1 : -1;
          pulses.push({ i, dir, t: dir > 0 ? 0 : 1 });
        }
      });

      for (let k = pulses.length - 1; k >= 0; k--) {
        const p = pulses[k];
        p.t += p.dir * (PULSE_SPEED / geo[p.i].len) * dt;
        if ((p.dir > 0 && p.t >= 1) || (p.dir < 0 && p.t <= 0)) {
          arrive(p);
          pulses.splice(k, 1);
        }
      }
      ripples = ripples.filter(r => (r.age += dt) < RIPPLE_LIFE);
      pings = pings.filter(r => (r.age += dt) < RIPPLE_LIFE);
    }

    // Spread a few pulses over the lines so the first frame already shows traffic.
    function seed() {
      pulses = [];
      APPS.forEach((_, i) => {
        if (!state.matches[i]) return;
        if (i === state.selected) {
          for (let k = 0; k < 4; k++) pulses.push({ i, dir: k % 2 ? 1 : -1, t: (k + Math.random()) / 4 });
        } else if (Math.random() < 0.55) {
          pulses.push({ i, dir: Math.random() < 0.5 ? 1 : -1, t: Math.random() });
        }
      });
    }

    /* ---------- Loop control ---------- */
    const isRunning = () => !state.reduced && !state.userPaused && state.visible && !document.hidden;

    function frame(now) {
      raf = 0;
      const dt = Math.min((now - last) / 1000, MAX_DT);
      last = now;
      update(dt);
      draw(now);
      if (isRunning()) raf = requestAnimationFrame(frame);
    }

    function sync() {
      const go = isRunning();
      root.classList.toggle('is-running', go);
      if (go && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else if (!go) {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        draw(performance.now());
      }
    }

    const requestDraw = () => { if (!raf) draw(performance.now()); };

    /* ---------- Selection and card ---------- */
    function announce(message, delay = 0) {
      clearTimeout(announceTimer);
      announceTimer = setTimeout(() => { statusEl.textContent = message; }, delay);
    }

    function refreshApp(i) {
      const app = APPS[i];
      const linked = state.connected.has(app.id);
      slots[i].btn.classList.toggle('is-connected', linked);
      slots[i].btn.setAttribute('aria-label', [app.name, t(app.cat), linked ? t('connected') : ''].filter(Boolean).join(', '));
      rows[i].label.textContent = linked ? t('Connected') : '';
    }

    function syncConnect() {
      const i = state.selected;
      if (i < 0) return;
      const id = APPS[i].id;
      const linked = state.connected.has(id);
      const busy = state.connecting.has(id);
      card.classList.toggle('is-connected', linked);
      field('status').textContent = t(linked ? 'Connected' : 'Not connected');
      field('connect').textContent = t(busy ? 'Connecting…' : linked ? 'Disconnect' : 'Connect');
      connectBtn.classList.toggle('is-on', linked && !busy);
      connectBtn.classList.toggle('is-busy', busy);
      connectBtn.setAttribute('aria-busy', String(busy));
    }

    function fillCard(animate) {
      const i = state.selected;
      cardBody.hidden = i < 0;
      cardEmpty.hidden = i >= 0;
      if (i < 0) return;
      const app = APPS[i];
      card.style.setProperty('--hue', app.hue);
      field('tile').innerHTML = glyph(app);
      field('name').textContent = app.name;
      field('cat').textContent = t(app.cat);
      field('blurb').textContent = t(app.blurb);
      field('trigger').textContent = t(app.trigger);
      field('action').textContent = t(app.action);
      field('sync').textContent = `${fmt(app.sync, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`;
      field('teams').textContent = fmt(app.teams);
      syncConnect();
      if (animate) {
        cardBody.classList.remove('is-swap');
        void cardBody.offsetWidth; // restart the swap animation
        cardBody.classList.add('is-swap');
      }
    }

    function select(i, instant = false) {
      state.selected = i;
      state.drawStart = instant ? -Infinity : performance.now();
      APPS.forEach((_, k) => {
        const pressed = String(k === i);
        slots[k].btn.setAttribute('aria-pressed', pressed);
        rows[k].btn.setAttribute('aria-pressed', pressed);
      });
      fillCard(!instant);
      requestDraw();
    }

    on(connectBtn, 'click', () => {
      const i = state.selected;
      if (i < 0) return;
      const app = APPS[i];
      if (state.connecting.has(app.id)) return;
      if (state.connected.has(app.id)) {
        state.connected.delete(app.id);
        refreshApp(i);
        syncConnect();
        announce(tpl('{app} disconnected', { app: app.name }));
        requestDraw();
        return;
      }
      state.connecting.add(app.id);
      syncConnect();
      const timer = setTimeout(() => {
        timers.delete(timer);
        state.connecting.delete(app.id);
        state.connected.add(app.id);
        refreshApp(i);
        if (state.selected === i) syncConnect();
        announce(tpl('{app} is connected', { app: app.name }));
        if (isRunning() && state.matches[i]) {
          for (let k = 0; k < CONNECT_BURST; k++) pulses.push({ i, dir: 1, t: -k * 0.12 });
        }
        requestDraw();
      }, CONNECT_DELAY_MS);
      timers.add(timer);
    });

    /* ---------- Search ---------- */
    function applyFilter(speak) {
      const raw = input.value.trim();
      const q = norm(raw);
      state.query = q;
      let n = 0;
      APPS.forEach((app, i) => {
        const hit = !q || norm(`${app.name} ${app.cat} ${t(app.cat)}`).includes(q);
        state.matches[i] = hit;
        if (hit) n++;
        const { li, btn } = slots[i];
        li.classList.toggle('is-dim', !hit);
        li.classList.toggle('is-match', Boolean(q) && hit);
        li.inert = !hit;
        btn.tabIndex = hit ? 0 : -1;
        rows[i].li.hidden = !hit;
      });
      listEmpty.hidden = n > 0;
      clearBtn.hidden = !q;
      if (state.selected >= 0 && !state.matches[state.selected]) select(-1);
      pulses = pulses.filter(p => state.matches[p.i]);

      const total = APPS.length;
      const message = !q ? tpl('{total} featured apps', { total })
        : n ? tpl('{n} of {total} featured apps match', { n, total })
        : tpl('No featured app matches “{q}”', { q: raw });
      countEl.textContent = message;
      countEl.title = q ? message : '';
      if (speak) announce(message, 400);
      requestDraw();
    }

    on(input, 'input', () => applyFilter(true));
    on(input, 'keydown', e => {
      if (e.key === 'Enter') {
        const first = state.matches.indexOf(true);
        if (state.query && first >= 0) {
          e.preventDefault();
          select(first);
          announce(tpl('{app} selected', { app: APPS[first].name }));
        }
      } else if (e.key === 'Escape' && input.value) {
        e.preventDefault();
        input.value = '';
        applyFilter(true);
      }
    });
    on(clearBtn, 'click', () => { input.value = ''; applyFilter(true); input.focus(); });
    root.querySelectorAll('[data-try]').forEach(chip => on(chip, 'click', () => {
      input.value = chip.textContent.trim();
      applyFilter(true);
      input.focus();
    }));

    /* ---------- Pausing ---------- */
    on(pauseBtn, 'click', () => {
      state.userPaused = !state.userPaused;
      pauseBtn.classList.toggle('is-paused', state.userPaused);
      pauseLabel.textContent = t(state.userPaused ? 'Resume motion' : 'Pause motion');
      sync();
    });
    // Hovering an icon or keyboard focus inside the orbit brakes the rings; pulses keep flowing.
    on(orbit, 'pointerover', e => { state.hovered = Boolean(e.target.closest('.ioh-app')); });
    on(orbit, 'pointerleave', () => { state.hovered = false; });
    on(orbit, 'focusin', e => { state.focused = isFocusVisible(e.target); });
    on(orbit, 'focusout', () => { state.focused = false; });

    on(document, 'visibilitychange', sync);
    if (reducedMQ && typeof reducedMQ.addEventListener === 'function') {
      on(reducedMQ, 'change', () => {
        state.reduced = reducedMQ.matches;
        if (state.reduced) { pulses = []; ripples = []; pings = []; } else seed();
        sync();
      });
    }

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        state.visible = entries[entries.length - 1].isIntersecting;
        sync();
      });
      io.observe(orbit);
    }
    let ro = null;
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => { measure(); requestDraw(); });
      ro.observe(orbit);
    } else {
      on(window, 'resize', () => { measure(); requestDraw(); });
    }

    /* ---------- Start ---------- */
    APPS.forEach((_, i) => refreshApp(i));
    counterEl.textContent = fmt(state.counter);
    measure();
    applyFilter(false);
    select(APPS.findIndex(app => app.id === DEFAULT_SELECTED), true);
    if (!state.reduced) seed();
    sync();

    return function destroy() {
      ac.abort();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      timers.forEach(clearTimeout);
      timers.clear();
      clearTimeout(announceTimer);
      slots.forEach(s => s.li.remove());
      rows.forEach(r => r.li.remove());
      root.classList.remove('is-running');
    };
  }

  // initOrbitHub returns a teardown; a framework port calls it on unmount.
  document.querySelectorAll(ROOT_SELECTOR).forEach(root => initOrbitHub(root));
})();
