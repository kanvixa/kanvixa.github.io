/* Dashboard Viewer — plain JavaScript, no dependencies, no network.
   The viewer draws only what a configuration object describes. Change the configuration and the dashboard changes.
   Each dashboard has: metrics (one daily series each), dimensions (categories that split a metric) and blocks.
   A block is { type, span, title, ... } on a 12-column grid. Types: kpi, line, bars, stacked, donut, table. */
const DASHBOARDS = {
  sales: {
    name: 'Sales',
    title: 'Sales overview',
    subtitle: 'Tamberlow Supply Co. · All regions',
    seed: 4107,                                   // fixed seed: the example data is the same on every load
    metrics: {
      // base = value on the first day, trend = relative growth across the history, weekend = change on Saturday and Sunday, noise = random spread
      revenue:    { label: 'Revenue',         format: 'currency', agg: 'sum', base: 4200, trend: 0.35,  weekend: -0.30, noise: 0.16, decimals: 0 },
      cost:       { label: 'Cost of sales',   format: 'currency', agg: 'sum', base: 2500, trend: 0.20,  weekend: -0.30, noise: 0.12, decimals: 0 },
      orders:     { label: 'Orders',          format: 'number',   agg: 'sum', base: 64,   trend: 0.28,  weekend: -0.25, noise: 0.18, decimals: 0 },
      conversion: { label: 'Conversion rate', format: 'percent',  agg: 'avg', base: 3.1,  trend: 0.12,  weekend: -0.08, noise: 0.10, decimals: 2 },
      refunds:    { label: 'Refund rate',     format: 'percent',  agg: 'avg', base: 2.4,  trend: -0.20, weekend: 0,     noise: 0.20, decimals: 2 }
    },
    dimensions: {
      channel: [{ label: 'Direct', weight: 42 }, { label: 'Partners', weight: 27 }, { label: 'Marketplace', weight: 19 }, { label: 'Referral', weight: 12 }],
      region:  [{ label: 'North', weight: 34 }, { label: 'South', weight: 22 }, { label: 'East', weight: 26 }, { label: 'West', weight: 18 }],
      product: [{ label: 'Business plan', weight: 36 }, { label: 'Team plan', weight: 27 }, { label: 'Starter plan', weight: 16 }, { label: 'Additional seats', weight: 13 }, { label: 'Onboarding service', weight: 8 }]
    },
    blocks: [
      { type: 'kpi',     span: 3, title: 'Revenue',                   metric: 'revenue' },
      { type: 'kpi',     span: 3, title: 'Orders',                    metric: 'orders' },
      { type: 'kpi',     span: 3, title: 'Conversion rate',           metric: 'conversion' },
      { type: 'kpi',     span: 3, title: 'Refund rate',               metric: 'refunds', goodWhen: 'down' },
      { type: 'line',    span: 8, title: 'Revenue and cost of sales', metrics: ['revenue', 'cost'] },
      { type: 'donut',   span: 4, title: 'Revenue by channel',        metric: 'revenue', by: 'channel', axis: 'Channel' },
      { type: 'stacked', span: 4, title: 'Orders by region',          metric: 'orders',  by: 'region',  axis: 'Period' },
      { type: 'bars',    span: 3, title: 'Revenue by region',         metric: 'revenue', by: 'region',  axis: 'Region' },
      { type: 'table',   span: 5, title: 'Products',                  metrics: ['revenue', 'orders'], by: 'product', axis: 'Product' }
    ]
  },
  support: {
    name: 'Support',
    title: 'Support overview',
    subtitle: 'Tamberlow Supply Co. · Customer support',
    seed: 9281,
    metrics: {
      tickets:       { label: 'Tickets opened',      format: 'number',  agg: 'sum', base: 180,  trend: 0.15,  weekend: -0.45, noise: 0.15, decimals: 0 },
      resolved:      { label: 'Tickets resolved',    format: 'number',  agg: 'sum', base: 171,  trend: 0.19,  weekend: -0.40, noise: 0.15, decimals: 0 },
      firstResponse: { label: 'First response time', format: 'minutes', agg: 'avg', base: 38,   trend: -0.25, weekend: 0.30,  noise: 0.18, decimals: 1 },
      satisfaction:  { label: 'Satisfaction',        format: 'percent', agg: 'avg', base: 90.5, trend: 0.03,  weekend: -0.01, noise: 0.02, decimals: 1 }
    },
    dimensions: {
      priority: [{ label: 'Low', weight: 30 }, { label: 'Normal', weight: 45 }, { label: 'High', weight: 18 }, { label: 'Urgent', weight: 7 }],
      channel:  [{ label: 'Email', weight: 44 }, { label: 'Chat', weight: 31 }, { label: 'Phone', weight: 15 }, { label: 'Web form', weight: 10 }],
      topic:    [{ label: 'Billing', weight: 26 }, { label: 'Account access', weight: 22 }, { label: 'Integrations', weight: 18 }, { label: 'Performance', weight: 14 }, { label: 'Data export', weight: 11 }, { label: 'Other', weight: 9 }]
    },
    blocks: [
      { type: 'kpi',     span: 4, title: 'Tickets opened',       metric: 'tickets', goodWhen: 'down' },
      { type: 'kpi',     span: 4, title: 'First response time',  metric: 'firstResponse', goodWhen: 'down' },
      { type: 'kpi',     span: 4, title: 'Satisfaction',         metric: 'satisfaction' },
      { type: 'stacked', span: 7, title: 'Tickets by priority',  metric: 'tickets', by: 'priority', axis: 'Period' },
      { type: 'bars',    span: 5, title: 'Tickets by channel',   metric: 'tickets', by: 'channel',  axis: 'Channel' },
      { type: 'table',   span: 7, title: 'Topics',               metrics: ['tickets', 'resolved'], by: 'topic', axis: 'Topic' },
      { type: 'line',    span: 5, title: 'Opened and resolved',  metrics: ['tickets', 'resolved'] }
    ]
  }
};

