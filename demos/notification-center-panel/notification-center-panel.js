'use strict';

/* ==========================================================================
   Notification Center Panel
   Bell with unread badge, tabbed panel, read / archive / swipe, undo,
   timed arrivals in the demo, and a single ring when something new lands.
   ========================================================================== */
(() => {
  /* ---------- Options ---------- */
  const ROOT_SELECTOR = '[data-notification-center]';
  const HOST_SELECTOR = '[data-nc-host]';           // observed to pause arrivals off screen
  const IGNORE_OUTSIDE = '[data-nc-ignore-outside]'; // clicks here do not close the panel
  const PHONE_QUERY = '(max-width:640px)';           // must match the full-screen media query in the CSS
  const OPEN_ON_LOAD = true;       // open the panel on load when not on a phone (no focus is moved)
  const PANEL_MS = 240;            // panel fade and scale, written to --nc-panel-ms
  const LEAVE_MS = 320;            // row slide-out, written to --nc-leave
  const STAGGER_MS = 45;           // keep in sync with --nc-stagger
  const RING_MS = 900;             // keep in sync with --nc-ring-ms
  const POP_MS = 500;
  const FLASH_MS = 1800;
  const FIRST_ARRIVAL_MS = 2600;
  const ARRIVAL_MS = 9000;
  const SNACK_MS = 5000;
  const LOAD_MS = 900;
  const TICK_MS = 30000;           // refresh of the "time ago" labels
  const SWIPE_START_PX = 8;
  const SWIPE_ARM_RATIO = 0.32;    // share of the row width that arms the archive
  const SWIPE_ARM_MIN_PX = 80;
  const BADGE_CAP = 9;
  const MAX_ITEMS = 30;
  const TODAY_HOURS = 20;          // younger items go to the Today group
  const FADE_END_PX = 4;           // scroll distance from the bottom that counts as "at the end"

  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const t = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  // Translates a template first, then fills its single {placeholder}.
  const fill = (template, value) => t(template).replace(/\{\w+\}/, () => String(value));
  // Counts of one use their own sentence so languages with singular forms read correctly.
  const count = (n, one, template) => (n === 1 ? t(one) : fill(template, n));

  /* ---------- Content (fictional) ---------- */
  const PEOPLE = {
    ic: { name: 'Inês Caldeira', initials: 'IC', a1: '#FDA4AF', a2: '#F43F5E' },
    tb: { name: 'Theo Brandt', initials: 'TB', a1: '#7DD3FC', a2: '#38BDF8' },
    km: { name: 'Kenji Moreau', initials: 'KM', a1: '#C4B5FD', a2: '#8B5CF6' },
    ar: { name: 'Aiyana Ruiz', initials: 'AR', a1: '#FDE68A', a2: '#F59E0B' },
    ml: { name: 'Mateo Lindqvist', initials: 'ML', a1: '#6EE7B7', a2: '#10B981' },
    po: { name: 'Priya Okafor', initials: 'PO', a1: '#F9A8D4', a2: '#EC4899' },
    lv: { name: 'Lena Vasquez', initials: 'LV', a1: '#A5F3FC', a2: '#06B6D4' },
    oh: { name: 'Omar Haddad', initials: 'OH', a1: '#FCD34D', a2: '#F97316' },
    sb: { name: 'Sofia Brandão', initials: 'SB', a1: '#FBCFE8', a2: '#DB2777' },
    rm: { name: 'Ravi Menon', initials: 'RM', a1: '#BAE6FD', a2: '#0EA5E9' },
    hs: { name: 'Hana Sato', initials: 'HS', a1: '#DDD6FE', a2: '#7C3AED' },
    df: { name: 'Diego Ferraz', initials: 'DF', a1: '#BBF7D0', a2: '#22C55E' },
  };

  // tab: the filter the kind belongs to besides All; title: headline template, {name} is the actor
  const KINDS = {
    mention: { tab: 'mentions', icon: 'at', title: '{name} mentioned you' },
    reply: { tab: 'mentions', icon: 'reply', title: '{name} replied to your comment' },
    invite: { tab: 'all', icon: 'calendar', title: '{name} invited you to collaborate' },
    request: { tab: 'all', icon: 'key', title: '{name} asked for access' },
    share: { tab: 'all', icon: 'link', title: '{name} shared a page with you' },
    like: { tab: 'all', icon: 'heart', title: '{name} liked your comment' },
    system: { tab: 'system' },
  };

  const CTAS = {
    invite: [{ label: 'Accept', primary: true, done: 'Invite accepted', ok: true }, { label: 'Decline', done: 'Invite declined' }],
    request: [{ label: 'Approve', primary: true, done: 'Access granted', ok: true }, { label: 'Deny', done: 'Request denied' }],
    card: [{ label: 'Update card', primary: true, done: 'Card updated', ok: true }],
  };

  const SEED = [
    { kind: 'mention', who: 'ic', target: 'Launch checklist', quote: '@jordan can you sign off the pricing copy before Thursday’s review?', age: 4 * MIN, unread: true },
    { kind: 'system', icon: 'rocket', tone: 'sky', label: 'Deploys', text: 'Deploy v3.8.2 reached production in 2 min 14 s.', age: 26 * MIN, unread: true },
    { kind: 'invite', who: 'tb', target: 'Q3 launch board', cta: 'invite', age: HOUR + 12 * MIN, unread: true },
    { kind: 'reply', who: 'km', target: 'Pricing page v2', quote: 'Agreed, let’s drop the annual toggle from the hero.', age: 2 * HOUR + 5 * MIN },
    { kind: 'system', icon: 'card', tone: 'rose', label: 'Billing', text: 'Payment for invoice VQ-2041 failed. Update your card to keep Pro features.', cta: 'card', age: 3 * HOUR + 40 * MIN, unread: true },
    { kind: 'like', who: 'ar', title: '{name} liked your update', target: 'Weekly sync notes', age: 5 * HOUR },
    { kind: 'request', who: 'ml', target: 'Revenue forecast', cta: 'request', age: DAY + 3 * HOUR },
    { kind: 'system', icon: 'shield', tone: 'amber', label: 'Security', text: 'New sign-in from a desktop browser in Lisbon. Not you? Review your active sessions.', age: 2 * DAY + 2 * HOUR },
    { kind: 'share', who: 'po', target: 'Brand voice guide', age: 3 * DAY + 5 * HOUR },
  ];

  const OLDER = [
    { kind: 'mention', who: 'lv', target: 'Hiring plan', quote: 'Looping in @jordan for the design interview slots.', age: 6 * DAY + 4 * HOUR },
    { kind: 'system', icon: 'database', tone: 'sky', label: 'Backups', text: 'Nightly backup completed: 14.2 GB across 3 workspaces.', age: 8 * DAY },
    { kind: 'share', who: 'oh', target: 'Q2 retro notes', age: 12 * DAY + 6 * HOUR },
  ];

  const INCOMING = [
    { kind: 'mention', who: 'sb', target: 'Release notes', quote: '@jordan can you confirm the changelog wording?' },
    { kind: 'system', icon: 'link', tone: 'sky', label: 'Integrations', text: 'The orders webhook is healthy again after 3 retries.' },
    { kind: 'reply', who: 'rm', target: 'Onboarding flow', quote: 'Shipped the tooltip fix, take a look when you can.' },
    { kind: 'request', who: 'hs', target: 'Launch board', cta: 'request' },
    { kind: 'system', icon: 'key', tone: 'amber', label: 'Security', text: 'Your CI deploy key expires in 7 days. Rotate it to avoid failed builds.' },
    { kind: 'like', who: 'df', target: 'Launch checklist' },
    { kind: 'system', icon: 'chart', tone: 'sky', label: 'Reports', text: 'Weekly report is ready: 38 tasks closed, up 12% on last week.' },
  ];

  const EMPTY = {
    unread: ['Nothing unread', 'Turn off Unread only to see everything in this tab.'],
    all: ['You’re all caught up', 'New mentions, invites and system alerts will land here.'],
    mentions: ['No mentions yet', 'When a teammate mentions you or replies to your comment, it shows up here.'],
    system: ['No system alerts', 'Billing, security and integration updates will appear here.'],
  };

  /* ---------- Helpers ---------- */
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }
  function icon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'nc-ic');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#nc-i-' + name);
    svg.append(use);
    return svg;
  }
  function setIcon(button, name) {
    const use = button.querySelector('use');
    if (use) use.setAttribute('href', '#nc-i-' + name);
  }
  function timeAgo(at) {
    const d = Math.max(0, Date.now() - at);
    if (d < MIN) return t('Just now');
    if (d < HOUR) return fill('{n} min ago', Math.floor(d / MIN));
    if (d < DAY) return fill('{n} h ago', Math.floor(d / HOUR));
    if (d < 2 * DAY) return t('Yesterday');
    return fill('{n} days ago', Math.floor(d / DAY));
  }

  function init(root) {
    const q = s => root.querySelector(s);
    const bell = q('[data-nc-bell]');
    const badge = q('[data-nc-badge]');
    const panel = q('[data-nc-panel]');
    if (!bell || !badge || !panel) return null;

    const headCount = q('[data-nc-head-count]');
    const markAllBtn = q('[data-nc-mark-all]');
    const closeBtn = q('[data-nc-close]');
    const tablist = q('[role="tablist"]');
    const tabs = [...root.querySelectorAll('.nc-tab')];
    const indicator = q('[data-nc-indicator]');
    const unreadSwitch = q('[data-nc-unread-only]');
    const scroller = q('.nc-panel__scroll');
    const groups = {
      today: q('[data-nc-group="today"]'),
      earlier: q('[data-nc-group="earlier"]'),
    };
    const lists = { today: groups.today.querySelector('.nc-list'), earlier: groups.earlier.querySelector('.nc-list') };
    const empty = q('[data-nc-empty]');
    const emptyTitle = q('[data-nc-empty-title]');
    const emptyText = q('[data-nc-empty-text]');
    const loadBtn = q('[data-nc-load]');
    const loadLabel = q('[data-nc-load-label]');
    const loadEnd = q('[data-nc-load-end]');
    const snack = q('[data-nc-snack]');
    const snackText = q('[data-nc-snack-text]');
    const undoBtn = q('[data-nc-undo]');
    const live = q('[data-nc-live]');
    const arrivalsSwitch = document.querySelector('[data-nc-arrivals]');
    const arrivalsHelp = document.querySelector('[data-nc-arrivals-help]');
    const testBtn = document.querySelector('[data-nc-test]');
    const host = root.closest(HOST_SELECTOR) || root;

    root.style.setProperty('--nc-panel-ms', PANEL_MS + 'ms');
    root.style.setProperty('--nc-leave', LEAVE_MS + 'ms');

    const ac = new AbortController();
    const on = (target, type, fn, opts) => target && target.addEventListener(type, fn, { ...opts, signal: ac.signal });
    const mq = query => (typeof window.matchMedia === 'function' ? window.matchMedia(query) : null);
    const reduceMq = mq('(prefers-reduced-motion: reduce)');
    const phoneMq = mq(PHONE_QUERY);
    const reduced = () => !!(reduceMq && reduceMq.matches);
    const isPhone = () => !!(phoneMq && phoneMq.matches);

    const items = [];
    const byId = new Map();
    let nextId = 1;
    let currentTab = 'all';
    let unreadOnly = false;
    let isOpen = false;
    let prevUnread = null;
    let loading = false;
    let loaded = false;
    let poolIndex = 0;
    let undoRec = null;
    let suppressClickUntil = 0;
    let drag = null;
    let arrivalsOn = !reduced();
    let pageVisible = !document.hidden;
    let onScreen = true;
    const timers = new Set();
    let arrivalTimer = 0, tickTimer = 0, panelTimer = 0, ringTimer = 0, popTimer = 0, snackTimer = 0, liveTimer = 0;

    const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };

    // The list fades out at the bottom edge while more rows are below.
    function syncFade() {
      const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - FADE_END_PX;
      scroller.classList.toggle('is-at-end', atEnd);
    }

    /* ---------- Rows ---------- */
    function buildRow(rec) {
      const d = rec.data;
      const kind = KINDS[d.kind];
      const li = el('li', 'nc-item');
      li.dataset.id = rec.id;
      const clip = el('div', 'nc-item__clip');
      const reveal = el('div', 'nc-item__reveal');
      reveal.setAttribute('aria-hidden', 'true');
      reveal.append(icon('archive'), el('span', null, t('Archive')));
      const card = el('article', 'nc-item__card');
      card.append(el('span', 'nc-item__dot'));

      let avatar;
      const text = el('p', 'nc-item__text');
      const meta = el('p', 'nc-item__meta');
      const time = el('time', 'nc-item__time');
      time.dateTime = new Date(rec.at).toISOString();
      time.textContent = timeAgo(rec.at);
      meta.append(time);

      if (d.kind === 'system') {
        avatar = el('span', `nc-avatar nc-avatar--system nc-tone--${d.tone}`);
        avatar.append(icon(d.icon));
        text.classList.add('nc-item__text--plain');
        text.textContent = t(d.text);
        meta.append(el('span', 'nc-item__kind', t(d.label)));
      } else {
        const who = PEOPLE[d.who];
        avatar = el('span', 'nc-avatar', who.initials);
        avatar.style.setProperty('--nc-a1', who.a1);
        avatar.style.setProperty('--nc-a2', who.a2);
        const badgeKind = el('span', `nc-avatar__kind nc-kind--${d.kind}`);
        badgeKind.append(icon(kind.icon));
        avatar.append(badgeKind);
        // The actor's name lives inside the translated headline, so the sentence reads naturally in every language.
        text.textContent = fill(d.title || kind.title, who.name);
        const where = el('span', 'nc-item__kind nc-item__where');
        where.append(icon('doc'), t(d.target));
        meta.append(where);
      }
      avatar.setAttribute('aria-hidden', 'true');

      const body = el('div', 'nc-item__body');
      body.append(text);
      if (d.quote) {
        const quote = el('p', 'nc-item__quote');
        t(d.quote).split('@jordan').forEach((part, i) => {
          if (i) quote.append(el('span', 'nc-item__handle', '@jordan'));
          if (part) quote.append(part);
        });
        body.append(quote);
      }
      body.append(meta);
      if (d.cta && CTAS[d.cta]) {
        const cta = el('div', 'nc-item__cta');
        CTAS[d.cta].forEach((c, i) => {
          const b = el('button', 'nc-btn' + (c.primary ? ' nc-btn--primary' : ''), t(c.label));
          b.type = 'button';
          b.dataset.ncCta = String(i);
          cta.append(b);
        });
        body.append(cta);
      }

      const tools = el('div', 'nc-item__tools');
      const readBtn = el('button', 'nc-iconbtn');
      readBtn.type = 'button';
      readBtn.dataset.ncAct = 'read';
      readBtn.append(icon('check'));
      const archBtn = el('button', 'nc-iconbtn nc-iconbtn--danger');
      archBtn.type = 'button';
      archBtn.dataset.ncAct = 'archive';
      archBtn.setAttribute('aria-label', t('Archive'));
      archBtn.title = t('Archive');
      archBtn.append(icon('archive'));
      tools.append(readBtn, archBtn);

      card.append(avatar, body, tools);
      clip.append(reveal, card);
      li.append(clip);
      Object.assign(rec, { li, card, readBtn, archBtn, time });
    }

    function createRecord(data) {
      const rec = {
        id: 'n' + nextId++, data, at: Date.now() - (data.age || 0),
        tab: KINDS[data.kind].tab, unread: !!data.unread, archived: false, sticky: false, leaveTimer: 0,
      };
      buildRow(rec);
      paintRead(rec);
      items.push(rec);
      byId.set(rec.id, rec);
      return rec;
    }

    function insertSorted(rec) {
      const list = Date.now() - rec.at < TODAY_HOURS * HOUR ? lists.today : lists.earlier;
      const before = [...list.children].find(li => {
        const other = byId.get(li.dataset.id);
        return other && other !== rec && other.at < rec.at;
      });
      list.insertBefore(rec.li, before || null);
    }

    function paintRead(rec) {
      rec.li.classList.toggle('is-unread', rec.unread);
      const label = t(rec.unread ? 'Mark as read' : 'Mark as unread');
      rec.readBtn.setAttribute('aria-label', label);
      rec.readBtn.title = label;
      setIcon(rec.readBtn, rec.unread ? 'check' : 'dot');
    }

    function setUnread(rec, value) {
      if (rec.unread === value) return;
      rec.unread = value;
      if (!value && unreadOnly) rec.sticky = true;
      paintRead(rec);
    }

    function animateIn(li, flash) {
      if (reduced()) return;
      li.classList.add('is-entering');
      void li.offsetHeight;
      requestAnimationFrame(() => {
        li.classList.remove('is-entering');
        if (flash) {
          li.classList.add('is-new');
          later(() => li.classList.remove('is-new'), FLASH_MS);
        }
      });
    }

    /* ---------- Counts, badge, filter ---------- */
    function updateCounts() {
      const active = items.filter(r => !r.archived);
      const unread = active.filter(r => r.unread).length;
      if (unread > 0) badge.textContent = unread > BADGE_CAP ? BADGE_CAP + '+' : String(unread);
      badge.classList.toggle('is-hidden', unread === 0);
      if (prevUnread !== null && unread > prevUnread && !reduced()) {
        badge.classList.remove('is-pop');
        void badge.offsetWidth;
        badge.classList.add('is-pop');
        clearTimeout(popTimer);
        popTimer = later(() => badge.classList.remove('is-pop'), POP_MS);
      }
      prevUnread = unread;
      bell.setAttribute('aria-label', unread ? count(unread, 'Notifications, 1 unread', 'Notifications, {n} unread') : t('Notifications'));
      if (headCount) {
        headCount.hidden = unread === 0;
        if (unread) headCount.textContent = count(unread, '1 new', '{n} new');
      }
      if (markAllBtn) markAllBtn.setAttribute('aria-disabled', unread ? 'false' : 'true');
      tabs.forEach(tab => {
        const key = tab.dataset.tab;
        const n = active.filter(r => r.unread && (key === 'all' || r.tab === key)).length;
        const pill = tab.querySelector('[data-nc-count]');
        if (!pill) return;
        pill.hidden = n === 0;
        const num = pill.querySelector('[data-n]');
        if (num) num.textContent = String(n);
      });
    }

    function applyFilter() {
      let anyVisible = false;
      items.forEach(rec => {
        if (rec.archived) return;
        const show = (currentTab === 'all' || rec.tab === currentTab) && (!unreadOnly || rec.unread || rec.sticky);
        rec.li.hidden = !show;
        if (show) anyVisible = true;
      });
      Object.keys(groups).forEach(key => {
        const has = [...lists[key].children].some(li => !li.hidden);
        groups[key].hidden = !has;
      });
      empty.hidden = anyVisible || loading;
      if (!empty.hidden) {
        const [title, text] = unreadOnly ? EMPTY.unread : EMPTY[currentTab];
        emptyTitle.textContent = t(title);
        emptyText.textContent = t(text);
      }
      syncFade();
    }

    function updateTimes() {
      items.forEach(rec => { if (!rec.archived) rec.time.textContent = timeAgo(rec.at); });
    }

    function announce(message) {
      if (!live) return;
      live.textContent = '';
      clearTimeout(liveTimer);
      liveTimer = later(() => { live.textContent = message; }, 60);
    }

    /* ---------- Bell ---------- */
    function ring() {
      bell.classList.remove('is-ringing');
      void bell.offsetWidth;
      bell.classList.add('is-ringing');
      clearTimeout(ringTimer);
      ringTimer = later(() => bell.classList.remove('is-ringing'), RING_MS + 50);
    }

    /* ---------- Panel ---------- */
    function syncModal() {
      const full = isOpen && isPhone();
      panel.setAttribute('aria-modal', full ? 'true' : 'false');
      document.documentElement.classList.toggle('nc-lock', full);
    }

    function selectedTab() { return tabs.find(tab => tab.getAttribute('aria-selected') === 'true') || tabs[0]; }

    function placeIndicator() {
      const tab = selectedTab();
      if (!indicator || !tab || !isOpen) return;
      indicator.style.width = tab.offsetWidth + 'px';
      indicator.style.transform = `translateX(${tab.offsetLeft}px)`;
    }

    function openPanel(moveFocus) {
      if (isOpen) return;
      isOpen = true;
      clearTimeout(panelTimer);
      panel.hidden = false;
      bell.setAttribute('aria-expanded', 'true');
      syncModal();
      updateTimes();
      placeIndicator();
      syncFade();
      void panel.offsetWidth;
      panel.classList.add('is-open');
      requestAnimationFrame(() => indicator && indicator.classList.add('is-ready'));
      if (moveFocus) (isPhone() ? closeBtn : selectedTab()).focus({ preventScroll: true });
    }

    function closePanel(returnFocus) {
      if (!isOpen) return;
      isOpen = false;
      panel.classList.remove('is-open');
      bell.setAttribute('aria-expanded', 'false');
      syncModal();
      if (indicator) indicator.classList.remove('is-ready');
      panelTimer = later(() => { if (!isOpen) panel.hidden = true; }, reduced() ? 0 : PANEL_MS);
      if (returnFocus) bell.focus({ preventScroll: true });
    }

    function selectTab(tab, focus) {
      tabs.forEach(other => {
        const selected = other === tab;
        other.setAttribute('aria-selected', String(selected));
        other.tabIndex = selected ? 0 : -1;
      });
      currentTab = tab.dataset.tab;
      scroller.setAttribute('aria-labelledby', tab.id);
      items.forEach(rec => { rec.sticky = false; });
      placeIndicator();
      applyFilter();
      scroller.scrollTop = 0;
      syncFade();
      if (focus) tab.focus();
    }

    /* ---------- Actions ---------- */
    function visibleRows() {
      return [...panel.querySelectorAll('.nc-item:not([hidden]):not(.is-leaving)')].map(li => byId.get(li.dataset.id)).filter(Boolean);
    }

    function markAll() {
      if (markAllBtn.getAttribute('aria-disabled') === 'true') return;
      let i = 0;
      const ordered = [...visibleRows(), ...items.filter(r => !r.archived && r.li.hidden)];
      ordered.forEach(rec => {
        if (!rec.unread) return;
        rec.li.style.setProperty('--nc-i', String(i++));
        setUnread(rec, false);
      });
      later(() => ordered.forEach(rec => rec.li.style.removeProperty('--nc-i')), i * STAGGER_MS + 400);
      updateCounts();
      announce(t('All notifications marked as read'));
    }

    function archive(rec, dir, moveFocus) {
      if (rec.archived) return;
      if (moveFocus) {
        const rows = visibleRows();
        const at = rows.indexOf(rec);
        const neighbour = rows[at + 1] || rows[at - 1];
        (neighbour ? neighbour.archBtn : scroller).focus({ preventScroll: !neighbour });
      }
      rec.archived = true;
      rec.sticky = false;
      const li = rec.li;
      li.classList.remove('is-dragging', 'is-armed', 'is-new');
      li.classList.toggle('is-swipe-right', dir > 0);
      li.classList.add('is-leaving');
      if (!reduced()) rec.card.style.transform = `translateX(${dir * 110}%)`;
      rec.leaveTimer = later(() => { li.remove(); applyFilter(); }, reduced() ? 0 : LEAVE_MS * 1.45 + 60);
      updateCounts();
      showSnack(rec);
      announce(t('Notification archived'));
    }

    function restore() {
      if (!undoRec) return;
      const rec = undoRec;
      clearTimeout(rec.leaveTimer);
      timers.delete(rec.leaveTimer);
      hideSnack(false);
      rec.archived = false;
      rec.li.classList.remove('is-leaving', 'is-dragging', 'is-armed', 'is-swipe-right');
      rec.card.style.transform = '';
      insertSorted(rec);
      applyFilter();
      updateCounts();
      animateIn(rec.li, false);
      if (!rec.li.hidden) rec.archBtn.focus({ preventScroll: true });
      else scroller.focus({ preventScroll: true });
      announce(t('Notification restored'));
    }

    function showSnack(rec) {
      undoRec = rec;
      snackText.textContent = t('Notification archived');
      snack.hidden = false;
      panel.classList.add('has-snack');
      requestAnimationFrame(() => snack.classList.add('is-in'));
      clearTimeout(snackTimer);
      snackTimer = later(() => hideSnack(true), SNACK_MS);
    }

    function hideSnack(moveFocus) {
      clearTimeout(snackTimer);
      undoRec = null;
      if (moveFocus && snack.contains(document.activeElement)) scroller.focus({ preventScroll: true });
      snack.classList.remove('is-in');
      panel.classList.remove('has-snack');
      later(() => { if (!undoRec) snack.hidden = true; }, reduced() ? 0 : 250);
    }

    function runCta(rec, index) {
      const def = CTAS[rec.data.cta] && CTAS[rec.data.cta][index];
      const holder = rec.card.querySelector('.nc-item__cta');
      if (!def || !holder) return;
      const chip = el('span', 'nc-chip' + (def.ok ? ' is-ok' : ''));
      chip.append(icon(def.ok ? 'check' : 'x'), t(def.done));
      holder.replaceChildren(chip);
      setUnread(rec, false);
      updateCounts();
      rec.archBtn.focus({ preventScroll: true });
      announce(t(def.done));
    }

    function trim() {
      const active = items.filter(r => !r.archived).sort((a, b) => a.at - b.at);
      while (active.length > MAX_ITEMS) {
        const old = active.shift();
        old.li.remove();
        byId.delete(old.id);
        items.splice(items.indexOf(old), 1);
      }
    }

    function deliver() {
      const src = INCOMING[poolIndex++ % INCOMING.length];
      const rec = createRecord({ ...src, age: 0, unread: true });
      insertSorted(rec);
      trim();
      applyFilter();
      updateCounts();
      animateIn(rec.li, true);
      ring();
      announce(src.kind === 'system' ? t('New system alert') : fill('New notification from {name}', PEOPLE[src.who].name));
    }

    function loadEarlier() {
      if (loading || loaded) return;
      loading = true;
      loadBtn.setAttribute('aria-busy', 'true');
      loadBtn.setAttribute('aria-disabled', 'true');
      loadLabel.textContent = t('Loading…');
      const skeletons = Array.from({ length: OLDER.length }, () => {
        const li = el('li', 'nc-skel');
        li.setAttribute('aria-hidden', 'true');
        const lines = el('span', 'nc-skel__lines');
        lines.append(el('i'), el('i'), el('i'));
        li.append(el('span', 'nc-skel__avatar'), lines);
        lists.earlier.append(li);
        return li;
      });
      applyFilter();
      later(() => {
        const hadFocus = document.activeElement === loadBtn;
        skeletons.forEach(li => li.remove());
        OLDER.forEach(data => {
          const rec = createRecord(data);
          insertSorted(rec);
          animateIn(rec.li, false);
        });
        loading = false;
        loaded = true;
        loadBtn.removeAttribute('aria-busy');
        loadBtn.hidden = true;
        loadEnd.hidden = false;
        applyFilter();
        updateCounts();
        if (hadFocus) loadEnd.focus({ preventScroll: true });
        announce(fill('{n} earlier notifications loaded', OLDER.length));
      }, LOAD_MS);
    }

    /* ---------- Arrivals and ticking ---------- */
    function paintArrivals() {
      if (!arrivalsSwitch) return;
      arrivalsSwitch.setAttribute('aria-checked', String(arrivalsOn));
      if (arrivalsHelp) {
        arrivalsHelp.textContent = arrivalsOn
          ? fill('A new notification lands every {n} seconds.', Math.round(ARRIVAL_MS / 1000))
          : t(reduced() ? 'Paused for reduced motion. Send one with the button below.' : 'Paused. Send one with the button below.');
      }
    }

    function scheduleArrival(delay = ARRIVAL_MS) {
      clearTimeout(arrivalTimer);
      timers.delete(arrivalTimer);
      arrivalTimer = 0;
      if (!arrivalsOn || !pageVisible || !onScreen) return;
      arrivalTimer = later(() => { deliver(); scheduleArrival(); }, delay);
    }

    function syncTick() {
      clearInterval(tickTimer);
      tickTimer = pageVisible ? setInterval(() => { if (isOpen) updateTimes(); }, TICK_MS) : 0;
    }

    /* ---------- Events ---------- */
    on(bell, 'click', () => (isOpen ? closePanel(false) : openPanel(true)));
    on(closeBtn, 'click', () => closePanel(true));
    on(markAllBtn, 'click', markAll);
    on(undoBtn, 'click', restore);
    on(loadBtn, 'click', () => { if (loadBtn.getAttribute('aria-disabled') !== 'true') loadEarlier(); });
    on(snack, 'focusin', () => clearTimeout(snackTimer));
    on(snack, 'focusout', () => { if (undoRec) { clearTimeout(snackTimer); snackTimer = later(() => hideSnack(true), SNACK_MS); } });
    on(scroller, 'scroll', syncFade, { passive: true });
    // Rows grow and collapse with a transition; recheck the fade once they settle.
    on(scroller, 'transitionend', e => { if (e.propertyName === 'grid-template-rows') syncFade(); });

    tabs.forEach(tab => on(tab, 'click', () => selectTab(tab, false)));
    on(tablist, 'keydown', e => {
      const at = tabs.indexOf(selectedTab());
      const target = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (target === undefined) return;
      e.preventDefault();
      selectTab(tabs[(target + tabs.length) % tabs.length], true);
    });

    on(unreadSwitch, 'click', () => {
      unreadOnly = !unreadOnly;
      unreadSwitch.setAttribute('aria-checked', String(unreadOnly));
      items.forEach(rec => { rec.sticky = false; });
      applyFilter();
    });

    on(scroller, 'click', e => {
      if (performance.now() < suppressClickUntil) return;
      const li = e.target.closest('.nc-item');
      const rec = li && byId.get(li.dataset.id);
      if (!rec || rec.archived) return;
      const button = e.target.closest('button');
      if (button && button.dataset.ncAct === 'read') {
        setUnread(rec, !rec.unread);
        updateCounts();
        announce(t(rec.unread ? 'Marked as unread' : 'Marked as read'));
      } else if (button && button.dataset.ncAct === 'archive') {
        archive(rec, -1, true);
      } else if (button && button.dataset.ncCta) {
        runCta(rec, Number(button.dataset.ncCta));
      } else if (!button && rec.unread) {
        setUnread(rec, false);
        updateCounts();
      }
    });

    // Swipe to archive
    on(scroller, 'pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button')) return;
      const card = e.target.closest('.nc-item__card');
      const li = card && card.closest('.nc-item');
      const rec = li && byId.get(li.dataset.id);
      if (!rec || rec.archived) return;
      drag = { rec, card, li, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, active: false, armed: false, width: 0 };
    });
    on(scroller, 'pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.active) {
        if (Math.abs(dy) > SWIPE_START_PX && Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
        if (Math.abs(dx) < SWIPE_START_PX) return;
        drag.active = true;
        drag.width = drag.card.offsetWidth;
        try { drag.card.setPointerCapture(e.pointerId); } catch { /* pointer already released */ }
        drag.li.classList.add('is-dragging');
      }
      drag.dx = dx;
      drag.armed = Math.abs(dx) >= Math.max(SWIPE_ARM_MIN_PX, drag.width * SWIPE_ARM_RATIO);
      drag.card.style.transform = `translateX(${dx}px)`;
      drag.li.classList.toggle('is-swipe-right', dx > 0);
      drag.li.classList.toggle('is-armed', drag.armed);
    });
    const endDrag = (e, cancelled) => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.active) return;
      suppressClickUntil = performance.now() + 250;
      if (d.armed && !cancelled) {
        archive(d.rec, Math.sign(d.dx) || -1, d.li.contains(document.activeElement));
      } else {
        d.li.classList.remove('is-dragging', 'is-armed');
        d.card.style.transform = '';
      }
    };
    on(scroller, 'pointerup', e => endDrag(e, false));
    on(scroller, 'pointercancel', e => endDrag(e, true));

    // Outside click, Escape and the focus trap of the full-screen mode
    on(document, 'pointerdown', e => {
      if (!isOpen || root.contains(e.target) || (e.target.closest && e.target.closest(IGNORE_OUTSIDE))) return;
      closePanel(false);
    });
    on(document, 'keydown', e => {
      if (e.key !== 'Escape' || !isOpen) return;
      if (drag && drag.active) { drag.li.classList.remove('is-dragging', 'is-armed'); drag.card.style.transform = ''; drag = null; return; }
      closePanel(root.contains(document.activeElement) || document.activeElement === document.body);
    });
    on(panel, 'keydown', e => {
      if (e.key !== 'Tab' || panel.getAttribute('aria-modal') !== 'true') return;
      const focusables = [...panel.querySelectorAll('button, [tabindex]:not([tabindex="-1"])')]
        .filter(node => node.tabIndex >= 0 && node.getClientRects().length);
      if (!focusables.length) return;
      const first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });

    // Demo controls
    on(arrivalsSwitch, 'click', () => {
      arrivalsOn = !arrivalsOn;
      paintArrivals();
      scheduleArrival();
    });
    on(testBtn, 'click', () => { deliver(); scheduleArrival(); });

    on(window, 'resize', () => { syncModal(); placeIndicator(); syncFade(); });
    on(document, 'visibilitychange', () => {
      pageVisible = !document.hidden;
      scheduleArrival();
      syncTick();
      if (pageVisible && isOpen) updateTimes();
    });
    if (reduceMq && typeof reduceMq.addEventListener === 'function') on(reduceMq, 'change', paintArrivals);

    let io = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver(entries => {
        const visible = entries[entries.length - 1].isIntersecting;
        if (visible === onScreen) return;
        onScreen = visible;
        scheduleArrival();
      });
      io.observe(host);
    }
    let ro = null;
    if ('ResizeObserver' in window && tablist) {
      ro = new ResizeObserver(() => { placeIndicator(); syncFade(); });
      ro.observe(tablist);
      ro.observe(scroller);
    }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeIndicator(); syncFade(); }).catch(() => {});

    /* ---------- Start ---------- */
    SEED.forEach(data => insertSorted(createRecord(data)));
    applyFilter();
    updateCounts();
    paintArrivals();
    syncTick();
    if (OPEN_ON_LOAD && !isPhone()) openPanel(false);
    scheduleArrival(FIRST_ARRIVAL_MS);

    return function destroy() {
      ac.abort();
      timers.forEach(clearTimeout);
      timers.clear();
      clearInterval(tickTimer);
      if (io) io.disconnect();
      if (ro) ro.disconnect();
      document.documentElement.classList.remove('nc-lock');
    };
  }

  const destroyers = [...document.querySelectorAll(ROOT_SELECTOR)].map(init).filter(Boolean);
  addEventListener('pagehide', e => { if (!e.persisted) destroyers.forEach(fn => fn()); });
})();
