/* Route World Map — plain JavaScript, SVG, no map library, no network.
   Replace DATA with what your API returns. Everything below reads from it.
   Country outlines come from world-countries.js (window.KX_WORLD), loaded before this file. */
const DATA = {
  unit: 'containers',
  cities: {
    LIS: { name: 'Lisbon', lon: -9.14, lat: 38.72 },
    SIN: { name: 'Singapore', lon: 103.82, lat: 1.35 },
    OTT: { name: 'Ottawa', lon: -75.7, lat: 45.42 },
    MEX: { name: 'Mexico City', lon: -99.13, lat: 19.43 },
    BSB: { name: 'Brasília', lon: -47.88, lat: -15.79 },
    NBO: { name: 'Nairobi', lon: 36.82, lat: -1.29 },
    PRY: { name: 'Pretoria', lon: 28.19, lat: -25.75 },
    DEL: { name: 'New Delhi', lon: 77.21, lat: 28.61 },
    TYO: { name: 'Tokyo', lon: 139.69, lat: 35.69 },
    CBR: { name: 'Canberra', lon: 149.13, lat: -35.28 }
  },
  /* status is 'on-time' or 'delayed' (keys of STATUS). */
  routes: [
    { id: 'R-101', from: 'LIS', to: 'OTT', volume: 1840, status: 'on-time' },
    { id: 'R-102', from: 'LIS', to: 'MEX', volume: 1260, status: 'delayed' },
    { id: 'R-103', from: 'LIS', to: 'BSB', volume: 2310, status: 'on-time' },
    { id: 'R-104', from: 'LIS', to: 'NBO', volume: 940, status: 'on-time' },
    { id: 'R-105', from: 'LIS', to: 'PRY', volume: 720, status: 'delayed' },
    { id: 'R-106', from: 'LIS', to: 'DEL', volume: 1580, status: 'on-time' },
    { id: 'R-107', from: 'SIN', to: 'TYO', volume: 2760, status: 'on-time' },
    { id: 'R-108', from: 'SIN', to: 'CBR', volume: 1130, status: 'on-time' },
    { id: 'R-109', from: 'SIN', to: 'DEL', volume: 1990, status: 'delayed' },
    { id: 'R-110', from: 'SIN', to: 'NBO', volume: 860, status: 'on-time' },
    { id: 'R-111', from: 'SIN', to: 'LIS', volume: 2450, status: 'on-time' },
    { id: 'R-112', from: 'MEX', to: 'BSB', volume: 610, status: 'delayed' }
  ]
};

const STATUS = { 'on-time': 'On time', delayed: 'Delayed' };

/* Map geometry, in SVG units. The projection is equirectangular with a standard parallel
   near 35 degrees: width / height = 2 * cos(35 deg), which keeps mid-latitude shapes natural.
   cropTop and cropHeight cut the empty polar bands; they are coupled with the
   aspect-ratio in the stacked layout of route-world-map.css (1000 / 482). */
const MAP = {
  width: 1000,
  height: 610,
  cropTop: 20,
  cropHeight: 482,
  arcLift: 0.24,   // how far an arc rises, as a share of the distance between its ends
  barMax: 44,      // height of the tallest volume bar
  graticule: 30    // degrees between grid lines
};

/* Longitude and latitude in degrees to [x, y]: (0, 0) is the center, (-180, 90) the top-left corner. */
function project(lon, lat) {
  return [(lon + 180) / 360 * MAP.width, (90 - lat) / 180 * MAP.height];
}

/* Quadratic curve between two projected points, bowed upward. An approximation, not a true great circle. */
function arcPath(a, b) {
  const dist = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const cx = (a[0] + b[0]) / 2;
  const cy = (a[1] + b[1]) / 2 - dist * MAP.arcLift;
  return 'M' + n1(a[0]) + ' ' + n1(a[1]) + 'Q' + n1(cx) + ' ' + n1(cy) + ' ' + n1(b[0]) + ' ' + n1(b[1]);
}

function n1(v) { return Math.round(v * 10) / 10; }

/* Sum of the volume arriving at each city, for the bars. */
function inbound(routes) {
  const sum = {};
  routes.forEach((r) => { sum[r.to] = (sum[r.to] || 0) + r.volume; });
  return sum;
}

if (typeof module !== 'undefined') module.exports = { project, arcPath, inbound, MAP };
if (typeof document !== 'undefined') init();

