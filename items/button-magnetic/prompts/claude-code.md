# {{BRAND}} · Magnetic Button · Claude Code

Add a magnetic button: it is pulled toward a nearby pointer and springs back when the pointer leaves, with a label that moves a little further than the button. Work through the steps in order. Do not skip the verification.

## Source files (read both before writing anything)

- `{{FILE:button-magnetic/index.html}}`: four demo buttons, the `.magnet` styles and variables, and the demo-only `.ghost-pointer`
- `{{FILE:button-magnetic/button-magnetic.js}}`: options, the per-frame spring (`aim`, `tick`), the window pointer listeners, the focus hop and the demo intro

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach (plain CSS, CSS modules, Tailwind), TypeScript or not, and where shared components live.
2. Create the files, adapting names and extensions to the stack (for example a typed React component with Tailwind classes when the project uses both):
   - `components/{{brand}}/button-magnetic.tsx` from `button-magnetic.js`: a button component (or hook) that registers itself with one shared pointer listener and spring loop and writes `--mx` and `--my` on a ref
   - `components/{{brand}}/button-magnetic.css` from `index.html`: `.magnet`, `.magnet__label`, `.magnet--round` and the hover, pulled and focus rules
3. Fix what the move breaks:
   - The script keeps one list of buttons, one `pointermove` listener on `window` and one animation frame loop for all of them. Keep that shared; register each button on mount, and remove the listeners and cancel the frame when the last one unmounts.
   - The offset is `--mx` and `--my` (unitless px) read by `transform` in CSS, and the script subtracts the current offset from `getBoundingClientRect()` to find the resting center. Do not add another transform to `.magnet`.
   - `#ghost-pointer`, `startIntro()`, `endIntro()`, `INTRO_MS` and `INTRO_OFFSET` are demo-only. The rules for `html`, `body`, `.stage`, `.intro` and `.row` belong to the demo page.
4. Apply the customizations the user asked for (defaults otherwise) and mount the item where the user said; if nowhere was named, create a demo route and report its path.
5. Run the verification below and fix what fails.

## Customization points

- Reach and pull: `RADIUS` 130 (px beyond half the button size), `STRENGTH` 0.6; `--label-shift` .35 for the extra travel of the label.
- Spring: `STIFFNESS` 0.14 and `DAMPING` 0.72 are tuned together; `FOCUS_KICK` 7 sets the hop on keyboard focus.
- Look: `--magnet-bg`, `--magnet-text`, `--magnet-glow`; `.magnet--round` for the 92px icon button.

## Verification (run the dev server; report pass or fail per line)

1. The project builds and type-checks with no new errors or warnings.
2. Moving the pointer within about 130 px of a button pulls it toward the pointer, and leaving lets it spring back to exactly its original position with a small overshoot.
3. With `prefers-reduced-motion: reduce`, the button does not move toward the pointer and does not hop on focus; the hover shadow and the focus outline still appear.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. On a touch screen the button leans while a finger is held near it and returns on release; tabbing to it gives one hop and a visible outline.
