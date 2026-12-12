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

`npm run build` is two esbuild calls:

| Step | Command | Output |
| --- | --- | --- |
| JS | `esbuild src/main.tsx --bundle --minify --format=iife --target=es2019 --define:process.env.NODE_ENV='"production"' --outfile=main.js` | `main.js` |
| CSS | `esbuild src/style.css --minify --outfile=main.css` | `main.css` |

Both commands are also available separately as `npm run build:js` and `npm run build:css`.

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
2. Commit `main.js`, `main.css` and any changed source.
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
