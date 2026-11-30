'use strict';

/* ---------- Options ---------- */
const VIDEO_SECONDS = 120;          // length of the faux class
const PROGRESS_CURVE = 2.2;         // > 1: the bar runs ahead early, then slows down
const UNLOCK_AT = 45;               // seconds of the class before "Show me the offer" unlocks
const WORD_STEP = 0.14;             // seconds between caption words
const WORD_IN = 0.38;               // duration of one caption word entrance
const LINE_FADE = 0.35;             // seconds a caption line takes to fade before the next
const CAPTION_Y = 0.6;              // vertical center of the caption block, as a share of the screen height
const CAPTION_Y_NARROW = 0.56;      // same on narrow screens, to clear the sound prompt
const NARROW_CANVAS = 520;          // below this width the chapter chip and the watermark are not drawn
const AUDIO_BED_GAIN = 0.035;       // volume of the synthesized music bed when sound is on
const DPR_CAP = 2;
const LAUNCH_WINDOW_MS = ((23 * 60 + 47) * 60 + 12) * 1000; // evergreen launch window per visitor
const DEADLINE_KEY = 'tarivell-launch-deadline';
const BONUS_LEAD_MS = 150;          // pause before the first bonus lands
const BONUS_STAGGER_MS = 480;       // time between bonuses
const COUNTER_MS = 560;             // duration of each climb of the total counter
const STRIKE_DELAY_MS = 350;        // after the last climb, before the anchor is struck
const SLAM_DELAY_MS = 500;          // after the strike, before the real price slams in
const TOAST_MS = 3600;

const PALETTE = { ink: '#0B0B12', sun: '#FFD23F', coral: '#FF4D6D', paper: '#F4F4F8', sky: '#3A86FF' };
const DISPLAY_FONT = '"Bricolage Grotesque", ui-sans-serif, system-ui, sans-serif';
const BRAND = 'Tarivell';
const PRESENTER = { initials: 'LN', name: 'Lia Navarro', role: 'Founder, Tarivell' };

// Words between asterisks are drawn on a highlight block. Keep the asterisks in translations.
const CAPTIONS = [
  { t: 0, text: 'Every quote you send tells a client *what you think you are worth.*' },
  { t: 8, text: 'Most freelance designers *undercharge by half.*' },
  { t: 15, text: 'Not for lack of talent. *Nobody taught them pricing.*' },
  { t: 24, text: 'Hourly rates *punish you for getting faster.*' },
  { t: 31, text: 'The better you get, *the less you earn per project.*' },
  { t: 39, text: 'Clients do not buy hours. *They buy outcomes.*' },
  { t: 48, text: 'So we price the outcome with *a value ladder.*' },
  { t: 56, text: 'Three tiers. *One anchor. One obvious choice.*' },
  { t: 64, text: 'Most clients pick the middle. *That is the point.*' },
  { t: 72, text: 'Then you present it *on a call, not in an email.*' },
  { t: 80, text: 'Five minutes of framing *beats five days of back-and-forth.*' },
  { t: 88, text: 'Students raised their next three quotes by *68% on average.*' },
  { t: 96, text: 'Inside Tarivell: *6 modules, 33 lessons, 5 bonuses.*' },
  { t: 104, text: 'Plus *a 7-day unconditional guarantee.*' },
  { t: 112, text: 'The offer is right below. *Let us price your work right.*' },
];

