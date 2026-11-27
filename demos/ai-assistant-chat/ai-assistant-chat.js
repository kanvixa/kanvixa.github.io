/* AI Assistant Chat — plain JavaScript, no dependencies, no network.
   Everything lives in memory. Replace reply() with a call to your own assistant service. */
const DATA = {
  brand: 'Brightdesk',
  newTitle: 'New conversation',
  thinkingLabel: 'Thinking',
  timing: { thinkMs: 900, typeMs: 16, typeChars: 2 },   // delay before the reply; interval and characters per tick
  suggestions: [
    'Summarize this week\'s activity.',
    'How do I invite a teammate?',
    'Which invoices are overdue?'
  ],
  /* Simulated answers: the first entry whose keyword appears in the question wins. */
  replies: [
    { match: ['summar', 'week', 'activity'],
      text: 'Here is a summary of this week:\n\n• 14 tasks were completed, 3 more than last week.\n• 2 projects moved to review.\n• 1 deadline was rescheduled to December 4.\n\nWould you like the list of completed tasks?' },
    { match: ['invite', 'teammate', 'member', 'team'],
      text: 'To invite a teammate, open Settings, choose Team, and select Invite member. Enter the email address, pick a role, and send the invitation. The person receives a link that stays valid for seven days.' },
    { match: ['invoice', 'overdue', 'billing', 'payment'],
      text: 'Two invoices are overdue:\n\n• INV-2045, $760.00, due on November 20.\n• INV-2040, $8,875.00, due on November 13.\n\nI can draft a payment reminder for either customer.' },
    { match: ['export', 'csv', 'report', 'download'],
      text: 'You can export any report from the Reports page. Select the report, choose Export, and pick CSV or PDF. Large exports are prepared in the background and appear under Downloads.' }
  ],
  fallback: 'This is a simulated reply. In your product, this text comes from your assistant service. Try one of the suggested questions to see a longer answer.',
  conversations: [
    { id: 'c1', title: 'Quarterly report export', messages: [
      { role: 'user', text: 'How can I export the quarterly revenue report?' },
      { role: 'ai', text: 'Open Reports and select Quarterly revenue. Choose Export in the upper right corner, then pick CSV or PDF. The file includes every row that matches your current filters.' },
      { role: 'user', text: 'Can I schedule that export to run every month?' },
      { role: 'ai', text: 'Yes. In the same Export menu, select Schedule. Choose "Monthly", set the day, and add the recipients.\n\nThe report is sent by email on the morning of the day you select.' }
    ] },
    { id: 'c2', title: 'Inviting the design team', messages: [
      { role: 'user', text: 'How do I invite a teammate?' },
      { role: 'ai', text: 'To invite a teammate, open Settings, choose Team, and select Invite member. Enter the email address, pick a role, and send the invitation.' }
    ] },
    { id: 'c3', title: 'Overdue invoices', messages: [
      { role: 'user', text: 'Which invoices are overdue?' },
      { role: 'ai', text: 'Two invoices are overdue: INV-2045 and INV-2040. I can draft a payment reminder for either customer.' }
    ] }
  ]
};

/* Storefront translation: kxT and KX_LANG come from ../i18n.js. Without them everything stays in English.
   The sample texts are translated here, at the source, because replies are typed out a few characters at a time. */
const T = window.kxT || ((s) => s);
const PT = window.KX_LANG === 'pt';
const PT_MATCH = [['resum', 'semana', 'atividade'], ['convid', 'colega', 'membro', 'equipe'], ['fatura', 'vencid', 'atras', 'cobran', 'pagamento'], ['export', 'csv', 'relat', 'baixar']];
DATA.newTitle = T(DATA.newTitle);
DATA.thinkingLabel = T(DATA.thinkingLabel);
DATA.fallback = T(DATA.fallback);
DATA.suggestions = DATA.suggestions.map((s) => T(s));
DATA.replies.forEach((r, i) => { r.text = T(r.text); if (PT) r.match = PT_MATCH[i]; });
DATA.conversations.forEach((c) => { c.title = T(c.title); c.messages.forEach((m) => { m.text = T(m.text); }); });

