# {{BRAND}} · Phone Mockup · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a phone frame for showing an app screen: island or notch, status bar, side buttons, shadow and a screen slot that scrolls inside the phone. It is HTML and CSS only.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:mockup-phone/index.html}}`: two `.mph` phones (island and notch), each with example content in the `.mph__screen` slot
- `{{FILE:mockup-phone/mockup-phone.css}}`: the `.mph` variables and rules at the top; the demo page and the example `.app` content below

Do not install any package. The source has no dependencies and uses the system font.

Create these files:

- `components/{{brand}}/mockup-phone.tsx` from `index.html`: phone markup; `cutout`, `time` and `label` as props and the slot content as children (extension follows the detected stack)
- `components/{{brand}}/mockup-phone.css` from `mockup-phone.css`: the `.mph*` rules and variables only; fold into Tailwind classes when the project uses Tailwind

Rules:

- Port one `.mph` element and the rules above the `demo page` comment. The `.demo*`, `.mph--tilt` and `.app*` rules are example content.
- There is no script: add no state and no effect. The cutout is the `data-cutout` attribute: `island`, `notch` or `none`.
- The cutout, the status bar and the home indicator are decoration with `aria-hidden="true"`. Keep that, and keep `tabindex="0"`, `role="region"` and a meaningful `aria-label` on `.mph__screen` so keyboard users can scroll it.
- Keep `overscroll-behavior: contain` on the slot, so the page does not scroll when the slot reaches its end. The focus outline reads `--violet` from `:root`: carry it over or replace it with a project token.
- This item has no script: write a plain component with no state and no `useEffect`.

Things I may want to change (make them easy to find):

- Size: `--mph-width` 300px (never wider than its container) and `--mph-ratio` 9 / 19.
- Corners: `--mph-radius` 46px and `--mph-bezel` 10px; the screen radius is derived from the two.
- Colors: `--mph-frame`, `--mph-edge`, `--mph-screen` and `--mph-ink` (status bar text; use #fff over a dark screen).
- Status bar: `--mph-status` 44px and the time text, "9:41" in the source.
- Cutout: `data-cutout`, `island` in the first phone and `notch` in the second.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- The phone shows the frame, the cutout, the status bar and the slot content. Content taller than the screen scrolls inside the phone with the wheel, with touch and, once the screen has focus, with the arrow keys; the page behind does not move when the slot reaches its end.
- With "reduce motion" turned on in the operating system: nothing changes, because the phone has no animation.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- Each `data-cutout` value renders as described: a pill below the top edge, a notch attached to the top edge, or nothing.
