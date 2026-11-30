'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-bento]';
  const PROMPT_START_MS = 250;
  const TYPE_MS = 26;                 // per character of the prompt
  const TYPE_TO_GENERATE_MS = 320;
  const GENERATE_MS = 1800;           // skeleton shimmer before the wireframe resolves
  const RESOLVE_STAGGER_MS = 90;      // written to --wf-stagger: delay between blocks resolving
  const RESOLVE_SETTLE_MS = 650;      // longest block transition in the stylesheet
  const VOICE_MS = 5200;
  const VOICE_BAR_PX = 3;
  const VOICE_GAP_PX = 3;
  const VOICE_WORD_BUMPS = 11;        // loudness bumps across the clip
  const VOICE_MUTED = '#D8D4EA';
  const FLIP_INTERVAL_MS = 1500;
  const FLIP_SETTLE_MS = 800;         // at least the .75s flip transition in the stylesheet
  const SCAN_MS = 1600;
  const SCAN_TAIL_MS = 450;
  const SWATCH_COUNT = 5;
  const MERGE_DISTANCE = 46;          // RGB distance under which two color buckets merge
  const SAMPLE_TARGET = 12000;        // pixels sampled per extraction
  const MARK_INSET = 0.07;            // keeps the sample markers inside the rounded image edge
  const COUNT_MS = 1400;
  const ACCENT_REPAINT_MS = 760;      // covers --accent-ms so the canvas follows the CSS transition
  const SWEEP_MS_PER_PX = 0.6;
  const COPY_RESET_MS = 1400;
  const MAX_DPR = 2;
  const FRAME_CAP_MS = 64;
  const FALLBACK_ACCENT = '#5B3DF5';

  /* ---------- Content data ---------- */
  const TRANSLATIONS = [
    { code: 'ES', lang: 'es', text: 'Haz crecer tu tienda con plantas que a todos les encantan.' },
    { code: 'DE', lang: 'de', text: 'Lass deinen Shop mit Pflanzen wachsen, die alle lieben.' },
    { code: 'JA', lang: 'ja', text: 'みんなに愛される植物で、お店を育てよう。' },
  ];

  const SCENES = [
    {
      name: 'Dusk coast',
      draw(c, w, h) {
        vGradient(c, 0, 0, w, h * 0.62, ['#FF6B5E', '#FFA066', '#FFD9A0']);
        c.fillStyle = '#FFF3D6'; ellipse(c, w * 0.66, h * 0.5, w * 0.1, w * 0.1);
        c.fillStyle = '#7A4CDB';
        poly(c, w, h, [[0, .5], [.12, .42], [.26, .5], [.4, .4], [.55, .52], [.72, .47], [.86, .38], [1, .48], [1, .62], [0, .62]]);
        vGradient(c, 0, h * 0.6, w, h * 0.4, ['#3F63E0', '#1A2466']);
        c.fillStyle = '#FFC98A';
        for (let i = 0; i < 6; i++) {
          const half = w * (0.08 - i * 0.011);
          c.fillRect(w * 0.66 - half, h * (0.64 + i * 0.055), half * 2, h * 0.014);
        }
        c.fillStyle = '#1C1342';
        poly(c, w, h, [[0, .78], [.14, .72], [.3, .82], [.42, 1], [0, 1]]);
      },
    },
    {
      name: 'Citrus market',
      draw(c, w, h) {
        c.fillStyle = '#FFF1C7'; c.fillRect(0, 0, w, h);
        c.fillStyle = '#E8774A'; c.fillRect(0, h * 0.7, w, h * 0.3);
        c.fillStyle = '#1F9D66';
        ellipse(c, w * 0.44, h * 0.2, w * 0.11, w * 0.045, -0.5);
        ellipse(c, w * 0.55, h * 0.24, w * 0.09, w * 0.038, 0.6);
        c.fillStyle = '#FF8C1A'; ellipse(c, w * 0.38, h * 0.52, w * 0.2, w * 0.2);
        c.fillStyle = '#FFB061'; ellipse(c, w * 0.31, h * 0.42, w * 0.05, w * 0.05);
        c.fillStyle = '#FFD43B'; ellipse(c, w * 0.74, h * 0.6, w * 0.15, w * 0.1, -0.3);
        c.fillStyle = '#8BD346'; ellipse(c, w * 0.62, h * 0.86, w * 0.085, w * 0.085);
        c.fillStyle = '#D6F5A0'; ellipse(c, w * 0.62, h * 0.86, w * 0.062, w * 0.062);
      },
    },
    {
      name: 'Glacier lake',
      draw(c, w, h) {
        vGradient(c, 0, 0, w, h * 0.62, ['#9FDCFF', '#E8F7FF']);
        c.fillStyle = '#8AA8D8';
        poly(c, w, h, [[0, .55], [.18, .22], [.34, .48], [.5, .16], [.7, .5], [.84, .3], [1, .5], [1, .64], [0, .64]]);
        c.fillStyle = '#F4FAFF';
        poly(c, w, h, [[.136, .3], [.18, .22], [.229, .3], [.2, .28], [.165, .31]]);
        poly(c, w, h, [[.45, .26], [.5, .16], [.559, .26], [.52, .24], [.48, .27]]);
        poly(c, w, h, [[.798, .36], [.84, .3], [.888, .36], [.85, .345]]);
        c.fillStyle = '#4C6DAA';
        poly(c, w, h, [[0, .62], [.2, .46], [.38, .6], [.6, .44], [.82, .6], [1, .5], [1, .66], [0, .66]]);
        vGradient(c, 0, h * 0.64, w, h * 0.36, ['#00B7D8', '#075F79']);
        c.fillStyle = '#14384A';
        for (let i = 0; i < 9; i++) {
          const half = w * (0.03 + (i % 3) * 0.01);
          tri(c, w * (0.04 + i * 0.115), h * 0.67, half, half * 2.6);
        }
      },
    },
  ];

  /* ---------- Helpers ---------- */
  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const numberFormat = new Intl.NumberFormat(window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US');
  const clamp01 = v => Math.min(1, Math.max(0, v));
  const inset = v => Math.min(1 - MARK_INSET, Math.max(MARK_INSET, v));
  const easeOut = x => 1 - Math.pow(1 - x, 3);
  const dpr = () => Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const formatTime = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const toHex = rgb => '#' + rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let z = a;
      z = Math.imul(z ^ (z >>> 15), z | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
    };
  }

  function vGradient(c, x, y, w, h, stops) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  }
  function poly(c, w, h, points) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x * w, y * h) : c.moveTo(x * w, y * h)));
    c.closePath();
    c.fill();
  }
  function ellipse(c, x, y, rx, ry, rotation = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    c.fill();
  }
  function tri(c, x, base, half, height) {
    c.beginPath();
    c.moveTo(x - half, base);
    c.lineTo(x, base - height);
    c.lineTo(x + half, base);
    c.closePath();
    c.fill();
  }
  function bar(c, x, y, w, h) {
    c.beginPath();
    if (typeof c.roundRect === 'function') c.roundRect(x, y, w, h, w / 2);
    else c.rect(x, y, w, h);
    c.fill();
  }

  // Loudness of the recorded clip at position x (0..1): word-shaped bumps with pauses between them.
  function voiceLevel(x) {
    const f = (x * VOICE_WORD_BUMPS) % 1;
    const envelope = Math.pow(Math.sin(Math.PI * f), 0.7);
    const grain = 0.35 + 0.65 * hash(Math.floor(x * 160));
    const sway = 0.65 + 0.35 * Math.sin(x * 17.3);
    return 0.08 + 0.92 * envelope * grain * sway;
  }

  // Buckets sampled pixels by 4 bits per channel, merges near buckets, returns the largest clusters.
  function extractPalette(ctx, width, height) {
    const { data } = ctx.getImageData(0, 0, width, height);
    const step = Math.max(1, Math.round(Math.sqrt((width * height) / SAMPLE_TARGET)));
    const rand = mulberry32(width * 31 + height);
    const buckets = new Map();
    let total = 0;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const o = (y * width + x) * 4;
        if (data[o + 3] < 200) continue;
        const r = data[o], g = data[o + 1], b = data[o + 2];
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let bucket = buckets.get(key);
        if (!bucket) { bucket = { n: 0, r: 0, g: 0, b: 0, x: 0, y: 0 }; buckets.set(key, bucket); }
        bucket.n++; bucket.r += r; bucket.g += g; bucket.b += b;
        // Reservoir sampling keeps one random member pixel, which usually sits inside the region.
        if (rand() * bucket.n < 1) { bucket.x = x / width; bucket.y = y / height; }
        total++;
      }
    }
    const clusters = [];
    for (const bucket of [...buckets.values()].sort((a, b) => b.n - a.n)) {
      const rgb = [bucket.r / bucket.n, bucket.g / bucket.n, bucket.b / bucket.n];
      const near = clusters.find(c => Math.hypot(c.rgb[0] - rgb[0], c.rgb[1] - rgb[1], c.rgb[2] - rgb[2]) < MERGE_DISTANCE);
      if (near) {
        const n = near.n + bucket.n;
        near.rgb = near.rgb.map((v, i) => (v * near.n + rgb[i] * bucket.n) / n);
        near.n = n;
      } else {
        clusters.push({ rgb, n: bucket.n, x: bucket.x, y: bucket.y });
      }
    }
    return clusters
      .sort((a, b) => b.n - a.n)
      .slice(0, SWATCH_COUNT)
      .map(c => ({ hex: toHex(c.rgb), share: c.n / (total || 1), x: c.x, y: c.y }));
  }

  /* ---------- Mount ---------- */
  // Every tile opens in its finished state; play buttons run the timelines.
  // Returns a teardown function that removes listeners, observers, frames and timers.
  function mountBento(root) {
    const ac = new AbortController();
    const on = (el, type, fn) => el.addEventListener(type, fn, { signal: ac.signal });
    const reduceMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    let reduced = !!(reduceMQ && reduceMQ.matches);

    root.style.setProperty('--wf-stagger', `${RESOLVE_STAGGER_MS}ms`);
    const readAccent = () => getComputedStyle(root).getPropertyValue('--accent').trim() || FALLBACK_ACCENT;

    /* Timeline engine: one rAF ticker advances every running demo that is on screen. */
    const demos = [];
    const byTile = new Map();
    const runs = new Set();
    let raf = 0;
    let last = 0;

    const anyVisibleRun = () => [...runs].some(run => run.demo.visible);
    function tick(now) {
      raf = 0;
      const dt = Math.min(now - last, FRAME_CAP_MS);
      last = now;
      for (const run of [...runs]) {
        if (!run.demo.visible) continue;
        run.t += dt;
        advance(run);
      }
      if (!document.hidden && anyVisibleRun()) raf = requestAnimationFrame(tick);
    }
    function wake() {
      if (raf || document.hidden || !anyVisibleRun()) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function advance(run) {
      while (run.i < run.steps.length && run.steps[run.i][0] <= run.t) run.steps[run.i++][1]();
      if (run.frame) run.frame(run.t);
      if (run.t >= run.end) finish(run.demo);
    }
    function finish(demo) {
      if (!demo.run) return;
      runs.delete(demo.run);
      demo.run = null;
      if (demo.button) demo.button.classList.remove('is-running');
    }
    function play(demo) {
      finish(demo);
      if (reduced) { demo.settle(); return; }
      if (demo.reset) demo.reset();
      const timeline = demo.timeline();
      const run = { demo, t: 0, i: 0, steps: timeline.steps.sort((a, b) => a[0] - b[0]), frame: timeline.frame, end: timeline.end };
      demo.run = run;
      runs.add(run);
      if (demo.button) demo.button.classList.add('is-running');
      advance(run);
      wake();
    }

    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver(entries => {
        for (const entry of entries) {
          const demo = byTile.get(entry.target);
          if (!demo) continue;
          demo.visible = entry.isIntersecting;
          entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
        }
        wake();
      })
      : null;

    const sizeHandlers = new Map();
    const ro = 'ResizeObserver' in window
      ? new ResizeObserver(entries => { for (const entry of entries) { const fn = sizeHandlers.get(entry.target); if (fn) fn(); } })
      : null;
    function observeSize(el, fn) {
      if (ro) { sizeHandlers.set(el, fn); ro.observe(el); }
      else { on(window, 'resize', fn); requestAnimationFrame(fn); }
    }

    function register(name, factory) {
      const tile = root.querySelector(`[data-demo="${name}"]`);
      if (!tile) return null;
      const demo = Object.assign({ tile, visible: !io, run: null, button: tile.querySelector('[data-play]') }, factory(tile));
      demos.push(demo);
      byTile.set(tile, demo);
      if (demo.init) demo.init();
      if (demo.button) on(demo.button, 'click', () => play(demo));
      if (io) io.observe(tile);
      return demo;
    }

    /* ---------- Prompt to wireframe ---------- */
    register('wire', tile => {
      const promptBox = tile.querySelector('.prompt');
      const promptEl = tile.querySelector('[data-prompt]');
      const pill = tile.querySelector('[data-gen-pill]');
      const art = tile.querySelector('[data-art]');
      const label = tile.querySelector('[data-art-label]');
      const pct = tile.querySelector('[data-art-pct]');
      const blockCount = art.querySelectorAll('.wf-b').length;
      const fullPrompt = t(promptEl.textContent.trim());
      let shownChars = fullPrompt.length;
      let shownPct = 100;

      const setPrompt = n => { if (n === shownChars) return; shownChars = n; promptEl.textContent = fullPrompt.slice(0, n); };
      const setPct = v => { if (v === shownPct) return; shownPct = v; pct.textContent = v == null ? '' : `${v}%`; };
      const setLabel = text => { const next = t(text); if (label.textContent !== next) label.textContent = next; };
      const generating = () => { art.dataset.state = 'generating'; pill.classList.add('is-busy'); setLabel('Generating layout'); setPct(0); };
      const done = () => { art.dataset.state = 'done'; pill.classList.remove('is-busy'); setLabel('Layout ready'); setPct(100); };

      return {
        reset() {
          setPrompt(0);
          art.dataset.state = 'idle';
          pill.classList.remove('is-busy');
          setLabel('Waiting for prompt');
          setPct(null);
        },
        timeline() {
          const typeEnd = PROMPT_START_MS + fullPrompt.length * TYPE_MS;
          const generateAt = typeEnd + TYPE_TO_GENERATE_MS;
          const doneAt = generateAt + GENERATE_MS;
          return {
            steps: [
              [0, () => promptBox.classList.add('is-typing')],
              [typeEnd, () => { promptBox.classList.remove('is-typing'); setPrompt(fullPrompt.length); }],
              [generateAt, generating],
              [doneAt, done],
            ],
            frame(now) {
              if (now < typeEnd) setPrompt(Math.max(0, Math.min(fullPrompt.length, Math.floor((now - PROMPT_START_MS) / TYPE_MS))));
              if (now >= generateAt && now < doneAt) setPct(Math.floor(easeOut((now - generateAt) / GENERATE_MS) * 99));
            },
            end: doneAt + blockCount * RESOLVE_STAGGER_MS + RESOLVE_SETTLE_MS,
          };
        },
        settle() { promptBox.classList.remove('is-typing'); setPrompt(fullPrompt.length); done(); },
      };
    });

    /* ---------- Voice to brief ---------- */
    const voice = register('voice', tile => {
      const canvas = tile.querySelector('[data-wave]');
      const ctx = canvas.getContext('2d');
      const timeEl = tile.querySelector('[data-voice-time]');
      const transcript = tile.querySelector('[data-transcript]');
      const result = tile.querySelector('[data-voice-result]');
      const words = t(transcript.textContent.trim()).split(/\s+/);
      const totalLabel = formatTime(VOICE_MS);
      transcript.textContent = '';
      const spans = words.map(word => {
        const span = document.createElement('span');
        span.className = 'w is-on';
        span.textContent = word;
        transcript.append(span, ' ');
        return span;
      });
      let box = { w: 0, h: 0, d: 1 };
      let progress = 1;
      let live = false;
      let clock = 0;
      let shownWords = words.length;
      let shownSecond = -1;

      function draw() {
        const { w, h, d } = box;
        if (!w) return;
        ctx.setTransform(d, 0, 0, d, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const accent = readAccent();
        const pitch = VOICE_BAR_PX + VOICE_GAP_PX;
        const count = Math.max(2, Math.floor((w + VOICE_GAP_PX) / pitch));
        const left = (w - (count * pitch - VOICE_GAP_PX)) / 2;
        for (let i = 0; i < count; i++) {
          const x = i / (count - 1);
          let level = voiceLevel(x);
          if (live) {
            const near = Math.max(0, 1 - Math.abs(x - progress) / 0.05);
            level = Math.min(1, level * (1 + near * (0.3 + 0.3 * Math.sin(clock / 60 + i))));
          }
          const height = Math.max(VOICE_BAR_PX, level * h);
          ctx.fillStyle = x <= progress ? accent : VOICE_MUTED;
          bar(ctx, left + i * pitch, (h - height) / 2, VOICE_BAR_PX, height);
        }
      }
      function showWords(n) {
        if (n === shownWords) return;
        shownWords = n;
        spans.forEach((span, i) => span.classList.toggle('is-on', i < n));
      }
      function showTime(ms) {
        const second = Math.floor(ms / 1000);
        if (second === shownSecond) return;
        shownSecond = second;
        timeEl.textContent = formatTime(ms);
      }
      function complete() {
        live = false;
        progress = 1;
        showWords(words.length);
        result.classList.add('is-on');
        shownSecond = -1;
        timeEl.textContent = totalLabel;
        draw();
      }

      observeSize(canvas, () => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width) return;
        const d = dpr();
        canvas.width = Math.max(1, Math.round(rect.width * d));
        canvas.height = Math.max(1, Math.round(rect.height * d));
        box = { w: rect.width, h: rect.height, d };
        draw();
      });

      return {
        redraw: draw,
        reset() {
          live = false;
          progress = 0;
          showWords(0);
          result.classList.remove('is-on');
          shownSecond = -1;
          showTime(0);
          draw();
        },
        timeline() {
          return {
            steps: [[0, () => { live = true; }], [VOICE_MS, complete]],
            frame(now) {
              if (!live) return;
              clock = now;
              progress = clamp01(now / VOICE_MS);
              showWords(Math.floor(progress * words.length));
              showTime(now);
              draw();
            },
            end: VOICE_MS + 200,
          };
        },
        settle: complete,
      };
    });

    /* ---------- Translation flip ---------- */
    register('trans', tile => {
      const card = tile.querySelector('[data-flip-card]');
      const faces = [...card.querySelectorAll('.flip__face')];
      const items = [...tile.querySelectorAll('[data-lang-item]')];
      const delta = tile.querySelector('[data-delta]');
      const sourceEl = faces[0].querySelector('[data-text]');
      const source = { code: t('EN'), lang: window.KX_LANG === 'pt' ? 'pt-BR' : 'en', text: t(sourceEl.textContent.trim()) };
      const langs = [source, ...TRANSLATIONS];
      let index = 0;
      let turns = 0;

      function fill(face, entry) {
        face.querySelector('[data-code]').textContent = entry.code;
        const text = face.querySelector('[data-text]');
        text.textContent = entry.text;
        text.lang = entry.lang;
      }
      function mark() {
        items.forEach((li, i) => {
          li.classList.toggle('is-on', i === index);
          if (i === index) li.setAttribute('aria-current', 'true');
          else li.removeAttribute('aria-current');
        });
        if (index === 0) { delta.textContent = t('Source text'); return; }
        const change = Math.round((langs[index].text.length / source.text.length - 1) * 100);
        const sign = change > 0 ? '+' : change < 0 ? '−' : '±';
        delta.textContent = `${t('Characters')} ${sign}${Math.abs(change)}% · ${t('fits layout')}`;
      }
      // Writes the next language on the hidden face, then turns the card half a revolution.
      function show(k) {
        fill(faces[(turns + 1) % 2], langs[k]);
        turns++;
        card.style.transform = `rotateY(${turns * 180}deg)`;
        faces.forEach((face, i) => face.setAttribute('aria-hidden', String(i !== turns % 2)));
        index = k;
        mark();
      }

      return {
        init() { fill(faces[0], source); mark(); },
        timeline() {
          const order = index === 0 ? [] : [0];
          for (let k = 1; k < langs.length; k++) order.push(k);
          const steps = order.map((k, i) => [i * FLIP_INTERVAL_MS, () => show(k)]);
          return { steps, end: (order.length - 1) * FLIP_INTERVAL_MS + FLIP_SETTLE_MS };
        },
        settle() { show((index + 1) % langs.length); },
      };
    });

    /* ---------- Palette extractor ---------- */
    register('pal', tile => {
      const canvas = tile.querySelector('[data-scene]');
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const nameEl = tile.querySelector('[data-scene-name]');
      const marks = tile.querySelector('[data-marks]');
      const scan = tile.querySelector('[data-scan]');
      const list = tile.querySelector('[data-swatches]');
      const template = tile.querySelector('[data-swatch-tpl]');
      const status = tile.querySelector('[data-copy-status]');
      const idleStatus = t(status.textContent.trim());
      let scene = 0;
      let swatches = [];
      let box = null;
      let copyTimer = 0;
      let lastCopied = null;

      function paint() {
        if (!box) return;
        ctx.setTransform(box.d, 0, 0, box.d, 0, 0);
        ctx.clearRect(0, 0, box.w, box.h);
        SCENES[scene].draw(ctx, box.w, box.h);
      }
      function label() {
        const name = t(SCENES[scene].name);
        nameEl.textContent = name;
        canvas.setAttribute('aria-label', `${t('Sample image')}: ${name}`);
      }
      function extract() { swatches = box ? extractPalette(ctx, canvas.width, canvas.height) : []; }
      function render(shown) {
        list.replaceChildren(...swatches.map(s => {
          const li = template.content.firstElementChild.cloneNode(true);
          li.classList.toggle('is-in', shown);
          const button = li.querySelector('.swatch');
          button.style.setProperty('--c', s.hex);
          button.dataset.hex = s.hex;
          button.setAttribute('aria-label', `${t('Copy')} ${s.hex}`);
          li.querySelector('.swatch__hex').textContent = s.hex;
          li.querySelector('.swatch__pct').textContent = `${Math.max(1, Math.round(s.share * 100))}%`;
          return li;
        }));
        marks.replaceChildren(...swatches.map(s => {
          const mark = document.createElement('span');
          mark.className = shown ? 'pal__mark is-in' : 'pal__mark';
          mark.style.cssText = `--c:${s.hex};left:${(inset(s.x) * 100).toFixed(2)}%;top:${(inset(s.y) * 100).toFixed(2)}%`;
          return mark;
        }));
      }
      function reveal(i) {
        if (list.children[i]) list.children[i].classList.add('is-in');
        if (marks.children[i]) marks.children[i].classList.add('is-in');
      }
      function nextScene() {
        scene = (scene + 1) % SCENES.length;
        label();
        paint();
        extract();
        if (status.textContent !== idleStatus) status.textContent = idleStatus;
      }
      async function copy(button) {
        const hex = button.dataset.hex;
        const policy = document.permissionsPolicy || document.featurePolicy;
        const blocked = policy && typeof policy.allowsFeature === 'function' && !policy.allowsFeature('clipboard-write');
        let ok = false;
        if (!blocked && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          try { await navigator.clipboard.writeText(hex); ok = true; } catch { ok = false; }
        }
        status.textContent = ok ? `${t('Copied')} ${hex}` : `${t('Copying is blocked here. Hex:')} ${hex}`;
        clearTimeout(copyTimer);
        if (lastCopied) lastCopied.classList.remove('is-copied');
        if (!ok) return;
        button.classList.add('is-copied');
        lastCopied = button;
        copyTimer = setTimeout(() => button.classList.remove('is-copied'), COPY_RESET_MS);
      }

      observeSize(canvas, () => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width) return;
        const d = dpr();
        canvas.width = Math.max(1, Math.round(rect.width * d));
        canvas.height = Math.max(1, Math.round(rect.height * d));
        box = { w: rect.width, h: rect.height, d };
        paint();
        if (!swatches.length) { extract(); render(true); }
      });
      on(list, 'click', e => {
        const button = e.target.closest('.swatch[data-hex]');
        if (button) copy(button);
      });

      return {
        init: label,
        reset() { nextScene(); render(false); },
        timeline() {
          // Each swatch appears when the scan line passes the pixel it was sampled from.
          const steps = [[0, () => scan.classList.add('is-on')], [SCAN_MS, () => scan.classList.remove('is-on')]];
          swatches.forEach((s, i) => steps.push([inset(s.x) * SCAN_MS, () => reveal(i)]));
          return {
            steps,
            frame: now => scan.style.setProperty('--scan', clamp01(now / SCAN_MS).toFixed(4)),
            end: SCAN_MS + SCAN_TAIL_MS,
          };
        },
        settle() { nextScene(); render(true); },
        destroy() { clearTimeout(copyTimer); },
      };
    });

    /* ---------- Usage meter ---------- */
    register('use', tile => {
      const counters = [...tile.querySelectorAll('[data-count]')];
      const meter = tile.querySelector('[data-meter]');
      const days = tile.querySelector('[data-days]');
      const setCounts = p => counters.forEach(el => { el.textContent = numberFormat.format(Math.round(Number(el.dataset.value) * p)); });
      const fill = () => { meter.classList.add('is-filled'); days.classList.add('is-up'); };

      return {
        init() {
          tile.querySelectorAll('[data-num]').forEach(el => { el.textContent = numberFormat.format(Number(el.dataset.num)); });
          setCounts(1);
        },
        reset() {
          setCounts(0);
          meter.classList.remove('is-filled');
          days.classList.remove('is-up');
          void meter.offsetWidth; // commit the empty state so the fill transitions from zero
        },
        timeline() {
          return { steps: [[0, fill]], frame: now => setCounts(easeOut(clamp01(now / COUNT_MS))), end: COUNT_MS + 250 };
        },
        settle() { setCounts(1); fill(); },
      };
    });

    /* ---------- Model picker: changes the accent of the whole grid ---------- */
    const picker = root.querySelector('[data-model-picker]');
    const nameEls = root.querySelectorAll('[data-model-name]');
    let repaintRaf = 0;

    function repaintAccent() {
      if (!voice) return;
      cancelAnimationFrame(repaintRaf);
      const until = performance.now() + (reduced ? 0 : ACCENT_REPAINT_MS);
      const step = now => {
        voice.redraw();
        repaintRaf = now < until && voice.visible && !document.hidden ? requestAnimationFrame(step) : 0;
      };
      repaintRaf = requestAnimationFrame(step);
    }
    function sweep(origin) {
      if (!origin) return;
      const o = origin.getBoundingClientRect();
      const ox = o.left + o.width / 2;
      const oy = o.top + o.height / 2;
      root.querySelectorAll('.tile').forEach(tile => {
        const r = tile.getBoundingClientRect();
        const distance = Math.hypot(r.left + r.width / 2 - ox, r.top + r.height / 2 - oy);
        tile.style.setProperty('--sweep-delay', `${Math.round(distance * SWEEP_MS_PER_PX)}ms`);
        tile.classList.remove('is-sweep');
        void tile.offsetWidth; // restart the animation
        tile.classList.add('is-sweep');
      });
    }
    function applyModel(input, animate) {
      root.dataset.model = input.value;
      const model = input.closest('.model');
      const labelEl = model && model.querySelector('[data-model-label]');
      if (labelEl) nameEls.forEach(el => { el.textContent = labelEl.textContent.trim(); });
      if (animate && !reduced) sweep(input.closest('.tile'));
      repaintAccent();
    }
    if (picker) {
      const checked = picker.querySelector('input:checked');
      if (checked) applyModel(checked, false);
      on(picker, 'change', e => { if (e.target.matches('input[type="radio"]')) applyModel(e.target, true); });
    }
    on(root, 'animationend', e => { if (e.animationName === 'tile-sweep') e.target.classList.remove('is-sweep'); });

    /* ---------- Page state ---------- */
    on(document, 'visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
      else wake();
    });
    if (reduceMQ && typeof reduceMQ.addEventListener === 'function') {
      on(reduceMQ, 'change', e => {
        reduced = e.matches;
        if (!reduced) return;
        for (const demo of demos) if (demo.run) { finish(demo); demo.settle(); }
      });
    }

    return () => {
      ac.abort();
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(repaintRaf);
      runs.clear();
      for (const demo of demos) if (demo.destroy) demo.destroy();
    };
  }

  document.querySelectorAll(ROOT_SELECTOR).forEach(root => mountBento(root));
})();
