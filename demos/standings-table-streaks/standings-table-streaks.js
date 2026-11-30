'use strict';

(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-standings]';
  const TEMPLATE_ID = 'standings-template';
  const PLAYOFF_SEEDS = 6;         // seeds 1-6 go straight to the playoffs
  const PLAYIN_SEEDS = 10;         // seeds 7-10 play in
  const HOT_STREAK = 5;            // streaks of this length or longer get the solid pill
  const FLIP_MS = 560;             // row travel time after a sort
  const ENTER_MS = 420;            // fade-in of rows that were not on screen before
  const ENTER_STAGGER_MS = 26;
  const ENTER_STAGGER_CAP = 14;    // rows after this one share the last delay
  const EASE = 'cubic-bezier(.22,1,.36,1)';
  const LOAD_MS = 2400;            // skeleton time in the loading variant
  const SKELETON_ROWS = 8;
  const VISIBLE_THRESHOLD = 0.3;

  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const reduceMotion = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  const canAnimate = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function';

  /* ---------- Data ---------- */
  // [city, mascot, monogram, crest color, sash color, W, L, home W, home L, last 10 oldest first, clinched]
  const CONFERENCES = {
    east: [
      ['Harrowbay', 'Gulls', 'HB', '#1D4ED8', '#7DD3FC', 52, 18, 29, 6, 'WLWWLWWWWW', true],
      ['Saltmarsh', 'Herons', 'SH', '#0F766E', '#5EEAD4', 50, 20, 27, 8, 'WWWLWWLWLW', true],
      ['Cape Verity', 'Mariners', 'CV', '#1E3A8A', '#FBBF24', 48, 21, 26, 9, 'WWWWLWWWLL', true],
      ['Port Alder', 'Tides', 'PA', '#6D28D9', '#67E8F9', 46, 24, 25, 10, 'WLWWWWWWWW', true],
      ['Driftmere', 'Foxes', 'DF', '#C2410C', '#FDBA74', 41, 29, 23, 12, 'LWLWWLWLWW', false],
      ['Lantern Point', 'Owls', 'LP', '#1F2937', '#FACC15', 40, 30, 22, 13, 'WLLWLWWLLL', false],
      ['Kelp City', 'Otters', 'KC', '#15803D', '#BEF264', 38, 32, 21, 14, 'WWLWWLWWLW', false],
      ['Brinehaven', 'Pilots', 'BH', '#0369A1', '#FB7185', 37, 33, 20, 15, 'LLWLWWWWLL', false],
      ['Cormorant Cove', 'Divers', 'CC', '#334155', '#38BDF8', 36, 34, 19, 16, 'WLWLWLWLWW', false],
      ['Seaglass', 'Comets', 'SG', '#BE185D', '#FBCFE8', 34, 35, 18, 17, 'LWWLLWLWWW', false],
      ['Northjetty', 'Wolves', 'NJ', '#475569', '#E2E8F0', 32, 38, 19, 16, 'LLWLLWLLWL', false],
      ['Palisand', 'Rays', 'PR', '#0E7490', '#FDE047', 29, 41, 16, 19, 'WLLLLWLLLL', false],
      ['Grayhaven', 'Sentinels', 'GH', '#57534E', '#FB923C', 25, 44, 14, 20, 'LLWLLLWLLL', false],
      ['Tidewick', 'Royals', 'TR', '#5B21B6', '#FACC15', 22, 48, 13, 22, 'LWLLWLLLLL', false],
      ['Shellbridge', 'Anchors', 'SA', '#9F1239', '#FDA4AF', 18, 52, 11, 24, 'LLLLWLLLLW', false],
    ],
    west: [
      ['Redcairn', 'Condors', 'RC', '#B91C1C', '#FCA5A5', 54, 16, 30, 5, 'WWWLWWWWWW', true],
      ['Calderra', 'Sunbirds', 'MA', '#9A3412', '#FCD34D', 51, 19, 28, 7, 'WLWWWLWWWL', true],
      ['Glasspeak', 'Falcons', 'GF', '#0369A1', '#BAE6FD', 49, 21, 26, 9, 'LWWWWLLWWW', true],
      ['Emberline', 'Lynx', 'EL', '#B45309', '#FDE68A', 45, 25, 24, 11, 'WWLWLWWLWW', false],
      ['Quartz Basin', 'Miners', 'QB', '#4C1D95', '#C4B5FD', 43, 27, 25, 10, 'WLWLWWWWLW', false],
      ['Juniper Ridge', 'Elk', 'JR', '#166534', '#BEF264', 41, 29, 22, 13, 'LWLLWLWWLL', false],
      ['Ironvale', 'Rangers', 'IR', '#1F2937', '#F87171', 39, 31, 23, 12, 'WWWLWLWWWW', false],
      ['Dune Harbor', 'Scorpions', 'DH', '#C2410C', '#FED7AA', 38, 32, 20, 15, 'LWLWLWLWLL', false],
      ['Blue Mesa', 'Hawks', 'BM', '#1D4ED8', '#93C5FD', 36, 33, 20, 14, 'WLLWWLLWLW', false],
      ['Silverpine', 'Ghosts', 'SP', '#52525B', '#E4E4E7', 35, 35, 19, 16, 'LLLWWLWLLL', false],
      ['Copperline', 'Rattlers', 'CR', '#92400E', '#FCD34D', 33, 37, 18, 17, 'WWLWLLWWWL', false],
      ['Highmoor', 'Bison', 'HM', '#78350F', '#E7E5E4', 30, 40, 17, 18, 'LWLLWLLWLL', false],
      ['Lowtide', 'Coyotes', 'LC', '#854D0E', '#FEF08A', 27, 43, 15, 20, 'LLWLWLLLWL', false],
      ['Starfall', 'Meteors', 'SM', '#4338CA', '#C4B5FD', 23, 47, 14, 21, 'LLLLLWLLLL', false],
      ['Cindermere', 'Pioneers', 'CP', '#44403C', '#FB923C', 20, 50, 12, 23, 'LLWLLLLLLL', false],
    ],
  };
  const CONF_LABEL = { east: 'East', west: 'West' };

  // Seeds come from win percentage (wins break ties); games behind are measured from seed 1.
  // City and mascot go through kxT here, so the team column sorts by the names on screen.
  function prepare(rows, conf) {
    const teams = rows.map(([cityEn, mascotEn, mono, c1, c2, w, l, hw, hl, form, clinched]) => {
      const city = T(cityEn);
      const mascot = T(mascotEn);
      const last10 = [...form].map(r => r === 'W');
      const latest = last10[last10.length - 1];
      let run = 0;
      for (let i = last10.length - 1; i >= 0 && last10[i] === latest; i--) run++;
      return {
        id: `${conf}-${mono}`, city, mascot, name: `${city} ${mascot}`, mono, c1, c2,
        w, l, hw, hl, aw: w - hw, al: l - hl, pct: w / (w + l),
        last10, l10w: last10.filter(Boolean).length, streak: latest ? run : -run, clinched,
      };
    });
    teams.sort((a, b) => b.pct - a.pct || b.w - a.w);
    const lead = teams[0];
    teams.forEach((t, i) => {
      t.seed = i + 1;
      t.gb = ((lead.w - t.w) + (t.l - lead.l)) / 2;
      t.zone = t.seed <= PLAYOFF_SEEDS ? 'playoff' : t.seed <= PLAYIN_SEEDS ? 'playin' : 'out';
    });
    return teams;
  }
  const DATA = { east: prepare(CONFERENCES.east, 'east'), west: prepare(CONFERENCES.west, 'west') };

  /* ---------- Columns ---------- */
  // "first" is the direction of the first click: the best record comes first.
  const SORTERS = {
    seed:   { first: 'ascending',  value: t => t.seed },
    team:   { first: 'ascending',  value: (t, compact) => (compact ? t.mascot : t.name) },
    w:      { first: 'descending', value: t => t.w },
    l:      { first: 'ascending',  value: t => t.l },
    pct:    { first: 'descending', value: t => t.pct },
    gb:     { first: 'ascending',  value: t => t.gb },
    home:   { first: 'descending', value: t => t.hw / (t.hw + t.hl) },
    away:   { first: 'descending', value: t => t.aw / (t.aw + t.al) },
    last10: { first: 'descending', value: t => t.l10w },
    streak: { first: 'descending', value: t => t.streak },
  };
  const COLUMN_KEYS = Object.keys(SORTERS);

  const SORT_ICON = '<svg class="st-sort__icon" viewBox="0 0 8 12" aria-hidden="true"><path class="st-sort__up" d="M4 0 8 5H0z"/><path class="st-sort__down" d="M4 12 0 7h8z"/></svg>';
  const CHECK_ICON = '<svg viewBox="0 0 16 16" width="10" height="10"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* ---------- Builders ---------- */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function cellClass(key) {
    if (key === 'seed' || key === 'team' || key === 'streak') return `st-c st-c--${key}`;
    if (key === 'last10') return 'st-c st-c--l10';
    return 'st-c st-c--num';
  }

  const record = (w, l) => `${w}–${l}`;
  const formatPct = t => t.pct.toFixed(3).replace(/^0/, '');
  const formatGb = t => (t.gb === 0 ? '—' : t.gb.toFixed(1));

  function buildRow(t) {
    const tr = el('tr', 'st-row');
    tr.dataset.row = t.id;
    tr.dataset.zone = t.zone;
    const cells = {};
    for (const key of COLUMN_KEYS) {
      const cell = el(key === 'team' ? 'th' : 'td', cellClass(key));
      cell.dataset.col = key;
      cells[key] = cell;
      tr.append(cell);
    }

    cells.seed.append(el('span', 'st-seed', String(t.seed)));

    cells.team.scope = 'row';
    const team = el('span', 'st-team');
    const crest = el('span', 'st-crest', t.mono);
    crest.setAttribute('aria-hidden', 'true');
    crest.style.setProperty('--c1', t.c1);
    crest.style.setProperty('--c2', t.c2);
    const name = el('span', 'st-name');
    name.append(el('span', 'st-city', t.city), ' ', el('span', 'st-mascot', t.mascot));
    team.append(crest, name);
    if (t.clinched) {
      const badge = el('span', 'st-clinch');
      badge.setAttribute('aria-hidden', 'true');
      badge.innerHTML = CHECK_ICON;
      team.append(badge, el('span', 'sr-only', ` ${T('Clinched playoff berth')}`));
    }
    cells.team.append(team);

    cells.w.textContent = t.w;
    cells.w.classList.add('is-strong');
    cells.l.textContent = t.l;
    cells.pct.textContent = formatPct(t);
    cells.pct.classList.add('is-strong');
    cells.gb.textContent = formatGb(t);
    cells.gb.classList.add('is-muted');
    cells.home.textContent = record(t.hw, t.hl);
    cells.away.textContent = record(t.aw, t.al);

    const form = el('span', 'st-form');
    const dots = el('span', 'st-dots');
    dots.setAttribute('aria-hidden', 'true');
    for (const win of t.last10) dots.append(el('span', `st-dot ${win ? 'is-w' : 'is-l'}`));
    form.append(dots, el('span', 'st-l10', record(t.l10w, t.last10.length - t.l10w)));
    cells.last10.append(form);

    const length = Math.abs(t.streak);
    const won = t.streak > 0;
    const pill = el('span', `st-pill ${won ? 'is-w' : 'is-l'}${length >= HOT_STREAK ? ' is-hot' : ''}`, `${T(won ? 'W' : 'L')}${length}`);
    pill.setAttribute('aria-hidden', 'true');
    cells.streak.append(pill, el('span', 'sr-only', `${T(won ? 'Win streak' : 'Losing streak')} ${length}`));
    return tr;
  }

  function buildCut(kind) {
    const tr = el('tr', 'st-cut');
    tr.dataset.row = `cut-${kind}`;
    tr.dataset.cut = kind;
    const td = el('td');
    td.colSpan = COLUMN_KEYS.length;
    td.append(el('span', 'st-cut__label', T(kind === 'playoff' ? 'Playoff cutoff · Seeds 1–6' : 'Play-in cutoff · Seeds 7–10')));
    tr.append(td);
    return tr;
  }

  function buildEmpty() {
    const tr = el('tr', 'st-empty');
    tr.dataset.row = 'empty';
    const td = el('td');
    td.colSpan = COLUMN_KEYS.length;
    td.append(el('span', 'st-empty__msg', T('No teams match this filter.')));
    tr.append(td);
    return tr;
  }

  function buildSkeletonRow(index) {
    const tr = el('tr', 'st-row is-skeleton');
    tr.setAttribute('aria-hidden', 'true');
    for (const key of COLUMN_KEYS) {
      const cell = el('td', cellClass(key));
      cell.dataset.col = key;
      if (key === 'team') {
        const team = el('span', 'st-team');
        const bar = el('span', 'st-skel');
        bar.style.setProperty('--w', `${84 + ((index * 37) % 64)}px`);
        team.append(el('span', 'st-skel st-skel--crest'), bar);
        cell.append(team);
      } else if (key === 'streak') {
        cell.append(el('span', 'st-skel st-skel--pill'));
      } else {
        const bar = el('span', 'st-skel');
        bar.style.setProperty('--w', key === 'last10' ? '104px' : key === 'seed' ? '14px' : `${24 + ((index * 11 + key.length * 7) % 18)}px`);
        cell.append(bar);
      }
      tr.append(cell);
    }
    return tr;
  }

  /* ---------- Component ---------- */
  class StandingsTable {
    constructor(host, index, template) {
      host.append(template.content.cloneNode(true));
      this.host = host;
      this.uid = `standings-${index + 1}`;
      this.conf = host.dataset.conference === 'west' ? 'west' : 'east';
      this.compact = host.dataset.density === 'compact';
      this.sort = { key: 'seed', dir: 'ascending' };
      this.clinchedOnly = false;
      this.loading = false;
      this.waitingForView = false;
      this.visible = true;
      this.shown = 0;
      this.timer = 0;
      this.liveTimer = 0;
      this.rows = new Map();
      this.cuts = { playoff: buildCut('playoff'), playin: buildCut('playin') };
      this.emptyRow = buildEmpty();

      const q = s => host.querySelector(s);
      this.card = q('.st-card');
      this.tablist = q('[role="tablist"]');
      this.tabs = [...host.querySelectorAll('[role="tab"]')];
      this.filter = q('[data-filter]');
      this.count = q('[data-count]');
      this.refresh = q('[data-refresh]');
      this.wrap = q('.st-scroll-wrap');
      this.panel = q('[data-panel]');
      this.table = q('[data-table]');
      this.caption = q('[data-caption]');
      this.body = q('[data-body]');
      this.meta = q('[data-meta]');
      this.hint = q('[data-hint]');
      this.live = q('[data-live]');
      this.sortButtons = [...host.querySelectorAll('[data-sort-key]')];

      this.bind();
      this.syncControls();
      if (host.hasAttribute('data-loading')) {
        this.refresh.hidden = false;
        this.waitingForView = true;
        this.enterLoading();
      } else {
        this.update(false);
      }
      this.observe();
    }

    bind() {
      this.panel.id = `${this.uid}-panel`;
      this.tabs.forEach(tab => {
        tab.id = `${this.uid}-tab-${tab.dataset.conf}`;
        tab.setAttribute('aria-controls', this.panel.id);
        tab.addEventListener('click', () => this.setConference(tab.dataset.conf));
        tab.addEventListener('keydown', e => this.onTabKey(e));
      });
      this.filter.addEventListener('click', () => this.toggleClinched());
      this.refresh.addEventListener('click', () => this.beginLoading());
      this.sortButtons.forEach(button => {
        button.insertAdjacentHTML('beforeend', SORT_ICON);
        button.addEventListener('click', () => this.sortBy(button.dataset.sortKey));
      });
      this.onScroll = () => this.syncScroll();
      this.onVisibility = () => this.syncPaused();
      this.panel.addEventListener('scroll', this.onScroll, { passive: true });
      document.addEventListener('visibilitychange', this.onVisibility);
    }

    observe() {
      if ('IntersectionObserver' in window) {
        this.io = new IntersectionObserver(entries => {
          this.visible = entries[entries.length - 1].isIntersecting;
          this.syncPaused();
          if (this.visible && this.waitingForView) {
            this.waitingForView = false;
            this.scheduleFinish();
          }
        }, { threshold: VISIBLE_THRESHOLD });
        this.io.observe(this.card);
      } else if (this.waitingForView) {
        this.waitingForView = false;
        this.scheduleFinish();
      }
      if ('ResizeObserver' in window) {
        this.ro = new ResizeObserver(this.onScroll);
        this.ro.observe(this.panel);
      } else {
        window.addEventListener('resize', this.onScroll);
      }
      this.syncScroll();
    }

    onTabKey(e) {
      const i = this.tabs.indexOf(e.currentTarget);
      const last = this.tabs.length - 1;
      const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
      if (next === undefined) return;
      e.preventDefault();
      this.tabs[next].focus();
      this.setConference(this.tabs[next].dataset.conf);
    }

    setConference(conf) {
      if (conf === this.conf || this.loading) return;
      this.conf = conf;
      this.syncControls();
      this.update(true);
      this.announce(`${T(CONF_LABEL[conf])}: ${this.shown} ${T('teams')}`);
    }

    toggleClinched() {
      if (this.loading) return;
      this.clinchedOnly = !this.clinchedOnly;
      this.syncControls();
      this.update(true);
      this.announce(T(this.clinchedOnly ? 'Showing clinched teams only' : 'Showing all teams'));
    }

    sortBy(key) {
      if (this.loading || !SORTERS[key]) return;
      const dir = key === this.sort.key
        ? (this.sort.dir === 'ascending' ? 'descending' : 'ascending')
        : SORTERS[key].first;
      this.sort = { key, dir };
      this.update(true);
      const button = this.sortButtons.find(b => b.dataset.sortKey === key);
      this.announce(`${T('Sorted by')} ${button.dataset.label}, ${T(dir)}`);
    }

    visibleTeams() {
      const { value } = SORTERS[this.sort.key];
      const sign = this.sort.dir === 'ascending' ? 1 : -1;
      return DATA[this.conf]
        .filter(t => !this.clinchedOnly || t.clinched)
        .sort((a, b) => {
          const va = value(a, this.compact);
          const vb = value(b, this.compact);
          const diff = typeof va === 'string' ? va.localeCompare(vb) : va - vb;
          return diff * sign || a.seed - b.seed;
        });
    }

    rowFor(team) {
      if (!this.rows.has(team.id)) this.rows.set(team.id, buildRow(team));
      return this.rows.get(team.id);
    }

    // FLIP: record where each row is, reorder the DOM, then play each row from its old spot to the new one.
    update(animate) {
      if (this.loading) return;
      const motion = animate && canAnimate && !reduceMotion.matches;
      const current = [...this.body.rows];
      const before = new Map();
      if (motion) {
        for (const tr of current) if (tr.dataset.row) before.set(tr.dataset.row, tr.getBoundingClientRect().top);
      }
      for (const tr of current) if (typeof tr.getAnimations === 'function') tr.getAnimations().forEach(a => a.cancel());

      const list = this.visibleTeams();
      const nodes = [];
      list.forEach((team, i) => {
        const prev = list[i - 1];
        if (prev && this.sort.key === 'seed' && prev.zone !== team.zone) {
          nodes.push(this.cuts[prev.zone === 'playoff' || team.zone === 'playoff' ? 'playoff' : 'playin']);
        }
        nodes.push(this.rowFor(team));
      });
      if (!nodes.length) nodes.push(this.emptyRow);
      this.shown = list.length;
      this.body.replaceChildren(...nodes);
      this.syncHeader();
      this.syncScroll();
      if (!motion) return;

      let entering = 0;
      for (const tr of nodes) {
        const top = tr.getBoundingClientRect().top;
        const from = before.get(tr.dataset.row);
        if (from === undefined) {
          tr.animate(
            [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
            { duration: ENTER_MS, delay: Math.min(entering++, ENTER_STAGGER_CAP) * ENTER_STAGGER_MS, easing: EASE, fill: 'backwards' }
          );
        } else if (Math.abs(from - top) > 0.5) {
          tr.animate(
            [{ transform: `translateY(${from - top}px)` }, { transform: 'none' }],
            { duration: FLIP_MS, easing: EASE }
          );
        }
      }
    }

    syncControls() {
      this.tabs.forEach((tab, i) => {
        const on = tab.dataset.conf === this.conf;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        if (on) {
          this.tablist.style.setProperty('--i', i);
          this.panel.setAttribute('aria-labelledby', tab.id);
        }
      });
      this.filter.setAttribute('aria-pressed', String(this.clinchedOnly));
      this.count.textContent = String(DATA[this.conf].filter(t => t.clinched).length);
      this.caption.textContent = `${T('Saltreach Conference standings')}, ${T(CONF_LABEL[this.conf])}`;
    }

    syncHeader() {
      this.table.dataset.sort = this.sort.key;
      this.sortButtons.forEach(button => {
        const th = button.closest('th');
        if (button.dataset.sortKey === this.sort.key) th.setAttribute('aria-sort', this.sort.dir);
        else th.removeAttribute('aria-sort');
      });
      this.hint.hidden = this.sort.key === 'seed';
    }

    syncScroll() {
      const max = this.panel.scrollWidth - this.panel.clientWidth;
      this.wrap.classList.toggle('is-scrolled', this.panel.scrollLeft > 2);
      this.wrap.classList.toggle('has-more', this.panel.scrollLeft < max - 2);
    }

    syncPaused() {
      this.card.classList.toggle('is-paused', !this.visible || document.hidden);
    }

    setBusy(on) {
      this.table.setAttribute('aria-busy', String(on));
      [...this.tabs, this.filter, ...this.sortButtons].forEach(button => { button.disabled = on; });
      this.refresh.setAttribute('aria-disabled', String(on));
      this.refresh.classList.toggle('is-spinning', on);
    }

    enterLoading() {
      this.loading = true;
      this.setBusy(true);
      const rows = [];
      for (let i = 0; i < SKELETON_ROWS; i++) rows.push(buildSkeletonRow(i));
      this.body.replaceChildren(...rows);
      this.syncHeader();
      this.meta.textContent = T('Fetching latest results…');
    }

    beginLoading() {
      if (this.loading) return;
      this.enterLoading();
      this.announce(T('Loading standings…'));
      this.scheduleFinish();
    }

    scheduleFinish() {
      clearTimeout(this.timer);
      this.timer = setTimeout(() => this.finishLoading(), LOAD_MS);
    }

    finishLoading() {
      this.loading = false;
      this.setBusy(false);
      this.meta.textContent = T('Regular season · Week 22 · Updated just now');
      this.update(true);
      this.announce(T('Standings loaded'));
    }

    // Clearing first makes screen readers repeat a message that did not change.
    announce(message) {
      this.live.textContent = '';
      clearTimeout(this.liveTimer);
      this.liveTimer = setTimeout(() => { this.live.textContent = message; }, 60);
    }

    // Exposed through host.standings so a page that removes the table can release timers and observers.
    destroy() {
      clearTimeout(this.timer);
      clearTimeout(this.liveTimer);
      if (this.io) this.io.disconnect();
      if (this.ro) this.ro.disconnect();
      else window.removeEventListener('resize', this.onScroll);
      this.panel.removeEventListener('scroll', this.onScroll);
      document.removeEventListener('visibilitychange', this.onVisibility);
      for (const tr of this.body.rows) if (typeof tr.getAnimations === 'function') tr.getAnimations().forEach(a => a.cancel());
    }
  }

  const template = document.getElementById(TEMPLATE_ID);
  if (!template) return;
  document.querySelectorAll(SELECTOR).forEach((host, i) => {
    host.standings = new StandingsTable(host, i, template);
  });
})();