const PERIODS = [7, 30, 90];                       // period filter, in days
const BUCKET_DAYS = { 7: 1, 30: 3, 90: 9 };        // days per column in a stacked chart, per period
const HISTORY_DAYS = 180;                          // generated history: twice the longest period, so every period has a previous one
const END_DATE = Date.UTC(2026, 5, 30);            // last day of the example data
const SERIES_COLORS = 5;                           // number of --s variables in the CSS
const PAD = { top: 10, right: 12, bottom: 26, left: 46 };   // chart margins, in px
const PRINT_BLOCKED = 'Printing is blocked in this embedded view. Open the dashboard in its own browser tab to export the PDF.';

/* Language: inside the storefront, ../i18n.js sets window.KX_LANG and window.kxT. Without them everything stays in English. */
const pt = typeof window !== 'undefined' && window.KX_LANG === 'pt';
const T = (s) => (pt && window.kxT ? window.kxT(s) : s);
const LOCALE = pt ? 'pt-BR' : 'en-US';

const state = { dash: 'sales', days: 30 };
let DASHBOARD = DASHBOARDS[state.dash];            // the configuration on screen

/* ---------- pure helpers (no DOM) ---------- */
const DAY_MS = 86400000;
const CSV_BOM = '﻿';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const r = (n) => Math.round(n * 10) / 10;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const clip = (s, n) => (s.length > n ? s.slice(0, Math.max(1, n - 1)) + '…' : s);
const color = (i) => `var(--s${(i % SERIES_COLORS) + 1})`;
const NF = (d) => new Intl.NumberFormat(LOCALE, { minimumFractionDigits: d, maximumFractionDigits: d });
const COMPACT = new Intl.NumberFormat(LOCALE, { notation: 'compact', maximumFractionDigits: 1 });
const DATE_FMT = new Intl.DateTimeFormat(LOCALE, pt ? { day: '2-digit', month: '2-digit', timeZone: 'UTC' } : { month: 'short', day: 'numeric', timeZone: 'UTC' });   // Jun 30, or 30/06 in Portuguese
const dateLabel = (i) => DATE_FMT.format(new Date(END_DATE - (HISTORY_DAYS - 1 - i) * DAY_MS));
const pctText = (v) => NF(1).format(v) + '%';

function fmt(v, format, compact) {
  if (format === 'percent') return pctText(v);
  if (format === 'minutes') return NF(1).format(v) + ' min';
  let n = compact ? COMPACT.format(v) : NF(0).format(v);
  if (pt && compact) n = n.replace(/\s+mil$/, 'k');   // "4,2 mil" does not fit the axis margin or the donut centre; "4,2k" is as wide as the English "4.2K"
  return format === 'currency' ? (pt && !compact ? 'US$ ' : '$') + n : n;
}

