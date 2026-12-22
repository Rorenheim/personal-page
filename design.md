# Design

Near-black pages for showing (home, About, Projects, Guiding principles, 404) and light paper pages for reading (Work, Blog, Books, Imprint, Privacy). One typeface, one accent, and dots only where they are the artwork.

## Tokens

All of them live on `html:root` in `css/base.css`. Paper pages add `class="paper"` to `<html>`, which swaps the same tokens.

| Role | Dark | Paper |
| --- | --- | --- |
| Field | `#08080a` | `#e4e4e2` |
| Tile or sheet | `#121215` | `#fefefc` |
| Ink | `#fff` | `#141414` |
| Secondary | `#a0a2a9` | `#55555a` |
| Accent | `#f43325` | `#f43325` |

Red marks where you are or one small detail in an icon. Never a surface.

Type is Inter 500 and 600, large and tightly tracked. Doto (`ROND` 100, 800) is for dotted moments: the motto, principle numbers, “Non-negotiables” and 404. DM Mono is for printed things: the receipt, dates and book categories.

No background patterns, no fluted glass, no pills in the navigation.

## Homepage, navigation and Work

**One clip, two lights.** The hero is `assets/portrait-settle.mp4`. In the dark only its rim light shows, so Paul is a moving silhouette; as he turns back to the camera the key light comes up and he is looking at the visitor. The light then stays up: it plays once per visit, and only a refresh plays it again. Silhouette and portrait are the same footage, so never bring in a second clip. On scroll the photograph grains into dots, which land as the About and Work artwork.

- **Files.** `css/base.css` (tokens, footer, cursor; home and Work), `css/menu.css` (every page), `css/home.css`, `css/work.css`, `js/stage.js` (hero, WebGL), `js/glyphs.js` (all tile artwork, rocket included), `js/menu.js`, `js/receipt.js`, `js/home.js` (page exit, clock). `js/sky.js` and `js/timeline.js` hold the previous rocket and timeline and are no longer loaded.
- **Navigation.** Over 900px the page names sit in a plain text bar, no pill. It leaves on the way down and returns on the way up. One red dot marks the current page and moves to whatever is pointed at. Under 900px a text “Menu” button opens a full sheet in the page's own color.
- **Scroll.** The portrait pours into the first row from the shoulders up, so the face goes last. It follows the scroll with a little inertia. About half a screen of empty space above the tiles gives the dots room to fly; the flight stretches to fit it. With a mouse or trackpad the page never rests in between: one gesture, arrow key or Page Down plays the whole flight, and the tiles are a stop of their own on the way back. Touch scrolls freely. Later rows rise into place. Scrolling the rocket tile through the window launches the rocket; hover only burns harder.
- **Work.** One receipt for the whole career on a light `#e4e4e2` field, fed by scrolling out of a printer fixed to the bottom edge. Beside it a sticky index lists every job with year and title; a red dot follows the one being read. Under 1060px the index becomes a strip on the printer. The receipt opens on the facts, with no portrait and no name: both are on the homepage. Each role has company, title, dates, and one line per product with its result as the price. Prices carry their unit (“+25% MRR”) and must come from the sentence below them. Printing gives a plain two-page A4 CV, with the name on top and without the jokes.
- **Color.** Field `#08080a`, tiles `#121215` with a 6% white edge, both plain: never fill a background with a dot pattern, it reads as canvas. White type, `#a0a2a9` for secondary text. One white tile: the motto. Accent `#f43325` only on the motto's full stop and the active tile.
- **Type.** Inter 600 with optical sizing for headings, 500 for the rest. Doto for the motto and the game.
- **Glyphs.** Shaded vector art painted at one pixel per dot; light sets dot size. To move a part, paint it in a new pose. Never transform the canvas.
- **Rory.** Rory is a project, not the site's identity. Its orb, pill and status words stay out of the navigation.
- **No pointer tricks in the hero.** The light follows the clip, never the cursor.
- **Limits.** Glyphs stay still on touch, under 900px and under reduced motion. Reduced motion and missing WebGL both show the lit portrait as a still.

## The other pages

Styles are in `css/pages.css`. `js/index.js` marks the current entry in any side index.

- **About.** One screen on desktop: type and gaps follow the window height, with Paul on the right. Phones scroll. The clip plays once and holds on its last frame. The first sentence is the headline.
- **Projects.** One project at a time, each on a stage that fills the window; the page itself does not scroll through them. One order: project, what it is, its parts. The list on the left opens the chosen project in place with its description and link; the stage on the right shows only the work, with a single row of part names under it. Never repeat the project name or add a second menu. Over the screenshots a camcorder viewfinder follows the pointer and zooms in: corner brackets, red REC dot, Doto timecode, zoom scale. Pointing at a named detail under the screenshots sends it to that feature; on touch a tap does. The screenshots themselves never move or zoom. No hints and no captions: names only. Rory leads, with chapters of its launch film in place of details; the film is a YouTube embed that loads only when played, and the privacy page says so. Details live in `projects.html` as `data-shot` and `data-box`. `js/projects.js` runs it; without JavaScript the projects are a plain list.
- **Blog.** Posts are paper sheets. `js/posts.js` builds the index from them, so a new post is written once. Without an `h2`, the first line becomes the title. A clicked picture grows out of its place in the post and returns to it (`js/gallery.js`).
- **Guiding principles.** A dotted number stays while its sentence lights up with the scroll. Browsers without scroll-driven animation, and reduced motion, show plain text.
- **Books.** One library card, a row per book.
- **Phones.** Work, Projects and Blog keep their index as a strip along the bottom edge. Tap areas are at least 44px high. On a phone held sideways, headings follow the height of the screen. Tapping never zooms: there is no viewfinder or lightbox on touch, and screenshots are shown large, in a row to swipe or stacked.
- **Imprint, Privacy.** Keep the typeface lists in step with the fonts that load.

## Checks

`node --test tests/*.test.mjs` and `python3 -m unittest tests.test_static_build`. The three `*-smoke.mjs` files need Chromium and `TEST_BASE_URL`.

## Not loaded any more

`css/styles.css` and `js/` carousel, drift, fluted, glass, ink-mask, ink-worker, reveal, sky, timeline and widgets belong to the previous design. Some unit tests still read them.
