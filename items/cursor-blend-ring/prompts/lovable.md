# {{BRAND}} · Cursor Blend Ring · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a cursor ring: a circle that follows the pointer with a short delay, grows into a filled disc over links and buttons, and inverts the colors under it with `mix-blend-mode: difference`.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:cursor-blend-ring/index.html}}`: the `.cbr-ring` element (last element in `<body>`) and a demo page around it
- `{{FILE:cursor-blend-ring/cursor-blend-ring.css}}`: the `--cbr-*` options and the `.cbr-ring` rules at the top; the demo page below
- `{{FILE:cursor-blend-ring/cursor-blend-ring.js}}`: options, follow loop, hover and press states, idle wander, start and stop on media-query change

Do not install any package. The source has no dependencies and uses the system font.

Create these files:

- `components/{{brand}}/cursor-blend-ring.tsx` from `cursor-blend-ring.js`: renders the ring element once and runs the follow loop; options as props (extension follows the detected stack)
- `components/{{brand}}/cursor-blend-ring.css` from `cursor-blend-ring.css`: the `--cbr-*` variables and the `.cbr-ring` rules only; fold into Tailwind classes when the project uses Tailwind

Rules:

- Port only the ring: the `.cbr-ring` element, its CSS block and the script. The rules below the `demo page` comment in the CSS, and everything in `index.html` outside the component, are example content: do not port them, and scope any reset you still need to the component root.
- Mount the ring once, as a direct child of `<body>` (a portal in React), on the client only. `mix-blend-mode` does not blend through an ancestor that creates a stacking context (`isolation`, `transform`, `filter`, `opacity` below 1).
- The source starts itself. Start it on mount and return a teardown that does what its internal `stop()` does: remove the `pointermove`, `pointerdown`, `pointerup`, `pointerleave` and `visibilitychange` listeners, clear the timer and cancel the animation frame.
- Keep both guards, in the script and in the CSS media query: the ring runs only when `(pointer: fine)` matches and `(prefers-reduced-motion: reduce)` does not. Never add `cursor: none`. Set `AUTOPILOT_MS` to 0: the idle wander exists for the catalog thumbnail.
- Set up listeners, observers and timers inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Follow feel: `FOLLOW_EASE` 0.16, the share of the remaining distance covered per frame at 60 fps (1 removes the delay).
- Size: `--cbr-size` 52px and `--cbr-stroke` 3px in the CSS; `HOVER_SCALE` 2.4 and `PRESS_SCALE` 0.8 in the script.
- What it grows over: `HOVER_SELECTOR`, default `a, button, [data-cursor-grow]`.
- Blend: `--cbr-color` #fff with `--cbr-blend` difference gives an exact inversion; change the two together.
- Idle wander: `AUTOPILOT_DELAY_MS` 600 and `AUTOPILOT_MS` 9000 (0 turns it off).
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- Moving the mouse shows the ring; it trails the pointer, becomes a filled disc about 2.4 times larger over links and buttons, shrinks while the mouse button is held, inverts the colors under it and fades out when the pointer leaves the page. The native cursor stays visible and every link stays clickable.
- With "reduce motion" turned on in the operating system: With `prefers-reduced-motion: reduce`, or on a touch-only device, the ring is not displayed and none of its listeners or animation frames run.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- While the pointer rests, no animation frame is requested: the loop sleeps until the next move.
