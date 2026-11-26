# {{BRAND}} · Open Globe Arcs · Cursor (Agent mode)

Use Agent mode. A WebGL globe with ten city markers and eleven route arcs: it drifts on its own, flies to a route picked from the list, and can be dragged or turned with the arrow keys.

## Context to read first

- `{{FILE:open-globe-arcs/index.html}}`: copy, route list container, canvas, label layer, fallback note, credit link
- `{{FILE:open-globe-arcs/globe.js}}`: `CITIES`, `ROUTES`, cobe setup, focus math, drag, arrow keys, render loop
- `{{FILE:open-globe-arcs/globe.css}}`: layout, route buttons, anchor-positioned city labels, fallback disc

## Detect the stack before editing

Read `package.json`, the bundler config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. If the dependency below is already installed at another version, ask before changing it.

## Dependencies (exact versions)

- `cobe@2.0.1` (MIT), installed with the project's package manager. Imported as `cobe`; replaces `./vendor/index.esm.js`.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/open-globe-arcs.tsx` | `index.html, globe.js` | markup and behavior (extension follows the detected stack) |
| `components/{{brand}}/open-globe-arcs.css` | `globe.css` | styles without the demo-page rules (extension follows the detected stack) |

## Rules for the port

- Replace the `./vendor/index.esm.js` import with `cobe`. Version 2 has no `onRender`: keep the item's own `requestAnimationFrame` loop calling `globe.update({ phi, theta })`. `width` and `height` are CSS pixels; cobe multiplies them by `devicePixelRatio`.
- cobe wraps the canvas in a `div` and writes `--cobe-*` variables into a `<style>` in `<head>`. Keep the `.pin` labels after that wrapper inside `.globe`, and keep the fixed width and height of `.globe`.
- The source has no teardown. On unmount call `cancelAnimationFrame(frame)` and `globe.destroy()`, and keep the `ResizeObserver` in a variable so it can be disconnected. The `html` and `body` rules in `globe.css` belong to the demo page.
- Keep the "Built on cobe (MIT)" link visible and add cobe 2.0.1 (MIT, https://github.com/shuding/cobe) to the project's third-party notices.
- Do not edit other files except the dependency manifest, the third-party notices and the page where the item is mounted.

## Customization points

- Data: `CITIES` (id to name and `[lat, lng]`) and `ROUTES` (pairs of ids). Labels, list and distances derive from them; the counts in the canvas `aria-label` are written by hand.
- Motion: `START_VIEW` [18, -18], `AUTO_SPEED` 0.0022, `FOCUS_EASE` 0.07, `MAX_TILT` 0.9.
- Colors: `COLORS` in `globe.js` (0 to 1 RGB, for cobe) and the `:root` variables in `globe.css`; change both together.

## Done when

- The project builds with no new errors and the console stays clean, including after navigating away and back.
- The page scrolls normally around the item; vertical touch drags on the globe still scroll the page; at 375 px width there is no horizontal scroll.
- With `prefers-reduced-motion: reduce` the globe starts paused and a route click jumps to the route without easing; with WebGL disabled the canvas is hidden and the fallback note is shown.
- Clicking a route turns its arc orange and centres it; arrow keys on the focused canvas rotate the globe; city labels show only where CSS anchor positioning exists.