/* ---------- Helpers ---------- */
const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const prefersReduced = () => !!(motionQuery && motionQuery.matches);
const hasIO = 'IntersectionObserver' in window;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
const fmtClock = s => { const n = Math.max(0, Math.floor(s)); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
const fmtMoney = n => '$' + Math.round(n).toLocaleString('en-US');
const pad2 = n => String(n).padStart(2, '0');
const scrollBehavior = () => (prefersReduced() ? 'auto' : 'smooth');

function parseCaption(str) {
  const out = [];
  str.split('*').forEach((segment, i) => {
    segment.split(/\s+/).filter(Boolean).forEach(word => out.push({ text: word, hl: i % 2 === 1 }));
  });
  return out;
}

/* ---------- Evergreen countdown ---------- */
// Demo behavior: the window is stored per browser when storage is available and restarts once it runs out.
// A real launch must enforce the deadline at checkout, on the server.
function readDeadline(forceNew) {
  const now = Date.now();
  let deadline = NaN;
  if (!forceNew) { try { deadline = Number(localStorage.getItem(DEADLINE_KEY)); } catch { /* storage blocked */ } }
  if (!(deadline > now)) {
    deadline = now + LAUNCH_WINDOW_MS;
    try { localStorage.setItem(DEADLINE_KEY, String(deadline)); } catch { /* storage blocked */ }
  }
  return deadline;
}

function initCountdown() {
  const strings = document.querySelectorAll('[data-countdown]');
  const units = { h: document.querySelector('[data-cd="h"]'), m: document.querySelector('[data-cd="m"]'), s: document.querySelector('[data-cd="s"]') };
  const shown = {};
  let deadline = readDeadline(false);
  let timer = 0;

  const render = () => {
    let left = deadline - Date.now();
    if (left <= 0) { deadline = readDeadline(true); left = deadline - Date.now(); }
    const total = Math.floor(left / 1000);
    const parts = { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
    const text = `${pad2(parts.h)}:${pad2(parts.m)}:${pad2(parts.s)}`;
    strings.forEach(el => { if (el.textContent !== text) el.textContent = text; });
    for (const key of ['h', 'm', 's']) {
      const el = units[key];
      const value = pad2(parts[key]);
      if (!el || shown[key] === value) continue;
      el.textContent = value;
      if (shown[key] !== undefined && !prefersReduced()) {
        el.classList.remove('is-tick');
        void el.offsetWidth; // restart the tick animation
        el.classList.add('is-tick');
      }
      shown[key] = value;
    }
  };
  const stop = () => { clearInterval(timer); timer = 0; };
  const start = () => { stop(); render(); timer = setInterval(render, 1000); };
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  start();
}

/* ---------- Offer unlock ---------- */
function initUnlock() {
  const box = document.querySelector('[data-unlock]');
  if (!box) return () => {};
  const btn = box.querySelector('[data-unlock-btn]');
  const note = box.querySelector('[data-unlock-note]');
  const skip = box.querySelector('[data-unlock-skip]');
  let unlocked = false;
  let shownLeft = -1;

  const goToOffer = () => {
    const offer = document.getElementById('offer');
    if (!offer) return;
    offer.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
    const heading = document.getElementById('offer-title');
    if (heading) heading.focus({ preventScroll: true });
  };

  const unlock = () => {
    if (unlocked) return;
    unlocked = true;
    const skipHadFocus = document.activeElement === skip;
    box.classList.add('is-unlocked');
    btn.removeAttribute('aria-disabled');
    btn.style.setProperty('--unlock', '1');
    note.textContent = T('Unlocked. Your launch price is waiting below.');
    skip.hidden = true;
    if (skipHadFocus) btn.focus();
  };

  btn.addEventListener('click', () => {
    if (unlocked) { goToOffer(); return; }
    box.classList.remove('is-denied');
    void box.offsetWidth;
    box.classList.add('is-denied');
    note.textContent = T('Keep watching, or use the skip link below.');
    shownLeft = -1;
  });
  skip.addEventListener('click', () => { unlock(); goToOffer(); });

  // Called by the player on every frame and seek with the current time.
  return t => {
    if (unlocked) return;
    btn.style.setProperty('--unlock', clamp(t / UNLOCK_AT, 0, 1).toFixed(3));
    const left = Math.ceil(UNLOCK_AT - t);
    if (left <= 0) { unlock(); return; }
    if (left !== shownLeft && t > 0) {
      shownLeft = left;
      note.textContent = T('The offer unlocks in {time}.').replace('{time}', fmtClock(left));
    }
  };
}

/* ---------- VSL player ---------- */
function initVSL(onTime) {
  const root = document.querySelector('[data-vsl]');
  if (!root) return;
  const screen = root.querySelector('[data-vsl-screen]');
  const canvas = root.querySelector('[data-vsl-canvas]');
  const ctx = canvas && typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  const bigBtn = root.querySelector('[data-vsl-big]');
  const soundChip = root.querySelector('[data-vsl-sound]');
  const playBtn = root.querySelector('[data-vsl-play]');
  const muteBtn = root.querySelector('[data-vsl-mute]');
  const scrub = root.querySelector('[data-vsl-scrub]');
  const timeEl = root.querySelector('[data-vsl-time]');
  const chapterBtns = [...document.querySelectorAll('[data-seek]')];
  const chapterTimes = chapterBtns.map(b => Number(b.dataset.seek) || 0);

  const state = {
    t: 0, playing: false, started: false, muted: true, soundPrompt: false,
    visible: true, scrubbing: false, raf: 0, last: 0, w: 0, h: 0, chapter: -1, second: -1,
  };

  const toProgress = t => 1 - Math.pow(1 - clamp(t / VIDEO_SECONDS, 0, 1), PROGRESS_CURVE);
  const fromProgress = p => VIDEO_SECONDS * (1 - Math.pow(1 - clamp(p, 0, 1), 1 / PROGRESS_CURVE));
  const indexAt = (times, t) => { let i = 0; times.forEach((s, j) => { if (t >= s) i = j; }); return i; };
  const captionTimes = CAPTIONS.map(c => c.t);

  /* Audio bed: a soft synthesized chord, created only after the visitor turns sound on. */
  let audio = null;
  const ensureAudio = () => {
    if (audio) return audio;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      const ac = new AC();
      const master = ac.createGain();
      master.gain.value = 0;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const lfo = ac.createOscillator();
      const lfoDepth = ac.createGain();
      lfo.frequency.value = 0.08;
      lfoDepth.gain.value = 320;
      lfo.connect(lfoDepth).connect(filter.frequency);
      lfo.start();
      [[110, 0.5, 'sine'], [164.81, 0.25, 'triangle'], [220, 0.18, 'sine'], [277.18, 0.12, 'triangle']].forEach(([freq, level, type]) => {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.value = level;
        osc.connect(gain).connect(filter);
        osc.start();
      });
      filter.connect(master).connect(ac.destination);
      audio = { ac, master };
    } catch { audio = null; }
    return audio;
  };
  const syncAudio = () => {
    const on = state.playing && !state.muted && state.visible && !document.hidden;
    if (!audio && !on) return;
    const a = ensureAudio();
    if (!a) return;
    if (on && a.ac.state === 'suspended') a.ac.resume().catch(() => {});
    a.master.gain.setTargetAtTime(on ? AUDIO_BED_GAIN : 0, a.ac.currentTime, 0.15);
  };

  /* Canvas */
  const roundRect = (x, y, w, h, r) => {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, w, h, r);
    else ctx.rect(x, y, w, h);
  };
  const glow = (x, y, r, color) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(13,13,22,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, state.w, state.h);
  };
  const voice = t => 0.3 + 0.7 * Math.abs(Math.sin(t * 6.1) * Math.sin(t * 2.3 + 0.7));

  const drawStage = (w, h, drift) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(244,244,248,0.05)';
    ctx.lineWidth = 1;
    const horizon = h * 0.74;
    for (let i = 1; i <= 6; i++) {
      const y = horizon + (h - horizon) * Math.pow(i / 6, 1.8);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    const gap = w / 10;
    const shift = (drift * 6) % gap;
    for (let i = -6; i <= 16; i++) {
      const x = i * gap + shift;
      ctx.beginPath(); ctx.moveTo(w / 2 + (x - w / 2) * 0.15, horizon); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.restore();
  };

  const drawPresenter = (w, h, amp) => {
    const u = h / 100;
    const r = Math.max(14, u * 8.5);
    const cx = Math.max(14, w * 0.035) + r + 4;
    const cy = Math.max(14, u * 5) + r + 4;
    for (let i = 2; i >= 0; i--) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * (1.22 + i * 0.2 + amp * 0.16 * (i + 1)), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,210,63,${((0.32 - i * 0.09) * (0.45 + amp)).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, u * 0.35);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, PALETTE.sun);
    g.addColorStop(1, PALETTE.coral);
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = g; ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.font = `800 ${r * 0.82}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(PRESENTER.initials, cx, cy + r * 0.04);

    const nx = cx + r * 1.9;
    const nameSize = Math.max(11, u * 4.2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 ${nameSize}px ${DISPLAY_FONT}`;
    ctx.fillStyle = PALETTE.paper;
    ctx.fillText(T(PRESENTER.name), nx, cy - nameSize * 0.1);
    ctx.font = `500 ${Math.max(10, u * 3.2)}px ${DISPLAY_FONT}`;
    ctx.fillStyle = 'rgba(244,244,248,0.68)';
    ctx.fillText(T(PRESENTER.role), nx, cy + nameSize * 1.05);
  };

  const drawChapterChip = (w, h) => {
    const i = indexAt(chapterTimes, state.t);
    const nameEl = chapterBtns[i] && chapterBtns[i].querySelector('.chapter__name');
    if (!nameEl) return;
    const label = `${T('Chapter')} ${i + 1} · ${nameEl.textContent.trim()}`;
    const u = h / 100;
    const fs = Math.max(10, u * 3.1);
    ctx.font = `600 ${fs}px ${DISPLAY_FONT}`;
    const tw = ctx.measureText(label).width;
    const padX = fs * 0.9;
    const chipH = fs * 2.2;
    const chipW = tw + padX * 2 + fs;
    const x = w - chipW - Math.max(14, w * 0.035);
    const y = Math.max(14, u * 5) + 4;
    ctx.fillStyle = 'rgba(11,11,18,0.6)';
    roundRect(x, y, chipW, chipH, chipH / 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.coral;
    ctx.beginPath(); ctx.arc(x + padX + fs * 0.2, y + chipH / 2, fs * 0.28, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.paper;
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + padX + fs, y + chipH / 2);
  };

  const drawCaption = (w, h, t, still) => {
    const idx = indexAt(captionTimes, t);
    const cap = CAPTIONS[idx];
    const next = CAPTIONS[idx + 1];
    const local = t - cap.t;
    const showAll = still || !state.started;
    const fade = next && state.started ? clamp((next.t - t) / LINE_FADE, 0, 1) : 1;
    const words = parseCaption(T(cap.text));
    const fs = clamp(h * 0.078, 15, 58);
    ctx.font = `800 ${fs}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const space = ctx.measureText(' ').width;
    const maxW = w * 0.84;

    const lines = [];
    let line = { items: [], width: 0 };
    for (const word of words) {
      const ww = ctx.measureText(word.text).width;
      if (line.items.length && line.width + space + ww > maxW) { lines.push(line); line = { items: [], width: 0 }; }
      line.width += (line.items.length ? space : 0) + ww;
      line.items.push({ text: word.text, hl: word.hl, ww });
    }
    if (line.items.length) lines.push(line);

    const lineH = fs * 1.24;
    const centerY = h * (w < NARROW_CANVAS ? CAPTION_Y_NARROW : CAPTION_Y);
    const top = centerY - (lines.length * lineH) / 2 + lineH / 2;
    let n = 0;
    lines.forEach((ln, li) => {
      let x = (w - ln.width) / 2;
      const y = top + li * lineH;
      ln.items.forEach(item => {
        const a = showAll ? 1 : clamp((local - n * WORD_STEP) / WORD_IN, 0, 1);
        n++;
        if (a > 0) {
          const k = easeOutCubic(a);
          const s = 0.7 + 0.3 * easeOutBack(a);
          ctx.save();
          ctx.globalAlpha = k * fade;
          ctx.translate(x + item.ww / 2, y + (1 - k) * fs * 0.35);
          ctx.scale(s, s);
          if (item.hl) {
            ctx.fillStyle = PALETTE.sun;
            roundRect(-item.ww / 2 - space * 0.5, -fs * 0.6, item.ww + space, fs * 1.18, fs * 0.16);
            ctx.fill();
            ctx.fillStyle = PALETTE.ink;
          } else {
            ctx.fillStyle = PALETTE.paper;
          }
          ctx.fillText(item.text, -item.ww / 2, fs * 0.04);
          ctx.restore();
        }
        x += item.ww + space;
      });
    });
  };

  const drawWatermark = (w, h) => {
    const fs = Math.max(9, h * 0.026);
    ctx.font = `700 ${fs}px ${DISPLAY_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(244,244,248,0.38)';
    ctx.fillText(`${BRAND} · ${T('Free class')}`, w - Math.max(14, w * 0.035), h - Math.max(10, h * 0.05));
  };

  const draw = () => {
    if (!ctx || state.w < 2) return;
    const { w, h, t } = state;
    const still = prefersReduced();
    const drift = still ? 0 : t;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d0d16';
    ctx.fillRect(0, 0, w, h);
    glow(w * (0.2 + 0.06 * Math.sin(drift * 0.21)), h * (0.2 + 0.08 * Math.cos(drift * 0.17)), w * 0.6, 'rgba(58,134,255,0.38)');
    glow(w * (0.88 + 0.05 * Math.cos(drift * 0.19)), h * (0.92 + 0.05 * Math.sin(drift * 0.23)), w * 0.55, 'rgba(255,77,109,0.3)');
    glow(w * 0.5, h * 0.6, w * 0.35, 'rgba(255,210,63,0.08)');
    drawStage(w, h, drift);
    drawPresenter(w, h, state.playing && !still ? voice(t) : 0);
    if (w >= NARROW_CANVAS) drawChapterChip(w, h);
    drawCaption(w, h, t, still);
    if (w >= NARROW_CANVAS) drawWatermark(w, h);
  };

  /* UI sync */
  const syncControls = () => {
    root.dataset.state = state.playing ? 'playing' : 'paused';
    root.dataset.muted = String(state.muted);
    playBtn.setAttribute('aria-label', T(state.playing ? 'Pause' : 'Play'));
    muteBtn.setAttribute('aria-label', T(state.muted ? 'Turn sound on' : 'Turn sound off'));
    bigBtn.setAttribute('aria-label', T(state.t >= VIDEO_SECONDS ? 'Watch again' : 'Play the class'));
    soundChip.hidden = !(state.soundPrompt && state.playing && state.muted);
  };

  const syncProgress = () => {
    const p = toProgress(state.t);
    if (!state.scrubbing) scrub.value = String(Math.round(p * 1000));
    scrub.style.setProperty('--p', (p * 100).toFixed(2) + '%');
    const sec = Math.floor(state.t);
    if (sec !== state.second) {
      state.second = sec;
      timeEl.textContent = fmtClock(sec);
      scrub.setAttribute('aria-valuetext', fmtClock(sec));
    }
    chapterBtns.forEach((b, j) => {
      const start = chapterTimes[j];
      const end = j + 1 < chapterTimes.length ? chapterTimes[j + 1] : VIDEO_SECONDS;
      b.style.setProperty('--cp', clamp((state.t - start) / (end - start), 0, 1).toFixed(3));
    });
    const current = indexAt(chapterTimes, state.t);
    if (current !== state.chapter) {
      state.chapter = current;
      chapterBtns.forEach((b, j) => {
        b.classList.toggle('is-current', j === current);
        if (j === current) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
    }
    if (state.started) onTime(state.t);
  };

  /* Playback loop: runs only while playing, on screen and in a visible tab. */
  const canRun = () => state.playing && state.visible && !document.hidden;
  const halt = () => { if (state.raf) cancelAnimationFrame(state.raf); state.raf = 0; state.last = 0; };
  const schedule = () => { if (!state.raf && canRun()) state.raf = requestAnimationFrame(frame); };
  function frame(now) {
    state.raf = 0;
    const dt = state.last ? Math.min((now - state.last) / 1000, 0.1) : 0;
    state.last = now;
    state.t = Math.min(VIDEO_SECONDS, state.t + dt);
    draw();
    syncProgress();
    if (state.t >= VIDEO_SECONDS) { pause(); return; }
    schedule();
  }

  function play() {
    if (state.t >= VIDEO_SECONDS) state.t = 0;
    state.playing = true;
    state.started = true;
    syncControls();
    syncAudio();
    schedule();
  }
  function pause() {
    state.playing = false;
    if (state.t >= VIDEO_SECONDS) state.soundPrompt = false;
    halt();
    syncControls();
    syncAudio();
    draw();
    syncProgress();
  }
  const toggle = () => (state.playing ? pause() : play());
  const seek = t => {
    state.t = clamp(t, 0, VIDEO_SECONDS);
    state.started = true;
    state.last = 0;
    draw();
    syncProgress();
    syncControls();
  };
  const setMuted = muted => {
    state.muted = muted;
    if (!muted) { state.soundPrompt = false; ensureAudio(); }
    syncControls();
    syncAudio();
  };
  // Like a real VSL: the first tap on a muted autoplay restarts the class with sound.
  const takeSound = () => { state.soundPrompt = false; seek(0); setMuted(false); play(); };

  bigBtn.addEventListener('click', toggle);
  playBtn.addEventListener('click', toggle);
  muteBtn.addEventListener('click', () => setMuted(!state.muted));
  soundChip.addEventListener('click', takeSound);
  screen.addEventListener('click', e => {
    if (e.target.closest('button')) return;
    if (state.soundPrompt && state.playing && state.muted) takeSound(); else toggle();
  });
  scrub.addEventListener('pointerdown', () => { state.scrubbing = true; });
  scrub.addEventListener('input', () => { state.scrubbing = true; seek(fromProgress(Number(scrub.value) / 1000)); });
  scrub.addEventListener('change', () => { state.scrubbing = false; });
  window.addEventListener('pointerup', () => { state.scrubbing = false; });
  chapterBtns.forEach((b, j) => b.addEventListener('click', () => { seek(chapterTimes[j]); play(); }));

  /* Sizing */
  const resize = () => {
    if (!ctx) return;
    const rect = screen.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    state.w = rect.width;
    state.h = rect.height;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  };
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(screen);
  else window.addEventListener('resize', resize);
  resize();

  if (hasIO) {
    new IntersectionObserver(([entry]) => {
      state.visible = entry.isIntersecting;
      if (state.visible) schedule(); else halt();
      syncAudio();
    }, { threshold: 0.15 }).observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) halt(); else schedule();
    syncAudio();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!state.raf) draw(); });

  syncControls();
  syncProgress();
  if (!prefersReduced()) { state.soundPrompt = true; play(); }
}