/* Must match the drawer breakpoint in ai-assistant-chat.css. */
const MOBILE_QUERY = '(max-width: 860px)';

const $ = (id) => document.getElementById(id);
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const side = $('side'), scrim = $('scrim'), menuBtn = $('menuBtn');
const log = $('log'), input = $('input'), live = $('live');

const convs = DATA.conversations;
let activeId = convs[0].id;
let nextId = convs.length + 1;
let busy = false;
let typeTimer = 0;

const current = () => convs.find((c) => c.id === activeId);

/* Swap this for a request to your assistant. It receives the question and returns the answer text. */
function reply(question) {
  const q = question.toLowerCase();
  const hit = DATA.replies.find((r) => r.match.some((k) => q.includes(k)));
  return hit ? hit.text : DATA.fallback;
}

/* ---------- render ---------- */
function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}
function addMessage(m) {
  const row = el('div', 'ac-msg ac-msg-' + m.role);
  row.append(el('span', 'ac-sr', m.role === 'ai' ? 'Assistant: ' : 'You: '));
  if (m.role === 'ai') { const b = el('span', 'ac-badge', 'AI'); b.setAttribute('aria-hidden', 'true'); row.append(b); }
  const bubble = el('div', 'ac-bubble', m.text);
  row.append(bubble);
  log.append(row);
  log.scrollTop = log.scrollHeight;
  return bubble;
}
function renderList() {
  const list = $('list');
  list.textContent = '';
  convs.forEach((c) => {
    const b = el('button', 'ac-conv');
    b.type = 'button';
    b.dataset.id = c.id;
    if (c.id === activeId) b.setAttribute('aria-current', 'true');
    const n = c.messages.length;
    b.append(el('span', 'ac-conv-title', c.title), el('span', 'ac-conv-meta', PT ? (n === 1 ? '1 mensagem' : n + ' mensagens') : (n === 1 ? '1 message' : n + ' messages')));
    const li = el('li');
    li.append(b);
    list.append(li);
  });
}
function renderConversation() {
  const c = current();
  $('title').textContent = c.title;
  log.textContent = '';
  if (!c.messages.length) {
    const empty = el('div', 'ac-empty');
    empty.append(el('strong', '', 'How can I help you today?'), el('p', '', 'Ask a question or choose one of the suggestions below.'));
    log.append(empty);
  }
  c.messages.forEach(addMessage);
}
function setBusy(value) {
  busy = value;
  $('sendBtn').disabled = value;
  document.querySelectorAll('.ac-chip').forEach((b) => { b.disabled = value; });
}
function select(id) {
  if (typeTimer) { clearInterval(typeTimer); typeTimer = 0; setBusy(false); }   // the full reply is already stored
  activeId = id;
  renderList();
  renderConversation();
}

/* ---------- sending ---------- */
function typeOut(bubble, text) {
  const done = () => { setBusy(false); live.textContent = (PT ? 'O assistente respondeu: ' : 'Assistant replied: ') + text; };
  if (reduced.matches) { bubble.textContent = text; log.scrollTop = log.scrollHeight; done(); return; }
  let i = 0;
  typeTimer = setInterval(() => {
    i += DATA.timing.typeChars;
    bubble.textContent = text.slice(0, i);
    log.scrollTop = log.scrollHeight;
    if (i >= text.length) { clearInterval(typeTimer); typeTimer = 0; done(); }
  }, DATA.timing.typeMs);
}
function send(raw) {
  const text = raw.trim();
  if (!text || busy) return;
  const conv = current();
  if (!conv.messages.length) log.textContent = '';
  conv.messages.push({ role: 'user', text });
  if (conv.title === DATA.newTitle) { conv.title = text.length > 40 ? text.slice(0, 40).trimEnd() + '…' : text; $('title').textContent = conv.title; }
  addMessage({ role: 'user', text });
  renderList();
  setBusy(true);

  const bubble = addMessage({ role: 'ai', text: '' });
  const dots = el('span', 'ac-thinking');
  dots.append(el('i'), el('i'), el('i'), el('span', '', DATA.thinkingLabel));
  bubble.append(dots);
  log.scrollTop = log.scrollHeight;
  live.textContent = 'The assistant is preparing a reply.';

  setTimeout(() => {
    const answer = reply(text);
    conv.messages.push({ role: 'ai', text: answer });
    renderList();
    if (conv.id !== activeId || !bubble.isConnected) { setBusy(false); if (conv.id === activeId) renderConversation(); return; }
    typeOut(bubble, answer);
  }, reduced.matches ? 250 : DATA.timing.thinkMs);
}

