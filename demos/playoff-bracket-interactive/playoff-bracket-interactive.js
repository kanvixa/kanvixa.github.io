'use strict';

(() => {
  const ROOT = document.querySelector('[data-bracket]');
  if (!ROOT) return;

  /* ---------- Options ---------- */
  const DESKTOP_QUERY = '(min-width: 1180px)'; // wide board above this width, round tabs below
  const TOTAL_SERIES = 15;
  const ROUND_SIZES = { 1: 8, 2: 4, 3: 2, 4: 1 };
  const SCROLL_SETTLE_MS = 140;   // tab-driven scrolling ignores scroll sync until it settles
  const REVEAL_GAP = 12;          // space kept under the sticky round nav when a tab brings the cards back into view
  const POP_GAP = 8;
  const POP_MARGIN = 12;
  const OT_CHANCE = 0.3;          // share of close games that went to overtime
  const HOME_PATTERN = [1, 1, 0, 0, 1, 0, 1]; // 2-2-1-1-1: 1 means the higher-rated team hosts
  const NEXT_TIMES = { 6: 'Thu, 8:30 PM', 7: 'Sun, 8:00 PM' };
  const ROUND_NAMES = { 1: 'First Round', 2: 'Conf. Semis', 3: 'Conf. Finals' };
  const FIRST_ROUND = [[1, 8], [4, 5], [3, 6], [2, 7]];

  // Fictional league: every city is a coined name.
  const TEAMS = {
    HAL: { city: 'Halvoren', nick: 'Comets', seed: 1, conf: 'W', color: '#818CF8', rating: 1690 },
    RVK: { city: 'Ravik', nick: 'Foxes', seed: 8, conf: 'W', color: '#F472B6', rating: 1532 },
    SOL: { city: 'Solvanta', nick: 'Tides', seed: 4, conf: 'W', color: '#38BDF8', rating: 1598 },
    BRK: { city: 'Brakewater', nick: 'Owls', seed: 5, conf: 'W', color: '#FBBF24', rating: 1590 },
    PIN: { city: 'Pindrell', nick: 'Peaks', seed: 3, conf: 'W', color: '#A3E635', rating: 1624 },
    OKV: { city: 'Okavell', nick: 'Rams', seed: 6, conf: 'W', color: '#FB7185', rating: 1571 },
    VEL: { city: 'Velmora', nick: 'Embers', seed: 2, conf: 'W', color: '#C084FC', rating: 1648 },
    TRN: { city: 'Tarnwell', nick: 'Ghosts', seed: 7, conf: 'W', color: '#94A3B8', rating: 1548 },
    KES: { city: 'Kestrel Bay', nick: 'Herons', seed: 1, conf: 'E', color: '#34D399', rating: 1676 },
    IRM: { city: 'Ironmere', nick: 'Anvils', seed: 8, conf: 'E', color: '#F87171', rating: 1526 },
    NGT: { city: 'Nettlegate', nick: 'Stags', seed: 4, conf: 'E', color: '#60A5FA', rating: 1601 },
    COR: { city: 'Corvenna', nick: 'Anchors', seed: 5, conf: 'E', color: '#FACC15', rating: 1586 },
    ASH: { city: 'Ashmarrow', nick: 'Wolves', seed: 3, conf: 'E', color: '#2DD4BF', rating: 1618 },
    DOV: { city: 'Dovecliff', nick: 'Kites', seed: 6, conf: 'E', color: '#FDBA74', rating: 1580 },
    FEN: { city: 'Fennimar', nick: 'Gulls', seed: 2, conf: 'E', color: '#22D3EE', rating: 1655 },
    LUM: { city: 'Lumarra', nick: 'Moths', seed: 7, conf: 'E', color: '#E879F9', rating: 1557 },
  };

  // Who won each game, from the point of view of the top slot (a) and the bottom slot (b).
  const RESULTS = {
    'W-1-0': 'aabaa', 'W-1-1': 'abbabab', 'W-1-2': 'abaaba', 'W-1-3': 'aaaa',
    'W-2-0': 'aabbaa', 'W-2-1': 'babaabb', 'W-3-0': 'abaaa',
    'E-1-0': 'aaaba', 'E-1-1': 'aababa', 'E-1-2': 'babbab', 'E-1-3': 'aabbbaa',
    'E-2-0': 'aaaba', 'E-2-1': 'bbabb', 'E-3-0': 'abababb',
    F: 'abaab',
  };

  const CREST_SHAPES = [
    'M12 1.5l9 3.2v7c0 5.4-3.8 9.2-9 11.3-5.2-2.1-9-5.9-9-11.3v-7z',
    'M12 1.5a10.5 10.5 0 1 1 0 21a10.5 10.5 0 1 1 0-21z',
    'M12 1.5l9.1 5.25v10.5L12 22.5l-9.1-5.25V6.75z',
    'M6 2h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V6a4 4 0 0 1 4-4z',
  ];
  const MINI_X = { 'W-1': 2, 'W-2': 40, 'W-3': 78, F: 124, 'E-3': 178, 'E-2': 216, 'E-1': 254 };
  const MINI_W = 24;
  const MINI_FW = 32;

  /* ---------- Elements ---------- */
  const $ = sel => ROOT.querySelector(sel);
  const stage = $('[data-stage]');
  const board = $('[data-board]');
  const wiresSvg = $('[data-wires]');
  const wiresG = wiresSvg.querySelector('g');
  const centerblock = $('[data-centerblock]');
  const finalSlot = $('[data-final-slot]');
  const summary = $('[data-summary]');
  const trophy = $('.mb-trophy');
  const scroller = $('[data-scroller]');
  const mnav = $('.mb-mnav');
  const columns = [...ROOT.querySelectorAll('[data-round-col]')];
  const tabs = [...ROOT.querySelectorAll('.mb-tab')];
  const minimap = $('[data-minimap]');
  const live = $('[data-live]');
  const pop = $('[data-pop]');
  const popKicker = $('[data-pop-kicker]');
  const popTitle = $('[data-pop-title]');
  const popBody = $('[data-pop-body]');
  const resetBtn = $('[data-reset]');
  const progressBar = $('[data-progress-bar]');
  const progressText = $('[data-progress-text]');
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const reduceMq = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(reduceMq && reduceMq.matches);
  const desktopMq = window.matchMedia ? matchMedia(DESKTOP_QUERY) : null;

  /* ---------- Helpers ---------- */
  const T = (text, vars) => {
    let out = typeof window.kxT === 'function' ? window.kxT(text) : text;
    if (vars) for (const k in vars) out = out.split(`{${k}}`).join(vars[k]);
    return out;
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nickOf = id => T(TEAMS[id].nick);
  const fullName = id => T('{city} {nick}', { city: TEAMS[id].city, nick: nickOf(id) });
  const scoreText = ([a, b]) => `${Math.max(a, b)}–${Math.min(a, b)}`;
  const locale = () => (window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US');
  const teamKeys = Object.keys(TEAMS);
  const teamBySeed = (conf, seed) => teamKeys.find(k => TEAMS[k].conf === conf && TEAMS[k].seed === seed);

  /* ---------- Bracket structure ---------- */
  const SERIES = {};
  for (const conf of ['W', 'E']) {
    for (let round = 1; round <= 3; round++) {
      for (let idx = 0; idx < 4 >> (round - 1); idx++) {
        const id = `${conf}-${round}-${idx}`;
        SERIES[id] = {
          id, conf, round, idx,
          feeds: round === 1 ? null : [`${conf}-${round - 1}-${idx * 2}`, `${conf}-${round - 1}-${idx * 2 + 1}`],
          parent: round < 3 ? `${conf}-${round + 1}-${idx >> 1}` : 'F',
          slot: round < 3 ? idx & 1 : conf === 'W' ? 0 : 1,
          seeds: round === 1 ? FIRST_ROUND[idx].map(seed => teamBySeed(conf, seed)) : null,
        };
      }
    }
  }
  SERIES.F = { id: 'F', conf: 'F', round: 4, idx: 0, feeds: ['W-3-0', 'E-3-0'], parent: null, slot: 0, seeds: null };
  const ORDER = Object.values(SERIES).sort((a, b) => a.round - b.round);

  /* ---------- State ---------- */
  const state = {
    mode: ROOT.dataset.mode === 'picks' ? 'picks' : 'results',
    layout: null,
    picks: {},
    hover: null, focus: null, pin: null,
    fresh: new Set(),    // "seriesId:slot" rows that just received a team
    cleared: new Set(),  // series whose pick was just cleared
    activeRound: 1,
  };

  const resultWins = id => {
    let a = 0, b = 0;
    for (const c of RESULTS[id] || '') c === 'a' ? a++ : b++;
    return [a, b];
  };
  function winnerOf(id, mode = state.mode) {
    if (mode === 'picks') return state.picks[id] || null;
    const [a, b] = resultWins(id);
    if (a < 4 && b < 4) return null;
    return teamsOf(id, mode)[a === 4 ? 0 : 1];
  }
  function teamsOf(id, mode = state.mode) {
    const s = SERIES[id];
    return s.round === 1 ? s.seeds.slice() : s.feeds.map(f => winnerOf(f, mode));
  }

  /* ---------- Model ---------- */
  const gameP = (a, b) => 1 / (1 + 10 ** ((TEAMS[b].rating - TEAMS[a].rating) / 400));
  function seriesP(p, needA = 4, needB = 4) {
    if (needA <= 0) return 1;
    if (needB <= 0) return 0;
    return p * seriesP(p, needA - 1, needB) + (1 - p) * seriesP(p, needA, needB - 1);
  }
  const choose = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  const lengthOdds = p => [4, 5, 6, 7].map(n => choose(n - 1, 3) * (p ** 4 * (1 - p) ** (n - 4) + (1 - p) ** 4 * p ** (n - 4)));

  function hashSeed(str) {
    let h = 2166136261;
    for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function rng(seed) {
    return () => {
      seed = (seed + 0x6D2B79F5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hostOf = (teams, gameIndex) => {
    const top = TEAMS[teams[0]].rating >= TEAMS[teams[1]].rating ? teams[0] : teams[1];
    return HOME_PATTERN[gameIndex] ? top : teams[0] === top ? teams[1] : teams[0];
  };
  const gamesCache = {};
  function gamesOf(id) {
    if (gamesCache[id]) return gamesCache[id];
    const teams = teamsOf(id, 'results');
    const r = rng(hashSeed(id));
    return (gamesCache[id] = [...(RESULTS[id] || '')].map((c, i) => {
      const win = c === 'a' ? 0 : 1;
      let pts = 98 + Math.floor(r() * 26);
      const margin = 1 + Math.floor(r() ** 1.7 * 21);
      const ot = margin <= 4 && r() < OT_CHANCE;
      if (ot) pts += 6;
      const score = [0, 0];
      score[win] = pts;
      score[1 - win] = pts - margin;
      return { n: i + 1, score, win, ot, host: hostOf(teams, i) };
    }));
  }

  /* ---------- Markup builders ---------- */
  function crest(id, large) {
    const tm = TEAMS[id];
    const d = CREST_SHAPES[teamKeys.indexOf(id) % CREST_SHAPES.length];
    return `<span class="mb-crest${large ? ' mb-crest--lg' : ''}" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="${d}" fill="${tm.color}"/><path d="${d}" fill="url(#mb-sheen)"/><text class="mb-crest__mono" x="12" y="15.4" text-anchor="middle">${tm.city[0]}${tm.nick[0]}</text></svg></span>`;
  }
  const CHECK = '<span class="mb-check" aria-hidden="true"><svg viewBox="0 0 12 12" width="10" height="10" focusable="false"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  const OK_ICON = '<svg class="mb-st__ok" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" focusable="false"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const DETAILS_ICON = '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3 13V8M8 13V3M13 13V6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  const LIVE_DOT = '<span class="mb-live-dot" aria-hidden="true"></span>';

  function oddsHTML(teams, p, label, extra = '') {
    const pa = Math.min(99, Math.max(1, Math.round(p * 100)));
    const [a, b] = teams;
    return `<div class="mb-odds ${extra}"><div class="mb-odds__bar" aria-hidden="true" style="--pa:${pa}%;--ca:${TEAMS[a].color};--cb:${TEAMS[b].color}"><i></i><i></i></div>` +
      `<div class="mb-odds__cap"><span><span class="mb-sr">${a} </span>${pa}%</span><span class="mb-odds__lbl">${esc(label)}</span><span><span class="mb-sr">${b} </span>${100 - pa}%</span></div></div>`;
  }
  const emptyOdds = () => `<div class="mb-odds is-empty"><div class="mb-odds__bar" aria-hidden="true"></div><div class="mb-odds__cap"><span class="mb-odds__lbl">${esc(T('Matchup TBD'))}</span></div></div>`;

  function teamRowHTML(id, slot, team, wins) {
    const tm = TEAMS[team];
    let cls = 'mb-team', pressed, tail, label;
    if (state.mode === 'picks') {
      const pk = state.picks[id];
      if (pk && pk !== team) cls += ' is-out';
      pressed = pk === team;
      tail = CHECK;
      label = T('Pick {team} (seed {seed})', { team: fullName(team), seed: tm.seed });
    } else {
      if (wins[slot] === 4) cls += ' is-win';
      if (wins[1 - slot] === 4) cls += ' is-out';
      pressed = state.pin === team;
      tail = `<span class="mb-wins">${wins[slot]}</span>`;
      label = T('Highlight the road of {team} (seed {seed}, {wins} wins)', { team: fullName(team), seed: tm.seed, wins: wins[slot] });
    }
    if (state.fresh.has(`${id}:${slot}`) && !reduced()) cls += ' is-new';
    return `<button type="button" class="${cls}" data-team="${team}" data-slot="${slot}" aria-pressed="${pressed}" aria-label="${esc(label)}">` +
      `${crest(team)}<span class="mb-seed">${tm.seed}</span><span class="mb-name"><b>${team}</b><span class="mb-nick">${esc(nickOf(team))}</span></span>${tail}</button>`;
  }
  const tbdRowHTML = slot =>
    `<button type="button" class="mb-team is-tbd" data-slot="${slot}" disabled aria-label="${esc(T('To be decided'))}"><span class="mb-crest mb-crest--empty" aria-hidden="true"></span><span class="mb-seed"></span><span class="mb-name"><b>${esc(T('TBD'))}</b><span class="mb-nick">${esc(T('Awaiting pick'))}</span></span>${CHECK}</button>`;

  function whereLabel(id) {
    const s = SERIES[id];
    return s.round === 4 ? T('Strovane Cup Finals') : `${T(s.conf === 'W' ? 'West' : 'East')} · ${T(ROUND_NAMES[s.round])}`;
  }

  // Full status sentence plus a compact form; CSS container queries show the compact one on narrow cards.
  function statusHTML(long, short, shortIcon = '') {
    return `<span class="mb-st mb-st--long">${esc(long)}</span><span class="mb-st mb-st--short">${shortIcon}${esc(short)}</span>`;
  }

  function cardHTML(id) {
    const teams = teamsOf(id);
    const ready = !!(teams[0] && teams[1]);
    let cls = 'mb-card' + (id === 'F' ? ' mb-card--final' : '');
    let status, statusCls = '', odds, wins = [0, 0];

    if (state.mode === 'results') {
      wins = resultWins(id);
      const done = wins[0] === 4 || wins[1] === 4;
      const lead = wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1;
      const score = scoreText(wins);
      const p = gameP(teams[0], teams[1]);
      if (done) {
        status = statusHTML(T('Final · {team} {score}', { team: teams[lead], score }), T('Final'));
        odds = oddsHTML(teams, seriesP(p), T('Pre-series'));
      } else {
        statusCls = 'is-live';
        status = LIVE_DOT + (lead < 0
          ? statusHTML(T('Series tied {score}', { score }), T('Tied {score}', { score }))
          : statusHTML(T('{team} leads {score}', { team: teams[lead], score }), `${teams[lead]} ${score}`));
        odds = oddsHTML(teams, seriesP(p, 4 - wins[0], 4 - wins[1]), T('Win prob.'));
      }
    } else {
      const pk = state.picks[id];
      if (!ready) {
        cls += ' is-waiting';
        status = statusHTML(T('Waiting on earlier picks'), T('Waiting'));
        odds = emptyOdds();
      } else {
        odds = oddsHTML(teams, seriesP(gameP(teams[0], teams[1])), T('Model'));
        if (pk) { statusCls = 'is-open'; status = statusHTML(T('Your pick · {team}', { team: pk }), pk, OK_ICON); }
        else { statusCls = 'is-pick'; status = statusHTML(T('Pick a winner'), T('Pick one')); }
      }
    }
    if (state.cleared.has(id) && !reduced()) cls += ' is-cleared';

    const detailsLabel = !ready ? T('Matchup details unavailable')
      : T(state.mode === 'results' ? 'Game by game: {a} vs {b}' : 'Matchup details: {a} vs {b}', { a: teams[0], b: teams[1] });
    const rows = teams.map((t, i) => (t ? teamRowHTML(id, i, t, wins) : tbdRowHTML(i))).join('');

    return `<article class="${cls}" data-series="${id}" data-conf="${SERIES[id].conf}" aria-label="${esc(whereLabel(id))}">` +
      `<div class="mb-card__top"><p class="mb-card__status ${statusCls}">${status}</p>` +
      `<button type="button" class="mb-details" aria-haspopup="dialog" aria-expanded="false" aria-controls="mb-pop" aria-label="${esc(detailsLabel)}" title="${esc(detailsLabel)}"${ready ? '' : ' disabled'}>${DETAILS_ICON}</button></div>` +
      rows + odds + '</article>';
  }

  /* ---------- Summary under the cup ---------- */
  function summaryHTML() {
    if (state.mode === 'results') {
      const teams = teamsOf('F');
      const wins = resultWins('F');
      const done = wins[0] === 4 || wins[1] === 4;
      const lead = wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1;
      if (done) {
        return `<p class="mb-sum__kicker">${esc(T('Champions'))}</p><p class="mb-sum__big">${esc(fullName(teams[lead]))}</p>` +
          `<p class="mb-sum__meta">${esc(T('{team} won the Strovane Cup {score}.', { team: teams[lead], score: scoreText(wins) }))}</p>`;
      }
      const next = wins[0] + wins[1] + 1;
      const host = TEAMS[hostOf(teams, next - 1)];
      const big = lead < 0 ? T('Series tied {score}', { score: scoreText(wins) }) : T('{team} leads {score}', { team: teams[lead], score: scoreText(wins) });
      const oneAway = lead >= 0 && wins[lead] === 3
        ? T('{team} are one win from the Strovane Cup.', { team: `<strong>${esc(fullName(teams[lead]))}</strong>` }) + ' ' : '';
      return `<p class="mb-sum__kicker">${LIVE_DOT}${esc(T('Game {n} next', { n: next }))}</p><p class="mb-sum__big">${esc(big)}</p>` +
        `<p class="mb-sum__meta">${oneAway}${esc(T('Game {n}: {when} in {city}.', { n: next, when: T(NEXT_TIMES[next] || ''), city: host.city }))}</p>`;
    }

    const n = Object.keys(state.picks).length;
    const champ = state.picks.F;
    if (!champ) {
      return `<p class="mb-sum__kicker">${esc(T('Your bracket'))}</p><p class="mb-sum__big">${esc(T('{n} of 15 picked', { n }))}</p>` +
        `<p class="mb-sum__meta">${esc(T(n === 0 ? 'Start in the first round: click a team to send it through.' : 'Pick every series to crown your champion. Changing an early pick clears the rounds after it.'))}</p>`;
    }
    let upsets = 0, matches = 0, decided = 0, odds = 1;
    for (const s of ORDER) {
      const pk = state.picks[s.id];
      const teams = teamsOf(s.id);
      const other = teams[0] === pk ? teams[1] : teams[0];
      if (TEAMS[pk].seed > TEAMS[other].seed) upsets++;
      odds *= seriesP(gameP(pk, other));
      const real = winnerOf(s.id, 'results');
      if (real) { decided++; if (real === pk) matches++; }
    }
    const oneIn = new Intl.NumberFormat(locale()).format(Math.max(1, Math.round(1 / odds)));
    return `<p class="mb-sum__kicker">${esc(T('Picks complete'))}</p>` +
      `<div class="mb-sum__champ">${crest(champ, true)}<div><p class="mb-sum__label">${esc(T('Your champion'))}</p><p class="mb-sum__big">${esc(fullName(champ))}</p></div></div>` +
      `<dl class="mb-sum__stats"><dt>${esc(T('Upsets picked'))}</dt><dd>${upsets}</dd>` +
      `<dt>${esc(T('Matches real results'))}</dt><dd>${matches}/${decided}</dd>` +
      `<dt>${esc(T('Bracket odds'))}</dt><dd>${esc(T('1 in {n}', { n: oneIn }))}</dd></dl>` +
      `<button type="button" class="mb-btn mb-btn--accent" data-action="results">${esc(T('Compare with results'))}</button>`;
  }

  /* ---------- Minimap ---------- */
  const miniY = (round, idx) => (round === 1 ? 8 + idx * 16 : round === 2 ? 16 + idx * 32 : 32);
  const miniKey = s => (s.id === 'F' ? 'F' : `${s.conf}-${s.round}`);
  const miniRects = {};
  function buildMinimap() {
    minimap.setAttribute('viewBox', '0 0 280 64');
    let paths = '', rects = '';
    for (const s of ORDER) {
      const x = MINI_X[miniKey(s)], w = s.id === 'F' ? MINI_FW : MINI_W, h = s.id === 'F' ? 12 : 8, y = miniY(s.round, s.idx);
      rects += `<rect data-series="${s.id}" x="${x}" y="${y - h / 2}" width="${w}" height="${h}" rx="2"/>`;
      if (s.parent) {
        const p = SERIES[s.parent];
        const px = MINI_X[miniKey(p)], pw = p.id === 'F' ? MINI_FW : MINI_W, py = miniY(p.round, p.idx);
        const x1 = s.conf === 'W' ? x + w : x, x2 = s.conf === 'W' ? px : px + pw;
        paths += `<path d="M${x1} ${y}H${(x1 + x2) / 2}V${py}H${x2}"/>`;
      }
    }
    minimap.innerHTML = paths + rects;
    minimap.querySelectorAll('rect').forEach(r => { miniRects[r.dataset.series] = r; });
  }
  function renderMinimap() {
    for (const s of ORDER) {
      const r = miniRects[s.id];
      const w = winnerOf(s.id);
      r.style.fill = w ? TEAMS[w].color : '';
      r.classList.toggle('is-active', s.round === state.activeRound);
    }
  }

  /* ---------- Connectors ---------- */
  const wirePaths = {};
  let wiresDrawn = false;
  function updateWires() {
    if (state.layout !== 'desktop') return;
    const box = board.getBoundingClientRect();
    for (const s of ORDER) {
      if (!s.parent) continue;
      let path = wirePaths[s.id];
      if (!path) {
        path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('class', 'mb-wire');
        path.setAttribute('pathLength', '1');
        path.style.setProperty('--r', s.round - 1);
        wiresG.appendChild(path);
        wirePaths[s.id] = path;
      }
      const child = board.querySelector(`.mb-card[data-series="${s.id}"]`);
      const parent = board.querySelector(`.mb-card[data-series="${s.parent}"]`);
      if (!child || !parent) continue;
      const c = child.getBoundingClientRect();
      const pr = parent.getBoundingClientRect();
      const row = parent.querySelectorAll('.mb-team')[s.slot];
      const rr = (row || parent).getBoundingClientRect();
      const west = s.conf === 'W';
      const x1 = (west ? c.right : c.left) - box.left;
      const y1 = c.top + c.height / 2 - box.top;
      const x2 = (west ? pr.left : pr.right) - box.left;
      const y2 = rr.top + rr.height / 2 - box.top;
      const mx = (x1 + x2) / 2;
      path.setAttribute('d', `M${x1.toFixed(1)} ${y1.toFixed(1)}H${mx.toFixed(1)}V${y2.toFixed(1)}H${x2.toFixed(1)}`);
      const w = winnerOf(s.id);
      path.classList.toggle('is-adv', !!w);
      if (w) path.style.setProperty('--c', TEAMS[w].color);
    }
  }
  function startDraw() {
    if (wiresDrawn || state.layout !== 'desktop') return;
    wiresDrawn = true;
    updateWires();
    requestAnimationFrame(() => requestAnimationFrame(() => wiresSvg.classList.add('is-drawn')));
  }

  /* ---------- Path tracing ---------- */
  function applyTrace() {
    const team = state.hover || state.focus || state.pin;
    ROOT.classList.toggle('is-tracing', !!team);
    ROOT.querySelectorAll('.mb-card[data-series]').forEach(card => {
      card.classList.toggle('is-on', !!team && teamsOf(card.dataset.series).includes(team));
    });
    ROOT.querySelectorAll('.mb-team[data-team]').forEach(row => {
      row.classList.toggle('is-trace', !!team && row.dataset.team === team);
      if (state.mode === 'results') row.setAttribute('aria-pressed', String(state.pin === row.dataset.team));
    });
    for (const id in wirePaths) wirePaths[id].classList.toggle('is-hot', !!team && winnerOf(id) === team);
  }

  /* ---------- Render ---------- */
  function placeCenter() {
    const zone = ROOT.querySelector(`[data-zone="${state.layout === 'desktop' ? 'd' : 'm'}-F"]`);
    if (zone && centerblock.parentNode !== zone) zone.appendChild(centerblock);
  }

  function render() {
    closePop(false);
    const active = document.activeElement;
    let restore = null;
    if (active && ROOT.contains(active)) {
      const card = active.closest('.mb-card');
      if (card && active.matches('.mb-team')) restore = `[data-series="${card.dataset.series}"] .mb-team[data-slot="${active.dataset.slot}"]`;
      else if (card && active.matches('.mb-details')) restore = `[data-series="${card.dataset.series}"] .mb-details`;
    }

    const pfx = state.layout === 'desktop' ? 'd' : 'm';
    const other = pfx === 'd' ? 'm' : 'd';
    ROOT.querySelectorAll(`[data-zone^="${other}-"]:not([data-zone$="-F"])`).forEach(z => { z.innerHTML = ''; });
    const buckets = new Map();
    for (const s of ORDER) {
      const zone = s.id === 'F' ? finalSlot : ROOT.querySelector(`[data-zone="${pfx}-${s.conf}-${s.round}"]`);
      if (!zone) continue;
      buckets.set(zone, (buckets.get(zone) || '') + cardHTML(s.id));
    }
    buckets.forEach((html, zone) => { zone.innerHTML = html; });

    summary.innerHTML = summaryHTML();
    const champ = state.mode === 'picks' ? state.picks.F : null;
    trophy.style.setProperty('--cup-glow', champ ? TEAMS[champ].color : '#F97316');

    const n = Object.keys(state.picks).length;
    progressBar.style.width = `${(n / TOTAL_SERIES) * 100}%`;
    progressText.textContent = T('{n} of 15 picks', { n });
    resetBtn.disabled = n === 0;
    tabs.forEach(tab => {
      const round = +tab.dataset.round;
      const count = ORDER.filter(s => s.round === round && state.picks[s.id]).length;
      const el = tab.querySelector('[data-count]');
      if (el) el.textContent = `${count}/${ROUND_SIZES[round]}`;
    });

    renderMinimap();
    updateWires();
    applyTrace();
    state.fresh.clear();
    state.cleared.clear();

    if (restore) {
      const el = ROOT.querySelector(restore);
      if (el && !el.disabled) el.focus({ preventScroll: true });
    }
  }

  /* ---------- Announcements ---------- */
  function announce(msg) {
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = msg; });
  }

  /* ---------- Picks ---------- */
  function validatePicks() {
    const cleared = [];
    for (const s of ORDER) {
      const pk = state.picks[s.id];
      if (pk && !teamsOf(s.id).includes(pk)) { delete state.picks[s.id]; cleared.push(s.id); }
    }
    return cleared;
  }
  function pick(id, team) {
    const s = SERIES[id];
    const removing = state.picks[id] === team;
    if (removing) delete state.picks[id];
    else {
      state.picks[id] = team;
      if (s.parent) state.fresh.add(`${s.parent}:${s.slot}`);
    }
    const cleared = validatePicks();
    cleared.forEach(c => state.cleared.add(c));
    render();

    let msg = removing ? T('Pick removed: {where}.', { where: whereLabel(id) }) : T('Picked {team}: {where}.', { team: fullName(team), where: whereLabel(id) });
    if (cleared.length) msg += ' ' + (cleared.length === 1 ? T('1 later pick cleared.') : T('{n} later picks cleared.', { n: cleared.length }));
    if (state.picks.F && !removing && Object.keys(state.picks).length === TOTAL_SERIES) msg += ' ' + T('Bracket complete. Your champion: {team}.', { team: fullName(state.picks.F) });
    announce(msg);
  }
  function resetPicks() {
    Object.keys(state.picks).forEach(id => state.cleared.add(id));
    state.picks = {};
    render();
    announce(T('All picks cleared.'));
    const first = ROOT.querySelector(`[data-zone="${state.layout === 'desktop' ? 'd' : 'm'}-W-1"] .mb-team`);
    if (first) first.focus({ preventScroll: true });
  }
  function setMode(mode) {
    if (mode === state.mode) return;
    state.mode = mode;
    ROOT.dataset.mode = mode;
    ROOT.querySelectorAll('[data-set-mode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setMode === mode)));
    state.pin = null;
    render();
    announce(T(mode === 'picks' ? 'Picks mode. Click a team in every series to send it through.' : 'Showing real results.'));
  }

  /* ---------- Popover ---------- */
  let popAnchor = null;
  function fillPop(id) {
    const teams = teamsOf(id);
    popKicker.textContent = whereLabel(id);
    popTitle.textContent = T('{a} vs {b}', { a: teams[0], b: teams[1] });
    const p = gameP(teams[0], teams[1]);
    let html = '';

    if (state.mode === 'results') {
      const wins = resultWins(id);
      const done = wins[0] === 4 || wins[1] === 4;
      const lead = wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1;
      const status = done ? T('Series won by {team}, {score}', { team: fullName(teams[lead]), score: scoreText(wins) })
        : lead < 0 ? T('Series tied {score}', { score: scoreText(wins) })
        : T('Series leader: {team}, {score}', { team: fullName(teams[lead]), score: scoreText(wins) });
      html += `<p class="mb-pop__status">${esc(status)}</p>`;
      html += done ? oddsHTML(teams, seriesP(p), T('Pre-series odds'), 'mb-odds--pop')
        : oddsHTML(teams, seriesP(p, 4 - wins[0], 4 - wins[1]), T('Win probability now'), 'mb-odds--pop');
      html += `<p class="mb-pop__sub">${esc(T('Game by game'))}</p><ol class="mb-games">`;
      for (const g of gamesOf(id)) {
        const side = i => `<span class="${g.win === i ? 'is-w' : ''}">${i === 0 ? `${teams[0]} <b>${g.score[0]}</b>` : `<b>${g.score[1]}</b> ${teams[1]}`}</span>`;
        html += `<li class="mb-game"><span class="mb-game__n">${esc(T('G{n}', { n: g.n }))}</span><span class="mb-game__score">${side(0)}<span aria-hidden="true">–</span>${side(1)}</span>` +
          `<span class="mb-game__meta">${g.ot ? `<em>${esc(T('OT'))}</em>` : ''}${esc(T('@ {team}', { team: g.host }))}</span></li>`;
      }
      if (!done) {
        const played = wins[0] + wins[1];
        const last = Math.min(7, played + (4 - wins[0]) + (4 - wins[1]) - 1);
        for (let n = played + 1; n <= last; n++) {
          const when = NEXT_TIMES[n] ? `${T(NEXT_TIMES[n])} · ` : '';
          html += `<li class="mb-game${n === played + 1 ? ' is-next' : ''}"><span class="mb-game__n">${esc(T('G{n}', { n }))}</span>` +
            `<span class="mb-game__score">${esc(T(n === played + 1 ? 'Next up' : 'If needed'))}</span>` +
            `<span class="mb-game__meta mb-game__when">${esc(when + T('@ {team}', { team: hostOf(teams, n - 1) }))}</span></li>`;
        }
      }
      html += '</ol>';
    } else {
      const fav = p >= 0.5 ? teams[0] : teams[1];
      html += `<p class="mb-pop__status">${esc(T('{team} favored', { team: fullName(fav) }))}</p>`;
      html += oddsHTML(teams, seriesP(p), T('Model odds'), 'mb-odds--pop');
      html += `<p class="mb-pop__sub">${esc(T('Series length'))}</p>`;
      const dist = lengthOdds(p);
      const max = Math.max(...dist);
      html += '<ul class="mb-len">' + dist.map((v, i) =>
        `<li><span class="mb-len__bar" aria-hidden="true" style="--h:${((v / max) * 100).toFixed(1)}%"></span><b>${Math.round(v * 100)}%</b><span>${esc(T('{n} games', { n: i + 4 }))}</span></li>`).join('') + '</ul>';
      html += `<p class="mb-pop__note mb-pop__note--end">${esc(T('Projected from regular-season ratings. Your picks decide who advances, not these odds.'))}</p>`;
    }
    popBody.innerHTML = html;
  }
  function positionPop() {
    if (!popAnchor || pop.hidden) return;
    if (!popAnchor.isConnected) { closePop(false); return; }
    const r = popAnchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    const left = Math.min(Math.max(r.right - pw, POP_MARGIN), Math.max(POP_MARGIN, vw - pw - POP_MARGIN));
    let top = r.bottom + POP_GAP;
    if (top + ph > vh - POP_MARGIN) top = r.top - ph - POP_GAP >= POP_MARGIN ? r.top - ph - POP_GAP : Math.max(POP_MARGIN, vh - ph - POP_MARGIN);
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }
  function openPop(btn) {
    if (popAnchor) popAnchor.setAttribute('aria-expanded', 'false');
    fillPop(btn.closest('.mb-card').dataset.series);
    pop.hidden = false;
    popAnchor = btn;
    btn.setAttribute('aria-expanded', 'true');
    positionPop();
    pop.classList.remove('is-in');
    void pop.offsetWidth;
    pop.classList.add('is-in');
    pop.focus({ preventScroll: true });
  }
  function closePop(returnFocus) {
    if (pop.hidden) return;
    pop.hidden = true;
    pop.classList.remove('is-in');
    const anchor = popAnchor;
    popAnchor = null;
    if (anchor) {
      anchor.setAttribute('aria-expanded', 'false');
      if (returnFocus && anchor.isConnected) anchor.focus({ preventScroll: true });
    }
  }

  /* ---------- Mobile rounds ---------- */
  let scrollLock = false, lockTimer = 0, scrollRaf = 0;
  // The carousel has inline padding (it bleeds to the screen edge), so snap positions sit that far left of offsetLeft.
  const scrollPad = () => parseFloat(getComputedStyle(scroller).scrollPaddingLeft) || 0;
  function updateRoundUI() {
    tabs.forEach(tab => {
      if (+tab.dataset.round === state.activeRound) tab.setAttribute('aria-current', 'true');
      else tab.removeAttribute('aria-current');
    });
    renderMinimap();
  }
  // When a tab is used far down the page, bring the top of the cards back under the sticky nav,
  // so a short round (Finals) never opens onto empty space.
  function revealScroller(behavior) {
    const offset = mnav.offsetHeight + REVEAL_GAP;
    const top = scroller.getBoundingClientRect().top;
    if (top >= offset) return;
    window.scrollTo({ top: window.scrollY + top - offset, behavior });
  }
  function goToRound(round, reveal = false) {
    state.activeRound = round;
    updateRoundUI();
    const col = columns[round - 1];
    if (!col) return;
    scrollLock = true;
    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => { scrollLock = false; }, SCROLL_SETTLE_MS * 5);
    const behavior = reduced() ? 'auto' : 'smooth';
    const x = Math.max(0, col.offsetLeft - scrollPad());
    if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ left: x, behavior });
    else scroller.scrollLeft = x;
    if (reveal) revealScroller(behavior);
  }
  function syncRoundFromScroll() {
    const max = scroller.scrollWidth - scroller.clientWidth;
    const x = scroller.scrollLeft;
    let round = 1;
    if (max > 0 && x >= max - 2) round = columns.length;
    else {
      const pad = scrollPad();
      let best = Infinity;
      columns.forEach((col, i) => { const d = Math.abs(col.offsetLeft - pad - x); if (d < best) { best = d; round = i + 1; } });
    }
    if (round !== state.activeRound) { state.activeRound = round; updateRoundUI(); }
  }
  scroller.addEventListener('scroll', () => {
    if (scrollLock) {
      clearTimeout(lockTimer);
      lockTimer = setTimeout(() => { scrollLock = false; }, SCROLL_SETTLE_MS);
      return;
    }
    if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; syncRoundFromScroll(); });
  }, { passive: true });

  /* ---------- Layout ---------- */
  let visible = true;
  function setLayout() {
    const layout = !desktopMq || desktopMq.matches ? 'desktop' : 'mobile';
    if (layout === state.layout) return;
    state.layout = layout;
    stage.dataset.layout = layout;
    placeCenter();
    render();
    if (layout === 'desktop' && visible) startDraw();
  }

  /* ---------- Events ---------- */
  ROOT.addEventListener('click', e => {
    const t = e.target;
    const modeBtn = t.closest('[data-set-mode]');
    if (modeBtn) { setMode(modeBtn.dataset.setMode); return; }
    if (t.closest('[data-reset]')) { resetPicks(); return; }
    const action = t.closest('[data-action]');
    if (action) { if (action.dataset.action === 'results') setMode('results'); return; }
    if (t.closest('[data-pop-close]')) { closePop(true); return; }
    const details = t.closest('.mb-details');
    if (details) { if (popAnchor === details && !pop.hidden) closePop(true); else openPop(details); return; }
    const row = t.closest('.mb-team[data-team]');
    if (row) {
      const id = row.closest('.mb-card').dataset.series;
      if (state.mode === 'picks') pick(id, row.dataset.team);
      else { state.pin = state.pin === row.dataset.team ? null : row.dataset.team; applyTrace(); }
      return;
    }
    const tab = t.closest('.mb-tab');
    if (tab) goToRound(+tab.dataset.round, true);
  });

  ROOT.addEventListener('pointerover', e => {
    const row = e.target.closest('.mb-team[data-team]');
    const team = row ? row.dataset.team : null;
    if (team !== state.hover) { state.hover = team; applyTrace(); }
  });
  ROOT.addEventListener('pointerleave', () => { if (state.hover) { state.hover = null; applyTrace(); } });
  ROOT.addEventListener('focusin', e => {
    const row = e.target.closest && e.target.closest('.mb-team[data-team]');
    const team = row ? row.dataset.team : null;
    if (team !== state.focus) { state.focus = team; applyTrace(); }
  });
  ROOT.addEventListener('focusout', () => { if (state.focus) { state.focus = null; applyTrace(); } });

  document.addEventListener('click', e => {
    if (!pop.hidden && !pop.contains(e.target) && !(e.target.closest && e.target.closest('.mb-details'))) closePop(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!pop.hidden) closePop(true);
    else if (state.pin) { state.pin = null; applyTrace(); }
  });

  let posRaf = 0;
  const schedulePop = () => { if (!pop.hidden && !posRaf) posRaf = requestAnimationFrame(() => { posRaf = 0; positionPop(); }); };
  window.addEventListener('scroll', schedulePop, { passive: true, capture: true });

  let wireRaf = 0;
  const scheduleWires = () => { if (!wireRaf) wireRaf = requestAnimationFrame(() => { wireRaf = 0; updateWires(); }); };
  window.addEventListener('resize', () => { scheduleWires(); closePop(false); });
  if ('ResizeObserver' in window) new ResizeObserver(scheduleWires).observe(board);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleWires).catch(() => {});

  if (desktopMq) {
    if (typeof desktopMq.addEventListener === 'function') desktopMq.addEventListener('change', setLayout);
    else if (typeof desktopMq.addListener === 'function') desktopMq.addListener(setLayout);
  }

  // Pause CSS loops (live dot, cup glint) when the section is off screen or the tab is hidden.
  const syncPause = () => ROOT.classList.toggle('is-paused', !visible || document.hidden);
  document.addEventListener('visibilitychange', syncPause);

  /* ---------- Init ---------- */
  buildMinimap();
  setLayout();

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      syncPause();
    }).observe(ROOT);
    const drawIo = new IntersectionObserver(entries => {
      if (entries.some(en => en.isIntersecting) && state.layout === 'desktop') { startDraw(); drawIo.disconnect(); }
    }, { threshold: 0.15 });
    drawIo.observe(board);
  } else {
    startDraw();
  }
})();