/* ---------- Transcript ---------- */
function initTranscript() {
  const list = document.querySelector('[data-transcript]');
  if (!list) return;
  const frag = document.createDocumentFragment();
  CAPTIONS.forEach(c => {
    const li = document.createElement('li');
    const time = document.createElement('span');
    time.className = 'transcript__time';
    time.textContent = fmtClock(c.t);
    li.append(time, document.createTextNode(' ' + T(c.text).replace(/\*/g, '')));
    frag.append(li);
  });
  list.append(frag);
}

/* ---------- Accordions ---------- */
function initAccordions() {
  document.querySelectorAll('[data-accordion]').forEach(acc => {
    const single = acc.hasAttribute('data-single');
    const items = [...acc.querySelectorAll(':scope > .acc__item')];
    const setOpen = (item, open) => {
      item.classList.toggle('is-open', open);
      const trigger = item.querySelector('[data-acc-trigger]');
      if (trigger) trigger.setAttribute('aria-expanded', String(open));
    };
    const allBtn = acc.id ? document.querySelector(`[data-acc-all="${acc.id}"]`) : null;
    const syncAll = () => {
      if (!allBtn) return;
      const allOpen = items.every(i => i.classList.contains('is-open'));
      allBtn.textContent = T(allOpen ? 'Collapse all' : 'Expand all');
      allBtn.setAttribute('aria-expanded', String(allOpen));
    };
    items.forEach(item => {
      setOpen(item, item.classList.contains('is-open'));
      const trigger = item.querySelector('[data-acc-trigger]');
      if (!trigger) return;
      trigger.addEventListener('click', () => {
        const open = !item.classList.contains('is-open');
        if (single && open) items.forEach(other => { if (other !== item) setOpen(other, false); });
        setOpen(item, open);
        syncAll();
      });
    });
    if (allBtn) {
      allBtn.addEventListener('click', () => {
        const allOpen = items.every(i => i.classList.contains('is-open'));
        items.forEach(i => setOpen(i, !allOpen));
        syncAll();
      });
      syncAll();
    }
  });
}

