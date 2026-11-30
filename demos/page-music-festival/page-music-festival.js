'use strict';

(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-festival]';
  const TEMPO_BPM = 124;            // tempo of the horizon pulse
  const EQ_BARS = 72;               // bars across the 1600-unit horizon
  const EQ_MAX_HEIGHT = 230;        // tallest bar, in SVG units
  const EQ_SPREAD = 360;            // distance from the sun over which bars stay tall
  const STATIC_BEAT_PHASE = 0.18;   // beat phase of the still frame (reduced motion, first paint)
  const VIEW_WIDTH = 1600;          // must match the hero SVG viewBox
  const HORIZON_Y = 600;
  const SUN_X = 1180;
  const SUN_Y = 560;
  const DOORS_OPEN = '2026-06-19T16:00:00+02:00';
  const FESTIVAL_END = '2026-06-22T02:00:00+02:00';  // gates close after Sunday's last set
  // Demo only: once FESTIVAL_END has passed, the countdown runs from this lead instead of resting at zero.
  // Set it to 0 in production to show zeros after the event.
  const PREVIEW_LEAD_MS = ((23 * 24 + 7) * 60 + 42) * 60 * 1000;
  const DAY_START_HOUR = 14;        // left edge of the timeline
  const DAY_HOURS = 12;             // timeline length; 14:00 to 02:00
  const SLOT_MINUTES = 30;          // one grid column; DAY_HOURS * 60 / SLOT_MINUTES must equal the 24 columns in the CSS
  const SUNSET = '22:14';
  const BOOKING_FEE = 4.5;          // per ticket
  const CURRENCY = 'EUR';
  const CHECKOUT_HOLD_MS = 900;
  const FLASH_MS = 1800;

  // Stage and artist names are proper nouns: they stay in English and carry translate="no".
  // Genres go through kxT, so a genre with a natural Portuguese name can be translated in pt.js.
  const STAGES = [
    { id: 'sunfield', name: 'Sunfield' },
    { id: 'tidepool', name: 'Tidepool' },
    { id: 'hollow', name: 'The Hollow', closedNote: 'The Hollow opens Saturday at 17:00' },
  ];
  const HEADLINERS = ['Halvoryn Static', 'Mirevale', 'Oro & the Vantides'];
  // day, stage, start, end, artist, genre. Times before noon belong to the night after.
  const SETS = [
    ['fri', 'tidepool', '14:00', '15:30', 'Sandeli Club', 'deep house'],
    ['fri', 'sunfield', '15:00', '16:30', 'Pale Signal', 'ambient'],
    ['fri', 'tidepool', '16:00', '17:30', 'Ama Rosette', 'afro house'],
    ['fri', 'sunfield', '18:30', '20:00', 'Cassia Moor', 'melodic techno'],
    ['fri', 'tidepool', '19:00', '20:30', 'Kip Varga', 'breaks'],
    ['fri', 'sunfield', '20:30', '22:00', 'Neon Fathom', 'electro'],
    ['fri', 'sunfield', '22:30', '00:30', 'Halvoryn Static', 'melodic techno'],
    ['fri', 'tidepool', '00:00', '02:00', 'Mosswire', 'drum & bass'],
    ['sat', 'tidepool', '14:30', '16:00', 'Fenn & Ivo', 'deep house'],
    ['sat', 'sunfield', '15:00', '16:30', 'Quill Kahale', 'downtempo'],
    ['sat', 'tidepool', '17:00', '18:30', 'Static Orchard', 'breaks'],
    ['sat', 'hollow', '18:00', '20:00', 'Dusk Arcana', 'ambient'],
    ['sat', 'sunfield', '19:00', '20:30', 'Tessaract Bloom', 'electro'],
    ['sat', 'tidepool', '20:30', '22:00', 'Juno Ferro', 'UK garage'],
    ['sat', 'sunfield', '23:00', '01:00', 'Mirevale', 'melodic techno'],
    ['sat', 'hollow', '00:30', '02:00', 'Velvet Parallax', 'electro'],
    ['sun', 'tidepool', '14:00', '15:30', 'Yelena Brisk', 'UK garage'],
    ['sun', 'sunfield', '15:00', '16:30', 'Marigold Loop', 'downtempo'],
    ['sun', 'tidepool', '16:30', '18:00', 'Sora Delacroix', 'afro house'],
    ['sun', 'hollow', '17:00', '19:00', 'Rhea Solberg', 'ambient'],
    ['sun', 'tidepool', '18:30', '20:00', 'Saltwater Arcade', 'house'],
    ['sun', 'sunfield', '19:30', '21:00', 'Glassveil Kids', 'house'],
    ['sun', 'sunfield', '21:30', '23:30', 'Oro & the Vantides', 'house'],
    ['sun', 'hollow', '23:30', '01:30', 'Tinman Coast', 'drum & bass'],
  ].map(([day, stage, from, to, artist, genre]) => ({
    id: `${day}-${slugify(artist)}`, day, stage, from, to,
    start: toMinutes(from), end: toMinutes(to), artist, genre,
    headliner: HEADLINERS.includes(artist),
  }));

  /* ---------- Shared helpers ---------- */
  const root = document.querySelector(ROOT_SELECTOR);
  if (!root) return;

  const t = typeof window.kxT === 'function' ? window.kxT : s => s;
  const controller = new AbortController();
  const on = (target, type, fn, opts) => target.addEventListener(type, fn, { ...opts, signal: controller.signal });
  const teardown = [];
  const hasIO = 'IntersectionObserver' in window;
  const reduceMQ = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const prefersReduced = () => !!(reduceMQ && reduceMQ.matches);
  const onReducedChange = fn => {
    if (reduceMQ && typeof reduceMQ.addEventListener === 'function') on(reduceMQ, 'change', fn);
  };

  function slugify(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }
  function toMinutes(hhmm) {
    const [h, m] = hhmm.split(':').map(Number);
    return (h < 12 ? h + 24 : h) * 60 + m;
  }
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }
  function properNoun(tag, className, text) {
    const el = make(tag, className, text);
    el.translate = false;
    return el;
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    const nav = root.querySelector('[data-nav]');
    if (!nav) return;
    const toggle = nav.querySelector('[data-nav-toggle]');
    const links = [...nav.querySelectorAll('[data-nav-links] a')];

    const setOpen = open => {
      nav.classList.toggle('is-open', open);
      if (toggle) toggle.setAttribute('aria-expanded', String(open));
    };
    if (toggle) on(toggle, 'click', () => setOpen(!nav.classList.contains('is-open')));
    links.forEach(a => on(a, 'click', () => setOpen(false)));
    on(document, 'keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); toggle && toggle.focus(); }
    });

    const syncScrolled = () => nav.classList.toggle('is-scrolled', window.scrollY > 8);
    on(window, 'scroll', syncScrolled, { passive: true });
    syncScrolled();

    if (!hasIO) return;
    const byId = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(a => a.removeAttribute('aria-current'));
        const link = byId.get(entry.target.id);
        if (link) link.setAttribute('aria-current', 'true');
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    byId.forEach((_, id) => { const sec = document.getElementById(id); if (sec) io.observe(sec); });
    teardown.push(() => io.disconnect());
  }

  /* ---------- Hero horizon: audio-free equalizer ---------- */
  function initHorizon() {
    const svg = root.querySelector('[data-horizon]');
    const eq = svg && svg.querySelector('[data-eq]');
    if (!eq) return;
    const NS = 'http://www.w3.org/2000/svg';
    const halo = svg.querySelector('[data-halo]');
    const glow = svg.querySelector('[data-glow]');
    const hline = svg.querySelector('[data-hline]');
    const ripples = [...svg.querySelectorAll('[data-ripple]')];
    const ripplesX = ripples.map(r => Number(r.getAttribute('x')));
    const dot = root.querySelector('[data-beat-dot]');
    const toggle = root.querySelector('[data-motion-toggle]');
    const toggleLabel = toggle && toggle.querySelector('[data-motion-label]');
    const hero = root.querySelector('[data-hero]');

    const step = VIEW_WIDTH / EQ_BARS;
    const barWidth = step * 0.56;
    const seed = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    const bars = [];
    for (let i = 0; i < EQ_BARS; i++) {
      const cx = step * (i + 0.5);
      const rect = document.createElementNS(NS, 'rect');
      rect.setAttribute('x', (cx - barWidth / 2).toFixed(1));
      rect.setAttribute('width', barWidth.toFixed(1));
      rect.setAttribute('rx', (barWidth / 2).toFixed(1));
      eq.appendChild(rect);
      bars.push({
        rect,
        env: 0.14 + 0.86 * Math.exp(-(((cx - SUN_X) / EQ_SPREAD) ** 2)),
        a: seed(i + 1),
        b: seed(i + 101),
        offset: i * 0.6,
      });
    }

    // One beat = a kick with an exponential decay, plus an off-beat hat and a slow shimmer.
    function draw(ms) {
      const s = ms / 1000;
      const beat = s * TEMPO_BPM / 60;
      const kick = Math.exp(-(beat % 1) * 5.5);
      const hat = Math.exp(-((beat * 2) % 1) * 9);
      for (const bar of bars) {
        const level = 0.2 + 0.58 * kick * (0.55 + 0.45 * bar.a) + 0.14 * hat * bar.b + 0.08 * Math.sin(s * 2.3 + bar.offset);
        const h = 6 + EQ_MAX_HEIGHT * bar.env * Math.max(0, level);
        bar.rect.setAttribute('y', (HORIZON_Y - h).toFixed(1));
        bar.rect.setAttribute('height', h.toFixed(1));
      }
      if (halo) {
        halo.setAttribute('transform', `translate(${SUN_X} ${SUN_Y}) scale(${(1 + 0.05 * kick).toFixed(3)}) translate(${-SUN_X} ${-SUN_Y})`);
        halo.setAttribute('opacity', (0.35 + 0.55 * kick).toFixed(2));
      }
      if (glow) glow.setAttribute('opacity', (0.55 + 0.4 * kick).toFixed(2));
      if (hline) hline.setAttribute('opacity', (0.35 + 0.65 * kick).toFixed(2));
      ripples.forEach((r, k) => r.setAttribute('x', (ripplesX[k] + Math.sin(s * 0.9 + k * 1.7) * 14).toFixed(1)));
      if (dot) dot.style.transform = `scale(${(0.8 + 0.4 * kick).toFixed(3)})`;
    }
    const staticTime = STATIC_BEAT_PHASE * 60 / TEMPO_BPM * 1000;
    const drawStatic = () => { draw(staticTime); if (dot) dot.style.transform = ''; };

    let raf = 0;
    let visible = true;
    let paused = false;
    const frame = now => { draw(now); raf = requestAnimationFrame(frame); };
    function sync() {
      const run = visible && !document.hidden && !paused && !prefersReduced();
      if (run && !raf) raf = requestAnimationFrame(frame);
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (prefersReduced()) drawStatic();
    }

    drawStatic();
    if (toggle) {
      on(toggle, 'click', () => {
        paused = !paused;
        toggle.setAttribute('aria-pressed', String(paused));
        if (toggleLabel) toggleLabel.textContent = t(paused ? 'Play motion' : 'Pause motion');
        root.classList.toggle('sd--paused', paused);
        sync();
      });
    }
    on(document, 'visibilitychange', sync);
    onReducedChange(sync);
    if (hasIO && hero) {
      const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
      io.observe(hero);
      teardown.push(() => io.disconnect());
    }
    sync();
    teardown.push(() => { if (raf) cancelAnimationFrame(raf); raf = 0; });
  }

  /* ---------- Countdown: to doors opening, then to gates closing ---------- */
  function initCountdown() {
    const box = root.querySelector('[data-countdown]');
    if (!box) return;
    const cells = {};
    box.querySelectorAll('[data-cd]').forEach(el => { cells[el.dataset.cd] = el; });
    const status = box.querySelector('[data-cd-status]');
    const timerEl = box.querySelector('[data-cd-timer]');
    const beforeStatus = status ? status.textContent.trim() : '';
    const beforeLabel = timerEl ? timerEl.getAttribute('aria-label') : '';
    const open = Date.parse(DOORS_OPEN);
    const end = Date.parse(FESTIVAL_END);
    const startedAt = Date.now();
    let state = '';
    let timer = 0;

    const clock = () => {
      const now = Date.now();
      return now >= end && PREVIEW_LEAD_MS > 0 ? open - PREVIEW_LEAD_MS + (now - startedAt) : now;
    };
    const setCell = (key, value) => {
      const el = cells[key];
      if (!el || el.textContent === value) return;
      el.textContent = value;
      if (prefersReduced()) return;
      el.classList.remove('is-tick');
      void el.offsetWidth; // restart the keyframe on every change
      el.classList.add('is-tick');
    };
    const pad = n => String(n).padStart(2, '0');

    function setState(next) {
      if (next === state) return;
      state = next;
      box.dataset.state = next;
      const live = next === 'live';
      if (status) status.textContent = t(live ? 'Doors are open. The drift is on.' : beforeStatus);
      if (timerEl) timerEl.setAttribute('aria-label', t(live ? 'Countdown to the gates closing' : beforeLabel));
    }

    function tick() {
      const now = clock();
      const live = now >= open;
      setState(live ? 'live' : 'before');
      let left = Math.max(0, Math.floor(((live ? end : open) - now) / 1000));
      const days = Math.floor(left / 86400); left -= days * 86400;
      const hours = Math.floor(left / 3600); left -= hours * 3600;
      const minutes = Math.floor(left / 60);
      setCell('days', pad(days));
      setCell('hours', pad(hours));
      setCell('minutes', pad(minutes));
      setCell('seconds', pad(left - minutes * 60));
    }
    const start = () => { if (!timer) timer = setInterval(tick, 1000); };
    const stop = () => { clearInterval(timer); timer = 0; };
    tick();
    start();
    // The interval stops while the tab is hidden and catches up on return.
    on(document, 'visibilitychange', () => { if (document.hidden) stop(); else { tick(); start(); } });
    teardown.push(stop);
  }

  /* ---------- Marquee band: paused off screen ---------- */
  function initBand() {
    const band = root.querySelector('[data-band]');
    if (!band || !hasIO) return;
    const io = new IntersectionObserver(([entry]) => band.classList.toggle('is-offscreen', !entry.isIntersecting));
    io.observe(band);
    teardown.push(() => io.disconnect());
  }

  /* ---------- Scroll reveal ---------- */
  function initReveal() {
    if (!hasIO || prefersReduced()) return;
    const items = [...root.querySelectorAll('[data-reveal]')];
    const groups = new Map();
    items.forEach(el => {
      const n = groups.get(el.parentElement) || 0;
      el.style.setProperty('--i', String(Math.min(n, 8)));
      groups.set(el.parentElement, n + 1);
    });
    root.classList.add('sd--anim');
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(el => io.observe(el));
    onReducedChange(() => { if (prefersReduced()) { items.forEach(el => el.classList.add('is-in')); io.disconnect(); } });
    teardown.push(() => io.disconnect());
  }

  /* ---------- Schedule: day tabs, stage filter, timeline or agenda ---------- */
  function initSchedule() {
    const sec = root.querySelector('[data-schedule]');
    if (!sec) return null;
    const grid = sec.querySelector('[data-sched-grid]');
    const scroller = sec.querySelector('[data-sched-scroll]');
    const panel = sec.querySelector('[data-sched-panel]');
    const empty = sec.querySelector('[data-sched-empty]');
    const savedOut = sec.querySelector('[data-saved]');
    const tabs = [...sec.querySelectorAll('[data-day]')];
    const filters = [...sec.querySelectorAll('[data-stage]')];
    const state = { day: 'fri', stage: 'all' };
    const saved = new Set();
    const dayStart = DAY_START_HOUR * 60;
    const sunsetMin = toMinutes(SUNSET);
    const pct = min => ((min - dayStart) / (DAY_HOURS * 60)) * 100;
    const col = min => 2 + Math.round((min - dayStart) / SLOT_MINUTES);
    const starSVG = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M8 1.8l1.9 3.9 4.3.6-3.1 3 .7 4.3L8 11.6l-3.8 2 .7-4.3-3.1-3 4.3-.6Z"/></svg>';

    function syncControls() {
      tabs.forEach(tab => {
        const selected = tab.dataset.day === state.day;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      filters.forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.stage === state.stage)));
      panel.setAttribute('aria-labelledby', `sd-tab-${state.day}`);
    }

    function sunsetMarker() {
      const marker = make('div', 'sched__sunset');
      marker.setAttribute('role', 'listitem');
      marker.style.setProperty('--x', `${pct(sunsetMin).toFixed(2)}%`);
      const line = make('span', 'sched__sunset-line');
      line.setAttribute('aria-hidden', 'true');
      marker.append(line, make('span', 'sched__sunset-label', `${t('Sunset')} ${SUNSET}`));
      return marker;
    }

    function setItem(set, row) {
      const item = make('div', `set set--${set.stage}${set.headliner ? ' set--headliner' : ''}`);
      item.setAttribute('role', 'listitem');
      item.dataset.set = set.id;
      item.tabIndex = -1;
      item.style.gridRow = String(row + 2);
      item.style.gridColumn = `${col(set.start)} / ${col(set.end)}`;

      const time = make('p', 'set__time');
      time.append(make('span', 'set__start', set.from), make('span', 'set__end', `–${set.to}`));
      const nameId = `sd-set-${set.id}`;
      const name = properNoun('p', 'set__name', set.artist);
      name.id = nameId;
      const meta = make('p', 'set__meta');
      if (set.headliner) meta.append(make('span', 'set__chip', t('Headliner')));
      const stage = STAGES.find(s => s.id === set.stage);
      meta.append(
        properNoun('span', 'set__stage', stage.name),
        make('span', 'set__sep', '·'),
        properNoun('span', 'set__genre', t(set.genre)),
      );

      const save = make('button', 'set__save');
      save.type = 'button';
      save.dataset.save = set.id;
      save.setAttribute('aria-pressed', String(saved.has(set.id)));
      save.setAttribute('aria-labelledby', `sd-save-label ${nameId}`);
      save.innerHTML = starSVG;

      item.append(time, name, meta, save);
      return item;
    }

    function render() {
      const stages = state.stage === 'all' ? STAGES : STAGES.filter(s => s.id === state.stage);
      const sets = SETS
        .filter(s => s.day === state.day && stages.some(st => st.id === s.stage))
        .sort((a, b) => a.start - b.start);
      grid.replaceChildren();
      empty.hidden = sets.length > 0;
      scroller.hidden = sets.length === 0;
      if (!sets.length) return;
      grid.style.setProperty('--rows', String(stages.length));

      const frag = document.createDocumentFragment();
      const ruler = make('div', 'sched__ruler');
      ruler.setAttribute('aria-hidden', 'true');
      for (let h = 0; h <= DAY_HOURS; h += 2) {
        const label = make('span', 'sched__hour', `${String((DAY_START_HOUR + h) % 24).padStart(2, '0')}:00`);
        label.style.left = `${(h / DAY_HOURS) * 100}%`;
        ruler.append(label);
      }
      const lines = make('div', 'sched__lines');
      lines.setAttribute('aria-hidden', 'true');
      frag.append(ruler, lines);

      stages.forEach((stage, i) => {
        const label = make('div', `sched__stage sched__stage--${stage.id}`);
        label.setAttribute('aria-hidden', 'true');
        label.style.gridRow = String(i + 2);
        label.append(make('span', 'sw'), properNoun('span', '', stage.name));
        frag.append(label);
        if (!sets.some(s => s.stage === stage.id)) {
          const note = make('p', 'sched__closed', t(stage.closedNote || 'No sets on this stage today.'));
          note.setAttribute('role', 'listitem');
          note.style.gridRow = String(i + 2);
          frag.append(note);
        }
      });

      let sunsetPlaced = false;
      sets.forEach(set => {
        if (!sunsetPlaced && set.start > sunsetMin) { frag.append(sunsetMarker()); sunsetPlaced = true; }
        frag.append(setItem(set, stages.findIndex(s => s.id === set.stage)));
      });
      if (!sunsetPlaced) frag.append(sunsetMarker());
      grid.append(frag);
    }

    function updateSaved() {
      const n = saved.size;
      savedOut.textContent = n === 0
        ? t('No sets starred yet. Tap the star on any set to build your plan.')
        : n === 1 ? t('1 set in your plan') : `${n} ${t('sets in your plan')}`;
      savedOut.classList.toggle('has-saved', n > 0);
    }

    function selectDay(day, focus) {
      state.day = day;
      syncControls();
      render();
      if (focus) { const tab = tabs.find(x => x.dataset.day === day); if (tab) tab.focus(); }
    }

    tabs.forEach((tab, i) => {
      on(tab, 'click', () => selectDay(tab.dataset.day, false));
      on(tab, 'keydown', e => {
        const keys = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        selectDay(tabs[(keys[e.key] + tabs.length) % tabs.length].dataset.day, true);
      });
    });
    filters.forEach(btn => on(btn, 'click', () => { state.stage = btn.dataset.stage; syncControls(); render(); }));
    const showAll = sec.querySelector('[data-show-all]');
    if (showAll) on(showAll, 'click', () => {
      state.stage = 'all'; syncControls(); render();
      const btn = filters.find(f => f.dataset.stage === 'all'); if (btn) btn.focus();
    });
    on(grid, 'click', e => {
      const btn = e.target.closest('[data-save]');
      if (!btn) return;
      const id = btn.dataset.save;
      if (saved.has(id)) saved.delete(id); else saved.add(id);
      btn.setAttribute('aria-pressed', String(saved.has(id)));
      updateSaved();
    });

    const scrollBehavior = () => (prefersReduced() ? 'auto' : 'smooth');

    function flash(node) {
      node.classList.remove('is-flash');
      void node.offsetWidth;
      node.classList.add('is-flash');
      const timer = setTimeout(() => node.classList.remove('is-flash'), FLASH_MS);
      teardown.push(() => clearTimeout(timer));
    }

    syncControls();
    render();

    return {
      focusArtist(name) {
        const set = SETS.find(s => s.artist === name);
        if (!set) return false;
        state.day = set.day;
        if (state.stage !== 'all' && state.stage !== set.stage) state.stage = 'all';
        syncControls();
        render();
        const node = grid.querySelector(`[data-set="${set.id}"]`);
        if (!node) return false;
        node.scrollIntoView({ behavior: scrollBehavior(), block: 'center', inline: 'center' });
        node.focus({ preventScroll: true });
        flash(node);
        return true;
      },
      showStage(stageId) {
        state.stage = stageId;
        if (!SETS.some(s => s.day === state.day && s.stage === stageId)) {
          const first = SETS.find(s => s.stage === stageId);
          if (first) state.day = first.day;
        }
        syncControls();
        render();
        sec.scrollIntoView({ behavior: scrollBehavior(), block: 'start' });
        const btn = filters.find(f => f.dataset.stage === stageId);
        if (btn) btn.focus({ preventScroll: true });
      },
    };
  }

  /* ---------- Lineup: jump to the artist's set ---------- */
  function initLineup(schedule) {
    const list = root.querySelector('[data-lineup]');
    if (!list || !schedule) return;
    on(list, 'click', e => {
      const link = e.target.closest('[data-artist]');
      if (link && schedule.focusArtist(link.dataset.artist)) e.preventDefault();
    });
  }

  /* ---------- Site map: zones and popover ---------- */
  function initMap(schedule) {
    const wrap = root.querySelector('[data-map]');
    if (!wrap) return;
    const canvas = wrap.querySelector('[data-map-canvas]');
    const pop = wrap.querySelector('[data-map-pop]');
    const popNum = pop.querySelector('[data-pop-num]');
    const popTitle = pop.querySelector('[data-pop-title]');
    const popBody = pop.querySelector('[data-pop-body]');
    const popStage = pop.querySelector('[data-pop-stage]');
    const popClose = pop.querySelector('[data-pop-close]');
    const zones = [...wrap.querySelectorAll('.zone[data-zone]')];
    const legend = [...wrap.querySelectorAll('[data-zone-btn]')];
    let current = null;
    let trigger = null;

    function position() {
      if (!current || getComputedStyle(pop).position === 'static') return;
      const zone = zones.find(z => z.dataset.zone === current);
      const pin = zone && zone.querySelector('[data-pin]');
      if (!pin) return;
      const c = canvas.getBoundingClientRect();
      const r = pin.getBoundingClientRect();
      const x = r.left + r.width / 2 - c.left;
      const w = pop.offsetWidth;
      const h = pop.offsetHeight;
      const left = Math.min(Math.max(8, x - w / 2), c.width - w - 8);
      let top = r.top - c.top - h - 14;
      let place = 'above';
      if (top < 8) { top = r.bottom - c.top + 14; place = 'below'; }
      pop.style.left = `${left}px`;
      pop.style.top = `${top}px`;
      pop.style.setProperty('--arrow-x', `${Math.min(Math.max(20, x - left), w - 20)}px`);
      pop.dataset.place = place;
    }

    function open(id, from) {
      const info = wrap.querySelector(`[data-zone-info="${id}"]`);
      if (!info) return;
      current = id;
      trigger = from;
      const zone = zones.find(z => z.dataset.zone === id);
      zones.forEach(z => { const active = z === zone; z.classList.toggle('is-active', active); z.setAttribute('aria-expanded', String(active)); });
      legend.forEach(b => b.setAttribute('aria-expanded', String(b.dataset.zoneBtn === id)));
      popNum.textContent = info.dataset.num;
      if (zone) pop.style.setProperty('--z', getComputedStyle(zone).getPropertyValue('--z'));
      const heading = info.querySelector('h3');
      popTitle.textContent = heading.textContent;
      popTitle.translate = heading.translate;
      popBody.replaceChildren(...[...info.querySelectorAll('p, ul')].map(n => n.cloneNode(true)));
      popStage.hidden = !info.dataset.stage;
      popStage.dataset.stage = info.dataset.stage || '';
      pop.hidden = false;
      if (!prefersReduced()) { pop.classList.remove('is-entering'); void pop.offsetWidth; pop.classList.add('is-entering'); }
      position();
      if (getComputedStyle(pop).position === 'static') pop.scrollIntoView({ block: 'nearest', behavior: prefersReduced() ? 'auto' : 'smooth' });
    }

    function close(restoreFocus) {
      if (!current) return;
      current = null;
      pop.hidden = true;
      zones.forEach(z => { z.classList.remove('is-active'); z.setAttribute('aria-expanded', 'false'); });
      legend.forEach(b => b.setAttribute('aria-expanded', 'false'));
      if (restoreFocus && trigger) trigger.focus();
    }

    const toggle = (id, from) => (current === id ? close(false) : open(id, from));
    zones.forEach(zone => {
      on(zone, 'click', () => toggle(zone.dataset.zone, zone));
      on(zone, 'keydown', e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        toggle(zone.dataset.zone, zone);
      });
    });
    legend.forEach(btn => on(btn, 'click', () => toggle(btn.dataset.zoneBtn, btn)));
    on(popClose, 'click', () => close(true));
    on(popStage, 'click', () => {
      const stage = popStage.dataset.stage;
      close(false);
      if (schedule && stage) schedule.showStage(stage);
    });
    on(document, 'keydown', e => { if (e.key === 'Escape' && current) close(true); });
    on(document, 'pointerdown', e => {
      if (!current || pop.contains(e.target) || e.target.closest('[data-zone], [data-zone-btn]')) return;
      close(false);
    });
    on(window, 'resize', position, { passive: true });
  }

  /* ---------- Tickets: steppers and live total ---------- */
  function initTickets() {
    const sec = root.querySelector('[data-tickets]');
    if (!sec) return;
    const lines = sec.querySelector('[data-lines]');
    const emptyNote = sec.querySelector('[data-empty]');
    const subOut = sec.querySelector('[data-sub]');
    const feesOut = sec.querySelector('[data-fees]');
    const totalOut = sec.querySelector('[data-total]');
    const checkout = sec.querySelector('[data-checkout]');
    const checkoutLabel = sec.querySelector('[data-checkout-label]');
    const status = sec.querySelector('[data-status]');
    const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-IE';
    const money = new Intl.NumberFormat(locale, { style: 'currency', currency: CURRENCY });
    const checkoutText = checkoutLabel.textContent;
    let holdTimer = 0;

    const tiers = [...sec.querySelectorAll('[data-tier]')].map(el => ({
      el,
      name: el.querySelector('[data-tier-name]'),
      price: Number(el.dataset.price),
      max: Number(el.dataset.max),
      input: el.querySelector('input'),
      minus: el.querySelector('[data-step="-1"]'),
      plus: el.querySelector('[data-step="1"]'),
      qty: 0,
    }));

    function update() {
      let count = 0;
      let sub = 0;
      lines.replaceChildren();
      tiers.forEach(tier => {
        if (!tier.qty) return;
        count += tier.qty;
        sub += tier.qty * tier.price;
        const li = make('li');
        li.append(make('span', '', `${tier.qty} × ${tier.name.textContent}`), make('span', '', money.format(tier.qty * tier.price)));
        lines.append(li);
      });
      const fees = count * BOOKING_FEE;
      subOut.textContent = money.format(sub);
      feesOut.textContent = money.format(fees);
      totalOut.textContent = money.format(sub + fees);
      emptyNote.hidden = count > 0;
      lines.hidden = count === 0;
      checkout.setAttribute('aria-disabled', String(count === 0));
      status.textContent = '';
      return count;
    }

    function setQty(tier, value, writeInput = true) {
      const q = Math.max(0, Math.min(tier.max, Math.round(Number.isFinite(value) ? value : 0)));
      tier.qty = q;
      if (writeInput) tier.input.value = String(q);
      tier.minus.setAttribute('aria-disabled', String(q === 0));
      tier.plus.setAttribute('aria-disabled', String(q === tier.max));
      tier.el.classList.toggle('is-picked', q > 0);
      update();
    }

    tiers.forEach(tier => {
      on(tier.minus, 'click', () => { if (tier.qty > 0) setQty(tier, tier.qty - 1); });
      on(tier.plus, 'click', () => { if (tier.qty < tier.max) setQty(tier, tier.qty + 1); });
      on(tier.input, 'input', () => {
        if (tier.input.value === '') { setQty(tier, 0, false); return; }
        setQty(tier, Number(tier.input.value), Number(tier.input.value) > tier.max || Number(tier.input.value) < 0);
      });
      on(tier.input, 'change', () => setQty(tier, Number(tier.input.value)));
      setQty(tier, 0);
    });

    on(checkout, 'click', () => {
      const count = tiers.reduce((n, tier) => n + tier.qty, 0);
      if (!count || checkout.classList.contains('is-loading')) return;
      checkout.classList.add('is-loading');
      checkout.setAttribute('aria-busy', 'true');
      checkoutLabel.textContent = t('Holding your tickets…');
      holdTimer = setTimeout(() => {
        checkout.classList.remove('is-loading');
        checkout.removeAttribute('aria-busy');
        checkoutLabel.textContent = checkoutText;
        status.textContent = `${count} ${t(count === 1 ? 'ticket held for 10 minutes.' : 'tickets held for 10 minutes.')} ${t('This demo takes no payment.')}`;
      }, CHECKOUT_HOLD_MS);
    });
    teardown.push(() => clearTimeout(holdTimer));
  }

  /* ---------- Newsletter ---------- */
  function initNewsletter() {
    const form = root.querySelector('[data-news]');
    if (!form) return;
    const input = form.querySelector('input[type="email"]');
    const msg = form.querySelector('[data-news-msg]');
    on(form, 'submit', e => {
      e.preventDefault();
      const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value.trim());
      input.setAttribute('aria-invalid', String(!ok));
      msg.className = `news__msg ${ok ? 'is-ok' : 'is-error'}`;
      msg.textContent = t(ok ? 'You’re on the list. Watch your inbox for set times.' : 'Enter a valid email address.');
      if (ok) form.reset(); else input.focus();
    });
  }

  /* ---------- Boot and teardown ---------- */
  initNav();
  initHorizon();
  initCountdown();
  initBand();
  initReveal();
  const schedule = initSchedule();
  initLineup(schedule);
  initMap(schedule);
  initTickets();
  initNewsletter();

  function destroy() {
    controller.abort();
    teardown.splice(0).forEach(fn => fn());
  }
  window.addEventListener('pagehide', e => { if (!e.persisted) destroy(); }, { once: true });
})();
