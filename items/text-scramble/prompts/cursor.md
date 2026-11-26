# {{BRAND}} · Text Scramble · Cursor (Agent mode)

Use Agent mode. Add a text effect: any element marked `data-scramble` decodes from random characters to its real text when it enters the screen and again on hover or focus; `data-scramble-cycle` keeps one line cycling through phrases.

## Context to read first

- `{{FILE:text-scramble/index.html}}`: markup: sample page with a headline, a cycling line and four hover links, all marked `data-scramble`
- `{{FILE:text-scramble/text-scramble.js}}`: options, the decode loop, screen-reader copy, IntersectionObserver trigger, hover and focus replay, phrase cycling
- `{{FILE:text-scramble/text-scramble.css}}`: two variables, the hidden-text rule and the color of scrambled characters, sample page

From this project: `package.json`, the bundler or framework config, the global stylesheet, and one existing component.

## Detect the stack before editing

State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. Dependencies: none. Plain HTML, CSS and JavaScript with a system font stack; do not install anything.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/text-scramble/TextScramble.<ext>` | `index.html` | markup: sample page with a headline, a cycling line and four hover links, all marked `data-scramble` |
| `components/{{brand}}/text-scramble/text-scramble.js` | `text-scramble.js` | options, the decode loop, screen-reader copy, IntersectionObserver trigger, hover and focus replay, phrase cycling |
| `components/{{brand}}/text-scramble/text-scramble.css` | `text-scramble.css` | two variables, the hidden-text rule and the color of scrambled characters, sample page |

Do not edit other files except the page where the item is mounted.

## Rules for the port

- `text-scramble.js` runs once at load on every `[data-scramble]` in the document. Export `mount(el)` as a hook, directive or component and return a cleanup that cancels the animation frame, clears the cycle timeout, disconnects the IntersectionObserver and removes the `pointerenter` and `focus` listeners. The source has no teardown.
- `text-scramble.css` has three numbered parts. Port part 2 (`--scramble-noise`, `--scramble-noise-opacity`, `.scr__sr`, `.scr__noise`); the variables sit on `:root`, move them to the component if the project scopes styles. Drop part 1 and part 3 (sample page).
- The script replaces the content of the element by a visually hidden copy of the text plus an `aria-hidden` animated copy. Pass the text as a string; child elements inside the text are not kept, and a framework must not re-render that subtree.
- Hover and focus are bound to the closest `a` or `button` ancestor, or to the element itself when there is none.

## Customization points

- Look: `CHARSET` (capitals without M and W, digits, `#%&/<>*+=`), `DURATION` (1100 ms), `FLICKER_MS` (45); color `--scramble-noise` (#ff2d87) and `--scramble-noise-opacity` (1), both inheritable per element.
- Triggers: `THRESHOLD` (0.4), `ONCE` (true), `HOVER` (true).
- Cycling: `data-scramble-cycle="first|second|third"` on the element and `CYCLE_PAUSE` (2200 ms).

## Done when

- The project builds with no new errors and no dependency was added.
- The page scrolls smoothly over the item and scrolls on normally after it.
- With `prefers-reduced-motion: reduce` the final text is simply there: no frame loop, no hover replay, and a cycling element stays on its current phrase. A cycling element stops its timer while off screen and waits while the tab is hidden. With JavaScript off the plain text shows.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- A screen reader reads each text once, as the final string in `.scr__sr`, never the random characters.
