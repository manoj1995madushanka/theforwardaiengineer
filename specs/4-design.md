# 4. Design

How the site looks and behaves. The visual reference is [design/mockup.html](design/mockup.html): open it in a browser, use the tabs, and switch the theme with the header button. Where this file and the mockup disagree, this file wins. The mockup's text is sample text, except where it matches [content/](content/).

## Idea: a road sign that points forward

Road and airport signs tell people where to go in a few words, readable at speed. The site borrows their parts: yellow sign panels, condensed type, coloured category codes, and arrows. On a sign, an arrow pointing up means "straight ahead". Here the career is that arrow's shaft, and its head points at "Next: AI engineering", which is what the domain name says.

## Colour tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `sign` | #ffc20e | #ffc20e | Header, hero, badges, Copy buttons. Only ever a fill |
| `on-sign` | #15181c | #15181c | Text and icons on `sign` |
| `paper` | #ffffff | #101214 | Page background |
| `wash` | #f3f4f1 | #1a1d21 | Alternate bands, cards |
| `ink` | #15181c | #eef0ec | Text |
| `muted` | #5a6169 | #a3abb3 | Secondary text |
| `line` | #d9dcd6 | #30353b | Borders, rules |
| `link` | #0a5ca8 | #7db8f0 | Links, focus ring |
| `error` | #b42318 | #ff9b8f | Field errors |

Category colours, the same in both themes, always with white text: blue #0a5ca8, red #c0272d, green #00704a, purple #6b3fa0, brown #7a4b1e, ink #15181c.

Rules:

- Yellow is never text and never sits behind small text other than `on-sign`.
- A category is shown by its code and name together, never by colour alone.
- Links in running text are underlined.
- Every text pair passes WCAG AA. The lowest is `muted` on `wash` in light mode, 5.68:1. White on the category colours ranges from 5.88:1 (red) to 17.81:1 (ink).
- The MCP band and code blocks stay dark in both themes: text #eef0ec on #262b31 (12.4:1), secondary text #b4bbc2 on #15181c (9.2:1).

## Type

Self-hosted with Fontsource, four files: Barlow Semi Condensed 700, Barlow 400 and 600, Overpass Mono 400.

| Role | Font | Size |
| --- | --- | --- |
| h1 | Barlow Semi Condensed 700, line height 1.08 | `clamp(34px, 5.2vw, 60px)` |
| h2 | Barlow Semi Condensed 700 | `clamp(26px, 3vw, 36px)` |
| h3 | Barlow Semi Condensed 700, line height 1.15 | 22px |
| Body | Barlow 400, line height 1.55 | 17px; 19px in the hero |
| Small and meta | Barlow 400 | 15px |
| Buttons, tabs, labels | Barlow 600 | 17px |
| Code | Overpass Mono 400, line height 1.5 | 14px; 15px in posts |

Headings use `text-wrap: balance`. Paragraphs are at most 68 characters wide.

## Layout

- Content at most 1200 px wide, posts 720 px. Side margins `max(5vw, 16px)`.
- One breakpoint: 820 px. Below it, every grid becomes one column and the navigation moves to its own scrolling row.
- Corners: 4 px on controls, 6 px on cards.
- `main` is at least one screen tall, so the footer never shows while a page loads and then jumps (G6).
- Every control is at least 44 px tall.
- Focus: a 3 px `link` outline, 3 px away from the element. On yellow, the outline is `on-sign`.

## Components

