# {{BRAND}} · Magnetic Button · Codex task specification

Goal: Add a magnetic button: it is pulled toward a nearby pointer and springs back when the pointer leaves, with a label that moves a little further than the button. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:button-magnetic/index.html}}`: four demo buttons, the `.magnet` styles and variables, and the demo-only `.ghost-pointer`
- `{{FILE:button-magnetic/button-magnetic.js}}`: options, the per-frame spring (`aim`, `tick`), the window pointer listeners, the focus hop and the demo intro

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager, adapt to what the repository uses (a typed React component with Tailwind classes when it uses both) and record the result in the final summary. The source has no dependencies: add none.

## Deliverables

- `components/{{brand}}/button-magnetic.tsx` from `button-magnetic.js`: a button component (or hook) that registers itself with one shared pointer listener and spring loop and writes `--mx` and `--my` on a ref
- `components/{{brand}}/button-magnetic.css` from `index.html`: `.magnet`, `.magnet__label`, `.magnet--round` and the hover, pulled and focus rules

## Constraints

- The script keeps one list of buttons, one `pointermove` listener on `window` and one animation frame loop for all of them. Keep that shared; register each button on mount, and remove the listeners and cancel the frame when the last one unmounts.
- The offset is `--mx` and `--my` (unitless px) read by `transform` in CSS, and the script subtracts the current offset from `getBoundingClientRect()` to find the resting center. Do not add another transform to `.magnet`.
- `#ghost-pointer`, `startIntro()`, `endIntro()`, `INTRO_MS` and `INTRO_OFFSET` are demo-only. The rules for `html`, `body`, `.stage`, `.intro` and `.row` belong to the demo page.

## Customization points (apply only what the user requested)

- Reach and pull: `RADIUS` 130 (px beyond half the button size), `STRENGTH` 0.6; `--label-shift` .35 for the extra travel of the label.
- Spring: `STIFFNESS` 0.14 and `DAMPING` 0.72 are tuned together; `FOCUS_KICK` 7 sets the hop on keyboard focus.
- Look: `--magnet-bg`, `--magnet-text`, `--magnet-glow`; `.magnet--round` for the 92px icon button.

## Acceptance criteria (report how each was checked, as pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists no new dependency.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. Moving the pointer within about 130 px of a button pulls it toward the pointer, and leaving lets it spring back to exactly its original position with a small overshoot.
4. With `prefers-reduced-motion: reduce` emulated, the button does not move toward the pointer and does not hop on focus; the hover shadow and the focus outline still appear.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors in any mode.
7. After the component unmounts, no listener, timer or animation frame from the item remains.
8. On a touch screen the button leans while a finger is held near it and returns on release; tabbing to it gives one hop and a visible outline.
