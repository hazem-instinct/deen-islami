/** Recitation kept on the device: a reload or an app update does not throw it away. */
const AUDIO_CACHE = 'deen-audio-v1';
const KEEP = 150;

const cache = new Map<string, string>();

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
        for (const key of keys.slice(0, Math.max(0, keys.length - KEEP))) await store.delete(key);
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
    return objectUrl;
}
