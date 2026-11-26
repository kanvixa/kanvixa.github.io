# {{BRAND}} · Open Confetti Celebrate · Cursor (Agent mode)

Use Agent mode. A success card with one Celebrate button and four confetti styles (burst, side cannons, stars, fireworks), drawn on its own canvas over a still, seeded scatter of paper pieces.

## Context to read first

- `{{FILE:open-confetti-celebrate/index.html}}`: card, style radio group, button, status line, canvas, credit link
- `{{FILE:open-confetti-celebrate/celebrate.js}}`: `STYLES`, origin taken from the button, seeded still scatter, auto-fire on load
- `{{FILE:open-confetti-celebrate/celebrate.css}}`: card, chips, button, still scatter, fixed canvas

## Detect the stack before editing

Read `package.json`, the bundler config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. If the dependency below is already installed at another version, ask before changing it.

## Dependencies (exact versions)

- `canvas-confetti@1.9.4` (ISC), installed with the project's package manager. Imported as `canvas-confetti`; replaces `./vendor/confetti.module.mjs`. TypeScript projects may add `@types/canvas-confetti` (MIT); the source does not use it.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/open-confetti-celebrate.tsx` | `index.html, celebrate.js` | markup and behavior (extension follows the detected stack) |
| `components/{{brand}}/open-confetti-celebrate.css` | `celebrate.css` | styles without the demo-page rules (extension follows the detected stack) |

## Rules for the port

- Replace the `./vendor/confetti.module.mjs` import with `canvas-confetti`. Keep `confetti.create(canvas, { resize: true, disableForReducedMotion: true })` on the item's own canvas; do not switch to the global `confetti()` or to `useWorker`.
- The canvas is `position: fixed` over the viewport and `origin()` divides the button position by `window.innerWidth` and `innerHeight`. If the canvas moves into a container, change both together.
- The source has no teardown. On unmount clear every id in `timers` and call `fire.reset()`; build the still scatter once. The `html` and `body` rules, including `overflow: hidden`, belong to the demo page.
- Keep the "Built on canvas-confetti (ISC)" link visible and add canvas-confetti 1.9.4 (ISC, https://github.com/catdad/canvas-confetti) to the project's third-party notices.
- Do not edit other files except the dependency manifest, the third-party notices and the page where the item is mounted.

## Customization points

- Colors: `COLORS` (five hex values, used by the confetti and the still scatter) and the `:root` variables in `celebrate.css`.
- Behavior: `AUTO_FIRE_ON_LOAD` true, `AUTO_FIRE_DELAY_MS` 600, `STILL_PIECES` 90, `STILL_SEED` 7.
- Styles: `STYLES` (one function per style) and `LABELS`; a new style needs an entry in both and a radio input in the markup.

## Done when

- The project builds with no new errors and the console stays clean, including after navigating away and back.
- The page scrolls normally and the fixed canvas never blocks clicks (`pointer-events: none`); at 375 px width there is no horizontal scroll.
- With `prefers-reduced-motion: reduce` nothing is drawn or auto-fired; the button only updates the status line with the count and a note that motion is reduced.
- Each of the four styles launches as named and starts at the button (burst, stars) or at the edges (cannons); the status line shows the running count.
