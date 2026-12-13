/** التفسير الميسر for a single ayah, cached on the device after the first fetch. */

export type TafsirResult = { text: string; span: string };

const STORE_KEY = 'deen.tafsir.v1';
const LIMIT = 400;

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
