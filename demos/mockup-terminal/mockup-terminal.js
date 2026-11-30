/* Terminal Mockup — plain JavaScript, no dependencies.
   Types SCRIPT into the terminal: each command letter by letter, then its output line by line.
   It pauses while off screen, has a Pause / Play / Replay button, and with reduced motion prints everything at once. */
const TERMINAL_SELECTOR = '.mtm';
const PROMPT = '$';              // sign shown before each command
const TYPE_MS = 34;              // time per typed character
const OUTPUT_MS = 150;           // time per output line
const STEP_PAUSE_MS = 650;       // rest after the output of one command
const START_DELAY_MS = 300;
const LOOP = true;               // start again after the last command
const LOOP_PAUSE_MS = 3200;      // how long the finished session stays before it restarts

/* The session. cmd is typed; out is printed. An output line is a string or { text, tone },
   with tone 'ok' | 'warn' | 'accent' | 'dim' (colors are the --mtm-* variables in the stylesheet). */
const SCRIPT = [
  { cmd: 'npx orbit init launch-site', out: [
    { text: 'Creating project in ./launch-site', tone: 'dim' },
    { text: '✔ Template: marketing-starter', tone: 'ok' },
    { text: '✔ Installed 42 packages in 3.1 s', tone: 'ok' },
  ] },
  { cmd: 'cd launch-site && orbit check', out: [
    { text: 'Checking 18 pages and 64 components', tone: 'dim' },
    { text: '✔ Types: no errors', tone: 'ok' },
    { text: '✔ Accessibility: 0 violations', tone: 'ok' },
    { text: '! 2 images are larger than 300 kB', tone: 'warn' },
  ] },
  { cmd: 'orbit deploy --prod', out: [
    { text: 'Building for production', tone: 'dim' },
    { text: '  pages      18    1.2 s', tone: 'accent' },
    { text: '  assets    212    2.8 s', tone: 'accent' },
    { text: '  functions   6    0.9 s', tone: 'accent' },
    { text: '✔ Deployed to https://launch-site.example', tone: 'ok' },
    'Done in 6.4 s. Share the link with your team.',
  ] },
];

/* AI Library Hub storefront in Portuguese: the output lines are translated; the commands stay as typed. */
if (window.KX_LANG === 'pt') SCRIPT.forEach((s) => {
  s.out = (s.out || []).map((o) => (typeof o === 'string' ? window.kxT(o) : { ...o, text: window.kxT(o.text) }));
});

(() => {
  const root = document.querySelector(TERMINAL_SELECTOR);
  if (!root) return;
  const body = root.querySelector('.mtm__body'), out = root.querySelector('.mtm__out');
  const text = root.querySelector('.mtm__text'), ctl = root.querySelector('.mtm__ctl');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const line = (o) => (typeof o === 'string' ? { text: o } : o);

  /* Plain-text copy for assistive technology. */
  text.textContent = SCRIPT.map((s) => [PROMPT + ' ' + s.cmd, ...(s.out || []).map((o) => line(o).text)].join('\n')).join('\n');
  root.classList.add('is-live');

  /* The session as a flat list of small steps: [action, value, time to wait afterwards]. */
  const steps = [];
  SCRIPT.forEach((s) => {
    steps.push(['prompt', '', TYPE_MS * 6]);
    [...s.cmd].forEach((ch) => steps.push(['char', ch, TYPE_MS]));
    steps.push(['enter', '', OUTPUT_MS * 2]);
    (s.out || []).forEach((o) => steps.push(['line', line(o), OUTPUT_MS]));
    steps[steps.length - 1][2] = STEP_PAUSE_MS;
  });
  steps.push(['prompt', '', 0]);   // the session ends on an empty prompt with the cursor

  const cursor = document.createElement('span');
  cursor.className = 'mtm__cursor';
  let at = 0, timer = 0, paused = false, visible = true, typed = null;

  function addLine(tone) {
    const el = document.createElement('div');
    el.className = 'mtm__line';
    if (tone) el.dataset.tone = tone;
    out.appendChild(el);
    return el;
  }
  function run([action, value]) {
    if (action === 'prompt') {
      const el = addLine();
      const sign = document.createElement('span');
      sign.className = 'mtm__prompt';
      sign.textContent = PROMPT + ' ';
      typed = document.createElement('span');
      el.append(sign, typed, cursor);
    } else if (action === 'char') typed.textContent += value;
    else if (action === 'enter') cursor.remove();
    else addLine(value.tone).textContent = value.text;
    body.scrollTop = body.scrollHeight;      // keep the last line in view, inside the terminal only
  }
  const done = () => at >= steps.length;
  function label() {
    if (!ctl) return;
    const name = done() && !LOOP ? 'Replay' : paused ? 'Play' : 'Pause';
    ctl.textContent = window.kxT ? window.kxT(name) : name;   // kxT: AI Library Hub storefront language, absent elsewhere
  }
  function schedule(ms) {
    clearTimeout(timer);
    if (reduced.matches || (done() && !LOOP)) return;   // nothing left to type
    if (!paused && visible && !document.hidden) timer = setTimeout(tick, ms);
  }
  function tick() {
    if (done()) {                            // only reached when LOOP is on
      out.textContent = ''; at = 0;
    }
    const step = steps[at++];
    run(step);
    if (!done()) schedule(step[2]);
    else if (LOOP) schedule(LOOP_PAUSE_MS);
    label();
  }
  function printAll() {                      // reduced motion: the whole session at once, no loop
    clearTimeout(timer);
    out.textContent = '';
    steps.forEach(run);
    at = steps.length;
    body.scrollTop = 0;
    if (ctl) ctl.hidden = true;
  }

  if (ctl) ctl.addEventListener('click', () => {
    if (done() && !LOOP) { out.textContent = ''; at = 0; paused = false; }
    else paused = !paused;
    label();
    schedule(TYPE_MS);
  });
  document.addEventListener('visibilitychange', () => schedule(TYPE_MS));
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!done() || LOOP) schedule(TYPE_MS);
  }).observe(root);

  function start() {
    if (reduced.matches) { printAll(); return; }
    if (ctl) ctl.hidden = false;
    if (done()) { out.textContent = ''; at = 0; }
    label();
    schedule(START_DELAY_MS);
  }
  reduced.addEventListener('change', start);
  start();
})();
