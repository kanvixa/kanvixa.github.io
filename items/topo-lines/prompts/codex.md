# {{BRAND}} · Topo Lines · Codex task specification

## Goal

Add an animated background of slow contour lines (a topographic map that turns and breathes) behind a block of content. It is one SVG filled by a short script and animated by CSS. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:topo-lines/index.html}}`: markup: root, empty `<svg>`, sample content
- `{{FILE:topo-lines/topo-lines.js}}`: options, ring generator, pause when hidden
- `{{FILE:topo-lines/topo-lines.css}}`: colors, ring styles, the two keyframes, reduced motion, sample content

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager. Adapt to what the repository uses and record the result in the final summary.

## Dependencies

None. Plain HTML, CSS and JavaScript: no packages, no CDN, no web font (the demo uses a system font stack). Do not install anything.

## Deliverables (in a component framework, the first is one component that renders the background and its `children`)

- `components/{{brand}}/topo-lines/TopoLines.<ext>` from `index.html`
- `components/{{brand}}/topo-lines/topo-lines.js` from `topo-lines.js`
- `components/{{brand}}/topo-lines/topo-lines.css` from `topo-lines.css`

## Constraints

- `topo-lines.js` runs once at load on the first `[data-topo-lines]` in the document. Turn it into a function that receives the root element, and return a cleanup that must disconnect the IntersectionObserver, remove the `visibilitychange` listener and remove the generated `<g>` groups from the SVG (otherwise React StrictMode draws every ring twice). The source has no teardown.
- `topo-lines.css` has three numbered parts. Port part 2 (`.topo`, `.topo__bg`, `.topo__ring*`, `.topo__spin`, `.topo__breathe` and the keyframes). Drop part 1 (page rules on `*`, `html`, `body`) and part 3 (sample content).
- The background fills its root (`position: absolute; inset: 0`). Let the parent decide the height, and keep `position: relative; isolation: isolate; overflow: hidden` on the root so the background stays behind the children.
- Replace the sample headline, paragraph and links with a `children` slot (or the stack's equivalent), and turn the constants at the top of the script into props with the same defaults.
- The script uses `document` and `window`. In a server-rendered framework run it on the client only, in a mount effect.
- Keep the nesting `g[transform=translate] > .topo__spin > .topo__breathe > path`: each family is moved to its peak by the attribute and animated around `transform-origin: 0 0`.
- Keep `viewBox="0 0 1600 1000"` and `preserveAspectRatio="xMidYMid slice"` on the SVG; `PEAKS` coordinates are in that space.

## Customization points (apply only what the user requested)

- Colors: `COLORS` (`background` #ddd2b4, `line` #1d231c, `accent` #b5532a). The script writes them to `--topo-bg`, `--topo-line`, `--topo-accent` on the root; the CSS holds the same defaults.
- Lines: `LINE_OPACITY` (0.34), `LINE_WIDTH` (1.1), `ACCENT_EVERY` (5; 0 turns the accent rings off).
- Motion: `ROTATE_SECONDS` (240, one turn), `BREATHE_SECONDS` (16, one breath), `BREATHE_SCALE` (1.06).
- Terrain: `PEAKS` (two families: 28 rings with gap 44 at 1090, 440; 7 rings with gap 34 at 250, 930), `WOBBLE` (0.16), `DRIFT` (0.07), `SEED` (7). Raising `WOBBLE` or `DRIFT` much further can make neighbouring rings cross.

## Acceptance criteria (report how each was checked)

1. Install, build, type-check and lint commands exit with code 0, and the dependency manifest is unchanged.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. With `prefers-reduced-motion: reduce` the rings are drawn but do not rotate or breathe (computed `animation-name` is `none` on `.topo__spin` and `.topo__breathe`). In a hidden tab or scrolled off screen the root has `data-paused` and the animations stop.
4. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
5. The browser console has no errors in any mode.
6. After teardown, no listener, observer or animation frame from the item remains.
7. Scrolling the page over the background causes no long frames from this code, or the summary states it was not measured.
8. Two ring families are visible, a large one right of center and a small one at the bottom left that covers the lines under it; every fifth ring uses the accent color.

## Final summary must include

Detected stack, files created, customizations applied, each criterion with pass, fail or not measured.
