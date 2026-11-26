# {{BRAND}} · Open Icon Explorer · Cursor (Agent mode)

Use Agent mode. A searchable explorer for the Lucide icon set: filter by name or tag, set size, stroke width and color, and copy the SVG of any icon with one click.

## Context to read first

- `{{FILE:open-icon-explorer/index.html}}`: header, search field, size, stroke and color controls, grid, detail panel, credit link
- `{{FILE:open-icon-explorer/explorer.js}}`: data loading, search index, tile and SVG building, selection, copy with fallback
- `{{FILE:open-icon-explorer/explorer.css}}`: toolbar, grid, tiles, detail panel, responsive layout

## Detect the stack before editing

Read `package.json`, the bundler config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. If the dependency below is already installed at another version, ask before changing it.

## Dependencies (exact versions)

- `lucide-static@1.81.0` (ISC), installed with the project's package manager. Data files `lucide-static/icon-nodes.json` and `lucide-static/tags.json`; replace the two `vendor/` files. The license file also carries the MIT notice for the icons derived from Feather.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/open-icon-explorer.tsx` | `index.html, explorer.js` | markup and behavior (extension follows the detected stack) |
| `components/{{brand}}/open-icon-explorer.css` | `explorer.css` | styles without the demo-page rules (extension follows the detected stack) |

## Rules for the port

- Load `lucide-static/icon-nodes.json` and `lucide-static/tags.json` from the installed package with a dynamic `import()` (about 1.5 MB, keep it out of the main bundle) instead of `fetch('./vendor/...')`. Move the top-level `await` into an effect.
- Icons are built with `createElementNS` and `setAttribute`, and the copied markup comes from `XMLSerializer`. Do not switch to `innerHTML` or `dangerouslySetInnerHTML`.
- Size, stroke and color reach the tiles through `--icon-size`, `--icon-stroke` and `--icon-color` set on the root element. Copy falls back to `document.execCommand('copy')` when the Clipboard API is blocked; keep both paths. The `html` and `body` rules belong to the demo page.
- Keep the "Built on Lucide (ISC)" link visible and add lucide-static 1.81.0 (ISC, https://github.com/lucide-icons/lucide) to the project's third-party notices.
- Do not edit other files except the dependency manifest, the third-party notices and the page where the item is mounted.

## Customization points

- Behavior: `PAGE_SIZE` 180, `INITIAL_ICON` 'sparkles', `BASE_ATTRS` (Lucide's default SVG attributes).
- Controls in the markup: size 16 to 48 step 2 (default 28), stroke 1 to 3 step 0.25 (default 2), five color radios (the first is `currentColor`).
- Colors: the `:root` variables in `explorer.css`. Another icon set works if its data has the same two shapes.

## Done when

- The project builds with no new errors and the console stays clean, including after navigating away and back.
- The page scrolls normally; the toolbar and the panel stay in view on wide screens; at 375 px width there is no horizontal scroll.
- The item has no animation, so `prefers-reduced-motion` changes nothing; if the data fails to load, the count line says so and the grid stays empty.
- Typing filters the grid and updates the count; clicking a tile selects it, fills the panel and copies markup that renders when pasted into an `.svg` file; "Show more" adds 180 tiles.
