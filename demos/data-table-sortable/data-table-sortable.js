'use strict';

/* Sortable Data Table. initDataTable(root) wires one table and returns { setView, setCompact, destroy }. */

/* ---------- Options ---------- */
const ROOT_SELECTOR = '[data-data-table]';
const PAGE_SIZES = [8, 12, 24];
const DEFAULT_PAGE_SIZE = 8;
const DEFAULT_SORT = { key: 'mrr', dir: 'desc' };
const DESC_FIRST = new Set(['mrr', 'seats']);          // columns whose first click sorts high to low
const INITIAL_SELECTION = ['quillmere', 'copperleaf']; // preselected so the bulk bar is visible on load
const SEARCH_DEBOUNCE_MS = 120;
const REFRESH_MS = 900;
const ROW_STAGGER_MS = 35;
const FLIP_MS = 460;
const FLIP_EASE = 'cubic-bezier(.22,1,.36,1)';
const DUE_SOON_DAYS = 30;
const REFERENCE_DATE = '2026-04-15';                   // "today" for renewal countdowns, fixed so the demo never goes stale
const SPARK_W = 100;                                   // sparkline viewBox; the SVG stretches to its CSS size
const SPARK_H = 30;
const SPARK_PAD = 4;
const SPARK_MONTHS = 12;
const SPARK_MIN_RANGE = 0.35;                          // smallest vertical span as a share of the series peak, so flat accounts read flat
const TRIAL_RAMP = [0.3, 0.55, 0.8];                   // share of current MRR in the months before a trial's latest month

