'use strict';

/* Lettrova · Animated product bento grid
   Every tile owns a small animation with play(), pause() and still().
   A tile plays only while motion is on, the tab is visible and the tile is on screen.
   A thin comet border (.is-traced) travels from visible tile to visible tile in clockwise order. */
(() => {
  const ROOT = document.querySelector('[data-bento]');
  if (!ROOT) return;

  /* ---------- Options ---------- */
  const T = typeof window.kxT === 'function' ? window.kxT : s => s;
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const fmt = n => new Intl.NumberFormat(LOCALE).format(n);

  const RESUME_DELAY_MS = 350;        // pause before a tile picks up again after coming back on screen
  const VISIBLE_THRESHOLD = 0.2;      // share of a tile that must be visible for it to animate

  const TRACE_MS = 1600;              // one lap of the border comet (matches --trace-ms default)
  const TRACE_OVERLAP = 0.72;         // the next tile starts when the current lap is this far along
  const TRACE_LOOP_REST_MS = 900;     // extra rest after the comet has visited every visible tile

  const EDITOR_BASE_WORDS = 184;      // words already in the document above the visible part
  const EDITOR_START_BLOCK = 4;       // blocks shown complete on load, so the first frame is full
  const EDITOR_KEEP_BLOCKS = 2;       // blocks that stay on the page while the rest fades and retypes
  const TYPE_MIN_MS = 26;
  const TYPE_MAX_MS = 64;
  const TYPE_PUNCT_MS = 200;          // extra pause after . , :
  const EDITOR_BLOCK_GAP_MS = 420;
  const EDITOR_CHECK_MS = 360;
  const EDITOR_HOLD_MS = 2600;
  const EDITOR_CLEAR_MS = 480;        // matches the .ed-block opacity transition
  const EDITOR_BLOCKS = [
    { kind: 'p', text: 'Morning light on the river, and we finally agreed on one thing: the outline view ships first.' },
    { kind: 'h', text: 'Decisions' },
    { kind: 'todo', done: true, text: 'Lead the launch with the outline view' },
    { kind: 'todo', done: false, text: 'Move offline sync to week two' },
    { kind: 'p', text: 'Kofi wants a calmer onboarding. Mara sketches it tonight.' },
  ];

  const CURSOR_SPEED = 5.5;           // exponential follow rate per second
  const CURSOR_FLIP_SPACE = 76;       // px from the right edge where the name tag flips left
  const CURSOR_TAG_SPACE = 36;        // px below the pointer taken by the name tag, kept inside the box
  const CURSOR_PHASES = { wander: [1400, 2400], approach: [1000, 1000], select: [1300, 1300], linger: [1400, 1900] };

  const SYNC_FIRST_MS = 2400;
  const SYNC_STEPS = [
    { state: 'syncing', label: 'Syncing 4 changes', detail: 'From phone · 2.1 MB', ms: 2200 },
    { state: 'synced', label: 'Up to date', detail: '3 devices · just now', ms: 3400 },
    { state: 'offline', label: 'Offline, still writing', detail: 'Changes are kept on this device', ms: 2800 },
    { state: 'syncing', label: 'Back online, syncing', detail: 'Sending 2 edits', ms: 2000 },
    { state: 'synced', label: 'Up to date', detail: '3 devices · just now', ms: 3600 },
  ];

  const STACK_INTERVAL_MS = 3200;
  const STACK_OUT_MS = 420;           // matches the .tcard.is-out transition

  const STATS_INTERVAL_MS = 2800;
  const STATS_BASE = 12480;
  const STATS_TODAY_START = 0.6;      // matches the inline --h of the today bar
  const STATS_TODAY_MAX = 0.94;
  const STATS_WORDS_PER_BAR = 1600;   // words that fill the today bar from empty to full

  const CAL_DAYS = 30;                // June 2026 starts on a Monday, so no leading blanks
  const CAL_CELLS = 35;
  const CAL_TODAY = 18;
  const CAL_PUBLISH = 24;
  const CAL_DUE = 26;
  const CAL_LEVELS = [2, 3, 1, 2, 4, 3, 1, 2, 3, 4, 2, 1, 3, 2, 4, 3, 2, 4]; // days 1 to 18
  const CAL_WEEK = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

  const HISTORY_INTERVAL_MS = 3000;
  const HISTORY_VERSIONS = [
    { del: 'Untitled draft', add: 'Launch narrative, first pass' },
    { del: 'Lead with integrations', add: 'Lead with the outline view' },
    { del: 'Sync in the appendix', add: 'Offline sync, slide four' },
    { del: 'Three pricing tiers', add: 'Two plans, one free' },
  ];

  /* ---------- Helpers ---------- */
  const rand = (a, b) => a + Math.random() * (b - a);
  const restartClass = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  // A paused-able chain of timeouts. step() does one thing and returns the wait before the next.
  function stepper(step) {
    let timer = 0;
    let on = false;
    const tick = () => {
      timer = 0;
      if (!on) return;
      const wait = step();
      if (on) timer = setTimeout(tick, wait);
    };
    return {
      start(delay = RESUME_DELAY_MS) { if (on) return; on = true; timer = setTimeout(tick, delay); },
      stop() { on = false; clearTimeout(timer); timer = 0; },
      get on() { return on; },
    };
  }

  /* ---------- Editor ---------- */
  function createEditor(tile) {
    const doc = tile.querySelector('[data-editor]');
    const flow = tile.querySelector('[data-editor-flow]');
    const wordsEl = tile.querySelector('[data-editor-words]');
    const saveEl = tile.querySelector('[data-editor-save]');
    if (!doc || !flow) return null;

    const blocks = EDITOR_BLOCKS.map(b => ({ ...b, text: T(b.text) }));
    const caret = document.createElement('span');
    caret.className = 'ed-caret';
    let rows = [];
    let bi = 0;
    let ci = 0;
    let phase = 'type';
    let stilled = false;

    const setSaving = saving => {
      if (!saveEl) return;
      saveEl.classList.toggle('is-saving', saving);
      saveEl.textContent = T(saving ? 'Saving…' : 'Saved');
    };
    const updateWords = () => {
      if (!wordsEl) return;
      const typed = rows.reduce((n, r) => n + r.typed.textContent.split(/\s+/).filter(Boolean).length, 0);
      wordsEl.textContent = fmt(EDITOR_BASE_WORDS + typed);
    };

    // Blocks before `complete` are fully typed; the rest keep their text as a transparent placeholder.
    function build(complete) {
      flow.textContent = '';
      rows = blocks.map((b, i) => {
        const el = document.createElement('p');
        el.className = 'ed-block' + (b.kind === 'h' ? ' ed-block--h' : b.kind === 'todo' ? ' ed-block--todo' : '');
        const typed = document.createElement('span');
        typed.className = 'ed-typed';
        const rest = document.createElement('span');
        rest.className = 'ed-rest';
        const done = i < complete;
        typed.textContent = done ? b.text : '';
        rest.textContent = done ? '' : b.text;
        if (b.kind === 'todo') {
          const check = document.createElement('span');
          check.className = 'ed-check';
          check.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
          const line = document.createElement('span');
          line.append(typed, rest);
          el.append(check, line);
          if (!done) el.classList.add('is-pending');
          else if (b.done) el.classList.add('is-done');
        } else {
          el.append(typed, rest);
        }
        flow.append(el);
        return { el, typed, rest, b };
      });
      bi = Math.min(complete, rows.length);
      ci = 0;
      phase = bi >= rows.length ? 'hold' : 'type';
      if (bi < rows.length) rows[bi].typed.after(caret);
      else caret.remove();
      doc.classList.remove('is-typing');
      setSaving(false);
      updateWords();
    }

    function advance() {
      bi += 1;
      ci = 0;
      if (bi >= rows.length) { phase = 'hold'; return EDITOR_HOLD_MS; }
      phase = 'type';
      rows[bi].typed.after(caret);
      return EDITOR_BLOCK_GAP_MS;
    }

    const step = () => {
      // The first blocks stay on the page; only the tail fades out and is typed again.
      if (phase === 'hold') {
        rows.forEach((r, i) => r.el.classList.toggle('is-clearing', i >= EDITOR_KEEP_BLOCKS));
        caret.remove();
        phase = 'clear';
        return EDITOR_CLEAR_MS;
      }
      if (phase === 'clear') { build(EDITOR_KEEP_BLOCKS); return EDITOR_BLOCK_GAP_MS; }
      const row = rows[bi];
      if (phase === 'check') { row.el.classList.add('is-done'); return advance(); }

      if (ci === 0) { row.el.classList.remove('is-pending'); setSaving(true); doc.classList.add('is-typing'); }
      ci += 1;
      row.typed.textContent = row.b.text.slice(0, ci);
      row.rest.textContent = row.b.text.slice(ci);
      row.typed.after(caret);
      updateWords();
      if (ci < row.b.text.length) {
        const ch = row.b.text[ci - 1];
        return rand(TYPE_MIN_MS, TYPE_MAX_MS) + (/[.,:]/.test(ch) ? TYPE_PUNCT_MS : 0);
      }
      doc.classList.remove('is-typing');
      setSaving(false);
      if (row.b.done) { phase = 'check'; return EDITOR_CHECK_MS; }
      return advance();
    };
    const run = stepper(step);

    build(EDITOR_START_BLOCK);

    return {
      play() {
        if (run.on) return;
        if (stilled) { stilled = false; phase = 'hold'; run.start(1200); return; }
        run.start();
      },
      pause() { run.stop(); doc.classList.remove('is-typing'); },
      still() { run.stop(); stilled = true; build(rows.length); },
    };
  }

  /* ---------- Shared cursors ---------- */
  function createCursors(tile) {
    const box = tile.querySelector('[data-collab]');
    if (!box) return null;
    const marks = [...box.querySelectorAll('[data-mark]')];
    const agents = [...box.querySelectorAll('[data-cursor]')].map((el, i) => ({
      el, mark: marks[i % marks.length], x: 0, y: 0, phase: 'linger', until: 0, free: { fx: 0.5, fy: 0.7 },
    }));
    if (!agents.length) return null;
    let raf = 0;
    let last = 0;

    function markPoint(mark, end) {
      const rects = mark.getClientRects();
      const b = box.getBoundingClientRect();
      if (!rects.length) return { x: 0, y: 0 };
      const r = end ? rects[rects.length - 1] : rects[0];
      return { x: (end ? r.right : r.left) - b.left, y: r.top - b.top + r.height * 0.7 };
    }
    function target(a) {
      if (a.phase === 'wander') return { x: a.free.fx * box.clientWidth, y: a.free.fy * box.clientHeight };
      return markPoint(a.mark, a.phase !== 'approach');
    }
    // Keeps pointer and name tag inside the box, flipping the tag near the right edge.
    function draw(a) {
      const w = box.clientWidth;
      const h = box.clientHeight;
      a.x = Math.max(0, Math.min(a.x, w - 12));
      a.y = Math.max(0, Math.min(a.y, h - CURSOR_TAG_SPACE));
      a.el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0)`;
      a.el.classList.toggle('is-flip', a.x > w - CURSOR_FLIP_SPACE);
    }
    // Still picture: every cursor at the end of its own selection.
    function snapshot() {
      for (const a of agents) {
        const p = markPoint(a.mark, true);
        a.x = p.x; a.y = p.y; a.phase = 'linger';
        a.mark.classList.add('is-selected');
        draw(a);
      }
    }
    function enter(a, phase, now) {
      if (a.phase === 'linger' && phase !== 'linger') a.mark.classList.remove('is-selected');
      a.phase = phase;
      const [lo, hi] = CURSOR_PHASES[phase];
      a.until = now + rand(lo, hi);
      if (phase === 'wander') a.free = { fx: rand(0.08, 0.82), fy: rand(0.48, 0.88) };
      if (phase === 'select') a.mark.classList.add('is-selected');
    }
    const NEXT = { wander: 'approach', approach: 'select', select: 'linger', linger: 'wander' };

    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const k = 1 - Math.exp(-dt * CURSOR_SPEED);
      for (const a of agents) {
        if (now >= a.until) enter(a, NEXT[a.phase], now);
        const t = target(a);
        a.x += (t.x - a.x) * k;
        a.y += (t.y - a.y) * k;
        draw(a);
      }
      raf = requestAnimationFrame(frame);
    }

    snapshot();
    const replace = () => { if (!raf) snapshot(); };
    addEventListener('resize', replace);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(replace, () => {});

    return {
      play() {
        if (raf) return;
        const now = performance.now();
        agents.forEach((a, i) => { if (a.phase === 'linger') a.until = now + 600 + i * 1100; });
        last = now;
        raf = requestAnimationFrame(frame);
      },
      pause() { cancelAnimationFrame(raf); raf = 0; },
      still() { cancelAnimationFrame(raf); raf = 0; snapshot(); },
    };
  }

  /* ---------- Sync orb ---------- */
  function createSync(tile) {
    const el = tile.querySelector('[data-sync]');
    if (!el) return null;
    const label = el.querySelector('[data-sync-label]');
    const detail = el.querySelector('[data-sync-detail]');
    let index = 0;
    let first = true;

    const apply = s => {
      if (s.state === 'syncing') el.style.setProperty('--sync-ms', `${s.ms}ms`);
      el.dataset.state = s.state;
      if (label) label.textContent = T(s.label);
      if (detail) detail.textContent = T(s.detail);
    };
    const run = stepper(() => {
      const s = SYNC_STEPS[index];
      index = (index + 1) % SYNC_STEPS.length;
      apply(s);
      return s.ms;
    });
    return {
      play() { if (!run.on) { run.start(first ? SYNC_FIRST_MS : RESUME_DELAY_MS); first = false; } },
      pause() { run.stop(); },
      still() { run.stop(); index = 0; first = true; apply(SYNC_STEPS[SYNC_STEPS.length - 1]); },
    };
  }

  /* ---------- Templates stack ---------- */
  function createStack(tile) {
    const stack = tile.querySelector('[data-stack]');
    const next = tile.querySelector('[data-stack-next]');
    const live = tile.querySelector('[data-stack-live]');
    if (!stack) return null;
    const order = [...stack.querySelectorAll('[data-card]')];
    if (order.length < 2) return null;
    let busy = false;
    let playing = false;

    function advance(announce) {
      if (busy) return;
      busy = true;
      const top = order[0];
      top.classList.add('is-out');
      setTimeout(() => {
        order.push(order.shift());
        order.forEach((card, i) => card.style.setProperty('--pos', i));
        top.classList.remove('is-out');
        busy = false;
        if (announce && live) {
          const name = order[0].querySelector('.tcard__name');
          live.textContent = `${T('Now showing:')} ${name ? name.textContent : ''}`;
        }
      }, STACK_OUT_MS);
    }
    const run = stepper(() => { advance(false); return STACK_INTERVAL_MS; });

    if (next) next.addEventListener('click', () => {
      advance(true);
      if (playing) { run.stop(); run.start(STACK_INTERVAL_MS); }
    });

    return {
      play() { playing = true; run.start(STACK_INTERVAL_MS); },
      pause() { playing = false; run.stop(); },
      still() { playing = false; run.stop(); },
    };
  }

  /* ---------- Stats ---------- */
  function createStats(tile) {
    const totalEl = tile.querySelector('[data-stats-total]');
    const pop = tile.querySelector('[data-stats-pop]');
    const today = tile.querySelector('[data-stats-today]');
    if (!totalEl) return null;
    let total = STATS_BASE;
    let h = STATS_TODAY_START;

    const render = () => {
      totalEl.textContent = fmt(total);
      if (today) today.style.setProperty('--h', h.toFixed(3));
    };
    const run = stepper(() => {
      if (h >= STATS_TODAY_MAX) { total = STATS_BASE; h = STATS_TODAY_START; render(); return STATS_INTERVAL_MS; }
      const inc = Math.round(rand(40, 150));
      total += inc;
      h = Math.min(STATS_TODAY_MAX, h + inc / STATS_WORDS_PER_BAR);
      render();
      restartClass(totalEl, 'is-bump');
      if (pop) { pop.textContent = `+${fmt(inc)}`; restartClass(pop, 'is-on'); }
      return STATS_INTERVAL_MS;
    });
    render();
    return {
      play() { run.start(1200); },
      pause() { run.stop(); },
      still() { run.stop(); totalEl.classList.remove('is-bump'); if (pop) pop.classList.remove('is-on'); },
    };
  }

  /* ---------- Calendar ---------- */
  function createCalendar(tile, startStill) {
    const grid = tile.querySelector('[data-cal-grid]');
    const week = tile.querySelector('[data-cal-week]');
    if (!grid) return null;

    if (week) {
      week.textContent = '';
      for (const d of CAL_WEEK) { const s = document.createElement('span'); s.textContent = T(d); week.append(s); }
    }
    const frag = document.createDocumentFragment();
    for (let i = 1; i <= CAL_CELLS; i++) {
      const cell = document.createElement('span');
      cell.className = 'cal__day';
      if (i > CAL_DAYS) { cell.classList.add('is-blank'); frag.append(cell); continue; }
      cell.textContent = String(i);
      cell.style.setProperty('--i', i);
      if (i <= CAL_LEVELS.length) cell.dataset.level = String(CAL_LEVELS[i - 1]);
      else cell.classList.add('is-future');
      if (i === CAL_TODAY) cell.classList.add('is-today');
      if (i === CAL_PUBLISH) cell.classList.add('is-publish');
      if (i === CAL_DUE) cell.classList.add('is-due');
      frag.append(cell);
    }
    // Built already filled in the still mode, so no fill transition runs.
    if (startStill) grid.classList.add('is-filled');
    grid.textContent = '';
    grid.append(frag);

    let raf = 0;
    let motion = !startStill;
    return {
      play() {
        motion = true;
        if (grid.classList.contains('is-filled') || raf) return;
        raf = requestAnimationFrame(() => { raf = requestAnimationFrame(() => { raf = 0; grid.classList.add('is-filled'); }); });
      },
      // Off screen the heat map empties, so it fills again the next time it is seen.
      pause() { cancelAnimationFrame(raf); raf = 0; if (motion) grid.classList.remove('is-filled'); },
      still() { motion = false; cancelAnimationFrame(raf); raf = 0; grid.classList.add('is-filled'); },
    };
  }

  /* ---------- Version history ---------- */
  function createHistory(tile) {
    const wrap = tile.querySelector('[data-history]');
    if (!wrap) return null;
    const buttons = [...wrap.querySelectorAll('[data-ver]')];
    const diff = wrap.querySelector('[data-history-diff]');
    const del = wrap.querySelector('[data-diff-del]');
    const add = wrap.querySelector('[data-diff-add]');
    const count = Math.min(buttons.length, HISTORY_VERSIONS.length);
    if (!count) return null;
    let current = buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    if (current < 0 || current >= count) current = count - 1;
    let touched = false;

    wrap.style.setProperty('--n', count);
    function select(i) {
      current = i;
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      wrap.style.setProperty('--p', count > 1 ? (i / (count - 1)).toFixed(3) : 1);
      if (del) del.textContent = T(HISTORY_VERSIONS[i].del);
      if (add) add.textContent = T(HISTORY_VERSIONS[i].add);
      if (diff) restartClass(diff, 'is-swap');
    }
    const run = stepper(() => { select((current + 1) % count); return HISTORY_INTERVAL_MS; });
    // Once the visitor scrubs, the tile stops scrubbing by itself.
    const takeOver = () => { touched = true; run.stop(); };

    buttons.slice(0, count).forEach((b, i) => {
      b.addEventListener('click', () => { takeOver(); select(i); });
      b.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const j = (i + (e.key === 'ArrowRight' ? 1 : count - 1)) % count;
        takeOver();
        select(j);
        buttons[j].focus();
      });
    });
    wrap.addEventListener('pointerdown', takeOver);

    select(current);
    if (diff) diff.classList.remove('is-swap');
    return {
      play() { if (!touched) run.start(HISTORY_INTERVAL_MS); },
      pause() { run.stop(); },
      still() { run.stop(); },
    };
  }

  /* ---------- Travelling border ---------- */
  function createTrace(tiles, visible, gridEl) {
    let timer = 0;
    let seq = [];
    let idx = 0;
    let prev = null;
    const clears = new Map();

    const center = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    function order() {
      const list = tiles.filter(t => visible.has(t));
      const cols = gridEl ? getComputedStyle(gridEl).gridTemplateColumns.split(' ').filter(Boolean).length : 1;
      if (cols <= 1) return list.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
      // Clockwise around the middle of the grid, starting at twelve o'clock.
      const g = center(gridEl);
      const angle = el => { const c = center(el); return (Math.atan2(c.y - g.y, c.x - g.x) * 180 / Math.PI + 450) % 360; };
      return list.map(t => [t, angle(t)]).sort((a, b) => a[1] - b[1]).map(e => e[0]);
    }
    function tick() {
      timer = 0;
      if (idx >= seq.length) {
        seq = order();
        idx = 0;
        if (!seq.length) { timer = setTimeout(tick, TRACE_LOOP_REST_MS); return; }
      }
      const tile = seq[idx++];
      // The comet head enters from the side that faces the tile it came from.
      if (prev && prev !== tile) {
        const a = center(tile);
        const b = center(prev);
        tile.style.setProperty('--trace-from', `${(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI + 90).toFixed(1)}deg`);
      }
      tile.style.setProperty('--trace-ms', `${TRACE_MS}ms`);
      restartClass(tile, 'is-traced');
      clearTimeout(clears.get(tile));
      clears.set(tile, setTimeout(() => { tile.classList.remove('is-traced'); clears.delete(tile); }, TRACE_MS + 60));
      prev = tile;
      const gap = TRACE_MS * TRACE_OVERLAP + (idx >= seq.length ? TRACE_LOOP_REST_MS : 0);
      timer = setTimeout(tick, gap);
    }
    return {
      play() { if (!timer) timer = setTimeout(tick, RESUME_DELAY_MS); },
      pause() { clearTimeout(timer); timer = 0; },
    };
  }

  /* ---------- Orchestration ---------- */
  const tiles = [...ROOT.querySelectorAll('[data-tile]')];
  const grid = ROOT.querySelector('.bento__grid');
  const toggle = ROOT.querySelector('[data-motion-toggle]');
  const toggleLabel = ROOT.querySelector('[data-motion-label]');
  const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let userPaused = false;
  const motionOn = () => !(mq && mq.matches) && !userPaused;

  const startStill = !motionOn();
  const factories = {
    editor: createEditor, cursors: createCursors, sync: createSync, templates: createStack,
    stats: createStats, calendar: createCalendar, history: createHistory,
  };
  const modules = new Map();
  for (const tile of tiles) {
    const make = factories[tile.dataset.tile];
    const mod = make ? make(tile, startStill) : null;
    if (mod) modules.set(tile, mod);
  }

  const hasIO = typeof IntersectionObserver === 'function';
  const visible = new Set(hasIO ? [] : tiles);
  const trace = createTrace(tiles, visible, grid);
  let wasOn = true;

  function update() {
    const on = motionOn();
    ROOT.classList.toggle('is-still', !on);
    if (toggle) {
      toggle.hidden = !!(mq && mq.matches);
      toggle.dataset.state = on ? 'playing' : 'paused';
      if (toggleLabel) toggleLabel.textContent = T(on ? 'Pause motion' : 'Play motion');
    }
    const live = on && !document.hidden;
    for (const [tile, mod] of modules) {
      if (live && visible.has(tile)) mod.play();
      else mod.pause();
    }
    if (!on && wasOn) for (const mod of modules.values()) mod.still();
    wasOn = on;
    if (live && visible.size) trace.play();
    else trace.pause();
  }

  if (hasIO) {
    const io = new IntersectionObserver(entries => {
      for (const e of entries) {
        const seen = e.isIntersecting && e.intersectionRatio >= VISIBLE_THRESHOLD;
        if (seen) visible.add(e.target); else visible.delete(e.target);
        e.target.classList.toggle('is-idle', !seen);
      }
      update();
    }, { threshold: [0, VISIBLE_THRESHOLD] });
    tiles.forEach(t => io.observe(t));
  }

  if (toggle) toggle.addEventListener('click', () => { userPaused = !userPaused; update(); });
  document.addEventListener('visibilitychange', update);
  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', update);
    else if (typeof mq.addListener === 'function') mq.addListener(update);
  }

  update();
})();
