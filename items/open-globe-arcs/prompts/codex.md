# {{BRAND}} · Open Globe Arcs · Codex task specification

## Goal

Add this 3D element to the repository. A WebGL globe with ten city markers and eleven route arcs: it drifts on its own, flies to a route picked from the list, and can be dragged or turned with the arrow keys. Port the provided source; do not redesign it.

Step 0, detect the stack: read `package.json`, the build config and one existing component; determine framework, CSS approach, TypeScript or JavaScript and package manager; adapt to them and record the result in the final summary.

## Inputs

- `{{FILE:open-globe-arcs/index.html}}`: copy, route list container, canvas, label layer, fallback note, credit link
- `{{FILE:open-globe-arcs/globe.js}}`: `CITIES`, `ROUTES`, cobe setup, focus math, drag, arrow keys, render loop
- `{{FILE:open-globe-arcs/globe.css}}`: layout, route buttons, anchor-positioned city labels, fallback disc

## Dependencies

- `cobe` 2.0.1, MIT. Imported as `cobe`; replaces `./vendor/index.esm.js`. Install it with the repository's package manager. If it already exists at another version, do not change it; report the conflict and stop.

## Deliverables

- `components/{{brand}}/open-globe-arcs.tsx` from `index.html, globe.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-globe-arcs.css` from `globe.css`: styles without the demo-page rules (extension follows the detected stack)

## Constraints

- Replace the `./vendor/index.esm.js` import with `cobe`. Version 2 has no `onRender`: keep the item's own `requestAnimationFrame` loop calling `globe.update({ phi, theta })`. `width` and `height` are CSS pixels; cobe multiplies them by `devicePixelRatio`.
- cobe wraps the canvas in a `div` and writes `--cobe-*` variables into a `<style>` in `<head>`. Keep the `.pin` labels after that wrapper inside `.globe`, and keep the fixed width and height of `.globe`.
- The source has no teardown. On unmount call `cancelAnimationFrame(frame)` and `globe.destroy()`, and keep the `ResizeObserver` in a variable so it can be disconnected. The `html` and `body` rules in `globe.css` belong to the demo page.
- Keep the "Built on cobe (MIT)" link visible and add cobe 2.0.1 (MIT, https://github.com/shuding/cobe) to the project's third-party notices. Do not add other dependencies and do not copy the demo's `vendor/` folder.

## Customization points (apply only what the user requested)

- Data: `CITIES` (id to name and `[lat, lng]`) and `ROUTES` (pairs of ids). Labels, list and distances derive from them; the counts in the canvas `aria-label` are written by hand.
- Motion: `START_VIEW` [18, -18], `AUTO_SPEED` 0.0022, `FOCUS_EASE` 0.07, `MAX_TILT` 0.9.
- Colors: `COLORS` in `globe.js` (0 to 1 RGB, for cobe) and the `:root` variables in `globe.css`; change both together.

## Acceptance criteria (report how each was checked: pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists `cobe` at exactly 2.0.1.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. With `prefers-reduced-motion: reduce` the globe starts paused and a route click jumps to the route without easing; with WebGL disabled the canvas is hidden and the fallback note is shown.
4. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
5. The browser console has no errors in any mode, and after teardown no listener, timer, observer or animation frame from the item remains.
6. The page scrolls normally around the item; vertical touch drags on the globe still scroll the page.
7. Clicking a route turns its arc orange and centres it; arrow keys on the focused canvas rotate the globe; city labels show only where CSS anchor positioning exists; the credit link "Built on cobe (MIT)" is in the rendered output.
