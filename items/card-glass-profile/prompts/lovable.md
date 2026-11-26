# {{BRAND}} · Glass Profile Card · Lovable

Paste everything below into the Lovable chat.

---

Add a new component to this Vite + React project. Add a frosted glass profile card over slowly drifting color blobs, with a highlight that follows the pointer and a Follow toggle that updates the follower count.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components live. Follow what is already there, for example by turning the source into a React component styled with Tailwind. Do not install any package: the source has no dependencies and uses the system font.

Use this source code as the reference. Port it; do not redesign or simplify it.
- `{{FILE:card-glass-profile/index.html}}`: the blob backdrop, three demo cards and all styles: `.blobs`, the `blob-drift` keyframes, `.glass` variables, the `@supports` fallback, content and button rules
- `{{FILE:card-glass-profile/card-glass-profile.js}}`: `setup(card)`: the pointer highlight position and the Follow toggle with its count

Create these files:

- `components/{{brand}}/card-glass-profile.tsx` from `card-glass-profile.js`: a profile card component with props for name, role, bio, stats and `following` / `onFollowChange`; a separate backdrop component for the blobs
- `components/{{brand}}/card-glass-profile.css` from `index.html`: `.blobs`, `blob-drift`, `.glass` and its parts; keep the keyframes as real CSS

Rules:

- The glass only reads as glass with something colorful behind it. `.blobs` is `position: fixed` at `z-index: 0` and the content sits above it at `z-index: 1`; mount it once per page, or scope it to a `position: relative` section with `position: absolute`.
- `--glass-tint` is three space-separated numbers used inside `rgb(... / alpha)`; keep that format. Keep both `backdrop-filter` and `-webkit-backdrop-filter`, and the `@supports not` block that raises the alpha where blur is missing.
- The follower count lives in `data-count` on the DOM node and is formatted with `Intl.NumberFormat`; in React hold `following` and the count in state or props. The three people, `.intro` and the page rules are demo-only.
- Set up listeners, timers and animation frames inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Glass: `--glass-tint` 10 10 18, `--glass-alpha` .55 (keep at .5 or more for white text), `--glass-blur` 22px, `--glass-radius` 28px, `--glass-accent` #ffd60a.
- Backdrop: blob colors and travel (`--bx`, `--by`, `--bs`) per `.blobs i`, `--blob-blur` 70px, `--blob-speed` 16s.
- Content: `FOLLOW_LABELS` (Follow, Following), `LOCALE` en-US for the count; initials or an image in `.glass__avatar`.
- Text: [YOUR TEXT, OR "keep the placeholders"]

Show it on the home page [OR: NAME THE PAGE]. It is done when:

- The card shows the moving colors blurred through it, and all text stays readable when a bright blob passes behind.
- With "reduce motion" turned on in the operating system: the blobs stand still and the highlight and buttons change with no transition; the Follow toggle still works.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- Follow switches to Following, sets `aria-pressed="true"` and raises the follower count by one; pressing again reverses all three.
