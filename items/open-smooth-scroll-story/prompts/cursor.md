# {{BRAND}} · Open Smooth Scroll Story · Cursor (Agent mode)

Use Agent mode. A five-part scroll story on Lenis smooth scrolling: progress bar, chapter nav that tracks the section in view, parallax shapes, fade-in reveals and a live scroll-velocity meter.

## Context to read first

- `{{FILE:open-smooth-scroll-story/index.html}}`: skip link, progress bar, header nav, hero, three chapters, closing section, credit link
- `{{FILE:open-smooth-scroll-story/story.js}}`: Lenis setup, `paint()` (progress, meter, parallax), reveal and nav observers
- `{{FILE:open-smooth-scroll-story/story.css}}`: page layout, shapes, chapter art, reveal states

## Detect the stack before editing

Read `package.json`, the bundler config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project's conventions. If the dependency below is already installed at another version, ask before changing it.

## Dependencies (exact versions)

- `lenis@1.3.29` (MIT), installed with the project's package manager. Imported as `lenis`, stylesheet `lenis/dist/lenis.css`; replace the two `vendor/` files.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/open-smooth-scroll-story.tsx` | `index.html, story.js` | markup and behavior (extension follows the detected stack) |
| `components/{{brand}}/open-smooth-scroll-story.css` | `story.css` | styles without the demo-page rules (extension follows the detected stack) |

## Rules for the port

- Import `Lenis` from `lenis` and the stylesheet from `lenis/dist/lenis.css` instead of the `vendor/` files. Use one Lenis instance per page: if the project already has one, reuse it and only subscribe to its `scroll` event.
- `story.js` adds the class `has-story` to `<html>`, and `.reveal` content is hidden only under that class. Keep the pair together. Parallax offsets use `closest('section').offsetTop`, so `.story` must stay `position: relative`.
- This is a full page: the header and progress bar are `position: fixed` and sections use `100vh`. The source has no teardown; on unmount call `lenis.destroy()`, disconnect both observers and remove `has-story`.
- Keep the "Built on Lenis (MIT)" link visible and add lenis 1.3.29 (MIT, https://github.com/darkroomengineering/lenis) to the project's third-party notices.
- Do not edit other files except the dependency manifest, the third-party notices and the page where the item is mounted.

## Customization points

- Feel: `LERP` 0.085 (lower is heavier), `WHEEL_MULTIPLIER` 1, `REVEAL_THRESHOLD` 0.25, `METER_MAX` 60.
- Parallax: `data-speed` on each shape (negative moves slower than the page). Chapters: a `<section id>` plus a nav link with the same hash.
- Colors: the `:root` variables in `story.css`. Copy: headings and paragraphs in `index.html`.

## Done when

- The project builds with no new errors and the console stays clean, including after navigating away and back.
- Scrolling is smooth with wheel and touch, keyboard scrolling still works, and the page ends at the closing section; at 375 px width there is no horizontal scroll.
- With `prefers-reduced-motion: reduce` Lenis stops smoothing and anchor links jump (its `respectReducedMotion` default), parallax is not applied, reveal content is visible at once and the cue arrow stops.
- The nav link of the section crossing mid-viewport has `aria-current`; the progress bar is full at the end; "Back to the top" returns with the same easing.
