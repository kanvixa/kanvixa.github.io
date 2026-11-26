# {{BRAND}} · Text Scramble · Lovable

Paste everything below into the Lovable chat.

---

Add this to the Vite + React project: Add a text effect: any element marked `data-scramble` decodes from random characters to its real text when it enters the screen and again on hover or focus; `data-scramble-cycle` keeps one line cycling through phrases.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:text-scramble/index.html}}`: markup: sample page with a headline, a cycling line and four hover links, all marked `data-scramble`
- `{{FILE:text-scramble/text-scramble.js}}`: options, the decode loop, screen-reader copy, IntersectionObserver trigger, hover and focus replay, phrase cycling
- `{{FILE:text-scramble/text-scramble.css}}`: two variables, the hidden-text rule and the color of scrambled characters, sample page

Do not install any package. This needs none.

Create these files:

- `components/{{brand}}/text-scramble/TextScramble.<ext>` from `index.html`
- `components/{{brand}}/text-scramble/text-scramble.js` from `text-scramble.js`
- `components/{{brand}}/text-scramble/text-scramble.css` from `text-scramble.css`

Rules:

- Make it one React component called `TextScramble`. Do not copy the sample page text into it; take text and options as props with the defaults below.
- `text-scramble.js` runs once at load on every `[data-scramble]` in the document. Export `mount(el)` as a hook, directive or component and return a cleanup that cancels the animation frame, clears the cycle timeout, disconnects the IntersectionObserver and removes the `pointerenter` and `focus` listeners. The source has no teardown.
- `text-scramble.css` has three numbered parts. Port part 2 (`--scramble-noise`, `--scramble-noise-opacity`, `.scr__sr`, `.scr__noise`); the variables sit on `:root`, move them to the component if the project scopes styles. Drop part 1 and part 3 (sample page).
- The script replaces the content of the element by a visually hidden copy of the text plus an `aria-hidden` animated copy. Pass the text as a string; child elements inside the text are not kept, and a framework must not re-render that subtree.
- Hover and focus are bound to the closest `a` or `button` ancestor, or to the element itself when there is none.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them props with these defaults):

- Look: `CHARSET` (capitals without M and W, digits, `#%&/<>*+=`), `DURATION` (1100 ms), `FLICKER_MS` (45); color `--scramble-noise` (#ff2d87) and `--scramble-noise-opacity` (1), both inheritable per element.
- Triggers: `THRESHOLD` (0.4), `ONCE` (true), `HOVER` (true).
- Cycling: `data-scramble-cycle="first|second|third"` on the element and `CYCLE_PAUSE` (2200 ms).
- Text: [YOUR TEXT, OR "keep the sample text"]

Use it on the main headline of the home page [OR: NAME THE PAGE AND SECTION].

It is done when:

- The page scrolls smoothly over it and keeps scrolling normally afterwards.
- With "reduce motion" turned on in the operating system: the text simply shows, with no scrambling.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- A screen reader reads each text once, as the final string in `.scr__sr`, never the random characters.