/* ---------- Bonus stack: one bonus at a time, counter climbs, anchor struck, price slams ---------- */
function initBonusStack() {
  const offer = document.querySelector('[data-offer]');
  if (!offer) return;
  const summary = offer.querySelector('[data-summary]');
  const list = offer.querySelector('[data-stack-list]');
  const totalEl = offer.querySelector('[data-total]');
  const replay = offer.querySelector('[data-stack-replay]');
  const bonuses = [...offer.querySelectorAll('[data-bonus]')];
  const grandTotal = bonuses.reduce((sum, b) => sum + (Number(b.dataset.value) || 0), 0);
  const timers = [];
  let tweenRaf = 0;
  let shown = grandTotal;

  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clearAll = () => { timers.splice(0).forEach(clearTimeout); cancelAnimationFrame(tweenRaf); tweenRaf = 0; };
  const setTotal = v => { shown = v; totalEl.textContent = fmtMoney(v); };
  const tween = to => {
    cancelAnimationFrame(tweenRaf);
    const from = shown;
    const t0 = performance.now();
    const step = now => {
      const k = clamp((now - t0) / COUNTER_MS, 0, 1);
      setTotal(from + (to - from) * easeOutCubic(k));
      tweenRaf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    tweenRaf = requestAnimationFrame(step);
  };
  const reset = () => {
    clearAll();
    bonuses.forEach(b => b.classList.remove('is-in'));
    summary.classList.remove('is-struck', 'is-slammed');
    setTotal(0);
  };
  const finish = () => {
    clearAll();
    bonuses.forEach(b => b.classList.add('is-in'));
    setTotal(grandTotal);
    summary.classList.add('is-struck', 'is-slammed');
  };
  const run = () => {
    if (prefersReduced() || !offer.classList.contains('is-armed')) { finish(); return; }
    reset();
    void offer.offsetWidth; // let the reset state render before replaying
    let sum = 0;
    bonuses.forEach((b, i) => later(BONUS_LEAD_MS + i * BONUS_STAGGER_MS, () => {
      b.classList.add('is-in');
      sum += Number(b.dataset.value) || 0;
      tween(sum);
    }));
    const climbed = BONUS_LEAD_MS + (bonuses.length - 1) * BONUS_STAGGER_MS + COUNTER_MS;
    later(climbed + STRIKE_DELAY_MS, () => summary.classList.add('is-struck'));
    later(climbed + STRIKE_DELAY_MS + SLAM_DELAY_MS, () => summary.classList.add('is-slammed'));
  };

  if (prefersReduced() || !hasIO) {
    if (replay) replay.hidden = true;
    return; // static, complete markup state
  }
  offer.classList.add('is-armed');
  reset();
  const io = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return;
    io.disconnect();
    run();
  }, { threshold: 0.2 });
  io.observe(list);
  if (replay) replay.addEventListener('click', run);
}

