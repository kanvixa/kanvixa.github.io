# {{BRAND}} · Open Globe Arcs · Lovable

Paste everything below into the Lovable chat.

---

Add this 3D element to this Vite + React project: A WebGL globe with ten city markers and eleven route arcs: it drifts on its own, flies to a route picked from the list, and can be dragged or turned with the arrow keys. First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:open-globe-arcs/index.html}}`: copy, route list container, canvas, label layer, fallback note, credit link
- `{{FILE:open-globe-arcs/globe.js}}`: `CITIES`, `ROUTES`, cobe setup, focus math, drag, arrow keys, render loop
- `{{FILE:open-globe-arcs/globe.css}}`: layout, route buttons, anchor-positioned city labels, fallback disc

Install exactly this package: `cobe` version 2.0.1 (MIT license). Imported as `cobe`; replaces `./vendor/index.esm.js`.

Create these files:

- `components/{{brand}}/open-globe-arcs.tsx` from `index.html, globe.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-globe-arcs.css` from `globe.css`: styles without the demo-page rules (extension follows the detected stack)

Rules:

- Replace the `./vendor/index.esm.js` import with `cobe`. Version 2 has no `onRender`: keep the item's own `requestAnimationFrame` loop calling `globe.update({ phi, theta })`. `width` and `height` are CSS pixels; cobe multiplies them by `devicePixelRatio`.
- cobe wraps the canvas in a `div` and writes `--cobe-*` variables into a `<style>` in `<head>`. Keep the `.pin` labels after that wrapper inside `.globe`, and keep the fixed width and height of `.globe`.
- The source has no teardown. On unmount call `cancelAnimationFrame(frame)` and `globe.destroy()`, and keep the `ResizeObserver` in a variable so it can be disconnected. The `html` and `body` rules in `globe.css` belong to the demo page.
- Keep the "Built on cobe (MIT)" link visible and add cobe 2.0.1 (MIT, https://github.com/shuding/cobe) to the project's third-party notices.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Data: `CITIES` (id to name and `[lat, lng]`) and `ROUTES` (pairs of ids). Labels, list and distances derive from them; the counts in the canvas `aria-label` are written by hand.
- Motion: `START_VIEW` [18, -18], `AUTO_SPEED` 0.0022, `FOCUS_EASE` 0.07, `MAX_TILT` 0.9.
- Colors: `COLORS` in `globe.js` (0 to 1 RGB, for cobe) and the `:root` variables in `globe.css`; change both together.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- The page scrolls normally around the item; vertical touch drags on the globe still scroll the page.
- With "reduce motion" turned on in the operating system: the globe starts paused and a route click jumps to the route without easing; with WebGL disabled the canvas is hidden and the fallback note is shown.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- Clicking a route turns its arc orange and centres it; arrow keys on the focused canvas rotate the globe; city labels show only where CSS anchor positioning exists.
