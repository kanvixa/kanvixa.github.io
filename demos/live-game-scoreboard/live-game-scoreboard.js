'use strict';

/* Live Game Scoreboard with Play-by-Play
   A seeded basketball game is generated once, then played back on a timeline.
   Every event carries a snapshot of the game state, so the board can jump to any
   moment (prefill, final box score, step-through) and render it. */
(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-live-scoreboard]';
  const SEED = 41;                 // same seed, same game
  const TICK_MS = 250;             // real time between clock ticks
  const START_AT = 1848;           // game seconds already played when the demo opens (Q3, 5:12 left)
  const QUARTERS = 4;
  const QUARTER_SECONDS = 720;
  const OT_SECONDS = 300;
  const SHOT_CLOCK = 24;
  const SHOT_RESET_SHORT = 14;     // after an offensive rebound or a non-bonus foul late in the clock
  const SHOT_LOW = 5;              // shot clock turns red at or below this
  const TIMEOUTS_PER_TEAM = 7;
  const BONUS_FOULS = 5;           // team fouls in a period that put the opponent in the bonus
  const TIP_WINNER = 'home';
  const FEED_MAX = 60;
  const FEED_STAGGER_MS = 70;
  const HOLD_TICKS = { timeout: 10, quarter: 14, half: 22 }; // pause after a timeout or period end, at 1x
  const ANNOUNCE_GAP_MS = 3500;    // minimum gap between polite announcements
  const MOBILE_QUERY = '(max-width:760px)';
  const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

  /* Simulation odds */
  const P_TURNOVER = 0.12;
  const P_STEAL = 0.45;
  const P_FOUL = 0.08;
  const P_SHOOT_FOUL = 0.09;
  const P_MAKE2 = 0.53;
  const P_MAKE3 = 0.37;
  const P_ASSIST = 0.6;
  const P_OREB = 0.25;
  const P_FT_OREB = 0.15;
  const P_TIMEOUT = 0.03;
  const TIMEOUT_MIN_GAP = 90;      // game seconds between two timeouts

  const JOIN = ' · ';
  const T = typeof window.kxT === 'function' ? window.kxT : s => s;

  const TEAMS = {
    home: { short: 'Comets', full: 'Harbor Comets', crest: '#lgs-crest-home' },
    away: { short: 'Foxes', full: 'Ridgeline Foxes', crest: '#lgs-crest-away' },
  };

  // use: shot volume, reb / ast: share of rebounds and assists, three: share of shots from deep, ft: free-throw rate
  const ROSTER = {
    home: [
      { id: 'h3', name: 'Rafe Calloway', num: 3, pos: 'Point guard', use: 1.35, reb: 0.6, ast: 2.6, three: 0.42, ft: 0.88 },
      { id: 'h11', name: 'Dorian Achebe', num: 11, pos: 'Shooting guard', use: 1.2, reb: 0.7, ast: 1.1, three: 0.5, ft: 0.84 },
      { id: 'h24', name: 'Milo Strand', num: 24, pos: 'Small forward', use: 1.0, reb: 1.1, ast: 0.9, three: 0.36, ft: 0.79 },
      { id: 'h32', name: 'Ezra Okonjo', num: 32, pos: 'Power forward', use: 0.85, reb: 1.7, ast: 0.6, three: 0.2, ft: 0.72 },
      { id: 'h50', name: 'Bastian Rook', num: 50, pos: 'Center', use: 0.75, reb: 2.3, ast: 0.5, three: 0.04, ft: 0.64 },
      { id: 'h7', name: 'Quinn Harlowe', num: 7, pos: 'Point guard', use: 0.45, reb: 0.4, ast: 1.0, three: 0.45, ft: 0.86 },
      { id: 'h15', name: 'Tobias Venn', num: 15, pos: 'Power forward', use: 0.35, reb: 0.9, ast: 0.3, three: 0.25, ft: 0.7 },
    ],
    away: [
      { id: 'a1', name: 'Cass Delmont', num: 1, pos: 'Point guard', use: 1.15, reb: 0.6, ast: 2.4, three: 0.4, ft: 0.85 },
      { id: 'a9', name: 'Jalen Voss', num: 9, pos: 'Shooting guard', use: 1.4, reb: 0.7, ast: 1.0, three: 0.46, ft: 0.89 },
      { id: 'a21', name: 'Nico Barretto', num: 21, pos: 'Small forward', use: 1.0, reb: 1.2, ast: 1.0, three: 0.34, ft: 0.78 },
      { id: 'a34', name: 'Idris Kalu', num: 34, pos: 'Power forward', use: 0.9, reb: 1.9, ast: 0.7, three: 0.18, ft: 0.7 },
      { id: 'a42', name: 'Hugo Marchetti', num: 42, pos: 'Center', use: 0.7, reb: 2.1, ast: 0.6, three: 0.06, ft: 0.61 },
      { id: 'a5', name: 'Sol Amari', num: 5, pos: 'Shooting guard', use: 0.45, reb: 0.4, ast: 0.8, three: 0.48, ft: 0.83 },
      { id: 'a19', name: 'Wes Tamsin', num: 19, pos: 'Small forward', use: 0.35, reb: 0.9, ast: 0.4, three: 0.3, ft: 0.74 },
    ],
  };

  const MAKE2_TEXTS = ['{name} scores on a driving layup', '{name} hits a pull-up jumper', '{name} throws down a dunk', '{name} sinks a floater'];
  const MAKE3_TEXTS = ['{name} drains a 3-pointer', '{name} hits a corner three'];
  const MISS2_TEXTS = ['{name} misses a layup', '{name} misses a jumper'];
  const TOV_TEXTS = ['{name} steps out of bounds', '{name} is called for traveling', '{name} throws a bad pass', '{name} loses the handle'];
  const START_TEXT = [null, 'Start of the 2nd quarter', 'Start of the 3rd quarter', 'Start of the 4th quarter', 'Start of overtime'];
  const END_TEXT = ['End of the 1st quarter', 'Halftime', 'End of the 3rd quarter', 'End of regulation', 'End of overtime'];
  const HOLD_LABEL = { timeout: 'Timeout', quarter: 'Quarter break', half: 'Halftime' };
  const EMPTY_TEXT = {
    all: 'No plays yet. Tip-off is coming up.',
    scoring: 'No scoring plays yet.',
    foul: 'No fouls yet.',
    timeout: 'No timeouts yet.',
  };
  const HINT_STEP = 'Reduced motion is on, so the game opens on the final box score. Use Next play to step through it from tip-off.';
  const HINT_PAUSED = 'Paused. Next play moves the game forward one play at a time.';

  /* ---------- Helpers ---------- */
  const other = side => (side === 'home' ? 'away' : 'home');
  const fmt = (tpl, vars = {}) => T(tpl).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
  const fmtClock = sec => {
    const s = Math.max(0, Math.ceil(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  };
  const periodLabel = p => (p < QUARTERS ? `Q${p + 1}` : 'OT');
  const toNum = s => {
    if (s.includes(':')) { const [m, ss] = s.split(':'); return Number(m) * 60 + Number(ss); }
    return parseFloat(s);
  };
  const initials = name => name.split(' ').map(w => w[0]).join('');
  const nameParts = name => {
    const i = name.indexOf(' ');
    return i < 0 ? ['', name] : [name.slice(0, i), name.slice(i + 1)];
  };
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const restartClass = (node, cls) => {
    node.classList.remove(cls);
    void node.offsetWidth; // reflow so the animation runs again
    node.classList.add(cls);
  };
  const media = q => (typeof window.matchMedia === 'function' ? window.matchMedia(q) : null);

  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- Game state ---------- */
  function blankState() {
    const team = () => ({ fgm: 0, fga: 0, tpm: 0, tpa: 0, reb: 0, ast: 0, tov: 0, fouls: 0, to: 0 });
    const players = {};
    for (const side of ['home', 'away']) for (const p of ROSTER[side]) players[p.id] = { pts: 0, reb: 0, ast: 0 };
    return {
      score: { home: 0, away: 0 },
      team: { home: team(), away: team() },
      players,
      ball: TIP_WINNER,
      period: 0,
      periodStart: 0,
      periodEnd: QUARTER_SECONDS,
      shotT: 0,
      shotBase: SHOT_CLOCK,
    };
  }

  function cloneState(s) {
    const players = {};
    for (const id in s.players) players[id] = { ...s.players[id] };
    return { ...s, score: { ...s.score }, team: { home: { ...s.team.home }, away: { ...s.team.away } }, players };
  }

  /* ---------- Game generator ---------- */
  function generateGame() {
    const rnd = mulberry32(SEED);
    const chance = p => rnd() < p;
    const between = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const oneOf = list => list[Math.floor(rnd() * list.length)];
    const pickPlayer = (side, weight, exclude) => {
      const list = ROSTER[side].filter(p => p !== exclude);
      let r = rnd() * list.reduce((sum, p) => sum + weight(p), 0);
      for (const p of list) { r -= weight(p); if (r <= 0) return p; }
      return list[list.length - 1];
    };
    const foulWeight = p => 0.6 + p.reb * 0.4;

    const s = blankState();
    const events = [];
    // Callers mutate the state first, then push, so each snapshot is the state after the play.
    const push = (t, data) => events.push({
      t, period: s.period, clock: fmtClock(s.periodEnd - t), side: null, pts: 0, hold: null, ...data, snap: cloneState(s),
    });
    const give = (side, t, base = SHOT_CLOCK) => { s.ball = side; s.shotT = t; s.shotBase = base; };
    const score = (side, p, pts) => { s.score[side] += pts; s.players[p.id].pts += pts; };
    const rebound = (side, t, offensive) => {
      const p = pickPlayer(side, x => x.reb);
      s.team[side].reb++;
      s.players[p.id].reb++;
      give(side, t, offensive ? SHOT_RESET_SHORT : SHOT_CLOCK);
      return fmt(offensive ? 'offensive rebound by {who}' : 'defensive rebound by {who}', { who: p.name });
    };
    const freeThrows = (off, shooter, count, t) => {
      for (let i = 1; i <= count; i++) {
        const vars = { name: shooter.name, n: i, m: count };
        if (chance(shooter.ft)) {
          score(off, shooter, 1);
          if (i === count) give(other(off), t);
          push(t, { kind: 'play', cat: 'scoring', side: off, pts: 1, text: fmt('{name} makes free throw {n} of {m}', vars) });
        } else {
          let text = fmt('{name} misses free throw {n} of {m}', vars);
          if (i === count) { const oreb = chance(P_FT_OREB); text += JOIN + rebound(oreb ? off : other(off), t, oreb); }
          push(t, { kind: 'play', cat: 'other', side: off, text });
        }
      }
    };
    const shootingFoul = (def, t) => {
      const fouler = pickPlayer(def, foulWeight);
      s.team[def].fouls++;
      push(t, { kind: 'play', cat: 'foul', side: def, text: fmt('Shooting foul on {name}', { name: fouler.name }) });
    };

    let start = 0;
    let lastTimeout = -Infinity;
    for (let p = 0; ; p++) {
      const len = p < QUARTERS ? QUARTER_SECONDS : OT_SECONDS;
      s.period = p;
      s.periodStart = start;
      s.periodEnd = start + len;
      s.team.home.fouls = 0;
      s.team.away.fouls = 0;
      // Tip winner gets Q1 and Q4, the other team Q2 and Q3; overtime is a fresh jump ball.
      const first = p === 0 || p === QUARTERS - 1 ? TIP_WINNER : p >= QUARTERS ? (chance(0.5) ? 'home' : 'away') : other(TIP_WINNER);
      give(first, start);
      push(start, {
        kind: 'start', cat: 'period',
        text: p === 0 ? fmt('Tip-off · {team} win the jump', { team: T(TEAMS[first].short) }) : T(START_TEXT[Math.min(p, START_TEXT.length - 1)]),
      });

      let t = start;
      for (;;) {
        const off = s.ball;
        const def = other(off);
        const room = s.shotBase - (t - s.shotT) - 1;
        const caller = s.score.home < s.score.away ? 'home' : 'away';
        if (room > 10 && t - lastTimeout > TIMEOUT_MIN_GAP && s.team[caller].to < TIMEOUTS_PER_TEAM && chance(P_TIMEOUT)) {
          t += between(1, 3);
          if (t >= s.periodEnd) break;
          s.team[caller].to++;
          lastTimeout = t;
          push(t, { kind: 'timeout', cat: 'timeout', side: caller, hold: 'timeout', text: fmt('Full timeout · {team}', { team: T(TEAMS[caller].full) }) });
          continue;
        }
        t += between(Math.min(5, room), room);
        if (t >= s.periodEnd) break;
        const O = s.team[off];
        const D = s.team[def];
        const r = rnd();

        if (r < P_TURNOVER) {
          const loser = pickPlayer(off, x => x.use);
          O.tov++;
          const text = chance(P_STEAL)
            ? fmt('{thief} steals the ball from {name}', { thief: pickPlayer(def, x => x.ast + 0.5).name, name: loser.name })
            : fmt(oneOf(TOV_TEXTS), { name: loser.name });
          give(def, t);
          push(t, { kind: 'play', cat: 'other', side: off, text });
          continue;
        }

        if (r < P_TURNOVER + P_FOUL) {
          const fouler = pickPlayer(def, foulWeight);
          const fouled = pickPlayer(off, x => x.use);
          D.fouls++;
          const bonus = D.fouls >= BONUS_FOULS;
          if (!bonus && s.shotBase - (t - s.shotT) < SHOT_RESET_SHORT) give(off, t, SHOT_RESET_SHORT);
          push(t, { kind: 'play', cat: 'foul', side: def, text: fmt(oneOf(['Personal foul on {name}', 'Loose-ball foul on {name}']), { name: fouler.name }) });
          if (bonus) freeThrows(off, fouled, 2, t);
          continue;
        }

        const shooter = pickPlayer(off, x => x.use);
        const three = chance(shooter.three);
        const made = chance(three ? P_MAKE3 : P_MAKE2);
        const fouledOnShot = chance(P_SHOOT_FOUL);

        if (made) {
          const pts = three ? 3 : 2;
          O.fga++; O.fgm++;
          if (three) { O.tpa++; O.tpm++; }
          score(off, shooter, pts);
          let text = fmt(oneOf(three ? MAKE3_TEXTS : MAKE2_TEXTS), { name: shooter.name });
          if (chance(P_ASSIST)) {
            const helper = pickPlayer(off, x => x.ast, shooter);
            s.players[helper.id].ast++;
            O.ast++;
            text += ' ' + fmt('(assist: {who})', { who: helper.name });
          }
          if (!fouledOnShot) give(def, t);
          push(t, { kind: 'play', cat: 'scoring', side: off, pts, text });
          if (fouledOnShot) { shootingFoul(def, t); freeThrows(off, shooter, 1, t); }
          continue;
        }

        if (fouledOnShot) { shootingFoul(def, t); freeThrows(off, shooter, three ? 3 : 2, t); continue; }

        O.fga++;
        if (three) O.tpa++;
        const oreb = chance(P_OREB);
        const text = fmt(three ? '{name} misses a 3-pointer' : oneOf(MISS2_TEXTS), { name: shooter.name }) + JOIN + rebound(oreb ? off : def, t, oreb);
        push(t, { kind: 'play', cat: 'other', side: off, text });
      }

      push(s.periodEnd, {
        kind: 'end', cat: 'period', hold: p === 1 ? 'half' : 'quarter',
        text: `${T(END_TEXT[Math.min(p, END_TEXT.length - 1)])}${JOIN}${s.score.home}–${s.score.away}`,
      });
      start = s.periodEnd;
      if (p >= QUARTERS - 1 && s.score.home !== s.score.away) break;
    }

    const winner = s.score.home > s.score.away ? 'home' : 'away';
    push(start, { kind: 'final', cat: 'period', text: `${fmt('Final · {team} win', { team: T(TEAMS[winner].full) })}${JOIN}${s.score.home}–${s.score.away}` });
    return events;
  }

  /* ---------- Rolling digits ---------- */
  // The visible roll is aria-hidden; a screen-reader copy of the value sits next to it.
  function makeRoller(host) {
    const vis = el('span', 'lgs-roll');
    vis.setAttribute('aria-hidden', 'true');
    const sr = el('span', 'lgs-sr');
    host.replaceChildren(vis, sr);
    let current = null;

    return {
      set(value, animate) {
        const next = String(value);
        if (next === current) return;
        const prev = current;
        current = next;
        sr.textContent = next;
        const a = prev == null ? NaN : toNum(prev);
        const b = toNum(next);
        const dir = !Number.isNaN(a) && !Number.isNaN(b) && b < a ? 'down' : 'up';
        const shift = prev == null ? 0 : next.length - prev.length; // align digits from the right
        const frag = document.createDocumentFragment();
        for (let i = 0; i < next.length; i++) {
          const ch = next[i];
          if (!/\d/.test(ch)) { frag.append(el('span', 'lgs-roll__sep', ch)); continue; }
          const cell = el('span', 'lgs-roll__cell');
          cell.append(el('span', 'lgs-roll__ghost', ch));
          const before = prev == null ? undefined : prev[i - shift];
          if (animate && prev != null && before !== ch) {
            if (before && /\d/.test(before)) {
              const out = el('span', 'lgs-roll__digit is-out', before);
              out.dataset.dir = dir;
              cell.append(out);
            }
            const inn = el('span', 'lgs-roll__digit is-in', ch);
            inn.dataset.dir = dir;
            cell.append(inn);
          } else {
            cell.append(el('span', 'lgs-roll__digit', ch));
          }
          frag.append(cell);
        }
        vis.replaceChildren(frag);
      },
    };
  }

  /* ---------- Scoreboard ---------- */
  function mount(root) {
    const events = generateGame();
    const ctrl = new AbortController();
    const on = (target, type, fn) => target && target.addEventListener(type, fn, { signal: ctrl.signal });
    const $ = s => root.querySelector(s);
    const $$ = s => [...root.querySelectorAll(s)];

    const ui = {
      status: $('[data-status]'),
      statusText: $('[data-status-text]'),
      toggle: $('[data-toggle]'),
      toggleLabel: $('[data-toggle-label]'),
      next: $('[data-next]'),
      speedBtns: $$('[data-speed-value]'),
      hint: $('[data-hint]'),
      bug: $('[data-bug]'),
      period: $('[data-period]'),
      shot: $('[data-shot]'),
      possSr: $('[data-poss-sr]'),
      feed: $('[data-feed]'),
      empty: $('[data-empty]'),
      chips: $$('[data-filter-value]'),
      tabs: $$('[data-tab]'),
      badge: $('[data-badge]'),
      panels: $$('[data-panel]'),
      live: $('[data-live]'),
    };

    const rollers = {};
    for (const host of $$('[data-roll]')) rollers[host.dataset.roll] = makeRoller(host);
    const flashes = { home: $('[data-flash="home"]'), away: $('[data-flash="away"]') };
    const scoreBoxes = { home: $('.lgs-score--home'), away: $('.lgs-score--away') };
    const bonusTags = { home: $('[data-bonus="home"]'), away: $('[data-bonus="away"]') };
    const toSr = { home: $('[data-to-sr="home"]'), away: $('[data-to-sr="away"]') };
    const pips = {};
    for (const side of ['home', 'away']) {
      const box = $(`[data-pips="${side}"]`);
      pips[side] = Array.from({ length: TIMEOUTS_PER_TEAM }, () => box.appendChild(document.createElement('i')));
    }

    const statRows = $$('[data-stat]').map(li => {
      const part = side => ({
        v: li.querySelector(`.lgs-stat__val--${side} [data-v]`),
        sub: li.querySelector(`.lgs-stat__val--${side} [data-sub]`),
        bar: li.querySelector(`.lgs-stat__track--${side} i`),
      });
      return { li, key: li.dataset.stat, home: part('home'), away: part('away') };
    });
    const STAT_DEF = {
      fg: { made: 'fgm', att: 'fga' },
      tp: { made: 'tpm', att: 'tpa' },
      reb: { count: 'reb' },
      ast: { count: 'ast' },
      tov: { count: 'tov', lowerIsBetter: true },
    };

    const leaderCards = $$('[data-leader-stat]').map(li => ({
      li, key: li.dataset.leaderStat,
      initials: li.querySelector('[data-initials]'),
      num: li.querySelector('[data-num]'),
      value: li.querySelector('[data-value]'),
      name: li.querySelector('[data-name]'),
      meta: li.querySelector('[data-meta]'),
      line: li.querySelector('[data-line]'),
    }));
    const playerInfo = {};
    for (const side of ['home', 'away']) for (const p of ROSTER[side]) playerInfo[p.id] = { ...p, side };

    const mqMobile = media(MOBILE_QUERY);
    const mqReduced = media(REDUCED_QUERY);
    const feedLabelledBy = ui.panels.map(p => p.getAttribute('aria-labelledby'));

    let mode = 'auto';       // 'auto' plays itself, 'step' advances only with Next play
    let playing = false;     // user intent
    let visible = !document.hidden;
    let onScreen = true;
    let idx = 0;             // next event to apply
    let now = 0;             // game seconds
    let hold = 0;            // ticks left in a timeout or period break
    let holdKind = null;
    let speed = 1;
    let filter = 'all';
    let activeTab = 'stats';
    let unread = 0;
    let shown = null;        // snapshot on screen
    let lastShot = null;     // shot clock value on screen, to detect resets
    let holders = {};        // current leader per category
    let timer = null;
    let announceTimer = null;
    let lastAnnounce = 0;
    let pendingMessage = '';

    const isFinal = () => idx >= events.length;
    const isMobile = () => !!(mqMobile && mqMobile.matches);

    /* ---------- Rendering ---------- */
    function renderSnap(snap, animate) {
      const prev = shown;
      shown = snap;
      for (const side of ['home', 'away']) {
        rollers[`${side}-score`].set(snap.score[side], animate);
        if (animate && prev && snap.score[side] > prev.score[side]) {
          restartClass(flashes[side], 'is-on');
          restartClass(scoreBoxes[side], 'is-on');
        }
        rollers[`${side}-fouls`].set(snap.team[side].fouls, animate);
        bonusTags[side].hidden = snap.team[other(side)].fouls < BONUS_FOULS;
        const used = snap.team[side].to;
        pips[side].forEach((pip, i) => pip.classList.toggle('is-used', i < used));
        toSr[side].textContent = fmt('{n} timeouts left', { n: TIMEOUTS_PER_TEAM - used });
      }
      const { home, away } = snap.score;
      ui.bug.dataset.leader = home === away ? 'tie' : home > away ? 'home' : 'away';
      ui.bug.dataset.ball = snap.ball;
      ui.possSr.textContent = fmt('{team} have the ball', { team: T(TEAMS[snap.ball].full) });
      ui.period.textContent = T(periodLabel(snap.period));
      renderStats(snap);
      renderLeaders(snap, animate);
    }

    // The game clock updates like a broadcast clock, without a roll, so a still frame never shows it mid-change.
    // The shot clock rolls only when it resets upward.
    function renderClock(animate) {
      const snap = shown;
      const remain = Math.max(0, Math.min(snap.periodEnd - now, snap.periodEnd - snap.periodStart));
      rollers.clock.set(fmtClock(remain), false);
      const shot = Math.max(0, Math.ceil(snap.shotBase - (now - snap.shotT)));
      const off = isFinal() || remain <= 0 || remain < shot;
      ui.shot.toggleAttribute('data-off', off);
      ui.shot.toggleAttribute('data-low', !off && shot <= SHOT_LOW);
      const reset = !off && lastShot != null && shot > lastShot;
      rollers.shot.set(off ? '–' : shot, animate && reset);
      lastShot = off ? null : shot;
    }

    function renderStats(snap) {
      for (const row of statRows) {
        const def = STAT_DEF[row.key];
        const val = {};
        for (const side of ['home', 'away']) {
          const t = snap.team[side];
          if (def.count) {
            val[side] = t[def.count];
            row[side].v.textContent = String(val[side]);
          } else {
            const att = t[def.att];
            val[side] = att ? Math.round((t[def.made] / att) * 100) : 0;
            row[side].v.textContent = att ? `${val[side]}%` : '–';
            row[side].sub.textContent = att ? `${t[def.made]}/${att}` : '';
          }
        }
        const max = Math.max(val.home, val.away);
        for (const side of ['home', 'away']) row[side].bar.style.setProperty('--v', max ? (val[side] / max).toFixed(3) : '0');
        const homeAhead = def.lowerIsBetter ? val.home < val.away : val.home > val.away;
        row.li.dataset.lead = val.home === val.away ? 'tie' : homeAhead ? 'home' : 'away';
      }
    }

    function renderLeaders(snap, animate) {
      for (const card of leaderCards) {
        let best = holders[card.key] || null;
        let bestValue = best ? snap.players[best][card.key] : 0;
        for (const id in snap.players) {
          if (snap.players[id][card.key] > bestValue) { best = id; bestValue = snap.players[id][card.key]; }
        }
        if (!bestValue) {
          holders[card.key] = null;
          card.initials.textContent = '–';
          card.num.textContent = '';
          card.value.textContent = '0';
          card.name.textContent = '–';
          card.meta.textContent = T('Waiting for tip-off');
          card.line.textContent = '';
          continue;
        }
        if (best !== holders[card.key]) {
          holders[card.key] = best;
          const info = playerInfo[best];
          const [first, last] = nameParts(info.name);
          card.li.dataset.side = info.side;
          card.initials.textContent = initials(info.name);
          card.num.textContent = String(info.num);
          // Broadcast lower-third style: light first name, heavy surname.
          card.name.replaceChildren(el('span', 'lgs-leader__first', T(first)), ' ', el('span', 'lgs-leader__last', T(last)));
          card.meta.textContent = `${T(TEAMS[info.side].short)}${JOIN}${T(info.pos)}`;
          if (animate) restartClass(card.li, 'is-swap');
        }
        const line = snap.players[best];
        card.value.textContent = String(bestValue);
        card.line.textContent = fmt('{p} PTS · {r} REB · {a} AST', { p: line.pts, r: line.reb, a: line.ast });
      }
    }

    function playNode(ev, delay) {
      const li = el('li', 'lgs-play');
      li.dataset.cat = ev.cat;
      if (ev.side) li.dataset.side = ev.side;
      if (delay != null) {
        li.classList.add('is-new');
        li.style.setProperty('--lgs-delay', `${delay}ms`);
        // Drop the entry class so the animation does not replay when a filter shows the row again.
        li.addEventListener('animationend', e => {
          if (e.target !== li) return;
          li.classList.remove('is-new');
          li.style.removeProperty('--lgs-delay');
        });
      }
      const inner = el('div', 'lgs-play__in');
      const card = el('div', 'lgs-play__card');
      inner.append(card);
      li.append(inner);

      if (ev.cat === 'period') {
        card.append(el('p', 'lgs-play__period', ev.text));
        return li;
      }

      const time = el('span', 'lgs-play__time');
      time.append(el('span', null, T(periodLabel(ev.period))), el('b', null, ev.clock));

      const crest = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      crest.setAttribute('class', 'lgs-play__crest');
      crest.setAttribute('viewBox', '0 0 64 64');
      crest.setAttribute('aria-hidden', 'true');
      crest.setAttribute('focusable', 'false');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      use.setAttribute('href', TEAMS[ev.side].crest);
      crest.append(use);

      const score = el('span', 'lgs-play__score');
      if (ev.pts) score.append(el('span', 'lgs-play__pts', `+${ev.pts}`));
      const nums = el('span', 'lgs-play__nums');
      const num = side => {
        const b = el('b', null, String(ev.snap.score[side]));
        if (ev.pts && ev.side === side) b.classList.add('is-hot');
        return b;
      };
      const dash = el('span', null, '–');
      dash.setAttribute('aria-hidden', 'true');
      nums.append(el('span', 'lgs-sr', T(TEAMS.home.short)), num('home'), dash, el('span', 'lgs-sr', T(TEAMS.away.short)), num('away'));
      score.append(nums);

      card.append(time, crest, el('p', 'lgs-play__text', ev.text), score);
      return li;
    }

    function addPlays(list, animate) {
      const frag = document.createDocumentFragment();
      for (let i = list.length - 1, n = 0; i >= 0; i--, n++) frag.append(playNode(list[i], animate ? n * FEED_STAGGER_MS : null));
      ui.feed.prepend(frag);
      while (ui.feed.children.length > FEED_MAX) ui.feed.lastElementChild.remove();
      updateEmpty();
    }

    function updateEmpty() {
      const sel = filter === 'all' ? '.lgs-play' : `.lgs-play[data-cat="${filter}"]`;
      const none = !ui.feed.querySelector(sel);
      ui.empty.hidden = !none;
      if (none) ui.empty.textContent = T(EMPTY_TEXT[filter]);
    }

    // The badge shows only the count; the words are for assistive technology.
    function renderBadge() {
      const show = unread > 0 && isMobile() && activeTab !== 'feed';
      ui.badge.hidden = !show;
      if (show) ui.badge.replaceChildren(String(Math.min(unread, 99)), el('span', 'lgs-sr', ` ${T('new plays')}`));
    }

    function renderStatus() {
      let state = 'live';
      let label = 'Live';
      if (isFinal()) { state = 'final'; label = 'Final'; }
      else if (mode === 'step') { state = 'replay'; label = 'Step mode'; }
      else if (!playing) { state = 'paused'; label = 'Paused'; }
      else if (hold) { state = 'hold'; label = HOLD_LABEL[holdKind]; }
      ui.status.dataset.state = state;
      ui.statusText.textContent = T(label);
    }

    function renderControls() {
      const final = isFinal();
      const icon = final || mode === 'step' ? 'restart' : playing ? 'pause' : 'play';
      ui.toggle.dataset.icon = icon;
      ui.toggleLabel.textContent = T(icon === 'restart' ? 'Restart' : icon === 'pause' ? 'Pause' : 'Resume');
      ui.next.disabled = mode === 'auto' && playing && !final;
      for (const b of ui.speedBtns) {
        b.disabled = mode === 'step';
        b.setAttribute('aria-pressed', String(Number(b.dataset.speedValue) === speed));
      }
      const hint = mode === 'step' ? HINT_STEP : !playing && !final ? HINT_PAUSED : '';
      ui.hint.hidden = !hint;
      ui.hint.textContent = hint ? T(hint) : '';
    }

    function refresh() { renderStatus(); renderControls(); sync(); }

    /* ---------- Announcements ---------- */
    function announce(message) {
      pendingMessage = message;
      clearTimeout(announceTimer);
      const wait = Math.max(0, lastAnnounce + ANNOUNCE_GAP_MS - Date.now());
      announceTimer = setTimeout(() => {
        ui.live.textContent = pendingMessage;
        lastAnnounce = Date.now();
      }, wait);
    }

    /* ---------- Playback ---------- */
    // live: a change the viewer is watching (not the silent prefill)
    function applyEvents(list, live) {
      if (!list.length) return;
      const animate = live && mode === 'auto';
      addPlays(live ? list : list.slice(-FEED_MAX), animate);
      renderSnap(list[list.length - 1].snap, animate);
      if (!live) return;
      if (isMobile() && activeTab !== 'feed') { unread += list.length; renderBadge(); }
      for (const ev of list) {
        const sc = ev.snap.score;
        if (ev.cat === 'scoring') {
          announce(`${T(TEAMS[ev.side].full)}: ${ev.text}. ${fmt('Score: Comets {h}, Foxes {a}', { h: sc.home, a: sc.away })}`);
        } else if (ev.kind === 'final') {
          announce(fmt('Final score: Comets {h}, Foxes {a}', { h: sc.home, a: sc.away }));
        }
      }
    }

    function tick() {
      if (hold) {
        hold--;
        if (!hold) renderStatus();
        return;
      }
      now += speed;
      const batch = [];
      while (idx < events.length && events[idx].t <= now) {
        const ev = events[idx++];
        batch.push(ev);
        if (ev.hold || ev.kind === 'final') {
          now = ev.t; // freeze the clock at the stoppage
          if (ev.hold) { holdKind = ev.hold; hold = Math.max(2, Math.round(HOLD_TICKS[ev.hold] / speed)); }
          break;
        }
      }
      applyEvents(batch, true);
      renderClock(true);
      if (batch.length) refresh();
    }

    function sync() {
      const run = mode === 'auto' && playing && !isFinal() && visible && onScreen;
      if (run && !timer) timer = setInterval(tick, TICK_MS);
      else if (!run && timer) { clearInterval(timer); timer = null; }
    }

    function reset() {
      idx = 0;
      now = 0;
      hold = 0;
      holdKind = null;
      unread = 0;
      holders = {};
      shown = null;
      lastShot = null;
      ui.feed.replaceChildren();
      renderSnap(blankState(), false);
      renderClock(false);
      updateEmpty();
      renderBadge();
    }

    function restart() {
      reset();
      playing = mode === 'auto';
      refresh();
    }

    function nextPlay() {
      if (isFinal()) { reset(); playing = false; }
      if (mode === 'auto' && playing) return;
      const ev = events[idx++];
      now = Math.max(now, ev.t);
      hold = 0;
      applyEvents([ev], true);
      renderClock(mode === 'auto');
      refresh();
    }

    function boot() {
      clearTimeout(announceTimer);
      mode = mqReduced && mqReduced.matches ? 'step' : 'auto';
      reset();
      if (mode === 'auto') {
        const list = [];
        while (idx < events.length && events[idx].t <= START_AT) list.push(events[idx++]);
        now = START_AT;
        applyEvents(list, false);
        playing = true;
      } else {
        idx = events.length;
        now = events[events.length - 1].t;
        applyEvents(events, false);
        playing = false;
      }
      renderClock(false);
      refresh();
    }

    /* ---------- Tabs (phones) ---------- */
    function applyTabs() {
      const mobile = isMobile();
      ui.panels.forEach((panel, i) => {
        const name = panel.dataset.panel;
        const tab = ui.tabs.find(t => t.dataset.tab === name);
        if (mobile) {
          panel.setAttribute('role', 'tabpanel');
          panel.setAttribute('aria-labelledby', tab.id);
          panel.hidden = name !== activeTab;
        } else {
          panel.removeAttribute('role');
          if (feedLabelledBy[i]) panel.setAttribute('aria-labelledby', feedLabelledBy[i]);
          else panel.removeAttribute('aria-labelledby');
          panel.hidden = false;
        }
      });
      renderBadge();
    }

    function selectTab(name, focus) {
      activeTab = name;
      for (const tab of ui.tabs) {
        const on = tab.dataset.tab === name;
        tab.setAttribute('aria-selected', String(on));
        tab.tabIndex = on ? 0 : -1;
        if (on && focus) tab.focus();
      }
      if (name === 'feed') unread = 0;
      applyTabs();
    }

    /* ---------- Events ---------- */
    on(ui.toggle, 'click', () => {
      if (isFinal() || mode === 'step') { restart(); return; }
      playing = !playing;
      refresh();
    });
    on(ui.next, 'click', nextPlay);
    for (const b of ui.speedBtns) on(b, 'click', () => { speed = Number(b.dataset.speedValue); renderControls(); });
    for (const chip of ui.chips) {
      on(chip, 'click', () => {
        filter = chip.dataset.filterValue;
        ui.feed.dataset.filter = filter;
        for (const c of ui.chips) c.setAttribute('aria-pressed', String(c === chip));
        updateEmpty();
      });
    }
    for (const tab of ui.tabs) {
      on(tab, 'click', () => selectTab(tab.dataset.tab, false));
      on(tab, 'keydown', e => {
        const i = ui.tabs.indexOf(tab);
        const last = ui.tabs.length - 1;
        const target = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
        if (target == null) return;
        e.preventDefault();
        selectTab(ui.tabs[target].dataset.tab, true);
      });
    }
    on(document, 'visibilitychange', () => { visible = !document.hidden; sync(); });
    on(mqMobile, 'change', applyTabs);
    on(mqReduced, 'change', boot);

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        onScreen = entries[entries.length - 1].isIntersecting;
        sync();
      });
      io.observe(root);
    }

    applyTabs();
    boot();

    return function destroy() {
      ctrl.abort();
      clearInterval(timer);
      timer = null;
      clearTimeout(announceTimer);
      if (io) io.disconnect();
    };
  }

  // Each board exposes lgsDestroy() so a port can tear it down on unmount.
  document.querySelectorAll(ROOT_SELECTOR).forEach(root => { root.lgsDestroy = mount(root); });
})();