/* ---------- Guarantee seal: rotation pauses off screen ---------- */
function initSeal() {
  const seal = document.querySelector('[data-seal]');
  if (!seal || !hasIO) return;
  new IntersectionObserver(([e]) => seal.classList.toggle('is-paused', !e.isIntersecting)).observe(seal);
}

/* ---------- Reviews carousel ---------- */
function initCarousel() {
  const track = document.querySelector('[data-car-track]');
  const prev = document.querySelector('[data-car-prev]');
  const next = document.querySelector('[data-car-next]');
  if (!track || !prev || !next) return;
  const step = () => {
    const card = track.firstElementChild;
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    return card ? card.getBoundingClientRect().width + gap : track.clientWidth;
  };
  let queued = false;
  const sync = () => {
    queued = false;
    const max = track.scrollWidth - track.clientWidth - 2;
    prev.setAttribute('aria-disabled', String(track.scrollLeft <= 2));
    next.setAttribute('aria-disabled', String(track.scrollLeft >= max));
  };
  const go = dir => {
    const btn = dir < 0 ? prev : next;
    if (btn.getAttribute('aria-disabled') === 'true') return;
    track.scrollBy({ left: dir * step(), behavior: scrollBehavior() });
  };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));
  track.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(sync); } }, { passive: true });
  window.addEventListener('resize', sync);
  sync();
}

