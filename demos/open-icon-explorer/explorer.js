// Open Icon Explorer: search the Lucide set (lucide-static 1.81.0 data files), tune size / stroke / color, copy the SVG.

// ---- Customization -------------------------------------------------------
const NODES_URL = './vendor/icon-nodes.json';   // { name: [[tag, attrs], ...] }
const TAGS_URL = './vendor/tags.json';          // { name: [tag, ...] }
const PAGE_SIZE = 180;                          // tiles added per "Show more"
const INITIAL_ICON = 'sparkles';                // shown in the panel on load
const SVG_NS = 'http://www.w3.org/2000/svg';
// Lucide's default root attributes (size, stroke-width and stroke are overridden by the controls).
const BASE_ATTRS = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
// --------------------------------------------------------------------------

const root = document.getElementById('icon-explorer');
const $ = (sel) => root.querySelector(sel);
const grid = $('#grid'), more = $('#more'), count = $('#count'), toast = $('#toast');
const q = $('#q'), size = $('#size'), stroke = $('#stroke'), code = $('#code');

let nodes = {};
let tags = {};
let index = [];          // [{ name, hay }]
let matches = [];
let shown = 0;
let selected = INITIAL_ICON;

const color = () => root.querySelector('input[name="color"]:checked').value;

// Builds the icon with DOM calls only: attribute values from the data file never pass through innerHTML.
function buildSvg(name, attrs = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  for (const [k, v] of Object.entries({ ...BASE_ATTRS, ...attrs })) svg.setAttribute(k, v);
  for (const [tag, a] of nodes[name] || []) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(a)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}
// The markup the user copies, with the current size, stroke width and color applied.
function svgMarkup(name) {
  const svg = buildSvg(name, { width: size.value, height: size.value, 'stroke-width': stroke.value, stroke: color() });
  svg.setAttribute('class', `lucide lucide-${name}`);
  return new XMLSerializer().serializeToString(svg);
}

function tile(name) {
  const li = document.createElement('li');
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tile';
  btn.dataset.name = name;
  btn.title = name;
  btn.setAttribute('aria-label', `${name}, copy SVG`);
  btn.setAttribute('aria-pressed', String(name === selected));
  const svg = buildSvg(name);
  svg.removeAttribute('stroke-width');   // the tile takes stroke width and size from CSS variables
  svg.setAttribute('aria-hidden', 'true');
  btn.append(svg);
  li.append(btn);
  return li;
}

function showMore() {
  const next = matches.slice(shown, shown + PAGE_SIZE);
  grid.append(...next.map((m) => tile(m.name)));
  shown += next.length;
  more.hidden = shown >= matches.length;
  if (!more.hidden) more.textContent = `Show ${Math.min(PAGE_SIZE, matches.length - shown)} more`;
}

function search() {
  const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  matches = words.length ? index.filter((i) => words.every((w) => i.hay.includes(w))) : index;
  grid.replaceChildren();
  shown = 0;
  if (!matches.length) {
    const li = document.createElement('li');
    li.className = 'empty';
    li.textContent = `No icon matches “${q.value.trim()}”. Try a shorter word.`;
    grid.append(li);
    more.hidden = true;
  } else {
    showMore();
  }
  count.textContent = `${matches.length.toLocaleString('en-US')} of ${index.length.toLocaleString('en-US')} icons`;
}

function select(name) {
  selected = name;
  grid.querySelectorAll('.tile').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.name === name)));
  const big = buildSvg(name);
  big.removeAttribute('stroke-width');
  $('#preview').replaceChildren(big);
  $('#name').textContent = name;
  $('#tags').textContent = (tags[name] || []).join(' · ');
  code.value = svgMarkup(name);
}

async function copy(text, label) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch {
    // Clipboard API blocked (for example an iframe without clipboard-write): fall back to the selection command.
    const prev = code.value;
    code.value = text;
    code.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    code.value = prev;
  }
  toast.classList.toggle('is-ok', ok);
  toast.textContent = ok ? `Copied ${label}.` : 'Copy is blocked here. Select the markup in the box and copy it by hand.';
}

function applyLook() {
  root.style.setProperty('--icon-size', `${size.value}px`);
  root.style.setProperty('--icon-stroke', stroke.value);
  root.style.setProperty('--icon-color', color() === 'currentColor' ? 'var(--text)' : color());
  $('#size-out').textContent = size.value;
  $('#stroke-out').textContent = stroke.value;
  if (nodes[selected]) code.value = svgMarkup(selected);
}

q.addEventListener('input', search);
more.addEventListener('click', showMore);
size.addEventListener('input', applyLook);
stroke.addEventListener('input', applyLook);
root.querySelectorAll('input[name="color"]').forEach((r) => r.addEventListener('change', applyLook));
grid.addEventListener('click', (e) => {
  const btn = e.target.closest('.tile');
  if (!btn) return;
  select(btn.dataset.name);
  copy(svgMarkup(btn.dataset.name), `${btn.dataset.name} as SVG`);
});
$('#copy-svg').addEventListener('click', () => copy(svgMarkup(selected), `${selected} as SVG`));
$('#copy-name').addEventListener('click', () => copy(selected, `the name “${selected}”`));

applyLook();
try {
  const [n, t] = await Promise.all([NODES_URL, TAGS_URL].map(async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return res.json();
  }));
  nodes = n;
  tags = t;
  index = Object.keys(nodes).map((name) => ({ name, hay: `${name} ${(tags[name] || []).join(' ')}`.toLowerCase() }));
  $('#total').textContent = index.length.toLocaleString('en-US');
  if (!nodes[selected]) selected = index[0].name;
  search();
  select(selected);
} catch {
  count.textContent = 'The icon data could not be loaded. Serve this folder over HTTP and reload.';
}
