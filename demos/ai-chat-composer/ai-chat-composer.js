'use strict';

/* AI Prompt Composer: auto-growing input, attachment chips, model picker, slash commands,
   character and token counter, and a send button that morphs into a stop button while a fake reply streams. */
(() => {
  /* ---------- Options ---------- */
  const SELECTOR = '[data-composer]';
  const SCOPE_SELECTOR = '[data-anim-scope]';
  const DEFAULT_LIMIT = 4000;        // characters, when data-limit is missing
  const NEAR_RATIO = 0.8;            // counter fades in from this share of the limit
  const HOT_RATIO = 0.9;             // counter turns amber from this share
  const CHARS_PER_TOKEN = 4;         // rough token estimate
  const MAX_LINES = 8;               // textarea grows up to this many lines, then scrolls
  const COMPACT_MAX_LINES = 5;
  const COMPACT_BELOW = 420;         // composer width (px) under which controls collapse into one row
  const NARROW_BELOW = 520;          // composer width (px) under which the Shift+Enter hint hides
  const MAX_FILES = 5;
  const MAX_FILE_MB = 20;
  const UPLOAD_MS = 900;             // fake upload: base time
  const UPLOAD_MS_PER_MB = 500;      // plus this per megabyte
  const UPLOAD_MS_MAX = 2400;
  const REDUCED_WORDS_PER_TICK = 6;  // reduced motion streams in larger, calmer steps
  const REDUCED_TICK_MS = 240;
  const STICK_PX = 48;               // keep the thread pinned to the bottom when this close
  const MENU_EDGE = 8;               // a menu flips below the composer when it would come closer than this to the top
  const RING_C = 50.27;              // circumference of the counter ring (r = 8)
  const CHIP_RING_C = 100.53;        // circumference of the upload ring (r = 16)

  const MODELS = {
    pro:    { name: 'Ostrel 2 Pro',    desc: 'Best for long documents',      tag: 'Default',  think: 900,  wordMs: 45, thinking: 'Thinking…' },
    swift:  { name: 'Ostrel 2 Swift',  desc: 'Fast answers for short tasks', tag: 'Fastest',  think: 420,  wordMs: 28, thinking: 'Thinking…' },
    reason: { name: 'Ostrel 2 Reason', desc: 'Thinks longer before replying', tag: 'Thorough', think: 1700, wordMs: 55, thinking: 'Reasoning…' },
  };
  const MODEL_ORDER = ['pro', 'swift', 'reason'];

  const COMMANDS = [
    { id: 'summarize', desc: 'Condense into the key points',    icon: 'M4 6h16M4 12h10M4 18h6' },
    { id: 'rewrite',   desc: 'Rephrase in a clearer voice',     icon: 'M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4' },
    { id: 'translate', desc: 'Translate into another language', icon: 'M4 5h9M8.5 3v2M6 5c1 4 4 7 7 8M11 5c-1 4-4 7-7 8M13 21l4-9 4 9M14.5 18h5' },
    { id: 'table',     desc: 'Lay the answer out as a table',   icon: 'M4 5h16v14H4zM4 10h16M10 10v9' },
    { id: 'plan',      desc: 'Break the goal into dated steps', icon: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 3v4M16 3v4M4 10h16M8 14h3M8 17h6' },
    { id: 'code',      desc: 'Answer with a code snippet',      icon: 'M9 8l-4 4 4 4M15 8l4 4-4 4' },
  ];

  const REPLIES = {
    summarize: { text: 'Sales brief, ready to paste:\n\nPlenvo 2.0 lands October 3. Teams keep working when the connection drops, share one workspace instead of forwarding files, and wait 40% less for the editor to open.\n\nCall first: accounts on the old plan. Their price holds until March and the upgrade is free.\n\nExpect one objection, migration time. The answer: under ten minutes from Settings, with support on standby all launch week.' },
    rewrite: { text: 'Rewritten with a clearer voice:\n\nPlenvo 2.0 is here. Work offline, share one workspace with your team and open the editor 40% faster. Your current price is locked until March. Update in Settings, then tell us what breaks. We read every reply.' },
    translate: { text: 'Translated into Spanish:\n\nPlenvo 2.0 ya está disponible: sincronización sin conexión, espacios compartidos y un editor que abre un 40 % más rápido.' },
    table: { mono: true, text: 'Milestone       Date    Owner\nScope freeze    Sep 12  Ines Rocha\nLegal sign-off  Sep 19  Marco Tell\nSupport brief   Sep 26  Aiko Naru\nLaunch          Oct 3   Dara Osei' },
    plan: { text: 'Plan, working back from launch:\n\nSep 12 · Freeze scope and open the 2.1 backlog.\nSep 19 · Legal signs off pricing and the in-app banner.\nSep 26 · Brief support on the top five migration questions.\nOct 3 · Launch at 10:00 with a named rollback owner.' },
    code: { mono: true, text: "const launch = {\n  freeze: '2026-09-12',\n  ship: '2026-10-03',\n  rollbackOwner: 'on-call',\n  regions: ['eu-west', 'us-east'],\n};" },
  };
  const DEFAULT_REPLIES = [
    { text: "Here's a tighter version:\n\nPlenvo 2.0 ships offline sync and shared workspaces, and the editor opens 40% faster. Current plans keep their price until March. Update from Settings when you're ready, and reply with anything that breaks." },
    { text: "Short answer: yes. Ship it on Tuesday morning, when support has full coverage, and keep the rollback owner on call until Thursday. I'd also pin the migration guide above the changelog for the first week." },
  ];

  const ICON_X = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg>';
  const ICON_CHECK = '<svg class="opt__check" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const ICON_GEM = '<svg viewBox="0 0 24 24"><path d="M12 1.5c.9 5.6 4.9 9.6 10.5 10.5-5.6.9-9.6 4.9-10.5 10.5C11.1 16.9 7.1 12.9 1.5 12 7.1 11.1 11.1 7.1 12 1.5Z" fill="url(#vx-gem)"/></svg>';

  /* ---------- Helpers ---------- */
  const T = s => (typeof window.kxT === 'function' ? window.kxT(s) : s);
  const fill = (s, map) => s.replace(/\{(\w+)\}/g, (m, k) => (k in map ? map[k] : m));
  const rmq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(rmq && rmq.matches);
  let nf, nf1;
  let replyTurn = 0;

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const kindOf = name => {
    const ext = (name.split('.').pop() || '').toLowerCase();
    if (/^(pdf|docx?|md|txt|rtf|pages|key|pptx?)$/.test(ext)) return 'doc';
    if (/^(csv|tsv|xlsx?|json|xml|sql|parquet)$/.test(ext)) return 'data';
    if (/^(png|jpe?g|gif|webp|svg|avif|heic)$/.test(ext)) return 'image';
    return 'other';
  };
  const extOf = name => (name.includes('.') ? name.split('.').pop().slice(0, 4).toUpperCase() : T('FILE'));
  const formatSize = bytes => (bytes < 1048576
    ? `${nf.format(Math.max(1, Math.round(bytes / 1024)))} KB`
    : `${nf1.format(bytes / 1048576)} MB`);
  const estimateTokens = text => Math.ceil(text.trim().length / CHARS_PER_TOKEN);
  const ensureVisible = (list, item) => {
    const top = item.offsetTop;
    const bottom = top + item.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  };

  /* ---------- One composer ---------- */
  function mount(form) {
    const $ = s => form.querySelector(s);
    const ac = new AbortController();
    const on = (target, type, fn, opts) => target.addEventListener(type, fn, Object.assign({ signal: ac.signal }, opts));

    const chipsEl = $('.cmp__chips');
    const cmdEl = $('.cmp__cmd');
    const input = $('.cmp__input');
    const attachBtn = $('[data-attach]');
    const modelBtn = $('.cmp__model');
    const modelGem = modelBtn.querySelector('.gem');
    const modelName = modelBtn.querySelector('.cmp__model-name');
    const slashBtn = $('[data-slash]');
    const count = $('.cmp__count');
    const ringBar = $('.ring__bar');
    const charsEl = $('.cmp__chars');
    const tokensEl = $('.cmp__tokens');
    const sendBtn = $('.send');
    const slashMenu = $('.cmp__slash');
    const slashList = slashMenu.querySelector('.menu__list');
    const slashEmpty = slashMenu.querySelector('.menu__empty');
    const modelMenu = $('.cmp__models');
    const modelList = modelMenu.querySelector('.menu__list');
    const fileInput = $('.cmp__file');
    const note = $('.cmp__note');
    const sr = $('.cmp__sr');
    const thread = form.dataset.thread ? document.querySelector(form.dataset.thread) : null;

    const limit = parseInt(form.dataset.limit, 10) || DEFAULT_LIMIT;
    const compactAlways = form.dataset.compact === 'always';
    let model = MODELS[form.dataset.model] ? form.dataset.model : 'pro';
    let command = null;
    let files = [];
    let fileSeq = 0;
    let gen = null;
    let lastLevel = '';
    let dragDepth = 0;
    let srTimer = 0;
    let layoutRaf = 0;
    let pinned = true;                 // the thread follows its newest message until the user scrolls up
    const slash = { open: false, start: 0, items: [], index: 0, dismissed: false };

    const announce = msg => {
      clearTimeout(srTimer);
      sr.textContent = '';
      srTimer = setTimeout(() => { sr.textContent = msg; }, 60);
    };
    const setNote = (msg, tone) => {
      note.textContent = msg || '';
      if (tone) note.dataset.tone = tone; else note.removeAttribute('data-tone');
    };

    /* ----- Size, counter, send state ----- */
    function autoGrow() {
      const cs = getComputedStyle(input);
      const lineH = parseFloat(cs.lineHeight) || 24;
      const pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
      const compact = form.classList.contains('is-compact');
      input.style.height = 'auto';
      // Compact: the field moves to its own full-width row once the text wraps or a command is set,
      // and returns to the single row only when the composer is empty, so the layout never flip-flops.
      const filled = input.value !== '' || !!command;
      const wraps = input.scrollHeight > lineH + pad + 1;
      form.classList.toggle('is-expanded',
        compact && filled && (!!command || wraps || form.classList.contains('is-expanded')));
      const max = lineH * (compact ? COMPACT_MAX_LINES : MAX_LINES) + pad;
      // An empty field stays one line tall even when the placeholder would wrap.
      const full = input.value ? input.scrollHeight : lineH + pad;
      input.style.height = `${Math.min(full, max)}px`;
      input.style.overflowY = full > max + 1 ? 'auto' : 'hidden';
    }

    function updateCount() {
      const n = input.value.length;
      const ratio = n / limit;
      const level = n > limit ? 'over' : ratio >= HOT_RATIO ? 'hot' : 'warm';
      form.classList.toggle('is-near', ratio >= NEAR_RATIO);
      count.dataset.level = level;
      ringBar.style.strokeDashoffset = String(RING_C * (1 - Math.min(ratio, 1)));
      charsEl.textContent = `${nf.format(n)} / ${nf.format(limit)}`;
      tokensEl.textContent = fill(T('≈ {n} tokens'), { n: nf.format(estimateTokens(input.value)) });
      if (level === 'over' && lastLevel && lastLevel !== 'over') announce(T('Over the character limit.'));
      lastLevel = level;
    }

    function sendState() {
      if (gen) return 'stop';
      if (input.value.length > limit) return 'blocked';
      return input.value.trim() || files.length || command ? 'ready' : 'idle';
    }

    function updateSend() {
      const state = sendState();
      if (sendBtn.dataset.state !== state) sendBtn.dataset.state = state;
      sendBtn.setAttribute('aria-disabled', String(state === 'idle' || state === 'blocked'));
      const label = T(state === 'stop' ? 'Stop generating' : 'Send message');
      if (sendBtn.getAttribute('aria-label') !== label) sendBtn.setAttribute('aria-label', label);
    }

    function update() { autoGrow(); updateCount(); updateSend(); }

    function applyLayout() {
      layoutRaf = 0;
      const w = form.clientWidth;
      form.classList.toggle('is-compact', compactAlways || w < COMPACT_BELOW);
      form.classList.toggle('is-narrow', w < NARROW_BELOW);
      autoGrow();
      updateChipsFade();
    }

    /* ----- Attachments ----- */
    // In the compact layout the chips scroll sideways; fade whichever edge hides more chips.
    function updateChipsFade() {
      const rest = chipsEl.scrollWidth - chipsEl.clientWidth - chipsEl.scrollLeft;
      chipsEl.classList.toggle('fade-start', chipsEl.scrollLeft > 1);
      chipsEl.classList.toggle('fade-end', rest > 1);
    }

    function addFiles(list, user) {
      for (const file of list) {
        if (files.length >= MAX_FILES) { setNote(fill(T('Up to {n} files per message.'), { n: MAX_FILES }), 'error'); break; }
        if (file.size > MAX_FILE_MB * 1048576) { setNote(fill(T('{name} is larger than {n} MB.'), { name: file.name, n: MAX_FILE_MB }), 'error'); continue; }
        const f = { id: ++fileSeq, name: file.name, size: file.size, kind: kindOf(file.name), uploading: false, raf: 0 };
        f.el = renderChip(f, user);
        files.push(f);
        chipsEl.append(f.el);
        if (user) {
          announce(fill(T('{name} attached.'), { name: f.name }));
          if (!reduced()) startUpload(f);
        }
      }
      updateChipsFade();
      updateSend();
    }

    function renderChip(f, animate) {
      const li = el('li', `chip${animate ? ' is-new' : ''}`);
      li.dataset.kind = f.kind;
      const glyph = el('span', 'chip__glyph');
      glyph.setAttribute('aria-hidden', 'true');
      glyph.append(el('span', 'chip__ext', extOf(f.name)));
      glyph.insertAdjacentHTML('beforeend', `<svg class="chip__ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="16" stroke-dasharray="${CHIP_RING_C}" stroke-dashoffset="${CHIP_RING_C}"/></svg>`);
      const text = el('span', 'chip__text');
      const name = el('span', 'chip__name', f.name);
      name.title = f.name;
      text.append(name, el('span', 'chip__meta', formatSize(f.size)));
      const remove = el('button', 'chip__remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', fill(T('Remove {name}'), { name: f.name }));
      remove.innerHTML = ICON_X;
      on(remove, 'click', () => removeFile(f.id));
      li.append(glyph, text, remove);
      return li;
    }

    function startUpload(f) {
      const ring = f.el.querySelector('.chip__ring circle');
      const meta = f.el.querySelector('.chip__meta');
      const dur = Math.min(UPLOAD_MS + (f.size / 1048576) * UPLOAD_MS_PER_MB, UPLOAD_MS_MAX);
      const t0 = performance.now();
      f.uploading = true;
      f.el.classList.add('is-uploading');
      const step = now => {
        const p = Math.min(1, (now - t0) / dur);
        const eased = 1 - Math.pow(1 - p, 3);
        ring.style.strokeDashoffset = String(CHIP_RING_C * (1 - eased));
        if (p < 1) {
          meta.textContent = fill(T('Uploading {p}%'), { p: Math.round(eased * 100) });
          f.raf = requestAnimationFrame(step);
        } else {
          f.uploading = false;
          f.raf = 0;
          f.el.classList.remove('is-uploading');
          meta.textContent = formatSize(f.size);
          if (note.dataset.tone === 'error') setNote('');
        }
      };
      f.raf = requestAnimationFrame(step);
    }

    function removeFile(id) {
      const i = files.findIndex(f => f.id === id);
      if (i < 0) return;
      const [f] = files.splice(i, 1);
      cancelAnimationFrame(f.raf);
      const had = f.el.contains(document.activeElement);
      f.el.remove();
      if (had) {
        const next = files[i] || files[i - 1];
        (next ? next.el.querySelector('.chip__remove') : input).focus();
      }
      announce(fill(T('{name} removed.'), { name: f.name }));
      updateChipsFade();
      updateSend();
    }

    function clearFiles() {
      files.forEach(f => { cancelAnimationFrame(f.raf); f.el.remove(); });
      files = [];
      updateChipsFade();
    }

    /* ----- Command token ----- */
    function setCommand(id, animate) {
      command = id;
      cmdEl.textContent = '';
      cmdEl.append(`/${id}`);
      const remove = el('button', 'cmd-token__remove');
      remove.type = 'button';
      remove.setAttribute('aria-label', T('Remove command'));
      remove.innerHTML = ICON_X;
      on(remove, 'click', () => { clearCommand(); input.focus(); announce(T('Command removed.')); });
      cmdEl.append(remove);
      cmdEl.hidden = false;
      cmdEl.classList.remove('is-new');
      if (animate) { void cmdEl.offsetWidth; cmdEl.classList.add('is-new'); }
      update();
    }

    function clearCommand() {
      command = null;
      cmdEl.hidden = true;
      cmdEl.textContent = '';
      update();
    }

    /* ----- Slash menu ----- */
    function detectSlash() {
      if (input.selectionStart !== input.selectionEnd) { closeSlash(); return; }
      const caret = input.selectionStart;
      const m = input.value.slice(0, caret).match(/(?:^|\s)\/([a-z]*)$/i);
      if (!m) { slash.dismissed = false; closeSlash(); return; }
      if (slash.dismissed) return;
      slash.start = caret - m[1].length - 1;
      openSlash(m[1].toLowerCase());
    }

    function openSlash(query) {
      const wasOpen = slash.open;
      if (!wasOpen) closeModels(false);
      slash.items = COMMANDS.filter(c => c.id.includes(query));
      slash.index = 0;
      slashList.textContent = '';
      slash.items.forEach((c, i) => {
        const li = el('li', 'menu__opt');
        li.id = `${slashList.id}-${c.id}`;
        li.setAttribute('role', 'option');
        li.innerHTML = `<span class="menu__icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${c.icon}"/></svg></span>`;
        const name = el('span', 'menu__name', '/');
        const at = query ? c.id.indexOf(query) : -1;
        if (at >= 0) name.append(c.id.slice(0, at), el('mark', null, query), c.id.slice(at + query.length));
        else name.append(c.id);
        li.append(name, el('span', 'menu__desc', T(c.desc)));
        on(li, 'mousedown', e => e.preventDefault());
        on(li, 'mousemove', () => { if (slash.index !== i) selectSlash(i); });
        on(li, 'click', () => pickSlash(i));
        slashList.append(li);
      });
      slashEmpty.hidden = slash.items.length > 0;
      slashEmpty.textContent = slash.items.length ? '' : fill(T('No command matches “/{q}”.'), { q: query });
      slash.open = true;
      if (!wasOpen) placeMenu(slashMenu);
      selectSlash(0);
      if (!wasOpen) announce(fill(T('{n} commands available.'), { n: slash.items.length }));
    }

    function selectSlash(i) {
      const opts = slashList.children;
      slash.index = i;
      for (let k = 0; k < opts.length; k++) opts[k].setAttribute('aria-selected', String(k === i));
      if (opts[i]) {
        input.setAttribute('aria-activedescendant', opts[i].id);
        ensureVisible(slashList, opts[i]);
      } else input.removeAttribute('aria-activedescendant');
    }

    function pickSlash(i) {
      const c = slash.items[i];
      if (!c) return;
      const caret = input.selectionStart;
      input.value = input.value.slice(0, slash.start) + input.value.slice(caret);
      input.setSelectionRange(slash.start, slash.start);
      setCommand(c.id, true);
      closeSlash();
      update();
      input.focus();
      announce(fill(T('Command /{name} added.'), { name: c.id }));
    }

    function closeSlash() {
      if (!slash.open) return;
      slash.open = false;
      slashMenu.hidden = true;
      input.removeAttribute('aria-activedescendant');
    }

    function placeMenu(menu) {
      menu.classList.remove('is-below');
      menu.hidden = false;
      if (menu.getBoundingClientRect().top < MENU_EDGE) menu.classList.add('is-below');
    }

    /* ----- Model menu ----- */
    function buildModels() {
      MODEL_ORDER.forEach(id => {
        const m = MODELS[id];
        const li = el('li', 'menu__opt menu__opt--model');
        li.id = `${modelList.id}-${id}`;
        li.dataset.model = id;
        li.tabIndex = -1;
        li.setAttribute('role', 'option');
        li.innerHTML = `<span class="gem" data-model="${id}" aria-hidden="true"></span><span class="opt__main"></span><span class="opt__tag"></span>${ICON_CHECK}`;
        li.querySelector('.opt__main').append(el('span', 'opt__name', m.name), el('span', 'opt__desc', T(m.desc)));
        li.querySelector('.opt__tag').textContent = T(m.tag);
        on(li, 'click', () => { selectModel(id, true); closeModels(true); });
        modelList.append(li);
      });
    }

    function selectModel(id, user) {
      model = id;
      form.dataset.model = id;
      modelGem.dataset.model = id;
      modelName.textContent = MODELS[id].name;
      modelBtn.setAttribute('aria-label', `${T('Model:')} ${MODELS[id].name}`);
      for (const li of modelList.children) li.setAttribute('aria-selected', String(li.dataset.model === id));
      if (user) announce(fill(T('Model set to {name}.'), { name: MODELS[id].name }));
    }

    const modelOpen = () => !modelMenu.hidden;

    function openModels() {
      closeSlash();
      placeMenu(modelMenu);
      modelBtn.setAttribute('aria-expanded', 'true');
      focusModel(MODEL_ORDER.indexOf(model));
    }

    function focusModel(i) {
      const opts = modelList.children;
      const li = opts[(i + opts.length) % opts.length];
      li.focus({ preventScroll: true });
      ensureVisible(modelList, li);
    }

    function closeModels(returnFocus) {
      if (!modelOpen()) return;
      modelMenu.hidden = true;
      modelBtn.setAttribute('aria-expanded', 'false');
      if (returnFocus) modelBtn.focus();
    }

    /* ----- Thread ----- */
    const nearBottom = () => thread.scrollHeight - thread.scrollTop - thread.clientHeight < STICK_PX;

    function scrollThread(force) {
      if (!thread) return;
      if (!force && !nearBottom()) return;
      const top = thread.scrollHeight;
      if (force && !reduced() && typeof thread.scrollTo === 'function') thread.scrollTo({ top, behavior: 'smooth' });
      else thread.scrollTop = top;
    }

    function pinThread() {
      if (thread && !ac.signal.aborted) thread.scrollTop = thread.scrollHeight;
    }

    function trimThread() {
      const keep = parseInt(thread.dataset.keep, 10) || 0;
      if (keep) while (thread.children.length > keep) thread.firstElementChild.remove();
    }

    function userMessage(text, cmd, attached) {
      const li = el('li', 'msg msg--user is-new');
      const bubble = el('div', 'msg__bubble');
      if (text || cmd) {
        const p = el('p');
        if (cmd) p.append(el('span', 'msg__cmd', `/${cmd}`), text ? ' ' : '');
        if (text) p.append(text);
        bubble.append(p);
      }
      if (attached.length) {
        const ul = el('ul', 'msg__files');
        ul.setAttribute('aria-label', T('Attached files'));
        attached.forEach(f => {
          const chip = el('li', 'mini-chip');
          chip.dataset.kind = f.kind;
          chip.append(el('span', 'mini-chip__ext', extOf(f.name)), el('span', 'mini-chip__name', f.name));
          ul.append(chip);
        });
        bubble.append(ul);
      }
      li.append(bubble);
      return li;
    }

    function aiMessage(mono) {
      const li = el('li', 'msg msg--ai is-new');
      li.setAttribute('aria-busy', 'true');
      const avatar = el('span', 'avatar');
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = ICON_GEM;
      const body = el('div', 'msg__body');
      const textEl = el('div', `msg__text ${mono ? 'is-mono' : 'is-plain'}`);
      const thinking = el('span', 'thinking');
      const dots = el('span', 'thinking__dots');
      dots.setAttribute('aria-hidden', 'true');
      dots.append(el('i'), el('i'), el('i'));
      thinking.append(dots, el('span', 'thinking__label', T(MODELS[model].thinking)));
      textEl.append(thinking);
      const meta = el('p', 'msg__meta');
      body.append(textEl, meta);
      li.append(avatar, body);
      return { li, textEl, meta };
    }

    /* ----- Sending and the fake generation ----- */
    function trySend() {
      closeSlash();
      const state = sendState();
      if (state === 'idle') { setNote(T('Write a message or attach a file first.'), 'error'); return; }
      if (state === 'blocked') {
        setNote(fill(T('{n} characters over the limit. Trim the message to send.'), { n: nf.format(input.value.length - limit) }), 'error');
        return;
      }
      if (files.some(f => f.uploading)) { setNote(T('Wait for the upload to finish.'), 'error'); return; }

      const text = input.value.trim();
      const cmd = command;
      const attached = files.map(f => ({ name: f.name, kind: f.kind }));
      const reply = (cmd && REPLIES[cmd]) || DEFAULT_REPLIES[replyTurn++ % DEFAULT_REPLIES.length];
      const ai = aiMessage(!!reply.mono);

      if (thread) {
        thread.append(userMessage(text, cmd, attached), ai.li);
        trimThread();
        pinned = true;
        scrollThread(true);
      }
      input.value = '';
      clearFiles();
      clearCommand();

      gen = Object.assign(ai, {
        parts: T(reply.text).match(/\S+\s*/g) || [],
        i: 0, node: null, timer: 0, pending: null,
        model, start: performance.now(),
      });
      form.classList.add('is-generating');
      update();
      setNote(T('Ostrel is replying. Press Esc or the stop button to stop.'), 'live');
      announce(T('Message sent.'));
      schedule(beginStream, MODELS[model].think);
    }

    // Timers wait while the tab is hidden and resume where they left off.
    function schedule(fn, ms) {
      gen.timer = setTimeout(() => {
        if (!gen) return;
        if (document.hidden) gen.pending = fn; else fn();
      }, ms);
    }

    function beginStream() {
      gen.textEl.textContent = '';
      gen.node = document.createTextNode('');
      gen.textEl.append(gen.node);
      gen.li.classList.add('is-streaming');
      tick();
    }

    function tick() {
      const calm = reduced();
      const n = calm ? REDUCED_WORDS_PER_TICK : 1;
      gen.node.appendData(gen.parts.slice(gen.i, gen.i + n).join(''));
      gen.i += n;
      scrollThread(false);
      if (gen.i >= gen.parts.length) { finish(false); return; }
      const ms = calm ? REDUCED_TICK_MS : MODELS[gen.model].wordMs * (0.6 + Math.random() * 0.8);
      schedule(tick, ms);
    }

    function finish(stopped) {
      if (!gen) return;
      const g = gen;
      gen = null;
      clearTimeout(g.timer);
      g.li.classList.remove('is-streaming');
      g.li.removeAttribute('aria-busy');
      if (stopped && (!g.node || !g.node.data.trim())) {
        g.textEl.className = 'msg__text';
        g.textEl.textContent = '';
        g.textEl.append(el('span', 'msg__muted', T('Stopped before the first word.')));
      }
      const secs = (performance.now() - g.start) / 1000;
      g.meta.append(`${MODELS[g.model].name} · ${nf1.format(secs)} s`);
      if (stopped) g.meta.append(el('span', 'badge', T('Stopped')));
      form.classList.remove('is-generating');
      setNote('');
      updateSend();
      scrollThread(false);
      announce(T(stopped ? 'Generation stopped.' : 'Reply finished.'));
    }

    /* ----- Events ----- */
    on(form, 'submit', e => {
      e.preventDefault();
      if (gen) finish(true); else trySend();
    });

    on(input, 'input', () => {
      if (note.dataset.tone === 'error') setNote('');
      update();
      detectSlash();
    });
    on(input, 'click', detectSlash);

    on(input, 'keydown', e => {
      if (slash.open) {
        const n = slash.items.length;
        if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
          e.preventDefault();
          selectSlash((slash.index + (e.key === 'ArrowDown' ? 1 : -1) + n) % n);
          return;
        }
        if ((e.key === 'Enter' || e.key === 'Tab') && !e.shiftKey && n) {
          e.preventDefault();
          pickSlash(slash.index);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          slash.dismissed = true;
          closeSlash();
          return;
        }
        if (e.key === 'Enter' && !n) closeSlash();
      }
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229) {
        e.preventDefault();
        if (!gen) trySend();
        return;
      }
      if (e.key === 'Backspace' && command && input.selectionStart === 0 && input.selectionEnd === 0) {
        e.preventDefault();
        clearCommand();
        announce(T('Command removed.'));
      }
    });

    on(slashBtn, 'click', () => {
      input.focus();
      const pos = input.selectionStart;
      const prev = input.value[pos - 1];
      const insert = pos > 0 && prev && !/\s/.test(prev) ? ' /' : '/';
      if (typeof input.setRangeText === 'function') input.setRangeText(insert, pos, input.selectionEnd, 'end');
      else { input.value = input.value.slice(0, pos) + insert + input.value.slice(input.selectionEnd); input.setSelectionRange(pos + insert.length, pos + insert.length); }
      slash.dismissed = false;
      update();
      detectSlash();
    });

    on(modelBtn, 'click', () => (modelOpen() ? closeModels(true) : openModels()));
    on(modelBtn, 'keydown', e => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openModels(); }
    });
    on(modelList, 'keydown', e => {
      const opts = [...modelList.children];
      const i = opts.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); focusModel(i + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusModel(i - 1); }
      else if (e.key === 'Home') { e.preventDefault(); focusModel(0); }
      else if (e.key === 'End') { e.preventDefault(); focusModel(opts.length - 1); }
      else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) { e.preventDefault(); selectModel(opts[i].dataset.model, true); closeModels(true); }
      else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); closeModels(true); }
    });

    on(form, 'keydown', e => {
      if (e.key === 'Escape' && gen) { e.preventDefault(); finish(true); }
    });
    on(form, 'focusout', e => {
      if (e.relatedTarget && form.contains(e.relatedTarget)) return;
      closeSlash();
      closeModels(false);
    });
    on(document, 'pointerdown', e => {
      const t = e.target;
      if (!modelMenu.contains(t) && !modelBtn.contains(t)) closeModels(false);
      if (!slashMenu.contains(t) && t !== input && !slashBtn.contains(t)) closeSlash();
    });

    on(attachBtn, 'click', () => fileInput.click());
    on(fileInput, 'change', () => {
      addFiles(Array.from(fileInput.files || []), true);
      fileInput.value = '';
    });
    on(chipsEl, 'scroll', updateChipsFade, { passive: true });

    const hasFiles = e => !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));
    on(form, 'dragenter', e => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth++;
      form.classList.add('is-dropping');
    });
    on(form, 'dragover', e => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });
    on(form, 'dragleave', e => {
      if (!hasFiles(e)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (!dragDepth) form.classList.remove('is-dropping');
    });
    on(form, 'drop', e => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth = 0;
      form.classList.remove('is-dropping');
      addFiles(Array.from(e.dataTransfer.files || []), true);
      input.focus();
    });

    on(document, 'visibilitychange', () => {
      if (document.hidden || !gen || !gen.pending) return;
      const fn = gen.pending;
      gen.pending = null;
      fn();
    });

    if (thread) on(thread, 'scroll', () => { pinned = nearBottom(); }, { passive: true });

    let ro = null;
    let threadRo = null;
    const queueLayout = () => { if (!layoutRaf) layoutRaf = requestAnimationFrame(applyLayout); };
    if (typeof window.ResizeObserver === 'function') {
      ro = new ResizeObserver(queueLayout);
      ro.observe(form);
      // When the composer grows or the font settles, the thread box changes size; keep it on the newest message.
      if (thread) {
        threadRo = new ResizeObserver(() => { if (pinned) pinThread(); });
        threadRo.observe(thread);
      }
    } else on(window, 'resize', queueLayout);

    /* ----- Initial state ----- */
    buildModels();
    selectModel(model, false);
    try {
      const preset = JSON.parse(form.dataset.files || '[]');
      if (Array.isArray(preset)) addFiles(preset.filter(f => f && typeof f.name === 'string').map(f => ({ name: f.name, size: Number(f.size) || 0 })), false);
    } catch { /* invalid data-files: start without chips */ }
    if (COMMANDS.some(c => c.id === form.dataset.command)) setCommand(form.dataset.command, false);
    applyLayout();
    update();

    // Open the thread on its latest message, like a chat app; again once the web font has settled the heights.
    pinThread();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (ac.signal.aborted) return;
        autoGrow();
        updateChipsFade();
        if (pinned) pinThread();
      }, () => {});
    }

    return function destroy() {
      ac.abort();
      if (ro) ro.disconnect();
      if (threadRo) threadRo.disconnect();
      cancelAnimationFrame(layoutRaf);
      clearTimeout(srTimer);
      if (gen) clearTimeout(gen.timer);
      gen = null;
      files.forEach(f => cancelAnimationFrame(f.raf));
    };
  }

  /* ---------- Page wiring ---------- */
  function init() {
    const locale = window.KX_LANG === 'pt' ? 'pt-BR' : 'en-US';
    nf = new Intl.NumberFormat(locale);
    nf1 = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    const destroyers = Array.from(document.querySelectorAll(SELECTOR), mount);

    // CSS animations pause off screen and while the tab is hidden.
    let io = null;
    if (typeof window.IntersectionObserver === 'function') {
      io = new IntersectionObserver(entries => entries.forEach(en => en.target.classList.toggle('is-paused', !en.isIntersecting)));
      document.querySelectorAll(SCOPE_SELECTOR).forEach(s => io.observe(s));
    }
    const onVisibility = () => document.body.classList.toggle('is-paused', document.hidden);
    document.addEventListener('visibilitychange', onVisibility);

    // Teardown hook for hosts that mount and unmount the demo.
    window.AiChatComposer = {
      destroy() {
        destroyers.forEach(d => d());
        if (io) io.disconnect();
        document.removeEventListener('visibilitychange', onVisibility);
      },
    };
  }

  // Runs after ../i18n.js has translated the markup, so the counter reads the final text.
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