/* ---------- Fictional data ---------- */
// Account and owner names go through kxT, so a localized build can show local sample customers.
const OWNERS = [
  { name: 'Inés Duarte', hue: 221 },
  { name: 'Theo Lindqvist', hue: 262 },
  { name: 'Priya Raman', hue: 330 },
  { name: 'Jonah Weller', hue: 168 },
  { name: 'Aiko Mori', hue: 24 },
  { name: 'Rafael Costa', hue: 199 },
];
const PLANS = {
  starter: { label: 'Starter', rank: 1 },
  growth: { label: 'Growth', rank: 2 },
  scale: { label: 'Scale', rank: 3 },
  enterprise: { label: 'Enterprise', rank: 4 },
};
const STATUSES = {
  active: { label: 'Active', rank: 1 },
  trial: { label: 'Trial', rank: 2 },
  risk: { label: 'At risk', rank: 3 },
  churned: { label: 'Churned', rank: 4 },
};
const COLUMN_LABELS = { account: 'Account', owner: 'Owner', status: 'Status', plan: 'Plan', mrr: 'MRR', seats: 'Seats', renewal: 'Renewal' };
const CELL_LABELS = { owner: 'Owner', plan: 'Plan', mrr: 'MRR · 12 months', seats: 'Seats', renewal: 'Renewal' };
const LOGO_TINTS = [
  ['#1D4ED8', '#3B82F6'], ['#6D28D9', '#8B5CF6'], ['#0369A1', '#0EA5E9'], ['#B91C1C', '#EF4444'],
  ['#0F766E', '#14B8A6'], ['#C2410C', '#F97316'], ['#111827', '#4B5563'], ['#BE185D', '#EC4899'],
];
// name, domain, owner index, plan, status, MRR (for churned: MRR twelve months ago), seats, renewal or contract end
const ACCOUNTS = [
  ['Fernhollow Analytics', 'fernhollow.io', 0, 'scale', 'active', 12480, 214, '2026-09-14'],
  ['Kestrel Ridge Outfitters', 'kestrelridge.shop', 1, 'growth', 'active', 3920, 46, '2026-07-02'],
  ['Quillmere Games', 'quillmere.gg', 2, 'enterprise', 'active', 38600, 1240, '2027-01-31'],
  ['Opaline Skincare', 'opaline.co', 3, 'growth', 'risk', 2840, 31, '2026-05-18'],
  ['Tessellate Architects', 'tessellate.studio', 4, 'starter', 'active', 860, 12, '2026-11-05'],
  ['Driftglass Media', 'driftglass.tv', 5, 'scale', 'active', 9150, 162, '2026-08-22'],
  ['Copperleaf Clinics', 'copperleaf.health', 0, 'enterprise', 'active', 27400, 920, '2026-12-01'],
  ['Wrenfield Schools', 'wrenfield.school', 1, 'growth', 'trial', 1680, 54, '2026-04-30'],
  ['Bramblestone Bakery', 'bramblestone.cafe', 2, 'starter', 'churned', 540, 6, '2026-02-11'],
  ['Nimbusk Cloudworks', 'nimbusk.dev', 3, 'scale', 'risk', 7680, 128, '2026-06-09'],
  ['Quillmark Legal', 'quillmark.law', 4, 'growth', 'active', 4410, 38, '2026-10-17'],
  ['Saffronet Foods', 'saffronet.com', 5, 'growth', 'active', 3260, 72, '2027-03-08'],
  ['Aldermoor Hotels', 'aldermoor.travel', 0, 'enterprise', 'risk', 21900, 640, '2026-05-27'],
  ['Glimmerbay Travel', 'glimmerbay.com', 1, 'starter', 'trial', 420, 9, '2026-04-21'],
  ['Thistlecode', 'thistlecode.dev', 2, 'growth', 'active', 2980, 41, '2026-09-03'],
  ['Umberline Fashion', 'umberline.fashion', 3, 'scale', 'active', 10840, 188, '2027-02-14'],
  ['Veridune Energy', 'veridune.energy', 4, 'enterprise', 'active', 45200, 1780, '2027-06-30'],
  ['Larkspur Pediatrics', 'larkspurkids.care', 5, 'starter', 'active', 1120, 18, '2026-08-11'],
  ['Ironbark Fitness', 'ironbark.fit', 0, 'growth', 'churned', 2150, 27, '2026-01-29'],
  ['Mosswater Farms', 'mosswater.farm', 1, 'starter', 'active', 690, 7, '2026-12-19'],
  ['Pellucid Optics', 'pellucid.tech', 2, 'scale', 'trial', 6400, 96, '2026-05-06'],
  ['Rivenhall Insurance', 'rivenhall.com', 3, 'enterprise', 'active', 33750, 1120, '2026-10-30'],
  ['Sundrift Solar', 'sundrift.energy', 4, 'growth', 'active', 4870, 63, '2026-07-25'],
  ['Cobaltine Security', 'cobaltine.io', 5, 'scale', 'risk', 8920, 141, '2026-06-15'],
  ['Emberfold Ceramics', 'emberfold.art', 0, 'starter', 'active', 380, 5, '2026-09-27'],
  ['Hollowpine Cabins', 'hollowpine.rent', 1, 'starter', 'risk', 610, 8, '2026-05-02'],
  ['Juniper Vale Wines', 'junipervale.wine', 2, 'growth', 'active', 2210, 24, '2026-11-12'],
  ['Kiteframe Studio', 'kiteframe.design', 3, 'growth', 'trial', 1950, 22, '2026-04-26'],
  ['Lodemark Freight', 'lodemark.co', 4, 'enterprise', 'active', 24600, 860, '2027-04-04'],
  ['Meridale Credit Union', 'meridale.bank', 5, 'scale', 'active', 13900, 276, '2026-12-08'],
  ['Nettlebrook Vets', 'nettlebrook.vet', 0, 'starter', 'active', 940, 14, '2026-08-30'],
  ['Oxbow Ledger', 'oxbowledger.com', 1, 'growth', 'risk', 3540, 49, '2026-05-23'],
  ['Plumewood Interiors', 'plumewood.design', 2, 'starter', 'churned', 720, 10, '2026-03-02'],
  ['Quintara Biotech', 'quintara.bio', 3, 'enterprise', 'trial', 18200, 420, '2026-05-14'],
  ['Rookery Audio', 'rookery.audio', 4, 'growth', 'active', 2690, 33, '2026-10-06'],
  ['Silverfen Pharmacy', 'silverfen.health', 5, 'scale', 'active', 7240, 118, '2027-01-12'],
  ['Tamberlyn Toys', 'tamberlyn.toys', 0, 'starter', 'active', 510, 6, '2026-07-19'],
  ['Upwell Water Co.', 'upwellwater.co', 1, 'growth', 'active', 3110, 58, '2026-09-21'],
  ['Vantafield Sports', 'vantafield.club', 2, 'scale', 'churned', 6880, 104, '2026-02-24'],
  ['Wickerline Home', 'wickerline.shop', 3, 'growth', 'active', 1840, 26, '2027-02-03'],
  ['Yarrowby Gardens', 'yarrowby.garden', 4, 'starter', 'trial', 300, 4, '2026-04-18'],
  ['Zephyrine Air', 'zephyrine.travel', 5, 'enterprise', 'risk', 19800, 710, '2026-06-28'],
  ['Ashgrove Accounting', 'ashgrove.tax', 0, 'growth', 'active', 2470, 19, '2026-11-26'],
  ['Bellweather Rentals', 'bellweather.rent', 1, 'starter', 'churned', 460, 8, '2026-03-15'],
  ['Cindervale Studios', 'cindervale.film', 2, 'scale', 'active', 11260, 205, '2026-08-04'],
  ['Duskwater Distillery', 'duskwater.bar', 3, 'growth', 'risk', 1590, 17, '2026-06-01'],
  ['Everloom Textiles', 'everloom.co', 4, 'growth', 'trial', 2320, 36, '2026-05-10'],
  ['Foxmere Publishing', 'foxmere.press', 5, 'scale', 'active', 8460, 137, '2026-10-14'],
];

