/** The hadith collections: downloaded once per collection, then read with no connection.
 *
 * The corpus is hadith-api (github.com/fawazahmed0/hadith-api), Arabic editions, released into
 * the public domain under The Unlicense; the Arabic text there comes from sunnah.com. Nothing of
 * it ships inside the app: a collection is fetched the first time it is opened and kept in Cache
 * Storage, so the app stays small and a collection he never opens costs nothing.
 */

export type Collection = {
    id: string;
    name: string;
    count: number;
    mb: string;
    graded: boolean;
    sizeLabel?: string;
    /** a book that ships with the app instead of coming from the hadith-api CDN */
    file?: string;
    /** the credit line a book from another source must show */
    credit?: string;
    /** what one numbered item is called on screen: a hadith, or a passage of prose */
    unit?: string;
};

export const COLLECTIONS: Collection[] = [
    { id: 'bukhari', name: 'صحيح البخاري', count: 7580, mb: '٨٫٥', graded: false },
    { id: 'muslim', name: 'صحيح مسلم', count: 7360, mb: '٧٫٥', graded: false },
    { id: 'abudawud', name: 'سنن أبي داود', count: 5272, mb: '٦٫١', graded: true },
    { id: 'tirmidhi', name: 'جامع الترمذي', count: 3924, mb: '٦٫١', graded: true },
    { id: 'nasai', name: 'سنن النسائي', count: 5679, mb: '٥٫٩', graded: true },
    { id: 'ibnmajah', name: 'سنن ابن ماجه', count: 4338, mb: '٤٫٥', graded: true },
    { id: 'malik', name: 'موطأ مالك', count: 1829, mb: '١٫٨', graded: true },
];

/* The counts are what a reader can actually open: the editions carry numbering gaps that sunnah.com
   leaves without text (٩ in البخاري, ٢٠٣ in مسلم, ...), and an entry with no text is not a hadith
   the app can show, so it is dropped at download. The size is what the collection takes on the
   phone, measured off the stored body. */
/** Everything in one download, because search has to reach the whole corpus, not one book. */
export const TOTAL_COUNT = COLLECTIONS.reduce((sum, item) => sum + item.count, 0);
export const TOTAL_MB = '٤٠';

/** Books that are not one of the seven collections but open in the same reader: downloaded once,
 *  kept on the phone, read and searched with no connection. Same source, same licence. */
export const TEXTS: Collection[] = [
    { id: 'nawawi', name: 'الأربعون النووية', count: 42, mb: '٠', graded: false, sizeLabel: '٤٠ ك.ب' },
    { id: 'qudsi', name: 'الأحاديث القدسية', count: 40, mb: '٠', graded: false, sizeLabel: '٥٠ ك.ب' },
    {
        id: 'tahawiyya',
        name: 'العقيدة الطحاوية',
        count: 89,
        mb: '٢٤ ك.ب',
        graded: false,
        sizeLabel: '٢٤ ك.ب',
        file: 'assets/books/tahawiyya.json',
        unit: 'مقطع',
        credit: 'العقيدة الطحاوية، أبو جعفر الطحاوي. المصدر: ويكي مصدر (ar.wikisource.org)، رخصة CC BY-SA 4.0.',
    },
    {
        id: 'wasitiyya',
        name: 'العقيدة الواسطية',
        count: 104,
        mb: '٥٥ ك.ب',
        graded: false,
        sizeLabel: '٥٥ ك.ب',
        file: 'assets/books/wasitiyya.json',
        unit: 'مقطع',
        credit: 'العقيدة الواسطية، شيخ الإسلام ابن تيمية. المصدر: ويكي مصدر (ar.wikisource.org)، رخصة CC BY-SA 4.0.',
    },
    {
        id: 'riyad',
        name: 'رياض الصالحين',
        count: 1895,
        mb: '١٫٢',
        graded: false,
        file: 'assets/books/riyad.json',
        credit: 'رياض الصالحين، يحيى بن شرف النووي. المصدر: ويكي مصدر (ar.wikisource.org)، رخصة CC BY-SA 4.0.',
    },
];

export const NUMBER_NOTE = 'الأرقام على ترقيم sunnah.com، وفيه أرقام محجوزة بلا نص في المصدر فمش ظاهرة.';
export const SOURCE_NOTE = 'الأحاديث من hadith-api بترخيص الملكية العامة (Unlicense)، والنص العربي مصدره sunnah.com.';
export const SAHIHAYN_NOTE = 'من الصحيحين';

export type Grade = { name: string; grade: string };
export type Hadith = { n: number; text: string; grades: Grade[]; /** the chapter this hadith sits in, when the book has chapters */ s?: string };
type Meta = { count: number; at: number };

const CACHE = 'deen-hadith-v1';
/* A normal https key for the stored copy: Cache Storage only accepts http(s) request URLs. */
const key = (id: string) => new Request(`https://nasayem.local/hadith/${id}.json`);
const KEY = 'deen.hadith.v1';

