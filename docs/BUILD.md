# Build and deploy

The live site is this repository's `main` branch served by GitHub Pages:
https://hazem-instinct.github.io/deen-islami/

There is no server and no backend. `index.html` loads `main.js` and `main.css`, which are
built from `src/`. The same commit that holds the source also holds the built files, so
the repository always rebuilds the live site.

## Requirements

- Node 18 or newer, npm.
- Nothing else. No global CLI tools, no database, no keys.

## Build

```bash
npm ci          # or: npm install
npm run build   # writes main.js and main.css
```

`npm run build` runs three steps:

| Step | Command | Output |
| --- | --- | --- |
| JS | `esbuild src/main.tsx --bundle --splitting --format=esm --minify --target=es2019 --outdir=. --entry-names=main --chunk-names=chunk-[hash] --metafile=meta.json` | `main.js` plus the `chunk-*.js` files it imports |
| Shell manifest | `node scripts/shell-manifest.mjs` | `chunks.json` — the entry chunks, read by the service worker |
| CSS | `esbuild src/style.css --minify --outfile=main.css` | `main.css` |

The three steps are also available separately as `npm run build:js`, `npm run shell-manifest`
and `npm run build:css`.

The bundle is split on purpose: the home screen does not carry the Quran text, the tajweed
markup or the mushaf, so a first load is about 120 KB instead of 600 KB. Screens the person
has not opened are dynamic imports; they cache themselves the moment they are opened. That
is why the built files are `main.js` **plus** a set of `chunk-*.js` files, and why
`chunks.json` has to be committed with them: without it the service worker cannot precache
the entry's own chunks and an offline start comes up blank.

## Files that are served as-is (not built)

- `index.html` — the app shell. It holds the `@font-face` for `mushaf.woff2`; keep that
  rule there. esbuild cannot resolve the font URL from `src/style.css`, so a font-face
  moved into the stylesheet breaks the build.
- `sw.js` — the offline service worker. It caches the app shell. Bump `CACHE`
  (`deen-islami-vN`) whenever you ship new built files, otherwise installed copies keep
  serving the old `main.js` from the cache.
- `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`,
  `apple-touch-icon.png` — install metadata.
- `mushaf.woff2` — the Quran typeface subset (see `SOURCES.md`).
- `tajweed.json` — the tajweed markup for the mushaf reader (see `SOURCES.md`).

## Deploy

1. `npm run build`
2. Commit `main.js`, `main.css`, `chunks.json`, `meta.json`, every `chunk-*.js` the build
   wrote or removed, and any changed source. `git status` after a build on a clean tree
   must show only the files you meant to change.
3. Push to `main`.

GitHub Pages publishes `main` at the URL above, usually within a couple of minutes.
To confirm the deploy landed, fetch `main.js` with a cache-busting query and check its
byte size matches the file you built:

```bash
curl -s -o /dev/null -w '%{size_download}\n' "https://hazem-instinct.github.io/deen-islami/main.js?cb=$RANDOM"
```

## Source map

```
index.html          app shell, font-face, mount point
src/main.tsx        entry: mounts the app
src/App.tsx         shell, hash router, bottom navigation
src/screens/        one file per screen (Home, Prayer, Qibla, Tasbih, Adhkar, Duas,
                    Khatma, Mushaf, Memorise, Quiz)
src/components/     shared UI pieces
src/lib/prayer.ts   prayer time astronomy and the next-prayer countdown
src/lib/settings.tsx  stored settings (city, method, asr, time zone)
src/lib/qibla.ts    qibla bearing
src/lib/quranAudio.ts  recitation audio loader
src/lib/format.ts   Arabic text and number formatting
src/lib/store.ts    tasbih and khatma progress
src/data/           Quran text, page breaks, cities, reciters, adhkar, duas, quiz
src/style.css       all styles (built to main.css)
```

## How prayer times are worked out

`src/lib/prayer.ts` computes the times on the device with the standard solar equations
(declination, equation of time, twilight angles per calculation method). No network call
is made. Times are computed for the selected city's coordinates **and shown in that
city's own time zone**: each city in `src/data/cities.ts` carries an IANA zone, and
`prayerHours` / `nextPrayer` take it as an argument. When the position comes from the
device itself (`cityId: 'current'`), the device zone is used. The countdown and the
progress bar work from absolute instants, so they stay correct in any zone.

## Release check (run it before saying an update is live)

A deploy is not done when the commit lands. GitHub Pages publishes file by file, so a
publish can leave an empty copy of one file in place while the rest look fine, and the
app then opens to a blank screen. That happened twice on 13 December 2026, once with
`index.html`/`main.css` and once with `main.js`/`sw.js`.

So every deploy ends with this, and nothing is announced until it passes:

```bash
npm ci && npm run build
npm run check:geomag
# ...push the built files, sw.js and index.html...
npm run release-check
```

`npm run check:geomag` checks the on-device magnetic model in `src/lib/geomag.js` against
NOAA's published WMM2025 test values before anything is pushed.

`npm run release-check` (or `node scripts/release-check.mjs --url <site> --dir <build dir>`)
does two passes:

1. **Files.** Fetches the site root, then every local asset the published HTML references
   plus `sw.js`, each with a cache-busting query. Every one must return HTTP 200, must not
   be empty, and must be byte-identical (SHA-256) to the file just built locally. It also
   refuses a build where `sw.js` and `APP_VERSION` disagree.
2. **A real browser.** Loads the home screen in Chrome at an Android phone size with a
   fresh profile, checks the app shell rendered and the footer shows the build being
   deployed, reloads with the service worker already active and checks it again, then
   opens the mushaf reader and checks the page actually drew. Page errors fail the run.

Any failure exits non-zero with the reason. Fix the site, redeploy, run it again.

Chrome is found from `CHROME_PATH` or the usual install paths; `puppeteer-core` is a dev
dependency and does not download a browser.
