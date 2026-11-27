'use strict';

/* ---------- Options ---------- */
const SPARK_WIDTH = 240;     // viewBox width; the SVG scales to the card
const SPARK_HEIGHT = 56;     // viewBox height
const SPARK_PADDING = 4;     // room for the stroke and the last-point dot
const STROKE_WIDTH = 2;
const SHOW_AREA = true;      // soft fill under the line
const SHOW_LAST_DOT = true;  // dot on the latest point
const pt = typeof window !== 'undefined' && window.KX_LANG === 'pt';   // set by the storefront (../i18n.js); English everywhere else
const LOCALE = pt ? 'pt-BR' : 'en-US';

// The big number is the last point of `series`; the change compares last vs. first.
// `format` takes Intl.NumberFormat options. `lowerIsBetter` flips which direction is good.
const CARDS = [
  {
    label: 'Monthly revenue',
    caption: 'vs. 12 weeks ago',
    format: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
    series: [41200, 42800, 42100, 44900, 46300, 45800, 48200, 49900, 49100, 51700, 53400, 54860],
  },
  {
    label: 'Churn rate',
    caption: 'vs. 12 weeks ago',
    format: { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 },
    lowerIsBetter: true,
    series: [0.031, 0.030, 0.032, 0.029, 0.028, 0.029, 0.027, 0.026, 0.027, 0.025, 0.024, 0.023],
  },
  {
    label: 'Open tickets',
    caption: 'vs. 12 weeks ago',
    format: { maximumFractionDigits: 0 },
    lowerIsBetter: true,
    series: [118, 112, 121, 109, 115, 124, 119, 131, 127, 138, 133, 142],
  },
];

/* ---------- Sparkline geometry (pure) ---------- */
function sparkline(values, width, height, pad) {
  if (!values.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const stepX = (width - pad * 2) / Math.max(values.length - 1, 1);
  const points = values.map((v, i) => [
    pad + i * stepX,
    max === min ? height / 2 : pad + (1 - (v - min) / (max - min)) * (height - pad * 2),
  ]);
  const line = 'M' + points.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');
  const last = points[points.length - 1];
  const area = line + 'L' + last[0].toFixed(1) + ' ' + height + 'L' + points[0][0].toFixed(1) + ' ' + height + 'Z';
  return { line, area, last, min, max };
}

/* ---------- Rendering ---------- */
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(name, attrs) {
  const node = document.createElementNS(SVG_NS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
}

function htmlEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function renderKpiCard(card, index) {
  const fmt = new Intl.NumberFormat(LOCALE, card.format || {});
  const series = card.series || [];
  const first = series[0];
  const last = series[series.length - 1];
  const pct = series.length > 1 && first !== 0 ? ((last - first) / Math.abs(first)) * 100 : 0;
  const direction = pct > 0 ? 'up' : pct < 0 ? 'down' : 'flat';
  const trend = direction === 'flat' ? 'flat' : (direction === 'up') !== Boolean(card.lowerIsBetter) ? 'good' : 'bad';
  const pctText = Math.abs(pct).toFixed(1).replace('.', pt ? ',' : '.') + '%';

  const article = htmlEl('article', 'kpi');
  article.dataset.trend = trend;
  const labelId = 'kpi-label-' + index;
  article.setAttribute('aria-labelledby', labelId);

  const label = htmlEl('h2', 'kpi__label', card.label);
  label.id = labelId;
  const value = htmlEl('p', 'kpi__value', series.length ? fmt.format(last) : '—');

  const delta = htmlEl('p', 'kpi__delta');
  const arrow = direction === 'up' ? '▲ ' : direction === 'down' ? '▼ ' : '';
  const pill = htmlEl('span', 'kpi__pill', arrow + pctText);
  pill.setAttribute('aria-hidden', 'true');
  const spoken = direction === 'flat' ? 'No change' : (pt ? (direction === 'up' ? 'Alta de ' : 'Queda de ') : direction === 'up' ? 'Up ' : 'Down ') + pctText;
  delta.append(pill, htmlEl('span', 'sr-only', spoken), htmlEl('span', 'kpi__caption', card.caption || ''));

  article.append(label, value, delta);

  const geo = sparkline(series, SPARK_WIDTH, SPARK_HEIGHT, SPARK_PADDING);
  if (geo) {
    const svg = svgEl('svg', {
      class: 'kpi__spark',
      viewBox: '0 0 ' + SPARK_WIDTH + ' ' + SPARK_HEIGHT,
      role: 'img',
      'aria-label': pt
        ? 'Tendência em ' + series.length + ' pontos, de ' + fmt.format(first) + ' a ' + fmt.format(last) +
          '. Mínimo de ' + fmt.format(geo.min) + ', máximo de ' + fmt.format(geo.max) + '.'
        : 'Trend over ' + series.length + ' points, from ' + fmt.format(first) + ' to ' + fmt.format(last) +
          '. Low ' + fmt.format(geo.min) + ', high ' + fmt.format(geo.max) + '.',
    });
    if (SHOW_AREA) svg.append(svgEl('path', { class: 'kpi__area', d: geo.area }));
    svg.append(svgEl('path', { class: 'kpi__line', d: geo.line, pathLength: 1, 'stroke-width': STROKE_WIDTH }));
    if (SHOW_LAST_DOT) svg.append(svgEl('circle', { class: 'kpi__dot', cx: geo.last[0].toFixed(1), cy: geo.last[1].toFixed(1), r: 3 }));
    article.append(svg);
  }
  return article;
}

if (typeof document !== 'undefined') {
  const grid = document.getElementById('kpi-grid');
  CARDS.forEach((card, i) => grid.append(renderKpiCard(card, i)));
}
