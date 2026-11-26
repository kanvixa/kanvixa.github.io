# {{BRAND}} · Open Smooth Scroll Story · Lovable

Paste everything below into the Lovable chat.

---

Add this page section to this Vite + React project: A five-part scroll story on Lenis smooth scrolling: progress bar, chapter nav that tracks the section in view, parallax shapes, fade-in reveals and a live scroll-velocity meter. First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:open-smooth-scroll-story/index.html}}`: skip link, progress bar, header nav, hero, three chapters, closing section, credit link
- `{{FILE:open-smooth-scroll-story/story.js}}`: Lenis setup, `paint()` (progress, meter, parallax), reveal and nav observers
- `{{FILE:open-smooth-scroll-story/story.css}}`: page layout, shapes, chapter art, reveal states

Install exactly this package: `lenis` version 1.3.29 (MIT license). Imported as `lenis`, stylesheet `lenis/dist/lenis.css`; replace the two `vendor/` files.

Create these files:

- `components/{{brand}}/open-smooth-scroll-story.tsx` from `index.html, story.js`: markup and behavior (extension follows the detected stack)
- `components/{{brand}}/open-smooth-scroll-story.css` from `story.css`: styles without the demo-page rules (extension follows the detected stack)

Rules:

- Import `Lenis` from `lenis` and the stylesheet from `lenis/dist/lenis.css` instead of the `vendor/` files. Use one Lenis instance per page: if the project already has one, reuse it and only subscribe to its `scroll` event.
- `story.js` adds the class `has-story` to `<html>`, and `.reveal` content is hidden only under that class. Keep the pair together. Parallax offsets use `closest('section').offsetTop`, so `.story` must stay `position: relative`.
- This is a full page: the header and progress bar are `position: fixed` and sections use `100vh`. The source has no teardown; on unmount call `lenis.destroy()`, disconnect both observers and remove `has-story`.
- Keep the "Built on Lenis (MIT)" link visible and add lenis 1.3.29 (MIT, https://github.com/darkroomengineering/lenis) to the project's third-party notices.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Feel: `LERP` 0.085 (lower is heavier), `WHEEL_MULTIPLIER` 1, `REVEAL_THRESHOLD` 0.25, `METER_MAX` 60.
- Parallax: `data-speed` on each shape (negative moves slower than the page). Chapters: a `<section id>` plus a nav link with the same hash.
- Colors: the `:root` variables in `story.css`. Copy: headings and paragraphs in `index.html`.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- Scrolling is smooth with wheel and touch, keyboard scrolling still works, and the page ends at the closing section.
- With "reduce motion" turned on in the operating system: Lenis stops smoothing and anchor links jump (its `respectReducedMotion` default), parallax is not applied, reveal content is visible at once and the cue arrow stops.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- The nav link of the section crossing mid-viewport has `aria-current`; the progress bar is full at the end; "Back to the top" returns with the same easing.
