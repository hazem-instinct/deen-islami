const VERSION = 'v214';
const CACHE = `nasayem-${VERSION}`;
// Kept across updates: what he has already listened to and read stays on the device.
const KEEP = ['deen-audio-'];
// tajweed.json is 1.7 MB and only the mushaf needs it: it is cached when he opens the reader,
// not while the app is starting.
// index.html asks for main.js?v=<version>, so the versioned URLs are what has to be here: a plain
// 'main.js' entry never matches that request, and the fallback then handed HTML to a module.
const SHELL = ['./', './index.html', `./main.js?v=${VERSION}`, `./main.css?v=${VERSION}`, './main.js', './main.css', './mushaf.woff2', './manifest.webmanifest', './icon-192.png', './icon-512.png',
    // these two make the adhan and the mushaf work offline from the very first launch
    './assets/adhan/adhan-azeez.mp3', './tajweed.json'];
// The app itself: always ask the network first so a new build lands without a manual reopen.
const FRESH = ['main.js', 'main.css'];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE)
            // chunks.json lists the entry's own chunks, written by the build, so an offline
            // start has everything the first screen needs
            .then((cache) =>
                Promise.all(SHELL.map((file) => cache.add(file).catch(() => undefined)))
                    .then(() =>
                        fetch('./chunks.json', { cache: 'no-cache' })
                            .then((response) => (response.ok ? response.json() : []))
                            .then((list) => (Array.isArray(list) && list.length ? cache.addAll(list).catch(() => undefined) : undefined))
                            .catch(() => undefined),
                    )
                    // every screen's own chunk too: a tab opened on a dead connection then still
                    // has its code, instead of showing an empty page under the header
                    .then(() =>
                        fetch('./chunks-lazy.json', { cache: 'no-cache' })
                            .then((response) => (response.ok ? response.json() : []))
                            .then((list) => (Array.isArray(list) && list.length ? cache.addAll(list).catch(() => undefined) : undefined))
                            .catch(() => undefined),
                    ),
            )
            .then(() => self.skipWaiting()),
    );
});

/** Fetches every lazily loaded screen right after the app is up, so the mushaf and the other
 *  screens work with no internet even if he never opened them while connected. */
function warmLazyChunks() {
    fetch('./chunks-lazy.json', { cache: 'no-cache' })
        .then((response) => (response.ok ? response.json() : []))
        .then((list) => {
            if (!Array.isArray(list) || !list.length) return;
            return caches.open(CACHE).then((cache) =>
                Promise.all(
                    list.map((file) =>
                        cache.match(file, { ignoreSearch: true }).then((hit) => (hit ? undefined : cache.add(file).catch(() => undefined))),
                    ),
                ),
            );
        })
        .catch(() => undefined);
}

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((key) => key !== CACHE && !KEEP.some((prefix) => key.startsWith(prefix)))
                        .map((key) => caches.delete(key)),
                ),
            )
            .then(() => self.clients.claim())
            .then(() => {
                // a short delay keeps the first paint free of the extra fetches
                setTimeout(warmLazyChunks, 4000);
            }),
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
    // Neither is the narration that ships with the app. A media request that arrives as a range
    // must reach the network as it is: caching a 206 would leave the player with half a file.
    if (url.pathname.endsWith('.mp3')) {
        // the bundled adhan is precached; anything else (recitations, narration) streams
        if (url.pathname.indexOf('/assets/adhan/') === -1) return;
        event.respondWith(
            caches.match(request, { ignoreSearch: true }).then((hit) => hit || fetch(request).catch(() => Response.error())),
        );
        return;
    }
    if (request.headers.has('range')) return;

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
                    // ignoreSearch: the shell is cached under this build's ?v=, and a request for
                    // another build's ?v= must still find it rather than fall through to HTML.
                    caches.match(request, { ignoreSearch: true }).then((hit) => {
                        if (hit) return hit;
                        // Only a page may fall back to the page. Handing index.html to a module
                        // request is what turned a failed fetch into a blank screen.
                        if (request.mode !== 'navigate') return Response.error();
                        return caches
                            .match('./index.html')
                            .then((page) => page || caches.match('./'))
                            .then((page) => page || offlinePage());
                    }),
                ),
        );
        return;
    }

    // the rest of the shell: serve at once, refresh behind the scenes
    event.respondWith(
        caches.match(request, { ignoreSearch: true }).then((hit) => {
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

/* Shown when there is nothing cached to open: better a sentence than a white screen. */
function offlinePage() {
    const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#2f6b5e">
<title>نسائم</title></head>
<body style="margin:0;font-family:system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;background:#f4f7f5;color:#22302c;padding:30px 22px">
<h1 style="font-size:21px;margin:0 0 12px">مفيش نت ومفيش نسخة محفوظة</h1>
<p style="font-size:15px;line-height:1.9;color:#4a5a55;margin:0 0 20px">افتح التطبيق مرة واحدة والنت شغال، وبعد كده هيفتح من غير نت.</p>
<button onclick="location.reload()" style="width:100%;padding:13px;border:0;border-radius:999px;background:#2f6b5e;color:#fff;font-size:15px;font-weight:600">جرّب تاني</button>
</body></html>`;
    return new Response(html, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
