# {{BRAND}} · Open Globe Arcs · Claude Code

A WebGL globe with ten city markers and eleven route arcs: it drifts on its own, flies to a route picked from the list, and can be dragged or turned with the arrow keys. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:open-globe-arcs/index.html}}`: copy, route list container, canvas, label layer, fallback note, credit link
- `{{FILE:open-globe-arcs/globe.js}}`: `CITIES`, `ROUTES`, cobe setup, focus math, drag, arrow keys, render loop
- `{{FILE:open-globe-arcs/globe.css}}`: layout, route buttons, anchor-positioned city labels, fallback disc

## Dependencies (exact versions)

- `cobe@2.0.1` (MIT). Imported as `cobe`; replaces `./vendor/index.esm.js`.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, package manager, and whether the dependency is already installed. If it is installed at a different version, stop and ask.
2. Install `cobe@2.0.1` with the project's package manager. Do not copy the demo's `vendor/` folder.
3. Create the files, adapting names and extensions to the stack:
   - `components/{{brand}}/open-globe-arcs.tsx` from `index.html, globe.js`: markup and behavior (extension follows the detected stack)
   - `components/{{brand}}/open-globe-arcs.css` from `globe.css`: styles without the demo-page rules (extension follows the detected stack)
4. Fix what the move breaks:
   - Replace the `./vendor/index.esm.js` import with `cobe`. Version 2 has no `onRender`: keep the item's own `requestAnimationFrame` loop calling `globe.update({ phi, theta })`. `width` and `height` are CSS pixels; cobe multiplies them by `devicePixelRatio`.
   - cobe wraps the canvas in a `div` and writes `--cobe-*` variables into a `<style>` in `<head>`. Keep the `.pin` labels after that wrapper inside `.globe`, and keep the fixed width and height of `.globe`.
   - The source has no teardown. On unmount call `cancelAnimationFrame(frame)` and `globe.destroy()`, and keep the `ResizeObserver` in a variable so it can be disconnected. The `html` and `body` rules in `globe.css` belong to the demo page.
5. Keep the "Built on cobe (MIT)" link visible and add cobe 2.0.1 (MIT, https://github.com/shuding/cobe) to the project's third-party notices.
6. Apply the customizations the user asked for (none given: keep the defaults) and mount the item where the user said (nowhere named: create a demo route and report its path).
7. Run the verification below and fix what fails.

## Customization points

- Data: `CITIES` (id to name and `[lat, lng]`) and `ROUTES` (pairs of ids). Labels, list and distances derive from them; the counts in the canvas `aria-label` are written by hand.
- Motion: `START_VIEW` [18, -18], `AUTO_SPEED` 0.0022, `FOCUS_EASE` 0.07, `MAX_TILT` 0.9.
- Colors: `COLORS` in `globe.js` (0 to 1 RGB, for cobe) and the `:root` variables in `globe.css`; change both together.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. The page scrolls normally around the item; vertical touch drags on the globe still scroll the page.
3. With `prefers-reduced-motion: reduce` the globe starts paused and a route click jumps to the route without easing; with WebGL disabled the canvas is hidden and the fallback note is shown.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Clicking a route turns its arc orange and centres it; arrow keys on the focused canvas rotate the globe; city labels show only where CSS anchor positioning exists.
