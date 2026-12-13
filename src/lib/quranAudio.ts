/** Recitation kept on the device: a reload or an app update does not throw it away. */
const AUDIO_CACHE = 'deen-audio-v1';
const KEEP = 150;

const cache = new Map<string, string>();
/** Ayat that belong to a downloaded surah are never pruned to make room. */
export const keepUrls = new Set<string>();

export function audioUrl(folder: string, surah: number, ayah: number) {
    const pad = (value: number) => String(value).padStart(3, '0');
    return `https://everyayah.com/data/${folder}/${pad(surah)}${pad(ayah)}.mp3`;
}

/** The ayah's recitation as a local blob URL, fetched once per reciter and ayah. */
async function storedAyah(url: string): Promise<Blob | null> {
    if (typeof caches === 'undefined') return null;
    try {
        const store = await caches.open(AUDIO_CACHE);
        const hit = await store.match(url);
        return hit ? await hit.blob() : null;
    } catch {
        return null;
    }
}

async function storeAyah(url: string, blob: Blob) {
    if (typeof caches === 'undefined') return;
    try {
        const store = await caches.open(AUDIO_CACHE);
        await store.put(url, new Response(blob, { headers: { 'content-type': 'audio/mpeg' } }));
        const keys = await store.keys();
        const spare = keys.filter((key) => !keepUrls.has(key.url));
        for (const key of spare.slice(0, Math.max(0, spare.length - KEEP))) await store.delete(key);
    } catch {
        /* storage full or blocked: the ayah still plays this time */
    }
}

export async function loadAyah(folder: string, surah: number, ayah: number) {
    const key = `${folder}:${surah}:${ayah}`;
    const ready = cache.get(key);
    if (ready) return ready;
    const url = audioUrl(folder, surah, ayah);
    let blob = await storedAyah(url);
    if (!blob) {
        const response = await fetch(url);
        if (!response.ok) throw new Error('audio');
        blob = await response.blob();
        void storeAyah(url, blob);
    }
    const objectUrl = URL.createObjectURL(blob);
    cache.set(key, objectUrl);
    while (cache.size > 8) {
        const oldest = cache.keys().next().value as string | undefined;
        if (oldest === undefined || oldest === key) break;
        const stale = cache.get(oldest);
        cache.delete(oldest);
        if (stale) URL.revokeObjectURL(stale);
    }
    return objectUrl;
}

const BITRATE_KEY = 'deen.audioBitrate.v1';
const timesKey = (folder: string, surah: number) => `deen.surahTimes.v1:${folder}:${surah}`;

/** The bitrate these files were encoded at, learned from a real duration once one is known. */
export function folderBitrate(folder: string): number {
    try {
        const stored = JSON.parse(localStorage.getItem(BITRATE_KEY) ?? '{}') as Record<string, number>;
        if (stored[folder]) return stored[folder];
    } catch {
        /* ignore a broken cache */
    }
    const named = folder.match(/(\d+)\s*kbps/i);
    return named ? Number(named[1]) * 1000 : 128000;
}

export function rememberBitrate(folder: string, bitrate: number) {
    try {
        const stored = JSON.parse(localStorage.getItem(BITRATE_KEY) ?? '{}') as Record<string, number>;
        stored[folder] = bitrate;
        localStorage.setItem(BITRATE_KEY, JSON.stringify(stored));
    } catch {
        /* storage blocked: the estimate still holds for this session */
    }
}

export function readSurahTimes(folder: string, surah: number, count: number): number[] | null {
    try {
        const raw = localStorage.getItem(timesKey(folder, surah));
        if (!raw) return null;
        const parsed = JSON.parse(raw) as number[];
        if (!Array.isArray(parsed) || parsed.length !== count) return null;
        return parsed.map((value) => (Number.isFinite(value) && value > 0 ? value : 0));
    } catch {
        return null;
    }
}

export function writeSurahTimes(folder: string, surah: number, times: number[]) {
    try {
        localStorage.setItem(timesKey(folder, surah), JSON.stringify(times));
    } catch {
        /* storage full: the bar still works for this session */
    }
}
