'use strict';

(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-wave-player]';
  const PLAY_EVENT = 'waveform-player:play'; // only one player plays at a time
  const SAMPLE_COUNT = 240;        // resolution of the generated waveform, resampled to the bar count
  const SEEK_STEP = 5;             // seconds per arrow key
  const SEEK_STEP_LARGE = 30;      // seconds per Page Up / Page Down
  const RESTART_THRESHOLD = 3;     // Previous restarts the track when playback is past this many seconds
  const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
  const DEFAULT_VOLUME = 72;       // 0 to 100
  const UNMUTE_VOLUME = 40;        // restored when unmuting from zero
  const MORPH_MS = 640;            // waveform transition when the track changes
  const MORPH_STAGGER = 0.6;       // share of the morph spent sweeping from left to right
  const INTRO_FLOOR = 0.18;        // bars grow from this share of their height on first draw
  const MAX_FRAME_SECONDS = 0.1;   // clamps the simulated clock after a stalled frame

  // art: [base, glow A, glow B, glow C]. Durations are in seconds.
  // Titles and artists go through kxT(), so each one needs an entry in pt.js.
  const TRACKS = [
    { title: 'Glasshouse Signal', artist: 'Olvenne', duration: 222, seed: 1307, mark: 'rings', art: ['#0c3a31', '#1ED7A5', '#FF5470', '#9af5dc'] },
    { title: 'Night Ferry', artist: 'Kestrome', duration: 245, seed: 4421, mark: 'bars', art: ['#17123c', '#6d5cff', '#1ED7A5', '#ff9ec2'] },
    { title: 'Copper Lungs', artist: 'Marrowtide', duration: 178, seed: 9187, mark: 'arc', art: ['#3a1310', '#FF5470', '#ffb14a', '#ffe1b0'] },
    { title: 'Soft Machinery', artist: 'Olvenne', duration: 211, seed: 2210, mark: 'grid', art: ['#0e2438', '#3cb4ff', '#1ED7A5', '#e9f4ff'] },
    { title: 'Aster & Static', artist: 'Vellicoe', duration: 312, seed: 6653, mark: 'slash', art: ['#2a0e2c', '#FF5470', '#b06cff', '#1ED7A5'] },
  ];

  const ROLES = ['cover', 'title', 'artist', 'status', 'like', 'wave', 'tip', 'current', 'total', 'play', 'prev', 'next',
    'speed', 'speed-label', 'mute', 'volume', 'queue', 'queue-meta', 'queue-toggle', 'queue-toggle-label'];

  /* ---------- Helpers ---------- */
  const tr = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const reducedQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReduced = () => !!(reducedQuery && reducedQuery.matches);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const easeOutCubic = x => 1 - Math.pow(1 - x, 3);
  const numberFormat = new Intl.NumberFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US', { maximumFractionDigits: 2 });
  const formatRate = rate => `${numberFormat.format(rate)}×`;
  const formatTime = seconds => {
    const s = Math.max(0, Math.floor(seconds));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const positionText = (now, total) => tr('{current} of {total}').replace('{current}', now).replace('{total}', total);
  const isFocusVisible = el => { try { return el.matches(':focus-visible'); } catch { return true; } };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let r = Math.imul(a ^ (a >>> 15), 1 | a);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Waveform generation: song-like sections, a drifting level and a light beat ---------- */
  const waveCache = new Map();
  function waveformFor(track) {
    if (waveCache.has(track.seed)) return waveCache.get(track.seed);
    const rand = mulberry32(track.seed);
    const sections = [];
    for (let start = 0; start < 1;) {
      const length = 0.1 + rand() * 0.16;
      sections.push({ end: start + length, level: 0.42 + rand() * 0.58 });
      start += length;
    }
    sections[0].level *= 0.55; // quieter intro
    const raw = new Float32Array(SAMPLE_COUNT);
    let drift = 0.5;
    let s = 0;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const x = i / (SAMPLE_COUNT - 1);
      while (s < sections.length - 1 && x >= sections[s].end) s++;
      drift = clamp(drift + (rand() - 0.5) * 0.3, 0, 1);
      const beat = i % 4 === 0 ? 0.16 : 0;
      const fade = clamp(Math.min(x / 0.03, (1 - x) / 0.05), 0.12, 1);
      raw[i] = sections[s].level * (0.45 + 0.3 * drift + 0.25 * rand() + beat) * fade;
    }
    const out = new Float32Array(SAMPLE_COUNT);
    let peak = 0;
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      out[i] = (raw[Math.max(0, i - 1)] + raw[i] * 2 + raw[Math.min(SAMPLE_COUNT - 1, i + 1)]) / 4;
      if (out[i] > peak) peak = out[i];
    }
    for (let i = 0; i < SAMPLE_COUNT; i++) out[i] = clamp(out[i] / peak, 0.08, 1);
    waveCache.set(track.seed, out);
    return out;
  }

  /* ---------- Cover art: two gradient layers that rotate in CSS, plus a static motif ---------- */
  const range = n => Array.from({ length: n }, (_, i) => i);
  const MARKS = {
    rings: `<g fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".8">${range(4).map(i => `<circle cx="64" cy="60" r="${9 + i * 8}"/>`).join('')}</g><circle cx="64" cy="60" r="3" fill="#fff" fill-opacity=".9"/>`,
    bars: `<g fill="#fff" fill-opacity=".75">${[10, 22, 16, 30, 12, 26, 18].map((h, i) => `<rect x="${14 + i * 6}" y="${86 - h}" width="3" height="${h}" rx="1.5"/>`).join('')}</g>`,
    arc: '<path d="M18 80a32 32 0 0 1 64 0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/><circle cx="50" cy="48" r="6" fill="#fff" fill-opacity=".85"/>',
    grid: `<g fill="#fff" fill-opacity=".55">${range(25).map(i => `<circle cx="${58 + (i % 5) * 7}" cy="${14 + Math.floor(i / 5) * 7}" r=".9"/>`).join('')}</g><circle cx="28" cy="72" r="10" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>`,
    slash: `<g stroke="#fff" stroke-opacity=".38" stroke-width="1" stroke-linecap="round">${range(6).map(i => `<path d="M${10 + i * 8} 92 L${40 + i * 8} 62"/>`).join('')}</g><circle cx="74" cy="30" r="4" fill="#fff" fill-opacity=".85"/>`,
  };
  let artId = 0;
  function coverArt(track) {
    const id = `wpa${++artId}`;
    const [base, a, b, c] = track.art;
    const glow = (key, color) => `<radialGradient id="${id}${key}"><stop offset="0" stop-color="${color}"/><stop offset=".55" stop-color="${color}" stop-opacity=".55"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
    return `<svg viewBox="0 0 100 100" focusable="false" aria-hidden="true"><defs><linearGradient id="${id}bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${base}"/><stop offset="1" stop-color="#090909"/></linearGradient>${glow('a', a)}${glow('b', b)}${glow('c', c)}</defs>`
      + `<rect width="100" height="100" fill="url(#${id}bg)"/>`
      + `<g class="wp-art__spin wp-art__spin--a"><circle cx="26" cy="30" r="48" fill="url(#${id}a)"/><circle cx="82" cy="76" r="34" fill="url(#${id}c)" opacity=".7"/></g>`
      + `<g class="wp-art__spin wp-art__spin--b"><ellipse cx="74" cy="24" rx="42" ry="30" fill="url(#${id}b)"/><circle cx="18" cy="84" r="28" fill="url(#${id}b)" opacity=".55"/></g>`
      + `${MARKS[track.mark] || ''}</svg>`;
  }

  /* ---------- Player ---------- */
  class WaveformPlayer {
    constructor(root) {
      this.root = root;
      this.index = clamp(parseInt(root.dataset.track, 10) || 0, 0, TRACKS.length - 1);
      this.position = 0;
      this.rate = 1;
      this.volume = DEFAULT_VOLUME;
      this.muted = false;
      this.playing = false;
      this.scrubbing = false;
      this.visible = true;
      this.keyFocus = false;
      this.hoverX = null;
      this.liked = new Set();
      this.raf = 0;
      this.lastFrame = 0;
      this.shownSecond = -1;
      this.morphStart = 0;
      this.size = { w: 0, h: 0 };
      this.paint = null;
      this.display = new Float32Array(SAMPLE_COUNT);
      this.from = new Float32Array(SAMPLE_COUNT);
      this.target = null;
      this.queueItems = [];
      this.ctrl = new AbortController();
      this.frame = this.frame.bind(this);

      this.el = {};
      for (const name of ROLES) this.el[name] = root.querySelector(`[data-role="${name}"]`);
      this.canvas = this.el.wave ? this.el.wave.querySelector('canvas') : null;
      this.ctx = this.canvas && typeof this.canvas.getContext === 'function' ? this.canvas.getContext('2d') : null;

      this.buildQueue();
      this.bindControls();
      this.bindWave();
      this.loadTrack(this.index, { position: parseFloat(root.dataset.position) || 0, intro: true });
      this.observe(); // after loadTrack, so the first measured draw already has a track and a position
      this.renderPlayState();
      this.renderVolume();
      this.renderRate();
      if (this.el['queue-toggle']) this.setQueueOpen(false);
    }

    get track() { return TRACKS[this.index]; }

    /* ----- Track and transport ----- */
    loadTrack(index, { position = 0, intro = false } = {}) {
      this.index = (index + TRACKS.length) % TRACKS.length;
      const track = this.track;
      this.position = clamp(position, 0, track.duration);
      this.target = waveformFor(track);
      if (prefersReduced()) {
        this.display.set(this.target);
        this.morphStart = 0;
      } else {
        if (intro) for (let i = 0; i < SAMPLE_COUNT; i++) this.display[i] = this.target[i] * INTRO_FLOOR;
        this.from.set(this.display);
        this.morphStart = performance.now();
      }

      const { el, root } = this;
      if (el.title) el.title.textContent = tr(track.title);
      if (el.artist) el.artist.textContent = tr(track.artist);
      if (el.total) el.total.textContent = formatTime(track.duration);
      if (el.cover) {
        el.cover.innerHTML = coverArt(track);
        if (!intro) {
          el.cover.classList.remove('is-swapping');
          void el.cover.offsetWidth; // restart the swap animation
          el.cover.classList.add('is-swapping');
        }
      }
      root.style.setProperty('--wp-c1', track.art[1]);
      root.style.setProperty('--wp-c2', track.art[2]);
      if (el.wave) el.wave.setAttribute('aria-valuemax', String(track.duration));
      if (el.like) el.like.setAttribute('aria-pressed', String(this.liked.has(this.index)));
      this.queueItems.forEach((item, i) => {
        if (i === this.index) item.setAttribute('aria-current', 'true');
        else item.removeAttribute('aria-current');
      });
      this.shownSecond = -1;
      this.renderTime();
      this.requestFrame();
    }

    play() {
      if (this.playing) return;
      if (this.position >= this.track.duration) this.seek(0);
      this.playing = true;
      document.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: this }));
      this.renderPlayState();
    }

    pause() {
      if (!this.playing) return;
      this.playing = false;
      this.renderPlayState();
    }

    toggle() { if (this.playing) this.pause(); else this.play(); }

    seek(seconds) {
      this.position = clamp(seconds, 0, this.track.duration);
      this.renderTime();
      this.requestFrame();
    }

    /* ----- Rendering of state ----- */
    renderPlayState() {
      const { el, playing } = this;
      this.root.classList.toggle('is-playing', playing);
      if (el.play) el.play.setAttribute('aria-label', tr(playing ? 'Pause' : 'Play'));
      if (el.status) el.status.textContent = tr(playing ? 'Now playing' : 'Paused');
      this.syncTicking();
    }

    renderTime() {
      const second = Math.floor(this.position);
      if (second === this.shownSecond) return;
      this.shownSecond = second;
      const now = formatTime(this.position);
      if (this.el.current) this.el.current.textContent = now;
      if (this.el.wave) {
        this.el.wave.setAttribute('aria-valuenow', String(second));
        this.el.wave.setAttribute('aria-valuetext', positionText(now, formatTime(this.track.duration)));
      }
    }

    renderRate() {
      if (this.el['speed-label']) this.el['speed-label'].textContent = formatRate(this.rate);
      if (this.el.speed) this.el.speed.classList.toggle('is-changed', this.rate !== 1);
    }

    renderVolume() {
      const level = this.muted ? 0 : this.volume;
      const { volume, mute } = this.el;
      if (volume) {
        volume.value = String(level);
        volume.style.setProperty('--fill', `${level}%`);
        volume.setAttribute('aria-valuetext', `${level}%`);
      }
      if (mute) mute.setAttribute('aria-label', tr(level === 0 ? 'Unmute' : 'Mute'));
      this.root.dataset.volume = level === 0 ? '0' : level < 50 ? '1' : '2';
    }

    setQueueOpen(open) {
      const toggle = this.el['queue-toggle'];
      this.root.classList.toggle('is-queue-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      if (this.el['queue-toggle-label']) this.el['queue-toggle-label'].textContent = tr(open ? 'Hide queue' : 'Show queue');
    }

    buildQueue() {
      const list = this.el.queue;
      if (!list) return;
      list.textContent = '';
      this.queueItems = TRACKS.map((track, i) => {
        const li = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'wp-q__item';
        button.innerHTML = `<span class="wp-q__lead" aria-hidden="true"><span class="wp-q__num">${i + 1}</span><span class="wp-eq"><i></i><i></i><i></i></span></span>`
          + `<span class="wp-q__art" aria-hidden="true">${coverArt(track)}</span>`
          + '<span class="wp-q__text"><span class="wp-q__title"></span><span class="wp-q__artist"></span></span><span class="wp-q__dur"></span>';
        button.querySelector('.wp-q__title').textContent = tr(track.title);
        button.querySelector('.wp-q__artist').textContent = tr(track.artist);
        button.querySelector('.wp-q__dur').textContent = formatTime(track.duration);
        button.addEventListener('click', () => {
          if (i === this.index) { this.toggle(); return; }
          this.loadTrack(i);
          this.play();
        }, { signal: this.ctrl.signal });
        li.append(button);
        list.append(li);
        return button;
      });
      if (this.el['queue-meta']) {
        const minutes = Math.round(TRACKS.reduce((sum, t) => sum + t.duration, 0) / 60);
        this.el['queue-meta'].textContent = tr('{count} tracks · {minutes} min')
          .replace('{count}', String(TRACKS.length)).replace('{minutes}', String(minutes));
      }
    }

    /* ----- Events ----- */
    bindControls() {
      const { el } = this;
      const signal = this.ctrl.signal;
      const on = (node, type, fn) => { if (node) node.addEventListener(type, fn, { signal }); };

      on(el.play, 'click', () => this.toggle());
      on(el.prev, 'click', () => {
        if (this.position > RESTART_THRESHOLD) this.seek(0);
        else this.loadTrack(this.index - 1);
      });
      on(el.next, 'click', () => this.loadTrack(this.index + 1));
      on(el.like, 'click', () => {
        const liked = !this.liked.has(this.index);
        if (liked) this.liked.add(this.index); else this.liked.delete(this.index);
        el.like.setAttribute('aria-pressed', String(liked));
        // Without animations animationend never fires, so the pop class is only added when it can play.
        el.like.classList.toggle('is-popping', liked && !prefersReduced());
      });
      on(el.like, 'animationend', () => el.like.classList.remove('is-popping'));
      on(el.speed, 'click', () => {
        this.rate = SPEEDS[(SPEEDS.indexOf(this.rate) + 1) % SPEEDS.length];
        this.renderRate();
      });
      on(el.mute, 'click', () => {
        if (this.muted || this.volume === 0) {
          this.muted = false;
          if (this.volume === 0) this.volume = UNMUTE_VOLUME;
        } else {
          this.muted = true;
        }
        this.renderVolume();
      });
      on(el.volume, 'input', () => {
        this.volume = Number(el.volume.value);
        this.muted = false;
        this.renderVolume();
      });
      on(el['queue-toggle'], 'click', () => this.setQueueOpen(!this.root.classList.contains('is-queue-open')));
      on(document, PLAY_EVENT, e => { if (e.detail !== this) this.pause(); });
      on(document, 'visibilitychange', () => this.syncTicking());
      if (reducedQuery && typeof reducedQuery.addEventListener === 'function') {
        reducedQuery.addEventListener('change', () => this.requestFrame(), { signal });
      }
    }

    bindWave() {
      const wave = this.el.wave;
      if (!wave) return;
      const signal = this.ctrl.signal;
      const xFrom = e => clamp(e.clientX - wave.getBoundingClientRect().left, 0, this.size.w || wave.clientWidth);
      const jumps = { ArrowRight: SEEK_STEP, ArrowUp: SEEK_STEP, ArrowLeft: -SEEK_STEP, ArrowDown: -SEEK_STEP, PageUp: SEEK_STEP_LARGE, PageDown: -SEEK_STEP_LARGE };

      wave.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        this.scrubbing = true;
        if (typeof wave.setPointerCapture === 'function') wave.setPointerCapture(e.pointerId);
        this.root.classList.add('is-scrubbing');
        this.scrubTo(xFrom(e));
      }, { signal });
      wave.addEventListener('pointermove', e => {
        if (this.scrubbing) this.scrubTo(xFrom(e));
        else if (e.pointerType === 'mouse') { this.hoverX = xFrom(e); this.requestFrame(); }
      }, { signal });
      const endScrub = e => {
        if (!this.scrubbing) return;
        this.scrubbing = false;
        this.root.classList.remove('is-scrubbing');
        if (typeof wave.hasPointerCapture === 'function' && wave.hasPointerCapture(e.pointerId)) wave.releasePointerCapture(e.pointerId);
        if (e.pointerType !== 'mouse') this.hoverX = null;
        this.requestFrame();
      };
      wave.addEventListener('pointerup', endScrub, { signal });
      wave.addEventListener('pointercancel', endScrub, { signal });
      wave.addEventListener('pointerleave', () => {
        if (this.scrubbing) return;
        this.hoverX = null;
        this.requestFrame();
      }, { signal });

      wave.addEventListener('keydown', e => {
        let target;
        if (Object.prototype.hasOwnProperty.call(jumps, e.key)) target = this.position + jumps[e.key];
        else if (e.key === 'Home') target = 0;
        else if (e.key === 'End') target = this.track.duration;
        else if (e.key === ' ' || e.key === 'Spacebar') { e.preventDefault(); this.toggle(); return; }
        else return;
        e.preventDefault();
        this.keyFocus = true;
        this.seek(target);
      }, { signal });
      wave.addEventListener('focus', () => { this.keyFocus = isFocusVisible(wave); this.requestFrame(); }, { signal });
      wave.addEventListener('blur', () => { this.keyFocus = false; this.requestFrame(); }, { signal });
    }

    scrubTo(x) {
      this.hoverX = x;
      this.seek((x / (this.size.w || 1)) * this.track.duration);
    }

    observe() {
      if ('IntersectionObserver' in window) {
        this.io = new IntersectionObserver(entries => {
          for (const entry of entries) this.visible = entry.isIntersecting;
          this.syncTicking();
          if (this.visible) this.requestFrame();
        });
        this.io.observe(this.root);
      }
      if (!this.ctx) return;
      if ('ResizeObserver' in window) {
        this.ro = new ResizeObserver(() => this.measure());
        this.ro.observe(this.el.wave);
      } else {
        window.addEventListener('resize', () => this.measure(), { signal: this.ctrl.signal });
      }
      this.measure();
    }

    /* ----- Clock and loop ----- */
    syncTicking() {
      const ticking = this.playing && this.visible && !document.hidden;
      this.root.classList.toggle('is-ticking', ticking);
      if (ticking) this.requestFrame();
    }

    requestFrame() {
      if (!this.raf) this.raf = requestAnimationFrame(this.frame);
    }

    shouldContinue() {
      return this.visible && !document.hidden && (this.playing || this.morphStart > 0);
    }

    frame(now) {
      this.raf = 0;
      const dt = this.lastFrame ? Math.min((now - this.lastFrame) / 1000, MAX_FRAME_SECONDS) : 0;
      this.lastFrame = now;
      if (this.playing && !this.scrubbing && this.visible && !document.hidden) {
        this.position += dt * this.rate;
        if (this.position >= this.track.duration) this.loadTrack(this.index + 1); // keeps playing
      }
      this.stepMorph(now);
      this.draw();
      this.renderTime();
      if (!this.raf && this.shouldContinue()) this.raf = requestAnimationFrame(this.frame);
      else if (!this.raf) this.lastFrame = 0;
    }

    stepMorph(now) {
      if (!this.morphStart) return;
      const p = (now - this.morphStart) / MORPH_MS;
      if (p >= 1 || prefersReduced()) {
        this.display.set(this.target);
        this.morphStart = 0;
        return;
      }
      for (let i = 0; i < SAMPLE_COUNT; i++) {
        const local = clamp(p * (1 + MORPH_STAGGER) - (i / SAMPLE_COUNT) * MORPH_STAGGER, 0, 1);
        this.display[i] = this.from[i] + (this.target[i] - this.from[i]) * easeOutCubic(local);
      }
    }

    /* ----- Canvas ----- */
    measure() {
      const { canvas, ctx, el } = this;
      const w = el.wave.clientWidth;
      const h = el.wave.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.size = { w, h };

      const cs = getComputedStyle(el.wave);
      const read = (name, fallback) => cs.getPropertyValue(name).trim() || fallback;
      const num = (name, fallback) => { const v = parseFloat(read(name, '')); return Number.isFinite(v) ? v : fallback; };
      const played = read('--wp-wave-played', '#1ED7A5');
      const edge = read('--wp-wave-played-edge', played);
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, edge);
      gradient.addColorStop(0.5, played);
      gradient.addColorStop(1, edge);
      this.paint = {
        bar: Math.max(1, num('--wp-bar', 3)),
        gap: Math.max(0, num('--wp-gap', 2)),
        idle: read('--wp-wave-idle', '#666'),
        hover: read('--wp-wave-hover', 'rgba(220,255,244,.42)'),
        head: read('--wp-playhead', '#F5F5F5'),
        played: gradient,
      };
      this.draw();
    }

    draw() {
      const { ctx, paint } = this;
      const { w, h } = this.size;
      if (!ctx || !paint || !w) return;
      ctx.clearRect(0, 0, w, h);
      const bars = Math.max(1, Math.floor((w + paint.gap) / (paint.bar + paint.gap)));
      const step = (w + paint.gap) / bars;
      const per = SAMPLE_COUNT / bars;
      const path = new Path2D();
      const rounded = typeof path.roundRect === 'function';
      for (let i = 0; i < bars; i++) {
        const a = Math.floor(i * per);
        const b = Math.max(a + 1, Math.floor((i + 1) * per));
        let peak = 0;
        let sum = 0;
        for (let j = a; j < b; j++) { const v = this.display[j]; sum += v; if (v > peak) peak = v; }
        const value = peak * 0.6 + (sum / (b - a)) * 0.4;
        const bh = Math.max(paint.bar, value * h);
        const x = i * step;
        const y = (h - bh) / 2;
        if (rounded) path.roundRect(x, y, paint.bar, bh, paint.bar / 2);
        else path.rect(x, y, paint.bar, bh);
      }
      ctx.fillStyle = paint.idle;
      ctx.fill(path);
      const px = (this.position / this.track.duration) * w;
      this.fillRange(path, 0, px, paint.played);
      if (this.hoverX != null && !this.scrubbing) {
        this.fillRange(path, Math.min(px, this.hoverX), Math.max(px, this.hoverX), paint.hover);
      }
      ctx.fillStyle = paint.head;
      ctx.fillRect(clamp(px - 1, 0, w - 2), 0, 2, h);
      this.placeTip(px);
    }

    fillRange(path, x0, x1, fill) {
      if (x1 - x0 < 0.5) return;
      const { ctx } = this;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, 0, x1 - x0, this.size.h);
      ctx.clip();
      ctx.fillStyle = fill;
      ctx.fill(path);
      ctx.restore();
    }

    // Shows the time under the pointer, or at the playhead while the slider has keyboard focus.
    placeTip(px) {
      const { tip, wave } = this.el;
      if (!tip) return;
      const x = this.hoverX != null ? this.hoverX : (this.keyFocus ? px : null);
      wave.classList.toggle('is-tipped', x != null);
      if (x == null) return;
      const seconds = this.hoverX != null ? (x / this.size.w) * this.track.duration : this.position;
      const label = formatTime(seconds);
      if (tip.textContent !== label) tip.textContent = label;
      const half = tip.offsetWidth / 2;
      tip.style.setProperty('--x', `${clamp(x, half, Math.max(half, this.size.w - half))}px`);
    }

    destroy() {
      this.ctrl.abort();
      if (this.io) this.io.disconnect();
      if (this.ro) this.ro.disconnect();
      if (this.raf) cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.root.classList.remove('is-playing', 'is-ticking', 'is-scrubbing', 'is-queue-open');
      delete this.root.waveformPlayer;
    }
  }

  // Each root keeps its instance, so a host app can call root.waveformPlayer.destroy() on teardown.
  document.querySelectorAll(SELECTOR).forEach(root => {
    if (!root.waveformPlayer) root.waveformPlayer = new WaveformPlayer(root);
  });
})();
