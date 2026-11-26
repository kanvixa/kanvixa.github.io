# {{BRAND}} · Open Confetti Celebrate · Codex task specification

## Goal

Add this animation to the repository. A success card with one Celebrate button and four confetti styles (burst, side cannons, stars, fireworks), drawn on its own canvas over a still, seeded scatter of paper pieces. Port the provided source; do not redesign it.

Step 0, detect the stack: read `package.json`, the build config and one existing component; determine framework, CSS approach, TypeScript or JavaScript and package manager; adapt to them and record the result in the final summary.

## Inputs

- `{{FILE:open-confetti-celebrate/index.html}}`: card, style radio group, button, status line, canvas, credit link
- `{{FILE:open-confetti-celebrate/celebrate.js}}`: `STYLES`, origin taken from the button, seeded still scatter, auto-fire on load
- `{{FILE:open-confetti-celebrate/celebrate.css}}`: card, chips, button, still scatter, fixed canvas

## Dependencies

- `canvas-confetti` 1.9.4, ISC. Imported as `canvas-confetti`; replaces `./vendor/confetti.module.mjs`. TypeScript projects may add `@types/canvas-confetti` (MIT); the source does not use it. Install it with the repository's package manager. If it already exists at another version, do not change it; report the conflict and stop.

## Deliverables

- `components/{{brand}}/open-confetti-celebrate.tsx` from `index.html, celebrate.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-confetti-celebrate.css` from `celebrate.css`: styles without the demo-page rules (extension follows the detected stack)

## Constraints

- Replace the `./vendor/confetti.module.mjs` import with `canvas-confetti`. Keep `confetti.create(canvas, { resize: true, disableForReducedMotion: true })` on the item's own canvas; do not switch to the global `confetti()` or to `useWorker`.
- The canvas is `position: fixed` over the viewport and `origin()` divides the button position by `window.innerWidth` and `innerHeight`. If the canvas moves into a container, change both together.
- The source has no teardown. On unmount clear every id in `timers` and call `fire.reset()`; build the still scatter once. The `html` and `body` rules, including `overflow: hidden`, belong to the demo page.
- Keep the "Built on canvas-confetti (ISC)" link visible and add canvas-confetti 1.9.4 (ISC, https://github.com/catdad/canvas-confetti) to the project's third-party notices. Do not add other dependencies and do not copy the demo's `vendor/` folder.

## Customization points (apply only what the user requested)

- Colors: `COLORS` (five hex values, used by the confetti and the still scatter) and the `:root` variables in `celebrate.css`.
- Behavior: `AUTO_FIRE_ON_LOAD` true, `AUTO_FIRE_DELAY_MS` 600, `STILL_PIECES` 90, `STILL_SEED` 7.
- Styles: `STYLES` (one function per style) and `LABELS`; a new style needs an entry in both and a radio input in the markup.

## Acceptance criteria (report how each was checked: pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists `canvas-confetti` at exactly 1.9.4.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. With `prefers-reduced-motion: reduce` nothing is drawn or auto-fired; the button only updates the status line with the count and a note that motion is reduced.
4. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
5. The browser console has no errors in any mode, and after teardown no listener, timer, observer or animation frame from the item remains.
6. The page scrolls normally and the fixed canvas never blocks clicks (`pointer-events: none`).
7. Each of the four styles launches as named and starts at the button (burst, stars) or at the edges (cannons); the status line shows the running count; the credit link "Built on canvas-confetti (ISC)" is in the rendered output.
