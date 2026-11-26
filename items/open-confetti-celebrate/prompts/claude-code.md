# {{BRAND}} · Open Confetti Celebrate · Claude Code

A success card with one Celebrate button and four confetti styles (burst, side cannons, stars, fireworks), drawn on its own canvas over a still, seeded scatter of paper pieces. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:open-confetti-celebrate/index.html}}`: card, style radio group, button, status line, canvas, credit link
- `{{FILE:open-confetti-celebrate/celebrate.js}}`: `STYLES`, origin taken from the button, seeded still scatter, auto-fire on load
- `{{FILE:open-confetti-celebrate/celebrate.css}}`: card, chips, button, still scatter, fixed canvas

## Dependencies (exact versions)

- `canvas-confetti@1.9.4` (ISC). Imported as `canvas-confetti`; replaces `./vendor/confetti.module.mjs`. TypeScript projects may add `@types/canvas-confetti` (MIT); the source does not use it.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach, TypeScript or not, package manager, and whether the dependency is already installed. If it is installed at a different version, stop and ask.
2. Install `canvas-confetti@1.9.4` with the project's package manager. Do not copy the demo's `vendor/` folder.
3. Create the files, adapting names and extensions to the stack:
   - `components/{{brand}}/open-confetti-celebrate.tsx` from `index.html, celebrate.js`: markup and behavior (extension follows the detected stack)
   - `components/{{brand}}/open-confetti-celebrate.css` from `celebrate.css`: styles without the demo-page rules (extension follows the detected stack)
4. Fix what the move breaks:
   - Replace the `./vendor/confetti.module.mjs` import with `canvas-confetti`. Keep `confetti.create(canvas, { resize: true, disableForReducedMotion: true })` on the item's own canvas; do not switch to the global `confetti()` or to `useWorker`.
   - The canvas is `position: fixed` over the viewport and `origin()` divides the button position by `window.innerWidth` and `innerHeight`. If the canvas moves into a container, change both together.
   - The source has no teardown. On unmount clear every id in `timers` and call `fire.reset()`; build the still scatter once. The `html` and `body` rules, including `overflow: hidden`, belong to the demo page.
5. Keep the "Built on canvas-confetti (ISC)" link visible and add canvas-confetti 1.9.4 (ISC, https://github.com/catdad/canvas-confetti) to the project's third-party notices.
6. Apply the customizations the user asked for (none given: keep the defaults) and mount the item where the user said (nowhere named: create a demo route and report its path).
7. Run the verification below and fix what fails.

## Customization points

- Colors: `COLORS` (five hex values, used by the confetti and the still scatter) and the `:root` variables in `celebrate.css`.
- Behavior: `AUTO_FIRE_ON_LOAD` true, `AUTO_FIRE_DELAY_MS` 600, `STILL_PIECES` 90, `STILL_SEED` 7.
- Styles: `STYLES` (one function per style) and `LABELS`; a new style needs an entry in both and a radio input in the markup.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. The page scrolls normally and the fixed canvas never blocks clicks (`pointer-events: none`).
3. With `prefers-reduced-motion: reduce` nothing is drawn or auto-fired; the button only updates the status line with the count and a note that motion is reduced.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Each of the four styles launches as named and starts at the button (burst, stars) or at the edges (cannons); the status line shows the running count.
