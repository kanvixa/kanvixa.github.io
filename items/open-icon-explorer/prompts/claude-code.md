# {{BRAND}} · Open Icon Explorer · Claude Code

A searchable explorer for the Lucide icon set: filter by name or tag, set size, stroke width and color, and copy the SVG of any icon with one click. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:open-icon-explorer/index.html}}`: header, search field, size, stroke and color controls, grid, detail panel, credit link
- `{{FILE:open-icon-explorer/explorer.js}}`: data loading, search index, tile and SVG building, selection, copy with fallback
- `{{FILE:open-icon-explorer/explorer.css}}`: toolbar, grid, tiles, detail panel, responsive layout

## Dependencies (exact versions)

- `lucide-static@1.81.0` (ISC). Data files `lucide-static/icon-nodes.json` and `lucide-static/tags.json`; replace the two `vendor/` files. The license file also carries the MIT notice for the icons derived from Feather.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, package manager, and whether the dependency is already installed. If it is installed at a different version, stop and ask.
2. Install `lucide-static@1.81.0` with the project's package manager. Do not copy the demo's `vendor/` folder.
3. Create the files, adapting names and extensions to the stack:
   - `components/{{brand}}/open-icon-explorer.tsx` from `index.html, explorer.js`: markup and behavior (extension follows the detected stack)
   - `components/{{brand}}/open-icon-explorer.css` from `explorer.css`: styles without the demo-page rules (extension follows the detected stack)
4. Fix what the move breaks:
   - Load `lucide-static/icon-nodes.json` and `lucide-static/tags.json` from the installed package with a dynamic `import()` (about 1.5 MB, keep it out of the main bundle) instead of `fetch('./vendor/...')`. Move the top-level `await` into an effect.
   - Icons are built with `createElementNS` and `setAttribute`, and the copied markup comes from `XMLSerializer`. Do not switch to `innerHTML` or `dangerouslySetInnerHTML`.
   - Size, stroke and color reach the tiles through `--icon-size`, `--icon-stroke` and `--icon-color` set on the root element. Copy falls back to `document.execCommand('copy')` when the Clipboard API is blocked; keep both paths. The `html` and `body` rules belong to the demo page.
5. Keep the "Built on Lucide (ISC)" link visible and add lucide-static 1.81.0 (ISC, https://github.com/lucide-icons/lucide) to the project's third-party notices.
6. Apply the customizations the user asked for (none given: keep the defaults) and mount the item where the user said (nowhere named: create a demo route and report its path).
7. Run the verification below and fix what fails.

## Customization points

- Behavior: `PAGE_SIZE` 180, `INITIAL_ICON` 'sparkles', `BASE_ATTRS` (Lucide's default SVG attributes).
- Controls in the markup: size 16 to 48 step 2 (default 28), stroke 1 to 3 step 0.25 (default 2), five color radios (the first is `currentColor`).
- Colors: the `:root` variables in `explorer.css`. Another icon set works if its data has the same two shapes.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. The page scrolls normally; the toolbar and the panel stay in view on wide screens.
3. The item has no animation, so `prefers-reduced-motion` changes nothing; if the data fails to load, the count line says so and the grid stays empty.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Typing filters the grid and updates the count; clicking a tile selects it, fills the panel and copies markup that renders when pasted into an `.svg` file; "Show more" adds 180 tiles.