/* ---------- Locale and text ---------- */
const translate = typeof window.kxT === 'function' ? window.kxT : s => s;
const LOCALE = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const moneyCompact = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
const integer = new Intl.NumberFormat(LOCALE);
const dateFmt = new Intl.DateTimeFormat(LOCALE, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const collator = new Intl.Collator(LOCALE, { sensitivity: 'base' });
const REFERENCE_MS = Date.parse(REFERENCE_DATE);
const OWNER_NAMES = OWNERS.map(o => translate(o.name));

// Translates a template first, then fills {placeholders}, so pt.js keys keep the English template.
function t(key, vars) {
  let s = translate(key);
  if (vars) for (const k of Object.keys(vars)) s = s.split(`{${k}}`).join(vars[k]);
  return s;
}
function plural(n, one, other) {
  return n === 1 ? t(one) : t(other, { n: integer.format(n) });
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const round1 = n => Math.round(n * 10) / 10;
const initials = name => {
  const words = name.replace(/[^\p{L}\s]/gu, '').split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)).toUpperCase();
};

/* ---------- Series ---------- */
function seededRandom(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let s = h >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function makeSeries(status, mrr, rand) {
  const n = SPARK_MONTHS;
  // A gentle seasonal wave plus a little jitter, so months vary without turning the line into noise.
  const phase = rand() * Math.PI * 2;
  const amp = 0.012 + rand() * 0.018;
  const wobble = i => Math.sin(i * 0.95 + phase) * amp + (rand() - 0.5) * 0.012;
  if (status === 'trial') {
    const firstPaid = n - TRIAL_RAMP.length - 1;
    return Array.from({ length: n }, (_, i) => (i < firstPaid ? 0 : i === n - 1 ? mrr : Math.round(mrr * TRIAL_RAMP[i - firstPaid])));
  }
  if (status === 'churned') {
    const lastPaid = 8 + Math.floor(rand() * 2);
    return Array.from({ length: n }, (_, i) => (i > lastPaid ? 0 : Math.round(mrr * (1 - 0.5 * (i / lastPaid) ** 2) * (1 + wobble(i)))));
  }
  const change = status === 'risk' ? -(0.14 + rand() * 0.3) : rand() < 0.15 ? -(0.03 + rand() * 0.07) : 0.08 + rand() * 0.6;
  const start = mrr / (1 + change);
  return Array.from({ length: n }, (_, i) => {
    if (i === n - 1) return mrr;
    const p = i / (n - 1);
    const shape = status === 'risk' ? p * p : p * p * (3 - 2 * p); // risk accelerates downwards, growth eases in and out
    return Math.round((start + (mrr - start) * shape) * (1 + wobble(i)));
  });
}

function buildAccounts() {
  return ACCOUNTS.map(([sourceName, domain, owner, plan, status, mrr, seats, renewal], i) => {
    const id = domain.split('.')[0];
    const name = translate(sourceName);
    const series = makeSeries(status, mrr, seededRandom(id));
    const first = series.find(v => v > 0) || 0;
    const last = series[series.length - 1];
    return {
      id, name, domain, owner, plan, status, seats, renewal, series, first,
      mrr: last,
      change: first ? (last - first) / first : 0,
      tint: i % LOGO_TINTS.length,
      initials: initials(name),
      search: fold(`${name} ${sourceName} ${domain} ${OWNER_NAMES[owner]}`),
    };
  });
}

const SORTERS = {
  account: (a, b) => collator.compare(a.name, b.name),
  owner: (a, b) => collator.compare(OWNER_NAMES[a.owner], OWNER_NAMES[b.owner]),
  status: (a, b) => STATUSES[a.status].rank - STATUSES[b.status].rank,
  plan: (a, b) => PLANS[a.plan].rank - PLANS[b.plan].rank,
  mrr: (a, b) => a.mrr - b.mrr,
  seats: (a, b) => a.seats - b.seats,
  renewal: (a, b) => (a.renewal < b.renewal ? -1 : a.renewal > b.renewal ? 1 : 0),
};
function comparator({ key, dir }) {
  const by = SORTERS[key];
  const sign = dir === 'asc' ? 1 : -1;
  return (a, b) => by(a, b) * sign || collator.compare(a.name, b.name);
}

/* ---------- Markup builders ---------- */
function sparkSVG(a) {
  const v = a.series;
  const max = Math.max(...v);
  const min = Math.min(...v);
  // A floor on the span keeps a 1% change from filling the chart; the line is centered inside that span.
  const range = Math.max(max - min, max * SPARK_MIN_RANGE) || 1;
  const lo = (max + min) / 2 - range / 2;
  const pts = v.map((y, i) => [
    round1(SPARK_PAD + (i * (SPARK_W - SPARK_PAD * 2)) / (v.length - 1)),
    round1(SPARK_H - SPARK_PAD - ((y - lo) / range) * (SPARK_H - SPARK_PAD * 2)),
  ]);
  // Horizontal-tangent cubic segments: smooth, and never overshoot the data.
  let line = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const mx = round1((x0 + x1) / 2);
    line += ` C${mx} ${y0} ${mx} ${y1} ${x1} ${y1}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  const area = `${line} L${lx} ${SPARK_H} L${pts[0][0]} ${SPARK_H} Z`;
  const dir = a.change >= 0 ? 'up' : 'down';
  const label = t('12-month MRR trend: {start} to {end}', { start: money.format(a.first), end: money.format(a.mrr) });
  return `<svg class="spark is-${dir}" viewBox="0 0 ${SPARK_W} ${SPARK_H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">`
    + `<path class="spark-area" d="${area}" fill="url(#dt-spark-${dir})"/>`
    + `<path class="spark-line" d="${line}"/>`
    + `<path class="spark-halo" d="M${lx} ${ly}h0"/><path class="spark-dot" d="M${lx} ${ly}h0"/></svg>`;
}

function planBars(rank) {
  let bars = '';
  for (let i = 0; i < 4; i++) {
    const h = round1(4 + i * 2.6);
    bars += `<rect x="${round1(i * 3.6)}" y="${round1(12 - h)}" width="2.4" height="${h}" rx="1"${i < rank ? ' class="on"' : ''}/>`;
  }
  return `<svg class="plan-bars" viewBox="0 0 14 12" aria-hidden="true">${bars}</svg>`;
}

function renewalNote(a) {
  if (a.status === 'churned') return `<span class="note">${esc(t('Ended'))}</span>`;
  const days = Math.round((Date.parse(a.renewal) - REFERENCE_MS) / 86400000);
  if (days < 0 || days > DUE_SOON_DAYS) return '';
  const text = days === 1 ? t('In 1 day') : t('In {n} days', { n: integer.format(days) });
  return `<span class="note note--soon">${esc(text)}</span>`;
}

function skeletonHTML(count) {
  const bar = (w, extra = '') => `<span class="sk${extra}" style="width:${w}"></span>`;
  let html = '';
  for (let i = 0; i < count; i++) {
    html += '<tr role="row" class="is-skeleton" aria-hidden="true">'
      + `<td role="cell" class="c-select">${bar('18px', ' sk-box')}</td>`
      + `<td role="cell" class="c-account"><div class="acct"><span class="sk sk-logo"></span><span class="acct-text" style="flex:1">${bar(`${55 + ((i * 17) % 35)}%`)}${bar('40%', ' sk-sm')}</span></div></td>`
      + `<td role="cell" class="c-owner">${bar('70%')}</td>`
      + `<td role="cell" class="c-status">${bar('72px', ' sk-pill')}</td>`
      + `<td role="cell" class="c-plan">${bar('60%')}</td>`
      + `<td role="cell" class="c-mrr num">${bar('', ' sk-spark')}</td>`
      + `<td role="cell" class="c-seats num">${bar('36px')}</td>`
      + `<td role="cell" class="c-renewal">${bar('80%')}</td>`
      + '</tr>';
  }
  return html;
}

/* ---------- Component ---------- */
function initDataTable(root) {
  const q = sel => root.querySelector(`[data-dt="${sel}"]`);
  const el = {
    table: root.querySelector('.dt-table'),
    tbody: root.querySelector('.dt-table tbody'),
    heads: [...root.querySelectorAll('th[data-key]')],
    all: q('all'),
    search: root.querySelector('#dt-q'),
    searchWrap: root.querySelector('.dt-search'),
    clear: q('clear'),
    filters: root.querySelector('.dt-filters'),
    chips: [...root.querySelectorAll('[data-status]')],
    counts: Object.fromEntries([...root.querySelectorAll('[data-count]')].map(n => [n.dataset.count, n])),
    sortKey: q('sort-key'),
    sortDir: q('sort-dir'),
    count: q('count'), mrr: q('mrr'), risk: q('risk'), refresh: q('refresh'),
    empty: q('empty'), noResults: q('noresults'), noResultsText: q('noresults-text'),
    bulk: q('bulk'), bulkSelect: q('bulk-select'), bulkUndo: q('bulk-undo'), bulkCount: q('bulk-count'), undoText: q('undo-text'),
    selectAll: root.querySelector('[data-action="select-all"]'),
    range: q('range'), size: q('size'), pages: q('pages'), pageStatus: q('page-status'),
    pager: root.querySelector('.dt-pager'),
    prev: root.querySelector('[data-page="prev"]'),
    next: root.querySelector('[data-page="next"]'),
    live: q('live'),
  };

  const state = {
    data: buildAccounts(),
    view: 'live',             // 'live' | 'loading' | 'empty'
    query: '',
    status: 'all',
    sort: { ...DEFAULT_SORT },
    page: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    selected: new Set(INITIAL_SELECTION),
    anchor: null,             // last toggled row, for shift-click ranges
    undo: null,               // { items: [{ account, index }] } after an archive
    flash: new Set(),         // rows to highlight once after a status change
  };
  let current = null;
  let refreshTimer = 0;
  let searchTimer = 0;
  let liveTimer = 0;

  const controller = new AbortController();
  const on = (target, type, fn) => target.addEventListener(type, fn, { signal: controller.signal });
  const motionOK = () => !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  root.style.setProperty('--dt-stagger', `${ROW_STAGGER_MS}ms`);
  el.size.innerHTML = PAGE_SIZES.map(n => `<option value="${n}">${n}</option>`).join('');
  el.size.value = String(state.pageSize);

  function rowHTML(a, i) {
    const sorted = key => (key === state.sort.key ? ' is-sorted' : '');
    const selected = state.selected.has(a.id);
    const ownerName = OWNER_NAMES[a.owner];
    const [c1, c2] = LOGO_TINTS[a.tint];
    const classes = [selected && 'is-selected', state.flash.has(a.id) && 'is-updated'].filter(Boolean).join(' ');
    return `<tr role="row" data-id="${a.id}"${classes ? ` class="${classes}"` : ''} style="--i:${i}">`
      + `<td role="cell" class="c-select"><input type="checkbox" class="dt-check" aria-label="${esc(t('Select {name}', { name: a.name }))}"${selected ? ' checked' : ''}></td>`
      + `<td role="cell" class="c-account${sorted('account')}"><div class="acct"><span class="logo" style="--a:${c1};--b:${c2}" aria-hidden="true">${esc(a.initials)}</span><span class="acct-text"><span class="acct-name" title="${esc(a.name)}">${esc(a.name)}</span><span class="acct-domain">${esc(a.domain)}</span></span></div></td>`
      + `<td role="cell" class="c-owner${sorted('owner')}" data-label="${esc(translate(CELL_LABELS.owner))}"><span class="owner"><span class="avatar" style="--h:${OWNERS[a.owner].hue}" aria-hidden="true">${esc(initials(ownerName))}</span><span>${esc(ownerName)}</span></span></td>`
      + `<td role="cell" class="c-status${sorted('status')}"><span class="pill pill--${a.status}">${esc(translate(STATUSES[a.status].label))}</span></td>`
      + `<td role="cell" class="c-plan${sorted('plan')}" data-label="${esc(translate(CELL_LABELS.plan))}"><span class="plan">${planBars(PLANS[a.plan].rank)}${esc(translate(PLANS[a.plan].label))}</span></td>`
      + `<td role="cell" class="c-mrr num${sorted('mrr')}" data-label="${esc(translate(CELL_LABELS.mrr))}"><div class="mrr">${sparkSVG(a)}<span class="mrr-num"><span class="mrr-val">${esc(money.format(a.mrr))}</span><span class="delta ${a.change >= 0 ? 'is-up' : 'is-down'}">${esc(percent.format(a.change))}</span></span></div></td>`
      + `<td role="cell" class="c-seats num${sorted('seats')}" data-label="${esc(translate(CELL_LABELS.seats))}">${esc(integer.format(a.seats))}</td>`
      + `<td role="cell" class="c-renewal${sorted('renewal')}" data-label="${esc(translate(CELL_LABELS.renewal))}"><span class="date">${esc(dateFmt.format(Date.parse(a.renewal)))}</span>${renewalNote(a)}</td>`
      + '</tr>';
  }

  function derive() {
    const data = state.view === 'empty' ? [] : state.data;
    const needle = fold(state.query.trim());
    const matches = needle ? data.filter(a => a.search.includes(needle)) : data;
    const counts = { all: matches.length, active: 0, trial: 0, risk: 0, churned: 0 };
    for (const a of matches) counts[a.status]++;
    const filtered = state.status === 'all' ? matches.slice() : matches.filter(a => a.status === state.status);
    filtered.sort(comparator(state.sort));
    const pages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    state.page = Math.min(Math.max(1, state.page), pages);
    const start = (state.page - 1) * state.pageSize;
    return { data, counts, filtered, pages, start, rows: filtered.slice(start, start + state.pageSize) };
  }

  /* mode: 'none' | 'flip' (rows glide to new places) | 'redraw' (sparklines redraw) | 'sort' (both) */
  function render(mode = 'none') {
    current = derive();
    const loading = state.view === 'loading';
    renderSummary();
    renderFilters();
    renderHeader(loading);
    renderFooter(loading);
    el.table.setAttribute('aria-busy', String(loading));
    root.classList.toggle('is-loading', loading);
    el.refresh.setAttribute('aria-disabled', String(loading));

    if (loading) {
      el.tbody.classList.remove('is-redraw');
      el.tbody.innerHTML = skeletonHTML(state.pageSize);
      el.empty.hidden = true;
      el.noResults.hidden = true;
      syncSelection();
      return;
    }

    const animate = mode !== 'none' && motionOK();
    const before = animate && (mode === 'flip' || mode === 'sort') ? rowPositions() : null;
    el.tbody.classList.toggle('is-redraw', animate && (mode === 'redraw' || mode === 'sort'));
    el.tbody.innerHTML = current.rows.map(rowHTML).join('');
    state.flash.clear();
    if (before) flip(before);

    el.empty.hidden = current.data.length > 0;
    el.noResults.hidden = !(current.data.length > 0 && current.filtered.length === 0);
    if (!el.noResults.hidden) {
      const query = state.query.trim();
      el.noResultsText.textContent = query
        ? t('Nothing matches “{q}”. Check the spelling or clear the filters.', { q: query })
        : t('No accounts have this status right now.');
    }
    syncSelection();
  }

  function rowPositions() {
    const map = new Map();
    for (const row of el.tbody.rows) if (row.dataset.id) map.set(row.dataset.id, row.getBoundingClientRect().top);
    return map;
  }

  // FLIP: rows that stay glide from their old place, rows that arrive fade up in sequence.
  function flip(before) {
    let entering = 0;
    for (const row of el.tbody.rows) {
      if (typeof row.animate !== 'function') return;
      const top = before.get(row.dataset.id);
      if (top === undefined) {
        row.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }],
          { duration: FLIP_MS, delay: entering++ * ROW_STAGGER_MS, easing: FLIP_EASE, fill: 'backwards' });
        continue;
      }
      const dy = top - row.getBoundingClientRect().top;
      if (Math.abs(dy) > 0.5) row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: FLIP_MS, easing: FLIP_EASE });
    }
  }

  function renderSummary() {
    const data = current.data;
    let total = 0;
    let risk = 0;
    for (const a of data) {
      total += a.mrr;
      if (a.status === 'risk') risk += a.mrr;
    }
    el.count.textContent = plural(data.length, '1 account', '{n} accounts');
    el.mrr.textContent = moneyCompact.format(total);
    el.risk.textContent = moneyCompact.format(risk);
  }

  function renderFilters() {
    for (const chip of el.chips) chip.setAttribute('aria-pressed', String(chip.dataset.status === state.status));
    for (const [key, node] of Object.entries(el.counts)) node.textContent = integer.format(current.counts[key]);
    syncFilterEdges();
  }

  // Marks which edges of the status chip row are clipped, so CSS can fade them as a scroll hint.
  function syncFilterEdges() {
    const f = el.filters;
    const max = f.scrollWidth - f.clientWidth;
    const x = Math.abs(f.scrollLeft);
    f.classList.toggle('is-clip-start', max > 1 && x > 1);
    f.classList.toggle('is-clip-end', max > 1 && x < max - 1);
  }

  function renderHeader(loading) {
    for (const th of el.heads) {
      const button = th.querySelector('.dt-sort');
      if (th.dataset.key === state.sort.key) th.setAttribute('aria-sort', state.sort.dir === 'asc' ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
      if (loading) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    }
    el.sortKey.value = state.sort.key;
    el.sortDir.dataset.dir = state.sort.dir;
    el.all.disabled = state.view !== 'live' || current.rows.length === 0;
  }

  function pageList(page, pages) {
    if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
    const list = [1];
    const lo = Math.max(2, page - 1);
    const hi = Math.min(pages - 1, page + 1);
    if (lo > 2) list.push('gap');
    for (let i = lo; i <= hi; i++) list.push(i);
    if (hi < pages - 1) list.push('gap');
    list.push(pages);
    return list;
  }

  function renderFooter(loading) {
    const { filtered, rows, start, pages } = current;
    if (loading) el.range.textContent = t('Loading accounts…');
    else if (!filtered.length) el.range.textContent = t('No accounts to show');
    else el.range.textContent = t('Showing {from}–{to} of {total}', {
      from: integer.format(start + 1), to: integer.format(start + rows.length), total: integer.format(filtered.length),
    });
    const idle = loading || !filtered.length;
    el.pages.innerHTML = pageList(state.page, pages).map(p => (p === 'gap'
      ? '<span class="dt-gap" aria-hidden="true">…</span>'
      : `<button type="button" class="dt-page" data-page="${p}" aria-label="${esc(t('Page {n}', { n: p }))}"${p === state.page ? ' aria-current="page"' : ''}${idle ? ' disabled' : ''}>${p}</button>`)).join('');
    el.pageStatus.textContent = t('Page {n} of {total}', { n: state.page, total: pages });
    el.prev.disabled = idle || state.page <= 1;
    el.next.disabled = idle || state.page >= pages;
  }

  function syncSelection() {
    const live = state.view === 'live';
    let onPage = 0;
    for (const row of el.tbody.rows) {
      if (!row.dataset.id) continue;
      const selected = state.selected.has(row.dataset.id);
      row.classList.toggle('is-selected', selected);
      const box = row.querySelector('.dt-check');
      if (box) box.checked = selected;
      if (selected) onPage++;
    }
    const pageCount = live ? current.rows.length : 0;
    el.all.checked = pageCount > 0 && onPage === pageCount;
    el.all.indeterminate = onPage > 0 && onPage < pageCount;

    const count = state.selected.size;
    const showUndo = live && Boolean(state.undo) && count === 0;
    const open = live && (count > 0 || showUndo);
    const hadFocus = el.bulk.contains(document.activeElement);
    el.bulk.classList.toggle('is-open', open);
    el.bulkSelect.hidden = showUndo;
    el.bulkUndo.hidden = !showUndo;
    if (count) el.bulkCount.textContent = plural(count, '1 account selected', '{n} accounts selected');
    const unselectedMatches = current.filtered.reduce((n, a) => n + (state.selected.has(a.id) ? 0 : 1), 0);
    el.selectAll.hidden = !(live && pageCount > 0 && onPage === pageCount && unselectedMatches > 0);
    if (!el.selectAll.hidden) el.selectAll.textContent = t('Select all {n} matching', { n: integer.format(current.filtered.length) });
    if (showUndo) el.undoText.textContent = plural(state.undo.items.length, 'Archived 1 account', 'Archived {n} accounts');
    if (hadFocus && !open) focusTable();
  }

  function focusTable() {
    (el.tbody.querySelector('.dt-check') || el.search).focus();
  }

  function announce(message) {
    clearTimeout(liveTimer);
    el.live.textContent = '';
    liveTimer = setTimeout(() => { el.live.textContent = message; }, 60);
  }

  function announceResults() {
    const n = current.filtered.length;
    announce(n ? plural(n, '1 account matches', '{n} accounts match') : t('No accounts match'));
  }

  function keepTableInView() {
    const top = root.getBoundingClientRect().top;
    if (top < 0) window.scrollTo({ top: window.scrollY + top - 16, behavior: motionOK() ? 'smooth' : 'auto' });
  }

  /* ---------- Actions ---------- */
  function setSort(key, dir) {
    state.sort = { key, dir };
    state.page = 1;
    render('sort');
    announce(t('Sorted by {column}, {direction}', {
      column: translate(COLUMN_LABELS[key]),
      direction: translate(dir === 'asc' ? 'ascending' : 'descending'),
    }));
  }

  function toggleRow(id, checked, range) {
    const ids = current.rows.map(a => a.id);
    const to = ids.indexOf(id);
    const from = ids.indexOf(state.anchor);
    if (range && from > -1 && to > -1) {
      const [lo, hi] = from < to ? [from, to] : [to, from];
      for (let i = lo; i <= hi; i++) checked ? state.selected.add(ids[i]) : state.selected.delete(ids[i]);
    } else {
      checked ? state.selected.add(id) : state.selected.delete(id);
    }
    state.anchor = id;
    state.undo = null;
    syncSelection();
  }

  function clearSelection() {
    state.selected.clear();
    state.anchor = null;
    syncSelection();
    announce(t('Selection cleared'));
  }

  function applyStatus(status) {
    const n = state.selected.size;
    for (const a of state.data) {
      if (!state.selected.has(a.id)) continue;
      a.status = status;
      state.flash.add(a.id);
    }
    render('flip');
    announce(status === 'active'
      ? plural(n, 'Marked 1 account active', 'Marked {n} accounts active')
      : plural(n, 'Flagged 1 account at risk', 'Flagged {n} accounts at risk'));
  }

  function archive() {
    const items = [];
    state.data.forEach((account, index) => { if (state.selected.has(account.id)) items.push({ account, index }); });
    if (!items.length) return;
    state.data = state.data.filter(a => !state.selected.has(a.id));
    state.selected.clear();
    state.anchor = null;
    state.undo = { items };
    render('flip');
    announce(plural(items.length, 'Archived 1 account', 'Archived {n} accounts'));
    root.querySelector('[data-action="undo"]').focus();
  }

  function undoArchive() {
    if (!state.undo) return;
    const { items } = state.undo;
    for (const { account, index } of items) {   // ascending original indices restore the original order
      state.data.splice(index, 0, account);
      state.selected.add(account.id);
    }
    state.undo = null;
    render('flip');
    announce(plural(items.length, 'Restored 1 account', 'Restored {n} accounts'));
    root.querySelector('[data-action="active"]').focus();
  }

  function resetFilters() {
    clearTimeout(searchTimer);
    el.search.value = '';
    el.searchWrap.classList.remove('has-value');
    el.clear.hidden = true;
    state.query = '';
    state.status = 'all';
    state.page = 1;
    render('flip');
    announceResults();
  }

  function refresh() {
    if (state.view === 'loading') return;
    clearTimeout(refreshTimer);
    state.view = 'loading';
    render();
    announce(t('Loading accounts…'));
    refreshTimer = setTimeout(() => {
      state.view = 'live';
      render('redraw');
      announce(t('Accounts refreshed'));
    }, REFRESH_MS);
  }

  function setView(view) {
    clearTimeout(refreshTimer);
    state.view = view;
    if (view === 'live' && !state.data.length) state.data = buildAccounts();
    render(view === 'live' ? 'redraw' : 'none');
    if (view === 'loading') announce(t('Loading accounts…'));
    root.dispatchEvent(new CustomEvent('dt:viewchange', { detail: { view } }));
  }

  function setCompact(compact) {
    root.classList.toggle('is-compact', Boolean(compact));
  }

  /* ---------- Events ---------- */
  on(el.table.tHead, 'click', e => {
    const button = e.target.closest('.dt-sort');
    if (!button || button.getAttribute('aria-disabled') === 'true') return;
    const key = button.closest('th').dataset.key;
    const dir = key === state.sort.key
      ? (state.sort.dir === 'asc' ? 'desc' : 'asc')
      : (DESC_FIRST.has(key) ? 'desc' : 'asc');
    setSort(key, dir);
  });
  on(el.sortKey, 'change', () => setSort(el.sortKey.value, DESC_FIRST.has(el.sortKey.value) ? 'desc' : 'asc'));
  on(el.sortDir, 'click', () => setSort(state.sort.key, state.sort.dir === 'asc' ? 'desc' : 'asc'));

  on(el.all, 'change', () => {
    const ids = current.rows.map(a => a.id);
    const allSelected = ids.every(id => state.selected.has(id));
    for (const id of ids) allSelected ? state.selected.delete(id) : state.selected.add(id);
    state.undo = null;
    syncSelection();
  });

  on(el.tbody, 'mousedown', e => { if (e.shiftKey) e.preventDefault(); }); // no text selection on shift-click ranges
  on(el.tbody, 'click', e => {
    const row = e.target.closest('tr[data-id]');
    if (!row) return;
    const box = e.target.closest('.dt-check');
    if (box) { toggleRow(row.dataset.id, box.checked, e.shiftKey); return; }
    if (e.target.closest('a, button, input, select, label')) return;
    if (String(window.getSelection ? window.getSelection() : '').length) return; // the user is copying text
    toggleRow(row.dataset.id, !state.selected.has(row.dataset.id), e.shiftKey);
  });

  on(el.search, 'input', () => {
    const hasValue = el.search.value.length > 0;
    el.searchWrap.classList.toggle('has-value', hasValue);
    el.clear.hidden = !hasValue;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = el.search.value;
      state.page = 1;
      render('flip');
      announceResults();
    }, SEARCH_DEBOUNCE_MS);
  });
  on(el.search, 'keydown', e => {
    if (e.key !== 'Escape' || !el.search.value) return;
    e.preventDefault();
    e.stopPropagation();
    el.clear.click();
  });
  on(el.clear, 'click', () => {
    clearTimeout(searchTimer);
    el.search.value = '';
    el.searchWrap.classList.remove('has-value');
    el.clear.hidden = true;
    state.query = '';
    state.page = 1;
    render('flip');
    announceResults();
    el.search.focus();
  });

  for (const chip of el.chips) on(chip, 'click', () => {
    if (state.status === chip.dataset.status) return;
    state.status = chip.dataset.status;
    state.page = 1;
    render('flip');
    announceResults();
  });
  on(el.filters, 'scroll', syncFilterEdges);
  const filterObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(syncFilterEdges) : null;
  if (filterObserver) filterObserver.observe(el.filters);
  else on(window, 'resize', syncFilterEdges);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncFilterEdges); // chip widths change when Geist arrives

  on(el.pager, 'click', e => {
    const button = e.target.closest('[data-page]');
    if (!button || button.disabled) return;
    const value = button.dataset.page;
    const target = value === 'prev' ? state.page - 1 : value === 'next' ? state.page + 1 : Number(value);
    if (target === state.page) return;
    const keepFocus = !button.classList.contains('dt-page--nav');
    state.page = target;
    render('redraw');
    if (keepFocus || button.disabled) {
      const currentButton = el.pages.querySelector('[aria-current="page"]');
      (currentButton && currentButton.offsetParent ? currentButton : (el.prev.disabled ? el.next : el.prev)).focus();
    }
    keepTableInView();
    announce(t('Page {n} of {total}', { n: state.page, total: current.pages }));
  });
  on(el.size, 'change', () => {
    const size = Number(el.size.value);
    if (!PAGE_SIZES.includes(size)) return;
    state.pageSize = size;
    state.page = 1;
    render('redraw');
  });

  on(el.bulk, 'click', e => {
    const button = e.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'active' || action === 'risk') applyStatus(action);
    else if (action === 'archive') archive();
    else if (action === 'undo') undoArchive();
    else if (action === 'clear') clearSelection();
    else if (action === 'dismiss') { state.undo = null; syncSelection(); }
    else if (action === 'select-all') {
      for (const a of current.filtered) state.selected.add(a.id);
      syncSelection();
      announce(plural(state.selected.size, '1 account selected', '{n} accounts selected'));
      root.querySelector('[data-action="active"]').focus();
    }
  });

  on(el.refresh, 'click', refresh);
  on(q('reset'), 'click', () => { resetFilters(); el.search.focus(); });
  on(q('load-sample'), 'click', () => { setView('live'); focusTable(); });

  on(root, 'keydown', e => {
    if (e.key === 'Escape' && state.selected.size && e.target !== el.search) clearSelection();
  });
  // "/" jumps to the search field unless the user is typing somewhere.
  on(document, 'keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    if (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    e.preventDefault();
    el.search.focus();
  });

  render();
  // Transitions are enabled after the first frame so the preselected state is painted without animating in.
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('is-ready')));

  return {
    setView,
    setCompact,
    destroy() {
      controller.abort();
      if (filterObserver) filterObserver.disconnect();
      clearTimeout(refreshTimer);
      clearTimeout(searchTimer);
      clearTimeout(liveTimer);
    },
  };
}

/* ---------- Demo stage wiring ---------- */
const tableRoot = document.querySelector(ROOT_SELECTOR);
if (tableRoot) {
  const table = initDataTable(tableRoot);
  const viewButtons = [...document.querySelectorAll('[data-view]')];
  const density = document.querySelector('[data-density]');

  for (const button of viewButtons) button.addEventListener('click', () => table.setView(button.dataset.view));
  tableRoot.addEventListener('dt:viewchange', e => {
    for (const button of viewButtons) button.setAttribute('aria-pressed', String(button.dataset.view === e.detail.view));
  });
  if (density) density.addEventListener('click', () => {
    const compact = density.getAttribute('aria-checked') !== 'true';
    density.setAttribute('aria-checked', String(compact));
    table.setCompact(compact);
  });
}
