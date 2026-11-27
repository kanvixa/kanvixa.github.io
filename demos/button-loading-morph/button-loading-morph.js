'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-morph]';
const STATIC_SELECTOR = '[data-morph-static]';   // frozen copies used to illustrate each state
const RESET_MS = 1800;                            // time on success or error before returning to idle; 0 keeps the result
// The storefront can show this demo in Portuguese (window.KX_LANG, set by ../i18n.js). On its own the demo stays in English.
const PT = typeof window !== 'undefined' && window.KX_LANG === 'pt';
const STATUS_TEXT = PT ? {
  loading: 'em andamento',
  success: 'concluído',
  error: 'falhou. Tente de novo.',
} : {
  loading: 'in progress',
  success: 'done',
  error: 'failed. Try again.',
};
const CHECK_PATH = 'M14 25l7 7 13-15';
const CROSS_PATH = 'M16 16l16 16M32 16L16 32';

// Demo only.
const DEMO_TASK_MS = 2400;
const DEMO_AUTORUN_MS = 700;   // the first button runs once on load; 0 disables it

const SVG_NS = 'http://www.w3.org/2000/svg';

function svg(className, children) {
  const node = document.createElementNS(SVG_NS, 'svg');
  node.setAttribute('class', className);
  node.setAttribute('viewBox', '0 0 48 48');
  node.setAttribute('aria-hidden', 'true');
  for (const [name, attrs] of children) {
    const child = document.createElementNS(SVG_NS, name);
    for (const key in attrs) child.setAttribute(key, attrs[key]);
    node.append(child);
  }
  return node;
}

// Wraps the text in a label and adds the ring, the check and the cross.
function build(button) {
  if (button.querySelector('.morph__ring')) return;
  const label = document.createElement('span');
  label.className = 'morph__label';
  label.append(...button.childNodes);
  // Translate the label now, so the idle width is measured on the text the visitor reads.
  if (PT) for (const node of label.childNodes) if (node.nodeType === 3) node.nodeValue = window.kxT(node.nodeValue);
  const circle = { cx: 24, cy: 24, r: 19 };
  button.append(
    label,
    svg('morph__ring', [
      ['circle', { class: 'morph__track', ...circle }],
      ['circle', { class: 'morph__arc', pathLength: 100, ...circle }],
    ]),
    svg('morph__icon morph__icon--ok', [['path', { d: CHECK_PATH, pathLength: 1 }]]),
    svg('morph__icon morph__icon--fail', [['path', { d: CROSS_PATH, pathLength: 1 }]]),
  );
  if (!button.dataset.state) button.dataset.state = 'idle';
}

// The morph animates between two pixel widths, so the natural idle width is measured and stored.
// Call it again after changing the label.
function measure(button) {
  if (button.dataset.state !== 'idle') return;
  button.style.removeProperty('--idle-w');
  button.style.setProperty('--idle-w', Math.ceil(button.getBoundingClientRect().width) + 'px');
}

/* ---------- Status for screen readers: one polite live region for every button ---------- */
let statusNode = null;
function announce(text) {
  if (!statusNode) {
    statusNode = document.createElement('p');
    statusNode.className = 'sr-only';
    statusNode.setAttribute('role', 'status');
    document.body.append(statusNode);
  }
  statusNode.textContent = text;
}

// value: 0 to 1, or null for an indeterminate spinner.
function setProgress(button, value) {
  const arc = button.querySelector('.morph__arc');
  if (value == null) {
    button.setAttribute('data-indeterminate', '');
    arc.style.strokeDashoffset = '';
    return;
  }
  button.removeAttribute('data-indeterminate');
  arc.style.strokeDashoffset = String(100 - Math.min(1, Math.max(0, value)) * 100);
}

// state: 'idle' | 'loading' | 'success' | 'error'
function setState(button, state) {
  button.dataset.state = state;
  const idle = state === 'idle';
  // aria-disabled instead of disabled: the button keeps keyboard focus while it works.
  if (idle) button.removeAttribute('aria-disabled');
  else button.setAttribute('aria-disabled', 'true');
  if (state === 'loading') button.setAttribute('aria-busy', 'true');
  else button.removeAttribute('aria-busy');
  if (!idle) announce(button.querySelector('.morph__label').textContent.trim() + ': ' + STATUS_TEXT[state]);
}

// Runs task(report) and walks the button through loading, then success or error, then back to idle.
// task returns a promise; report(0..1) moves the ring. Ignored while the button is busy.
async function run(button, task) {
  if (button.dataset.state !== 'idle') return;
  const indeterminate = button.hasAttribute('data-indeterminate');
  if (!indeterminate) setProgress(button, 0);
  setState(button, 'loading');
  try {
    await task((value) => { if (!indeterminate) setProgress(button, value); });
    setState(button, 'success');
  } catch (error) {
    setState(button, 'error');
  }
  if (RESET_MS > 0) setTimeout(() => setState(button, 'idle'), RESET_MS);
}

/* ---------- Demo ---------- */
function fakeTask(shouldFail) {
  return (report) => new Promise((resolve, reject) => {
    const start = performance.now();
    const timer = setInterval(() => {
      const done = Math.min(1, (performance.now() - start) / DEMO_TASK_MS);
      if (shouldFail && done >= 0.7) {
        clearInterval(timer);
        reject(new Error('Demo failure'));
        return;
      }
      report(done);
      if (done >= 1) {
        clearInterval(timer);
        setTimeout(resolve, 220); // let the ring finish drawing
      }
    }, 80);
  });
}

if (typeof document !== 'undefined') {
  const buttons = Array.from(document.querySelectorAll(SELECTOR));
  for (const button of buttons) {
    build(button);
    measure(button);
    button.addEventListener('click', () => run(button, fakeTask(button.dataset.outcome === 'error')));
  }
  const measureAll = () => buttons.forEach(measure);
  window.addEventListener('resize', measureAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);

  for (const node of document.querySelectorAll(STATIC_SELECTOR)) {
    build(node);
    if (node.dataset.progress) setProgress(node, Number(node.dataset.progress));
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (DEMO_AUTORUN_MS > 0 && !reduceMotion && buttons[0]) {
    setTimeout(() => run(buttons[0], fakeTask(false)), DEMO_AUTORUN_MS);
  }

  window.morphButton = { run, setState, setProgress, measure };
}
