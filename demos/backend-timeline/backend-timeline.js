/* Backend Timeline — plain JavaScript, no dependencies, no network.
   STEPS describes what the server did for one action, request by request. Nothing is sent: the timeline replays this list.
   A step is { name, method, path, durationMs, status, note, attempt, request, response }.
   status is 'ok', 'warn' or 'fail'. attempt (2, 3, ...) marks a retry of the step before it. */
const STEPS = [
  {
    name: 'Validate input', method: 'POST', path: '/api/invoices/1042/approve', durationMs: 18, status: 'ok',
    request: '{\n  "invoiceId": 1042,\n  "approverId": "u_318",\n  "comment": null\n}',
    response: '200 OK\n{\n  "valid": true,\n  "invoiceStatus": "pending_approval"\n}'
  },
  {
    name: 'Check budget', method: 'GET', path: '/api/budgets/operations?period=2026-07', durationMs: 142, status: 'warn',
    note: 'The Operations budget is 92% committed after this invoice.',
    request: 'GET /api/budgets/operations?period=2026-07\nAccept: application/json',
    response: '200 OK\n{\n  "budget": 150000.00,\n  "committed": 138000.00,\n  "remainingAfter": 12000.00,\n  "warning": "above_90_percent"\n}'
  },
  {
    name: 'Write record', method: 'PUT', path: '/api/invoices/1042', durationMs: 96, status: 'ok',
    request: '{\n  "status": "approved",\n  "approvedBy": "u_318",\n  "approvedAt": "2026-07-02T14:31:07Z"\n}',
    response: '200 OK\n{\n  "id": 1042,\n  "status": "approved",\n  "version": 7\n}'
  },
  {
    name: 'Post ledger entry', method: 'POST', path: '/api/ledger/entries', durationMs: 210, status: 'ok',
    request: '{\n  "account": "accounts_payable",\n  "costCenter": "operations",\n  "amount": 12480.00,\n  "reference": "INV-1042"\n}',
    response: '201 Created\n{\n  "entryId": "le_90412",\n  "postedAt": "2026-07-02T14:31:07Z"\n}'
  },
  {
    name: 'Notify requester', method: 'POST', path: '/api/notifications', durationMs: 64, status: 'ok',
    request: '{\n  "to": "u_204",\n  "template": "invoice_approved",\n  "invoiceId": 1042\n}',
    response: '202 Accepted\n{\n  "queued": true\n}'
  }
];

/* Second scenario: the write fails in the middle and succeeds on the second attempt. */
const STEPS_WITH_RETRY = [
  STEPS[0],
  {
    name: 'Check budget', method: 'GET', path: '/api/budgets/operations?period=2026-07', durationMs: 120, status: 'ok',
    request: 'GET /api/budgets/operations?period=2026-07\nAccept: application/json',
    response: '200 OK\n{\n  "budget": 150000.00,\n  "committed": 96000.00,\n  "remainingAfter": 54000.00\n}'
  },
  {
    name: 'Write record', method: 'PUT', path: '/api/invoices/1042', durationMs: 1500, status: 'fail',
    note: 'The database did not answer within 1,500 ms. The step is tried again.',
    request: STEPS[2].request,
    response: '503 Service Unavailable\n{\n  "error": "write_timeout",\n  "retryable": true\n}'
  },
  {
    name: 'Write record', method: 'PUT', path: '/api/invoices/1042', durationMs: 110, status: 'ok', attempt: 2,
    note: 'The second attempt started after a 200 ms wait.',
    request: STEPS[2].request,
    response: STEPS[2].response
  },
  STEPS[3],
  STEPS[4]
];

const SCENARIOS = {
  success: { label: 'Successful approval', steps: STEPS },
  retry: { label: 'Failure and retry', steps: STEPS_WITH_RETRY }
};

/* Defaults of playTimeline(container, steps, options). */
const DEFAULTS = {
  title: 'Server timeline',
  timeScale: 4,          // screen time = server time x timeScale
  minStepMs: 450,        // a step never takes less than this on screen
  maxStepMs: 1600,       // or more than this
  gapMs: 160,            // pause between one step and the next
  autoplay: true,
  reducedMotion: null,   // null follows prefers-reduced-motion; true shows the final state at once
  onPlay: null,          // called when a run starts
  onDone: null           // called with the summary when a run ends
};
const STATUS = {
  ok: { label: 'OK', icon: '✓' },
  warn: { label: 'Warning', icon: '!' },
  fail: { label: 'Failed', icon: '×' }
};