/* Seeded random numbers (mulberry32): the same seed always gives the same sequence. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/* One value per day for a metric. */
function makeSeries(seed, spec, days = HISTORY_DAYS) {
  const rnd = mulberry32(seed), out = [], p = Math.pow(10, spec.decimals || 0);
  for (let d = 0; d < days; d++) {
    const dow = new Date(END_DATE - (days - 1 - d) * DAY_MS).getUTCDay();
    const week = dow === 0 || dow === 6 ? 1 + spec.weekend : 1;
    const v = spec.base * (1 + spec.trend * d / Math.max(1, days - 1)) * week * (1 + spec.noise * (rnd() * 2 - 1));
    out.push(Math.round(v * p) / p);
  }
  return out;
}
/* Share of each category of a dimension per day; every day sums to 1. */
function makeShares(seed, dim, days = HISTORY_DAYS) {
  const rnd = mulberry32(seed), drift = dim.map(() => (rnd() - 0.5) * 0.4), out = [];
  for (let d = 0; d < days; d++) {
    const row = dim.map((c, k) => c.weight * (1 + drift[k] * d / Math.max(1, days - 1)) * (1 + 0.3 * (rnd() - 0.5)));
    const total = sum(row);
    out.push(row.map((v) => v / total));
  }
  return out;
}

const cache = {};
function dataset(key) {
  if (cache[key]) return cache[key];
  const D = DASHBOARDS[key], series = {}, shares = {};
  Object.keys(D.metrics).forEach((m) => { series[m] = makeSeries(D.seed + hashString(m), D.metrics[m]); });
  return (cache[key] = {
    series,
    shares(by) {                                   // one split per dimension, shared by every metric, so related metrics stay coherent
      return shares[by] || (shares[by] = makeShares(D.seed + hashString(by), D.dimensions[by]));
    }
  });
}
function aggregate(values, from, to, agg) {
  let s = 0;
  for (let i = from; i < to; i++) s += values[i];
  return agg === 'avg' ? s / Math.max(1, to - from) : s;
}
/* A summed metric split by a dimension, for the days from..to (to excluded). */
function breakdown(data, metric, by, from, to) {
  const v = data.series[metric], sh = data.shares(by), out = sh[0].map(() => 0);
  for (let d = from; d < to; d++) for (let k = 0; k < out.length; k++) out[k] += v[d] * sh[d][k];
  return out;
}

/* Axis scale: a rounded maximum and a step of 1, 2, 2.5, 5 or 10 times a power of ten. */
function niceScale(max, count = 4) {
  if (!(max > 0)) return { max: count, step: 1 };
  const raw = max / count, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  return { max: step * Math.ceil(max / step - 1e-9), step };
}
const linear = (d0, d1, r0, r1) => (v) => r0 + (d1 === d0 ? 0 : (v - d0) / (d1 - d0)) * (r1 - r0);

function arcPath(cx, cy, r0, r1, a0, a1) {
  a1 = Math.min(a1, a0 + Math.PI * 2 - 1e-4);
  const big = a1 - a0 > Math.PI ? 1 : 0, p = (rad, a) => `${r(cx + Math.cos(a) * rad)},${r(cy + Math.sin(a) * rad)}`;
  return `M${p(r1, a0)} A${r(r1)},${r(r1)} 0 ${big} 1 ${p(r1, a1)} L${p(r0, a1)} A${r(r0)},${r(r0)} 0 ${big} 0 ${p(r0, a0)} Z`;
}

