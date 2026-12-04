// Prototype storefront. Static, no build. Routes: #/  #/item/<slug>  #/pricing  #/license  #/privacy  #/terms
// Accounts (functions/README.md): #/account[/welcome|/google-error]  #/signin/<token>  #/admin. Without the /api functions
// (plain static server) the storefront works as before: signed out, free items open, paid items locked.
// ponytail: catalog lives in this file; move to a JSON/CMS when the real catalog passes ~50 items.
const BRAND = 'AI Library Hub'; // owner's choice on 2026-11-27, clearance notes in docs/NOMES.md
const BRAND_SLUG = 'ailibraryhub'; // domain, GitHub and npm scope; also fills {{brand}} in item file paths
document.title = `${BRAND} · Interfaces for developers and AI builders`;
document.querySelector('.brand').setAttribute('aria-label', `${BRAND}, home`);

// Language: saved choice, else the browser language. English is in the markup; pt.js carries Portuguese.
let LANG = null; try { LANG = localStorage.getItem('lang'); } catch {}
if (LANG !== 'pt' && LANG !== 'en') LANG = /^pt/i.test(navigator.language || '') ? 'pt' : 'en';
// The bilingual demos (hub and its 20 systems, the portfolio) read their own key on this origin: keep them in step.
try { localStorage.setItem('plaqueta-lang', LANG); localStorage.setItem('asset-tag-lang', LANG); } catch {}
const PT = LANG === 'pt' && window.PT ? window.PT : null;
document.documentElement.lang = PT ? 'pt-BR' : 'en';
const blurbOf = it => PT?.items[it.slug] || it.blurb;
const titleOf = it => PT?.titles[it.slug] || it.title;
const tagOf = t => PT?.tags[t] || t;
const t = s => PT?.ui[s] || s; // text that never enters the page (confirm, prompt); page text is translated by the observer below

const KINDS = { page: 'Pages', section: 'Sections', component: 'Components', animation: 'Animations', background: 'Backgrounds', '3d': '3D elements', system: 'Systems' };
const CREDITS = { S: 10, M: 20, L: 40, XL: 75 };
const TOOLS = [
  ['code', 'Code', 'Every file, with its path'],
  ['claude-code', 'Claude Code', 'Step-by-step task for the terminal agent'],
  ['cursor', 'Cursor', 'Instructions for Agent mode'],
  ['codex', 'Codex', 'Task spec with acceptance criteria'],
  ['lovable', 'Lovable', 'Chat prompt for Vite + React'],
];

// demo: true = real working demo in demos/<slug>/ ; otherwise a generated preview stands in.
const ITEMS = [
  { slug: 'objects-landing-3d', kind: 'section', tier: 'L', demo: true, title: 'Objects Landing 3D', blurb: 'Five modeled objects land on a platform as the page scrolls.', tags: ['three.js', 'scroll', 'chapters'] },
  { slug: 'screen-dive', kind: 'section', tier: 'L', demo: true, title: 'Screen Dive', blurb: 'The camera dives into a laptop screen and the screen becomes the app.', tags: ['three.js', 'view transitions', 'hero'] },
  { slug: 'screen-disassemble', kind: 'animation', tier: 'M', demo: true, title: 'Screen Disassemble', blurb: 'Interface screens break into pieces and reassemble into the next one.', tags: ['three.js', 'transition'] },
  { slug: 'reading-scroll-effects', kind: 'animation', tier: 'M', demo: true, title: 'Reading Scroll Effects', blurb: 'Five scroll effects for long reads: giant numeral, layered mini screen, pinned strip.', tags: ['scroll', 'editorial'] },
  { slug: 'chaptered-product-page', kind: 'page', tier: 'XL', title: 'Chaptered Product Page', word: 'Five', blurb: 'One hero object, five numbered chapters, background that shifts per chapter.', tags: ['three.js', 'product', 'scroll'] },
  { slug: 'guided-tour-kit', kind: 'system', tier: 'L', title: 'Guided Tour Kit', blurb: 'Overlay tour with spotlight and searchable help center. No backend needed.', tags: ['onboarding', 'react', 'a11y'] },
  { slug: 'route-world-map', kind: 'system', tier: 'L', title: 'Route World Map', blurb: 'Animated world map with arcs, extruded columns and auto-rotation.', tags: ['maplibre', 'dataviz'] },
  { slug: 'tv-wallboard', kind: 'system', tier: 'L', title: 'TV Wallboard', blurb: 'Full-screen carousel for office TVs with progress bar and live refresh.', tags: ['kiosk', 'react'] },
  { slug: 'app-shell', kind: 'system', tier: 'M', title: 'App Shell + Login', blurb: 'Sidebar on desktop, drawer on mobile, sign-in and password reset.', tags: ['saas', 'responsive'] },
  { slug: 'dashboard-viewer', kind: 'system', tier: 'L', title: 'Dashboard Viewer', blurb: 'Chart grid driven by props, with PDF and PowerPoint export.', tags: ['echarts', 'export'] },
  { slug: 'ai-assistant-chat', kind: 'system', tier: 'M', title: 'AI Assistant Chat', blurb: 'Two-column chat with history, shortcuts and an AI badge.', tags: ['chat', 'react'] },
  { slug: 'conversion-funnels', kind: 'section', tier: 'M', title: 'Conversion Funnels', blurb: 'Three animated funnel layouts for sales and outreach results.', tags: ['dataviz', 'css'] },
  { slug: 'presentation-mode', kind: 'system', tier: 'L', title: 'Presentation Mode', blurb: 'Turn any dashboard into slides, full screen, with PowerPoint export.', tags: ['slides', 'export'] },
  { slug: 'admin-four-ways', kind: 'system', tier: 'XL', title: 'Admin Panel, Four Ways', blurb: 'The same admin panel on Carbon, daisyUI, Tabler and Shoelace. Three themes.', tags: ['admin', 'themes', 'mobile'] },
  { slug: 'vanilla-ui-kit', kind: 'component', tier: 'L', title: 'Vanilla UI Kit', blurb: 'About 25 components in plain JavaScript. No build step.', tags: ['no-build', 'a11y'] },
  { slug: 'backend-timeline', kind: 'component', tier: 'M', title: 'Backend Timeline', blurb: 'Animated timeline that shows what the server did, request by request.', tags: ['explainer', 'js'] },
  { slug: 'label-tape', kind: 'animation', tier: 'S', title: 'Label Tape', blurb: 'A label-maker tape that prints your headline, feeds and cuts.', tags: ['css', 'hero'] },
  { slug: 'barcode-128', kind: 'component', tier: 'S', free: true, title: 'Barcode 128', blurb: 'Code 128 barcode generated as SVG. Zero dependencies.', tags: ['svg', 'utility'] },
  { slug: 'theme-engine', kind: 'component', tier: 'M', title: 'Theme Engine', blurb: 'Three concept themes plus high contrast, driven by CSS variables.', tags: ['css', 'tokens'] },
  { slug: 'topo-lines', kind: 'background', tier: 'S', free: true, title: 'Topo Lines', blurb: 'Slow contour lines for editorial and data pages. SVG only.', tags: ['svg', 'calm'] },
  { slug: 'earth-gradient', kind: 'background', tier: 'S', title: 'Earth Gradient', blurb: 'Sage-to-sand animated gradient with grain.', tags: ['css', 'shader'] },
  { slug: 'laptop-3d', kind: '3d', tier: 'L', title: 'Laptop, Modeled in Code', blurb: 'A laptop built from geometry, no model file. Swap the screen texture.', tags: ['three.js', 'no-assets'] },
  { slug: 'extruded-word', kind: '3d', tier: 'M', title: 'Extruded Word', blurb: 'A giant 3D word that sits behind your hero object.', tags: ['three.js', 'type'] },
  { slug: 'mini-kpi-card', kind: 'component', tier: 'S', free: true, title: 'Mini KPI Card', blurb: 'Metric, delta and sparkline in one card.', tags: ['dashboard', 'svg'] },
];

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const main = $('#main');
// The shop window. FEATURED is our own pick, in the order it opens the grid: showpieces of every type, with a free one every few cards
// so a visitor can try before paying. Two items on the same subject (two coffee pages, two cars, two watches) are kept rows apart. It is a curated list, not a sales ranking; a "popular" label waits for real usage numbers.
// SPOTLIGHT opens the grid ahead of the rest of FEATURED and wears "Featured" even while it is new (the owner's pick).
const SPOTLIGHT = ['page-burger-cinematic-film', 'page-basketball-arena-film'];
const FEATURED = [...SPOTLIGHT, 'page-ev-coupe-film', 'keyboard-typing-3d', 'page-coffee-film', 'page-neobank-card', 'glass-shapes-3d', 'page-creative-agency', 'page-developer-portfolio', 'page-custom-jersey-builder',
  'page-headphones-product', 'hero-image-tube', 'electric-coupe-3d', 'card-glass-profile', 'page-music-festival', 'page-coffee-cinematic', 'page-watch-film', 'page-skincare-brand', 'iridescent-fluid-shader',
  'smartwatch-3d', 'text-scramble', 'card-holographic', 'chaptered-product-page', 'hub-budget-control', 'page-dev-cli-tool', 'phone-scroll-3d'];
const NEW_DAYS = 30; // an item carries "New" for this long after the `added` date in its item.json
const isNew = it => !!it.added && Date.now() - Date.parse(it.added) < NEW_DAYS * 864e5;
const flagOf = it => (SPOTLIGHT.includes(it.slug) ? 'Featured' : isNew(it) ? 'New' : FEATURED.includes(it.slug) ? 'Featured' : '');
const priceLabel = it => it.free ? 'Free' : `${CREDITS[it.tier]} credits`;

