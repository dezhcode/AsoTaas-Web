# AsoTaas-Web

**[مشاهده و تست سایت آس و تاس](https://dezhcode.github.io/AsoTaas-Web/)** · [فهرست بازی‌ها](https://dezhcode.github.io/AsoTaas-Web/games.html)

Persian (RTL) landing site for the AsoTaas online game club. The site is static HTML, CSS and plain JavaScript. It has no package dependencies or build step.

## GitHub Pages

The live site is served from the root of the `gh-pages` branch with `.nojekyll`. To publish a new version, merge the tested website changes from `main` into `gh-pages` and check the [Pages deployment](https://github.com/dezhcode/AsoTaas-Web/actions).

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [the home page](http://localhost:8000). Use an HTTP server so browsers can load the shared SVG icons.

## Pages

- [Home](index.html) introduces the club, the games and play modes.
- [Games](games.html) supports Persian search, category and player-count filters, saved games and a random pick from the matching results. Bookmarks live in this browser’s local storage and are never sent to the club server. Each game has a standalone page in [games/](games/).
- [Guide](guide.html), [FAQ](faq.html) and [Download](download.html) cover onboarding, inviting friends and getting the Android app.

The HTML contains the page content and links. Styles live in [site.css](assets/css/site.css) and interactions in [site.js](assets/js/site.js). Game rules remain readable when JavaScript is disabled. Serve the root and its subdirectories together. All internal links are relative.

## Service links

Login, accounts and gameplay run on the club server. The landing page never collects credentials. The original paths under `/gameclub-preview/game.php/` use `https://asotaasgo.com` as the external origin so links also work from a separate static host. If the web gateway runs elsewhere, replace that URL prefix in the HTML pages and verify the login and eight lobby routes on the target host. The full rulebook uses `/obour/gc/help.html`. The Android link points to the Myket package `dezhcode.AsoTas.app`.

## Assets

The light palette, depth and typography come from the GameClub mini app. On phones the home gallery opens with a full-width Hokm tile, then football and Ludo side by side. Each board clips to its rounded frame while an original piece extends above its top edge.

All eight animated previews use artwork from AsoTaas GameClub. The billiard table, balls, cue, football pitch, discs, football and Snakes and Ladders board are the original game WebP assets. Other preview elements use the game’s card, board, paper and piece graphics rendered as HTML and SVG. Only the presentation is included here. [Preview styles](assets/css/previews.css) control the layout and movement.

The hero is a transparent 3D render based on the in-game Café Night Hokm deck, the original suit outlines and the Ludo dice. The site mark combines the same spade and five pips. These are promotional compositions. The game detail pages offer a pause control. Reduced-motion preferences disable animations.

### Typefaces

The site uses the GameClub webfonts. Rokh Black (900) is used for the wordmark, main headings and game names. Rokh ExtraBold (800) is used for subheadings. Peyda (400, 600, 700 and 800) is used for body text, controls and labels. The fonts are served locally in WOFF2 format.

Rokh © 2022 Kamyab Jafari. Peyda © 2019 FontIran. These fonts retain their original copyright and [FontIran licensing terms](https://fontiran.com/licenses).
