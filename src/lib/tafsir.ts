/** التفسير الميسر for a single ayah, cached on the device after the first fetch. */

export type TafsirResult = { text: string; span: string };

const STORE_KEY = 'deen.tafsir.v1';
const LIMIT = 400;

/** The whole الميسر edition, fetched once and kept on the device so the in-place tafsir
 *  reads with no internet. Same source the app already uses for a single ayah. */
export const MUYASSAR_URL = 'https://api.alquran.cloud/v1/quran/ar.muyassar';
export const MUYASSAR_CACHE = 'deen-muyassar-v1';

type MuyassarFile = { data?: { surahs?: { number: number; ayahs: { numberInSurah: number; text?: string }[] }[] } };

export async function readWholeMuyassar(s: number, a: number): Promise<TafsirResult | null> {
    if (typeof caches === 'undefined') return null;
    try {
        const cache = await caches.open(MUYASSAR_CACHE);
        let hit = await cache.match(MUYASSAR_URL);
        if (!hit) {
            /* the copy that ships with the app: an install that carries the bundle reads the
               tafsir of any ayah with no connection at all */
            try {
                const response = await fetch('./assets/tafsir/muyassar.json');
                if (!response.ok) return null;
                await cache.put(MUYASSAR_URL, response.clone());
                hit = await cache.match(MUYASSAR_URL);
            } catch {
                return null;
            }
        }
        if (!hit) return null;
        const data = (await hit.json()) as MuyassarFile;
        const surah = data.data?.surahs?.find((item) => item.number === s);
        const ayah = surah?.ayahs.find((item) => item.numberInSurah === a);
        const text = plain(String(ayah?.text ?? ''));
        if (text.length < 10) return null;
        return { text, span: `${a}` };
    } catch {
        return null;
    }
}

export async function muyassarReady(): Promise<boolean> {
    if (typeof caches === 'undefined') return false;
    try {
        const cache = await caches.open(MUYASSAR_CACHE);
        return Boolean(await cache.match(MUYASSAR_URL));
    } catch {
        return false;
    }
}

type Cache = Record<string, TafsirResult>;

function readCache(): Cache {
    try {
        const raw = localStorage.getItem(STORE_KEY);
        return raw ? (JSON.parse(raw) as Cache) : {};
    } catch {
        return {};
    }
}

function writeCache(cache: Cache) {
    try {
        const keys = Object.keys(cache);
        if (keys.length > LIMIT) keys.slice(0, keys.length - LIMIT).forEach((key) => delete cache[key]);
        localStorage.setItem(STORE_KEY, JSON.stringify(cache));
    } catch {
        /* storage full or blocked: the text still shows this time */
    }
}

const plain = (html: string) =>
    html
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

/** Quran.com's tafsir 16 is التفسير الميسر; its `verses` map names the ayat the passage covers. */
async function fromQuranCom(s: number, a: number): Promise<TafsirResult> {
    const response = await fetch(`https://api.quran.com/api/v4/tafsirs/16/by_ayah/${s}:${a}`);
    if (!response.ok) throw new Error('quran.com');
    const data = (await response.json()) as { tafsir?: { text?: string; verses?: Record<string, unknown> } };
    const keys = Object.keys(data.tafsir?.verses ?? {});
    if (!keys.includes(`${s}:${a}`)) throw new Error('mapping');
    const text = plain(String(data.tafsir?.text ?? ''));
    if (text.length < 10) throw new Error('empty');
    const last = keys[keys.length - 1].split(':')[1];
    return { text, span: keys.length > 1 ? `${a}-${last}` : `${a}` };
}

async function fromAlQuranCloud(s: number, a: number): Promise<TafsirResult> {
    const response = await fetch(`https://api.alquran.cloud/v1/ayah/${s}:${a}/ar.muyassar`);
    if (!response.ok) throw new Error('alquran.cloud');
    const data = (await response.json()) as { data?: { text?: string } };
    const text = plain(String(data.data?.text ?? ''));
    if (text.length < 10) throw new Error('empty');
    return { text, span: `${a}` };
}

export async function loadTafsir(s: number, a: number): Promise<TafsirResult> {
    const key = `${s}:${a}`;
    const cache = readCache();
    const ready = cache[key];
    if (!ready) {
        // the whole edition on the device answers first, with no request at all
        const whole = await readWholeMuyassar(s, a);
        if (whole) return whole;
    }
    if (ready) return ready;
    let result: TafsirResult | null = null;
    try {
        result = await fromQuranCom(s, a);
    } catch {
        result = null;
    }
    if (!result) {
        try {
            result = await fromAlQuranCloud(s, a);
        } catch {
            result = null;
        }
    }
    if (!result) throw new Error('tafsir');
    cache[key] = result;
    writeCache(cache);
    return result;
}
