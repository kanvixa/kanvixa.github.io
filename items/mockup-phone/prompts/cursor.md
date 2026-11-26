# {{BRAND}} · Phone Mockup · Cursor (Agent mode)

Use Agent mode. Add a phone frame for showing an app screen: island or notch, status bar, side buttons, shadow and a screen slot that scrolls inside the phone. It is HTML and CSS only.

## Context to read first

- `{{FILE:mockup-phone/index.html}}`: two `.mph` phones (island and notch), each with example content in the `.mph__screen` slot
- `{{FILE:mockup-phone/mockup-phone.css}}`: the `.mph` variables and rules at the top; the demo page and the example `.app` content below

## Detect the stack before editing

Read from this project: `package.json`, the framework config, the global stylesheet, and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript. Follow the project's conventions: if it uses React and Tailwind, deliver a typed React component with Tailwind classes instead of plain files.

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/mockup-phone.tsx` | `index.html` | phone markup; `cutout`, `time` and `label` as props and the slot content as children (extension follows the detected stack) |
| `components/{{brand}}/mockup-phone.css` | `mockup-phone.css` | the `.mph*` rules and variables only; fold into Tailwind classes when the project uses Tailwind |

## Rules for the port

- Port one `.mph` element and the rules above the `demo page` comment. The `.demo*`, `.mph--tilt` and `.app*` rules are example content.
- There is no script: add no state and no effect. The cutout is the `data-cutout` attribute: `island`, `notch` or `none`.
- The cutout, the status bar and the home indicator are decoration with `aria-hidden="true"`. Keep that, and keep `tabindex="0"`, `role="region"` and a meaningful `aria-label` on `.mph__screen` so keyboard users can scroll it.
- Keep `overscroll-behavior: contain` on the slot, so the page does not scroll when the slot reaches its end. The focus outline reads `--violet` from `:root`: carry it over or replace it with a project token.
- Do not edit other files except the page where the item is mounted.

## Customization points

- Size: `--mph-width` 300px (never wider than its container) and `--mph-ratio` 9 / 19.
- Corners: `--mph-radius` 46px and `--mph-bezel` 10px; the screen radius is derived from the two.
- Colors: `--mph-frame`, `--mph-edge`, `--mph-screen` and `--mph-ink` (status bar text; use #fff over a dark screen).
- Status bar: `--mph-status` 44px and the time text, "9:41" in the source.
- Cutout: `data-cutout`, `island` in the first phone and `notch` in the second.

## Done when

- The project builds with no new errors.
- The phone shows the frame, the cutout, the status bar and the slot content. Content taller than the screen scrolls inside the phone with the wheel, with touch and, once the screen has focus, with the arrow keys; the page behind does not move when the slot reaches its end.
- With `prefers-reduced-motion: reduce` nothing changes: the item has no animation and no transition.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- Each `data-cutout` value renders as described: a pill below the top edge, a notch attached to the top edge, or nothing.
