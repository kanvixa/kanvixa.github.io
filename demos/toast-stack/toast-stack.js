'use strict';

/* ---------- Options ---------- */
const DURATION_MS = 5000;          // default time on screen; a toast with duration 0 stays until closed
const MAX_VISIBLE = 4;             // older toasts are dismissed when the stack grows past this
const POSITION = 'bottom-right';   // 'bottom-right' | 'bottom-left' | 'top-right' | 'top-left'

const TYPES = {
  success: { label: 'Success', icon: '✓' },
  warning: { label: 'Warning', icon: '!' },
  error: { label: 'Error', icon: '×' },
};

// Demo content only.
const INITIAL_TOASTS = [
  { type: 'success', title: 'Invoice sent', message: 'Receipt #1042 is on its way to the client.', duration: 20000 },
  { type: 'warning', title: 'Storage almost full', message: 'You have used 92% of your plan.', duration: 20000 },
];
const SAMPLES = {
  success: { title: 'Changes saved', message: 'Your workspace settings are up to date.' },
  warning: { title: 'Trial ends in 3 days', message: 'Add a payment method to keep your projects.' },
  error: { title: 'Upload failed', message: 'The file is larger than 25 MB. Try a smaller one.' },
};

const region = document.getElementById('toast-region');
region.dataset.position = POSITION;

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function dismiss(toastEl) {
  toastEl.classList.add('is-leaving'); // removed from the DOM when the exit animation ends
}

// ponytail: the auto-dismiss timer is the CSS animation on .toast__bar (pauses for free on hover and in
// background tabs). Switch to setTimeout bookkeeping only if a toast needs its remaining time read from JS.
function toast({ type = 'success', title = '', message = '', duration = DURATION_MS } = {}) {
  const meta = TYPES[type] || TYPES.success;
  const node = el('div', 'toast');
  node.dataset.type = TYPES[type] ? type : 'success';

  const icon = el('span', 'toast__icon', meta.icon);
  icon.setAttribute('aria-hidden', 'true');

  const body = el('div', 'toast__body');
  const heading = el('p', 'toast__title');
  heading.append(el('span', 'sr-only', meta.label + ': '), title);
  body.append(heading);
  if (message) body.append(el('p', 'toast__message', message));

  const close = el('button', 'toast__close', '×');
  close.type = 'button';
  const kxT = window.kxT || ((s) => s); // storefront translation hook; plain English without it
  close.setAttribute('aria-label', kxT('Dismiss notification: ') + kxT(title));

  node.append(icon, body, close);
  if (duration > 0) {
    const bar = el('span', 'toast__bar');
    bar.style.setProperty('--toast-duration', duration + 'ms');
    node.append(bar);
  }
  region.append(node);

  const open = region.querySelectorAll('.toast:not(.is-leaving)');
  for (let i = 0; i < open.length - MAX_VISIBLE; i++) dismiss(open[i]);
  return node;
}

region.addEventListener('animationend', (event) => {
  const toastEl = event.target.closest('.toast');
  if (!toastEl) return;
  if (event.animationName === 'toast-timer') dismiss(toastEl);
  else if (event.animationName === 'toast-out') toastEl.remove();
});

region.addEventListener('click', (event) => {
  const close = event.target.closest('.toast__close');
  if (close) dismiss(close.closest('.toast'));
});

document.querySelectorAll('[data-toast]').forEach((button) => {
  button.addEventListener('click', () => toast({ type: button.dataset.toast, ...SAMPLES[button.dataset.toast] }));
});

INITIAL_TOASTS.forEach(toast);
