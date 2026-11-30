'use strict';

(() => {
  const ROOT = document.querySelector('.pw');
  if (!ROOT) return;

  /* ---------- Options ---------- */
  const REST_BPM = 72;          // page trace at rest
  const SPIKE_BPM = 168;        // page trace while a call to action is hovered or keyboard-focused
  const REST_AMP = 1;
  const SPIKE_AMP = 1.7;
  const RISE_RATE = 5;          // easing speed toward a higher target, per second
  const FALL_RATE = 1.2;        // easing speed back down, per second
  const SAMPLE_RATE = 120;      // trace samples per second
  const HISTORY_SECONDS = 16;   // must cover the widest divider: 1920 px / PAGE_SPEED
  const PAGE_SPEED = 140;       // px per second the divider trace scrolls
  const PHONE_SPEED = 64;       // px per second the phone trace scrolls
  const STEP_PX = 2;            // horizontal resolution of the drawn line
  const MAX_DPR = 2;
  const PHONE_WOBBLE = 3;       // ± BPM drift on the phone readout
  const WOBBLE_MS = 2200;
  const BPM_TEXT_MS = 250;      // how often the BPM numbers are rewritten
  const SWAP_MS = 180;          // phone screen fade-out before new content
  const COUNT_MS = 1600;        // stats count-up duration
  const NEWS_DELAY_MS = 700;    // simulated subscribe request
  const GOAL_DEFAULT = 'strength';

  const T = typeof window.kxT === 'function' ? window.kxT : s => s;
  const IS_PT = window.KX_LANG === 'pt';
  const mq = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);
  const REDUCED_MQ = mq('(prefers-reduced-motion: reduce)');
  const DESKTOP_MQ = mq('(min-width: 881px)');
  let reduced = !!(REDUCED_MQ && REDUCED_MQ.matches);
  const hasIO = 'IntersectionObserver' in window;
  const ac = new AbortController();
  const on = (target, type, fn, opts = {}) => target && target.addEventListener(type, fn, { ...opts, signal: ac.signal });
  const fmtNum = (v, dec) => { const s = v.toFixed(dec); return IS_PT ? s.replace('.', ',') : s; };

  /* ---------- Content per goal ---------- */
  // tiz: percentage of the session spent in zones 1 to 5 (the phone's time-in-zone histogram).
  const GOALS = {
    strength: {
      eyebrow: 'Strength programs',
      announce: 'Strength selected. Programs and phone preview updated.',
      phone: { kicker: 'Today · Strength', title: 'Lower Power 03', bpm: 128, amp: 1, zone: 'Zone 3 · Tempo', zoneIndex: 2, pct: 60, plabel: 'Set 3 of 5', s0: '312', s0l: 'kcal', s1: '24:18', s1l: 'Time', s2: '6.4 t', s2l: 'Volume', tiz: [6, 24, 48, 18, 4], next: 'Romanian deadlift', nextMeta: '4 × 8 · 70 kg' },
      programs: [
        { name: 'Lower Power', level: 'Intermediate', weeks: '6 weeks', days: '4 days a week', mins: '50 min', desc: 'Squat and hinge strength with rest that ends when your heart rate drops below 110.', profile: [2, 3, 4, 2, 4, 2, 4, 2, 4, 3, 2, 1] },
        { name: 'Upper Builder', level: 'Beginner', weeks: '8 weeks', days: '3 days a week', mins: '40 min', desc: 'Press, pull and carry basics with form cues on every first set.', profile: [1, 2, 3, 2, 3, 2, 3, 2, 3, 2, 1, 1] },
        { name: 'Full-Body 5×5', level: 'Intermediate', weeks: '10 weeks', days: '3 days a week', mins: '55 min', desc: 'Five heavy lifts, five sets each, with load nudged up after strong recovery days.', profile: [2, 3, 4, 3, 4, 3, 4, 3, 4, 3, 2, 1] },
        { name: 'Peak Strength', level: 'Advanced', weeks: '4 weeks', days: '4 days a week', mins: '65 min', desc: 'A short block of heavy singles and doubles to test a new max safely.', profile: [2, 3, 5, 2, 5, 2, 5, 2, 5, 2, 2, 1] },
      ],
    },
    endurance: {
      eyebrow: 'Endurance programs',
      announce: 'Endurance selected. Programs and phone preview updated.',
      phone: { kicker: 'Today · Endurance', title: 'Threshold Builder 05', bpm: 156, amp: 1.1, zone: 'Zone 4 · Threshold', zoneIndex: 3, pct: 45, plabel: 'Interval 4 of 8', s0: '7.82', s0l: 'km', s1: '38:05', s1l: 'Time', s2: '4:52', s2l: 'Pace /km', tiz: [4, 18, 30, 40, 8], next: 'Easy recovery jog', nextMeta: '3 min · Zone 2' },
      programs: [
        { name: 'Threshold Builder', level: 'Intermediate', weeks: '8 weeks', days: '4 days a week', mins: '45 min', desc: 'Intervals at threshold that stretch longer as your heart settles faster between them.', profile: [1, 2, 4, 2, 4, 2, 4, 2, 4, 2, 2, 1] },
        { name: 'First 10K', level: 'Beginner', weeks: '10 weeks', days: '3 days a week', mins: '35 min', desc: 'Run-walk sessions that keep you in Zone 2 until a steady 10 km feels easy.', profile: [1, 2, 2, 2, 3, 2, 2, 2, 3, 2, 2, 1] },
        { name: 'Half Marathon Base', level: 'Intermediate', weeks: '12 weeks', days: '5 days a week', mins: '60 min', desc: 'Mostly easy miles with one tempo and one long run, paced by heart rate.', profile: [1, 2, 2, 2, 2, 3, 3, 3, 2, 2, 2, 1] },
        { name: 'Row Engine', level: 'Advanced', weeks: '6 weeks', days: '4 days a week', mins: '40 min', desc: 'Rowing intervals that raise the ceiling on how long you hold Zone 4.', profile: [2, 3, 4, 4, 2, 4, 4, 2, 4, 4, 2, 1] },
      ],
    },
    mobility: {
      eyebrow: 'Mobility programs',
      announce: 'Mobility selected. Programs and phone preview updated.',
      phone: { kicker: 'Today · Mobility', title: 'Hip Flow 02', bpm: 94, amp: .75, zone: 'Zone 1 · Recovery', zoneIndex: 0, pct: 75, plabel: 'Pose 9 of 12', s0: '84', s0l: 'kcal', s1: '18:40', s1l: 'Time', s2: '+6°', s2l: 'Hip range', tiz: [72, 24, 4, 0, 0], next: '90/90 hip switch', nextMeta: '2 × 45 s per side' },
      programs: [
        { name: 'Hip Flow', level: 'All levels', weeks: '4 weeks', days: 'Daily', mins: '15 min', desc: 'Ten-minute sequences that open tight hips from long days at a desk.', profile: [1, 1, 2, 1, 2, 1, 2, 1, 2, 1, 1, 1] },
        { name: 'Spine Reset', level: 'Beginner', weeks: '3 weeks', days: '5 days a week', mins: '12 min', desc: 'Gentle twists and extensions that ease a stiff back before bed.', profile: [1, 1, 1, 2, 1, 1, 2, 1, 1, 2, 1, 1] },
        { name: 'Shoulder Freedom', level: 'Intermediate', weeks: '6 weeks', days: '4 days a week', mins: '20 min', desc: 'Overhead range for lifters and climbers, built from controlled end-range holds.', profile: [1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2, 1] },
        { name: 'Recovery Days', level: 'All levels', weeks: 'Ongoing', days: '2 days a week', mins: '25 min', desc: 'Low-zone breathing and stretching that bring your resting heart rate down.', profile: [1, 1, 1, 1, 2, 1, 1, 1, 2, 1, 1, 1] },
      ],
    },
  };

  /* ---------- Heart-rate signal ---------- */
  // One heartbeat as a sum of Gaussian bumps over the beat phase: P wave, Q dip, R spike, S dip, T wave.
  const ecg = p => {
    const g = (c, w) => Math.exp(-((p - c) ** 2) / (2 * w * w));
    return 0.12 * g(0.12, 0.025) - 0.1 * g(0.215, 0.008) + g(0.24, 0.009) - 0.24 * g(0.265, 0.01) + 0.26 * g(0.46, 0.04);
  };

  class Signal {
    constructor(bpm, amp) {
      this.bpm = this.target = bpm;
      this.amp = this.ampTarget = amp;
      this.phase = 0; this.t = 0; this.acc = 0; this.head = 0;
      this.buf = new Float32Array(Math.ceil(HISTORY_SECONDS * SAMPLE_RATE));
    }
    push() {
      const dt = 1 / SAMPLE_RATE;
      this.phase = (this.phase + (this.bpm / 60) * dt) % 1;
      this.t += dt;
      this.buf[this.head] = ecg(this.phase) * this.amp + 0.02 * Math.sin(this.t * 1.9);
      this.head = (this.head + 1) % this.buf.length;
    }
    step(dt) {
      const ease = (v, to) => v + (to - v) * Math.min(1, dt * (to > v ? RISE_RATE : FALL_RATE));
      this.bpm = ease(this.bpm, this.target);
      this.amp = ease(this.amp, this.ampTarget);
      this.acc += dt;
      while (this.acc >= 1 / SAMPLE_RATE) { this.acc -= 1 / SAMPLE_RATE; this.push(); }
    }
    // Jump to the target and refill the whole history, so the line is complete without animating.
    settle() {
      this.bpm = this.target; this.amp = this.ampTarget;
      for (let i = 0; i < this.buf.length; i++) this.push();
    }
    at(k) { const n = this.buf.length; return this.buf[(((this.head - 1 - k) % n) + n) % n]; }
    kick() { this.phase = 0.2; } // lands just before the R spike, so a spike shows at once
  }

  const pageSig = new Signal(REST_BPM, REST_AMP);
  const phoneSig = new Signal(GOALS[GOAL_DEFAULT].phone.bpm, GOALS[GOAL_DEFAULT].phone.amp);
  pageSig.settle();

  /* ---------- Trace canvases ---------- */
  const traces = [...ROOT.querySelectorAll('canvas[data-trace]')].map(canvas => {
    const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
    return ctx ? { canvas, ctx, phone: canvas.dataset.trace === 'phone', w: 0, h: 0, dpr: 1, visible: !hasIO } : null;
  }).filter(Boolean);

  function measure(e) {
    const r = e.canvas.getBoundingClientRect();
    e.dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1);
    e.w = r.width; e.h = r.height;
    const W = Math.max(1, Math.round(r.width * e.dpr));
    const H = Math.max(1, Math.round(r.height * e.dpr));
    if (e.canvas.width !== W) e.canvas.width = W;
    if (e.canvas.height !== H) e.canvas.height = H;
  }

  function draw(e) {
    const { ctx, w, h, phone } = e;
    if (!w || !h) return;
    const sig = phone ? phoneSig : pageSig;
    const speed = phone ? PHONE_SPEED : PAGE_SPEED;
    const base = h * (phone ? 0.68 : 0.62);
    const scale = h * (phone ? 0.5 : 0.34);
    const headX = w - (phone ? 6 : 28);
    const color = getComputedStyle(e.canvas).color;

    ctx.setTransform(e.dpr, 0, 0, e.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';

    ctx.globalAlpha = 0.1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    ctx.beginPath(); ctx.moveTo(0, base); ctx.lineTo(w, base); ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    let headY = base;
    for (let i = 0, x = headX; x > -STEP_PX; i++, x -= STEP_PX) {
      const y = base - sig.at(Math.round(((headX - x) / speed) * SAMPLE_RATE)) * scale;
      if (i === 0) { headY = y; ctx.moveTo(x, y); } else ctx.lineTo(x, y);
    }
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.18; ctx.lineWidth = phone ? 5 : 8; ctx.stroke();
    ctx.globalAlpha = 1; ctx.lineWidth = phone ? 1.75 : 2.25; ctx.stroke();

    // Fade the oldest part of the line out on the left.
    const fadeW = w * (phone ? 0.25 : 0.3);
    const fade = ctx.createLinearGradient(0, 0, fadeW, 0);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, fadeW, h);
    ctx.globalCompositeOperation = 'source-over';

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(headX, headY, phone ? 5 : 9, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(headX, headY, phone ? 2.5 : 4, 0, Math.PI * 2); ctx.fill();
  }

  const drawAll = force => traces.forEach(e => { if (force || e.visible) draw(e); });

  /* ---------- BPM readouts ---------- */
  const bpmEls = [...ROOT.querySelectorAll('[data-bpm]')];
  const phoneBpmEl = ROOT.querySelector('[data-f="bpm"]');
  let lastText = 0, shownPage = -1, shownPhone = -1;
  function updateTexts(now, force) {
    if (!force && now - lastText < BPM_TEXT_MS) return;
    lastText = now;
    const p = Math.round(pageSig.bpm);
    const q = Math.round(phoneSig.bpm);
    if (p !== shownPage) { shownPage = p; bpmEls.forEach(el => { el.textContent = String(p); }); }
    if (q !== shownPhone && phoneBpmEl) { shownPhone = q; phoneBpmEl.textContent = String(q); }
  }

  /* ---------- Animation loop ---------- */
  const visible = new Set();
  let raf = 0, running = false, last = 0, nextWobble = 0, goalBpm = phoneSig.target;
  const shouldRun = () => !reduced && !document.hidden && (hasIO ? visible.size > 0 : true);

  function frame(now) {
    if (!shouldRun()) { running = false; raf = 0; return; }
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (now > nextWobble) {
      nextWobble = now + WOBBLE_MS;
      phoneSig.target = goalBpm + Math.round((Math.random() * 2 - 1) * PHONE_WOBBLE);
    }
    pageSig.step(dt);
    phoneSig.step(dt);
    updateTexts(now, false);
    drawAll(false);
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || !shouldRun()) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; running = false; }

  const ctaSection = ROOT.querySelector('.cta-final');
  const traceIO = hasIO ? new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) visible.add(en.target); else visible.delete(en.target);
      const e = traces.find(t => t.canvas === en.target);
      if (e) e.visible = en.isIntersecting;
    });
    if (shouldRun()) start(); else stop();
  }) : null;
  if (traceIO) [...traces.map(e => e.canvas), ctaSection].filter(Boolean).forEach(el => traceIO.observe(el));

  const resizeObs = typeof ResizeObserver === 'function'
    ? new ResizeObserver(list => list.forEach(entry => {
      const e = traces.find(t => t.canvas === entry.target);
      if (e) { measure(e); draw(e); }
    }))
    : null;
  if (resizeObs) traces.forEach(e => resizeObs.observe(e.canvas));
  else on(window, 'resize', () => traces.forEach(e => { measure(e); draw(e); }));

  /* ---------- Call-to-action spike ---------- */
  let hoverCta = null, focusCta = null, spiking = false;
  function syncSpike() {
    const active = !!(hoverCta || focusCta);
    if (active === spiking) return;
    spiking = active;
    ROOT.classList.toggle('is-spiking', active);
    pageSig.target = active ? SPIKE_BPM : REST_BPM;
    pageSig.ampTarget = active ? SPIKE_AMP : REST_AMP;
    ROOT.style.setProperty('--page-beat', `${(60 / pageSig.target).toFixed(3)}s`);
    if (reduced) {
      pageSig.settle();
      traces.forEach(e => { if (!e.phone) draw(e); });
      updateTexts(0, true);
    } else {
      if (active) pageSig.kick();
      start();
    }
  }
  on(ROOT, 'pointerover', e => { const c = e.target.closest('[data-cta]'); if (c !== hoverCta) { hoverCta = c; syncSpike(); } });
  on(ROOT, 'pointerleave', () => { hoverCta = null; syncSpike(); });
  on(ROOT, 'focusin', e => {
    const c = e.target.closest('[data-cta]');
    let keyboard = false;
    try { keyboard = e.target.matches(':focus-visible'); } catch { keyboard = true; }
    focusCta = c && keyboard ? c : null;
    syncSpike();
  });
  on(ROOT, 'focusout', () => { focusCta = null; syncSpike(); });

  /* ---------- Segmented controls ---------- */
  const segTracks = [...ROOT.querySelectorAll('.seg__track')];
  function syncSeg(track) {
    const i = [...track.querySelectorAll('input')].findIndex(x => x.checked);
    track.style.setProperty('--i', String(Math.max(0, i)));
  }

  /* ---------- Phone screen ---------- */
  const swapEl = ROOT.querySelector('[data-swap]');
  const phoneFields = [...ROOT.querySelectorAll('[data-swap] [data-f]')];
  const zoneEls = [...ROOT.querySelectorAll('[data-zones] span')];
  const tizEls = [...ROOT.querySelectorAll('[data-tiz] .screen__tiz-bar')];
  const ringEl = ROOT.querySelector('[data-ring]');
  let swapTimer = 0;
  function renderPhone(d) {
    phoneFields.forEach(el => {
      const key = el.dataset.f;
      if (key === 'pct') el.textContent = `${d.pct}%`;
      else if (key in d) el.textContent = T(String(d[key]));
    });
    zoneEls.forEach((z, i) => { z.classList.toggle('is-past', i < d.zoneIndex); z.classList.toggle('is-on', i === d.zoneIndex); });
    if (Array.isArray(d.tiz)) {
      const max = Math.max(1, ...d.tiz);
      tizEls.forEach((bar, i) => {
        const v = d.tiz[i] || 0;
        bar.style.setProperty('--h', String(Math.round((v / max) * 100)));
        bar.classList.toggle('is-on', i === d.zoneIndex);
        const label = bar.querySelector('.screen__tiz-pct');
        if (label) label.textContent = `${v}%`;
      });
    }
    if (ringEl) ringEl.style.strokeDashoffset = String(100 - d.pct);
    shownPhone = -1;
    updateTexts(0, true);
  }

  /* ---------- Program carousel ---------- */
  const trackEl = ROOT.querySelector('[data-track]');
  const dotsEl = ROOT.querySelector('[data-dots]');
  const prevBtn = ROOT.querySelector('[data-prev]');
  const nextBtn = ROOT.querySelector('[data-next]');
  let cards = [], dots = [], active = -1, scrollRaf = 0;

  const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function artSVG(profile) {
    const gap = 4, n = profile.length, bw = 240 / n - gap;
    const bars = profile.map((z, i) => {
      const hgt = z * 17;
      return `<rect x="${(i * (bw + gap) + gap / 2).toFixed(1)}" y="${96 - hgt}" width="${bw.toFixed(1)}" height="${hgt}" rx="3" fill="currentColor" opacity="${(0.25 + z * 0.15).toFixed(2)}"/>`;
    }).join('');
    return `<svg viewBox="0 0 240 96" preserveAspectRatio="none" focusable="false">${bars}</svg>`;
  }
  function cardHTML(p, i, animate) {
    const name = T(p.name);
    return `<li class="prog${animate ? ' is-entering' : ''}" style="--i:${i}">
      <article class="prog__card">
        <div class="prog__art" aria-hidden="true">${artSVG(p.profile)}</div>
        <div class="prog__top"><span class="prog__level">${T(p.level)}</span><span class="prog__mins">${p.mins}</span></div>
        <h3 class="prog__name">${name}</h3>
        <p class="prog__desc">${T(p.desc)}</p>
        <ul class="prog__meta"><li>${T(p.weeks)}</li><li>${T(p.days)}</li><li>${p.mins}</li></ul>
        <a class="prog__link" href="#pricing" data-cta aria-label="${T('Preview plan')} · ${name}">${T('Preview plan')}${ARROW}</a>
      </article>
    </li>`;
  }
  function buildCarousel(list, animate) {
    if (!trackEl) return;
    trackEl.innerHTML = list.map((p, i) => cardHTML(p, i, animate && !reduced)).join('');
    cards = [...trackEl.children];
    if (dotsEl) {
      dotsEl.textContent = '';
      dots = list.map((p, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'carousel__dot';
        b.dataset.i = String(i);
        b.setAttribute('aria-label', T('Show {name}').replace('{name}', T(p.name)));
        dotsEl.append(b);
        return b;
      });
    }
    trackEl.scrollLeft = 0;
    active = -1;
    updateCarousel();
  }
  function updateCarousel() {
    if (!trackEl || !cards.length) return;
    const x = trackEl.scrollLeft;
    const max = trackEl.scrollWidth - trackEl.clientWidth;
    const origin = cards[0].offsetLeft;
    let idx = 0, best = Infinity;
    cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft - origin - x); if (d < best) { best = d; idx = i; } });
    if (max > 4 && x >= max - 4) idx = cards.length - 1;
    if (idx !== active) {
      active = idx;
      dots.forEach((d, i) => d.setAttribute('aria-current', i === idx ? 'true' : 'false'));
    }
    trackEl.classList.toggle('has-more', max > 4 && x < max - 4);
    if (prevBtn) prevBtn.setAttribute('aria-disabled', String(x <= 4));
    if (nextBtn) nextBtn.setAttribute('aria-disabled', String(max <= 4 || x >= max - 4));
  }
  function goTo(i) {
    if (!trackEl || !cards.length) return;
    const k = Math.max(0, Math.min(cards.length - 1, i));
    trackEl.scrollTo({ left: cards[k].offsetLeft - cards[0].offsetLeft, behavior: reduced ? 'auto' : 'smooth' });
  }
  on(trackEl, 'scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateCarousel(); });
  }, { passive: true });
  on(dotsEl, 'click', e => { const b = e.target.closest('.carousel__dot'); if (b) goTo(Number(b.dataset.i)); });
  on(prevBtn, 'click', () => { if (prevBtn.getAttribute('aria-disabled') !== 'true') goTo(active - 1); });
  on(nextBtn, 'click', () => { if (nextBtn.getAttribute('aria-disabled') !== 'true') goTo(active + 1); });
  on(window, 'resize', updateCarousel);

  /* ---------- Goal ---------- */
  const goalInputs = [...ROOT.querySelectorAll('input[name="hero-goal"], input[name="goal"]')];
  const goalCards = [...ROOT.querySelectorAll('[data-goal-card]')];
  const coachCards = [...ROOT.querySelectorAll('[data-coach-goal]')];
  const programsEyebrow = ROOT.querySelector('[data-programs-eyebrow]');
  const liveEl = ROOT.querySelector('[data-live]');
  let goal = null;

  function setGoal(next, initial = false) {
    const g = GOALS[next];
    if (!g || next === goal) return;
    goal = next;
    ROOT.dataset.goal = next;
    goalInputs.forEach(input => { input.checked = input.value === next; });
    segTracks.forEach(syncSeg);
    goalCards.forEach(c => c.classList.toggle('is-selected', c.dataset.goalCard === next));
    coachCards.forEach(c => c.classList.toggle('is-lead', c.dataset.coachGoal === next));
    if (programsEyebrow) programsEyebrow.textContent = T(g.eyebrow);
    ROOT.style.setProperty('--phone-beat', `${(60 / g.phone.bpm).toFixed(3)}s`);
    goalBpm = g.phone.bpm;
    phoneSig.target = g.phone.bpm;
    phoneSig.ampTarget = g.phone.amp;

    clearTimeout(swapTimer);
    if (initial || reduced || !swapEl) {
      phoneSig.settle();
      renderPhone(g.phone);
      drawAll(true);
    } else {
      swapEl.classList.add('is-out');
      swapTimer = setTimeout(() => { renderPhone(g.phone); swapEl.classList.remove('is-out'); }, SWAP_MS);
    }
    buildCarousel(g.programs, !initial);
    if (!initial && liveEl) liveEl.textContent = T(g.announce);
  }
  goalInputs.forEach(input => on(input, 'change', () => { if (input.checked) setGoal(input.value); }));

  /* ---------- Billing ---------- */
  const billingInputs = [...ROOT.querySelectorAll('input[name="billing"]')];
  const priceEls = [...ROOT.querySelectorAll('[data-price]')];
  const noteEls = [...ROOT.querySelectorAll('[data-note]')];
  function setBilling(period, animate) {
    priceEls.forEach(el => {
      const v = parseFloat(el.dataset[period]);
      if (Number.isNaN(v)) return;
      const text = Number.isInteger(v) ? String(v) : fmtNum(v, 2);
      if (el.textContent === text) return;
      el.textContent = text;
      if (animate && !reduced) { el.classList.remove('is-changing'); void el.offsetWidth; el.classList.add('is-changing'); }
    });
    noteEls.forEach(el => { if (el.dataset[period]) el.textContent = T(el.dataset[period]); });
    segTracks.forEach(syncSeg);
  }
  billingInputs.forEach(input => on(input, 'change', () => { if (input.checked) setBilling(input.value, true); }));

  /* ---------- Stats count-up ---------- */
  const counters = [...ROOT.querySelectorAll('[data-count]')];
  const statsEl = ROOT.querySelector('[data-stats]');
  let countRaf = 0, statsIO = null;
  const setCounter = (el, k) => { el.textContent = fmtNum(parseFloat(el.dataset.count) * k, Number(el.dataset.decimals) || 0); };
  if (reduced || !hasIO || !statsEl) {
    counters.forEach(el => setCounter(el, 1));
  } else {
    counters.forEach(el => setCounter(el, 0));
    statsIO = new IntersectionObserver(entries => {
      if (!entries.some(en => en.isIntersecting)) return;
      statsIO.disconnect();
      const t0 = performance.now();
      const tick = now => {
        const p = Math.min(1, (now - t0) / COUNT_MS);
        const k = 1 - (1 - p) ** 3;
        counters.forEach(el => setCounter(el, k));
        countRaf = p < 1 ? requestAnimationFrame(tick) : 0;
      };
      countRaf = requestAnimationFrame(tick);
    }, { threshold: 0.35 });
    statsIO.observe(statsEl);
  }

  /* ---------- Scroll reveal ---------- */
  let revealIO = null;
  if (!reduced && hasIO) {
    ROOT.classList.add('is-ready');
    revealIO = new IntersectionObserver(entries => entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('is-in'); revealIO.unobserve(en.target); }
    }), { threshold: 0.15, rootMargin: '0px 0px -8% 0px' });
    ROOT.querySelectorAll('.reveal').forEach(el => revealIO.observe(el));
  }

  /* ---------- Navigation ---------- */
  const nav = ROOT.querySelector('[data-nav]');
  const navToggle = ROOT.querySelector('[data-nav-toggle]');
  const navMenu = ROOT.querySelector('[data-nav-menu]');
  const sentinel = ROOT.querySelector('[data-nav-sentinel]');
  let navIO = null;
  if (nav && sentinel && hasIO) {
    navIO = new IntersectionObserver(([en]) => nav.classList.toggle('is-scrolled', !en.isIntersecting));
    navIO.observe(sentinel);
  } else if (nav) nav.classList.add('is-scrolled');

  function setMenu(open) {
    if (!nav || !navToggle) return;
    nav.classList.toggle('is-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
  }
  on(navToggle, 'click', () => setMenu(navToggle.getAttribute('aria-expanded') !== 'true'));
  on(navMenu, 'click', e => { if (e.target.closest('a')) setMenu(false); });
  on(document, 'keydown', e => {
    if (e.key === 'Escape' && nav && nav.classList.contains('is-open')) { setMenu(false); navToggle.focus(); }
  });
  on(document, 'pointerdown', e => { if (nav && nav.classList.contains('is-open') && !nav.contains(e.target)) setMenu(false); });
  if (DESKTOP_MQ && typeof DESKTOP_MQ.addEventListener === 'function') on(DESKTOP_MQ, 'change', e => { if (e.matches) setMenu(false); });

  /* ---------- FAQ ---------- */
  ROOT.querySelectorAll('[data-faq]').forEach(item => {
    const btn = item.querySelector('.faq__btn');
    on(btn, 'click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      item.classList.toggle('is-open', open);
    });
  });

  /* ---------- Newsletter ---------- */
  const news = ROOT.querySelector('[data-news]');
  const newsMsg = ROOT.querySelector('[data-news-msg]');
  const newsInput = news && news.querySelector('input[type="email"]');
  const newsBtn = news && news.querySelector('button[type="submit"]');
  let newsTimer = 0;
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  on(news, 'submit', e => {
    e.preventDefault();
    if (!newsInput || !newsMsg || !newsBtn || newsBtn.disabled) return;
    const value = newsInput.value.trim();
    newsMsg.classList.remove('is-error', 'is-ok');
    if (!newsInput.checkValidity() || !EMAIL_RE.test(value)) {
      newsInput.setAttribute('aria-invalid', 'true');
      newsMsg.classList.add('is-error');
      newsMsg.textContent = T('Please enter a valid email address.');
      newsInput.focus();
      return;
    }
    newsInput.removeAttribute('aria-invalid');
    newsBtn.disabled = true;
    newsBtn.textContent = T('Subscribing…');
    news.setAttribute('aria-busy', 'true');
    newsMsg.textContent = '';
    newsTimer = setTimeout(() => {
      newsBtn.disabled = false;
      newsBtn.textContent = T('Subscribe');
      news.removeAttribute('aria-busy');
      newsInput.value = '';
      newsMsg.classList.add('is-ok');
      newsMsg.textContent = T('Thanks! Your first training note arrives on Monday.');
    }, NEWS_DELAY_MS);
  });
  on(newsInput, 'input', () => {
    if (newsInput.hasAttribute('aria-invalid')) { newsInput.removeAttribute('aria-invalid'); newsMsg.textContent = ''; newsMsg.classList.remove('is-error'); }
  });

  /* ---------- Visibility and motion preference ---------- */
  on(document, 'visibilitychange', () => { if (document.hidden) stop(); else start(); });
  if (REDUCED_MQ && typeof REDUCED_MQ.addEventListener === 'function') {
    on(REDUCED_MQ, 'change', e => {
      reduced = e.matches;
      if (reduced) {
        stop();
        pageSig.settle();
        phoneSig.target = goalBpm;
        phoneSig.settle();
        drawAll(true);
        updateTexts(0, true);
        ROOT.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'));
      } else start();
    });
  }

  /* ---------- Init ---------- */
  setGoal(GOALS[ROOT.dataset.goal] ? ROOT.dataset.goal : GOAL_DEFAULT, true);
  const checkedBilling = billingInputs.find(i => i.checked);
  setBilling(checkedBilling ? checkedBilling.value : 'monthly', false);
  ROOT.style.setProperty('--page-beat', `${(60 / REST_BPM).toFixed(3)}s`);
  traces.forEach(measure);
  drawAll(true);
  updateTexts(0, true);
  start();

  function destroy() {
    stop();
    cancelAnimationFrame(countRaf);
    cancelAnimationFrame(scrollRaf);
    clearTimeout(swapTimer);
    clearTimeout(newsTimer);
    ac.abort();
    [traceIO, statsIO, revealIO, navIO, resizeObs].forEach(o => o && o.disconnect());
  }
  ROOT.pulsewave = { destroy, setGoal: g => setGoal(g) };
})();
