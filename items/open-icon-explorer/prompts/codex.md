# {{BRAND}} · Open Icon Explorer · Codex task specification

## Goal

Add this component to the repository. A searchable explorer for the Lucide icon set: filter by name or tag, set size, stroke width and color, and copy the SVG of any icon with one click. Port the provided source; do not redesign it.

Step 0, detect the stack: read `package.json`, the build config and one existing component; determine framework, CSS approach, TypeScript or JavaScript and package manager; adapt to them and record the result in the final summary.

## Inputs

- `{{FILE:open-icon-explorer/index.html}}`: header, search field, size, stroke and color controls, grid, detail panel, credit link
- `{{FILE:open-icon-explorer/explorer.js}}`: data loading, search index, tile and SVG building, selection, copy with fallback
- `{{FILE:open-icon-explorer/explorer.css}}`: toolbar, grid, tiles, detail panel, responsive layout

## Dependencies

- `lucide-static` 1.81.0, ISC. Data files `lucide-static/icon-nodes.json` and `lucide-static/tags.json`; replace the two `vendor/` files. The license file also carries the MIT notice for the icons derived from Feather. Install it with the repository's package manager. If it already exists at another version, do not change it; report the conflict and stop.

## Deliverables

- `components/{{brand}}/open-icon-explorer.tsx` from `index.html, explorer.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-icon-explorer.css` from `explorer.css`: styles without the demo-page rules (extension follows the detected stack)

## Constraints

- Load `lucide-static/icon-nodes.json` and `lucide-static/tags.json` from the installed package with a dynamic `import()` (about 1.5 MB, keep it out of the main bundle) instead of `fetch('./vendor/...')`. Move the top-level `await` into an effect.
- Icons are built with `createElementNS` and `setAttribute`, and the copied markup comes from `XMLSerializer`. Do not switch to `innerHTML` or `dangerouslySetInnerHTML`.
- Size, stroke and color reach the tiles through `--icon-size`, `--icon-stroke` and `--icon-color` set on the root element. Copy falls back to `document.execCommand('copy')` when the Clipboard API is blocked; keep both paths. The `html` and `body` rules belong to the demo page.
- Keep the "Built on Lucide (ISC)" link visible and add lucide-static 1.81.0 (ISC, https://github.com/lucide-icons/lucide) to the project's third-party notices. Do not add other dependencies and do not copy the demo's `vendor/` folder.

## Customization points (apply only what the user requested)

- Behavior: `PAGE_SIZE` 180, `INITIAL_ICON` 'sparkles', `BASE_ATTRS` (Lucide's default SVG attributes).
- Controls in the markup: size 16 to 48 step 2 (default 28), stroke 1 to 3 step 0.25 (default 2), five color radios (the first is `currentColor`).
- Colors: the `:root` variables in `explorer.css`. Another icon set works if its data has the same two shapes.

## Acceptance criteria (report how each was checked: pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists `lucide-static` at exactly 1.81.0.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. The item has no animation, so `prefers-reduced-motion` changes nothing; if the data fails to load, the count line says so and the grid stays empty.
4. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
5. The browser console has no errors in any mode, and after teardown no listener, timer, observer or animation frame from the item remains.
6. The page scrolls normally; the toolbar and the panel stay in view on wide screens.
7. Typing filters the grid and updates the count; clicking a tile selects it, fills the panel and copies markup that renders when pasted into an `.svg` file; "Show more" adds 180 tiles; the credit link "Built on Lucide (ISC)" is in the rendered output.
