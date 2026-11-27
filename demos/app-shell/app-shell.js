/* App Shell — plain JavaScript, no dependencies, no network.
   Replace DATA with what your API returns. Everything below reads from it. */
const DATA = {
  brand: 'Tallybase',
  user: { name: 'Morgan Ellis', initials: 'ME' },
  activeItem: 'overview',
  updated: 'Figures were updated today at 09:40.',
  nav: [
    { group: 'Workspace', items: [
      { id: 'overview', label: 'Overview', icon: 'grid' },
      { id: 'invoices', label: 'Invoices', icon: 'doc', badge: 12 },
      { id: 'customers', label: 'Customers', icon: 'people' },
      { id: 'reports', label: 'Reports', icon: 'chart' }
    ] },
    { group: 'Settings', items: [
      { id: 'team', label: 'Team', icon: 'people' },
      { id: 'billing', label: 'Billing', icon: 'card' },
      { id: 'integrations', label: 'Integrations', icon: 'plug' }
    ] }
  ],
  usage: { label: 'Invoices this month', used: 412, limit: 500 },
  cards: [
    { label: 'Revenue this month', value: '$84,210', note: '<b>+8.2%</b> compared with last month' },
    { label: 'Outstanding', value: '$12,480', note: '14 invoices are awaiting payment' },
    { label: 'Active customers', value: '318', note: '<b>+11</b> new customers this month' },
    { label: 'Average days to pay', value: '9.4', note: 'The target is 10 days or fewer' }
  ],
  invoices: [
    { id: 'INV-2048', customer: 'Alder & Finch Studio', issued: 'Nov 24, 2026', amount: 4200, status: 'Pending' },
    { id: 'INV-2047', customer: 'Bluewater Logistics', issued: 'Nov 23, 2026', amount: 1890.5, status: 'Paid' },
    { id: 'INV-2046', customer: 'Corvid Analytics', issued: 'Nov 21, 2026', amount: 12400, status: 'Paid' },
    { id: 'INV-2045', customer: 'Dunmore Health Group', issued: 'Nov 20, 2026', amount: 760, status: 'Overdue' },
    { id: 'INV-2044', customer: 'Eastgate Robotics', issued: 'Nov 19, 2026', amount: 3315.75, status: 'Paid' },
    { id: 'INV-2043', customer: 'Fernhill Education', issued: 'Nov 18, 2026', amount: 980, status: 'Pending' },
    { id: 'INV-2042', customer: 'Greyfield Partners', issued: 'Nov 17, 2026', amount: 6150, status: 'Paid' },
    { id: 'INV-2041', customer: 'Hollis Renewable Energy', issued: 'Nov 14, 2026', amount: 2240, status: 'Paid' },
    { id: 'INV-2040', customer: 'Ironbridge Software', issued: 'Nov 13, 2026', amount: 8875, status: 'Overdue' },
    { id: 'INV-2039', customer: 'Juniper Legal', issued: 'Nov 12, 2026', amount: 1430, status: 'Paid' },
    { id: 'INV-2038', customer: 'Kestrel Media', issued: 'Nov 11, 2026', amount: 525, status: 'Paid' },
    { id: 'INV-2037', customer: 'Larkspur Foods', issued: 'Nov 10, 2026', amount: 3090, status: 'Pending' },
    { id: 'INV-2036', customer: 'Meridian Freight', issued: 'Nov 7, 2026', amount: 7420, status: 'Paid' },
    { id: 'INV-2035', customer: 'Northfold Architects', issued: 'Nov 6, 2026', amount: 1675, status: 'Paid' }
  ]
};

/* 16 x 16 stroke icons, one path each. */
const ICONS = {
  grid: 'M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z',
  doc: 'M4 1.5h5l3 3v10H4zM9 1.5v3h3M6 8h4M6 11h4',
  people: 'M6 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM1.5 14c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4M11 3.2a2.5 2.5 0 0 1 0 4.6M12 10.2c1.6.5 2.5 1.8 2.5 3.8',
  chart: 'M2 14h12M4 14V8M8 14V3M12 14v-4',
  card: 'M1.5 4h13v8.5h-13zM1.5 7h13',
  plug: 'M6 1.5v4M10 1.5v4M4 5.5h8v2a4 4 0 0 1-8 0zM8 11.5v3'
};

/* Must match the drawer breakpoint in app-shell.css. */
const MOBILE_QUERY = '(max-width: 860px)';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* Portuguese storefront view: ../i18n.js sets KX_LANG and swaps the fixed texts; the ones built here are chosen with `pt`. */
const pt = window.KX_LANG === 'pt';
const money = (n) => n.toLocaleString(pt ? 'pt-BR' : 'en-US', { style: 'currency', currency: 'USD' });

const app = $('app'), side = $('side'), scrim = $('scrim'), menuBtn = $('menuBtn');
const signin = $('signin'), statusEl = $('signinStatus');

/* ---------- render ---------- */
document.querySelectorAll('[data-brand]').forEach((el) => { el.textContent = DATA.brand; });
$('avatar').textContent = DATA.user.initials;
$('avatar').setAttribute('aria-label', (pt ? 'Usuário conectado: ' : 'Signed in as ') + DATA.user.name);
$('updated').textContent = DATA.updated;

