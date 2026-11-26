/* FAQ Accordion with Search — plain JavaScript on native <details>, no dependencies.
   Search filters the questions and highlights the term; the URL hash opens one answer directly.
   Without this script the accordion still opens and closes, and the anchors still work. */
const ROOT_SELECTOR = '.faq';
const SINGLE_OPEN = true;        // true: opening one answer closes the others (not applied while a search is active)
const MIN_CHARS = 2;             // the search starts at this many characters
const INITIAL_QUERY = 'invoice'; // demo only: pre-filled search so the highlight is visible at once; use '' in a product

(() => {
  const root = document.querySelector(ROOT_SELECTOR);
  if (!root) return;
  const input = root.querySelector('.faq-search__input'), clear = root.querySelector('.faq-search__clear');
  const status = root.querySelector('.faq-status'), empty = root.querySelector('.faq-empty');
  /* For each item: the elements whose text is searched, and their original HTML to restore before each new highlight. */
  const items = [...root.querySelectorAll('.faq-item')].map((el) => {
    const parts = [...el.querySelectorAll('.faq-q, .faq-a p')];
    return { el, parts, html: parts.map((p) => p.innerHTML), text: parts.map((p) => p.textContent).join(' ').toLowerCase() };
  });
  let query = '';

  /* Wraps every occurrence of q inside node in <mark>, working on text nodes so existing tags are kept.
     ponytail: matches the typed phrase as one piece and assumes lower-casing keeps the text length (true for
     English and most Latin text); for accent-insensitive or multi-word search, replace this and the filter below. */
  function highlight(node, q) {
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT), texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    texts.forEach((t) => {
      let i = t.data.toLowerCase().lastIndexOf(q);
      while (i !== -1) {
        const hit = t.splitText(i);
        hit.splitText(q.length);
        const mark = document.createElement('mark');
        hit.replaceWith(mark);
        mark.appendChild(hit);
        i = i > 0 ? t.data.toLowerCase().lastIndexOf(q, i - 1) : -1;
      }
    });
  }

  function filter() {
    const typed = input.value.trim().toLowerCase();
    const q = typed.length >= MIN_CHARS ? typed : '';
    let shown = 0;
    items.forEach((it) => {
      it.parts.forEach((p, i) => { p.innerHTML = it.html[i]; });
      const match = !q || it.text.includes(q);
      it.el.hidden = !match;
      if (!match) return;
      shown++;
      if (q) {
        it.parts.forEach((p) => highlight(p, q));
        if (!it.el.open) { it.el.open = true; it.el.dataset.bySearch = ''; }     // show where the term was found
      } else if ('bySearch' in it.el.dataset) {
        it.el.open = false; delete it.el.dataset.bySearch;                        // close what the search opened
      }
    });
    query = q;
    clear.hidden = !input.value;
    empty.hidden = shown > 0;
    status.textContent = q ? `${shown} of ${items.length} questions match “${typed}”.` : '';
  }

  function openFromHash() {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; }
    const it = id && items.find((x) => x.el.id === id);
    if (!it) return;
    if (it.el.hidden) { input.value = ''; filter(); }      // the target was filtered out: drop the search
    it.el.open = true;
  }

  items.forEach((it) => it.el.addEventListener('toggle', () => {
    if (!SINGLE_OPEN || query || !it.el.open) return;
    items.forEach((other) => { if (other !== it) other.el.open = false; });
  }));
  input.addEventListener('input', filter);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape' && input.value) { input.value = ''; filter(); } });
  clear.addEventListener('click', () => { input.value = ''; filter(); input.focus({ preventScroll: true }); });
  addEventListener('hashchange', openFromHash);

  if (INITIAL_QUERY && !location.hash) input.value = INITIAL_QUERY;
  filter();
  openFromHash();
})();
