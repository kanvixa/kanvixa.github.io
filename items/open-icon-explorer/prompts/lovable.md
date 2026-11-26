# {{BRAND}} · Open Icon Explorer · Lovable

Paste everything below into the Lovable chat.

---

Add this component to this Vite + React project: A searchable explorer for the Lucide icon set: filter by name or tag, set size, stroke width and color, and copy the SVG of any icon with one click. First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:open-icon-explorer/index.html}}`: header, search field, size, stroke and color controls, grid, detail panel, credit link
- `{{FILE:open-icon-explorer/explorer.js}}`: data loading, search index, tile and SVG building, selection, copy with fallback
- `{{FILE:open-icon-explorer/explorer.css}}`: toolbar, grid, tiles, detail panel, responsive layout

Install exactly this package: `lucide-static` version 1.81.0 (ISC license). Data files `lucide-static/icon-nodes.json` and `lucide-static/tags.json`; replace the two `vendor/` files. The license file also carries the MIT notice for the icons derived from Feather.

Create these files:

- `components/{{brand}}/open-icon-explorer.tsx` from `index.html, explorer.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-icon-explorer.css` from `explorer.css`: styles without the demo-page rules (extension follows the detected stack)

Rules:

- Load `lucide-static/icon-nodes.json` and `lucide-static/tags.json` from the installed package with a dynamic `import()` (about 1.5 MB, keep it out of the main bundle) instead of `fetch('./vendor/...')`. Move the top-level `await` into an effect.
- Icons are built with `createElementNS` and `setAttribute`, and the copied markup comes from `XMLSerializer`. Do not switch to `innerHTML` or `dangerouslySetInnerHTML`.
- Size, stroke and color reach the tiles through `--icon-size`, `--icon-stroke` and `--icon-color` set on the root element. Copy falls back to `document.execCommand('copy')` when the Clipboard API is blocked; keep both paths. The `html` and `body` rules belong to the demo page.
- Keep the "Built on Lucide (ISC)" link visible and add lucide-static 1.81.0 (ISC, https://github.com/lucide-icons/lucide) to the project's third-party notices.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Behavior: `PAGE_SIZE` 180, `INITIAL_ICON` 'sparkles', `BASE_ATTRS` (Lucide's default SVG attributes).
- Controls in the markup: size 16 to 48 step 2 (default 28), stroke 1 to 3 step 0.25 (default 2), five color radios (the first is `currentColor`).
- Colors: the `:root` variables in `explorer.css`. Another icon set works if its data has the same two shapes.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- The page scrolls normally; the toolbar and the panel stay in view on wide screens.
- With "reduce motion" turned on in the operating system: the item has no animation, so `prefers-reduced-motion` changes nothing; if the data fails to load, the count line says so and the grid stays empty.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- Typing filters the grid and updates the count; clicking a tile selects it, fills the panel and copies markup that renders when pasted into an `.svg` file; "Show more" adds 180 tiles.
