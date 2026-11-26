# {{BRAND}} · Phone Mockup · Claude Code

Add a phone frame for showing an app screen: island or notch, status bar, side buttons, shadow and a screen slot that scrolls inside the phone. It is HTML and CSS only. Work through the steps in order. Do not skip the verification.

## Source files (read all of them before writing anything)

- `{{FILE:mockup-phone/index.html}}`: two `.mph` phones (island and notch), each with example content in the `.mph__screen` slot
- `{{FILE:mockup-phone/mockup-phone.css}}`: the `.mph` variables and rules at the top; the demo page and the example `.app` content below

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach (plain CSS, CSS modules, Tailwind), TypeScript or not, package manager and where shared components live.
2. Create the files, adapting names and extensions to the stack (for example a typed React component, with Tailwind classes when the project uses Tailwind):
   - `components/{{brand}}/mockup-phone.tsx` from `index.html`: phone markup; `cutout`, `time` and `label` as props and the slot content as children (extension follows the detected stack)
   - `components/{{brand}}/mockup-phone.css` from `mockup-phone.css`: the `.mph*` rules and variables only; fold into Tailwind classes when the project uses Tailwind
3. Fix what the move breaks:
   - Port one `.mph` element and the rules above the `demo page` comment. The `.demo*`, `.mph--tilt` and `.app*` rules are example content.
   - There is no script: add no state and no effect. The cutout is the `data-cutout` attribute: `island`, `notch` or `none`.
   - The cutout, the status bar and the home indicator are decoration with `aria-hidden="true"`. Keep that, and keep `tabindex="0"`, `role="region"` and a meaningful `aria-label` on `.mph__screen` so keyboard users can scroll it.
   - Keep `overscroll-behavior: contain` on the slot, so the page does not scroll when the slot reaches its end. The focus outline reads `--violet` from `:root`: carry it over or replace it with a project token.
4. Apply the customizations the user asked for; if none were given, keep the defaults. Map the colors to the project's design tokens if it has them.
5. Mount the item where the user said. If nowhere was named, create a demo route and report its path.
6. Run the verification below and fix what fails.

## Customization points

- Size: `--mph-width` 300px (never wider than its container) and `--mph-ratio` 9 / 19.
- Corners: `--mph-radius` 46px and `--mph-bezel` 10px; the screen radius is derived from the two.
- Colors: `--mph-frame`, `--mph-edge`, `--mph-screen` and `--mph-ink` (status bar text; use #fff over a dark screen).
- Status bar: `--mph-status` 44px and the time text, "9:41" in the source.
- Cutout: `data-cutout`, `island` in the first phone and `notch` in the second.

## Verification

Run the dev server and check each line. Report pass or fail per line.

1. The project builds and type-checks with no new errors or warnings.
2. The phone shows the frame, the cutout, the status bar and the slot content. Content taller than the screen scrolls inside the phone with the wheel, with touch and, once the screen has focus, with the arrow keys; the page behind does not move when the slot reaches its end.
3. With `prefers-reduced-motion: reduce` nothing changes: the item has no animation and no transition.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Each `data-cutout` value renders as described: a pill below the top edge, a notch attached to the top edge, or nothing.
