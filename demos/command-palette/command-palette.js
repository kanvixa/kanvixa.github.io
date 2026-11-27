'use strict';

/* ---------- Options ---------- */
const HOTKEY = 'k';          // pressed with Ctrl (Windows, Linux) or Cmd (macOS)
const OPEN_ON_LOAD = true;   // demo only: start open so the first frame shows the palette

// Keep commands of the same group next to each other: group headers follow array order.
// `hint` is display text only; it does not register a shortcut.
const COMMANDS = [
  { id: 'new-project', group: 'Create', label: 'New project', hint: 'N', keywords: 'add start' },
  { id: 'new-invoice', group: 'Create', label: 'New invoice', keywords: 'bill charge' },
  { id: 'invite', group: 'Create', label: 'Invite teammate', keywords: 'member user add' },
  { id: 'go-dashboard', group: 'Navigate', label: 'Go to dashboard', hint: 'G D', keywords: 'home overview' },
  { id: 'go-reports', group: 'Navigate', label: 'Go to reports', hint: 'G R', keywords: 'analytics charts' },
  { id: 'go-settings', group: 'Navigate', label: 'Open settings', hint: 'G S', keywords: 'preferences config' },
  { id: 'theme', group: 'Account', label: 'Switch theme', keywords: 'dark light appearance' },
  { id: 'sign-out', group: 'Account', label: 'Sign out', keywords: 'log out exit' },
];

// Portuguese storefront view (../i18n.js sets KX_LANG and kxT): the commands are translated here, at the source,
// so the search matches what is on screen. Outside the storefront nothing changes.
const PT = window.KX_LANG === 'pt';
if (PT) COMMANDS.forEach((c) => { c.label = window.kxT(c.label); c.group = window.kxT(c.group); c.keywords = window.kxT(c.keywords); });

const palette = document.getElementById('cp');
const input = document.getElementById('cp-input');
const list = document.getElementById('cp-list');
const emptyMsg = document.getElementById('cp-empty');
const countMsg = document.getElementById('cp-count');
const trigger = document.getElementById('cp-trigger');
const closeBtn = document.getElementById('cp-close');
const runStatus = document.getElementById('cp-status');

// Replace with real actions.
function onRun(command) {
  runStatus.textContent = (PT ? 'Executado: ' : 'Ran: ') + command.label;
}

// ponytail: plain substring match on every typed word; swap in a fuzzy scorer if the list grows past a few hundred.
function filterCommands(query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return COMMANDS.filter((c) => {
    const haystack = (c.label + ' ' + c.group + ' ' + (c.keywords || '')).toLowerCase();
    return words.every((w) => haystack.includes(w));
  });
}

let results = [];
let active = 0;

function el(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function render() {
  results = filterCommands(input.value);
  list.textContent = '';
  let groupName = null;
  let groupBox = null;
  results.forEach((command, index) => {
    if (command.group !== groupName) {
      groupName = command.group;
      groupBox = el('div', 'cp__group');
      groupBox.setAttribute('role', 'group');
      const heading = el('div', 'cp__group-label', groupName);
      heading.id = 'cp-group-' + index;
      heading.setAttribute('role', 'presentation');
      groupBox.setAttribute('aria-labelledby', heading.id);
      groupBox.append(heading);
      list.append(groupBox);
    }
    const option = el('div', 'cp__option');
    option.id = 'cp-opt-' + command.id;
    option.setAttribute('role', 'option');
    option.dataset.index = index;
    option.append(el('span', 'cp__option-label', command.label));
    if (command.hint) option.append(el('kbd', '', command.hint));
    groupBox.append(option);
  });
  list.hidden = results.length === 0;
  emptyMsg.hidden = results.length > 0;
  countMsg.textContent = results.length === 0 ? 'No commands match your search.'
    : PT ? results.length + (results.length === 1 ? ' comando disponível.' : ' comandos disponíveis.')
    : results.length + (results.length === 1 ? ' command' : ' commands') + ' available.';
  setActive(0);
}

function setActive(index) {
  active = index;
  const options = list.querySelectorAll('.cp__option');
  options.forEach((option, i) => option.setAttribute('aria-selected', String(i === index)));
  const current = options[index];
  if (!current) { input.removeAttribute('aria-activedescendant'); return; }
  input.setAttribute('aria-activedescendant', current.id);
  // Manual scrolling instead of scrollIntoView(), which could also scroll a parent page around an iframe.
  if (index === 0) list.scrollTop = 0;
  else if (current.offsetTop < list.scrollTop) list.scrollTop = current.offsetTop;
  else if (current.offsetTop + current.offsetHeight > list.scrollTop + list.clientHeight) {
    list.scrollTop = current.offsetTop + current.offsetHeight - list.clientHeight;
  }
}

function openPalette() {
  if (palette.open) return;
  input.value = '';
  render();
  palette.showModal(); // native modal: page behind is inert, Esc closes, focus returns to the opener
  trigger.setAttribute('aria-expanded', 'true');
  input.focus();
}

function closePalette() {
  if (palette.open) palette.close();
}

function run(command) {
  if (!command) return;
  closePalette();
  onRun(command);
}

input.addEventListener('input', render);

input.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    if (!results.length) return;
    const step = event.key === 'ArrowDown' ? 1 : -1;
    setActive((active + step + results.length) % results.length);
  } else if (event.key === 'Enter') {
    event.preventDefault();
    run(results[active]);
  }
});

// Keep Tab inside the palette: it cycles between the search field and the close button.
palette.addEventListener('keydown', (event) => {
  if (event.key !== 'Tab') return;
  event.preventDefault();
  (document.activeElement === input ? closeBtn : input).focus();
});

list.addEventListener('pointermove', (event) => {
  const option = event.target.closest('.cp__option');
  if (option && Number(option.dataset.index) !== active) setActive(Number(option.dataset.index));
});
list.addEventListener('mousedown', (event) => event.preventDefault()); // keep focus in the field
list.addEventListener('click', (event) => {
  const option = event.target.closest('.cp__option');
  if (option) run(results[Number(option.dataset.index)]);
});

palette.addEventListener('click', (event) => {
  if (event.target === palette) closePalette(); // click on the backdrop
});
palette.addEventListener('close', () => trigger.setAttribute('aria-expanded', 'false'));
closeBtn.addEventListener('click', closePalette);
trigger.addEventListener('click', openPalette);

document.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === HOTKEY) {
    event.preventDefault();
    if (palette.open) closePalette(); else openPalette();
  }
});

const isApple = /Mac|iPhone|iPad/.test(navigator.platform || '');
document.querySelectorAll('[data-shortcut]').forEach((node) => {
  node.textContent = (isApple ? '⌘ ' : 'Ctrl ') + HOTKEY.toUpperCase();
});
trigger.setAttribute('aria-expanded', 'false');

if (OPEN_ON_LOAD) openPalette();
