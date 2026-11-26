# {{BRAND}} · Magnetic Button · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a magnetic button: it is pulled toward a nearby pointer and springs back when the pointer leaves, with a label that moves a little further than the button.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind. Do not install any package: the source has no dependencies and uses the system font.

Use this source code as the reference. Port it; do not redesign or simplify it.
- `{{FILE:button-magnetic/index.html}}`: four demo buttons, the `.magnet` styles and variables, and the demo-only `.ghost-pointer`
- `{{FILE:button-magnetic/button-magnetic.js}}`: options, the per-frame spring (`aim`, `tick`), the window pointer listeners, the focus hop and the demo intro

Create these files:

- `components/{{brand}}/button-magnetic.tsx` from `button-magnetic.js`: a button component (or hook) that registers itself with one shared pointer listener and spring loop and writes `--mx` and `--my` on a ref
- `components/{{brand}}/button-magnetic.css` from `index.html`: `.magnet`, `.magnet__label`, `.magnet--round` and the hover, pulled and focus rules

Rules:

- The script keeps one list of buttons, one `pointermove` listener on `window` and one animation frame loop for all of them. Keep that shared; register each button on mount, and remove the listeners and cancel the frame when the last one unmounts.
- The offset is `--mx` and `--my` (unitless px) read by `transform` in CSS, and the script subtracts the current offset from `getBoundingClientRect()` to find the resting center. Do not add another transform to `.magnet`.
- `#ghost-pointer`, `startIntro()`, `endIntro()`, `INTRO_MS` and `INTRO_OFFSET` are demo-only. The rules for `html`, `body`, `.stage`, `.intro` and `.row` belong to the demo page.
- Set up listeners, timers and animation frames inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Reach and pull: `RADIUS` 130 (px beyond half the button size), `STRENGTH` 0.6; `--label-shift` .35 for the extra travel of the label.
- Spring: `STIFFNESS` 0.14 and `DAMPING` 0.72 are tuned together; `FOCUS_KICK` 7 sets the hop on keyboard focus.
- Look: `--magnet-bg`, `--magnet-text`, `--magnet-glow`; `.magnet--round` for the 92px icon button.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE]. It is done when:

- Moving the pointer within about 130 px of a button pulls it toward the pointer, and leaving lets it spring back to exactly its original position with a small overshoot.
- With "reduce motion" turned on in the operating system: the button does not move toward the pointer and does not hop on focus; the hover shadow and the focus outline still appear.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- On a touch screen the button leans while a finger is held near it and returns on release; tabbing to it gives one hop and a visible outline.
