'use strict';

(() => {
  const ROOT = document.querySelector('[data-play-diagram]');
  if (!ROOT) return;

  /* ---------- Options ---------- */
  const RIM = [250, 52.5];          // rim centre in court units (viewBox)
  const TOKEN_R = 15;               // offensive circle radius
  const DEF_R = 13;                 // defender disc radius
  const BALL_R = 6.5;
  const BALL_OFFSET = [12, 11];     // ball position relative to the player holding it
  const SMALL_COURT = 440;          // px; below this rendered court width tokens and ball are drawn larger
  const SMALL_SCALE = 1.25;         // token and ball scale on a small court, so numbers stay readable on phones
  const END_GAP = 21;               // move lines stop this far before the token that ends on them
  const PASS_GAP = 19;              // pass lines leave this gap at both players
  const SHOT_GAP = [16, 9];         // shot line gap at the shooter and at the rim
  const MIN_LINE = 12;              // shorter adjustments move the token without drawing a line
  const TBAR_HALF = 12;
  const ZIG_STEP = 9;
  const ZIG_AMP = 5;
  const ZIG_TAIL = 8;               // straight run before the dribble arrowhead
  const SMOOTH_STEPS = 14;          // samples per waypoint segment
  const SHOT_ARC = .26;             // bulge of the shot arc relative to its length
  const LINE_LEAD = .14;            // share of each move in which the line is drawn ahead of the token
  const OVERSHOOT = 1.15;           // easeOutBack strength for token arrival
  const TRAIL_PX = 56;
  const TRAIL_OPACITY = .22;
  const DRIBBLE_BOUNCES = 7;
  const DRIBBLE_SQUASH = .24;       // share the ball shrinks at the floor: a top-down bounce that never covers the number
  const SPEED = 1;                  // timeline playback rate
  const END_HOLD = 1800;            // ms the finished play stays on screen before looping
  const RIPPLE_MS = 750;
  const SCORE_MS = 420;
  const NET_DROP = 12;
  const STEP_EPS = 40;              // ms; closer than this to a step end counts as "at the end"
  const SCRUB_KEY_MS = 250;         // ms moved by one arrow key press while the timeline slider has focus
  const DEFAULT_PLAY = 'classic';
  const DEFAULT_COVERAGE = 'drop';

  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const NS = 'http://www.w3.org/2000/svg';
  const KEYS = ['d1', 'd2', 'd3', 'd4', 'd5', 'o1', 'o2', 'o3', 'o4', 'o5'];
  const MOVES = new Set(['cut', 'dribble', 'screen', 'def']);

  /* ---------- Plays ----------
     Each action: [who, type, waypoints | receiver | null, start, end], start and end as fractions of the step. */
  const USE_SCREEN = ['o1', 'dribble', [[208, 354], [172, 318], [160, 262]], .05, .85];
  const X1_OVER = ['d1', 'def', [[256, 345], [232, 362], [200, 346]], .3, .92];
  const KEEP_ALIVE = ['o1', 'dribble', [[150, 226]], .1, .75];
  const X1_CHASE = ['d1', 'def', [[166, 288]], .1, .85];

  const PLAYS = {
    classic: {
      name: 'Classic Pick and Roll',
      summary: 'Ball screen at the top of the key, then the screener rolls hard to the rim.',
      points: '+2',
      ball: 'o1',
      start: { o1: [250, 340], o2: [478, 46], o3: [440, 236], o4: [22, 46], o5: [160, 118], d1: [250, 310], d2: [455, 72], d3: [418, 214], d4: [48, 72], d5: [182, 100] },
      steps: [
        {
          title: 'Set the screen', dur: 1800,
          text: "5 sprints up from the block and sets a wide screen on X1's right hip while 1 waits for it to arrive.",
          off: [['o5', 'screen', [[196, 226], [226, 320]], 0, .8]],
          drop: [['d5', 'def', [[205, 188]], .15, .85]],
          hedge: [['d5', 'def', [[200, 215], [212, 272]], .1, .85]],
          read: { drop: 'X5 sinks to the free-throw line and stays below the screen.', hedge: 'X5 follows 5 all the way up and waits at the level of the screen, ready to jump out.' },
        },
        {
          title: 'Use the screen', dur: 1900,
          text: '1 comes off the screen going left, shoulder to shoulder with 5 so X1 cannot slip through the gap.',
          off: [USE_SCREEN], def: [X1_OVER],
          drop: [['d5', 'def', [[198, 206]], .2, .8]],
          hedge: [['d5', 'def', [[200, 296]], .1, .55]],
          read: { drop: 'X5 holds at the nail while X1 fights over the top of the screen, trailing the play.', hedge: 'X5 jumps out hard above the screen and pushes 1 wide, toward the sideline.' },
        },
        {
          title: 'Roll to the rim', dur: 1800,
          text: '5 opens to the ball and rolls hard down the lane while 1 keeps the dribble alive to hold the defense.',
          off: [['o5', 'cut', [[238, 240], [262, 132]], .05, .8], KEEP_ALIVE], def: [X1_CHASE],
          drop: [['d5', 'def', [[178, 228]], .1, .7]],
          hedge: [['d5', 'def', [[226, 240], [226, 182]], .15, .95]],
          read: { drop: 'X5 has to step up to contain the ball, which leaves 5 rolling behind him with no one in front.', hedge: 'X5 retreats to find the roller while X1 recovers to the ball; for a moment 5 is a step ahead of everyone.' },
        },
        {
          title: 'Pocket pass', dur: 1700,
          text: '1 slips a bounce pass into the pocket, hitting 5 in stride near the front of the rim.',
          off: [['o5', 'cut', [[256, 98]], 0, .55], ['o1', 'pass', 'o5', .12, .6]],
          drop: [['d5', 'def', [[222, 140]], .2, .9]],
          hedge: [['d4', 'def', [[150, 90], [200, 86]], 0, .6], ['d5', 'def', [[236, 140]], .2, .9]],
          read: { drop: 'X5 is caught up high and turns too late; the pocket pass slips past his hip.', hedge: 'X4 rotates over from the corner to tag the roller, which leaves 4 open behind him.' },
        },
        {
          title: 'Finish', dur: 2300,
          text: '5 gathers off two feet and finishes at the rim before the help can arrive.',
          off: [['o5', 'cut', [[252, 74]], 0, .3], ['o5', 'shot', null, .32, .62]],
          drop: [['d5', 'def', [[236, 104]], .05, .5]],
          hedge: [['d4', 'def', [[224, 84]], .05, .5], ['d5', 'def', [[244, 118]], .05, .5]],
          read: { drop: 'X5 arrives a beat late, so the best he can do is contest from behind.', hedge: 'The tag came too late to stop the layup, and 4 was still open in the corner as a second option.' },
        },
      ],
    },
    pop: {
      name: 'Pick and Pop',
      summary: 'The screener spots up at the arc instead of rolling, punishing a big who sinks into the paint.',
      points: '+3',
      ball: 'o1',
      start: { o1: [250, 340], o2: [440, 236], o3: [22, 46], o4: [176, 192], o5: [345, 40], d1: [250, 310], d2: [418, 214], d3: [48, 72], d4: [190, 170], d5: [322, 62] },
      steps: [
        {
          title: 'Set the screen', dur: 1700,
          text: '4 steps up from the elbow and sets the screen on X1, squaring his shoulders to the sideline.',
          off: [['o4', 'screen', [[200, 262], [226, 320]], 0, .8]],
          drop: [['d4', 'def', [[204, 206]], .15, .85]],
          hedge: [['d4', 'def', [[206, 240], [212, 272]], .1, .85]],
          read: { drop: 'X4 stays below the screen near the free-throw line, guarding the paint first.', hedge: 'X4 walks up with the screener and sits at the level, ready to jump out at the ball.' },
        },
        {
          title: 'Use the screen', dur: 1800,
          text: '1 attacks off the screen going left and gets downhill toward the paint.',
          off: [USE_SCREEN], def: [X1_OVER],
          drop: [['d4', 'def', [[196, 222]], .2, .8]],
          hedge: [['d4', 'def', [[200, 296]], .1, .55]],
          read: { drop: 'X4 backpedals to keep 1 in front, eyes on the ball and his back to the screener.', hedge: 'X4 jumps out high and forces 1 to retreat a dribble wider than he wanted.' },
        },
        {
          title: 'Pop to the arc', dur: 1800,
          text: 'Instead of rolling, 4 fades back behind the three-point line and spots up with his hands ready.',
          off: [['o4', 'cut', [[268, 346], [330, 318]], .05, .75], KEEP_ALIVE], def: [X1_CHASE],
          drop: [['d4', 'def', [[172, 206]], .1, .75]],
          hedge: [['d4', 'def', [[246, 300]], .3, .95]],
          read: { drop: 'X4 is drawn toward the ball and the paint, so nobody is within ten feet of the popper.', hedge: 'After the hedge X4 has a long way back; he is still recovering when 4 sets his feet.' },
        },
        {
          title: 'Kick-out pass', dur: 1600,
          text: '1 kicks it out on time, hitting 4 in his shooting pocket before the closeout arrives.',
          off: [['o1', 'pass', 'o4', .1, .55]],
          drop: [['d4', 'def', [[300, 300]], .3, .95]],
          hedge: [['d4', 'def', [[304, 306]], .2, .8]],
          read: { drop: 'X4 sprints out on a closeout that started far too late to bother the shot.', hedge: 'X4 closes out under control, but the hedge cost him the step he needed.' },
        },
        {
          title: 'Catch and shoot', dur: 2400,
          text: '4 rises into a rhythm three from the right slot while the defense is still rotating.',
          off: [['o4', 'shot', null, .15, .55]],
          drop: [['d4', 'def', [[308, 302]], 0, .35]],
          hedge: [['d4', 'def', [[310, 300]], 0, .35]],
          read: { drop: 'Drop invites this shot: against a big who can shoot, the coverage has to change.', hedge: 'The hedge kept the ball out of the paint but gave the popper an open catch.' },
        },
      ],
    },
    spain: {
      name: 'Spain Pick and Roll',
      summary: "A pick and roll with a back screen on the roller's defender, so the big gets a clean lane to the rim.",
      points: '+2',
      ball: 'o1',
      start: { o1: [250, 340], o2: [440, 236], o3: [22, 46], o4: [478, 46], o5: [160, 118], d1: [250, 310], d2: [418, 214], d3: [48, 72], d4: [455, 72], d5: [182, 100] },
      steps: [
        {
          title: 'Set the screen', dur: 1800,
          text: '5 sprints up to screen for 1 while 2 lifts from the wing and lurks behind the play near the top of the key.',
          off: [['o5', 'screen', [[196, 226], [226, 320]], 0, .8], ['o2', 'cut', [[372, 270], [292, 268]], .1, .9]],
          def: [['d2', 'def', [[350, 245], [296, 236]], .2, .95]],
          drop: [['d5', 'def', [[205, 188]], .15, .85]],
          hedge: [['d5', 'def', [[200, 215], [212, 272]], .1, .85]],
          read: { drop: 'X5 sinks toward the free-throw line, exactly where the back screen will find him.', hedge: 'X5 climbs to the level of the screen, and X2 follows 2 toward the middle.' },
        },
        {
          title: 'Use the screen', dur: 1800,
          text: '1 turns the corner off the screen going left and draws X1 behind him.',
          off: [USE_SCREEN], def: [X1_OVER],
          drop: [['d5', 'def', [[198, 206]], .2, .8]],
          hedge: [['d5', 'def', [[200, 296]], .1, .55]],
          read: { drop: 'X5 holds at the nail in front of the ball, with his back to 2.', hedge: 'X5 jumps out above the screen and stalls 1, then has to sprint back to the paint.' },
        },
        {
          title: 'Back screen', dur: 1800,
          text: '2 sets a back screen on X5 just as 5 starts to roll, wiping out the defender who should meet him.',
          off: [['o2', 'screen', [[262, 224], [218, 170]], 0, .6], ['o5', 'cut', [[244, 240], [268, 132]], .25, .95], KEEP_ALIVE],
          def: [X1_CHASE, ['d2', 'def', [[268, 214]], .3, .9]],
          drop: [['d5', 'def', [[206, 198]], .5, .9]],
          hedge: [['d5', 'def', [[214, 236], [210, 206]], .1, .85]],
          read: { drop: 'X5 is pinned by the back screen and cannot slide back to the rim with the roller.', hedge: 'X5 tries to recover from the hedge and runs straight into the back screen.' },
        },
        {
          title: 'Pocket pass', dur: 1700,
          text: '1 hits 5 with a pocket pass on the roll, and 2 flares out to the arc after his screen.',
          off: [['o5', 'cut', [[258, 96]], 0, .55], ['o1', 'pass', 'o5', .12, .6], ['o2', 'cut', [[262, 250], [300, 316]], .2, .9]],
          def: [['d2', 'def', [[246, 144]], .1, .7]],
          drop: [['d5', 'def', [[226, 150]], .4, .95]],
          hedge: [['d5', 'def', [[218, 184]], .3, .9]],
          read: { drop: 'With X5 screened out, X2 is the only help and has to choose between the roller and 2.', hedge: 'X2 leaves 2 to tag the roller, so the flare to the arc is wide open if the lane closes.' },
        },
        {
          title: 'Finish', dur: 2300,
          text: '5 catches with a clear lane and finishes at the rim before X2 can rotate over.',
          off: [['o5', 'cut', [[252, 74]], 0, .3], ['o5', 'shot', null, .32, .62]],
          def: [['d2', 'def', [[236, 100]], .05, .5]],
          read: { drop: 'Drop coverage alone has no answer here; the defense needs to switch the back screen.', hedge: 'The hedge put two defenders on the ball, so the late tag from X2 is all that is left.' },
        },
      ],
    },
  };

  const COVERAGES = {
    drop: { chip: 'Drop coverage', hint: "Drop: the screener's defender sinks into the paint and protects the rim." },
    hedge: { chip: 'Hedge coverage', hint: "Hedge: the screener's defender jumps out high to stall the ball, then races back to his man." },
  };

  /* ---------- Elements ---------- */
  const $ = id => document.getElementById(id);
  const els = {
    masks: $('prd-masks'), ghost: $('prd-ghost'), trails: $('prd-trails'), live: $('prd-live'), tokens: $('prd-tokens'),
    ripple: $('prd-ripple'), score: $('prd-score'),
    prev: $('prd-prev'), play: $('prd-play'), next: $('prd-next'),
    segs: $('prd-segs'), scrub: $('prd-scrub'), time: $('prd-time'),
    playName: $('prd-play-name'), playSum: $('prd-play-sum'),
    caption: $('prd-caption'), capNum: $('prd-cap-num'), capOf: $('prd-cap-of'), capTitle: $('prd-cap-title'), capText: $('prd-cap-text'),
    readChip: $('prd-read-chip'), readText: $('prd-read-text'), covHint: $('prd-cov-hint'),
    steps: $('prd-steps'), court: ROOT.querySelector('.court'),
  };
  const playBtns = [...ROOT.querySelectorAll('[data-play]')];
  const covBtns = [...ROOT.querySelectorAll('[data-coverage]')];

  /* ---------- Math and geometry ---------- */
  const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutBack = t => { const c3 = OVERSHOOT + 1; return 1 + c3 * Math.pow(t - 1, 3) + OVERSHOOT * Math.pow(t - 1, 2); };
  const f = n => Math.round(n * 10) / 10;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]];

  // Catmull-Rom through the waypoints, returned as a dense polyline.
  function smooth(pts) {
    if (pts.length < 2) return pts.map(p => p.slice());
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || pts[i + 1];
      for (let k = 0; k < SMOOTH_STEPS; k++) {
        const t = k / SMOOTH_STEPS, t2 = t * t, t3 = t2 * t;
        const c = j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
        out.push([c(0), c(1)]);
      }
    }
    out.push(pts[pts.length - 1].slice());
    return out;
  }

  function measure(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    return { pts, cum, len: cum[cum.length - 1] };
  }

  // Point at arc length s; past the end it extrapolates along the last segment so overshoot stays on line.
  function at(m, s) {
    const { pts, cum, len } = m;
    const n = pts.length;
    if (n < 2 || len === 0 || s <= 0) return pts[0].slice();
    if (s >= len) {
      const a = pts[n - 2], b = pts[n - 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = (s - len) / d;
      return [b[0] + (b[0] - a[0]) * k, b[1] + (b[1] - a[1]) * k];
    }
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s) lo = mid; else hi = mid; }
    const k = (s - cum[lo]) / ((cum[hi] - cum[lo]) || 1);
    return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * k, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * k];
  }

  function tangent(m, s) {
    if (m.len === 0) return [0, -1];
    const a = at(m, Math.max(0, s - 1)), b = at(m, Math.min(m.len, s + 1));
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
  }

  function slice(m, a, b) {
    const out = [at(m, a)];
    for (let i = 0; i < m.pts.length; i++) if (m.cum[i] > a && m.cum[i] < b) out.push(m.pts[i]);
    out.push(at(m, b));
    return out;
  }

  function trim(m, startGap, endGap) {
    const a = startGap, b = m.len - endGap;
    return b <= a ? measure([at(m, a)]) : measure(slice(m, a, b));
  }

  function arcPts(a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    let nx = -dy / d, ny = dx / d;
    if (ny > 0 || (Math.abs(ny) < 1e-3 && nx < 0)) { nx = -nx; ny = -ny; }   // bulge up the screen
    const cx = (a[0] + b[0]) / 2 + nx * d * SHOT_ARC, cy = (a[1] + b[1]) / 2 + ny * d * SHOT_ARC;
    const out = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24, u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * cx + t * t * b[0], u * u * a[1] + 2 * u * t * cy + t * t * b[1]]);
    }
    return out;
  }

  const toD = pts => pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join('');

  function zigzagD(m) {
    if (m.len < 24) return toD(m.pts);
    const run = m.len - ZIG_TAIL, n = Math.max(2, Math.round(run / ZIG_STEP)), pts = [];
    for (let k = 0; k <= n; k++) {
      const s = run * k / n, p = at(m, s), d = tangent(m, s);
      const amp = k === 0 || k === n ? 0 : ZIG_AMP * (k % 2 ? 1 : -1);
      pts.push([p[0] - d[1] * amp, p[1] + d[0] * amp]);
    }
    pts.push(at(m, m.len));
    return toD(pts);
  }

  function headD(m) {
    const e = at(m, m.len), d = tangent(m, m.len), p = [-d[1], d[0]];
    const tip = [e[0] + d[0] * 5, e[1] + d[1] * 5], b = [e[0] - d[0] * 7, e[1] - d[1] * 7];
    return `M${f(tip[0])} ${f(tip[1])}L${f(b[0] + p[0] * 5)} ${f(b[1] + p[1] * 5)}L${f(b[0] - p[0] * 5)} ${f(b[1] - p[1] * 5)}Z`;
  }

  function tbarD(m) {
    const e = at(m, m.len), d = tangent(m, m.len), p = [-d[1], d[0]];
    return `M${f(e[0] + p[0] * TBAR_HALF)} ${f(e[1] + p[1] * TBAR_HALF)}L${f(e[0] - p[0] * TBAR_HALF)} ${f(e[1] - p[1] * TBAR_HALF)}`;
  }

  function svg(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }

  /* ---------- Compile a play for one coverage ---------- */
  function posAt(c, who, t, eased = true) {
    let p = c.start[who];
    for (const m of c.movesBy[who]) {
      if (t < m.t0) break;
      const local = (t - m.t0) / (m.t1 - m.t0);
      if (local >= 1) { p = m.end; continue; }
      const k = eased ? easeOutBack(clamp01((local - LINE_LEAD) / (1 - LINE_LEAD))) : local;
      return at(m.full, k * m.full.len);
    }
    return p;
  }

  function compile(playId, cov) {
    const play = PLAYS[playId];
    const start = {}, cur = {}, movesBy = {};
    for (const k of KEYS) { start[k] = play.start[k].slice(); cur[k] = start[k]; movesBy[k] = []; }
    const steps = [], actions = [];
    let clock = 0;
    play.steps.forEach((s, i) => {
      const list = [...s.off, ...(s.def || []), ...(s[cov] || [])]
        .map(([who, type, arg, a, b]) => ({ who, type, arg, step: i, t0: clock + a * s.dur, t1: clock + b * s.dur }))
        .sort((x, y) => x.t0 - y.t0);
      const active = new Set();
      list.forEach(a => { active.add(a.who); if (a.type === 'pass') active.add(a.arg); });
      steps.push({ src: s, start: clock, dur: s.dur, end: clock + s.dur, active });
      actions.push(...list);
      clock += s.dur;
    });
    const c = { play, cov, start, movesBy, steps, actions, total: clock, ballEvents: [], shot: null, ball: play.ball };

    for (const a of actions) {
      if (!MOVES.has(a.type)) continue;
      a.full = measure(smooth([cur[a.who], ...a.arg]));
      a.end = a.arg[a.arg.length - 1];
      a.draw = trim(a.full, 0, END_GAP);
      cur[a.who] = a.end;
      movesBy[a.who].push(a);
    }
    for (const a of actions) {
      if (a.type !== 'pass' && a.type !== 'shot') continue;
      const from = posAt(c, a.who, a.t0, false);
      if (a.type === 'pass') {
        const to = posAt(c, a.arg, a.t1, false);
        a.to = a.arg;
        a.draw = trim(measure([from, to]), PASS_GAP, PASS_GAP);
        a.flight = measure([add(from, BALL_OFFSET), add(to, BALL_OFFSET)]);
      } else {
        a.draw = trim(measure(arcPts(from, RIM)), SHOT_GAP[0], SHOT_GAP[1]);
        a.flight = measure(arcPts(add(from, BALL_OFFSET), RIM));
        c.shot = a;
      }
      c.ballEvents.push(a);
    }
    return c;
  }

  /* ---------- Build the SVG scene ---------- */
  let maskSeq = 0;

  function drawAction(a, parent, live) {
    const g = svg('g', { class: 'act' }, parent);
    const m = a.draw;
    const view = { g, reveal: null, cap: null };
    if (a.type === 'pass' || a.type === 'shot') {
      const d = toD(m.pts);
      const line = svg('path', { class: `ln ln--${a.type}`, d }, g);
      if (live) {
        const id = `prd-m-${++maskSeq}`;
        const mask = svg('mask', { id, maskUnits: 'userSpaceOnUse', x: -20, y: -20, width: 540, height: 510 }, els.masks);
        view.reveal = svg('path', { class: 'mask-path', d, pathLength: 1, 'stroke-dasharray': '1 2', 'stroke-dashoffset': 1 }, mask);
        line.setAttribute('mask', `url(#${id})`);
      }
      if (a.type === 'pass') view.cap = svg('path', { class: 'hd hd--pass', d: headD(m) }, g);
    } else {
      const line = svg('path', { class: `ln ln--${a.type}`, d: a.type === 'dribble' ? zigzagD(m) : toD(m.pts) }, g);
      if (live) { line.setAttribute('pathLength', 1); line.setAttribute('stroke-dasharray', '1 2'); line.setAttribute('stroke-dashoffset', 1); view.reveal = line; }
      view.cap = a.type === 'screen'
        ? svg('path', { class: 'ln ln--screen tbar', d: tbarD(m) }, g)
        : svg('path', { class: `hd hd--${a.type}`, d: headD(m) }, g);
    }
    if (live && view.cap) view.cap.setAttribute('opacity', 0);
    return view;
  }

  function buildToken(key) {
    const n = key[1];
    if (key[0] === 'o') {
      const g = svg('g', { class: 'tk' }, els.tokens);
      svg('circle', { class: 'tk__shadow', cx: 1.5, cy: 3, r: TOKEN_R }, g);
      svg('circle', { class: 'tk__halo', r: TOKEN_R + 5 }, g);
      svg('circle', { class: 'tk__body', r: TOKEN_R }, g);
      svg('text', { class: 'tk__num', y: 1 }, g).textContent = n;
      return g;
    }
    const g = svg('g', { class: 'tk' }, els.tokens);
    svg('circle', { class: 'dx__halo', r: DEF_R + 5 }, g);
    svg('circle', { class: 'dx__bg', r: DEF_R }, g);
    svg('path', { class: 'dx__x', d: 'M-6.5 -6.5L6.5 6.5M6.5 -6.5L-6.5 6.5' }, g);
    svg('text', { class: 'dx__num', x: 8, y: -5 }, g).textContent = n;
    return g;
  }

  function buildScene(c) {
    for (const el of [els.masks, els.ghost, els.trails, els.live, els.tokens]) el.replaceChildren();
    for (const a of c.actions) {
      a.view = null;
      if (a.draw && a.draw.len >= MIN_LINE) {
        drawAction(a, els.ghost, false);
        a.view = drawAction(a, els.live, true);
      }
      if (MOVES.has(a.type) && a.full.len >= MIN_LINE) {
        a.trail = svg('path', { class: `trail trail--${a.type === 'def' ? 'def' : 'off'}` }, els.trails);
      } else a.trail = null;
    }
    // Defenders under the offense, ball on top.
    c.tokenEls = {};
    for (const key of KEYS) c.tokenEls[key] = buildToken(key);
    c.ballEl = svg('g', {}, els.tokens);
    svg('circle', { class: 'ball__body', r: BALL_R }, c.ballEl);
    svg('path', { class: 'ball__seam', d: `M${-BALL_R} 0H${BALL_R}M0 ${-BALL_R}V${BALL_R}` }, c.ballEl);
    els.score.textContent = c.play.points;
  }

  function buildTimeline(c) {
    els.segs.replaceChildren();
    els.steps.replaceChildren();
    c.segFills = [];
    c.stepBtns = [];
    c.stepBars = [];
    c.steps.forEach((s, i) => {
      const part = document.createElement('div');
      part.className = 'scrub__part';
      part.style.flexGrow = s.dur;
      const fill = document.createElement('i');
      part.appendChild(fill);
      els.segs.appendChild(part);
      c.segFills.push(fill);

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'st';
      const num = document.createElement('span');
      num.className = 'st__n';
      num.textContent = String(i + 1).padStart(2, '0');
      const title = document.createElement('span');
      title.className = 'st__t';
      title.textContent = T(s.src.title);
      const bar = document.createElement('span');
      bar.className = 'st__bar';
      const barFill = document.createElement('i');
      bar.appendChild(barFill);
      btn.append(num, title, bar);
      btn.addEventListener('click', () => selectStep(i));
      li.appendChild(btn);
      els.steps.appendChild(li);
      c.stepBtns.push(btn);
      c.stepBars.push(barFill);
    });
    els.scrub.max = String(c.total);
  }

  /* ---------- State ---------- */
  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const state = {
    playId: DEFAULT_PLAY, cov: DEFAULT_COVERAGE, c: null,
    t: 0, si: -1, playing: false, stopAt: null, hold: 0,
    inView: true, static: !!(mq && mq.matches),
  };
  let tokenScale = 1;

  const stepIndexAt = t => {
    const steps = state.c.steps;
    for (let i = 0; i < steps.length; i++) if (t <= steps[i].end) return i;
    return steps.length - 1;
  };

  function fmt(ms) {
    const m = Math.floor(ms / 60000);
    const s = ((ms % 60000) / 1000).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
  }

  /* ---------- Render one frame for time state.t ---------- */
  // Returns [x, y, scale]; the ball keeps its offset from the holder and shrinks toward the floor on each dribble.
  function ballPos(c, t) {
    let holder = c.ball;
    for (const e of c.ballEvents) {
      if (t < e.t0) break;
      const local = (t - e.t0) / (e.t1 - e.t0);
      if (local < 1) return [...at(e.flight, easeInOut(local) * e.flight.len), 1];
      holder = e.type === 'pass' ? e.to : null;
    }
    if (!holder) {
      const k = c.shot ? easeInOut(clamp01((t - c.shot.t1) / SCORE_MS)) : 1;
      return [RIM[0], RIM[1] + NET_DROP * k, 1];
    }
    const p = posAt(c, holder, t);
    const drib = c.movesBy[holder].find(m => m.type === 'dribble' && t > m.t0 && t < m.t1);
    const k = drib ? 1 - DRIBBLE_SQUASH * (1 - Math.abs(Math.cos(((t - drib.t0) / (drib.t1 - drib.t0)) * Math.PI * DRIBBLE_BOUNCES))) : 1;
    return [p[0] + BALL_OFFSET[0], p[1] + BALL_OFFSET[1], k];
  }

  function setCaption(c, si) {
    const s = c.steps[si];
    els.capNum.textContent = String(si + 1).padStart(2, '0');
    els.capOf.textContent = T(`Step ${si + 1} of ${c.steps.length}`);
    els.capTitle.textContent = T(s.src.title);
    els.capText.textContent = T(s.src.text);
    els.readChip.textContent = T(COVERAGES[c.cov].chip);
    els.readText.textContent = T(s.src.read[c.cov]);
    c.stepBtns.forEach((b, i) => (i === si ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
    els.scrub.setAttribute('aria-valuetext', `${T(`Step ${si + 1} of ${c.steps.length}`)}: ${T(s.src.title)}`);
  }

  function render() {
    const c = state.c, t = state.t;
    const si = stepIndexAt(t);

    for (const a of c.actions) {
      const local = clamp01((t - a.t0) / (a.t1 - a.t0));
      const isMove = MOVES.has(a.type);
      const v = a.view;
      if (v) {
        const lp = isMove ? easeInOut(clamp01(local / (1 - LINE_LEAD))) : easeInOut(local);
        v.reveal.setAttribute('stroke-dashoffset', (1 - lp).toFixed(4));
        v.reveal.style.visibility = lp > 0 ? '' : 'hidden';
        if (v.cap) v.cap.setAttribute('opacity', clamp01((lp - .88) / .12).toFixed(3));
        v.g.classList.toggle('is-past', a.step < si && local >= 1);
      }
      if (a.trail) {
        const tl = clamp01((local - LINE_LEAD) / (1 - LINE_LEAD));
        if (tl > 0 && tl < 1) {
          const s = Math.min(a.full.len, easeOutBack(tl) * a.full.len);
          a.trail.setAttribute('d', toD(slice(a.full, Math.max(0, s - TRAIL_PX), s)));
          a.trail.setAttribute('opacity', (TRAIL_OPACITY * Math.sin(Math.PI * tl)).toFixed(3));
        } else a.trail.setAttribute('opacity', 0);
      }
    }

    const active = c.steps[si].active;
    const scale = tokenScale === 1 ? '' : ` scale(${tokenScale})`;
    for (const key of KEYS) {
      const p = posAt(c, key, t);
      const el = c.tokenEls[key];
      el.setAttribute('transform', `translate(${f(p[0])} ${f(p[1])})${scale}`);
      el.classList.toggle('is-active', active.has(key));
    }
    const b = ballPos(c, t), bs = tokenScale * b[2];
    c.ballEl.setAttribute('transform', `translate(${f(b[0])} ${f(b[1])})${bs === 1 ? '' : ` scale(${bs.toFixed(3)})`}`);

    if (c.shot && t >= c.shot.t1) {
      const r = clamp01((t - c.shot.t1) / RIPPLE_MS), s = clamp01((t - c.shot.t1) / SCORE_MS);
      els.ripple.setAttribute('r', f(8 + 30 * easeInOut(r)));
      els.ripple.setAttribute('opacity', ((1 - r) * .9).toFixed(3));
      els.score.setAttribute('opacity', s.toFixed(3));
      els.score.setAttribute('transform', `translate(0 ${f(8 * (1 - easeInOut(s)))})`);
    } else {
      els.ripple.setAttribute('opacity', 0);
      els.score.setAttribute('opacity', 0);
    }

    els.scrub.value = String(Math.round(t));
    els.time.textContent = `${fmt(t)} / ${fmt(c.total)}`;
    c.steps.forEach((s, i) => {
      const k = `scaleX(${clamp01((t - s.start) / s.dur).toFixed(4)})`;
      c.segFills[i].style.transform = k;
      c.stepBars[i].style.transform = k;
    });
    if (si !== state.si) { state.si = si; setCaption(c, si); }
  }

  /* ---------- Playback loop ---------- */
  let raf = 0, last = 0;
  const shouldRun = () => state.playing && state.inView && !document.hidden && !state.static;

  function sync() {
    if (shouldRun()) {
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
    } else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }

  function advance(dt) {
    const total = state.c.total;
    if (state.hold > 0) {
      state.hold -= dt;
      if (state.hold <= 0) { state.hold = 0; state.t = 0; }
      return;
    }
    state.t += dt * SPEED;
    if (state.stopAt != null && state.t >= state.stopAt) {
      state.t = state.stopAt;
      setPlaying(false);
      return;
    }
    if (state.t >= total) { state.t = total; state.hold = END_HOLD; }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(64, now - last);
    last = now;
    advance(dt);
    render();
    if (shouldRun()) raf = requestAnimationFrame(frame);
  }

  function setPlaying(v) {
    state.playing = v && !state.static;
    if (!state.playing) { state.stopAt = null; state.hold = 0; }
    els.play.classList.toggle('is-playing', state.playing);
    const label = T(state.playing ? 'Pause animation' : 'Play animation');
    els.play.setAttribute('aria-label', label);
    els.play.setAttribute('title', label);
    // Announce step changes only when the viewer drives the timeline.
    els.caption.setAttribute('aria-live', state.playing && state.stopAt == null ? 'off' : 'polite');
    sync();
  }

  function playRange(from, to) {
    setPlaying(false);
    state.t = from;
    state.stopAt = to;
    render();
    setPlaying(true);
  }

  /* ---------- Controls ---------- */
  function togglePlay() {
    if (state.static) return;
    if (state.playing) { setPlaying(false); return; }
    if (state.t >= state.c.total - 1) state.t = 0;
    setPlaying(true);
  }

  function jump(t) {
    setPlaying(false);
    state.t = t;
    render();
  }

  function selectStep(i) {
    const s = state.c.steps[i];
    if (state.static) jump(s.end);
    else playRange(s.start, s.end);
  }

  function goNext() {
    const steps = state.c.steps;
    const si = stepIndexAt(state.t);
    const target = state.t < steps[si].end - STEP_EPS ? si : si + 1;
    if (target >= steps.length) { jump(state.c.total); return; }
    if (state.static) { jump(steps[target].end); return; }
    playRange(Math.max(state.t, steps[target].start), steps[target].end);
  }

  function goPrev() {
    const steps = state.c.steps;
    const si = stepIndexAt(state.t);
    if (si === 0) jump(state.static ? steps[0].end : 0);
    else jump(steps[si - 1].end);
  }

  function goHome() { jump(state.static ? state.c.steps[0].end : 0); }
  function goEnd() { jump(state.c.total); }

  // Arrow keys on the focused timeline slider seek in SCRUB_KEY_MS steps; in static mode they move a whole step.
  function nudge(dir) {
    if (state.static) { if (dir > 0) goNext(); else goPrev(); return; }
    jump(Math.max(0, Math.min(state.c.total, state.t + dir * SCRUB_KEY_MS)));
  }

  function rebuild(keepTime) {
    const prevT = state.t, prevSi = state.si;
    const c = compile(state.playId, state.cov);
    state.c = c;
    buildScene(c);
    buildTimeline(c);
    els.playName.textContent = T(c.play.name);
    els.playSum.textContent = T(c.play.summary);
    els.covHint.textContent = T(COVERAGES[state.cov].hint);
    state.si = -1;
    state.hold = 0;
    if (state.static) state.t = c.steps[Math.max(0, Math.min(prevSi, c.steps.length - 1))].end;
    else state.t = keepTime ? Math.min(prevT, c.total) : 0;
    render();
  }

  function pressGroup(btns, active) {
    btns.forEach(b => b.setAttribute('aria-pressed', String(b === active)));
  }

  playBtns.forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.play;
    if (!PLAYS[id] || id === state.playId) return;
    pressGroup(playBtns, btn);
    state.playId = id;
    state.stopAt = null;
    rebuild(false);
  }));

  covBtns.forEach(btn => btn.addEventListener('click', () => {
    const id = btn.dataset.coverage;
    if (!COVERAGES[id] || id === state.cov) return;
    pressGroup(covBtns, btn);
    state.cov = id;
    els.caption.setAttribute('aria-live', 'polite');
    rebuild(true);   // offense timing is identical in both coverages, so the moment carries over
  }));

  els.play.addEventListener('click', togglePlay);
  els.next.addEventListener('click', goNext);
  els.prev.addEventListener('click', goPrev);

  els.scrub.addEventListener('pointerdown', () => setPlaying(false));
  els.scrub.addEventListener('input', () => {
    setPlaying(false);
    const t = Number(els.scrub.value) || 0;
    state.t = state.static ? state.c.steps[stepIndexAt(t)].end : t;
    render();
  });

  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    const target = e.target instanceof Element ? e.target : null;
    const onRange = target === els.scrub;
    const onButton = !!(target && target.closest('button'));
    switch (e.key) {
      case ' ':
      case 'Spacebar':
        if (onButton || state.static) return;
        e.preventDefault();
        togglePlay();
        break;
      case 'ArrowRight':
        e.preventDefault();
        if (onRange) nudge(1); else goNext();
        break;
      case 'ArrowLeft':
        e.preventDefault();
        if (onRange) nudge(-1); else goPrev();
        break;
      case 'ArrowUp':
      case 'ArrowDown':
        if (!onRange) return;
        e.preventDefault();
        nudge(e.key === 'ArrowUp' ? 1 : -1);
        break;
      case 'Home':
        if (onRange) return;
        e.preventDefault();
        goHome();
        break;
      case 'End':
        if (onRange) return;
        e.preventDefault();
        goEnd();
        break;
      default:
    }
  });

  /* ---------- Modes, visibility, sizing, cleanup ---------- */
  function applyMode() {
    state.static = !!(mq && mq.matches);
    ROOT.classList.toggle('is-static', state.static);
    if (state.static) {
      setPlaying(false);
      state.t = state.c.steps[stepIndexAt(state.t)].end;
      render();
    }
    sync();
  }

  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', applyMode);
    else if (typeof mq.addListener === 'function') mq.addListener(applyMode);
  }

  // Tokens live in court units, so on a small court they are scaled up to keep the numbers legible.
  function fitTokens() {
    const w = els.court ? els.court.getBoundingClientRect().width : 0;
    const k = w > 0 && w < SMALL_COURT ? SMALL_SCALE : 1;
    if (k === tokenScale) return;
    tokenScale = k;
    if (state.c) render();
  }

  let ro = null;
  if (typeof window.ResizeObserver === 'function' && els.court) {
    ro = new ResizeObserver(fitTokens);
    ro.observe(els.court);
  } else {
    window.addEventListener('resize', fitTokens);
  }

  let io = null;
  if ('IntersectionObserver' in window && els.court) {
    io = new IntersectionObserver(entries => {
      state.inView = entries.some(en => en.isIntersecting);
      sync();
    }, { threshold: .05 });
    io.observe(els.court);
  }

  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } });
  window.addEventListener('pageshow', sync);

  /* ---------- Start ---------- */
  ROOT.classList.toggle('is-static', state.static);
  fitTokens();
  rebuild(false);
  applyMode();
  setPlaying(!state.static);   // autoplay only outside reduced motion, and only while in view
})();
