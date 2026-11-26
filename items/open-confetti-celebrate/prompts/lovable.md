# {{BRAND}} · Open Confetti Celebrate · Lovable

Paste everything below into the Lovable chat.

---

Add this animation to this Vite + React project: A success card with one Celebrate button and four confetti styles (burst, side cannons, stars, fireworks), drawn on its own canvas over a still, seeded scatter of paper pieces. First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:open-confetti-celebrate/index.html}}`: card, style radio group, button, status line, canvas, credit link
- `{{FILE:open-confetti-celebrate/celebrate.js}}`: `STYLES`, origin taken from the button, seeded still scatter, auto-fire on load
- `{{FILE:open-confetti-celebrate/celebrate.css}}`: card, chips, button, still scatter, fixed canvas

Install exactly this package: `canvas-confetti` version 1.9.4 (ISC license). Imported as `canvas-confetti`; replaces `./vendor/confetti.module.mjs`. TypeScript projects may add `@types/canvas-confetti` (MIT); the source does not use it.

Create these files:

- `components/{{brand}}/open-confetti-celebrate.tsx` from `index.html, celebrate.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-confetti-celebrate.css` from `celebrate.css`: styles without the demo-page rules (extension follows the detected stack)

Rules:

- Replace the `./vendor/confetti.module.mjs` import with `canvas-confetti`. Keep `confetti.create(canvas, { resize: true, disableForReducedMotion: true })` on the item's own canvas; do not switch to the global `confetti()` or to `useWorker`.
- The canvas is `position: fixed` over the viewport and `origin()` divides the button position by `window.innerWidth` and `innerHeight`. If the canvas moves into a container, change both together.
- The source has no teardown. On unmount clear every id in `timers` and call `fire.reset()`; build the still scatter once. The `html` and `body` rules, including `overflow: hidden`, belong to the demo page.
- Keep the "Built on canvas-confetti (ISC)" link visible and add canvas-confetti 1.9.4 (ISC, https://github.com/catdad/canvas-confetti) to the project's third-party notices.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Colors: `COLORS` (five hex values, used by the confetti and the still scatter) and the `:root` variables in `celebrate.css`.
- Behavior: `AUTO_FIRE_ON_LOAD` true, `AUTO_FIRE_DELAY_MS` 600, `STILL_PIECES` 90, `STILL_SEED` 7.
- Styles: `STYLES` (one function per style) and `LABELS`; a new style needs an entry in both and a radio input in the markup.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- The page scrolls normally and the fixed canvas never blocks clicks (`pointer-events: none`).
- With "reduce motion" turned on in the operating system: nothing is drawn or auto-fired; the button only updates the status line with the count and a note that motion is reduced.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- Each of the four styles launches as named and starts at the button (burst, stars) or at the edges (cannons); the status line shows the running count.