function autosize() {
  input.style.height = 'auto';
  input.style.height = input.scrollHeight + 'px';     // capped by max-height in the CSS
}
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (busy) return;
  send(input.value);
  input.value = '';
  autosize();
});
input.addEventListener('input', autosize);
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); }
});

$('suggest').append(...DATA.suggestions.map((s) => { const b = el('button', 'ac-chip', s); b.type = 'button'; return b; }));
$('suggest').addEventListener('click', (e) => {
  const b = e.target.closest('.ac-chip');
  if (b) send(b.textContent);
});

/* ---------- conversations: new, select, rename, delete ---------- */
function newConversation() {
  const c = { id: 'c' + (nextId++), title: DATA.newTitle, messages: [] };
  convs.unshift(c);
  select(c.id);
  closeDrawer(false);
  input.focus();
}
$('newBtn').addEventListener('click', newConversation);
$('list').addEventListener('click', (e) => {
  const b = e.target.closest('.ac-conv');
  if (!b) return;
  select(b.dataset.id);
  closeDrawer(true);
});

const renameDlg = $('renameDlg'), deleteDlg = $('deleteDlg'), renameInput = $('renameInput');
$('renameBtn').addEventListener('click', () => {
  renameInput.value = current().title;
  renameDlg.returnValue = '';          // Escape keeps the previous value otherwise
  renameDlg.showModal();
  renameInput.select();
});
renameDlg.addEventListener('close', () => {
  const name = renameInput.value.trim();
  if (renameDlg.returnValue !== 'save' || !name) return;
  current().title = name;
  $('title').textContent = name;
  renderList();
});
$('deleteBtn').addEventListener('click', () => {
  $('deleteText').textContent = PT ? `A conversa "${current().title}" e suas mensagens serão removidas. Esta ação não pode ser desfeita.` : `"${current().title}" and its messages will be removed. This action cannot be undone.`;
  deleteDlg.returnValue = '';
  deleteDlg.showModal();
});
deleteDlg.addEventListener('close', () => {
  if (deleteDlg.returnValue !== 'delete') return;
  convs.splice(convs.findIndex((c) => c.id === activeId), 1);
  if (!convs.length) convs.push({ id: 'c' + (nextId++), title: DATA.newTitle, messages: [] });
  select(convs[0].id);
  live.textContent = 'The conversation was deleted.';
});

/* ---------- history drawer (phones) ---------- */
const isOpen = () => side.classList.contains('is-open');
const focusables = () => [...side.querySelectorAll('button:not([disabled])')].filter((n) => n.getClientRects().length);
function openDrawer() {
  side.classList.add('is-open');
  side.setAttribute('role', 'dialog');
  side.setAttribute('aria-modal', 'true');
  scrim.hidden = false;
  menuBtn.setAttribute('aria-expanded', 'true');
  (side.querySelector('[aria-current="true"]') || focusables()[0]).focus();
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
window.matchMedia(MOBILE_QUERY).addEventListener('change', () => closeDrawer(false));
document.addEventListener('keydown', (e) => {
  if (!isOpen()) return;
  if (e.key === 'Escape') { closeDrawer(true); return; }
  if (e.key !== 'Tab') return;
  const f = focusables(), first = f[0], last = f[f.length - 1];
  if (!side.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});

$('brand').textContent = DATA.brand;
renderList();
renderConversation();
