# {{BRAND}} · Developer Portfolio Page · Lovable

Paste everything below into the Lovable chat.

---

Add a new page to this Vite + React project: a portfolio page for a product engineer, with a light and a dark theme, a top menu with a theme button and a thin line that fills as the page scrolls, an intro with a live local clock and career numbers, five project cards that can be filtered, an open-source list with a contribution grid, a work history with a toolbox card, article links, a client quote, a contact block with a copy-email button and a footer.

First check how this project is set up: TypeScript or not, Tailwind or plain CSS, where components and images live. Follow what is already there.

Use this source code as the reference. Port it; do not redesign or simplify it.

- `{{FILE:page-developer-portfolio/index.html}}`: the whole page markup
- `{{FILE:page-developer-portfolio/page-developer-portfolio.css}}`: all the styles, the colors of both themes and the animations
- `{{FILE:page-developer-portfolio/page-developer-portfolio.js}}`: all the behavior (theme button, scroll line, menu highlight, project filter, copy buttons, clock, contribution grid, uptime bars, fade-in on scroll)
- `{{FILE:page-developer-portfolio/pt.js}}`: the slot for Portuguese translations; it is empty, use it only if the site is bilingual

Install exactly these packages:

- No packages. Load three fonts from Google Fonts: Geist with weights 400, 500, 600 and 700, Geist Mono with weights 400 and 500, and Instrument Serif in regular and italic (all three under license OFL-1.1).

Create these files:

- `pages/{{brand}}/page-developer-portfolio.tsx` from `index.html`: the page
- `pages/{{brand}}/page-developer-portfolio.css` from `page-developer-portfolio.css`: the styles
- `pages/{{brand}}/page-developer-portfolio-behavior.ts` from `page-developer-portfolio.js`: one function that starts everything on the page and returns a cleanup function

Rules:

- Keep the page's base styles (background, fonts, heading sizes, focus outline, smooth scrolling and the reduced-motion rule) inside the page, so they do not change the rest of the site.
- The original switches the theme by writing `data-theme` on the whole document. Write it on the page wrapper instead, and move the light and dark colors to that wrapper, so the button only changes this page.
- Look up elements only inside this page, not in the whole document.
- The original never cleans up. When the page closes, remove the scroll and screen-size listeners, stop the clock (it updates every 20 seconds), disconnect the observer that fades sections in, and clear the copy timers.
- The contribution grid and the small uptime bars are generated from a fixed starting number (`HEAT_SEED`), so they look the same on every visit. Running the setup twice must not add the squares or the bars a second time, and must not change the pattern.
- The contribution total shown next to the grid is calculated by the script; the number written in the page is only a placeholder.
- The script asks a demo-only translation helper (`window.kxT` and `window.KX_LANG`) for its texts. Use this site's own translations instead, or leave the texts in English; do not copy the helper.
- The scroll line and the menu highlight measure the whole window; if the layout scrolls inside a box, measure that box instead.
- The copy buttons fall back to another copy method when the clipboard is not available, and show a message if that also fails; keep that.
- The menu links (#work, #open-source, #experience, #writing, #contact) must scroll within the page, not change routes.
- Start the effect inside `useEffect` and return a cleanup function. React StrictMode must not leave duplicates.

Things I may want to change (make them easy to find):

- Colors: light theme background #F6F4EF, text #14151A, blue accent #2F5BFF, green #0E9F6E; dark theme background #0E0F12, text #F1F0EC, accent #8AA2FF (the two blues are also written directly in the contact heading, change them together).
- The color of each project card (one `--tint` value per card).
- Clock: the time zone 'Europe/Lisbon' and the "Lisbon" label beside it (they are separate, change both).
- Contribution grid: the starting number `HEAT_SEED` (20261) and the 53 weeks.
- Uptime bars: 44 bars, with bars 18 and 32 drawn as incidents.
- Project cards and the counts on the filter chips (All 5, Product 3, Platform 1, Open source 1; they must match).
- How long a copy button says "Copied" (1.8 seconds).
- Email address: it appears three times, twice as the copied value and once as visible text.
- Text: [YOUR TEXT, OR "keep the placeholders"]
- Name and initials: [YOUR NAME, OR "keep Noa Lindqvist"]

Show it on the home page [OR: NAME THE PAGE].

It is done when:

- Scrolling through it is smooth and the page keeps scrolling normally afterwards.
- With "reduce motion" turned on in the operating system: all sections are visible right away without fading in, the route line and the uptime bars appear already drawn, the green dot does not pulse and the cards do not lift; the line under the menu still follows your scrolling.
- It looks right on a 375 px wide phone screen, with no sideways scrolling.
- The browser console shows no errors.
- The page opens in the same theme as the device (light or dark), and the theme button switches it without changing the rest of the site.
- The line under the menu is empty at the top and full at the bottom, and the menu marks the section you are reading.
- The filter chips show 5, 3, 1 and 1 project cards.
- The copy buttons say "Copied" and go back to their text after about 2 seconds.
- The clock shows the current time in Lisbon.
- The contribution grid looks the same every time the page loads and shows 1,076 contributions.
- Leaving the page and coming back shows no doubled squares or bars, and the theme of the rest of the site is unchanged.
