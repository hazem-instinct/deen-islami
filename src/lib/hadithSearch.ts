import { COLLECTIONS, read, type Hadith } from './hadith';

/** One match from the books already on the device. */
export type HadithHit = {
    collectionId: string;
    collectionName: string;
    number: number;
    text: string;
    grades: { name: string; grade: string }[];
    score: number;
};

const STOP = new Set(['في', 'من', 'على', 'عن', 'إلى', 'اللي', 'ال', 'و', 'أو', 'هل', 'إيه', 'ايه', 'ما', 'هو', 'هي', 'ده', 'دي', 'أن', 'ان']);

/** The books' own words for the same subject, so a question about a topic reaches the hadith
 *  that states the ruling even when it never repeats the question's word. */
const RELATED: Record<string, string[]> = {
    'السفر': ['تقصروا', 'يقصر', 'قصر', 'مسافر', 'يسافر'],
    'سفر': ['تقصروا', 'يقصر', 'قصر', 'مسافر', 'يسافر'],
    'الصلاه': ['تقصروا', 'يقصر', 'قصر', 'اقصر'],
    'صلاه': ['تقصروا', 'يقصر', 'قصر', 'اقصر'],
    'الغيبه': ['يغتب', 'اغتاب', 'يغتاب'],
    'غيبه': ['يغتب', 'اغتاب', 'يغتاب'],
    'الربا': ['الربوا', 'يربوا', 'ربوا'],
    'ربا': ['الربوا', 'يربوا', 'ربوا'],
};

const plain = (text: string): string =>
    text
        .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0671]/g, '')
        .replace(/[\u0623\u0625\u0622]/g, '\u0627')
        .replace(/\u0649/g, '\u064A')
        .replace(/\u0629/g, '\u0647');

const words = (text: string): string[] =>
    plain(text)
        .replace(/[^\u0621-\u064A\s]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 2 && !STOP.has(word));

/**
 * Searches only the books he has already downloaded, so the answer works with no internet.
 * Nothing is added to the text: the card shows the source's own wording and its grade.
 */
export async function searchHadith(question: string, limit = 2): Promise<HadithHit[]> {
    const wanted = words(question);
    if (!wanted.length) return [];
    const hits: HadithHit[] = [];
    for (const collection of COLLECTIONS) {
        const stored: Hadith[] | null = await read(collection.id).catch(() => null);
        if (!stored || !stored.length) continue;
        const scored: (HadithHit & { strong: boolean })[] = [];
        for (const hadith of stored) {
            const text = hadith.text ?? '';
            if (!text) continue;
            const bare = plain(text);
            const tokens = new Set(bare.split(/\s+/).filter(Boolean));
            let score = 0;
            let covered = 0;
            for (const word of wanted) {
                if (tokens.has(word)) {
                    score += word.length * 2;
                    covered += 1;
                }
            }
            /* The book's own word for the subject stands in for one word of the question, so
               «الصلاة في السفر» reaches the hadith that says تقصروا من الصلاة. */
            let related = 0;
            for (const word of wanted) {
                for (const extra of RELATED[word] ?? []) {
                    if (tokens.has(extra)) {
                        related += 1;
                        score += extra.length;
                        break;
                    }
                }
            }
            const strong = covered === wanted.length;
            const weak = !strong && covered > 0 && related > 0;
            if (!strong && !weak) continue;
            if (score > 0) {
                scored.push({
                    collectionId: collection.id,
                    collectionName: collection.name,
                    number: hadith.n,
                    text,
                    grades: hadith.grades ?? [],
                    score,
                    strong,
                });
            }
        }
        /* A word that shows up once in a whole book is usually a look-alike — الغيبة (being away)
           is not الغيبة (backbiting). Only a word the book keeps coming back to is treated as its
           subject, so a one-off homograph never becomes an answer. */
        /* A word that shows up once in a whole book is usually a look-alike, so a weak match only
           counts when the book keeps coming back to the subject. */
        const strongHits = scored.filter((hit) => hit.strong);
        const weakHits = scored.filter((hit) => !hit.strong);
        const keep = strongHits.length >= 3 || (weakHits.length >= 2 && strongHits.length + weakHits.length >= 2);
        if (!keep) continue;
        scored.sort((a, b) => Number(b.strong) - Number(a.strong) || b.score - a.score);
        hits.push(...scored.slice(0, 2).map(({ strong: _strong, ...rest }) => rest));
    }
    /* The two Sahihs first: for a ruling they are the books a reader expects to see. */
    const PREFERRED: Record<string, number> = { bukhari: 0, muslim: 1 };
    const rank = (id: string) => PREFERRED[id] ?? 2;
    hits.sort((a, b) => rank(a.collectionId) - rank(b.collectionId) || b.score - a.score);
    return hits.slice(0, limit);
}

/** The collection slug sunnah.com uses, so the link opens the same record there. */
export const SUNNAH_SLUG: Record<string, string> = {
    bukhari: 'bukhari',
    muslim: 'muslim',
    abudawud: 'abudawud',
    tirmidhi: 'tirmidhi',
    nasai: 'nasai',
    ibnmajah: 'ibnmajah',
    malik: 'malik',
};