/* ---------- Mobile navigation ---------- */
function initNav() {
  const btn = document.querySelector('[data-nav-toggle]');
  const menu = document.getElementById('nav-menu');
  if (!btn || !menu) return;
  const setOpen = open => { btn.setAttribute('aria-expanded', String(open)); menu.classList.toggle('is-open', open); };
  btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', e => { if (e.target.closest('a')) setOpen(false); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && menu.classList.contains('is-open')) { setOpen(false); btn.focus(); }
  });
}

/* ---------- Sticky buy bar (phones; hidden over the hero, the order card and the final CTA) ---------- */
function initStickyBar() {
  const bar = document.querySelector('[data-sticky]');
  if (!bar) return;
  const watched = [...document.querySelectorAll('[data-sticky-watch]')];
  if (!hasIO || !watched.length) { bar.classList.add('is-shown'); return; }
  // The hero starts in view, so the bar starts hidden until the first observer callback.
  const inView = new Map(watched.map(el => [el, el.dataset.stickyWatch === 'hero']));
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => inView.set(e.target, e.isIntersecting));
    bar.classList.toggle('is-shown', ![...inView.values()].some(Boolean));
  });
  watched.forEach(el => io.observe(el));
}

/* ---------- Checkout buttons (demo only) ---------- */
function initCheckout() {
  const toast = document.querySelector('[data-toast]');
  if (!toast) return;
  let timer = 0;
  document.querySelectorAll('[data-checkout]').forEach(btn => btn.addEventListener('click', () => {
    toast.textContent = T('Demo checkout: in your project this button opens the payment page.');
    requestAnimationFrame(() => toast.classList.add('is-shown'));
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('is-shown'), TOAST_MS);
  }));
}

/* ---------- Scroll reveal ---------- */
function initReveal() {
  if (prefersReduced() || !hasIO) return;
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }), { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(el => { el.classList.add('reveal'); io.observe(el); });
}

/* ---------- Boot ---------- */
initCountdown();
initVSL(initUnlock());
initTranscript();
initAccordions();
initBonusStack();
initSeal();
initCarousel();
initNav();
initStickyBar();
initCheckout();
initReveal();
