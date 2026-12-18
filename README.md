# AsoTaas-Web

**[مشاهده و تست سایت آس و تاس](https://dezhcode.github.io/AsoTaas-Web/)** · [فهرست بازی‌ها](https://dezhcode.github.io/AsoTaas-Web/games.html)

Persian (RTL) landing site for the AsoTaas online game club. The site is static HTML, CSS and plain JavaScript. It has no package dependencies or build step.

## GitHub Pages

The live site is served from the root of the `gh-pages` branch with `.nojekyll`. To publish a new version, merge the tested website changes from `main` into `gh-pages` and check the [Pages deployment](https://github.com/dezhcode/AsoTaas-Web/actions).

## Run locally

From the repository root, run `python3 -m http.server 8000` and open [the home page](http://localhost:8000). Use an HTTP server so browsers can load the shared SVG icons.

## Pages

- [Home](index.html) introduces the club, the games and play modes.
- [Games](games.html) includes search, category filters and a random pick from the matching games. Each game has a standalone page in [games/](games/).
- [Guide](guide.html), [FAQ](faq.html) and [Download](download.html) cover onboarding, inviting friends and getting the Android app.

The HTML contains the page content and links. Styles live in [site.css](assets/css/site.css) and interactions in [site.js](assets/js/site.js). Game rules remain readable when JavaScript is disabled. Serve the root and its subdirectories together. All internal links are relative.

## Service links

Login, accounts and gameplay run on the club server. The landing page never collects credentials. The original paths under `/gameclub-preview/game.php/` use `https://asotaasgo.com` as the external origin so links also work from a separate static host. If the web gateway runs elsewhere, replace that URL prefix in the HTML pages and verify the login and eight lobby routes on the target host. The full rulebook uses `/obour/gc/help.html`. The Android link points to the Myket package `dezhcode.AsoTas.app`.

## Assets

Tasi and the app icon are AsoTaas brand assets. The game illustrations are locally rendered WebP files. The Ludo board comes from the previous landing page.

### Typefaces

The site uses the GameClub webfonts. Rokh Black (900) is used for the wordmark, main headings and game names. Rokh ExtraBold (800) is used for subheadings. Peyda (400, 600, 700 and 800) is used for body text, controls and labels. The fonts are served locally in WOFF2 format.

Rokh © 2022 Kamyab Jafari. Peyda © 2019 FontIran. These fonts retain their original copyright and [FontIran licensing terms](https://fontiran.com/licenses).
