'use strict';

/* ---------- Options ---------- */
const SELECTOR = '[data-liquid]';
// One wave period is 50 units of the 200-unit viewBox, so sliding the SVG by -50% loops seamlessly.
const WAVE_FRONT = 'M0 5Q12.5 0 25 5T50 5T75 5T100 5T125 5T150 5T175 5T200 5V10H0Z';
const WAVE_BACK = 'M0 5Q12.5 10 25 5T50 5T75 5T100 5T125 5T150 5T175 5T200 5V10H0Z';

const SVG_NS = 'http://www.w3.org/2000/svg';

function wave(d, className) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 200 10');
  svg.setAttribute('preserveAspectRatio', 'none');
  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

// Wraps the button content in a label, then adds the liquid layer and a second label in the "on" color.
function enhance(button) {
  if (button.classList.contains('is-ready')) return;

  const label = document.createElement('span');
  label.className = 'liquid__label';
  label.append(...button.childNodes);

  const fill = document.createElement('span');
  fill.className = 'liquid__fill';
  fill.setAttribute('aria-hidden', 'true');
  fill.append(wave(WAVE_BACK, 'liquid__wave liquid__wave--back'), wave(WAVE_FRONT, 'liquid__wave'));

  const labelOn = label.cloneNode(true);
  labelOn.classList.add('liquid__label--on');
  labelOn.setAttribute('aria-hidden', 'true');

  button.append(label, fill, labelOn);
  button.classList.add('is-ready');
}

// Resting level from 0 (empty) to 1 (full). Hover and focus still fill the button to the top.
function setLevel(button, level) {
  const clamped = Math.min(1, Math.max(0, Number(level) || 0));
  button.style.setProperty('--rest', String(clamped));
}

if (typeof document !== 'undefined') {
  document.querySelectorAll(SELECTOR).forEach(enhance);
  window.liquidFill = { enhance, setLevel };
}
