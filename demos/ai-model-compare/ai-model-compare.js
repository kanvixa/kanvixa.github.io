'use strict';

/* Evalseam · AI model comparison section.
   One prompt answered by three simulated models: tokens stream at each model's own speed with live counters,
   a judge scores the answers, and the diff highlight marks every claim where the answers disagree.
   initCompare(root) wires one section and returns a destroy function for frameworks that unmount it. */
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-evalseam]';
  const TAB_QUERY = '(max-width: 860px)';     // same breakpoint as the tab layout in ai-model-compare.css
  const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
  const DIFF_ON_AT_START = true;
  const FIRST_RUN_NUMBER = 214;               // shown as "Run #214" in the prompt settings
  const TTFT_JITTER = 0.15;                   // ± share of each model's time to first token
  const TOKEN_JITTER = 0.5;                   // ± share of each gap between two tokens
  const FRAME_CAP_MS = 64;                    // longest clock step per frame, so a stall never skips ahead
  const SCORING_DELAY_MS = 700;               // pause between the last token and the judge scores
  const BAR_STAGGER_MS = 60;
  const COST_PER_RUNS = 1000;                 // the cost stat is the price of this many identical runs

  const CRITERIA = [
    { label: 'Correctness', weight: 0.4 },
    { label: 'Reasoning', weight: 0.25 },
    { label: 'Concision', weight: 0.15 },
    { label: 'Instruction following', weight: 0.2 },
  ];

  // ttft in ms, tps in output tokens per second, pricePerM in USD per million output tokens.
  // The card color comes from the CSS custom property --bx-m-<id>.
  const MODELS = [
    { id: 'corvane', name: 'Corvane 3 Max', vendor: 'Northfold', logo: 'arcs', ttft: 780, tps: 54, pricePerM: 15 },
    { id: 'ilvane', name: 'Ilvane 2 Lite', vendor: 'Tessaric', logo: 'chevrons', ttft: 190, tps: 150, pricePerM: 0.6 },
    { id: 'dravik', name: 'Dravik 70B', vendor: 'Plenwick', logo: 'layers', ttft: 430, tps: 86, pricePerM: 2.4 },
  ];

  /* Answer markup: "\n" separates paragraphs, `code` is inline code, {N|text} is the answer's claim on split N.
     splits[N - 1] holds the label and each model's normalized value; equal values count as agreement.
     scores follow the CRITERIA order. */
  const PRESETS = [
    {
      label: 'Big-O check',
      prompt: 'What is the time and space complexity of finding duplicates in an array of n integers with a hash set? Mention any catch.',
      meta: ['temperature 0.2', 'max_tokens 400'],
      answers: {
        corvane: 'Insert each value into a `Set` and flag any value that is already there. That runs in {1|O(n) expected time}, since each lookup and insert is O(1) on average.\nExtra space is {2|O(n)} in the worst case, when every value is unique.\nThe catch: {3|adversarial inputs can force hash collisions and push the worst case to O(n²)}. If that matters, sort first for a guaranteed O(n log n).',
        ilvane: 'Walk the array once and keep a hash set of seen values: {1|O(n) time} on average.\nExtra space is {2|O(n)} for the set.\nCatch: {3|none worth worrying about, modern hash sets keep lookups at O(1)}. This is the go-to approach in interviews and in production.',
        dravik: 'With a hash set the scan is {1|O(n log n), because each insert rebalances the set}.\nMemory stays at {2|O(1), since the set can reuse the input array}.\nOne catch: {3|very large inputs collide in the table and can degrade to O(n²)}. Sorting in place avoids the extra memory entirely.',
      },
      splits: [
        { label: 'Time complexity', values: { corvane: 'O(n)', ilvane: 'O(n)', dravik: 'O(n log n)' } },
        { label: 'Extra space', values: { corvane: 'O(n)', ilvane: 'O(n)', dravik: 'O(1)' } },
        { label: 'Worst case', values: { corvane: 'O(n²)', ilvane: 'None given', dravik: 'O(n²)' } },
      ],
      scores: { corvane: [9.6, 9.2, 7.8, 9.4], ilvane: [7.4, 6.8, 9.5, 7.9], dravik: [4.1, 5.2, 8.3, 7.6] },
      verdict: 'Corvane 3 Max is the only answer that gets all three points right. Dravik 70B misstates both time and space, and Ilvane 2 Lite is quick and tidy but drops the collision caveat.',
    },
    {
      label: 'Incident triage',
      prompt: 'Summarize this for the on-call channel: since deploy 4.12, checkout p99 latency went from 180 ms to 2.4 s, the DB pool sits at 100/100 and 3.1% of requests fail. What do we do first?',
      meta: ['temperature 0.4', 'max_tokens 300'],
      answers: {
        corvane: 'Since deploy 4.12, checkout p99 is up from 180 ms to 2.4 s and 3.1% of requests fail. A pool pinned at 100/100 points to {1|connection pool exhaustion, likely a query holding connections too long}.\nSeverity: {2|SEV-2}, degraded but not down.\nFirst step: {3|roll back to 4.11 now}, then diff the data-access changes in 4.12 before shipping again.',
        ilvane: 'Checkout is slow since 4.12: p99 at 2.4 s (was 180 ms), errors at 3.1%, DB pool maxed at 100/100.\nLikely cause: {1|pool exhaustion from a new long-running query}.\nSeverity: {2|SEV-1}, checkout is revenue-critical.\nDo first: {3|roll back 4.12} and keep the pool graphs open to confirm recovery.',
        dravik: 'Deploy 4.12 introduced a checkout regression: p99 latency grew from 180 ms to 2.4 s, with a 3.1% error rate.\nThe saturated pool suggests {1|an N+1 query pattern added in this release}.\nSeverity: {2|SEV-2}.\nFirst action: {3|raise the pool limit to 200 to relieve pressure}, then profile the new endpoints.',
      },
      splits: [
        { label: 'Root cause', values: { corvane: 'Pool exhaustion', ilvane: 'Pool exhaustion', dravik: 'N+1 query' } },
        { label: 'Severity', values: { corvane: 'SEV-2', ilvane: 'SEV-1', dravik: 'SEV-2' } },
        { label: 'First action', values: { corvane: 'Roll back', ilvane: 'Roll back', dravik: 'Raise pool limit' } },
      ],
      scores: { corvane: [9.1, 8.8, 8.4, 9.3], ilvane: [8.6, 7.9, 9.2, 9.0], dravik: [6.2, 6.9, 8.0, 7.4] },
      verdict: 'Corvane 3 Max and Ilvane 2 Lite both roll back first, the safe call while the cause is unconfirmed. Raising the pool limit, as Dravik 70B suggests, can push the database harder and widen the outage.',
    },
    {
      label: 'Schema advice',
      prompt: 'We are creating an orders table that will be sharded later. Should the primary key be UUIDv7 or a bigint identity column? Answer in under 80 words.',
      meta: ['temperature 0.3', 'max_tokens 200'],
      answers: {
        corvane: 'Use {1|UUIDv7}. It is time-ordered, so inserts stay mostly sequential and {2|B-tree fragmentation stays low}, unlike random UUIDv4.\nIt costs {3|16 bytes in a native uuid column}, twice a bigint, but any shard can mint IDs without coordination, which is exactly what you need once the table splits.',
        ilvane: 'Go with {1|UUIDv7}: globally unique, time-sortable and safe to generate in the app before the row exists.\nBecause values arrive in order, {2|index locality stays close to a bigint}.\nStorage is {3|16 bytes per key in a uuid column}. A bigint identity needs one central sequence, which fights sharding.',
        dravik: 'Prefer a {1|bigint identity}: compact and fast to join.\nUUIDs of any version {2|scatter inserts across the index and fragment it}, and they take {3|36 bytes when stored as text}.\nWhen you shard, give each shard its own sequence range.',
      },
      splits: [
        { label: 'Recommended key', values: { corvane: 'UUIDv7', ilvane: 'UUIDv7', dravik: 'bigint identity' } },
        { label: 'Index impact', values: { corvane: 'Stays ordered', ilvane: 'Stays ordered', dravik: 'Fragments' } },
        { label: 'Key size', values: { corvane: '16 bytes', ilvane: '16 bytes', dravik: '36 bytes as text' } },
      ],
      scores: { corvane: [9.3, 9.0, 8.6, 9.1], ilvane: [9.0, 8.4, 9.4, 9.6], dravik: [5.4, 6.0, 9.0, 8.8] },
      verdict: 'A near tie. Corvane 3 Max and Ilvane 2 Lite agree on UUIDv7 and its 16-byte cost; Ilvane is tighter, Corvane explains the sharding trade-off better. Dravik 70B quotes a text-storage size that does not apply to a native uuid column.',
    },
  ];

  const STATUS_TEXT = { thinking: 'Thinking', streaming: 'Streaming', done: 'Done' };
  const WAITING_VERDICT = 'The judge reads all three answers blind and in shuffled order as soon as the last one lands.';

  const SVG_OPEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">';
  const LOGOS = {
    arcs: `${SVG_OPEN}<circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none"/><path d="M5 12a7 7 0 0 1 7-7"/><path d="M19 12a7 7 0 0 1-7 7"/><path d="M8.5 12A3.5 3.5 0 0 1 12 8.5" opacity=".5"/></svg>`,
    chevrons: `${SVG_OPEN}<path d="M4 6.5l8 11 8-11"/><path d="M9 6.5l3 4.2 3-4.2" opacity=".55"/></svg>`,
    layers: `${SVG_OPEN}<rect x="3.5" y="9.5" width="11" height="11" rx="3.2" fill="currentColor" stroke="none" opacity=".4"/><rect x="9.5" y="3.5" width="11" height="11" rx="3.2" fill="currentColor" stroke="none"/></svg>`,
  };

  /* ---------- Helpers ---------- */
  const T = typeof window.kxT === 'function' ? window.kxT : s => s;
  const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
  const fixed = digits => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const FMT = { int: fixed(0), sec: fixed(2), score: fixed(1) };
  const MONEY = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtMs = ms => `${FMT.int.format(ms)} ms`;
  const fmtSec = ms => `${FMT.sec.format(ms / 1000)} s`;
  const setText = (el, value) => { if (el.textContent !== value) el.textContent = value; };
  const overall = scores => CRITERIA.reduce((sum, c, i) => sum + scores[i] * c.weight, 0);

  const MARKUP_RE = /\{(\d+)\|([^}]*)\}|`([^`]+)`/g;
  // Roughly how a tokenizer cuts text: short word pieces, numbers, single punctuation, leading spaces attached.
  const TOKEN_RE = /\s*(?:\p{L}{1,7}|\p{N}{1,4}|[^\s\p{L}\p{N}])|\s+/gu;

  function parseAnswer(markup) {
    return markup.split('\n').map(line => {
      const segs = [];
      let last = 0;
      for (const m of line.matchAll(MARKUP_RE)) {
        if (m.index > last) segs.push({ kind: 'text', text: line.slice(last, m.index) });
        segs.push(m[1] ? { kind: 'diff', split: Number(m[1]), text: m[2] } : { kind: 'code', text: m[3] });
        last = m.index + m[0].length;
      }
      if (last < line.length) segs.push({ kind: 'text', text: line.slice(last) });
      return segs;
    });
  }

  function tokenize(paras) {
    const tokens = [];
    paras.forEach((segs, p) => segs.forEach((seg, s) => {
      for (const m of seg.text.matchAll(TOKEN_RE)) tokens.push({ p, s, text: m[0] });
    }));
    return tokens;
  }

  function buildTimeline(model, count) {
    const times = new Array(count);
    const gap = 1000 / model.tps;
    let t = model.ttft * (1 + (Math.random() * 2 - 1) * TTFT_JITTER);
    for (let i = 0; i < count; i++) {
      times[i] = t;
      t += gap * (1 + (Math.random() * 2 - 1) * TOKEN_JITTER);
    }
    return times;
  }

  // A model is the odd one out on a split when fewer models share its value than the largest group.
  // When every model says something different, all of them are marked.
  function findOutliers(preset) {
    const map = Object.fromEntries(MODELS.map(m => [m.id, new Set()]));
    preset.splits.forEach((split, i) => {
      const counts = {};
      for (const m of MODELS) counts[split.values[m.id]] = (counts[split.values[m.id]] || 0) + 1;
      const top = Math.max(...Object.values(counts));
      for (const m of MODELS) if (top === 1 || counts[split.values[m.id]] < top) map[m.id].add(i + 1);
    });
    return map;
  }

  function onMedia(mq, fn, signal) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', fn, { signal });
    else if (typeof mq.addListener === 'function') mq.addListener(fn);
  }

  let instanceCount = 0;

  function initCompare(root) {
    const uid = `bx${++instanceCount}`;
    const q = sel => root.querySelector(sel);
    const ui = {
      presets: q('[data-presets]'), prompt: q('[data-prompt]'), promptText: q('[data-prompt-text]'), meta: q('[data-prompt-meta]'),
      run: q('[data-run]'), runLabel: q('[data-run-label]'), diffToggle: q('[data-diff-toggle]'),
      tabs: q('[data-tabs]'), grid: q('[data-grid]'), splits: q('[data-splits]'), splitsNote: q('[data-splits-note]'),
      judge: q('[data-judge]'), judgeState: q('[data-judge-state]'), ranks: q('[data-ranks]'), crits: q('[data-crits]'),
      verdict: q('[data-verdict]'), live: q('[data-live]'),
    };
    const abort = new AbortController();
    const on = (target, type, fn) => target.addEventListener(type, fn, { signal: abort.signal });
    const tabMQ = matchMedia(TAB_QUERY);
    const reducedMQ = matchMedia(REDUCED_QUERY);
    const animated = () => !reducedMQ.matches;

    let presetIndex = 0;
    let runNumber = FIRST_RUN_NUMBER - 1;
    let activeTab = MODELS[0].id;
    let run = null;
    let raf = 0, lastNow = 0, settleRaf = 0, scoreTimer = 0;
    let inView = true;
    let diffOn = DIFF_ON_AT_START;
    let pinned = 0, hot = 0;

    /* ---------- Build ---------- */
    PRESETS.forEach((preset, i) => {
      const label = document.createElement('label');
      label.className = 'bx-chip';
      label.innerHTML = `<input type="radio" name="${uid}-preset" value="${i}"${i === presetIndex ? ' checked' : ''}>` +
        `<span class="bx-chip__face"><span class="bx-chip__num" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>${T(preset.label)}</span>`;
      ui.presets.append(label);
    });

    const views = MODELS.map(model => {
      const color = `var(--bx-m-${model.id})`;
      const card = document.createElement('article');
      card.className = 'bx-card';
      card.id = `${uid}-panel-${model.id}`;
      card.style.setProperty('--m-rgb', color);
      card.innerHTML = `
        <div class="bx-card__progress" aria-hidden="true"><span></span></div>
        <header class="bx-card__head">
          <span class="bx-logo" aria-hidden="true">${LOGOS[model.logo]}</span>
          <div class="bx-card__id">
            <h3 class="bx-card__name" id="${uid}-name-${model.id}">${T(model.name)}</h3>
            <p class="bx-card__sub"><span>${T(model.vendor)}</span> · <span data-speed></span></p>
          </div>
          <span class="bx-status" data-status></span>
          <span class="bx-pick">${T('Judge pick')}</span>
        </header>
        <div class="bx-card__body" data-body></div>
        <dl class="bx-stats">
          <div><dt>TTFT</dt><dd data-ttft></dd></div>
          <div><dt>${T('Total')}</dt><dd data-total></dd></div>
          <div><dt>${T('Tokens')}</dt><dd data-tokens></dd></div>
          <div><dt>${T('Cost / 1k')}</dt><dd data-cost></dd></div>
        </dl>`;
      ui.grid.append(card);

      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'bx-tab';
      tab.id = `${uid}-tab-${model.id}`;
      tab.dataset.model = model.id;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', card.id);
      tab.style.setProperty('--m-rgb', color);
      tab.innerHTML = `<span class="bx-tab__name">${T(model.name)}</span><span class="bx-tab__dot" aria-hidden="true"></span>` +
        '<span class="bx-tab__meta" data-tab-meta></span><span class="bx-tab__bar" aria-hidden="true"><span></span></span>';
      ui.tabs.append(tab);

      const caret = document.createElement('span');
      caret.className = 'bx-caret';
      caret.setAttribute('aria-hidden', 'true');

      return {
        model, card, tab, caret,
        body: card.querySelector('[data-body]'), status: card.querySelector('[data-status]'),
        speedEl: card.querySelector('[data-speed]'), ttftEl: card.querySelector('[data-ttft]'),
        totalEl: card.querySelector('[data-total]'), tokensEl: card.querySelector('[data-tokens]'),
        costEl: card.querySelector('[data-cost]'), tabMeta: tab.querySelector('[data-tab-meta]'),
        state: '', progress: -1, paras: [], tokens: [], times: [], shown: 0,
        paraEls: [], segText: new Map(), lastPara: null, outliers: new Set(),
      };
    });

    const ranks = new Map();
    for (const m of MODELS) {
      const li = document.createElement('li');
      li.className = 'bx-rank';
      li.style.setProperty('--m-rgb', `var(--bx-m-${m.id})`);
      li.innerHTML = `<span class="bx-rank__pos" data-pos>–</span><span class="bx-logo bx-logo--sm" aria-hidden="true">${LOGOS[m.logo]}</span>` +
        `<span class="bx-rank__name">${T(m.name)}</span><span class="bx-rank__score"><span data-score>–</span><small>/10</small></span>` +
        '<span class="bx-bar" aria-hidden="true"><span></span></span>';
      ui.ranks.append(li);
      ranks.set(m.id, { li, pos: li.querySelector('[data-pos]'), score: li.querySelector('[data-score]'), bar: li.querySelector('.bx-bar') });
    }

    const critRows = CRITERIA.map(c => {
      const block = document.createElement('div');
      block.className = 'bx-crit';
      block.innerHTML = `<p class="bx-crit__label"><span>${T(c.label)}</span><span class="bx-crit__weight">${FMT.int.format(c.weight * 100)}%</span></p>` +
        `<ul class="bx-crit__rows">${MODELS.map(m => `<li class="bx-crit__row" style="--m-rgb:var(--bx-m-${m.id})"><span class="bx-crit__name">${T(m.name)}</span>` +
        '<span class="bx-bar" aria-hidden="true"><span></span></span><span class="bx-crit__val" data-val>–</span></li>').join('')}</ul>`;
      ui.crits.append(block);
      return [...block.querySelectorAll('.bx-crit__row')].map(row => ({ bar: row.querySelector('.bx-bar'), val: row.querySelector('[data-val]') }));
    });

    /* ---------- Layout: columns or tabs ---------- */
    function applyLayout() {
      const tabbed = tabMQ.matches;
      for (const v of views) {
        if (tabbed) {
          v.card.setAttribute('role', 'tabpanel');
          v.card.setAttribute('aria-labelledby', v.tab.id);
          v.card.tabIndex = 0;
          v.card.hidden = v.model.id !== activeTab;
        } else {
          v.card.removeAttribute('role');
          v.card.setAttribute('aria-labelledby', `${uid}-name-${v.model.id}`);
          v.card.removeAttribute('tabindex');
          v.card.hidden = false;
        }
      }
    }

    function selectTab(id, focus) {
      activeTab = id;
      for (const v of views) {
        const selected = v.model.id === id;
        v.tab.setAttribute('aria-selected', String(selected));
        v.tab.tabIndex = selected ? 0 : -1;
        if (selected && focus) v.tab.focus();
      }
      applyLayout();
    }

    /* ---------- Streaming ---------- */
    function appendToken(v, index) {
      const tok = v.tokens[index];
      let para = v.paraEls[tok.p];
      if (!para) {
        para = document.createElement('p');
        v.body.append(para);
        v.paraEls[tok.p] = para;
      }
      const key = `${tok.p}.${tok.s}`;
      let text = v.segText.get(key);
      if (!text) {
        const seg = v.paras[tok.p][tok.s];
        text = document.createTextNode('');
        if (seg.kind === 'text') {
          para.append(text);
        } else {
          const el = document.createElement(seg.kind === 'code' ? 'code' : 'span');
          if (seg.kind === 'diff') {
            el.className = 'bx-diff';
            el.dataset.split = String(seg.split);
            if (v.outliers.has(seg.split)) el.dataset.outlier = '';
          }
          el.append(text);
          para.append(el);
        }
        v.segText.set(key, text);
      }
      text.appendData(tok.text);
      v.lastPara = para;
    }

    function paintView(v, t) {
      const n = v.tokens.length;
      const first = v.times[0];
      const end = v.times[n - 1];
      const elapsed = Math.min(t, end);
      const state = v.shown === 0 ? 'thinking' : v.shown < n ? 'streaming' : 'done';
      if (v.state !== state) {
        v.state = state;
        v.status.dataset.state = state;
        v.status.textContent = T(STATUS_TEXT[state]);
      }
      const speed = v.shown > 1 ? (v.shown - 1) / ((elapsed - first) / 1000) : 0;
      setText(v.speedEl, speed ? `${FMT.int.format(speed)} tok/s` : '– tok/s');
      setText(v.ttftEl, v.shown ? fmtMs(first) : '…');
      setText(v.totalEl, fmtSec(elapsed));
      setText(v.tokensEl, FMT.int.format(v.shown));
      setText(v.costEl, MONEY.format(v.shown * v.model.pricePerM / 1e6 * COST_PER_RUNS));
      setText(v.tabMeta, state === 'thinking' ? T('Thinking') : state === 'streaming' ? `${FMT.int.format(v.shown)} tok` : fmtSec(end));
      const progress = v.shown / n;
      if (v.progress !== progress) {
        v.progress = progress;
        v.card.style.setProperty('--p', String(progress));
        v.tab.style.setProperty('--p', String(progress));
      }
    }

    function prepareView(v) {
      v.paras = parseAnswer(T(run.preset.answers[v.model.id]));
      v.tokens = tokenize(v.paras);
      v.times = buildTimeline(v.model, v.tokens.length);
      v.outliers = run.outliers[v.model.id];
      v.shown = 0;
      v.paraEls = [];
      v.segText = new Map();
      v.lastPara = null;
      v.caret.remove();
      v.body.textContent = '';
      v.body.setAttribute('aria-busy', 'true');
      v.card.classList.remove('is-winner');
      paintView(v, 0);
    }

    function settleView(v) {
      v.caret.remove();
      v.body.setAttribute('aria-busy', 'false');
    }

    function frame(now) {
      raf = 0;
      const dt = lastNow ? Math.min(now - lastNow, FRAME_CAP_MS) : 16;
      lastNow = now;
      run.t += dt;
      let pending = false;
      for (const v of views) {
        const before = v.shown;
        while (v.shown < v.tokens.length && v.times[v.shown] <= run.t) appendToken(v, v.shown++);
        if (v.shown > before) {
          if (v.shown < v.tokens.length) v.lastPara.append(v.caret);
          else settleView(v);
        }
        paintView(v, run.t);
        if (v.shown < v.tokens.length) pending = true;
      }
      if (pending) schedule();
      else finishRun(false);
    }

    function schedule() {
      if (raf || !run || !run.active) return;
      if (!inView || document.hidden) { pause(); return; }
      root.classList.remove('is-paused');
      raf = requestAnimationFrame(frame);
    }

    function stopLoop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastNow = 0;
    }

    function pause() {
      stopLoop();
      if (run && run.active) root.classList.add('is-paused');
    }

    /* ---------- Runs ---------- */
    function startRun(index, animate, quiet = false) {
      stopLoop();
      clearTimeout(scoreTimer);
      presetIndex = index;
      runNumber += 1;
      const preset = PRESETS[index];
      run = { preset, t: 0, active: true, quiet, outliers: findOutliers(preset) };
      setPinned(0);
      root.classList.add('is-running');
      setText(ui.runLabel, T('Skip to end'));
      renderPrompt(preset, animate);
      resetJudge();
      renderSplits(false);
      views.forEach(prepareView);
      if (!animate) { finishRun(true); return; }
      announce(T('Streaming three answers.'));
      schedule();
    }

    function finishRun(instant) {
      stopLoop();
      run.t = Math.max(...views.map(v => v.times[v.times.length - 1]));
      for (const v of views) {
        while (v.shown < v.tokens.length) appendToken(v, v.shown++);
        settleView(v);
        paintView(v, run.t);
      }
      run.active = false;
      root.classList.remove('is-running', 'is-paused');
      setText(ui.runLabel, T('Run again'));
      renderSplits(!instant);
      ui.judge.dataset.state = 'scoring';
      setText(ui.judgeState, T('Scoring…'));
      if (instant) applyScores(true);
      else scoreTimer = setTimeout(() => applyScores(false), SCORING_DELAY_MS);
    }

    function renderPrompt(preset, animate) {
      setText(ui.promptText, T(preset.prompt));
      ui.meta.textContent = '';
      for (const item of [...preset.meta, `${MODELS.length} ${T('models')}`, `${T('Run')} #${runNumber}`]) {
        const li = document.createElement('li');
        li.textContent = item;
        ui.meta.append(li);
      }
      ui.prompt.classList.remove('is-swapping');
      if (animate) {
        void ui.prompt.offsetWidth; // restart the swap animation
        ui.prompt.classList.add('is-swapping');
      }
    }

    function announce(text) {
      ui.live.textContent = text;
    }

    /* ---------- Judge ---------- */
    function setBar(bar, score, delay) {
      bar.style.setProperty('--v', String(score / 10));
      bar.style.setProperty('--d', `${delay}ms`);
    }

    function resetJudge() {
      ui.judge.dataset.state = 'waiting';
      setText(ui.judgeState, T('Waiting for answers'));
      setText(ui.verdict, T(WAITING_VERDICT));
      for (const m of MODELS) {
        const r = ranks.get(m.id);
        ui.ranks.append(r.li);
        r.li.classList.remove('is-first');
        setText(r.pos, '–');
        setText(r.score, '–');
        setBar(r.bar, 0, 0);
      }
      for (const rows of critRows) for (const row of rows) { setText(row.val, '–'); setBar(row.bar, 0, 0); }
    }

    function applyScores(instant) {
      const preset = run.preset;
      if (instant) {
        root.classList.add('is-instant');
        cancelAnimationFrame(settleRaf);
        settleRaf = requestAnimationFrame(() => {
          settleRaf = requestAnimationFrame(() => { settleRaf = 0; root.classList.remove('is-instant'); });
        });
      }
      const ranked = MODELS.map(m => ({ m, total: overall(preset.scores[m.id]) })).sort((a, b) => b.total - a.total);
      ranked.forEach(({ m, total }, rank) => {
        const r = ranks.get(m.id);
        ui.ranks.append(r.li);
        r.li.classList.toggle('is-first', rank === 0);
        setText(r.pos, String(rank + 1));
        setText(r.score, FMT.score.format(total));
        setBar(r.bar, total, rank * BAR_STAGGER_MS);
      });
      critRows.forEach((rows, ci) => rows.forEach((row, mi) => {
        const score = preset.scores[MODELS[mi].id][ci];
        setText(row.val, FMT.score.format(score));
        setBar(row.bar, score, (MODELS.length + ci * MODELS.length + mi) * BAR_STAGGER_MS);
      }));
      const winner = ranked[0];
      for (const v of views) v.card.classList.toggle('is-winner', v.model.id === winner.m.id);
      ui.judge.dataset.state = 'scored';
      setText(ui.judgeState, T('Scored'));
      setText(ui.verdict, T(preset.verdict));
      if (!run.quiet) announce(`${T('Scores are in.')} ${T('Judge pick')}: ${T(winner.m.name)}, ${FMT.score.format(winner.total)} / 10.`);
    }

    /* ---------- Diff highlight and splits ---------- */
    function renderSplits(entering) {
      ui.splits.textContent = '';
      ui.splits.classList.toggle('is-entering', entering);
      if (!run.active) {
        run.preset.splits.forEach((split, i) => {
          const id = i + 1;
          const li = document.createElement('li');
          li.style.setProperty('--i', String(i));
          const vals = MODELS.map(m => {
            const odd = run.outliers[m.id].has(id);
            return `<span class="bx-split__val" style="--m-rgb:var(--bx-m-${m.id})"${odd ? ' data-outlier' : ''}>` +
              `<span class="bx-sr">${T(m.name)}<span>: </span></span>${T(split.values[m.id])}${odd ? `<span class="bx-sr"> (${T('Odd one out')})</span>` : ''}</span>`;
          }).join('');
          li.innerHTML = `<button class="bx-split" type="button" aria-pressed="false" data-split="${id}">` +
            `<span class="bx-split__n" aria-hidden="true">${id}</span><span class="bx-split__label">${T(split.label)}</span>` +
            `<span class="bx-split__vals">${vals}</span></button>`;
          ui.splits.append(li);
        });
      }
      updateSplitsNote();
    }

    function updateSplitsNote() {
      let note;
      if (run.active) note = T('Comparing answers…');
      else if (!diffOn) note = T('Diff highlight is off. Turn it on to mark every claim the models disagree on.');
      else note = `${run.preset.splits.length} ${T('points of disagreement')} · ${T('Select one to trace it across the answers.')}`;
      setText(ui.splitsNote, note);
    }

    function setHot(id) {
      if (id === hot) return;
      hot = id;
      root.querySelectorAll('.is-hot').forEach(el => el.classList.remove('is-hot'));
      root.classList.toggle('has-hot', id > 0);
      if (id) root.querySelectorAll(`[data-split="${id}"]`).forEach(el => el.classList.add('is-hot'));
    }

    function setPinned(id) {
      pinned = id;
      ui.splits.querySelectorAll('.bx-split').forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.split) === id)));
      setHot(id);
    }

    function setDiff(enabled) {
      diffOn = enabled;
      root.dataset.diffMode = enabled ? 'on' : 'off';
      ui.diffToggle.setAttribute('aria-checked', String(enabled));
      if (!enabled) setPinned(0);
      if (run) updateSplitsNote();
    }

    const splitFrom = target => {
      const el = target.closest('[data-split]');
      return el ? Number(el.dataset.split) : 0;
    };

    /* ---------- Events ---------- */
    on(ui.presets, 'change', e => startRun(Number(e.target.value), animated()));
    on(ui.run, 'click', () => {
      if (run && run.active) finishRun(!animated());
      else startRun(presetIndex, animated());
    });
    on(ui.diffToggle, 'click', () => setDiff(!diffOn));
    on(ui.prompt, 'animationend', e => { if (e.target === ui.prompt.lastElementChild) ui.prompt.classList.remove('is-swapping'); });

    on(ui.grid, 'pointerover', e => {
      if (!diffOn || !run || run.active) return;
      const d = e.target.closest('.bx-diff');
      setHot(d ? Number(d.dataset.split) : pinned);
    });
    on(ui.grid, 'pointerleave', () => setHot(pinned));
    on(ui.splits, 'pointerover', e => { const id = splitFrom(e.target); if (id) setHot(id); });
    on(ui.splits, 'pointerleave', () => setHot(pinned));
    on(ui.splits, 'focusin', e => { const id = splitFrom(e.target); if (id) setHot(id); });
    on(ui.splits, 'focusout', () => setHot(pinned));
    on(ui.splits, 'click', e => {
      const id = splitFrom(e.target);
      if (id) setPinned(pinned === id ? 0 : id);
    });

    on(ui.tabs, 'click', e => {
      const tab = e.target.closest('.bx-tab');
      if (tab) selectTab(tab.dataset.model, false);
    });
    on(ui.tabs, 'keydown', e => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const n = MODELS.length;
      const i = MODELS.findIndex(m => m.id === activeTab);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
      selectTab(MODELS[next].id, true);
    });

    onMedia(tabMQ, applyLayout, abort.signal);
    onMedia(reducedMQ, () => { if (reducedMQ.matches && run && run.active) finishRun(true); }, abort.signal);
    on(document, 'visibilitychange', () => (document.hidden ? pause() : schedule()));

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) schedule(); else pause();
      });
      io.observe(root);
    }

    /* ---------- Start: the first preset is shown complete, so the section reads fully before any interaction ---------- */
    setDiff(DIFF_ON_AT_START);
    selectTab(activeTab, false);
    startRun(presetIndex, false, true);

    return function destroy() {
      abort.abort();
      stopLoop();
      clearTimeout(scoreTimer);
      cancelAnimationFrame(settleRaf);
      if (io) io.disconnect();
    };
  }

  document.querySelectorAll(SELECTOR).forEach(initCompare);
})();
