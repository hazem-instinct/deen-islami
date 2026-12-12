# دينك اسلامي

A small Arabic (RTL) Islamic web app: prayer times and qibla, tasbih, morning and evening
adhkar, duas, a khatma tracker, a Quran quiz, memorisation with recitation playback, and a
604-page mushaf reader with tajweed colouring.

Live: https://hazem-instinct.github.io/deen-islami/

It is a static site. `index.html` loads `main.js` and `main.css`, both built from `src/`.
No server, no accounts, no network calls for scripture: the Quran text, the page breaks
and the tajweed markup ship with the app. Recitation audio streams from everyayah.com
when you press play, and prayer times are computed on the device from astronomy.

## Work on it

```bash
npm ci
npm run build     # rebuilds main.js and main.css from src/
```

Then commit `main.js` and `main.css` with your source change and push to `main`.
`docs/BUILD.md` has the details (including the service-worker cache bump that stops
installed copies from serving an old build), and `docs/SOURCES.md` lists where the Quran
text, page breaks, tajweed markup, recitations and fonts come from.

## Layout

```
index.html   app shell (holds the mushaf font-face)
src/         the app: screens, shared UI, prayer/qibla maths, data
main.js      built bundle
main.css     built styles
sw.js        offline cache
docs/        build and source notes
```
