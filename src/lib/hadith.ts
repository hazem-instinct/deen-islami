/** The hadith collections: downloaded once per collection, then read with no connection.
 *
 * The corpus is hadith-api (github.com/fawazahmed0/hadith-api), Arabic editions, released into
 * the public domain under The Unlicense; the Arabic text there comes from sunnah.com. Nothing of
 * it ships inside the app: a collection is fetched the first time it is opened and kept in Cache
 * Storage, so the app stays small and a collection he never opens costs nothing.
 */

export type Collection = { id: string; name: string; count: number; mb: string; graded: boolean };

export const COLLECTIONS: Collection[] = [
    { id: 'bukhari', name: 'صحيح البخاري', count: 7589, mb: '١٫٦', graded: false },
    { id: 'muslim', name: 'صحيح مسلم', count: 7563, mb: '١٫٢', graded: false },
    { id: 'abudawud', name: 'سنن أبي داود', count: 5274, mb: '١٫٠', graded: true },
    { id: 'tirmidhi', name: 'جامع الترمذي', count: 3998, mb: '١٫٠', graded: true },
    { id: 'nasai', name: 'سنن النسائي', count: 5765, mb: '٠٫٩', graded: true },
    { id: 'ibnmajah', name: 'سنن ابن ماجه', count: 4343, mb: '٠٫٧', graded: true },
    { id: 'malik', name: 'موطأ مالك', count: 1858, mb: '٠٫٣', graded: true },
];

export const SOURCE_NOTE = 'الأحاديث من hadith-api بترخيص الملكية العامة (Unlicense)، والنص العربي مصدره sunnah.com.';
export const SAHIHAYN_NOTE = 'من الصحيحين';

export type Grade = { name: string; grade: string };
export type Hadith = { n: number; text: string; grades: Grade[] };
type Meta = { count: number; at: number };

const CACHE = 'deen-hadith-v1';
/* A normal https key for the stored copy: Cache Storage only accepts http(s) request URLs. */
const key = (id: string) => new Request(`https://nasayem.local/hadith/${id}.json`);
const KEY = 'deen.hadith.v1';

const primary = (id: string) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${id}.min.json`;
const spare = (id: string) => `https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ara-${id}.min.json`;

export function collectionById(id: string): Collection | undefined {
    return COLLECTIONS.find((item) => item.id === id);
}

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
        const row = item as { hadithnumber?: unknown; text?: unknown; grades?: unknown };
        const n = typeof row.hadithnumber === 'number' ? row.hadithnumber : Number(row.hadithnumber);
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
        out.push({ n, text, grades });
    }
    return out;
};

/** Fetches one collection and keeps it on the device. Throws only when both sources fail. */
export async function download(id: string): Promise<Meta> {
    let lastError: unknown = null;
    for (const url of [primary(id), spare(id)]) {
        try {
            const response = await fetch(url, { cache: 'no-store' });
            if (!response.ok) throw new Error('status ' + response.status);
            const text = await response.text();
            const hadiths = slim(JSON.parse(text));
            if (!hadiths.length) throw new Error('empty');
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

/** The collection as it sits on the device, or null when it was never downloaded. */
export async function read(id: string): Promise<Hadith[] | null> {
    try {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(key(id));
        if (!hit) return null;
        const data = (await hit.json()) as { hadiths?: Hadith[] };
        return Array.isArray(data.hadiths) ? data.hadiths : null;
    } catch {
        return null;
    }
}

export async function remove(id: string): Promise<void> {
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