// Accounts API (Pages Functions). A network failure or a non-JSON answer (static server, HTML fallback) = { ok: false, status: 0 }.
let me = { user: null }; // GET /api/me
let config = null; // GET /api/config; null = API unavailable
let lastRoute = '#/'; // page before the account pages, to come back to after signing in
let timer = 0; // polling on #/account/welcome
const access = () => me.access || { all: false, admin: false };
const unlockedHas = slug => (me.unlocked || []).includes(slug); // Builder: prompts opened with credits
async function api(path, { method = 'GET', body } = {}) {
  try {
    const r = await fetch(path, { method, credentials: 'same-origin', signal: AbortSignal.timeout(10000),
      headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => null);
    return data ? { ok: r.ok, status: r.status, data } : { ok: false, status: 0, data: null };
  } catch { return { ok: false, status: 0, data: null }; }
}
async function loadSession() {
  const [m, c] = await Promise.all([api('/api/me'), api('/api/config')]);
  me = m.ok && m.data?.user ? m.data : { user: null };
  config = c.ok ? c.data : null;
  paintHeader();
  adsSync();
}
function paintHeader() {
  $('[data-account]').textContent = me.user ? 'Account' : 'Sign in';
  $('[data-get-access]').hidden = !!access().all;
  $('[data-nav="admin"]').hidden = !access().admin;
}
// Where to land after signing in. Only storefront hash routes are kept, and only for 30 minutes (a link lives 20), so an
// abandoned attempt never sends a later sign-in somewhere old.
const okRoute = v => /^#\/[A-Za-z0-9/_-]{0,120}$/.test(v || '');
const NEXT_MS = 30 * 60000;
const readNext = () => {
  try {
    const [at, v] = (localStorage.getItem('signinNext') || '').split('|');
    return okRoute(v) && Date.now() - Number(at) < NEXT_MS ? v : null;
  } catch { return null; }
};
const saveNext = v => { try { localStorage.setItem('signinNext', `${Date.now()}|${v}`); } catch {} };
const takeNext = () => { const v = readNext(); try { localStorage.removeItem('signinNext'); } catch {} return v; };
// The page the visitor came from wins; a value left in localStorage by an abandoned sign-in is never reused here.
const backRoute = () => (/^#\/(item|pricing|admin)\//.test(lastRoute + '/') ? lastRoute : '#/account');
const sameSite = u => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };

const ERR = {
  invalid_email: 'Enter a valid e-mail address.',
  unlock_no_credits: 'Not enough credits this week. They renew every week while the plan is active.',
  unlock_no_plan: 'Credits come with the Builder plan.',
  unlock_lifetime: 'Your Lifetime access already opens this item.',
  daily_limit: 'In the first 7 days after a purchase you can open up to 10 different items every 24 hours. The ones you already opened in that period stay open. Come back later for more.',
  mail_off: 'Sign-in by e-mail is not available yet. Use Google or try again later.',
  invalid_token: 'This link expired or was already used. Request a new one.',
  signin: 'Sign in to continue.',
  not_found: 'The package for this item is being prepared. Try again later.',
  not_admin: 'This page is for administrators.',
  google_off: 'Google sign-in is not available yet.',
  origin: 'The request was blocked for security. Reload the page and try again.',
  bad_request: 'The request could not be processed. Check the data and try again.',
};
const UNAVAILABLE = 'The service is unavailable right now. Try again in a few minutes.';
// Message for a failed call, in parts: each part renders in its own element so pt.js matches it whole.
function errParts(r) {
  if (r.data?.error === 'too_many') {
    const s = Math.max(1, Math.ceil(Number(r.data.retryAfter) || 60));
    return ['Too many sign-in requests for this address.', s < 120 ? `Try again in ${s} second${s === 1 ? '' : 's'}.` : `Try again in ${Math.ceil(s / 60)} minutes.`];
  }
  return [ERR[r.data?.error] || UNAVAILABLE];
}
const parts = p => [].concat(p).map(x => `<span>${esc(x)}</span>`).join(' ');
function setMsg(el, p, err = false) { el.innerHTML = parts(p); el.classList.toggle('err', err); }

const PLAN = { free: 'Free', lifetime: 'Lifetime', builder: 'Builder' };
const PRODUCT = { lifetime: 'Lifetime', builder: 'Builder' };
const STATUS = { paid: 'Paid', refunded: 'Refunded', chargeback: 'Chargeback' };
const SOURCE = { purchase: 'Purchase', admin: 'Manual', credits: 'Credits' };
const KIND = { lifetime: 'Lifetime', builder: 'Builder', item: 'Item' };
const OUTCOME = { granted: 'Granted', revoked: 'Revoked', recorded: 'Recorded', ignored: 'Ignored', unmatched: 'Unmatched', duplicate: 'Duplicate', rejected: 'Rejected', error: 'Error', processing: 'Processing' };
const provider = p => ({ kiwify: 'Kiwify', creem: 'Creem', manual: 'Manual' }[p] || p || '');
const locale = () => (PT ? 'pt-BR' : 'en-US');
const fmtDate = iso => (iso ? new Date(iso).toLocaleDateString(locale(), { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const fmtTime = iso => (iso ? new Date(iso).toLocaleString(locale(), { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
function money(cents, cur) {
  if (cents == null) return '';
  try { return new Intl.NumberFormat(locale(), { style: 'currency', currency: cur || 'BRL' }).format(cents / 100); }
  catch { return `${(cents / 100).toFixed(2)} ${esc(cur)}`; }
}
// Cells arrive escaped or built from escaped parts. Lists grow, so every table sits in a .table-wrap that scrolls.
const table = (cols, rows, empty = 'No records yet.') => !rows.length ? `<p class="empty">${empty}</p>`
  : `<table class="table"><thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

function preview(it) {
  const k = it.kind;
  if (k === 'page') return `<div class="pv pv-page"><u></u><i>${esc(it.word || 'Page')}</i></div>`;
  if (k === 'section') return '<div class="pv pv-section"><i></i><i></i><i></i></div>';
  if (k === 'component') return `<div class="pv pv-component">${[70, 40, 90, 55, 80, 35, 60].map((h, n) => `<i style="height:${h}%;animation-delay:-${n * .4}s"></i>`).join('')}</div>`;
  if (k === 'animation') return '<div class="pv pv-animation"><i></i><i></i><i></i></div>';
  if (k === 'background') return '<div class="pv pv-background"></div>';
  if (k === '3d') return '<div class="pv pv-3d"><i></i></div>';
  return '<div class="pv pv-system"><i></i><b><s></s><s></s><s></s><s></s><s></s></b></div>';
}
// Demo thumbs come from demos/<slug>/thumb.(png|jpg); if neither exists the generated preview shows.
const thumb = it => it.thumb ? `<img src="demos/${it.slug}/${it.thumb}" alt="" loading="lazy">` : '';

function card(it) {
  return `<a class="card" href="#/item/${it.slug}">
    <div class="thumb">${it.thumb ? thumb(it) : preview(it)}<span class="badge ${it.demo ? 'live' : ''}">${it.free ? 'Free · live demo' : it.demo ? 'Live demo' : KINDS[it.kind].replace(/s$/, '')}</span>${flagOf(it) ? `<span class="flag">${flagOf(it)}</span>` : ''}${it.fictional ? '<span class="chip-fictional">Fictional brand</span>' : ''}</div>
    <div class="meta"><div><b>${esc(titleOf(it))}</b><br><small>${esc(blurbOf(it))}</small></div><span class="price">${priceLabel(it)}</span></div>
  </a>`;
}

// The answer to "why pay if an AI can generate a screen?": the short form on Pricing, the full page at #/why (linked from Pricing and the footer, not from the menu).
const WHY = `<section class="why"><h2>Why not just ask the AI?</h2><p class="lede">You can. This is what the library saves you.</p>
    <ul><li><b>See it before you spend.</b> <span>Every item has a live demo: you pick a finished screen instead of finding out the result after the credits are gone.</span></li><li><b>A prompt written for that screen.</b> <span>The prompt you take was written to rebuild that demo, so you skip most of the back and forth asking the AI to try again.</span></li><li><b>A finish the AI does not reach alone.</b> <span>Without direction, a generated screen comes out generic. The direction is what you are buying.</span></li><li><b>With Lifetime, the code itself.</b> <span>Copy the files and use them: no AI needed.</span></li></ul></section>`;

let filter = { kind: 'all', q: '', tag: '', free: false }; // tag = one subject of the chosen type ('' = all of it)
// Subjects offered under a type: the tags at least two of its items share, minus the ones nearly all of them carry
// (they would filter nothing). ponytail: tags come as written in the catalog; curate a short list per type if this gets noisy.
// Subjects per type, written by hand: a few plain groups, each fed by the item tags (and, where tags miss it, the slug).
// Types without a list here fall back to their most shared tags.
const GROUPS = {
  page: [
    ['Sales pages', 'sales-page vsl online-course mentorship'],
    ['Store and product', 'ecommerce product-page product-launch product-configurator configurator headphones electric-car skincare coffee subscription'],
    ['SaaS and apps', 'saas ai-agents developer-tools cli fintech neobank product-analytics sports-app fitness'],
    ['Portfolio and agency', 'portfolio personal-site agency architecture'],
    ['Events and sign-ups', 'event tickets enrollment music-festival raffle'],
    ['Sports', 'basketball sneaker running-shoe sports-app sports fitness', /basketball|jersey|streetball|sneaker|running|fitness/],
  ],
  system: [
    ['Sales and CRM', 'sales crm funnel sales-funnel leads campaigns customer-360 customer-reactivation win-back order-promising repeat-orders'],
    ['Finance', 'finance invoices budget budget-vs-actual debit-note invoicing accounts-payable advance-payment'],
    ['Stock and purchasing', 'inventory purchase-orders purchasing procurement warehouse storeroom stock-levels imports supply-chain mrp'],
    ['People', 'hr people people-management surveys enps'],
    ['Dashboards and BI', 'dashboard analytics chart charts kpi business-intelligence dashboard-builder'],
    ['TV and presentation', 'tv digital-signage signage presentation slides wallboard'],
    ['AI and chat', 'ai ai-assistant chat customer-service'],
    ['App structure', 'app-shell admin navigation sidebar tour onboarding hub portal'],
  ],
  component: [
    ['Buttons', 'button'],
    ['Cards', 'card trading-card kpi'],
    ['Menus and navigation', 'navigation dock command-palette cmdk popover app-launcher dialog'],
    ['Tables and data', 'table data-table chart line-chart sparkline kanban heatmap standings timeline'],
    ['Forms and input', 'forms otp date-range-picker calendar search textarea composer icon-picker'],
    ['Mockups and frames', 'mockup frame device browser laptop phone window'],
    ['Notices and loading', 'toast notification notifications loading progress alert confetti'],
    ['Effects', '3d flip tilt glass holographic parallax hover magnetic gradient'],
  ],
  section: [
    ['Hero', 'hero'],
    ['Pricing and plans', 'pricing plans calculator billing-toggle'],
    ['Social proof', 'testimonials social-proof marquee integrations'],
    ['Features', 'features bento-grid bento feature-grid feature-section stacking-cards'],
    ['Scroll storytelling', 'storytelling scroll sticky scrollytelling horizontal-scroll scroll-driven sticky-scroll scroll-animation'],
    ['AI features', 'ai llm prompt-box'],
    ['Footer and FAQ', 'footer faq newsletter accordion'],
    ['Sports', 'basketball sports scoreboard tournament'],
  ],
};
const GENERIC = new Set(['page', 'landing-page', 'section', 'component', 'animation', 'background', '3d', 'three.js']); // say the type, not a subject
// [key, label] pairs for the menu under a type chip. Only groups that have at least one item are offered.
const subjects = kind => {
  if (kind === 'all') return [];
  const pool = ITEMS.filter(i => i.kind === kind);
  if (GROUPS[kind]) return GROUPS[kind].filter(g => pool.some(i => inSubject(i, g[0]))).map(g => [g[0], g[0]]);
  const n = {};
  pool.forEach(i => i.tags.forEach(t => { n[t] = (n[t] || 0) + 1; }));
  return Object.entries(n).filter(([t, c]) => c >= 2 && c <= pool.length * 0.6 && !GENERIC.has(t)).sort((x, y) => y[1] - x[1]).slice(0, 10).map(([t]) => [t, tagLabel(t)]);
};
const inSubject = (it, key) => {
  const g = (GROUPS[it.kind] || []).find(x => x[0] === key);
  return g ? g[1].split(' ').some(t => it.tags.includes(t)) || !!g[2]?.test(it.slug) : it.tags.includes(key);
};
const subjectLabel = (kind, key) => ((GROUPS[kind] || []).some(g => g[0] === key) ? key : tagLabel(key));
const tagLabel = t => { const l = tagOf(t).replaceAll('-', ' '); return { webgl: 'WebGL', glsl: 'GLSL' }[l] || (l.length <= 3 ? l.toUpperCase() : l.charAt(0).toUpperCase() + l.slice(1)); };
function explore() {
  main.innerHTML = `
  <section class="hero">
    <span class="eyebrow">Pages · sections · components · 3D · systems</span>
    <h1>Interfaces you can <em>ship</em> or <em>prompt</em>.</h1>
    <p class="lede">Every item comes with a live demo, the full source, and ready prompts for your AI agent. Read the code, or paste the prompt. Same library, both ways.</p>
    <div class="two-ways">
      <div class="way"><b>For developers</b><span>Plain files with clear paths, pinned dependencies and props you can change.</span></div>
      <div class="way"><b>For AI builders</b><span>One prompt per tool: Claude Code, Cursor, Codex and Lovable. Paste and run.</span></div>
    </div>
  </section>
  <div class="bar">
    <div class="chips" role="group" aria-label="Filter by type">
      ${[['all', 'All'], ...Object.entries(KINDS)].map(([k, l]) => `<span class="pick"><button class="chip" type="button" data-kind="${k}" aria-pressed="${filter.kind === k}"
        ${k === 'all' ? '' : 'aria-haspopup="menu" aria-expanded="false"'}><span>${l}</span><small data-sub></small></button><div class="menu" role="menu" hidden></div></span>`).join('')}
      <button class="chip" type="button" data-free aria-pressed="${filter.free}">Free</button>
    </div>
    <input class="search" type="search" placeholder="Search the library" aria-label="Search the library" value="${esc(filter.q)}">
    <span class="count" aria-live="polite"></span>
  </div>
  <div class="grid"></div>`;
  const draw = () => {
    const q = filter.q.toLowerCase();
    const list = ITEMS.filter(it => (filter.kind === 'all' || it.kind === filter.kind)
      && (!filter.free || it.free) && (!filter.tag || inSubject(it, filter.tag)) && (!q || (it.title + titleOf(it) + it.blurb + blurbOf(it) + it.tags.join(' ') + it.tags.map(tagOf).join(' ')).toLowerCase().includes(q)));
    $('.grid').innerHTML = list.map(card).join('') || '<p class="lede">No items match this filter.</p>';
    $('.count').textContent = `${list.length} of ${ITEMS.length} items`;
  };
  // A type chip filters by type. Its subjects open right under it while the mouse is over it and go away when the mouse leaves;
  // with touch or keyboard, where nothing hovers, the chip itself opens and closes them. No second row of filters.
  const closeMenus = () => main.querySelectorAll('.pick .menu').forEach(m => { m.hidden = true; m.previousElementSibling.setAttribute('aria-expanded', 'false'); });
  const paint = () => {
    main.querySelectorAll('[data-kind]').forEach(x => {
      const on = x.dataset.kind === filter.kind;
      x.setAttribute('aria-pressed', on);
      $('[data-sub]', x).textContent = on && filter.tag ? subjectLabel(filter.kind, filter.tag) : '';
    });
    $('[data-free]').setAttribute('aria-pressed', filter.free);
  };
  const openMenu = b => {
    const k = b.dataset.kind, menu = b.nextElementSibling, subs = subjects(k);
    closeMenus();
    if (!subs.length) return;
    menu.innerHTML = [['', 'All subjects'], ...subs]
      .map(([t, l]) => `<button type="button" role="menuitemradio" aria-checked="${filter.kind === k && filter.tag === t}" data-tag="${esc(t)}">${esc(l)}</button>`).join('');
    menu.style.left = '0'; menu.style.right = 'auto';
    menu.hidden = false;
    b.setAttribute('aria-expanded', 'true');
    if (menu.getBoundingClientRect().right > innerWidth - 8) { menu.style.left = 'auto'; menu.style.right = '0'; } // keep it on screen
    menu.querySelectorAll('[data-tag]').forEach(o => o.onclick = () => { filter.kind = k; filter.tag = o.dataset.tag; closeMenus(); paint(); draw(); b.focus(); });
  };
  main.querySelectorAll('[data-kind]').forEach(b => {
    const pick = b.parentElement, menu = b.nextElementSibling;
    pick.onpointerenter = e => { if (e.pointerType === 'mouse') openMenu(b); };
    pick.onpointerleave = e => { if (e.pointerType === 'mouse') closeMenus(); };
    b.onclick = e => {
      const k = b.dataset.kind, wasOpen = !menu.hidden;
      if (filter.kind !== k) { filter.kind = k; filter.tag = ''; }
      if (e.pointerType !== 'mouse') { if (wasOpen) closeMenus(); else openMenu(b); } // the mouse already has it open by hovering
      paint(); draw();
    };
  });
  $('[data-free]').onclick = () => { filter.free = !filter.free; paint(); draw(); };
  main.onclick = e => { if (!e.target.closest('.pick')) closeMenus(); };
  main.onkeydown = e => { if (e.key === 'Escape') closeMenus(); };
  paint();
  $('.search').oninput = e => { filter.q = e.target.value; draw(); pxSearch(filter.q); };
  draw();
}

async function item(slug) {
  const it = ITEMS.find(x => x.slug === slug);
  if (!it) return explore();
  // items/<slug>/item.json (optional) carries the real package details.
  const info = await fetch(`items/${slug}/item.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  const files = info?.files?.length ? info.files.map(f => String(f.path || f).replaceAll('{{brand}}', BRAND_SLUG)) : null;
  const deps = info?.dependencies?.map(d => typeof d === 'string' ? d : [d.name || d.package, d.version].filter(Boolean).join(' ')).join(', ');
  const all = access().all, mine = !all && unlockedHas(slug), cost = CREDITS[it.tier];
  main.innerHTML = `
  <nav class="crumbs" aria-label="Breadcrumb"><a href="#/">Library</a> / ${KINDS[it.kind]} / ${esc(titleOf(it))}</nav>
  <div class="item">
    <section class="stage" aria-label="Live demo">
      <div class="stage-bar"><span>${it.demo ? 'Live demo · scroll inside' : 'Preview · demo not built yet'}</span>
        <div class="sizes" role="group" aria-label="Viewport">
          ${['desktop', 'tablet', 'mobile'].map((s, n) => `<button type="button" data-size="${s}" aria-pressed="${n === 0}">${s[0].toUpperCase() + s.slice(1)}</button>`).join('')}
        </div>
      </div>
      <div class="frame-wrap" data-size="desktop">
        ${it.demo ? `<iframe src="demos/${slug}/index.html" title="${esc(titleOf(it))} live demo" ></iframe>` : `<div class="thumb">${preview(it)}</div>`}
      </div>
      ${it.fictional ? '<p class="fictional-note">Demo content: the brand names, logos, products, people, testimonials and figures in this demo are invented to show the layout and do not represent real companies, products or people; any resemblance is unintentional. The license covers the layout and the code, not the right to use these names or images. Replace them before you publish.</p>' : ''}
    </section>
    <aside class="side">
      <span class="eyebrow">${KINDS[it.kind]}</span>
      <h1 class="h1">${esc(titleOf(it))}</h1>
      <p>${esc(PT ? blurbOf(it) : info?.description || it.blurb)}</p>
      <div class="tags">${(info?.tags || it.tags).map(t => `<span>${esc(tagOf(t))}</span>`).join('')}</div>
      <div class="box">
        <header><span>Copy and integrate</span><span class="price">${priceLabel(it)}</span></header>
        <ul class="rows">
          ${TOOLS.map(([id, name, sub]) => `<li><div><b>${name}</b><small>${sub}</small></div><button class="btn" type="button" data-tool="${id}">Open</button></li>`).join('')}
        </ul>
      </div>
      <div class="box">
        <header><span>In the package</span></header>
        <dl class="facts">
          <div><dt>Files</dt><dd>${files ? files.map(esc).join('<br>') : 'Listed at launch'}</dd></div>
          <div><dt>Dependencies</dt><dd>${esc(deps || 'Listed at launch')}</dd></div>
          <div><dt>License</dt><dd>Commercial, client work included</dd></div>
        </dl>
        ${it.locked && all ? `<div class="box-actions"><a class="btn" href="/api/items/${encodeURIComponent(slug)}/download" download data-dl>Download package (.zip)</a></div>` : ''}
      </div>
      ${all ? '' : mine ? '<p class="msg">Prompts unlocked with your credits. The source code and the package come with Lifetime.</p><a class="btn" href="#/pricing">Get Lifetime</a>'
        : it.locked && me.credits ? `<button class="btn btn-solid" type="button" data-unlock>Unlock the prompts</button>
          <p class="msg" data-unlock-msg role="status" aria-live="polite"><span>This item costs</span> <b>${cost}</b> <span>credits. You have</span> <b>${Number(me.credits.balance) || 0}</b> <span>this week.</span></p>`
        : '<a class="btn btn-solid" href="#/pricing">Unlock the library</a>'}
    </aside>
  </div>`;
  main.querySelectorAll('[data-size]').forEach(b => b.onclick = () => {
    $('.frame-wrap').dataset.size = b.dataset.size;
    main.querySelectorAll('[data-size]').forEach(x => x.setAttribute('aria-pressed', x === b));
  });
  main.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => openSheet(it, b.dataset.tool, files));
  const ub = $('[data-unlock]');
  if (ub) ub.onclick = async () => {
    if (!confirm(`${t('Unlock the prompts of this item? Unlocking is final. Credits to spend:')} ${cost}`)) return;
    ub.disabled = true;
    const r = await api(`/api/items/${encodeURIComponent(slug)}/unlock`, { method: 'POST', body: {} });
    const failed = !r.ok && r.data?.error !== 'unlock_already';
    await loadSession(); // new balance and the unlocked item; after a refusal, what is true now (plan ended, session ended)
    if (location.hash !== `#/item/${slug}`) return;
    await item(slug);
    const m = $('[data-unlock-msg]');
    if (failed) m ? setMsg(m, errParts(r), true) : alert(errParts(r).map(t).join(' '));
  };
  // The .zip goes through fetch so a refusal (daily limit, ended session) shows as a message, not as a broken download.
  main.querySelectorAll('[data-dl]').forEach(a => a.onclick = async e => {
    e.preventDefault();
    const r = await fetch(a.href, { credentials: 'same-origin' }).catch(() => null);
    if (!r?.ok) return alert(t(r?.status === 429 ? ERR.daily_limit : UNAVAILABLE));
    const u = URL.createObjectURL(await r.blob());
    Object.assign(document.createElement('a'), { href: u, download: `${slug}.zip` }).click();
    URL.revokeObjectURL(u);
  });
  scrollTo({ top: 0, behavior: 'instant' }); // the item renders after an await, so reset the scroll here too
}

const LOCKED = 'This item is part of the paid library. The live demo is open; the source files and the prompt pack unlock with a plan.\n\nFree items open here in full, code and prompts included.';
const LOCKED_CODE = 'The source code and the package come with Lifetime. The prompts of this item are unlocked for you.';
const sheet = $('#sheet');
async function openSheet(it, tool, files) {
  const name = TOOLS.find(x => x[0] === tool)[1];
  let text, note = 'In the real store this unlocks with credits or a plan.', actions = '', locked = !!it.locked;
  // Paid item with access: the content comes from the API (R2), never from the public files.
  if (it.locked && (access().all || (tool !== 'code' && unlockedHas(it.slug)))) {
    const r = await fetch(`/api/items/${encodeURIComponent(it.slug)}/${tool === 'code' ? 'code' : `prompts/${tool}`}`, { credentials: 'same-origin' }).catch(() => null);
    if (r?.ok) { text = await r.text(); locked = false; note = tool === 'code' ? 'Included in your access.' : 'Included in your access. Prompts stay in English on purpose.'; }
    else if (r?.status === 401) { me = { user: null }; paintHeader(); text = 'Your session ended. Sign in again to open this item.'; note = 'Paid item.'; }
    else if (r?.status === 429) { text = ERR.daily_limit; note = 'Paid item.'; actions = ' '; locked = true; }
    else if (r?.status !== 403) { text = r?.status === 404 ? ERR.not_found : UNAVAILABLE; note = 'Paid item.'; actions = ' '; }
  }
  // Locked items (public build): the demo is open, code and prompts are not served.
  if (locked && !text) { text = tool === 'code' && unlockedHas(it.slug) ? LOCKED_CODE : LOCKED; note = 'Paid item.'; }
  if (locked && !actions) actions = `${me.user ? '' : `<a class="btn" href="#/account" data-next="#/item/${it.slug}">Sign in</a>`}<a class="btn btn-solid" href="#/pricing">Get Lifetime</a>`;
  if (!it.locked) {
    // Free items in the public build list their real files in it.sources: show the code itself, not only the paths.
    if (tool === 'code') text = it.sources ? '/* Copyright (c) 2026 AI Library Hub. Free item: use it in your projects, do not resell it as a library. */\n\n' + (await Promise.all(it.sources.map(async p => `/* ===== ${p} ===== */\n${/\.(html|css|m?js|json|svg|txt|md)$/i.test(p)
      ? await fetch(p).then(r => r.ok ? r.text() : '(not available)').catch(() => '(not available)') : '(binary file: download it from the demo folder)'}`))).join('\n\n')
      : (files || []).join('\n') || null;
    else text = await fetch(`items/${it.slug}/prompts/${tool}.md`).then(r => r.ok ? r.text() : null).catch(() => null);
  }
  if (!text && !it.locked) { text = 'The package for this item has not been written yet. Items marked Live demo carry the full prompt pack.'; note = 'Prototype placeholder.'; }
  $('#sheet-title').textContent = `${titleOf(it)} · ${name}`;
  $('#sheet-body').textContent = text;
  $('#sheet-note').textContent = note;
  $('#sheet-actions').innerHTML = actions.trim();
  $('[data-copy]').hidden = locked;
  sheet.showModal();
}
$('[data-close]').onclick = () => sheet.close();
$('[data-copy]').onclick = async e => {
  try { await navigator.clipboard.writeText($('#sheet-body').textContent); e.target.textContent = 'Copied'; }
  catch { e.target.textContent = 'Copy unavailable'; }
  setTimeout(() => e.target.textContent = 'Copy', 1600);
};
// Sign in / Get Lifetime from the sheet: remember the item, close the dialog and follow the link.
$('#sheet-actions').onclick = e => {
  const a = e.target.closest('a');
  if (!a) return;
  if (a.dataset.next) saveNext(a.dataset.next);
  sheet.close();
};

// Prices are the proposal in docs/PLANO.md, not final. Lifetime is sold at launch; Builder (credits) is phase 2.
// Paying needs an account, so the purchase always has where to land. Signed out, a buy button goes to sign-in and the
// person comes back to Pricing; the server refuses a checkout without a session in the same way.
const FIRST = 'Free account first, then payment';
const payHref = url => (me.user ? `href="${url}"` : 'href="#/account" data-pay');
function pricing() {
  const mine = LANG === 'pt' ? 'BRL' : 'USD';
  const list = (config?.checkout || []).slice().sort((x, y) => (x.currency !== mine) - (y.currency !== mine));
  const via = c => c.currency === 'BRL' ? 'Pix or card, charged in BRL' : c.currency === 'USD' ? 'Card, charged in USD' : c.currency;
  const buy = me.plan === 'lifetime' ? '<button class="btn" type="button" disabled>You already have Lifetime</button>'
    : list.length ? list.map(c => `<div class="buy"><a class="btn btn-solid" ${payHref(`/api/checkout/${encodeURIComponent(c.provider)}`)} data-price="${esc(c.price || '')}" data-cur="${esc(c.currency || '')}">Get Lifetime</a>
        <small><span>${esc(via(c))}</span>${c.price ? ` <b>${esc(c.price)}</b>` : ''}${me.user ? '' : ` <span>${FIRST}</span>`}</small></div>`).join('')
    : '<button class="btn" type="button" disabled>Sales open soon</button>';
  // The amounts on the cards are the ones really charged: with a checkout configured, its price and currency (today BRL
  // through Kiwify); the dollar figures are only the placeholder for when nothing is on sale.
  const life = (list.find(c => c.currency === mine) || list[0])?.price || '';
  const real = /^R\$/.test(life) || mine === 'BRL';
  const b = (config?.builder || [])[0]; // Builder is sold in BRL through Kiwify; without it the card says Coming soon
  const sub = !b ? '<button class="btn" type="button" disabled>Coming soon</button>'
    : me.plan === 'lifetime' ? '<button class="btn" type="button" disabled>Lifetime already includes every prompt</button>'
    : me.plan === 'builder' ? '<button class="btn" type="button" disabled>You already have Builder</button>'
    : `<div class="buy"><a class="btn btn-solid" ${payHref(`/api/checkout/${encodeURIComponent(b.provider)}?plan=builder`)} data-price="${esc(b.price || '')}" data-cur="${esc(b.currency || '')}">Subscribe to Builder</a>
        <small><span>Monthly, charged in BRL. Renews automatically until you cancel.</span>${me.user ? '' : ` <span>${FIRST}</span>`}</small></div>`;
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Pricing</span><h1>Pay once to build. Subscribe to prompt.</h1>
  <p class="lede">Developers usually want the files forever. AI builders usually want a low monthly price. Pick the one that fits how you work.</p></section>
  <div class="plans">
    <article class="plan"><h2>Free</h2><p class="for">Try the library</p><div class="amount">${real ? 'R$ 0' : '$0'}</div>
      <ul><li>Every live demo, no account</li><li>Open items with full code and prompts</li><li>A free account keeps your purchases and access</li></ul>
      <a class="btn" href="#/">Browse the library</a></article>
    <article class="plan pick"><h2>Builder</h2><p class="for">For people who build with AI</p><div class="amount">${b ? esc(b.price || '') : '$12'} <small>per month</small></div>
      <ul><li>250 credits every week</li><li>Unused credits expire at the end of each week</li><li>Prompts for Claude Code, Cursor, Codex and Lovable</li><li>Prompts only: source code and package come with Lifetime</li><li>Prompts you unlock stay yours after you cancel</li><li>Commercial license, client work included</li><li>Cancel any time</li></ul>
      ${sub}</article>
    <article class="plan"><h2>Lifetime</h2><p class="for">For developers and studios</p><div class="amount">${life ? esc(life) : '$149'} <small>${life ? 'one-time payment' : 'once, launch price'}</small></div>
      <ul><li>Every item, code and prompts, no credit limit</li><li>First 7 days: up to 10 items a day</li><li>All future items and updates</li><li>Commercial license, client work included</li>${life ? '' : '<li>$199 after launch</li>'}</ul>
      ${buy}</article>
  </div>
  ${WHY}
  <p class="why-more"><a href="#/why">See the full answer</a></p>
  ${FAQ}`;
  main.querySelectorAll('[data-pay]').forEach(a => a.onclick = () => saveNext('#/pricing'));
  // Signed in, the button leaves for the payment provider through /api/checkout: tell the pixel just before.
  main.querySelectorAll('a[href^="/api/checkout/"]').forEach(a => a.addEventListener('click', () =>
{
    if (!window.fbq) return; // no pixel (declined or blocked): the server makes its own id
    // The same id goes to the pixel and, through ?eid=, to the server, so Meta counts the two reports as one event.
    const eid = crypto.randomUUID(), u = new URL(a.href);
    u.searchParams.set('eid', eid); a.href = u.href;
    const builder = u.searchParams.get('plan') === 'builder', value = priceNumber(a.dataset.price), cur = /^[A-Z]{3}$/.test(a.dataset.cur || '') ? a.dataset.cur : 'BRL';
    px('InitiateCheckout', { content_type: 'product', content_name: builder ? 'Builder' : 'Lifetime', content_ids: [builder ? 'builder' : 'lifetime'], num_items: 1,
      ...(value && { value, currency: cur }) }, { eventID: eid });
  }));
}

// Lessons: short narrated videos on making an item yours. The list is public; a lesson opens when it is free or the account has Lifetime.
// Free lessons are public files under lessons/<id>/; paid ones come from /api/lessons/<id>/ (R2, Lifetime only).
let LESSONS = null;
const lessonList = () => (LESSONS ??= fetch('lessons.json').then(r => (r.ok ? r.json() : [])).catch(() => []));
async function learn(id) {
  const list = await lessonList(), i = list.findIndex(l => l.id === id), l = list[i];
  if (!l) {
    main.innerHTML = `
  <section class="hero"><span class="eyebrow">Lessons</span><h1>Make any item yours.</h1>
    <p class="lede">Short video lessons on using the prompts and the code: change the look, the text and the sections, and take the same page to another line of business. Included in Lifetime. The first lesson is free.</p>
    <p class="note">Lessons are narrated in Portuguese, with captions.</p></section>
  ${list.length ? `<ol class="lessons">${list.map((x, n) => `<li><a href="#/learn/${x.id}"><span class="lessons-n">${n + 1}</span>
    <span class="lessons-t"><b>${esc(x.title)}</b><small>${esc(x.summary)}</small></span>
    <span class="lessons-m"><em>${x.free ? 'Free' : access().all ? 'Included' : 'Lifetime'}</em></span></a></li>`).join('')}</ol>` : '<p class="note">The first lessons are being recorded.</p>'}`;
    return;
  }
  const open = l.free || access().all, base = l.free ? `lessons/${l.id}/` : `/api/lessons/${l.id}/`;
  const steps = open ? await fetch(`${base}text.json`, { credentials: 'same-origin' }).then(r => (r.ok ? r.json() : [])).catch(() => []) : [];
  const prev = list[i - 1], next = list[i + 1];
  main.innerHTML = `
  <section class="hero lesson-head"><a class="back" href="#/learn">All lessons</a><span class="eyebrow"><span>Lesson</span> ${i + 1} / ${list.length}</span><h1>${esc(l.title)}</h1><p class="lede">${esc(l.summary)}</p></section>
  <div class="lesson">
    ${open ? `<video class="lesson-video" controls preload="metadata" playsinline src="${base}video.mp4"><track kind="captions" srclang="pt" label="Português" src="${base}captions.vtt" default></video>`
      : `<div class="lesson-locked"><b>This lesson comes with Lifetime.</b><p>Lifetime unlocks every lesson, plus the code and the prompts of every item.</p>
        <div class="box-actions">${me.user ? '' : `<a class="btn" href="#/account" data-next="#/learn/${l.id}">Sign in</a>`}<a class="btn btn-solid" href="#/pricing">Get Lifetime</a></div></div>`}
    ${steps.length ? `<div class="prose"><h2>In this lesson</h2><ol>${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}
    <nav class="lesson-nav" aria-label="Lessons">${prev ? `<a class="btn" href="#/learn/${prev.id}">Previous lesson</a>` : '<span></span>'}${next ? `<a class="btn btn-solid" href="#/learn/${next.id}">Next lesson</a>` : ''}</nav>
  </div>`;
  main.querySelectorAll('[data-next]').forEach(a => a.onclick = () => saveNext(a.dataset.next));
}

// The common questions: on Pricing, where the doubt comes up, and on the full page at #/why.
const FAQ = (() => {
  const q = (a, b) => `<details><summary>${a}</summary><p>${b}</p></details>`;
  return `<section class="why faq"><h2>Common questions</h2>
    ${q('Do I need to know how to code?', 'Not for the prompts. The lessons show where to click and what to type, one step at a time.')}${q('Which AI tools does it work with?', 'Claude Code, Cursor, Codex and Lovable. Each item has one prompt written for each of them.')}${q('Can I try it before paying?', 'Yes. The free items open in full, with code and prompts, and the first lesson is free.')}
    <details><summary>Can I use it in work for clients?</summary><p><span>Yes, in as many projects as you want. What you cannot do is resell the items as a library.</span> <a href="#/license">Read the license</a></p></details></section>`;
})();

// "Why not just ask the AI?" as a page of its own: the short answer (the same four points Pricing shows), a side-by-side,
// who it is for, what it does not do and the common questions. Reached from the menu.
function why() {
  const row = (a, b, c) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`;
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Why use it</span><h1>Why not just ask the AI?</h1><p class="lede">You can, and you should keep using it. The library is what you hand to it: a finished screen to aim at, instead of a blank prompt.</p></section>
  ${WHY.replace('<h2>Why not just ask the AI?</h2><p class="lede">You can. This is what the library saves you.</p>', '').replace('</ul></section>',
    '<li><b>The same result every time.</b> <span>Ask twice and the AI gives you two different screens. An item is one fixed screen: the one you saw running.</span></li><li><b>A checklist at the end.</b> <span>Every prompt ends with what to check: phone width, errors in the console and reduced motion.</span></li></ul></section>')}
  <section class="why"><span class="eyebrow">Blank prompt or item</span><h2>The same job, started two ways.</h2>
    <div class="cmp-wrap"><table class="cmp"><thead><tr><td></td><th scope="col">Starting from a blank prompt</th><th scope="col">Starting from an item</th></tr></thead><tbody>
      ${row('What you see first', 'A description in your head', 'The screen running, before you spend anything')}${row('The prompt', 'You write it, then rewrite it', 'Written for that screen and for the tool you use')}${row('Rounds of adjustment', 'As many as it takes to get close', 'Mostly your own text, images and colours')}${row('Phone, motion and keyboard', 'Only if you remember to ask', 'Already in the screen and in the checklist')}${row('Without any AI', 'Not an option', 'With Lifetime, you copy the code')}
    </tbody></table></div></section>
  <section class="why"><h2>Who it is for</h2>
    <ul><li><b>You build with AI tools.</b> <span>Lovable, Cursor, Claude Code or Codex: take the prompt of your tool, fill in your brand and send it.</span></li><li><b>You write code.</b> <span>Read the files, with clear paths and pinned versions, and change what you need.</span></li><li><b>You deliver for clients.</b> <span>The license covers commercial and client work, in as many projects as you want.</span></li></ul></section>
  <section class="why"><h2>What it does not do</h2>
    <ul><li><span>It does not write your content. Brands, people and numbers in the demos are fictional: you replace them with yours before publishing.</span></li><li><span>It does not replace your AI tool. The prompts need one; the code, with Lifetime, does not.</span></li></ul></section>
  ${FAQ}
  <div class="why-cta"><a class="btn btn-solid" href="#/">See the free items</a><a class="btn" href="#/learn/01-usar-um-prompt">Watch the first lesson</a><a class="btn" href="#/pricing">See the plans</a></div>`;
}

function license() {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">License</span><h1>Use it in real work.</h1></section>
  <div class="prose">
    <h2>What you can do</h2><p>Use any item in unlimited personal, commercial and client projects. Change the code as much as you need.</p>
    <h2>What you cannot do</h2><p>Resell or redistribute the items as a library, template pack or competing catalog.</p><p>Remove the copyright notices from the source files you pass on.</p>
    <h2>Who owns it</h2><p>The items, their code, design and prompts belong to AI Library Hub. A purchase gives you a license to use them; it does not transfer the library to you. Each download carries a license file with the number of your purchase.</p>
    <h2>Third-party parts</h2><p>Each item lists its dependencies and their licenses. Open-source parts keep their own license and notices.</p>
    <h2>Demo content</h2><p>Brand names, logos, products, people, testimonials, prices and figures in the demos are fictional sample content made to show the layout. They are not affiliated with, sponsored or endorsed by any real company or person, and any resemblance is unintentional. The license covers the layout and the code; it grants no right to use the sample names, logos or images as trademarks. Replace all sample content before you publish, never present sample testimonials as real, and search the trademark office before you adopt any name as your own brand. If someone points out a resemblance to a real brand or person, we will change the item.</p>
  </div>`;
}

// Privacy and terms, in plain words. Every claim was checked against functions/ and migrations/ on 2026-12-01, and the Meta Pixel
// (index.html and px() below) and the server events to Meta (adsSync() below, functions/) were added on 2026-12-04: when the code
// changes what is kept, shared or promised, change the text and its date. Portuguese is in pt.js, one entry per paragraph
// (no inline tags inside a sentence, or the entry stops matching); tools/accounts/test/legal.test.mjs keeps the two in step.
const CONTACT = '<h2>Contact</h2><p><a href="mailto:support@ailibraryhub.com">support@ailibraryhub.com</a></p>';

function privacy() {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Privacy</span><h1>What we keep, and why.</h1><p class="lede">Last updated: December 4, 2026.</p></section>
  <div class="prose">
    <h2>Who is responsible</h2>
    <p>AI Library Hub is run by an independent seller based in Brazil, who is the controller of the personal data described on this page.</p>
    <p>For anything about your data, write to support@ailibraryhub.com.</p>
    <h2>What we collect</h2>
    <ul>
      <li>Account: your e-mail address, which is required to have an account, and your name if you give it.</li>
      <li>Google sign-in: if you choose Continue with Google, we receive your e-mail address, your name and your Google account ID. We do not store your profile picture and we do not access contacts, files or anything else in your Google account.</li>
      <li>Purchases: the payment provider handles your card and we never see the full card number. From what it sends us we keep the order number, the product, the amounts, the currency, the dates and the e-mail used at checkout, plus a log of the payment notices with the order number and that e-mail. A purchase creates an account for the checkout e-mail, and if the account has no name yet, the name used at checkout becomes its name. We do not store your tax ID, phone number or address.</li>
      <li>Use of paid items: we record which paid items an account opens, copies or downloads and, for Builder, which items it unlocks with credits, and when, to detect shared accounts and misuse, to keep the credit balance and, in the future, to pay the authors of each item.</li>
      <li>Sign-in requests: for about two days we keep the e-mail address typed and a one-way hash of the network address, only to deliver the link and to limit repeated requests. For these requests we do not store IP addresses or browser details in readable form.</li>
      <li>Ad measurement, only if you accepted the notice and you have an account: we store in your account the fact that you accepted, your IP address, your browser details, Meta's cookie identifiers and the campaign tags of the ad you came from, so that our server can send Meta the events described under Cookies and browser storage.</li>
    </ul>
    <h2>Cookies and browser storage</h2>
    <p>Our own cookies are only what the site needs to work: one cookie that keeps you signed in for up to 30 days and two short-lived cookies used during sign-in. Your preferences (language, theme and the page to return to after sign-in) are saved in your browser.</p>
    <p>If you accept the notice shown on your first visit, the storefront pages (the catalog, the item pages, the lessons, the pricing and the other pages of this site) also load the Meta Pixel, a tool from Meta, the company behind Facebook and Instagram. Meta then sets cookies and similar identifiers in your browser so that we can measure visits and the results of our ads, and so that our ads can be shown to people who visited the site. If you decline, the pixel is never loaded and nothing is sent to Meta.</p>
    <p>Through the pixel, Meta receives the address of the page you are on and of the page you came from, data about your browser and device, and your IP address, together with four events: a page was opened, an item was viewed, a search was made on the storefront, with the words you typed, and a buy button was clicked. The pixel itself does not send Meta your e-mail, your name or your account ID. If you have a Facebook or Instagram account, Meta may link the visit to it, and it uses this data under its own privacy policy.</p>
    <p>Only if you accepted the notice and you have an account, our server also tells Meta when your account is created, when you go to the checkout and when a purchase is confirmed, with the value and the order number. With each of these events it sends a scrambled (hashed) form of your e-mail and of your account number, your IP address, your browser details and Meta's cookie identifiers, so that Meta can match the event to the ad that brought you. Our server sends nothing to Meta about accounts that did not accept.</p>
    <p>If you accept the notice, we also keep the campaign tags of the ad you came from (the UTM parameters in the address) in your browser for up to 90 days and, if you have an account, in your account, and we pass them to the checkout when you click to buy, so that we know which campaign led to a sale. Without your consent, these tags are not stored.</p>
    <p>The pixel is not loaded inside the live demos, nor when you arrive through a sign-in link.</p>
    <p>You can change your choice at any time with the button below: the site works the same without the pixel. You can also turn off ads based on your activity on other sites in the ad settings of your Facebook or Instagram account.</p>
    <p>If you change your choice to decline, the pixel is removed and, as soon as you are signed in on this browser, our server stops sending these events and erases those stored identifiers from your account.</p>
    <p>Declining also erases the campaign tags from your browser and from your account, and discards any event that was still waiting to be sent.</p>
    <p><button type="button" class="btn" data-ads-choice>Change my choice</button></p>
    <p>Fonts are loaded from Google Fonts, and some live demos load code libraries from the jsDelivr CDN. Your browser contacts those services to download them, so they see your IP address.</p>
    <h2>Why we use it</h2>
    <ul>
      <li>To create your account, sign you in and give you access to what you bought (performance of our contract with you).</li>
      <li>To keep the sales records that tax and consumer law require (legal obligation).</li>
      <li>To detect shared accounts, to protect the site and its buyers against abuse and fraud, and to know which items are used (legitimate interest).</li>
      <li>To measure visits and the results of our ads, and to show our ads to people who visited the site, through the Meta Pixel and, if you have an account, the events our server sends to Meta (only with your consent). You can withdraw it at any time under Cookies and browser storage.</li>
    </ul>
    <p>We do not sell your data and we do not use it to train AI models. Your account and purchase data is not used for advertising or profiling, with one exception that depends on your consent: the Meta Pixel and the events our server sends to Meta, described under Cookies and browser storage. Data received from Google is used only to sign you in and identify your account.</p>
    <h2>Who processes it for us</h2>
    <ul>
      <li>Cloudflare: hosting, database and file storage. As the host, it also processes technical data such as your IP address to deliver and protect the site.</li>
      <li>Resend: delivers the sign-in e-mail. It receives your e-mail address and the sign-in link.</li>
      <li>Google: sign-in, only if you choose Continue with Google, and the fonts mentioned above.</li>
      <li>jsDelivr: delivers the code libraries used by some live demos.</li>
      <li>Kiwify: checkout, payment and refunds. If you are signed in when you click to buy, we pass your e-mail, name and account ID to the checkout so the purchase matches your account. If you accepted the cookie notice, we also pass the campaign tags of the ad you came from. Kiwify collects your payment details under its own privacy policy.</li>
      <li>Meta: the Meta Pixel on the storefront pages, to measure visits and ads. It receives the page address, the browser data and the IP address described under Cookies and browser storage, and it also uses them for its own purposes, under its own privacy policy. If you accepted the notice and you have an account, it also receives from our server the events and identifiers described there.</li>
    </ul>
    <p>These companies may store and process data outside Brazil, including in the United States, because the site, the sign-in e-mail, the checkout and the measurement of visits and ads run on their services. Each one receives only what is described on this page.</p>
    <h2>How long we keep it</h2>
    <ul>
      <li>Sign-in links expire in 20 minutes. Their records are deleted about two days later, when a new sign-in request is processed.</li>
      <li>A session lasts up to 30 days, or until you sign out.</li>
      <li>Account data and the record of items used stay while your account exists. You can ask us to delete them at any time.</li>
      <li>Purchase records are kept for the period required by tax and consumer law, even after the account is deleted.</li>
      <li>Meta Pixel: its cookies stay in your browser for up to about 90 days, or until you delete them. What Meta receives is kept by Meta under its own policy, and we only see totals in the ad reports.</li>
      <li>Ad measurement data in your account (your choice, your IP address, your browser details, Meta's cookie identifiers and the campaign tags) stays until you withdraw your consent or your account is deleted. The IP address and the browser details are replaced by the latest ones as you use the site.</li>
      <li>Events waiting to be sent: when an event from our server fails to reach Meta, we keep it for up to 7 days to send it again. It is discarded after that, or as soon as you withdraw your consent.</li>
    </ul>
    <h2>Your rights</h2>
    <p>You can ask us to confirm whether we hold data about you, to see it, correct it, receive it in a portable format or delete it, to have unnecessary data anonymised or blocked, and to tell you who it was shared with. Brazilian law (LGPD, article 18) gives you these rights. If you are in the European Union, the GDPR gives you equivalent ones, including the right to restrict or object to a use.</p>
    <p>The Meta Pixel and the events our server sends to Meta are the only uses that depend on your consent: they stay off until you accept, and you can withdraw your consent at any time with the button under Cookies and browser storage. The other uses rest on the legal basis shown under Why we use it.</p>
    <p>Write to support@ailibraryhub.com from the e-mail of your account. We answer within 15 days, free of charge. You can change your name yourself on the Account page, and if you signed in with Google you can remove our access in your Google account settings.</p>
    <p>If you are not satisfied with our answer, you can complain to your data protection authority. In Brazil, that is the ANPD.</p>
    <p>As a small processing agent under ANPD Resolution 2/2022, we are not required to appoint a data protection officer and have not appointed one. The e-mail above is the channel for every request.</p>
    <h2>Children</h2>
    <p>The site is intended for adults. We do not knowingly collect data from anyone under 18.</p>
    <h2>Changes to this policy</h2>
    <p>When this policy changes, the date at the top changes too. If we ever want to use your data for a new purpose, we will tell you first and ask for your consent where the law requires it.</p>
    <p>If the seller moves this service to a company of their own, your data goes with it under the same rules, and this page will say so.</p>
    ${CONTACT}
  </div>`;
}

function terms() {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Terms</span><h1>Fair terms, in plain words.</h1><p class="lede">Last updated: December 1, 2026.</p></section>
  <div class="prose">
    <h2>Who we are</h2>
    <p>AI Library Hub is a library of interface components, full screens, source code and AI prompts, run by an independent seller based in Brazil.</p>
    <p>By creating an account or buying, you agree to these terms. The Privacy Policy explains how we handle your data.</p>
    <h2>Your account</h2>
    <p>You sign in with a one-time link sent by e-mail or with Google. There is no password. Whoever controls your e-mail controls your account, so keep it safe.</p>
    <p>An account is for one person. If we find an account being used to share paid content, to attempt fraud or to attack the site, we may suspend it. We will tell you why by e-mail and you can answer us. If we got it wrong, we restore the access.</p>
    <h2>Lifetime access</h2>
    <p>Lifetime is a one-time payment, not a subscription. It unlocks every item in the library, with code and prompts, including the items and updates added later, for as long as the library exists.</p>
    <p>If we ever decide to close the library, we will announce it on the site at least 60 days in advance so you can download what you bought. Your license to what you downloaded continues.</p>
    <h2>What the license allows</h2>
    <p>What you can and cannot do with the items is described on the License page, which is part of these terms.</p>
    <p><a href="#/license">Read the License</a></p>
    <h2>Price and payment</h2>
    <p>Prices are shown on the Pricing page. Payment is processed by Kiwify, which may offer installments under its own terms. The total, including any installment interest, is shown at checkout before you pay.</p>
    <p>Access is unlocked automatically when Kiwify confirms the payment, for the account that uses the same e-mail as the purchase. If the access does not appear, or you paid with a different e-mail, write to us and we will link the purchase to your account.</p>
    <h2>Builder subscription</h2>
    <p>Builder is a monthly subscription. The price shown at checkout is charged every month and it renews automatically until you cancel.</p>
    <p>While a charge is paid you receive 250 credits per week. Weeks are counted from the hour of each charge, not from a weekday: each monthly charge has four weeks, and the fourth runs until the next charge (1,000 credits per charge). Credits you do not use in a week expire when it ends, and the count restarts at every new charge. Credits have no cash value and cannot be carried over or transferred.</p>
    <p>Spending credits on an item unlocks its prompts, and they stay unlocked after the subscription ends, unless the charge in which you unlocked them is refunded or reversed. Unlocking is final: credits spent are not returned. The source code and the package of the items are part of Lifetime, not of Builder.</p>
    <p>You can cancel at any time, with no fee, through the button in the payment e-mail Kiwify sends you, or by writing to us. After you cancel there are no new charges, and your weekly credits continue until the end of the month you already paid.</p>
    <p>Credits run until 5 days after the paid month ends. If the renewal is paid by then, they continue; otherwise they stop until a new payment. What you already unlocked stays.</p>
    <p>We announce a price change at least 30 days in advance. It applies only from the next renewal after the notice, so you can cancel before it.</p>
    <p>Lifetime already opens every item, so credits are not needed with it. Buying Lifetime does not cancel Builder: cancel it through Kiwify.</p>
    <h2>Withdrawal and refunds</h2>
    <p>You can cancel within 7 days of the purchase and receive a full refund, with no need to give a reason, wherever you live and even if you have already downloaded items. Ask through Kiwify, using the link in your purchase e-mail, or write to us.</p>
    <p>For Builder, the 7 days count from the first charge, and we refund it in full even if you spent credits. Whenever a Builder charge is refunded or reversed, the prompts unlocked with that charge close again; those from other charges stay.</p>
    <p>The refund goes back through Kiwify to the payment method you used. When it shows up depends on your bank or card issuer.</p>
    <p>During the 7 days after buying Lifetime you can open up to 10 different items per day. After that there is no limit.</p>
    <p>When a purchase is refunded or disputed with the card issuer, the access and the license that came from it end: stop using the items and delete the code, prompts and files you copied or downloaded. We keep a record of what each account opened, copied and downloaded, and using the items after a refund is a breach of the license.</p>
    <p>We answer any request about a purchase, refund or cancellation within 5 days.</p>
    <h2>AI-made and sample content</h2>
    <p>Many items were created with AI assistance, and we do not promise that such items are protected by copyright. Prompts are instructions for third-party AI tools: results vary by tool and version, and what those tools generate is your responsibility.</p>
    <p>Demos use fictional brands, people and figures, as the License page explains.</p>
    <h2>Problems and responsibility</h2>
    <p>If an item does not work as described, tell us: we will fix it or refund you, as consumer law requires. Test every item before you rely on it in production.</p>
    <p>If you are a consumer, nothing in these terms limits what consumer law makes us answerable for. If you bought for your business and are not a consumer, our total liability is limited to the amount you paid.</p>
    <h2>Availability</h2>
    <p>We work to keep the site online, but we do not promise it will never be interrupted.</p>
    <h2>Changes to these terms</h2>
    <p>When these terms change, the date at the top changes too. We will not change them to take away access you have already paid for.</p>
    <h2>Governing law</h2>
    <p>These terms are governed by the laws of Brazil. If you bought as a consumer, you may bring a claim in the courts of the place where you live.</p>
    ${CONTACT}
  </div>`;
}

// Sign-in card: Google (when configured) or a one-time link by e-mail. No password anywhere.
function signinCard(note = '', noteIsError = false) {
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Sign in or create your account</h1>
  <p class="lede">${config?.google ? 'No password. Continue with Google or get a one-time link by e-mail.' : 'No password. Get a one-time sign-in link by e-mail.'}</p></section>
  <section class="box signin">
    ${note ? `<p class="note${noteIsError ? ' err' : ''}">${parts(note)}</p>` : ''}
    <div class="signin-body">
      ${config?.google ? `<a class="btn btn-solid" href="/api/auth/google?next=${encodeURIComponent(backRoute())}" data-google>Continue with Google</a><p class="or"><span>or</span></p>` : ''}
      <form class="form" data-email novalidate>
        <label for="signin-email">E-mail address</label>
        <div class="form-row"><input class="input" id="signin-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
          <button class="btn ${config?.google ? '' : 'btn-solid'}" type="submit">E-mail me a link</button></div>
        <p class="msg" role="status" aria-live="polite"></p>
      </form>
    </div>
  </section>`;
  const form = $('[data-email]'), msg = $('.msg', form), btn = $('button', form);
  const g = $('[data-google]');
  if (g) g.onclick = () => saveNext(backRoute());
  form.onsubmit = async e => {
    e.preventDefault();
    const email = $('#signin-email').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg(msg, ERR.invalid_email, true);
    btn.disabled = true;
    setMsg(msg, 'Sending the link.');
    saveNext(backRoute());
    const r = await api('/api/auth/email', { method: 'POST', body: { email, lang: LANG } });
    btn.disabled = false;
    if (!r.ok) return setMsg(msg, errParts(r), true);
    if (!$('.signin')) return; // the visitor left the page while the link was being sent
    $('.signin').innerHTML = `<div class="signin-body">
      <h2>Check your inbox</h2>
      <p><span>We sent a sign-in link to</span> <b>${esc(email)}</b><span>.</span></p>
      <p>It expires in 20 minutes and works once.</p>
      ${r.data.devLink && sameSite(r.data.devLink) ? `<p class="note">Development mode: no e-mail was sent.</p><a class="btn btn-solid" href="${esc(r.data.devLink)}">Open the sign-in link</a>` : ''}
      <button class="btn" type="button" data-again>Use another e-mail</button></div>`;
    $('[data-again]').onclick = () => signinCard();
  };
}

async function account(sub) {
  if (!me.user) return signinCard(sub === 'google-error' ? 'Google sign-in did not complete. Try again or use the e-mail link.'
    : sub === 'welcome' ? 'Sign in with the e-mail used at checkout to see your access.'
    : readNext() === '#/pricing' ? 'Sign in or create your free account first. You come back to Pricing to pay, and the purchase goes straight to your account.' : '', sub === 'google-error');
  const a = access(), u = me.user;
  const opened = (me.unlocked || []).map(x => ITEMS.find(y => y.slug === x)).filter(Boolean); // Builder: prompts opened with credits
  const life = (me.entitlements || []).find(e => e.kind === 'lifetime' && !e.revokedAt);
  const waiting = sub === 'welcome' && !a.all;
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Your account</h1></section>
  ${waiting ? '<p class="note notice">Payment received by the platform. Access opens as soon as the confirmation arrives, usually within a minute. This page updates on its own.</p>' : ''}
  <div class="account">
    <section class="box">
      <header><span>Profile</span><span class="price">${PLAN[me.plan] || 'Free'}</span></header>
      <form class="form" data-profile>
        <label for="account-name">Name</label>
        <div class="form-row"><input class="input" id="account-name" maxlength="80" autocomplete="name" value="${esc(u.name || '')}">
          <button class="btn" type="submit">Save</button></div>
        <p class="msg" role="status" aria-live="polite"></p>
      </form>
      <dl class="facts">
        <div><dt>E-mail</dt><dd>${esc(u.email)}</dd></div>
        <div><dt>Plan</dt><dd>${PLAN[me.plan] || 'Free'}</dd></div>
        ${life ? `<div><dt>Lifetime since</dt><dd>${fmtDate(life.startsAt)}</dd></div>` : ''}
        ${a.admin ? '<div><dt>Role</dt><dd>Administrator</dd></div>' : ''}
        <div><dt>Credits</dt><dd>${me.credits ? `<b>${Number(me.credits.balance) || 0}</b> <span>left this week, of</span> ${Number(me.credits.weekly) || 0}` : 'Arrive with the Builder plan'}</dd></div>
      </dl>
    </section>
    <section class="box">
      <header><span>Purchases</span></header>
      <div class="table-wrap">${table(['Date', 'Product', 'Platform', 'Amount', 'Status'], (me.purchases || []).map(p => [
        fmtDate(p.paidAt || p.refundedAt), esc(PRODUCT[p.productCode] || p.productCode || ''), esc(provider(p.provider)), money(p.amountCents, p.currency), esc(STATUS[p.status] || p.status)]), 'No purchases yet.')}</div>
    </section>
  </div>
  ${opened.length ? `<section class="box"><header><span>Prompts unlocked with credits</span></header>
    <ul class="rows">${opened.map(x => `<li><div><b>${esc(titleOf(x))}</b></div><a class="btn" href="#/item/${x.slug}">Open</a></li>`).join('')}</ul></section>` : ''}
  <div class="actions">${a.admin ? '<a class="btn" href="#/admin">Admin panel</a>' : ''}<button class="btn" type="button" data-logout>Sign out</button></div>`;
  takeNext(); // signed in: a return route left by an earlier sign-in attempt is spent
  const form = $('[data-profile]'), msg = $('.msg', form), save = $('button[type="submit"]', form);
  form.onsubmit = async e => {
    e.preventDefault();
    const name = $('#account-name').value.trim();
    if (!name || name.length > 80) return setMsg(msg, 'Enter a name with 1 to 80 characters.', true);
    save.disabled = true;
    const r = await api('/api/me', { method: 'PATCH', body: { name } });
    save.disabled = false;
    if (!r.ok) return setMsg(msg, errParts(r), true);
    if (r.data?.user) me = r.data;
    setMsg(msg, 'Saved.');
  };
  $('[data-logout]').onclick = async () => {
    await api('/api/auth/logout', { method: 'POST', body: {} });
    me = { user: null };
    paintHeader();
    route();
  };
  // Kiwify thank-you page: the webhook usually lands within seconds; check every 5 s for 2 minutes.
  if (waiting) {
    const until = Date.now() + 120000, here = location.hash;
    timer = setInterval(async () => {
      const r = await api('/api/me');
      if (location.hash !== here) return; // the visitor moved on while the call was out: never pull them back
      if (r.ok && r.data?.user) me = r.data;
      if (access().all || Date.now() > until) { clearInterval(timer); paintHeader(); location.replace('#/account'); }
    }, 5000);
  }
}

let verifying = '';
async function signin(token, confirmed = false) {
  if (!token) return signinCard();
  if (verifying === token) return; // the link works once: never post it twice
  verifying = token;
  main.innerHTML = '<section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Signing you in</h1></section>';
  const r = await api('/api/auth/verify', { method: 'POST', body: confirmed ? { token, confirm: true } : { token } });
  verifying = '';
  // Link opened in another browser than the one that asked for it: show whose account it opens and wait for a click.
  if (r.status === 409 && r.data?.error === 'confirm') {
    main.innerHTML = `
    <section class="hero"><span class="eyebrow">Account</span><h1 class="page-title">Confirm the sign-in</h1>
    <p class="lede">This link was opened in a different browser from the one that asked for it.</p></section>
    <section class="box signin"><div class="signin-body">
      <p><span>This link signs in to the account</span> <b>${esc(r.data.email || '')}</b><span>.</span></p>
      <p>Continue only if this is your e-mail address. If someone sent you this link, do not continue.</p>
      <button class="btn btn-solid" type="button" data-confirm>Continue</button>
    </div></section>`;
    $('[data-confirm]').onclick = () => signin(token, true);
    return;
  }
  if (!r.ok) return signinCard(r.data?.error === 'invalid_token' ? ERR.invalid_token : errParts(r), true);
  await loadSession();
  location.replace(takeNext() || '#/account'); // replace: the token leaves the history
}

async function admin() {
  // For anyone who is not an administrator this address behaves like one that does not exist: the library, and the
  // address bar goes back to the home. The data itself is guarded on the server (every /api/admin/* checks the session).
  if (!access().admin) { history.replaceState(null, '', '#/'); lastRoute = '#/'; return route(); }
  main.innerHTML = `
  <section class="hero"><span class="eyebrow">Admin</span><h1 class="page-title">Sales and access</h1></section>
  <div class="stats" data-stats><p class="msg">Loading.</p></div>
  <div class="admin">
    <section class="box grant-box"><header><span>Grant Lifetime</span></header>
      <form class="form" data-grant>
        <label for="grant-email">E-mail address</label><input class="input" id="grant-email" type="email" required autocomplete="off">
        <label for="grant-note">Note</label><input class="input" id="grant-note" maxlength="200" placeholder="Reason, visible only to administrators">
        <div class="form-row"><button class="btn btn-solid" type="submit">Grant Lifetime</button></div>
        <p class="msg" role="status" aria-live="polite"></p>
      </form></section>
    <section class="box"><header class="tools"><span>Users</span><input class="search" type="search" placeholder="Search by e-mail or name" aria-label="Search users"></header>
      <div class="table-wrap" data-users><p class="msg">Loading.</p></div></section>
    <section class="box"><header><span>Use of paid items</span></header><div class="table-wrap" data-usage><p class="msg">Loading.</p></div></section>
    <section class="box"><header><span>Sales</span></header><div class="table-wrap" data-sales><p class="msg">Loading.</p></div></section>
    <section class="box"><header><span>Webhook events</span></header><div class="table-wrap" data-events><p class="msg">Loading.</p></div></section>
  </div>`;
  // Each block loads on its own; a block that fails shows why. Nothing renders if the page changed meanwhile.
  const seq = {}; // per block: only the latest answer draws (a slow early search must not overwrite a later one)
  const fill = async (sel, path, render) => {
    const n = (seq[sel] = (seq[sel] || 0) + 1);
    const r = await api(path), el = $(sel);
    if (!el || n !== seq[sel]) return;
    if (r.status === 401) { me = { user: null }; paintHeader(); }
    el.innerHTML = r.ok ? render(r.data) : `<p class="msg err">${parts(errParts(r))}</p>`;
  };
  const stats = () => fill('[data-stats]', '/api/admin/summary', s => {
    const sales = s.sales || {}, last = typeof s.lastEvent === 'string' ? s.lastEvent : s.lastEvent?.receivedAt;
    const rev = (s.revenue || []).map(x => `<span>${money(x.cents, x.currency)}</span>`).join('') || money(0, LANG === 'pt' ? 'BRL' : 'USD');
    return [[s.users, 'Users'], [s.lifetime, 'Lifetime'], [sales.paid, 'Paid sales'], [(sales.refunded || 0) + (sales.chargeback || 0), 'Refunds and chargebacks']]
      .map(([n, l]) => `<div class="stat"><b>${Number(n) || 0}</b><span>${l}</span></div>`).join('')
      + `<div class="stat"><b class="small">${rev}</b><span>Revenue</span></div>`
      + `<div class="stat"><b class="small">${last ? fmtTime(last) : '<span>None</span>'}</b><span>Last webhook</span></div>`;
  });
  const users = (q = '') => fill('[data-users]', `/api/admin/users?limit=200&q=${encodeURIComponent(q)}`, d => table(
    ['E-mail', 'Name', 'Plan', 'Created', 'Last sign-in', 'Access'],
    (d.users || []).map(u => [esc(u.email), esc(u.name || ''), PLAN[u.plan] || esc(u.plan), fmtDate(u.createdAt), fmtTime(u.lastLoginAt),
      (u.grants || []).map(g => `<span class="grant" title="${esc(g.note || '')}"><span>${KIND[g.kind] || esc(g.kind)}</span> <small>${SOURCE[g.source] || esc(g.source)}</small>
        <button class="btn btn-mini" type="button" data-revoke="${esc(g.id)}" aria-label="${esc(t('Revoke'))}: ${esc(u.email)}">Revoke</button></span>`).join('')])));
  const usage = () => fill('[data-usage]', '/api/admin/usage?limit=200', d => table(
    ['E-mail', 'Items', 'Code opened', 'Prompts copied', 'Downloads', 'First use', 'Last use', 'Refund'],
    (d.usage || []).map(x => [esc(x.email), Number(x.items) || 0, Number(x.codes) || 0, Number(x.prompts) || 0, Number(x.downloads) || 0, fmtTime(x.firstAt), fmtTime(x.lastAt),
      x.refunded ? '<span class="flag">Refunded</span>' : ''])));
  const sales = () => fill('[data-sales]', '/api/admin/sales?limit=200', d => table(
    ['Date', 'E-mail', 'Product', 'Platform', 'Amount', 'Net', 'Status', 'Order'],
    (d.sales || []).map(s => [fmtTime(s.paidAt || s.refundedAt), esc(s.email), esc(PRODUCT[s.productCode] || s.productCode || ''), esc(provider(s.provider)),
      money(s.amountCents, s.currency), money(s.netCents, s.currency), STATUS[s.status] || esc(s.status), `<code>${esc(s.orderId || '')}</code>`])));
  const events = () => fill('[data-events]', '/api/admin/events?limit=200', d => table(
    ['Received', 'Platform', 'Event', 'Order', 'E-mail', 'Outcome', 'Detail'],
    (d.events || []).map(v => [fmtTime(v.receivedAt), esc(provider(v.provider)), esc(v.eventType || ''), `<code>${esc(v.orderId || '')}</code>`, esc(v.email || ''),
      `<span class="${/^(rejected|error|unmatched|processing)$/.test(v.outcome) ? 'flag' : ''}">${OUTCOME[v.outcome] || esc(v.outcome)}</span>`, esc(v.detail || '')])));
  stats(); users(); usage(); sales(); events();

  const search = $('.admin .search');
  let wait = 0;
  search.oninput = () => { clearTimeout(wait); wait = setTimeout(() => users(search.value.trim()), 300); };
  $('[data-users]').onclick = async e => {
    const b = e.target.closest('[data-revoke]');
    if (!b || !confirm(t('Revoke this access? The person loses the paid items at once.'))) return;
    const reason = prompt(t('Reason for the revocation (optional)'), '');
    if (reason === null) return;
    b.disabled = true;
    const r = await api('/api/admin/revoke', { method: 'POST', body: { entitlementId: b.dataset.revoke, reason: reason.trim() } });
    if (!r.ok) { b.disabled = false; return alert(errParts(r).map(t).join(' ')); }
    users(search.value.trim()); stats();
  };
  const form = $('[data-grant]'), msg = $('.msg', form), give = $('button[type="submit"]', form);
  form.onsubmit = async e => {
    e.preventDefault();
    if (give.disabled) return;
    const email = $('#grant-email').value.trim(), note = $('#grant-note').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setMsg(msg, ERR.invalid_email, true);
    if (!confirm(`${t('Grant Lifetime to')} ${email}?`)) return;
    give.disabled = true;
    const r = await api('/api/admin/grant', { method: 'POST', body: { email, note } });
    give.disabled = false;
    if (!r.ok) return setMsg(msg, errParts(r), true);
    setMsg(msg, 'Lifetime granted.');
    form.reset();
    users(search.value.trim()); stats();
  };
}

// Meta Pixel (loaded by index.html, storefront only). Every call is guarded: with the script blocked the site works the same.
// No personal data in any event: no e-mail, no name, no account id.
const px = (...a) => { if (window.fbq) window.fbq('track', ...a); };
// "R$ 1.497,00" or "$12" -> 1497 or 12; null when the text has no number (the same rule as priceNumber in functions/_lib/meta.ts)
const priceNumber = s => { const m = String(s || '').match(/\d[\d.,]*/); if (!m) return null; let n = m[0].replace(/[.,]$/, ''); n = /[.,]\d{2}$/.test(n) ? n.slice(0, -3).replace(/[.,]/g, '') + '.' + n.slice(-2) : n.replace(/[.,]/g, ''); const v = Number(n); return v > 0 ? v : null; }; // px(name, params, { eventID }) de-duplicates with the server
// The account carries the same choice (POST /api/ads/consent), because the server reports sign-up, checkout and purchase to Meta
// only for accounts that accepted. Sent when signed in, once per choice and identifiers, and never waited for. A choice stays
// in localStorage (adsPending = { c, at }) until the server answers ok: a failed or unanswered call is sent again while the page
// stays open (5 s, 15 s, 45 s... up to 5 min), on the next page load and on the next sign-in (loadSession calls adsSync).
// Search: the words typed in the storefront search, once the typing settles and only with the pixel loaded (consent).
let pxSearchWait, pxSearched = '';
const pxSearch = q => {
  clearTimeout(pxSearchWait); q = q.trim().slice(0, 100); if (q.length < 2) return;
  pxSearchWait = setTimeout(() => { if (window.fbq && q !== pxSearched) { pxSearched = q; px('Search', { search_string: q }); } }, 1200);
};
// Campaign tags of the ad that brought the visitor (?utm_source=... in the address). Before consent they live only in this
// variable; after Accept the first ones seen are kept for 90 days in localStorage (adsUtm) and go to the account with the choice.
// fbclid is left alone: the pixel reads it from the address and writes its own _fbc cookie once it is loaded.
const utmArrival = (() => {
  const q = new URLSearchParams(location.search), u = {};
  for (const k of ['source', 'medium', 'campaign', 'content', 'term']) { const v = (q.get('utm_' + k) || '').replace(/[^\x20-\x7e]/g, '').trim().slice(0, 120); if (v) u[k] = v; }
  return Object.keys(u).length ? u : null;
})();
function adsUtm() { // only called with consent
  try {
    let s = JSON.parse(localStorage.getItem('adsUtm') || 'null');
    if (!s || !(Date.now() - s.at < 90 * 864e5)) { // none, or older than 90 days: this arrival is the first touch
      s = utmArrival && { ...utmArrival, at: Date.now() };
      if (s) localStorage.setItem('adsUtm', JSON.stringify(s)); else localStorage.removeItem('adsUtm');
    }
    if (!s) return;
    const { at, ...utm } = s; return utm;
  } catch {}
}
const adsCookie = n => document.cookie.match(new RegExp(`(?:^|; )${n}=([^;]*)`))?.[1];
let adsSent = '', adsTries = 0, adsRetry;
function adsSync() {
  let c; try { c = localStorage.getItem('adsConsent'); } catch {}
  if (!me.user || (c !== 'yes' && c !== 'no')) return;
  const utm = c === 'yes' && adsUtm();
  const body = c === 'yes' ? { consent: true, fbp: adsCookie('_fbp'), fbc: adsCookie('_fbc'), ...(utm && { utm }) } : { consent: false };
  const key = `${me.user.id || me.user.email}|${JSON.stringify(body)}`;
  if (key === adsSent) return;
  adsSent = key; clearTimeout(adsRetry);
  // keepalive: declining reloads the page right after, and the call must still leave
  fetch('/api/ads/consent', { method: 'POST', credentials: 'same-origin', keepalive: true, signal: AbortSignal.timeout?.(15000),
    headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    .then(async r => { if (!r.ok || !(await r.json())?.ok) throw r.status; })
    .then(() => { // the server has it: nothing left to deliver for this choice
      adsTries = 0;
      try { if (JSON.parse(localStorage.getItem('adsPending') || 'null')?.c === c) localStorage.removeItem('adsPending'); } catch {}
    }, s => {
      if (adsSent === key) adsSent = ''; // not delivered: the next adsSync() sends it again
      if (s >= 400 && s < 500 && s !== 429) return; // refused (signed out, bad request): the next page load or sign-in tries again
      adsRetry = setTimeout(adsSync, Math.min(5000 * 3 ** adsTries++, 300000)); // network, timeout, 5xx, 429
    });
}
// Consent: the pixel stays off until the visitor accepts this notice. The choice lives in localStorage (adsConsent = yes | no);
// index.html loads the pixel on later visits only when it is yes. The privacy page has a button that asks again.
const adsChoice = () => { try { return localStorage.getItem('adsConsent'); } catch { return 'no'; } };
function adsNotice() {
  if (document.getElementById('consent')) return;
  const el = document.createElement('div'); el.id = 'consent'; el.setAttribute('role', 'region'); el.setAttribute('aria-label', 'Cookies');
  el.innerHTML = `<p>We use cookies to measure visits and ads. Do you accept?</p>
    <p class="consent-actions"><a href="#/privacy">Privacy Policy</a><button type="button" class="btn" data-ads="no">Decline</button><button type="button" class="btn" data-ads="yes">Accept</button></p>`;
  el.addEventListener('click', e => {
    const v = e.target.closest('[data-ads]')?.dataset.ads; if (!v) { if (e.target.closest('a')) el.dataset.keep = '1'; return; }
    const was = adsChoice();
    try { localStorage.setItem('adsConsent', v); localStorage.setItem('adsPending', JSON.stringify({ c: v, at: Date.now() })); if (v !== 'yes') localStorage.removeItem('adsUtm'); } catch {}
    el.remove();
    if (v === 'yes') { adsUtm(); window.kxPixel?.(); setTimeout(adsSync, 2500); } // after the pixel has set its _fbp cookie
    else adsSync();
    if (v !== 'yes' && (was === 'yes' || window.fbq)) { // withdrawn: drop Meta's cookies and reload so the script is gone
      for (const c of ['_fbp', '_fbc']) for (const d of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname.replace(/^www\./, '')]) document.cookie = `${c}=; max-age=0; path=/${d}`;
      location.reload();
    }
  });
  document.body.append(el);
}
if (!adsChoice()) adsNotice(); else if (adsChoice() === 'yes') adsUtm();
document.addEventListener('click', e => { if (e.target.closest('[data-ads-choice]')) adsNotice(); });
let pxAt; // last address reported; index.html already sent the PageView of the first load

function route() {
  clearInterval(timer);
  const [, page, slug] = location.hash.split('/');
  // route() also runs again when the session answers late: count a page once per address, and never a sign-in link (token).
  const moved = location.hash !== pxAt, first = pxAt === undefined; pxAt = location.hash;
  if (moved && page !== 'signin') {
    if (!first) px('PageView');
    const it = page === 'item' && ITEMS.find(x => x.slug === slug);
    if (it) px('ViewContent', { content_ids: [slug], content_type: 'product', content_name: it.title, content_category: it.kind });
  }
  if (page !== 'account' && page !== 'signin') lastRoute = location.hash || '#/';
  const nav = ['pricing', 'license', 'admin', 'privacy', 'terms', 'learn', 'why'].includes(page) ? page : page === 'account' || page === 'signin' ? '' : 'explore';
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (page === 'item') item(slug); else if (page === 'pricing') pricing(); else if (page === 'license') license();
  else if (page === 'privacy') privacy(); else if (page === 'terms') terms(); else if (page === 'learn') learn(slug); else if (page === 'why') why();
  else if (page === 'account') account(slug); else if (page === 'signin') signin(slug); else if (page === 'admin') admin(); else explore();
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', route);

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('[data-theme-btn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.themeBtn === t));
  try { localStorage.setItem('theme', t); } catch {}
}
document.querySelectorAll('[data-theme-btn]').forEach(b => b.onclick = () => setTheme(b.dataset.themeBtn));
let saved = null; try { saved = localStorage.getItem('theme'); } catch {}
const forced = new URLSearchParams(location.search).get('theme'); // compare.html pins one theme per frame
if (forced) document.documentElement.dataset.theme = forced === 'earth' ? 'earth' : 'dark';
else setTheme(saved === 'earth' ? 'earth' : 'dark');
document.querySelectorAll('[data-brand]').forEach(n => n.textContent = BRAND); // plain-text mentions only; the header logo is markup
document.querySelectorAll('[data-lang]').forEach(b => {
  b.setAttribute('aria-pressed', b.dataset.lang === LANG);
  b.onclick = () => { try { localStorage.setItem('lang', b.dataset.lang); } catch {} location.reload(); };
});
// Portuguese: every text node and label that enters the page goes through the table. No match = stays in English.
if (PT) {
  const kind = k => PT.ui[k] || k;
  const say = s => {
    const k = s.trim(); if (!k) return s;
    let m, out = PT.ui[k];
    if (!out && (m = k.match(/^(\d+) of (\d+) items$/))) out = `${m[1]} de ${m[2]} itens`;
    if (!out && (m = k.match(/^(\d+) credits$/))) out = `${m[1]} créditos`;
    if (!out && (m = k.match(/^\/ (.+?) \/ (.+)$/))) out = `/ ${kind(m[1])} / ${m[2]}`;
    if (!out && (m = k.match(/^Try again in (\d+) (second|minute)s?\.$/))) out = `Tente novamente em ${m[1]} ${m[2] === 'second' ? 'segundo' : 'minuto'}${m[1] === '1' ? '' : 's'}.`;
    return out ? s.replace(k, out) : s;
  };
  const walk = root => {
    if (root.nodeType === 3) { root.nodeValue = say(root.nodeValue); return; }
    if (root.nodeType !== 1) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const v = say(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    for (const el of [root, ...root.querySelectorAll('[placeholder],[aria-label]')])
      for (const a of ['placeholder', 'aria-label']) if (el.hasAttribute?.(a)) el.setAttribute(a, say(el.getAttribute(a)));
  };
  walk(document.body);
  new MutationObserver(list => list.forEach(m => m.addedNodes.forEach(walk))).observe(document.body, { childList: true, subtree: true });
  document.title = `${BRAND} · Interfaces prontas para publicar ou pedir à IA`;
}
// Session and catalog load together; the page draws once both are in.
const session = loadSession();
// catalog.json (node tools/build-catalog.mjs) lists the items that really exist; it overrides and extends the planned list above.
fetch('catalog.json').then(r => r.ok ? r.json() : []).catch(() => []).then(async real => {
  for (const r of real) {
    const i = ITEMS.findIndex(x => x.slug === r.slug);
    if (i >= 0) Object.assign(ITEMS[i], r);
    else if (r.title && KINDS[r.kind] && CREDITS[r.tier]) ITEMS.push({ blurb: '', tags: [], ...r });
  }
  // Real items first. Then the featured ones in their written order, then the new ones, then everything else with the types
  // taking turns (one page, one section, one animation...), newest first inside a type, so the grid never opens as a wall of one kind.
  const ORDER = ['page', 'section', 'animation', '3d', 'component', 'background', 'system'];
  const pos = new Map(ITEMS.map((it, i) => [it.slug, i])), turn = new Map(), seen = {};
  [...ITEMS].sort((a, b) => pos.get(b.slug) - pos.get(a.slug)).forEach(it => { seen[it.kind] = (seen[it.kind] || 0) + 1; turn.set(it.slug, seen[it.kind] * ORDER.length + ORDER.indexOf(it.kind)); });
  const feat = it => { const i = FEATURED.indexOf(it.slug); return i < 0 ? FEATURED.length : i; };
  ITEMS.sort((a, b) => !!b.demo - !!a.demo || feat(a) - feat(b) || isNew(b) - isNew(a) || turn.get(a.slug) - turn.get(b.slug));
  // The catalog never waits long for the account API: after 2.5 s the page draws signed out and redraws when it answers.
  const ready = await Promise.race([session.then(() => true), new Promise(ok => setTimeout(ok, 2500, false))]);
  route();
  if (!ready) session.then(route);
});
