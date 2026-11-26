# {{BRAND}} · Magnetic Button · Cursor (Agent mode)

Use Agent mode. Add a magnetic button: it is pulled toward a nearby pointer and springs back when the pointer leaves, with a label that moves a little further than the button.

## Context to read first

- `{{FILE:button-magnetic/index.html}}`: four demo buttons, the `.magnet` styles and variables, and the demo-only `.ghost-pointer`
- `{{FILE:button-magnetic/button-magnetic.js}}`: options, the per-frame spring (`aim`, `tick`), the window pointer listeners, the focus hop and the demo intro

## Detect the stack before editing

Read `package.json`, the bundler or framework config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project conventions, for example a typed React component with Tailwind classes when the project uses both. The source has no dependencies: do not install anything, and do not edit other files except the page where the item is mounted.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/button-magnetic.tsx` | `button-magnetic.js` | a button component (or hook) that registers itself with one shared pointer listener and spring loop and writes `--mx` and `--my` on a ref |
| `components/{{brand}}/button-magnetic.css` | `index.html` | `.magnet`, `.magnet__label`, `.magnet--round` and the hover, pulled and focus rules |

## Rules for the port

- The script keeps one list of buttons, one `pointermove` listener on `window` and one animation frame loop for all of them. Keep that shared; register each button on mount, and remove the listeners and cancel the frame when the last one unmounts.
- The offset is `--mx` and `--my` (unitless px) read by `transform` in CSS, and the script subtracts the current offset from `getBoundingClientRect()` to find the resting center. Do not add another transform to `.magnet`.
- `#ghost-pointer`, `startIntro()`, `endIntro()`, `INTRO_MS` and `INTRO_OFFSET` are demo-only. The rules for `html`, `body`, `.stage`, `.intro` and `.row` belong to the demo page.

## Customization points

- Reach and pull: `RADIUS` 130 (px beyond half the button size), `STRENGTH` 0.6; `--label-shift` .35 for the extra travel of the label.
- Spring: `STIFFNESS` 0.14 and `DAMPING` 0.72 are tuned together; `FOCUS_KICK` 7 sets the hop on keyboard focus.
- Look: `--magnet-bg`, `--magnet-text`, `--magnet-glow`; `.magnet--round` for the 92px icon button.

## Done when

- The project builds with no new errors.
- Moving the pointer within about 130 px of a button pulls it toward the pointer, and leaving lets it spring back to exactly its original position with a small overshoot.
- With `prefers-reduced-motion: reduce`, the button does not move toward the pointer and does not hop on focus; the hover shadow and the focus outline still appear.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- On a touch screen the button leans while a finger is held near it and returns on release; tabbing to it gives one hop and a visible outline.