/* Storefront translation: kxT and KX_LANG come from ../i18n.js. Without them everything stays in English. */
const T = (typeof window !== 'undefined' && window.kxT) || ((s) => s);
const PT = typeof window !== 'undefined' && window.KX_LANG === 'pt';
STEPS.concat(STEPS_WITH_RETRY).forEach((s) => { s.name = T(s.name); if (s.note) s.note = T(s.note); });
Object.values(STATUS).forEach((st) => { st.label = T(st.label); });

/* ---------- pure helpers (no DOM) ---------- */
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ms = (v) => Math.round(v).toLocaleString(PT ? 'pt-BR' : 'en-US') + ' ms';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* When each step starts and ends on screen. Screen time follows the server time, within minStepMs and maxStepMs. */
function planTimeline(steps, o) {
  let cursor = 0, server = 0;
  const items = steps.map((s) => {
    const visual = Math.min(o.maxStepMs, Math.max(o.minStepMs, s.durationMs * o.timeScale));
    const it = { start: cursor, end: cursor + visual, offsetMs: server, durationMs: s.durationMs };
    cursor = it.end + o.gapMs;
    server += s.durationMs;
    return it;
  });
  return { items, totalVisual: items.length ? items[items.length - 1].end : 0, totalMs: server };
}
/* The state of a plan at screen time t: steps started, steps finished, server time shown, progress of the running step. */
function stateAt(plan, t) {
  let started = 0, done = 0, serverMs = 0, frac = 0;
  plan.items.forEach((it) => {
    if (t >= it.end) { started++; done++; serverMs += it.durationMs; }
    else if (t >= it.start) { started++; frac = (t - it.start) / (it.end - it.start); serverMs += it.durationMs * frac; }
  });
  return { started, done, serverMs, frac };
}
function summarize(steps) {
  const totalMs = steps.reduce((a, s) => a + s.durationMs, 0);
  const warnings = steps.filter((s) => s.status === 'warn').length, failures = steps.filter((s) => s.status === 'fail').length;
  const retries = steps.filter((s) => s.attempt > 1).length, last = steps[steps.length - 1], failed = !!last && last.status === 'fail';
  const parts = PT ? [`${failed ? 'Falhou' : 'Concluído'} em ${ms(totalMs)}`, plural(steps.length, 'etapa', 'etapas')]
    : [`${failed ? 'Failed' : 'Completed'} in ${ms(totalMs)}`, plural(steps.length, 'step', 'steps')];
  if (retries) parts.push(PT ? plural(retries, 'nova tentativa', 'novas tentativas') : plural(retries, 'retry', 'retries'));
  if (warnings) parts.push(PT ? plural(warnings, 'alerta', 'alertas') : plural(warnings, 'warning', 'warnings'));
  return { totalMs, warnings, failures, retries, failed, text: parts.join(' · ') };
}

/* ---------- the component ---------- */
let uid = 0;

