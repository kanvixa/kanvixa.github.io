# {{BRAND}} · Glass Profile Card · Cursor (Agent mode)

Use Agent mode. Add a frosted glass profile card over slowly drifting color blobs, with a highlight that follows the pointer and a Follow toggle that updates the follower count.

## Context to read first

- `{{FILE:card-glass-profile/index.html}}`: the blob backdrop, three demo cards and all styles: `.blobs`, the `blob-drift` keyframes, `.glass` variables, the `@supports` fallback, content and button rules
- `{{FILE:card-glass-profile/card-glass-profile.js}}`: `setup(card)`: the pointer highlight position and the Follow toggle with its count

## Detect the stack before editing

Read `package.json`, the bundler or framework config, the global stylesheet and one existing component. State in your first message: framework, CSS approach, TypeScript or JavaScript, package manager. Follow the project conventions, for example a typed React component with Tailwind classes when the project uses both. The source has no dependencies: do not install anything, and do not edit other files except the page where the item is mounted.

## Files to create

| File | Built from | Contents |
|---|---|---|
| `components/{{brand}}/card-glass-profile.tsx` | `card-glass-profile.js` | a profile card component with props for name, role, bio, stats and `following` / `onFollowChange`; a separate backdrop component for the blobs |
| `components/{{brand}}/card-glass-profile.css` | `index.html` | `.blobs`, `blob-drift`, `.glass` and its parts; keep the keyframes as real CSS |

## Rules for the port

- The glass only reads as glass with something colorful behind it. `.blobs` is `position: fixed` at `z-index: 0` and the content sits above it at `z-index: 1`; mount it once per page, or scope it to a `position: relative` section with `position: absolute`.
- `--glass-tint` is three space-separated numbers used inside `rgb(... / alpha)`; keep that format. Keep both `backdrop-filter` and `-webkit-backdrop-filter`, and the `@supports not` block that raises the alpha where blur is missing.
- The follower count lives in `data-count` on the DOM node and is formatted with `Intl.NumberFormat`; in React hold `following` and the count in state or props. The three people, `.intro` and the page rules are demo-only.

## Customization points

- Glass: `--glass-tint` 10 10 18, `--glass-alpha` .55 (keep at .5 or more for white text), `--glass-blur` 22px, `--glass-radius` 28px, `--glass-accent` #ffd60a.
- Backdrop: blob colors and travel (`--bx`, `--by`, `--bs`) per `.blobs i`, `--blob-blur` 70px, `--blob-speed` 16s.
- Content: `FOLLOW_LABELS` (Follow, Following), `LOCALE` en-US for the count; initials or an image in `.glass__avatar`.

## Done when

- The project builds with no new errors.
- The card shows the moving colors blurred through it, and all text stays readable when a bright blob passes behind.
- With `prefers-reduced-motion: reduce`, the blobs stand still and the highlight and buttons change with no transition; the Follow toggle still works.
- At 375 px width there is no horizontal scroll.
- No console errors, including after navigating away and back.
- Follow switches to Following, sets `aria-pressed="true"` and raises the follower count by one; pressing again reverses all three.