- **Header**: yellow bar. On the left, the arrow sign and the name, linking Home. Then a tab for each section with content (requirement G1), then About. The current tab is a dark pill with `aria-current="page"`. On the right, the theme button, labelled with the theme it switches to ("Dark" or "Light"). The name and the button always share one row, also while a wider fallback font is showing (G6).
- **Hero (Home)**: a yellow panel with the h1, the intro, and two buttons, "See my work" (filled) and "Download CV" (outlined).
- **Career arrow**: an ordered list drawn as an arrow. Above 820 px it runs left to right, oldest first, with the head on the right at "Next: AI engineering". Below 820 px it is vertical, newest first, with the head on top. The shaft and head are CSS decoration. Each employer shows its name, years and tagline from `profile.experience`. The current job's stop is filled dark.
- **Home blocks**: below the hero, in this order: "Selected work" (the project list), "From the store" on `wash` with `paper` cards and an "Open the store" button, then "Blog" and "Videos" side by side. A post shows its reading time, or "On <host>" when it is written elsewhere and opens there. A video shows its note and leads to `/videos`, where the player is.
- **Project list (Work)**: two columns. Each project has a 3 px `ink` rule on top, then its title (h3), summary, and a small line "Org. Stack". A project with no org reads "Personal project", and an empty stack is left out.
- **Category filter (Store)**: a row of links styled as buttons, "All" first, each with its code badge. The current one has a dark border and `aria-current`.
- **Store card**: an optional photo (16:9, Manoj's own), a meta row with the "Built by me" badge, the name (h3, linking to the item's page), the summary, the snippet if there is one, and a bottom row with "Visit <host>" and either the price label or "affiliate". "Visit" opens in a new tab. On Home, the card's link goes to the item's page instead ("Details"), so the store's disclosures always appear beside affiliate links.
- **Code badge**: the category code in Barlow Semi Condensed 700, white on the category colour, 30 px tall.
- **Snippet**: a dark code box with a yellow Copy button. After copying, the button reads "Copied" for 2 seconds, and a polite live region announces it. Long commands wrap instead of scrolling, so they read on a phone and need no keyboard-scrollable area.
- **Prose**: the server's Markdown HTML in a 720 px column. Code blocks look like snippets, and Shiki's colours follow the theme through its CSS variables (`--shiki-light`, `--shiki-dark`). The themes are `github-light-default` and `github-dark-default`: the comments in the older `github-dark` are only about 3:1 on their background. The server wraps each block in `.code`, a box with a `line` border. Long lines scroll inside it, and the Copy button stays beside them.
- **Post list (Blog)**: one column, 720 px wide, with a `line` rule above each post. Title (h2, 22 px), summary, then a small line "2 March 2026. 8 min read. Tags: react, nestjs". A post written elsewhere reads "On <host>" instead of the reading time, and opens there in a new tab. Dates are the date in Colombo, wherever the visitor is.
- **Post page**: "All posts" link, h1, the same small line, the photo if there is one, and the text in the Prose column.
- **Video card**: a 16:9 thumbnail with a yellow play sign. Pressing play swaps the thumbnail for the player, in place.
- **MCP band (Home)**: always dark. Heading, one sentence, the connect command as a snippet.
- **Footer**: Email, LinkedIn, GitHub, YouTube, RSS (when there are posts), and "Built with NestJS, React and PostgreSQL from a written spec."
- **Admin**: the list on the left and the form on the right, above 820 px. Labels sit above fields, errors sit under them in `error` colour, and the actions are "Save" and "Delete". The list shows each entry's status. A button that is working ignores presses but keeps the focus, so the keyboard doesn't lose its place.
- **States**: loading says what is loading ("Loading the store"). Empty lists explain what will appear. An error says "Couldn't load the store." with a "Try again" button. When a refresh fails, what is already shown stays; an admin list also says "Couldn't refresh the projects."

## Theme

The `<html>` element has no `data-theme` when it follows the system, or `data-theme="light"` or `"dark"` when the visitor has chosen. The header button saves the choice in `localStorage` under `theme`, and `/theme.js` applies it before the first paint. Colours are written with `light-dark()`, which needs `color-scheme` declared:

```css
@import 'tailwindcss';
@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));

:root { color-scheme: light dark; }
:root[data-theme='light'] { color-scheme: light; }
:root[data-theme='dark'] { color-scheme: dark; }

@theme {
  --color-sign: #ffc20e;
  --color-on-sign: #15181c;
  --color-paper: light-dark(#ffffff, #101214);
  --color-wash: light-dark(#f3f4f1, #1a1d21);
  --color-ink: light-dark(#15181c, #eef0ec);
  --color-muted: light-dark(#5a6169, #a3abb3);
  --color-line: light-dark(#d9dcd6, #30353b);
  --color-link: light-dark(#0a5ca8, #7db8f0);
  --color-error: light-dark(#b42318, #ff9b8f);
  --color-cat-blue: #0a5ca8;
  --color-cat-red: #c0272d;
  --color-cat-green: #00704a;
  --color-cat-purple: #6b3fa0;
  --color-cat-brown: #7a4b1e;
  --color-cat-ink: #15181c;
  --font-head: 'Barlow Semi Condensed', 'Arial Narrow', sans-serif;
  --font-sans: 'Barlow', system-ui, sans-serif;
  --font-mono: 'Overpass Mono', ui-monospace, monospace;
}
```

## Motion

Only colour changes, over 120 ms, and only when `prefers-reduced-motion: no-preference`. Nothing moves on scroll.

## Images and icons

- Photos are Manoj's own, never copied from shops. They are cropped to 16:9 with `object-fit: cover`, carry `width`, `height` and `alt` from `ImageView`, and load lazily below the fold. The `Photo` component shows them all: its `srcset` offers the 800 px copy and the full image, so a phone doesn't download 1600 px (G6).
- Icons are inline SVG. The brand mark is the arrow sign in the mockup's header, also used as `/favicon.svg`.
- `/og.png` (1200×630): a yellow panel with the arrow sign, the name and the headline in Barlow Semi Condensed. It is a Playwright screenshot of [design/og.html](design/og.html), which holds the command. Make it again when the name or headline changes.
