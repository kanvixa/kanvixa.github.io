# {{BRAND}} · Topo Lines · Lovable

Paste everything below into the Lovable chat.

---

Add a reusable background component to this Vite + React project: an animated background of slow contour lines (a topographic map that turns and breathes) behind a block of content. It is one SVG filled by a short script and animated by CSS.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:topo-lines/index.html}}`: markup: root, empty `<svg>`, sample content
- `{{FILE:topo-lines/topo-lines.js}}`: options, ring generator, pause when hidden
- `{{FILE:topo-lines/topo-lines.css}}`: colors, ring styles, the two keyframes, reduced motion, sample content

Do not install any package. This needs none.

Create these files:

- `components/{{brand}}/topo-lines/TopoLines.<ext>` from `index.html`
- `components/{{brand}}/topo-lines/topo-lines.js` from `topo-lines.js`
- `components/{{brand}}/topo-lines/topo-lines.css` from `topo-lines.css`

Rules:

- Make it one React component called `TopoLines` that draws the background and shows its `children` on top. Do not copy the sample headline and buttons into the component.
- `topo-lines.js` runs once at load on the first `[data-topo-lines]` in the document. Turn it into a function that receives the root element, and return a cleanup that must disconnect the IntersectionObserver, remove the `visibilitychange` listener and remove the generated `<g>` groups from the SVG (otherwise React StrictMode draws every ring twice). The source has no teardown.
- `topo-lines.css` has three numbered parts. Port part 2 (`.topo`, `.topo__bg`, `.topo__ring*`, `.topo__spin`, `.topo__breathe` and the keyframes). Drop part 1 (page rules on `*`, `html`, `body`) and part 3 (sample content).
- The background fills its root (`position: absolute; inset: 0`). Let the parent decide the height, and keep `position: relative; isolation: isolate; overflow: hidden` on the root so the background stays behind the children.
- Keep the nesting `g[transform=translate] > .topo__spin > .topo__breathe > path`: each family is moved to its peak by the attribute and animated around `transform-origin: 0 0`.
- Keep `viewBox="0 0 1600 1000"` and `preserveAspectRatio="xMidYMid slice"` on the SVG; `PEAKS` coordinates are in that space.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them props with these defaults):

- Colors: `COLORS` (`background` #ddd2b4, `line` #1d231c, `accent` #b5532a). The script writes them to `--topo-bg`, `--topo-line`, `--topo-accent` on the root; the CSS holds the same defaults.
- Lines: `LINE_OPACITY` (0.34), `LINE_WIDTH` (1.1), `ACCENT_EVERY` (5; 0 turns the accent rings off).
- Motion: `ROTATE_SECONDS` (240, one turn), `BREATHE_SECONDS` (16, one breath), `BREATHE_SCALE` (1.06).
- Terrain: `PEAKS` (two families: 28 rings with gap 44 at 1090, 440; 7 rings with gap 34 at 250, 930), `WOBBLE` (0.16), `DRIFT` (0.07), `SEED` (7). Raising `WOBBLE` or `DRIFT` much further can make neighbouring rings cross.
- Content on top: [YOUR HEADLINE AND TEXT, OR "keep the sample text"]

Use it as the background of the hero on the home page [OR: NAME THE PAGE AND SECTION].

It is done when:

- The page scrolls smoothly over the background, and the background never blocks scrolling or taps.
- With "reduce motion" turned on in the operating system: the lines are still there but stand completely still.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- Two ring families are visible, a large one right of center and a small one at the bottom left that covers the lines under it; every fifth ring uses the accent color.
