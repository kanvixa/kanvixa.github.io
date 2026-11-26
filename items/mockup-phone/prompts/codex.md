# {{BRAND}} · Phone Mockup · Codex task specification

## Goal

Add a phone frame for showing an app screen: island or notch, status bar, side buttons, shadow and a screen slot that scrolls inside the phone. It is HTML and CSS only. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:mockup-phone/index.html}}`: two `.mph` phones (island and notch), each with example content in the `.mph__screen` slot
- `{{FILE:mockup-phone/mockup-phone.css}}`: the `.mph` variables and rules at the top; the demo page and the example `.app` content below

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript. Adapt to what the repository uses (for example a React component with Tailwind classes) and record the result in the final summary.

## Deliverables

- `components/{{brand}}/mockup-phone.tsx` from `index.html`: phone markup; `cutout`, `time` and `label` as props and the slot content as children (extension follows the detected stack)
- `components/{{brand}}/mockup-phone.css` from `mockup-phone.css`: the `.mph*` rules and variables only; fold into Tailwind classes when the project uses Tailwind

## Constraints

- Port one `.mph` element and the rules above the `demo page` comment. The `.demo*`, `.mph--tilt` and `.app*` rules are example content.
- There is no script: add no state and no effect. The cutout is the `data-cutout` attribute: `island`, `notch` or `none`.
- The cutout, the status bar and the home indicator are decoration with `aria-hidden="true"`. Keep that, and keep `tabindex="0"`, `role="region"` and a meaningful `aria-label` on `.mph__screen` so keyboard users can scroll it.
- Keep `overscroll-behavior: contain` on the slot, so the page does not scroll when the slot reaches its end. The focus outline reads `--violet` from `:root`: carry it over or replace it with a project token.
- Dependencies: none. Do not add any package or web font.

## Customization points (apply only what the user requested)

- Size: `--mph-width` 300px (never wider than its container) and `--mph-ratio` 9 / 19.
- Corners: `--mph-radius` 46px and `--mph-bezel` 10px; the screen radius is derived from the two.
- Colors: `--mph-frame`, `--mph-edge`, `--mph-screen` and `--mph-ink` (status bar text; use #fff over a dark screen).
- Status bar: `--mph-status` 44px and the time text, "9:41" in the source.
- Cutout: `data-cutout`, `island` in the first phone and `notch` in the second.

## Acceptance criteria

Each line states something a command or an observation can confirm. Report how each was checked.

1. Build, type-check and lint commands exit with code 0, `package.json` dependencies are unchanged, the deliverables exist at the listed paths and no unrelated file was modified.
2. The phone shows the frame, the cutout, the status bar and the slot content. Content taller than the screen scrolls inside the phone with the wheel, with touch and, once the screen has focus, with the arrow keys; the page behind does not move when the slot reaches its end.
3. With `prefers-reduced-motion: reduce` nothing changes: the item has no animation and no transition.
4. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
5. The browser console has no errors, and after unmount no listener, timer, observer or animation frame from the item remains.
6. Each `data-cutout` value renders as described: a pill below the top edge, a notch attached to the top edge, or nothing.

The final summary must include: detected stack, files created, customizations applied, each criterion with pass, fail or not measured.