const primary = (id: string) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${id}.min.json`;
const spare = (id: string) => `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ara-${id}.min.json`;

export function collectionById(id: string): Collection | undefined {
    return COLLECTIONS.find((item) => item.id === id) ?? TEXTS.find((item) => item.id === id);
}

/** Everything the reader can open, the seven collections and the single books. */
export const READABLE: Collection[] = [...COLLECTIONS, ...TEXTS];

/** Which collections are on this device right now. */
export function storedMap(): Record<string, Meta> {
    try {
        const raw = localStorage.getItem(KEY);
        const parsed = raw ? (JSON.parse(raw) as Record<string, Meta>) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function writeMap(map: Record<string, Meta>) {
    try {
        localStorage.setItem(KEY, JSON.stringify(map));
    } catch {
        /* the cache itself still holds the collection */
    }
}

const slim = (raw: unknown): Hadith[] => {
    const box = raw as { hadiths?: unknown } | null;
    const list = box && Array.isArray(box.hadiths) ? box.hadiths : [];
    const out: Hadith[] = [];
    for (const item of list) {
        const row = item as { hadithnumber?: unknown; n?: unknown; text?: unknown; grades?: unknown; s?: unknown };
        const raw = row.hadithnumber !== undefined ? row.hadithnumber : row.n;
        const n = typeof raw === 'number' ? raw : Number(raw);
        const text = typeof row.text === 'string' ? row.text.trim() : '';
        if (!Number.isFinite(n) || !text) continue;
        const grades = Array.isArray(row.grades)
            ? row.grades
                  .map((grade) => {
                      const g = grade as { name?: unknown; grade?: unknown };
                      return { name: typeof g.name === 'string' ? g.name : '', grade: typeof g.grade === 'string' ? g.grade : '' };
                  })
                  .filter((g) => g.grade)
            : [];
        const section = typeof row.s === 'string' && row.s ? row.s : undefined;
        out.push(section ? { n, text, grades, s: section } : { n, text, grades });
    }
    return out;
};

/** Fetches one collection and keeps it on the device. Throws only when both sources fail. */
export async function download(id: string): Promise<Meta> {
    let lastError: unknown = null;
    const own = collectionById(id)?.file;
    const sources = own ? [new URL(own, document.baseURI).href] : [primary(id), spare(id)];
    for (const url of sources) {
        try {
            const response = await fetch(url, { cache: 'no-store' });
            if (!response.ok) throw new Error('status ' + response.status);
            const text = await response.text();
            const hadiths = slim(JSON.parse(text));
            if (!hadiths.length) throw new Error('empty');
            // Normalising once here, at download time, is what keeps a search instant: the query
            // then scans ready text instead of running the Arabic rules over 36,000 hadiths.
            // The normalised copy is rebuilt in memory on load instead of being stored: storing it
            // doubled what a collection takes on the phone, and load() already knows how to build it.
            const body = JSON.stringify({ hadiths });
            const cache = await caches.open(CACHE);
            await cache.put(key(id), new Response(body, { headers: { 'Content-Type': 'application/json' } }));
            const meta = { count: hadiths.length, at: Date.now() };
            const map = storedMap();
            map[id] = meta;
            writeMap(map);
            return meta;
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError instanceof Error ? lastError : new Error('download failed');
}

export type Progress = { done: number; total: number; current: string };

/** Downloads every collection, one after another, reporting progress as it goes. */
export async function downloadAll(onProgress?: (progress: Progress) => void): Promise<number> {
    let downloaded = 0;
    for (let index = 0; index < COLLECTIONS.length; index += 1) {
        const collection = COLLECTIONS[index];
        onProgress?.({ done: index, total: COLLECTIONS.length, current: collection.name });
        if (storedMap()[collection.id]) {
            downloaded += 1;
            continue;
        }
        await download(collection.id);
        await load(collection.id);
        downloaded += 1;
    }
    onProgress?.({ done: COLLECTIONS.length, total: COLLECTIONS.length, current: '' });
    return downloaded;
}

export async function removeAll(): Promise<void> {
    for (const collection of COLLECTIONS) await remove(collection.id);
}

/** Arabic matching: tashkeel, tatweel and the shapes of alef, ya, ta marbuta and hamza are all
 *  levelled, and the definite article is dropped, so «الصلاه» finds «الصَّلاة». */
export function normalise(text: string): string {
    return text
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
        .replace(/\u0649/g, '\u064A')
        .replace(/\u0629/g, '\u0647')
        .replace(/\u0624/g, '\u0648')
        .replace(/\u0626/g, '\u064A')
        .replace(/\u0621/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

const words = (query: string): string[] =>
    normalise(query)
        .split(' ')
        .map((word) => (word.length > 3 && word.startsWith('\u0627\u0644') ? word.slice(2) : word))
        .filter(Boolean);

export type Hit = { collection: Collection; hadith: Hadith; snippet: string };

/** Every hadith in every stored collection whose words all appear somewhere in the text. */
export async function search(query: string, limit = 200, onPartial?: (hits: Hit[]) => void): Promise<Hit[]> {
    const parts = words(query);
    if (!parts.length) return [];
    const stored = storedMap();
    const available = COLLECTIONS.filter((item) => stored[item.id]).length;
    const each = Math.max(8, Math.ceil(limit / Math.max(1, available)));
    const perCollection: Hit[][] = [];
    for (const collection of COLLECTIONS) {
        if (!stored[collection.id]) continue;
        const loaded = await load(collection.id);
        if (!loaded) continue;
        const { hadiths, norm } = loaded;
        const mine: Hit[] = [];
        for (let index = 0; index < hadiths.length && mine.length < each; index += 1) {
            const haystack = norm[index];
            if (!parts.every((part) => haystack.includes(part))) continue;
            const hadith = hadiths[index];
            const at = haystack.indexOf(parts[0]);
            const start = Math.max(0, at - 60);
            mine.push({
                collection,
                hadith,
                snippet: (start > 0 ? '…' : '') + hadith.text.slice(start, start + 220) + (hadith.text.length > start + 220 ? '…' : ''),
            });
        }
        perCollection.push(mine);
        /* Results appear collection by collection: the first screenful does not wait for the
           other six files to be parsed. */
        if (onPartial) onPartial(interleave(perCollection, limit));
    }
    return interleave(perCollection, limit);
}

/** Round-robin, so a word that fills Bukhari still shows what Muslim and the rest say. */
function interleave(perCollection: Hit[][], limit: number): Hit[] {
    const hits: Hit[] = [];
    for (let round = 0; hits.length < limit; round += 1) {
        let added = false;
        for (const list of perCollection) {
            if (list[round]) {
                hits.push(list[round]);
                added = true;
                if (hits.length >= limit) break;
            }
        }
        if (!added) break;
    }
    return hits;
}

/** The collection as it sits on the device, or null when it was never downloaded. */
type Loaded = { hadiths: Hadith[]; norm: string[] };

/* Parsed collections stay in memory for the session: reading 9 MB back out of Cache Storage on
   every keystroke would cost more than the search itself. */
const memo = new Map<string, Loaded>();

async function load(id: string): Promise<Loaded | null> {
    const ready = memo.get(id);
    if (ready) return ready;
    try {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(key(id));
        if (!hit) return null;
        const data = (await hit.json()) as { hadiths?: Hadith[]; norm?: string[] };
        if (!Array.isArray(data.hadiths)) return null;
        const loaded: Loaded = {
            hadiths: data.hadiths,
            norm:
                Array.isArray(data.norm) && data.norm.length === data.hadiths.length
                    ? data.norm
                    : data.hadiths.map((hadith) => normalise(hadith.text)),
        };
        memo.set(id, loaded);
        return loaded;
    } catch {
        return null;
    }
}

export async function read(id: string): Promise<Hadith[] | null> {
    const loaded = await load(id);
    return loaded ? loaded.hadiths : null;
}

export async function remove(id: string): Promise<void> {
    memo.delete(id);
    try {
        const cache = await caches.open(CACHE);
        await cache.delete(key(id));
    } catch {
        /* nothing stored */
    }
    const map = storedMap();
    delete map[id];
    writeMap(map);
}

/** The corpus grades in English; the screen says them in Arabic and keeps the scholar's name. */
export function gradeArabic(grade: string): string {
    const key = grade.trim().toLowerCase();
    const table: Record<string, string> = {
        sahih: 'صحيح',
        'sahih - bukhari and muslim': 'صحيح، متفق عليه',
        'sahih - agreed upon': 'صحيح، متفق عليه',
        'sahih muslim': 'صحيح، رواه مسلم',
        'sahih bukhari': 'صحيح، رواه البخاري',
        'hasan sahih': 'حسن صحيح',
        'hasan saheeh': 'حسن صحيح',
        hasan: 'حسن',
        'sahih lighairihi': 'صحيح لغيره',
        'hasan lighairihi': 'حسن لغيره',
        'daif isnaad': 'ضعيف الإسناد',
        'daif isnad': 'ضعيف الإسناد',
        'very daif': 'ضعيف جداً',
        daif: 'ضعيف',
        munkar: 'منكر',
        mawdu: 'موضوع',
        shadh: 'شاذ',
        'isnaad sahih': 'إسناده صحيح',
        'sahih isnaad': 'إسناده صحيح',
        'isnaad hasan': 'إسناده حسن',
        'hasan isnaad': 'إسناده حسن',
        'sahih hadith': 'حديث صحيح',
        'sahih mutawatir': 'صحيح متواتر',
    };
    if (table[key]) return table[key];
    // A wording we have not met: keep the source's own words rather than guess a translation.
    return grade;
}

/** True when the grade reads as authentic enough for the «صحيح وحسن بس» filter. */
export function isSound(grade: string): boolean {
    const key = grade.trim().toLowerCase();
    if (key.includes('daif') || key.includes('mawdu') || key.includes('munkar') || key.includes('shadh') || key.includes('batil')) return false;
    return key.includes('sahih') || key.includes('hasan');
}
