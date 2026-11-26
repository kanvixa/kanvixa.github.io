# {{BRAND}} · Glass Profile Card · Codex task specification

Goal: Add a frosted glass profile card over slowly drifting color blobs, with a highlight that follows the pointer and a Follow toggle that updates the follower count. Port the provided source; do not redesign it.

## Inputs

- `{{FILE:card-glass-profile/index.html}}`: the blob backdrop, three demo cards and all styles: `.blobs`, the `blob-drift` keyframes, `.glass` variables, the `@supports` fallback, content and button rules
- `{{FILE:card-glass-profile/card-glass-profile.js}}`: `setup(card)`: the pointer highlight position and the Follow toggle with its count

## Step 0: detect the stack

Read `package.json`, the build config and one existing component. Determine framework, CSS approach, TypeScript or JavaScript and package manager, adapt to what the repository uses (a typed React component with Tailwind classes when it uses both) and record the result in the final summary. The source has no dependencies: add none.

## Deliverables

- `components/{{brand}}/card-glass-profile.tsx` from `card-glass-profile.js`: a profile card component with props for name, role, bio, stats and `following` / `onFollowChange`; a separate backdrop component for the blobs
- `components/{{brand}}/card-glass-profile.css` from `index.html`: `.blobs`, `blob-drift`, `.glass` and its parts; keep the keyframes as real CSS

## Constraints

- The glass only reads as glass with something colorful behind it. `.blobs` is `position: fixed` at `z-index: 0` and the content sits above it at `z-index: 1`; mount it once per page, or scope it to a `position: relative` section with `position: absolute`.
- `--glass-tint` is three space-separated numbers used inside `rgb(... / alpha)`; keep that format. Keep both `backdrop-filter` and `-webkit-backdrop-filter`, and the `@supports not` block that raises the alpha where blur is missing.
- The follower count lives in `data-count` on the DOM node and is formatted with `Intl.NumberFormat`; in React hold `following` and the count in state or props. The three people, `.intro` and the page rules are demo-only.

## Customization points (apply only what the user requested)

- Glass: `--glass-tint` 10 10 18, `--glass-alpha` .55 (keep at .5 or more for white text), `--glass-blur` 22px, `--glass-radius` 28px, `--glass-accent` #ffd60a.
- Backdrop: blob colors and travel (`--bx`, `--by`, `--bs`) per `.blobs i`, `--blob-blur` 70px, `--blob-speed` 16s.
- Content: `FOLLOW_LABELS` (Follow, Following), `LOCALE` en-US for the count; initials or an image in `.glass__avatar`.

## Acceptance criteria (report how each was checked, as pass, fail or not measured)

1. Install, build, type-check and lint commands exit with code 0, and `package.json` lists no new dependency.
2. The deliverables exist at the listed paths and no unrelated file was modified.
3. The card shows the moving colors blurred through it, and all text stays readable when a bright blob passes behind.
4. With `prefers-reduced-motion: reduce` emulated, the blobs stand still and the highlight and buttons change with no transition; the Follow toggle still works.
5. At a 375 px wide viewport, `document.documentElement.scrollWidth` equals `clientWidth`.
6. The browser console has no errors in any mode.
7. After the component unmounts, no listener, timer or animation frame from the item remains.
8. Follow switches to Following, sets `aria-pressed="true"` and raises the follower count by one; pressing again reverses all three.
