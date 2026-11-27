// Shared by every demo: shows the demo in Brazilian Portuguese when the visitor chose it in the storefront.
// A demo opts in with two lines in <head>, before its own scripts:
//   <script src="pt.js"></script>      -> window.KX_PT = { 'English text': 'Texto em português', ... }
//   <script src="../i18n.js"></script>
// English stays in the markup. Text that the demo builds in JavaScript or draws on a canvas goes through kxT('English text').
(() => {
  let lang = new URLSearchParams(location.search).get('lang');
  if (lang !== 'pt' && lang !== 'en') { try { lang = localStorage.getItem('lang'); } catch {} }
  if (lang !== 'pt' && lang !== 'en') lang = /^pt/i.test(navigator.language || '') ? 'pt' : 'en';
  const dict = lang === 'pt' && window.KX_PT ? window.KX_PT : null;
  window.KX_LANG = dict ? 'pt' : 'en';
  // Keeps the leading and trailing whitespace of the original, so inline spacing survives.
  const say = s => { if (!dict || typeof s !== 'string') return s; const k = s.trim(); return k && dict[k] != null ? s.replace(k, dict[k]) : s; };
  window.kxT = say;
  if (!dict) return;
  document.documentElement.lang = 'pt-BR';
  const ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'data-label'];
  const walk = root => {
    if (root.nodeType === 3) { const v = say(root.nodeValue); if (v !== root.nodeValue) root.nodeValue = v; return; }
    if (root.nodeType !== 1 || root.tagName === 'SCRIPT' || root.tagName === 'STYLE') return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const p = n.parentNode.tagName; if (p === 'SCRIPT' || p === 'STYLE') continue; const v = say(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v; }
    for (const img of root.querySelectorAll('img[data-src-pt]')) if (img.getAttribute('src') !== img.dataset.srcPt) img.src = img.dataset.srcPt; // screenshots with text
    for (const el of [root, ...root.querySelectorAll('[placeholder],[aria-label],[title],[alt],[data-label]')])
      for (const a of ATTRS) if (el.hasAttribute(a)) { const v = say(el.getAttribute(a)); if (v !== el.getAttribute(a)) el.setAttribute(a, v); }
  };
  const start = () => {
    document.title = say(document.title);
    walk(document.documentElement);
    new MutationObserver(list => list.forEach(m => m.type === 'characterData' ? walk(m.target) : m.addedNodes.forEach(walk)))
      .observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', start) : start();
})();
