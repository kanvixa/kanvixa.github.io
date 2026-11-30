'use strict';

(() => {
  /* ---------- Options ---------- */
  const COPY_RESET_MS = 1800;       // how long a copy button keeps its check state
  const TYPE_MS = 34;               // base delay per typed character in the terminal
  const TYPE_JITTER_MS = 40;        // random extra delay per character
  const SPINNER_MS = 80;            // spinner frame duration
  const TERMINAL_START_MS = 500;    // pause before the command starts typing
  const TERMINAL_HOLD_MS = 7000;    // pause on the finished session before it loops
  const UPLOAD_CELLS = 18;          // width of the upload bar inside the terminal
  const RACE_MS = 4200;             // real time the slowest benchmark bar takes
  const RACE_THRESHOLD = 0.4;       // share of the race list that must be visible to replay
  const SHIP_CELLS_MIN = 10;
  const SHIP_CELLS_MAX = 40;
  const SHIP_EXTRA_CHARS = 7;       // brackets plus the percentage column
  const NAV_CELLS = 12;             // segments in the compact meter inside the nav
  const FILL = '█';
  const EMPTY = '░';
  const SPINNER = '⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏';
  const SHIP_STAGES = [[0, 'queued'], [0.02, 'resolving'], [0.2, 'building'], [0.45, 'uploading'], [0.75, 'verifying'], [0.985, 'live']];
  const TERM_STATES = { idle: 'Ready', running: 'Deploying', live: 'Live' };

  const PROJECT_PATH = '~/corvane-web';
  const SESSION = [
    { kind: 'cmd', text: 'forgeline deploy --env production' },
    { kind: 'info', text: '▲ Forgeline 3.8.2 · corvane-web → production · gru-1', ms: 300 },
    { kind: 'task', text: 'Resolving workspace', done: 'Workspace resolved · 412 files, 3 changed', ms: 700 },
    { kind: 'task', text: 'Building with remote cache', done: 'Built in 3.1s · cache hit 94%', ms: 1400 },
    { kind: 'upload', text: 'Uploading artifacts', done: 'Uploaded 2.4 MB in 1.2s', ms: 1300 },
    { kind: 'task', text: 'Running health checks', done: 'Health checks passed · 3 of 3', ms: 900 },
    { kind: 'canary', text: 'Shifting traffic', done: 'Traffic at 100% · 0 errors', ms: 1500, steps: [10, 50, 100] },
  ];
  const DEPLOY_TIME = 11.4;
  const DEPLOY_URL = 'https://corvane-web.forgeline.example';

  // Times in seconds, in the order of the rows: Forgeline, container rollout, legacy CI, hand-rolled scripts.
  const SCENARIOS = {
    cold: { times: [11.4, 38.2, 64.9, 92.7], caption: 'Empty cache, fresh runner, full image build.' },
    incremental: { times: [3.2, 21.5, 47.3, 58.0], caption: 'Three changed files, warm cache, same runner.' },
    rollback: { times: [1.8, 14.6, 29.4, 41.1], caption: 'Back to the previous release after a failed check.' },
  };

  const AVATAR_INITIALS = ['AK', 'TR', 'MO', 'JD', 'SL', 'PV', 'EN', 'RB', 'CQ', 'LH', 'OY', 'DF', 'UI', 'GW', 'NZ', 'KA', 'BE', 'IM'];
  const AVATAR_COLORS = ['255,122,26', '61,220,151', '182,156,255', '255,122,138', '255,176,103', '120,196,255'];

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const PT = window.KX_LANG === 'pt';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const num = n => (PT ? n.toFixed(1).replace('.', ',') : n.toFixed(1));
  const secs = n => num(n) + (PT ? ' s' : 's');
  const motionQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(motionQuery && motionQuery.matches);
  const onMotionChange = fn => { if (motionQuery && typeof motionQuery.addEventListener === 'function') motionQuery.addEventListener('change', fn); };
  // Commands, paths and URLs stay as they are in every language.
  const keepAsIs = el => { el.setAttribute('translate', 'no'); return el; };

  const liveRegion = $('#live');
  function announce(message) {
    if (!liveRegion) return;
    liveRegion.textContent = '';
    requestAnimationFrame(() => { liveRegion.textContent = message; });
  }

  // Calls back with true while the element is on screen and the tab is visible.
  function watchActive(el, onChange, threshold = 0.1) {
    let inView = !('IntersectionObserver' in window);
    const update = () => onChange(inView && !document.hidden);
    if (!inView) {
      new IntersectionObserver(entries => {
        inView = entries[entries.length - 1].isIntersecting;
        update();
      }, { threshold }).observe(el);
    }
    document.addEventListener('visibilitychange', update);
    update();
  }

  // A pausable clock: waits only advance while the clock is active.
  function createClock() {
    let waiters = [];
    let raf = 0;
    let last = 0;
    let active = false;
    const frame = now => {
      raf = 0;
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      const due = [];
      waiters = waiters.filter(w => { w.left -= dt; if (w.left <= 0) { due.push(w); return false; } return true; });
      due.forEach(w => w.resolve());
      if (active && waiters.length) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const kick = () => { if (active && !raf && waiters.length) raf = requestAnimationFrame(frame); };
    return {
      wait: ms => new Promise(resolve => { waiters.push({ left: ms, resolve }); kick(); }),
      setActive(value) {
        active = value;
        if (!active && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
        kick();
      },
      cancel() { waiters = []; },
    };
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const toggle = $('.nav__toggle');
    const menu = $('#nav-menu');
    if (!toggle || !menu) return;
    const set = open => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', T(open ? 'Close menu' : 'Open menu'));
      menu.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => set(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { set(false); toggle.focus(); }
    });
    if (typeof window.matchMedia === 'function') {
      const wide = window.matchMedia('(min-width: 1120px)');   // matches the desktop menu breakpoint in the CSS
      if (typeof wide.addEventListener === 'function') wide.addEventListener('change', e => { if (e.matches) set(false); });
    }
  }

  /* ---------- Copy buttons ---------- */
  function clipboardAllowed() {
    const policy = document.permissionsPolicy || document.featurePolicy;
    try { return !policy || typeof policy.allowsFeature !== 'function' || policy.allowsFeature('clipboard-write'); }
    catch { return true; }
  }

  function legacyCopy(text) {
    const previous = document.activeElement;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('aria-hidden', 'true');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    document.body.appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    area.remove();
    if (previous && typeof previous.focus === 'function') previous.focus({ preventScroll: true });
    return ok;
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext && clipboardAllowed()) {
      try { await navigator.clipboard.writeText(text); return true; } catch { /* falls back below */ }
    }
    return legacyCopy(text);
  }

  function selectContents(el) {
    const selection = window.getSelection ? window.getSelection() : null;
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  function initCopyButtons() {
    for (const button of $$('[data-copy-target]')) {
      const label = $('.copy__label', button);
      const baseLabel = label ? label.textContent.trim() : '';
      const baseAria = button.getAttribute('aria-label');
      let timer = 0;
      button.addEventListener('click', async () => {
        const source = $(button.dataset.copyTarget);
        if (!source) return;
        const ok = await copyText((source.dataset.raw || source.textContent).trim());
        if (!ok) selectContents(source);
        clearTimeout(timer);
        button.classList.toggle('is-copied', ok);
        button.classList.toggle('is-failed', !ok);
        const state = T(ok ? 'Copied' : 'Selected');
        if (label) label.textContent = state;
        if (baseAria) button.setAttribute('aria-label', state);
        announce(T(ok ? 'Copied to clipboard' : 'Text selected. Use your copy shortcut.'));
        timer = setTimeout(() => {
          button.classList.remove('is-copied', 'is-failed');
          if (label) label.textContent = T(baseLabel);
          if (baseAria) button.setAttribute('aria-label', T(baseAria));
        }, COPY_RESET_MS);
      });
    }
  }

  /* ---------- Signature: scroll-linked ASCII progress bar ---------- */
  function initShipBar() {
    const bar = $('#shipbar');
    const line = $('#ship-line');
    const fill = $('#ship-fill');
    const empty = $('#ship-empty');
    const pct = $('#ship-pct');
    const stage = $('#ship-stage');
    const nav = $('.nav');
    const navProgress = $('#nav-progress');
    const navMeter = $('#nav-ship-meter');
    const navPct = $('#nav-ship-pct');
    if (!bar || !line || !fill || !empty || !pct || !stage) return;

    // The compact nav meter is drawn with CSS segments, so it never depends on block glyphs in the font.
    const navCells = [];
    if (navMeter) {
      for (let i = 0; i < NAV_CELLS; i++) navCells.push(navMeter.appendChild(document.createElement('span')));
    }

    let cells = 24;
    let lastKey = '';
    let ticking = false;

    const progress = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 1;
    };

    function render() {
      ticking = false;
      const p = progress();
      if (navProgress) navProgress.style.transform = 'scaleX(' + p.toFixed(4) + ')';
      const filled = Math.round(p * cells);
      const percent = Math.round(p * 100);
      const key = cells + '|' + filled + '|' + percent;
      if (key === lastKey) return;
      lastKey = key;
      fill.textContent = FILL.repeat(filled);
      empty.textContent = EMPTY.repeat(cells - filled);
      pct.textContent = (percent + '%').padStart(5, ' ');
      let name = SHIP_STAGES[0][1];
      for (const [at, label] of SHIP_STAGES) if (p >= at) name = label;
      const live = name === 'live';
      stage.textContent = T(name) + (live ? ' ✔' : '');
      bar.classList.toggle('is-live', live);
      if (nav) nav.classList.toggle('is-live', live);
      const navFilled = Math.round(p * NAV_CELLS);
      navCells.forEach((cell, i) => cell.classList.toggle('is-on', i < navFilled));
      if (navPct) navPct.textContent = percent + '%';
    }

    // Block glyphs can come from a fallback font with a different advance, so each glyph is measured on its own.
    function measure() {
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;white-space:pre';
      line.appendChild(probe);
      const advance = ch => { probe.textContent = ch.repeat(20); return probe.getBoundingClientRect().width / 20; };
      const cell = Math.max(advance(FILL), advance(EMPTY));
      const text = advance('0');
      probe.remove();
      if (cell > 0) {
        const fit = Math.floor((line.clientWidth - SHIP_EXTRA_CHARS * text - 1) / cell);
        cells = Math.max(SHIP_CELLS_MIN, Math.min(SHIP_CELLS_MAX, fit));
      }
      lastKey = '';
      render();
    }

    window.addEventListener('scroll', () => {
      if (!ticking) { ticking = true; requestAnimationFrame(render); }
    }, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(line);
    else window.addEventListener('resize', measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    measure();

    // Once the hero bar has scrolled away, the nav swaps its version badge for the compact meter.
    if (nav && navMeter && 'IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        nav.classList.toggle('is-shipping', !entry.isIntersecting && entry.boundingClientRect.top < 0);
      }).observe(bar);
    }
  }

  /* ---------- Terminal session ---------- */
  function initTerminal() {
    const term = $('#term');
    const body = $('#term-body');
    const live = $('#term-live');
    const state = $('#term-state');
    const replay = $('#term-replay');
    if (!term || !body || !live || !state) return;

    const clock = createClock();
    const CANCELLED = Symbol('cancelled');
    let run = 0;

    const setState = key => { state.dataset.state = key; state.textContent = T(TERM_STATES[key]); };
    const scrollDown = () => { body.scrollTop = body.scrollHeight; };
    const span = (cls, text) => {
      const s = document.createElement('span');
      if (cls) s.className = cls;
      s.textContent = text;
      return s;
    };
    const line = cls => {
      const el = document.createElement('div');
      el.className = cls ? 'tl ' + cls : 'tl';
      live.appendChild(el);
      scrollDown();
      return el;
    };
    const prompt = el => el.append(keepAsIs(span('t-path', PROJECT_PATH)), ' ', span('t-sig', '❯'), ' ');
    const sleep = async (ms, id) => { await clock.wait(ms); if (id !== run) throw CANCELLED; };

    function renderStep(step) {
      if (step.kind === 'cmd') { const el = line(); prompt(el); el.append(keepAsIs(span('t-cmd', step.text))); return; }
      if (step.kind === 'info') { keepAsIs(line('t-dim')).textContent = step.text; line(); return; }
      line().append(span('t-ok', '✔'), span('', ' ' + T(step.done)));
    }

    function finale(withCursor) {
      line();
      line('t-bold').append(span('t-ok', '●'), ' ' + T('Deployed to production in') + ' ', span('t-ok', secs(DEPLOY_TIME)));
      line().append(span('t-dim', '  ↳ '), keepAsIs(span('t-url', DEPLOY_URL)));
      const next = line();
      prompt(next);
      if (withCursor) next.append(span('t-cursor', ''));
      scrollDown();
    }

    function describe(step, p) {
      let text = ' ' + T(step.text);
      if (step.kind === 'upload') {
        const n = Math.round(p * UPLOAD_CELLS);
        text += '  [' + FILL.repeat(n) + EMPTY.repeat(UPLOAD_CELLS - n) + '] ' + Math.round(p * 100) + '%';
      } else if (step.kind === 'canary') {
        text += '  ' + step.steps.filter((_, i) => p >= i / step.steps.length).map(v => v + '%').join(' → ');
      }
      return text;
    }

    async function typeCommand(text, id) {
      const el = line();
      prompt(el);
      const cmd = keepAsIs(span('t-cmd', ''));
      const cursor = span('t-cursor', '');
      el.append(cmd, cursor);
      for (const ch of text) {
        cmd.textContent += ch;
        await sleep(TYPE_MS + Math.random() * TYPE_JITTER_MS, id);
      }
      await sleep(320, id);
      cursor.remove();
    }

    async function animateStep(step, id) {
      if (step.kind === 'cmd') return typeCommand(step.text, id);
      if (step.kind === 'info') { await sleep(step.ms, id); renderStep(step); return; }
      const el = line();
      const icon = span('t-acc', SPINNER[0]);
      const label = span('', describe(step, 0));
      el.append(icon, label);
      for (let t = 0, frame = 0; t < step.ms; t += SPINNER_MS) {
        await sleep(SPINNER_MS, id);
        frame = (frame + 1) % SPINNER.length;
        icon.textContent = SPINNER[frame];
        label.textContent = describe(step, Math.min(1, (t + SPINNER_MS) / step.ms));
      }
      icon.className = 't-ok';
      icon.textContent = '✔';
      label.textContent = ' ' + T(step.done);
      scrollDown();
    }

    function renderStatic() {
      run++;
      clock.cancel();
      live.textContent = '';
      SESSION.forEach(renderStep);
      finale(false);
      setState('live');
    }

    async function play(loop) {
      const id = ++run;
      clock.cancel();
      live.textContent = '';
      setState('idle');
      scrollDown();
      try {
        await sleep(TERMINAL_START_MS, id);
        setState('running');
        for (const step of SESSION) await animateStep(step, id);
        finale(!reduced());
        setState('live');
        if (loop) {
          await sleep(TERMINAL_HOLD_MS, id);
          play(true);
        }
      } catch (err) {
        if (err !== CANCELLED) throw err;
      }
    }

    watchActive(term, active => clock.setActive(active));
    if (replay) replay.addEventListener('click', () => play(!reduced()));
    onMotionChange(() => (reduced() ? renderStatic() : play(true)));
    if (reduced()) renderStatic();
    else play(true);
  }

  /* ---------- Tabs (shared) ---------- */
  function initTabs(list, onSelect) {
    if (!list) return;
    const tabs = $$('[role="tab"]', list);
    const select = (tab, focus) => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      if (focus) tab.focus();
      onSelect(tab);
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => { if (tab.getAttribute('aria-selected') !== 'true') select(tab, false); });
      tab.addEventListener('keydown', e => {
        const keys = { ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i - 1 + tabs.length) % tabs.length, Home: 0, End: tabs.length - 1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        select(tabs[keys[e.key]], true);
      });
    });
  }

  const replayEntrance = el => {
    if (!el || reduced()) return;
    el.classList.remove('is-entering');
    void el.offsetWidth;
    el.classList.add('is-entering');
  };

  /* ---------- Benchmark race ---------- */
  function initBenchmark() {
    const list = $('#race');
    const panel = $('#bench-panel');
    const caption = $('#bench-caption');
    const speedup = $('#bench-x');
    const replay = $('#bench-replay');
    if (!list || !panel) return;
    const rows = $$('.race__row', list);
    const bars = rows.map(r => $('.race__bar', r));
    const clocks = rows.map(r => $('.race__time', r));

    let scenario = 'cold';
    let raf = 0;
    let start = 0;
    let elapsed = 0;
    let running = false;
    let inView = false;

    const times = () => SCENARIOS[scenario].times;
    const slowest = () => Math.max(...times());

    function paint(t) {
      const data = times();
      const max = slowest();
      rows.forEach((row, i) => {
        const value = Math.min(t, data[i]);
        const done = t >= data[i];
        bars[i].style.setProperty('--w', (value / max).toFixed(4));
        clocks[i].textContent = secs(value);
        row.classList.toggle('is-done', done);
        row.classList.toggle('is-running', !done && t > 0);
      });
    }

    function updateSpeedup() {
      if (speedup) speedup.textContent = num(slowest() / times()[0]) + '×';
    }

    function stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      running = false;
    }

    function showFinal() { stop(); paint(Infinity); }

    function frame(now) {
      if (!start) start = now - elapsed;
      elapsed = now - start;
      paint((elapsed / RACE_MS) * slowest());
      if (elapsed < RACE_MS) raf = requestAnimationFrame(frame);
      else { raf = 0; running = false; paint(Infinity); }
    }

    function race() {
      stop();
      elapsed = 0;
      start = 0;
      running = true;
      paint(0);
      if (!document.hidden) raf = requestAnimationFrame(frame);
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
      else if (!document.hidden && running && !raf) { start = 0; raf = requestAnimationFrame(frame); }
    });

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        const visible = entry.isIntersecting;
        if (visible && !inView) { if (reduced()) showFinal(); else race(); }
        if (!visible && inView && running) showFinal();
        inView = visible;
      }, { threshold: RACE_THRESHOLD }).observe(list);
      if (!reduced()) paint(0);
    }

    initTabs($('#bench-tabs'), tab => {
      scenario = tab.dataset.scenario;
      panel.setAttribute('aria-labelledby', tab.id);
      if (caption) caption.textContent = T(SCENARIOS[scenario].caption);
      updateSpeedup();
      replayEntrance(panel);
      if (reduced() || !inView) showFinal();
      else race();
    });

    if (replay) replay.addEventListener('click', race);
    updateSpeedup();
  }

  /* ---------- Plugin filter ---------- */
  function initPlugins() {
    const chips = $$('#plugin-filters .chip');
    const cards = $$('#plugin-grid .plugin');
    if (!chips.length || !cards.length) return;
    chips.forEach(chip => chip.addEventListener('click', () => {
      const filter = chip.dataset.filter;
      chips.forEach(c => c.setAttribute('aria-pressed', String(c === chip)));
      let shown = 0;
      cards.forEach(card => {
        const show = filter === 'all' || card.dataset.cat === filter;
        card.hidden = !show;
        if (show) {
          card.style.setProperty('--d', Math.min(shown, 8) * 40 + 'ms');
          replayEntrance(card);
          shown++;
        }
      });
      announce(T('{n} plugins shown').replace('{n}', String(shown)));
    }));
  }

  /* ---------- Config viewer ---------- */
  const escapeHtml = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const token = (cls, s) => (s ? '<span class="tk-' + cls + '">' + escapeHtml(s) + '</span>' : '');

  // Strings, numbers, booleans and punctuation. In YAML, leftover bare words are plain scalars, shown as strings.
  function highlightValue(value, bareIsString) {
    const re = /("[^"]*")|((?<![\w.-])-?\d+(?:\.\d+)?(?![\w.-]))|\b(true|false)\b|([[\],=])/g;
    const plain = s => (bareIsString && s.trim() ? token('s', s) : escapeHtml(s));
    let out = '';
    let last = 0;
    for (const m of value.matchAll(re)) {
      out += plain(value.slice(last, m.index));
      out += m[1] ? token('s', m[1]) : m[2] ? token('n', m[2]) : m[3] ? token('b', m[3]) : token('p', m[4]);
      last = m.index + m[0].length;
    }
    return out + plain(value.slice(last));
  }

  function yamlLine(l) {
    if (/^\s*#/.test(l)) return token('c', l);
    let m = l.match(/^(\s*)(- )?([\w.-]+)(:)(.*)$/);
    if (m) return escapeHtml(m[1]) + token('p', m[2] || '') + token('k', m[3]) + token('p', m[4]) + highlightValue(m[5], true);
    m = l.match(/^(\s*)(- )(.*)$/);
    if (m) return escapeHtml(m[1]) + token('p', m[2]) + highlightValue(m[3], true);
    return escapeHtml(l);
  }

  function tomlLine(l) {
    if (/^\s*#/.test(l)) return token('c', l);
    if (/^\s*\[[^\]]+\]\s*$/.test(l)) return token('h', l);
    const m = l.match(/^(\s*)([\w.-]+)(\s*=\s*)(.*)$/);
    if (m) return escapeHtml(m[1]) + token('k', m[2]) + token('p', m[3]) + highlightValue(m[4], false);
    return escapeHtml(l);
  }

  function highlight(code) {
    const raw = code.textContent.replace(/\n$/, '');
    const fn = code.dataset.lang === 'toml' ? tomlLine : yamlLine;
    code.dataset.raw = raw;
    code.innerHTML = raw.split('\n')
      .map((l, i) => '<span class="ln" data-line="' + (i + 1) + '">' + (fn(l) || ' ') + '</span>')
      .join('');
  }

  function initConfig() {
    const panels = { yaml: $('#cfg-yaml'), toml: $('#cfg-toml') };
    const file = $('#cfg-file');
    const notes = $$('#cfg-notes .note');
    if (!panels.yaml || !panels.toml) return;
    $$('code[data-lang]', $('.codewin')).forEach(highlight);

    let lang = 'yaml';
    let pinned = null;
    let preview = null;

    function applyHighlight() {
      const note = preview || pinned;
      const range = note ? (note.dataset[lang] || '').split('-').map(Number) : null;
      $$('.ln', panels[lang]).forEach(ln => {
        const n = Number(ln.dataset.line);
        ln.classList.toggle('is-hl', !!range && n >= range[0] && n <= range[1]);
      });
    }

    initTabs($('#cfg-tabs'), tab => {
      lang = tab.dataset.lang;
      Object.entries(panels).forEach(([key, panel]) => { panel.hidden = key !== lang; });
      if (file) file.textContent = 'forgeline.' + lang;
      replayEntrance(panels[lang]);
      applyHighlight();
    });

    notes.forEach(note => {
      const enter = () => { preview = note; applyHighlight(); };
      const leave = () => { if (preview === note) preview = null; applyHighlight(); };
      note.addEventListener('pointerenter', enter);
      note.addEventListener('pointerleave', leave);
      note.addEventListener('focus', enter);
      note.addEventListener('blur', leave);
      note.addEventListener('click', () => {
        pinned = pinned === note ? null : note;
        notes.forEach(n => n.setAttribute('aria-pressed', String(n === pinned)));
        applyHighlight();
      });
    });
  }

  /* ---------- Contributor avatars (decorative) ---------- */
  function initAvatars() {
    const wall = $('#avatars');
    if (!wall) return;
    const frag = document.createDocumentFragment();
    AVATAR_INITIALS.forEach((initials, i) => {
      const av = document.createElement('span');
      const a = AVATAR_COLORS[i % AVATAR_COLORS.length];
      const b = AVATAR_COLORS[(i * 3 + 2) % AVATAR_COLORS.length];
      av.className = 'av';
      av.textContent = initials;
      av.style.background = 'linear-gradient(135deg, rgb(' + a + '), rgb(' + b + '))';
      frag.appendChild(av);
    });
    wall.prepend(frag);
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    const items = $$('[data-reveal]');
    if (!items.length || !('IntersectionObserver' in window) || reduced()) return;
    items.forEach(el => {
      const siblings = Array.from(el.parentElement.children).filter(c => c.hasAttribute('data-reveal'));
      el.style.setProperty('--d', Math.min(siblings.indexOf(el), 4) * 90 + 'ms');
    });
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    items.forEach(el => io.observe(el));
  }

  initNav();
  initCopyButtons();
  initShipBar();
  initTerminal();
  initBenchmark();
  initPlugins();
  initConfig();
  initAvatars();
  initReveal();
})();