$('nav').innerHTML = DATA.nav.map((g, gi) => `
  <h2 class="as-group" id="as-group-${gi}">${esc(g.group)}</h2>
  <ul aria-labelledby="as-group-${gi}">${g.items.map((it) => `
    <li><a class="as-item" href="#${esc(it.id)}" data-id="${esc(it.id)}">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="${ICONS[it.icon] || ''}"/></svg>
      <span>${esc(it.label)}</span>${it.badge ? `<span class="as-badge">${esc(it.badge)}</span>` : ''}
    </a></li>`).join('')}
  </ul>`).join('');

const pct = Math.min(100, Math.round(DATA.usage.used / DATA.usage.limit * 100));
$('usage').innerHTML = `<strong>${esc(DATA.usage.label)}</strong>
  <span>${pt ? `${DATA.usage.used} de ${DATA.usage.limit} utilizadas` : `${DATA.usage.used} of ${DATA.usage.limit} used`}</span>
  <div class="as-meter" role="img" aria-label="${pt ? `${pct}% da franquia mensal utilizada` : `${pct} percent of the monthly allowance used`}"><i style="width:${pct}%"></i></div>`;

/* Card notes are trusted markup from DATA (they carry <b>); escape them if they come from users. */
$('cards').innerHTML = DATA.cards.map((c) => `
  <li class="as-card">
    <p class="as-card-label">${esc(c.label)}</p>
    <p class="as-card-value">${esc(c.value)}</p>
    <p class="as-card-note">${c.note}</p>
  </li>`).join('');

function renderRows(query) {
  const q = query.trim().toLowerCase();
  const list = DATA.invoices.filter((r) => !q || (r.id + ' ' + r.customer).toLowerCase().includes(q));
  $('rows').innerHTML = list.length ? list.map((r) => `
    <tr>
      <th scope="row">${esc(r.id)}</th>
      <td>${esc(r.customer)}</td>
      <td class="as-col-date">${esc(pt ? new Date(r.issued).toLocaleDateString('pt-BR') : r.issued)}</td>
      <td class="as-num">${money(r.amount)}</td>
      <td><span class="as-pill as-pill-${esc(r.status.toLowerCase())}">${esc(r.status)}</span></td>
    </tr>`).join('') : '<tr><td colspan="5" class="as-empty">No invoices match your search.</td></tr>';
  $('count').textContent = pt ? `${list.length} de ${DATA.invoices.length} faturas` : `${list.length} of ${DATA.invoices.length} invoices shown`;
}

function setActive(id) {
  let found = null;
  DATA.nav.forEach((g) => g.items.forEach((it) => { if (it.id === id) found = { group: g.group, label: it.label }; }));
  if (!found) return;
  document.querySelectorAll('.as-item').forEach((a) => {
    if (a.dataset.id === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('crumb').textContent = found.group;
  $('pageTitle').textContent = found.label;
}

/* ---------- drawer (phones) ---------- */
const mobile = window.matchMedia(MOBILE_QUERY);
const isOpen = () => side.classList.contains('is-open');
const focusables = () => [...side.querySelectorAll('a[href], button:not([disabled])')].filter((el) => el.getClientRects().length);

function openDrawer() {
  side.classList.add('is-open');
  side.setAttribute('role', 'dialog');
  side.setAttribute('aria-modal', 'true');
  scrim.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  (side.querySelector('[aria-current="page"]') || focusables()[0]).focus();
}
function closeDrawer(returnFocus) {
  if (!isOpen()) return;
  side.classList.remove('is-open');
  side.removeAttribute('role');
  side.removeAttribute('aria-modal');
  scrim.hidden = true;
  menuBtn.setAttribute('aria-expanded', 'false');
  if (returnFocus) menuBtn.focus();
}

menuBtn.addEventListener('click', openDrawer);
$('closeBtn').addEventListener('click', () => closeDrawer(true));
scrim.addEventListener('click', () => closeDrawer(true));
mobile.addEventListener('change', () => closeDrawer(false));

document.addEventListener('keydown', (e) => {
  if (!isOpen()) return;
  if (e.key === 'Escape') { closeDrawer(true); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(), first = f[0], last = f[f.length - 1];
  if (!side.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

$('nav').addEventListener('click', (e) => {
  const a = e.target.closest('.as-item');
  if (!a) return;
  e.preventDefault();               /* swap for your router's navigation */
  setActive(a.dataset.id);
  closeDrawer(true);
});

/* ---------- search ---------- */
$('search').addEventListener('input', (e) => renderRows(e.target.value));
$('searchForm').addEventListener('submit', (e) => e.preventDefault());

/* ---------- sign-in view (nothing is sent) ---------- */
function showView(view) {
  closeDrawer(false);
  app.hidden = view !== 'app';
  signin.hidden = view !== 'signin';
  statusEl.textContent = '';
  (view === 'app' ? $('toSignin') : $('email')).focus();
}
$('toSignin').addEventListener('click', () => showView('signin'));
$('toApp').addEventListener('click', () => showView('app'));
$('forgot').addEventListener('click', () => {
  statusEl.textContent = 'Password reset is not connected in this demonstration.';
});
$('signinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.checkValidity()) { form.reportValidity(); return; }
  statusEl.textContent = 'This demonstration does not send your details. Connect this form to your authentication service.';
});

setActive(DATA.activeItem);
renderRows('');
