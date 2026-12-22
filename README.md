# Abhishek and Mansi

Wedding invitation site. Haldi on Wednesday 30 December 2026, 4 to 6 PM, and
the wedding on Thursday 31 December 2026, 12:35 PM, both at Sanjog Lawns and
Banquet, Ahilyanagar.

## Editing the site

Most of what a guest reads lives in `content.js`. Open that file, change the
text, save, push.

Nine of those strings are deliberately written a second time in `index.html`:
seven inside the hero card (the names, the conjunction, the occasion, the
date, the time and the venue, so the invitation still shows something if the
script never loads) and the page title plus description (so the WhatsApp
preview shows the right words). Seven more are written a third time in
`images/og-preview.html`, the source of the link preview card.

If you change one of those in `content.js`, change the matching text in
`index.html` and `images/og-preview.html` too, then run `npm test` before you
push. That is what catches a mismatch: Netlify runs no build step and no tests
on deploy, so a forgotten second copy would otherwise go live with no warning.

Each string has two versions:

    "hero.groom": { mr: "अभिषेक", en: "Abhishek" }

`mr` is Marathi, `en` is English. Both must be filled in or the tests fail. A
test also fails on any value left as a `TODO: ` placeholder, so the site
cannot ship half finished.

## Two things that look wrong and are not

**The countdown shows Latin numerals in Marathi.** "31" and "17" sit beside
the Devanagari date "शनिवार, २४ ऑक्टोबर २०२६". The family chose that mix.
Leave it.

**The invitation is fully readable before any script runs.** The hero card
carries its own Marathi text and `assets/app.js` only overwrites it. The
painting on the cover is an ordinary image. Where the phone can, `assets/ink.js`
opens on blank paper and reveals it through moving ink; with no JavaScript, no
WebGL2, a slow phone or `prefers-reduced-motion: reduce`, the finished painting
is simply there.

## Sharing and search

Live at https://abhishek-and-mansi.netlify.app

Nothing is left to do before sharing the link. `content.js` holds `siteUrl`,
and every absolute URL on the page is built from it: `og:image`,
`twitter:image`, `og:url`, the canonical link and the schema.org `Event`. A
test pins all of them, so moving to a custom domain is a one line edit there.

The page is marked `index, follow` and carries a schema.org `Event` with the
date, the venue and its coordinates. That is what a search engine reads; the
Open Graph tags, in Marathi, are what WhatsApp reads.

## Running it locally

    python3 -m http.server 8000

Then open http://localhost:8000

## Tests

    npm test

No dependencies to install. Requires Node 20 or later.

## Deploying

Netlify is connected to this repository. Pushing to `main` publishes the
site. There is no build step and no environment variables to set.

## Structure

| File | Purpose |
|---|---|
| `content.js` | All copy, names, time, address, map link |
| `index.html` | Page structure, plus 9 strings duplicated from `content.js` |
| `assets/style.css` | Palette and layout |
| `assets/i18n.js` | Language resolution and storage |
| `assets/countdown.js` | Countdown arithmetic |
| `assets/ink.js` | The ink on the cover and around the map button |
| `assets/app.js` | Wires the above to the page |
| `images/og-preview.html` | Source of the WhatsApp preview card |
