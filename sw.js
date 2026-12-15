const VERSION = 'v54';
const CACHE = `deen-islami-${VERSION}`;
// Kept across updates: what he has already listened to and read stays on the device.
const KEEP = ['deen-audio-'];
// tajweed.json is 1.7 MB and only the mushaf needs it: it is cached when he opens the reader,
// not while the app is starting.
const SHELL = ['./', './index.html', './main.js', './main.css', './mushaf.woff2', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
// The app itself: always ask the network first so a new build lands without a manual reopen.
const FRESH = ['main.js', 'main.css'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            // chunks.json lists the entry's own chunks, written by the build, so an offline
            // start has everything the first screen needs
            .then((cache) =>
                cache
                    .addAll(SHELL)
                    .catch(() => undefined)
                    .then(() =>
                        fetch('./chunks.json', { cache: 'no-cache' })
                            .then((response) => (response.ok ? response.json() : []))
                            .then((list) => (Array.isArray(list) && list.length ? cache.addAll(list).catch(() => undefined) : undefined))
                            .catch(() => undefined),
                    ),
            )
            .then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE && !KEEP.some((prefix) => key.startsWith(prefix)))
                        .filter((key) => key.startsWith('deen-'))
                        .map((key) => caches.delete(key)),
                ),
            )
            .then(() => self.clients.claim()),
    );
});

self.addEventListener('message', (event) => {
    const data = event.data || {};
    if (data.type === 'SKIP_WAITING') void self.skipWaiting();
    if (data.type === 'VERSION' && event.source) {
        event.source.postMessage({ type: 'VERSION', version: VERSION, cache: CACHE });
    }
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;
    const url = new URL(request.url);
    // Recitation audio is not cached here: it lives in the page's own store.
    if (url.origin !== self.location.origin) return;

    const fresh = request.mode === 'navigate' || FRESH.some((name) => url.pathname.endsWith(name));

    if (fresh) {
        event.respondWith(
            // no-cache revalidates with the server: an unchanged file costs a 304, a new one arrives at once
            fetch(request, { cache: 'no-cache' })
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        const key = request.mode === 'navigate' ? './index.html' : request;
                        caches.open(CACHE).then((cache) => cache.put(key, copy)).catch(() => undefined);
                    }
                    return response;
                })
                .catch(() =>
                    caches.match(request).then((hit) => hit || caches.match('./index.html').then((page) => page || caches.match('./'))),
                ),
        );
        return;
    }

    // the rest of the shell: serve at once, refresh behind the scenes
    event.respondWith(
        caches.match(request).then((hit) => {
            const network = fetch(request)
                .then((response) => {
                    if (response && response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
                    }
                    return response;
                })
                .catch(() => hit);
            return hit || network;
        }),
    );
});