function init() {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  /* Storefront translation: kxT and KX_LANG come from ../i18n.js. Without them everything stays in English. */
  const T = window.kxT || ((s) => s);
  const PT = window.KX_LANG === 'pt';
  DATA.unit = T(DATA.unit);
  Object.values(DATA.cities).forEach((c) => { c.name = T(c.name); });
  Object.keys(STATUS).forEach((k) => { STATUS[k] = T(STATUS[k]); });
  const fmt = (n) => n.toLocaleString(PT ? 'pt-BR' : 'en-US');
  const svgEl = (name, attrs, parent) => {
    const node = document.createElementNS(SVG_NS, name);
    Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
    if (parent) parent.appendChild(node);
    return node;
  };

  const app = $('app');
  const map = $('map');
  const list = $('list');
  const detail = $('detail');
  const routeNodes = {};   // id -> { group, row }
  const pinNodes = {};     // city code -> { pin, inner, bar }
  const maxInbound = Math.max(1, ...Object.values(inbound(DATA.routes)));
  let filter = 'all';
  let hoverId = null;
  let pinnedId = null;

  const city = (code) => DATA.cities[code];
  const point = (code) => project(city(code).lon, city(code).lat);
  const shown = (r) => filter === 'all' || r.status === filter;

  map.setAttribute('viewBox', '0 ' + MAP.cropTop + ' ' + MAP.width + ' ' + MAP.cropHeight);
  drawGraticule();
  drawLand();
  drawStats();
  DATA.routes.forEach(drawRoute);
  Object.keys(DATA.cities).forEach(drawPin);
  applyFilter();
  watchSize();
  watchVisibility();

  $('filter').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-filter]');
    if (!btn) return;
    filter = btn.dataset.filter;
    applyFilter();
  });

  function drawGraticule() {
    let d = '';
    for (let lon = -180 + MAP.graticule; lon < 180; lon += MAP.graticule) {
      const x = n1(project(lon, 0)[0]);
      d += 'M' + x + ' 0V' + MAP.height;
    }
    for (let lat = -90 + MAP.graticule; lat < 90; lat += MAP.graticule) {
      const y = n1(project(0, lat)[1]);
      d += 'M0 ' + y + 'H' + MAP.width;
    }
    $('graticule').setAttribute('d', d);
  }

  /* All countries in one path: every ring becomes a closed subpath. */
  function drawLand() {
    const world = window.KX_WORLD;
    if (!world || !world.countries) return;   // the map still works without outlines
    const parts = [];
    world.countries.forEach((country) => {
      country.g.forEach((polygon) => {
        polygon.forEach((ring) => {
          parts.push('M' + ring.map((p) => { const q = project(p[0], p[1]); return n1(q[0]) + ' ' + n1(q[1]); }).join('L') + 'Z');
        });
      });
    });
    $('land').setAttribute('d', parts.join(''));
  }

  function drawStats() {
    const total = DATA.routes.reduce((s, r) => s + r.volume, 0);
    const late = DATA.routes.filter((r) => r.status === 'delayed').length;
    const rate = DATA.routes.length ? Math.round((DATA.routes.length - late) / DATA.routes.length * 100) : 0;
    const stats = [
      { label: 'Active routes', value: fmt(DATA.routes.length) },
      { label: 'Total volume', value: fmt(total), unit: DATA.unit },
      { label: 'On-time rate', value: rate + '%' },
      { label: 'Delayed routes', value: fmt(late), alert: late > 0 }
    ];
    $('stats').innerHTML = stats.map((s) =>
      '<div class="rm-stat' + (s.alert ? ' is-alert' : '') + '"><dt>' + esc(s.label) + '</dt><dd>' + esc(s.value) +
      (s.unit ? '<small>' + esc(s.unit) + '</small>' : '') + '</dd></div>').join('');
  }

  function drawRoute(route, i) {
    const d = arcPath(point(route.from), point(route.to));
    const late = route.status === 'delayed';
    const group = svgEl('g', { class: 'rm-route' + (late ? ' is-delayed' : ''), 'data-id': route.id }, $('arcs'));
    svgEl('path', { class: 'rm-arc', d }, group);
    const trace = svgEl('path', { class: 'rm-trace', d, pathLength: 100 }, group);
    trace.style.animationDelay = (-i * 0.41).toFixed(2) + 's';   // staggers the traces
    svgEl('path', { class: 'rm-hit', d }, group);
    group.addEventListener('mouseenter', () => { setHover(route.id); reveal(route.id); });
    group.addEventListener('mouseleave', () => setHover(null));
    group.addEventListener('click', () => { togglePin(route.id); reveal(route.id); });

    const item = document.createElement('li');
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'rm-row' + (late ? ' is-delayed' : '');
    row.setAttribute('aria-pressed', 'false');
    row.innerHTML =
      '<span class="rm-row-path">' + esc(city(route.from).name) + ' <span aria-hidden="true">→</span><span class="rm-sr">' + (PT ? 'para' : 'to') + '</span> ' + esc(city(route.to).name) + '</span>' +
      '<span class="rm-row-vol">' + fmt(route.volume) + '<span class="rm-sr"> ' + esc(DATA.unit) + '</span></span>' +
      '<span class="rm-row-id" data-label="pinned">' + esc(route.id) + '</span>' +   // data-label feeds the "· pinned" mark in the CSS
      '<span class="rm-pill' + (late ? ' is-delayed' : '') + '">' + esc(STATUS[route.status] || route.status) + '</span>';
    row.addEventListener('mouseenter', () => setHover(route.id));
    row.addEventListener('mouseleave', () => setHover(null));
    row.addEventListener('focus', () => setHover(route.id));
    row.addEventListener('blur', () => setHover(null));
    row.addEventListener('click', () => togglePin(route.id));
    item.appendChild(row);
    list.appendChild(item);

    routeNodes[route.id] = { group, row, item };
  }

  function drawPin(code) {
    const p = point(code);
    const pin = svgEl('g', { class: 'rm-pin', transform: 'translate(' + n1(p[0]) + ' ' + n1(p[1]) + ')' }, $('pins'));
    const inner = svgEl('g', {}, pin);   // scaled by watchSize so markers keep their screen size
    const bar = svgEl('rect', { class: 'rm-bar', x: -3, width: 6, rx: 1.5, y: 0, height: 0 }, inner);
    svgEl('circle', { class: 'rm-ring', r: 3 }, inner);
    svgEl('circle', { class: 'rm-dot', r: 3 }, inner);
    svgEl('text', { class: 'rm-label', x: 8, y: 4 }, inner).textContent = city(code).name;
    pinNodes[code] = { pin, inner, bar };
  }

  function applyFilter() {
    const visible = DATA.routes.filter(shown);
    DATA.routes.forEach((r) => {
      const on = shown(r);
      routeNodes[r.id].group.classList.toggle('is-off', !on);
      routeNodes[r.id].item.hidden = !on;
    });
    if (pinnedId && !visible.some((r) => r.id === pinnedId)) pinnedId = null;
    if (hoverId && !visible.some((r) => r.id === hoverId)) hoverId = null;

    const sums = inbound(visible);
    Object.keys(pinNodes).forEach((code) => {
      const h = (sums[code] || 0) / maxInbound * MAP.barMax;
      const bar = pinNodes[code].bar;
      bar.setAttribute('height', n1(h));
      bar.setAttribute('y', n1(-h - 5));
      bar.classList.toggle('is-off', h === 0);
    });

    document.querySelectorAll('#filter button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
    $('count').textContent = (PT ? 'Exibindo ' : 'Showing ') + visible.length + (PT ? ' de ' : ' of ') + DATA.routes.length;
    $('empty').hidden = visible.length > 0;
    list.scrollTop = 0;
    paint();
  }

  function setHover(id) { hoverId = id; paint(); }
  function togglePin(id) { pinnedId = pinnedId === id ? null : id; paint(); }

  /* One place decides what is highlighted: the hovered or focused route wins over the pinned one. */
  function paint() {
    const activeId = hoverId || pinnedId;
    const active = DATA.routes.find((r) => r.id === activeId) || null;
    app.classList.toggle('has-active', !!active);
    DATA.routes.forEach((r) => {
      const nodes = routeNodes[r.id];
      nodes.group.classList.toggle('is-active', r.id === activeId);
      nodes.row.classList.toggle('is-active', r.id === activeId);
      nodes.row.setAttribute('aria-pressed', String(r.id === pinnedId));
    });
    Object.keys(pinNodes).forEach((code) => {
      pinNodes[code].pin.classList.toggle('is-active', !!active && (active.from === code || active.to === code));
    });
    detail.innerHTML = active
      ? '<b>' + esc(active.id) + '</b> · ' + esc(city(active.from).name) + (PT ? ' para ' : ' to ') + esc(city(active.to).name) + ' · <b>' +
        fmt(active.volume) + '</b> ' + esc(DATA.unit) + ' · ' + esc(STATUS[active.status] || active.status)
      : 'Point at a route, or focus it in the list, to highlight it. Select a route to keep it highlighted.';
  }

  /* Brings a row into view by scrolling the list itself; scrollIntoView would also move the host page. */
  function reveal(id) {
    const item = routeNodes[id].item;
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }

  /* k = map units per screen pixel, clamped. Markers are scaled by it and CSS strokes multiply by it. */
  function watchSize() {
    const fit = () => {
      const box = map.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const scale = Math.min(box.width / MAP.width, box.height / MAP.cropHeight);
      const k = Math.min(3, Math.max(1, 1 / scale));
      map.style.setProperty('--k', k.toFixed(3));
      Object.keys(pinNodes).forEach((code) => pinNodes[code].inner.setAttribute('transform', 'scale(' + k.toFixed(3) + ')'));
    };
    fit();
    if ('ResizeObserver' in window) new ResizeObserver(fit).observe(map);
    else window.addEventListener('resize', fit);
  }

  /* The CSS loops pause while the map is off screen or the tab is hidden. */
  function watchVisibility() {
    let inView = true;
    const sync = () => app.classList.toggle('is-paused', !inView || document.hidden);
    document.addEventListener('visibilitychange', sync);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => { inView = entries[entries.length - 1].isIntersecting; sync(); }).observe(map);
    }
  }
}
