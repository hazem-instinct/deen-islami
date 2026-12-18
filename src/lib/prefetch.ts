/** Keeps what he asked to have offline on the device: the tafsir of every surah and the
 *  mushaf's tajweed file are fetched once, in the background, when the app is idle and online.
 *  Nothing here blocks a screen; a failure just means it tries again next open. */
const FLAG = 'deen.prefetch.tafsir.v1';
const CACHE = 'deen-tafsir-ibnkathir-v1';
const MUYASSAR_FLAG = 'deen.prefetch.muyassar.v1';

const pad = (n: number) => String(n).padStart(3, '0');

export function prefetchTafsir() {
    if (typeof caches === 'undefined' || typeof fetch === 'undefined') return;
    try {
        if (window.localStorage.getItem(FLAG) === 'true') return;
    } catch {
        return;
    }
    const connection = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    if (connection?.saveData) return;

    const run = async () => {
        try {
            const cache = await caches.open(CACHE);
            for (let surah = 1; surah <= 114; surah += 1) {
                const url = `./assets/tafsir/ibnkathir/${pad(surah)}.json`;
                const hit = await cache.match(url);
                if (hit) continue;
                const response = await fetch(url);
                if (!response.ok) return;
                await cache.put(url, response.clone());
            }
            window.localStorage.setItem(FLAG, 'true');
        } catch {
            /* offline or interrupted: the next open carries on */
        }
    };

    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
    window.setTimeout(() => {
        if (idle) idle(() => void run(), { timeout: 8000 });
        else void run();
    }, 4000);
}

/** التفسير الميسر كامل (٦٢٣٦ آية) في طلب واحد، بيتحفظ على الجهاز عشان تفسير الآية جوه
 *  المصحف يقرا من غير نت. نفس المصدر اللي التطبيق بيستخدمه لآية واحدة. */
export function prefetchMuyassar() {
    if (typeof caches === 'undefined' || typeof fetch === 'undefined') return;
    try {
        if (window.localStorage.getItem(MUYASSAR_FLAG) === 'true') return;
    } catch {
        return;
    }
    const run = async () => {
        try {
            const cache = await caches.open('deen-muyassar-v1');
            const url = 'https://api.alquran.cloud/v1/quran/ar.muyassar';
            if (await cache.match(url)) {
                window.localStorage.setItem(MUYASSAR_FLAG, 'true');
                return;
            }
            const response = await fetch(url);
            if (!response.ok) return;
            await cache.put(url, response.clone());
            window.localStorage.setItem(MUYASSAR_FLAG, 'true');
        } catch {
            /* offline: the next open tries again */
        }
    };
    window.setTimeout(() => void run(), 6000);
}