/* CSV: comma separator, quotes doubled, CRLF line ends. The BOM is added when the file is written. */
function toCsv(rows) {
  return rows.map((row) => row.map((c) => {
    const s = String(c == null ? '' : c);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n') + '\r\n';
}

/* ---------- models: what each block shows for the chosen period ---------- */
function kpiModel(block, D, data, days) {
  const spec = D.metrics[block.metric], v = data.series[block.metric], to = HISTORY_DAYS, from = to - days;
  const value = aggregate(v, from, to, spec.agg), prev = aggregate(v, from - days, from, spec.agg);
  const change = prev ? (value - prev) / prev * 100 : 0;
  return { value, change, format: spec.format, spark: v.slice(from, to), good: block.goodWhen === 'down' ? change <= 0 : change >= 0 };
}

/* Common shape for the four charts: labels on one axis, one or more series of values. */
function chartModel(block, D, data, days) {
  const to = HISTORY_DAYS, from = to - days;
  if (block.type === 'line') {
    const series = block.metrics.map((m, k) => ({ label: T(D.metrics[m].label), color: color(k), values: data.series[m].slice(from, to) }));
    const labels = series[0].values.map((_, i) => dateLabel(from + i));
    return { axis: T('Date'), format: D.metrics[block.metrics[0]].format, labels, series, legend: series.map((s) => [s.color, s.label]) };
  }
  const dim = D.dimensions[block.by], spec = D.metrics[block.metric];
  if (block.type === 'stacked') {
    const size = BUCKET_DAYS[days] || Math.ceil(days / 10), labels = [], short = [], parts = [];
    for (let a = from; a < to; a += size) {
      const z = Math.min(to, a + size);
      short.push(dateLabel(a));
      labels.push(z - a > 1 ? `${dateLabel(a)} ${pt ? 'a' : 'to'} ${dateLabel(z - 1)}` : dateLabel(a));
      parts.push(breakdown(data, block.metric, block.by, a, z));
    }
    const series = dim.map((c, k) => ({ label: T(c.label), color: color(k), values: parts.map((p) => p[k]) }));
    return { axis: T(block.axis || 'Period'), format: spec.format, labels, short, series, legend: series.map((s) => [s.color, s.label]) };
  }
  /* bars and donut: one value per category */
  const values = breakdown(data, block.metric, block.by, from, to), total = sum(values) || 1;
  return {
    axis: T(block.axis || 'Category'), format: spec.format, labels: dim.map((c) => T(c.label)),
    series: [{ label: T(spec.label), color: color(2), values }],
    legend: block.type === 'donut' ? dim.map((c, k) => [color(k), `${T(c.label)} ${pctText(values[k] / total * 100)}`]) : []
  };
}

function tableModel(block, D, data, days) {
  const to = HISTORY_DAYS, from = to - days, dim = D.dimensions[block.by];
  const cur = block.metrics.map((m) => breakdown(data, m, block.by, from, to));
  const prev = breakdown(data, block.metrics[0], block.by, from - days, from), total = sum(cur[0]);
  const rows = dim.map((c, k) => ({
    label: T(c.label),
    values: cur.map((v) => v[k]),
    share: total ? cur[0][k] / total * 100 : 0,
    change: prev[k] ? (cur[0][k] - prev[k]) / prev[k] * 100 : 0
  })).sort((a, b) => b.values[0] - a.values[0]);
  return { metrics: block.metrics.map((m) => D.metrics[m]), rows };
}
/* Rows of the CSV file for a table block: a header and one line per category, numbers without separators. */
function tableCsvRows(block, model) {
  const first = T(model.metrics[0].label).toLowerCase();
  const head = [T(block.axis || 'Category')].concat(model.metrics.map((m) => T(m.label)), pt ? [`Participação em ${first} (%)`, 'Variação vs. período anterior (%)'] : [`Share of ${first} (%)`, 'Change vs previous period (%)']);
  return [head].concat(model.rows.map((row) => [row.label].concat(row.values.map((v) => Math.round(v)), [row.share.toFixed(1), row.change.toFixed(1)])));
}

/* ---------- drawing: each function returns the SVG content and one tooltip item per data point ---------- */
function gridY(sc, sy, x0, x1, format) {
  let out = '';
  for (let k = 0; k <= Math.round(sc.max / sc.step); k++) {
    const y = r(sy(k * sc.step));
    out += `<line class="dv-gridline${k ? '' : ' is-base'}" x1="${x0}" x2="${x1}" y1="${y}" y2="${y}"/><text class="dv-tick" x="${x0 - 6}" y="${y + 4}" text-anchor="end">${fmt(k * sc.step, format, true)}</text>`;
  }
  return out;
}

function drawLine(m, W, H) {
  const n = m.labels.length, x0 = PAD.left, x1 = W - PAD.right, y0 = H - PAD.bottom, y1 = PAD.top;
  const sc = niceScale(Math.max(...m.series.map((s) => Math.max(...s.values))));
  const sx = (i) => (n > 1 ? x0 + (x1 - x0) * i / (n - 1) : (x0 + x1) / 2), sy = linear(0, sc.max, y0, y1);
  let out = gridY(sc, sy, x0, x1, m.format);
  const count = Math.max(1, Math.min(n, Math.floor((x1 - x0) / 76)));
  for (let k = 0; k < count; k++) {
    const i = count > 1 ? Math.round(k * (n - 1) / (count - 1)) : 0;
    out += `<text class="dv-tick" x="${r(sx(i))}" y="${y0 + 17}" text-anchor="${k === 0 ? 'start' : k === count - 1 ? 'end' : 'middle'}">${esc(m.labels[i])}</text>`;
  }
  m.series.forEach((s) => {
    out += `<path class="dv-line" style="stroke:${s.color}" d="${s.values.map((v, i) => (i ? 'L' : 'M') + r(sx(i)) + ',' + r(sy(v))).join('')}"/>`;
  });
  const band = n > 1 ? (x1 - x0) / (n - 1) : x1 - x0, items = [];
  for (let i = 0; i < n; i++) {
    const x = r(sx(i));
    out += `<g class="dv-pt" data-i="${i}"><rect class="dv-hit" x="${r(x - band / 2)}" y="${y1}" width="${r(band)}" height="${y0 - y1}"/><line class="dv-guide" x1="${x}" x2="${x}" y1="${y1}" y2="${y0}"/>${m.series.map((s) => `<circle class="dv-dot" cx="${x}" cy="${r(sy(s.values[i]))}" r="4" style="fill:${s.color}"/>`).join('')}</g>`;
    items.push({ x, y: Math.min(...m.series.map((s) => sy(s.values[i]))), title: m.labels[i], rows: m.series.map((s) => [s.color, s.label, fmt(s.values[i], m.format)]) });
  }
  return { svg: out, items };
}

function drawStacked(m, W, H) {
  const n = m.labels.length, x0 = PAD.left, x1 = W - PAD.right, y0 = H - PAD.bottom, y1 = PAD.top;
  const totals = m.labels.map((_, i) => sum(m.series.map((s) => s.values[i])));
  const sc = niceScale(Math.max(...totals)), sy = linear(0, sc.max, y0, y1);
  const band = (x1 - x0) / Math.max(1, n), bw = Math.min(band * 0.66, 46), every = Math.max(1, Math.ceil(54 / band)), items = [];
  let out = gridY(sc, sy, x0, x1, m.format);
  for (let i = 0; i < n; i++) {
    const cx = x0 + band * (i + 0.5);
    let acc = 0, bars = '';
    m.series.forEach((s) => {
      const top = sy(acc + s.values[i]);
      bars += `<rect class="dv-bar" x="${r(cx - bw / 2)}" y="${r(top)}" width="${r(bw)}" height="${r(Math.max(0, sy(acc) - top))}" style="fill:${s.color}"/>`;
      acc += s.values[i];
    });
    out += `<g class="dv-col" data-i="${i}"><rect class="dv-hit" x="${r(x0 + band * i)}" y="${y1}" width="${r(band)}" height="${y0 - y1}"/>${bars}</g>`;
    if (i % every === 0) out += `<text class="dv-tick" x="${r(cx)}" y="${y0 + 17}" text-anchor="middle">${esc((m.short || m.labels)[i])}</text>`;
    items.push({ x: cx, y: sy(totals[i]), title: m.labels[i], rows: m.series.map((s) => [s.color, s.label, fmt(s.values[i], m.format)]).concat([['', T('Total'), fmt(totals[i], m.format)]]) });
  }
  return { svg: out, items };
}

/* Horizontal bars: category names on the left, value axis at the bottom. */
function drawBars(m, W, H) {
  const s = m.series[0], n = m.labels.length, total = sum(s.values) || 1;
  const x0 = Math.min(112, Math.round(W * 0.36)), x1 = W - 16, y1 = 4, y0 = H - PAD.bottom;
  const sc = niceScale(Math.max(...s.values), 3), sx = linear(0, sc.max, x0, x1);
  const row = (y0 - y1) / Math.max(1, n), bh = Math.min(row * 0.62, 28), chars = Math.max(4, Math.floor((x0 - 10) / 6.4)), items = [];
  let out = '';
  for (let k = 0; k <= Math.round(sc.max / sc.step); k++) {
    const x = r(sx(k * sc.step));
    out += `<line class="dv-gridline${k ? '' : ' is-base'}" x1="${x}" x2="${x}" y1="${y1}" y2="${y0}"/><text class="dv-tick" x="${x}" y="${y0 + 17}" text-anchor="${k ? 'middle' : 'start'}">${fmt(k * sc.step, m.format, true)}</text>`;
  }
  for (let i = 0; i < n; i++) {
    const y = y1 + row * i, xe = sx(s.values[i]), cy = y + row / 2;
    out += `<g class="dv-col" data-i="${i}"><rect class="dv-hit" x="0" y="${r(y)}" width="${W}" height="${r(row)}"/><text class="dv-cat" x="${x0 - 8}" y="${r(cy + 4)}" text-anchor="end">${esc(clip(m.labels[i], chars))}</text><rect class="dv-bar" x="${x0}" y="${r(cy - bh / 2)}" width="${r(Math.max(1, xe - x0))}" height="${r(bh)}" rx="3" style="fill:${s.color}"/></g>`;
    items.push({ x: (x0 + xe) / 2, y: cy - bh / 2, title: m.labels[i], rows: [[s.color, s.label, fmt(s.values[i], m.format)], ['', T('Share'), pctText(s.values[i] / total * 100)]] });
  }
  return { svg: out, items };
}

function drawDonut(m, W, H) {
  const s = m.series[0], whole = sum(s.values), total = whole || 1;
  const cx = W / 2, cy = H / 2, r1 = Math.max(24, Math.min(W, H) / 2 - 4), r0 = r1 * 0.62, items = [];
  let a = -Math.PI / 2, out = '';
  s.values.forEach((v, i) => {
    const a1 = a + v / total * Math.PI * 2, mid = (a + a1) / 2, rm = (r0 + r1) / 2;
    out += `<path class="dv-slice" data-i="${i}" style="fill:${color(i)}" d="${arcPath(cx, cy, r0, r1, a, a1)}"/>`;
    items.push({ x: cx + Math.cos(mid) * rm, y: cy + Math.sin(mid) * rm - 6, title: m.labels[i], rows: [[color(i), s.label, fmt(v, m.format)], ['', T('Share'), pctText(v / total * 100)]] });
    a = a1;
  });
  out += `<text class="dv-donut-total" x="${r(cx)}" y="${r(cy + 3)}" text-anchor="middle">${fmt(whole, m.format, true)}</text><text class="dv-tick" x="${r(cx)}" y="${r(cy + 20)}" text-anchor="middle">Total</text>`;
  return { svg: out, items };
}

const DRAW = { line: drawLine, stacked: drawStacked, bars: drawBars, donut: drawDonut };
const TYPE_NAMES = { line: 'Line chart', stacked: 'Stacked bar chart', bars: 'Bar chart', donut: 'Donut chart' };

/* ---------- markup of one block (a string; no DOM access) ---------- */
function changeHTML(change, cls) {
  const up = change >= 0;
  return `<span class="${cls}"><span aria-hidden="true">${up ? '▲' : '▼'}</span><span class="dv-sr">${up ? 'Up' : 'Down'}</span> ${pctText(Math.abs(change))}</span>`;
}

function blockHTML(block, i, D, data, days, models) {
  const id = `dv-b${i}`, span = clamp(Math.round(block.span) || 12, 1, 12), title = esc(T(block.title || ''));
  const open = `<section class="dv-block is-${esc(block.type)}" style="--span:${span}" aria-labelledby="${id}"><h2 id="${id}">${title}</h2>`;

  if (block.type === 'kpi') {
    const k = kpiModel(block, D, data, days), lo = Math.min(...k.spark), hi = Math.max(...k.spark), n = k.spark.length;
    const pts = k.spark.map((v, j) => `${r(n > 1 ? j / (n - 1) * 100 : 50)},${r(28 - (hi === lo ? 0.5 : (v - lo) / (hi - lo)) * 26)}`).join(' ');
    return `${open}
      <p class="dv-kpi-value">${fmt(k.value, k.format)}</p>
      <p class="dv-kpi-delta ${k.good ? 'is-good' : 'is-bad'}">${changeHTML(k.change, '')} <span class="dv-kpi-vs">${pt ? `vs. ${days} dias anteriores` : `vs. previous ${days} days`}</span></p>
      <svg class="dv-spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true" focusable="false"><polyline points="${pts}"/></svg>
    </section>`;
  }

  if (block.type === 'table') {
    const t = tableModel(block, D, data, days);
    return `${open}
      <div class="dv-table-wrap" tabindex="0" role="region" aria-labelledby="${id}">
        <table class="dv-table">
          <thead><tr><th scope="col">${esc(T(block.axis || 'Category'))}</th>${t.metrics.map((m) => `<th scope="col" class="dv-num">${esc(T(m.label))}</th>`).join('')}<th scope="col" class="dv-num">Share</th><th scope="col" class="dv-num">Change</th></tr></thead>
          <tbody>${t.rows.map((row) => `<tr><th scope="row">${esc(row.label)}</th>${row.values.map((v, k) => `<td class="dv-num">${fmt(v, t.metrics[k].format)}</td>`).join('')}<td class="dv-num">${pctText(row.share)}</td><td class="dv-num">${changeHTML(row.change, 'dv-change ' + (row.change >= 0 ? 'is-up' : 'is-down'))}</td></tr>`).join('')}</tbody>
        </table>
      </div>
    </section>`;
  }

  if (!DRAW[block.type]) return `${open}<p class="dv-empty">${pt ? 'Tipo de bloco não suportado' : 'This block type is not supported'}: ${esc(block.type)}.</p></section>`;

  const m = chartModel(block, D, data, days);
  models[i] = m;
  const legend = m.legend.length ? `<ul class="dv-legend">${m.legend.map(([c, l]) => `<li><i style="background:${c}" aria-hidden="true"></i>${esc(l)}</li>`).join('')}</ul>` : '';
  const label = pt
    ? `${T(block.title)}. ${T(TYPE_NAMES[block.type])} com ${m.labels.length} valores. Use as setas para a esquerda e para a direita para ler cada valor. Os mesmos dados estão na tabela a seguir.`
    : `${block.title}. ${TYPE_NAMES[block.type]} with ${m.labels.length} values. Use the Left and Right Arrow keys to read each value. The same figures follow in a data table.`;
  return `${open}${legend}
    <div class="dv-chart" data-block="${i}" tabindex="0" role="group" aria-label="${esc(label)}">
      <svg aria-hidden="true" focusable="false"></svg>
      <div class="dv-tip" aria-hidden="true" hidden></div>
    </div>
    <table class="dv-sr">
      <caption>${title}, ${pt ? 'tabela de dados' : 'data table'}</caption>
      <thead><tr><th scope="col">${esc(m.axis)}</th>${m.series.map((s) => `<th scope="col">${esc(s.label)}</th>`).join('')}</tr></thead>
      <tbody>${m.labels.map((l, j) => `<tr><th scope="row">${esc(l)}</th>${m.series.map((s) => `<td>${fmt(s.values[j], m.format)}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>
  </section>`;
}

/* ---------- the viewer (DOM) ---------- */
function startViewer() {
  const $ = (id) => document.getElementById(id);
  const grid = $('dvGrid'), notice = $('dvNotice'), live = $('dvLive');
  let charts = [];

  const notify = (text) => { notice.textContent = text; };

  /* Draws one chart into its holder and wires the tooltip for pointer and keyboard. */
  function mountChart(holder, block, m) {
    const svg = holder.querySelector('svg'), tip = holder.querySelector('.dv-tip');
    let items = [], active = -1;

    function show(i, announce) {
      holder.querySelectorAll('.is-active').forEach((e) => e.classList.remove('is-active'));
      active = i;
      const it = items[i];
      if (!it) { active = -1; tip.hidden = true; return; }
      holder.querySelectorAll(`[data-i="${i}"]`).forEach((e) => e.classList.add('is-active'));
      tip.innerHTML = `<strong>${esc(it.title)}</strong>` + it.rows.map(([c, l, v]) => `<span class="dv-tip-row"><i${c ? ` style="background:${c}"` : ''}></i><span>${esc(l)}</span><b>${esc(v)}</b></span>`).join('');
      tip.hidden = false;
      const W = holder.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
      tip.style.left = clamp(it.x - tw / 2, 0, Math.max(0, W - tw)) + 'px';
      tip.style.top = (it.y - th - 10 < 0 ? it.y + 14 : it.y - th - 10) + 'px';
      if (announce) live.textContent = `${T(block.title)}. ${it.title}: ${it.rows.map(([, l, v]) => `${l} ${v}`).join(', ')}.`;
    }
    holder._draw = () => {
      const W = holder.clientWidth || 640, H = holder.clientHeight || 190;
      const out = DRAW[block.type](m, W, H);
      items = out.items;
      holder._w = W;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.innerHTML = out.svg;
      show(active, false);
    };
    const fromPointer = (e) => {
      const hit = e.target.closest ? e.target.closest('[data-i]') : null;
      if (hit && holder.contains(hit) && +hit.dataset.i !== active) show(+hit.dataset.i, false);
    };
    holder.addEventListener('pointermove', fromPointer);
    holder.addEventListener('pointerdown', fromPointer);
    holder.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && document.activeElement !== holder) show(-1); });
    holder.addEventListener('focus', () => { if (active < 0 && holder.matches(':focus-visible')) show(0, false); });   // keyboard focus shows the first value
    holder.addEventListener('blur', () => show(-1));
    holder.addEventListener('keydown', (e) => {
      const last = items.length - 1;
      let i;
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = active < 0 ? 0 : Math.min(last, active + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = active < 0 ? last : Math.max(0, active - 1);
      else if (e.key === 'Home') i = 0;
      else if (e.key === 'End') i = last;
      else if (e.key === 'Escape') i = -1;
      else return;
      e.preventDefault();
      show(i, true);
    });
    holder._draw();
  }

  function render() {
    DASHBOARD = DASHBOARDS[state.dash];
    const data = dataset(state.dash), models = [];
    document.title = `${T(DASHBOARD.title)} · Dashboard Viewer`;
    $('dvTitle').textContent = T(DASHBOARD.title);
    $('dvSub').textContent = pt
      ? `${T(DASHBOARD.subtitle)} · Últimos ${state.days} dias, até ${dateLabel(HISTORY_DAYS - 1)}/${new Date(END_DATE).getUTCFullYear()}`
      : `${DASHBOARD.subtitle} · Last ${state.days} days, ending ${dateLabel(HISTORY_DAYS - 1)}, ${new Date(END_DATE).getUTCFullYear()}`;
    grid.innerHTML = DASHBOARD.blocks.map((b, i) => {
      try { return blockHTML(b, i, DASHBOARD, data, state.days, models); }
      catch (err) { return `<section class="dv-block" style="--span:${clamp(Math.round(b.span) || 12, 1, 12)}"><h2>${esc(T(b.title || 'Block'))}</h2><p class="dv-empty">${T('This block could not be drawn. Check its configuration.')}</p></section>`; }
    }).join('');
    charts = Array.from(grid.querySelectorAll('.dv-chart'));
    charts.forEach((h) => mountChart(h, DASHBOARD.blocks[+h.dataset.block], models[+h.dataset.block]));
    $('dvDash').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dash === state.dash)));
    $('dvPeriod').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.days === state.days)));
    $('dvCsv').disabled = !DASHBOARD.blocks.some((b) => b.type === 'table');
    grid.scrollTop = 0;
    notify('');
  }

  function exportCsv() {
    const block = DASHBOARD.blocks.find((b) => b.type === 'table');
    if (!block) return;
    const name = `${state.dash}-${block.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-last-${state.days}-days.csv`;
    try {
      const rows = tableCsvRows(block, tableModel(block, DASHBOARD, dataset(state.dash), state.days));
      const url = URL.createObjectURL(new Blob([CSV_BOM + toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(pt ? `A tabela "${T(block.title)}" foi exportada como ${name}.` : `The table "${block.title}" was exported as ${name}.`);
    } catch (err) {
      notify(T('The CSV file could not be created in this browser.'));
    }
  }

  /* Export PDF is the browser print dialog with the print style sheet. A sandboxed frame can refuse it:
     the call is skipped when the sandbox is readable, and a refusal is detected when no beforeprint event arrives. */
  function exportPdf() {
    let frame = null;
    try { frame = window.frameElement; } catch (err) { frame = null; }
    if (frame && frame.hasAttribute('sandbox') && !/\ballow-modals\b/.test(frame.getAttribute('sandbox'))) { notify(T(PRINT_BLOCKED)); return; }
    let started = false;
    const mark = () => { started = true; };
    notify('');
    window.addEventListener('beforeprint', mark);
    try { window.print(); } catch (err) { /* reported below */ }
    setTimeout(() => { window.removeEventListener('beforeprint', mark); if (!started) notify(T(PRINT_BLOCKED)); }, 600);
  }

  $('dvDash').innerHTML = Object.keys(DASHBOARDS).map((k) => `<button type="button" class="dv-seg-btn" data-dash="${esc(k)}" aria-pressed="false">${esc(T(DASHBOARDS[k].name))}</button>`).join('');
  $('dvPeriod').innerHTML = PERIODS.map((d) => `<button type="button" class="dv-seg-btn" data-days="${d}" aria-pressed="false">${d} ${pt ? 'dias' : 'days'}</button>`).join('');
  const change = (patch) => {
    Object.assign(state, patch);
    render();
    live.textContent = pt ? `${T(DASHBOARD.title)}, últimos ${state.days} dias.` : `${DASHBOARD.title}, last ${state.days} days.`;
  };
  $('dvDash').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.dash !== state.dash) change({ dash: b.dataset.dash }); });
  $('dvPeriod').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && +b.dataset.days !== state.days) change({ days: +b.dataset.days }); });
  $('dvPdf').addEventListener('click', exportPdf);
  $('dvCsv').addEventListener('click', exportCsv);

  /* Charts are drawn at the pixel size of their holder; redraw when the width changes. */
  if (typeof ResizeObserver !== 'undefined') {
    let queued = 0;
    new ResizeObserver(() => {
      if (queued) return;
      queued = requestAnimationFrame(() => { queued = 0; charts.forEach((h) => { if (h.clientWidth && h.clientWidth !== h._w) h._draw(); }); });
    }).observe(grid);
  }

  render();
}

if (typeof document !== 'undefined') startViewer();
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DASHBOARDS, PERIODS, HISTORY_DAYS, CSV_BOM, mulberry32, makeSeries, makeShares, dataset, aggregate, breakdown, niceScale, linear, arcPath, toCsv, fmt, kpiModel, chartModel, tableModel, tableCsvRows, drawLine, drawStacked, drawBars, drawDonut, blockHTML };
}