/* Draws the timeline inside container and plays it. Returns { replay, pause, resume, skip, destroy }. */
function playTimeline(container, steps, options) {
  const o = Object.assign({}, DEFAULTS, options);
  const reduced = o.reducedMotion == null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : !!o.reducedMotion;
  const plan = planTimeline(steps, o), sum = summarize(steps), id = 'bt' + (++uid), n = steps.length;
  const share = (v) => (plan.totalMs ? v / plan.totalMs * 100 : 0);

  const stepHTML = (s, i) => `<li class="bt-step" hidden>
      <span class="bt-dot" aria-hidden="true"></span>
      <div class="bt-main">
        <div class="bt-row">
          <span class="bt-name">${esc(s.name)}${s.attempt > 1 ? ` <span class="bt-attempt">${PT ? 'Tentativa' : 'Attempt'} ${esc(s.attempt)}</span>` : ''}</span>
          <span class="bt-status" data-bt="status">Running</span>
          <span class="bt-dur" data-bt="dur"></span>
        </div>
        <div class="bt-line">
          <p class="bt-req"><span class="bt-method">${esc(s.method)}</span><code class="bt-path">${esc(s.path)}</code></p>
          <button type="button" class="bt-toggle" aria-expanded="false" aria-controls="${id}-d${i}">Details<span class="bt-sr"> ${PT ? 'de' : 'of'} ${esc(s.name)}${s.attempt > 1 ? `, ${PT ? 'tentativa' : 'attempt'} ${esc(s.attempt)}` : ''}</span></button>
        </div>
        <div class="bt-track" aria-hidden="true"><span data-bt="track" style="left:${share(plan.items[i].offsetMs).toFixed(2)}%;width:0"></span></div>
        ${s.note ? `<p class="bt-step-note" data-bt="note" hidden>${esc(s.note)}</p>` : ''}
        <div class="bt-detail" id="${id}-d${i}" hidden>
          <h3>Request</h3><pre tabindex="0"><code>${esc(s.request || 'No request body.')}</code></pre>
          <h3>Response</h3><pre tabindex="0"><code>${esc(s.response || 'No response body.')}</code></pre>
        </div>
      </div>
    </li>`;

  container.innerHTML = `<section class="bt" aria-labelledby="${id}-t">
      <header class="bt-head">
        <h2 class="bt-title" id="${id}-t">${esc(o.title)}</h2>
        <p class="bt-summary" data-bt="summary"></p>
      </header>
      <div class="bt-total">
        <div class="bt-total-track" data-bt="bar" role="progressbar" aria-label="Server time" aria-valuemin="0" aria-valuemax="${plan.totalMs}" aria-valuenow="0"><span data-bt="fill"></span></div>
        <span class="bt-total-text" data-bt="elapsed"></span>
      </div>
      <div class="bt-controls" role="group" aria-label="Playback">
        <button type="button" class="bt-btn" data-bt="replay">Replay</button>
        <button type="button" class="bt-btn" data-bt="pause">Pause</button>
        <button type="button" class="bt-btn" data-bt="skip">Skip to end</button>
      </div>
      <ol class="bt-list" data-bt="list" tabindex="0" aria-label="Server steps, in order"></ol>
      <p class="bt-sr" data-bt="live" aria-live="polite"></p>
    </section>`;

  const root = container.firstElementChild, q = (k, from) => (from || root).querySelector(`[data-bt="${k}"]`);
  const list = q('list'), bar = q('bar'), fill = q('fill'), elapsed = q('elapsed'), live = q('live'), summary = q('summary');
  const bReplay = q('replay'), bPause = q('pause'), bSkip = q('skip');
  let lis = [], t = 0, last = 0, raf = 0, paused = false, started = 0, done = 0, finished = false;

  function startStep(i) {
    const stick = list.scrollHeight - list.scrollTop - list.clientHeight < 48;   // follow the newest step unless the reader scrolled up
    lis[i].hidden = false;
    lis[i].classList.add('is-running');
    if (stick) list.scrollTop = list.scrollHeight;                                // scroll the list itself, never the page
  }
  function endStep(i, quiet) {
    const s = steps[i], li = lis[i], key = STATUS[s.status] ? s.status : 'ok', st = STATUS[key], note = q('note', li);
    li.classList.remove('is-running');
    li.classList.add('is-done', 'is-' + key);
    q('status', li).innerHTML = `<span aria-hidden="true">${st.icon}</span> ${st.label}`;
    q('dur', li).textContent = ms(s.durationMs);
    q('track', li).style.width = Math.max(1.5, share(s.durationMs)).toFixed(2) + '%';
    if (note) note.hidden = false;
    bar.setAttribute('aria-valuenow', plan.items[i].offsetMs + s.durationMs);
    if (!quiet) live.textContent = `${PT ? 'Etapa' : 'Step'} ${i + 1} ${PT ? 'de' : 'of'} ${n}, ${s.name}${s.attempt > 1 ? `, ${PT ? 'tentativa' : 'attempt'} ${s.attempt}` : ''}: ${st.label}, ${ms(s.durationMs)}.${s.note ? ' ' + s.note : ''}`;
  }
  function paint(quiet) {
    const s = stateAt(plan, t);
    while (started < s.started) startStep(started++);
    while (done < s.done) endStep(done++, quiet);
    if (started > done) q('track', lis[done]).style.width = (Math.max(1.5, share(steps[done].durationMs)) * s.frac).toFixed(2) + '%';
    fill.style.width = (plan.totalMs ? share(s.serverMs) : 100).toFixed(2) + '%';
    elapsed.textContent = `${ms(s.serverMs)} ${PT ? 'de' : 'of'} ${ms(plan.totalMs)}`;
    summary.textContent = finished ? sum.text : `${PT ? 'Etapa' : 'Step'} ${Math.min(Math.max(1, started), n)} ${PT ? 'de' : 'of'} ${n}`;
  }
  function setControls() {
    const lost = finished && (document.activeElement === bPause || document.activeElement === bSkip);
    bPause.disabled = bSkip.disabled = finished;
    bPause.textContent = paused ? 'Resume' : 'Pause';
    if (lost) bReplay.focus({ preventScroll: true });          // a disabled button cannot keep the focus
  }
  function finish(quiet) {
    cancelAnimationFrame(raf);
    raf = 0; t = plan.totalVisual; finished = true; paused = false;
    paint(quiet);
    root.classList.toggle('is-failed', sum.failed);
    setControls();
    live.textContent = (quiet ? '' : live.textContent + ' ') + sum.text + '.';
    if (typeof o.onDone === 'function') o.onDone(sum);
  }
  function frame(now) {
    if (!last) last = now;
    t += Math.min(now - last, 100);                             // a hidden tab does not make the timeline jump
    last = now;
    if (t >= plan.totalVisual) { finish(false); return; }
    paint(false);
    raf = requestAnimationFrame(frame);
  }
  function replay() {
    cancelAnimationFrame(raf);
    raf = 0; t = 0; last = 0; started = 0; done = 0; finished = false; paused = false;
    list.innerHTML = steps.map(stepHTML).join('');
    lis = Array.from(list.children);
    list.scrollTop = 0;
    live.textContent = '';
    root.classList.remove('is-failed');
    bar.setAttribute('aria-valuenow', 0);
    if (typeof o.onPlay === 'function') o.onPlay();
    if (reduced) { finish(true); return; }                      // reduced motion: the final state, with no animation
    setControls();
    paint(false);
    raf = requestAnimationFrame(frame);
  }
  function pause() {
    if (finished || paused) return;
    paused = true;
    cancelAnimationFrame(raf);
    raf = 0;
    setControls();
  }
  function resume() {
    if (finished || !paused) return;
    paused = false; last = 0;
    setControls();
    raf = requestAnimationFrame(frame);
  }
  function skip() { if (!finished) finish(true); }
  function destroy() { cancelAnimationFrame(raf); raf = 0; container.innerHTML = ''; }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === bReplay) replay();
    else if (b === bPause) { if (paused) resume(); else pause(); }
    else if (b === bSkip) skip();
    else if (b.classList.contains('bt-toggle')) {
      const open = b.getAttribute('aria-expanded') !== 'true', detail = document.getElementById(b.getAttribute('aria-controls'));
      b.setAttribute('aria-expanded', String(open));
      if (detail) detail.hidden = !open;
    }
  });

  if (o.autoplay) replay();
  else { list.innerHTML = ''; setControls(); paint(true); }
  return { replay, pause, resume, skip, destroy };
}

