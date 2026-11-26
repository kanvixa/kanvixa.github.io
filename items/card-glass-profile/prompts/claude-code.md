# {{BRAND}} · Glass Profile Card · Claude Code

Add a frosted glass profile card over slowly drifting color blobs, with a highlight that follows the pointer and a Follow toggle that updates the follower count. Work through the steps in order. Do not skip the verification.

## Source files (read both before writing anything)

- `{{FILE:card-glass-profile/index.html}}`: the blob backdrop, three demo cards and all styles: `.blobs`, the `blob-drift` keyframes, `.glass` variables, the `@supports` fallback, content and button rules
- `{{FILE:card-glass-profile/card-glass-profile.js}}`: `setup(card)`: the pointer highlight position and the Follow toggle with its count

## Dependencies

None. The source is plain HTML, CSS and JavaScript and uses the system font stack. Do not install anything.

## Steps

1. Detect the stack. Read `package.json`, the build config and one existing component. Record framework, CSS approach (plain CSS, CSS modules, Tailwind), TypeScript or not, and where shared components live.
2. Create the files, adapting names and extensions to the stack (for example a typed React component with Tailwind classes when the project uses both):
   - `components/{{brand}}/card-glass-profile.tsx` from `card-glass-profile.js`: a profile card component with props for name, role, bio, stats and `following` / `onFollowChange`; a separate backdrop component for the blobs
   - `components/{{brand}}/card-glass-profile.css` from `index.html`: `.blobs`, `blob-drift`, `.glass` and its parts; keep the keyframes as real CSS
3. Fix what the move breaks:
   - The glass only reads as glass with something colorful behind it. `.blobs` is `position: fixed` at `z-index: 0` and the content sits above it at `z-index: 1`; mount it once per page, or scope it to a `position: relative` section with `position: absolute`.
   - `--glass-tint` is three space-separated numbers used inside `rgb(... / alpha)`; keep that format. Keep both `backdrop-filter` and `-webkit-backdrop-filter`, and the `@supports not` block that raises the alpha where blur is missing.
   - The follower count lives in `data-count` on the DOM node and is formatted with `Intl.NumberFormat`; in React hold `following` and the count in state or props. The three people, `.intro` and the page rules are demo-only.
4. Apply the customizations the user asked for (defaults otherwise) and mount the item where the user said; if nowhere was named, create a demo route and report its path.
5. Run the verification below and fix what fails.

## Customization points

- Glass: `--glass-tint` 10 10 18, `--glass-alpha` .55 (keep at .5 or more for white text), `--glass-blur` 22px, `--glass-radius` 28px, `--glass-accent` #ffd60a.
- Backdrop: blob colors and travel (`--bx`, `--by`, `--bs`) per `.blobs i`, `--blob-blur` 70px, `--blob-speed` 16s.
- Content: `FOLLOW_LABELS` (Follow, Following), `LOCALE` en-US for the count; initials or an image in `.glass__avatar`.

## Verification (run the dev server; report pass or fail per line)

1. The project builds and type-checks with no new errors or warnings.
2. The card shows the moving colors blurred through it, and all text stays readable when a bright blob passes behind.
3. With `prefers-reduced-motion: reduce`, the blobs stand still and the highlight and buttons change with no transition; the Follow toggle still works.
4. At 375 px width nothing overflows horizontally.
5. The browser console shows no errors.
6. Follow switches to Following, sets `aria-pressed="true"` and raises the follower count by one; pressing again reverses all three.