/* ---------- the demo page: a small screen with the action button ---------- */
function startDemo() {
  const $ = (id) => document.getElementById(id);
  const panel = $('btPanel'), badge = $('btBadge'), scn = $('btScenario');
  let scenario = 'success', timeline = null;
  const setBadge = (text, cls) => { badge.textContent = text; badge.className = 'bt-badge' + (cls ? ' ' + cls : ''); };

  function run() {
    if (timeline) timeline.destroy();
    scn.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scenario === scenario)));
    timeline = playTimeline(panel, SCENARIOS[scenario].steps, {
      title: 'Approve invoice · server timeline',
      onPlay: () => setBadge('Approving', 'is-busy'),
      onDone: (sum) => setBadge(sum.failed ? 'Approval failed' : 'Approved', sum.failed ? 'is-fail' : 'is-ok')
    });
  }

  scn.innerHTML = Object.keys(SCENARIOS).map((k) => `<button type="button" class="bt-btn" data-scenario="${esc(k)}" aria-pressed="false">${esc(SCENARIOS[k].label)}</button>`).join('');
  scn.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { scenario = b.dataset.scenario; run(); } });
  $('btApprove').addEventListener('click', run);
  run();                                                        // the timeline is open and playing on load
}

if (typeof document !== 'undefined') startDemo();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STEPS, STEPS_WITH_RETRY, SCENARIOS, DEFAULTS, planTimeline, stateAt, summarize, playTimeline };
}
