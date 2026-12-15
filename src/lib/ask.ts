/** Source-first search over the Quran text that ships with the app.
 *
 * Nothing here generates wording: it finds ayat, and the screen shows the ayah with its
 * reference and the tafsir's own explanation of it. If a question matches nothing, the
 * screen says so instead of answering from somewhere else.
 */

import { SURAHS, surahByNumber } from '../data';

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ALEF = /[\u0622\u0623\u0625\u0671]/g;

/** The text without diacritics, with the letter shapes people actually type. */
export function normalizeArabic(input: string) {
    return input
        .replace(MARKS, '')
        .replace(ALEF, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')

        .replace(/[^\u0621-\u064A\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

/** Words that carry no topic: they appear in almost every question. */
const STOP = new Set(
    [
        'من', 'في', 'علي', 'عن', 'الي', 'هل', 'ما', 'ماذا', 'لماذا', 'كيف', 'متي', 'اين', 'اي', 'هو', 'هي', 'هم',
        'التي', 'الذي', 'الذين', 'ان', 'انه', 'كان', 'كانت', 'يكون', 'هذا', 'هذه', 'ذلك', 'تلك', 'كل', 'بعض', 'او',
        'و', 'ثم', 'لكن', 'حكم', 'حكمه', 'يجوز', 'جائز', 'حرام', 'حلال', 'واجب', 'سنه', 'مكروه', 'مباح', 'شرع',
        'اسلام', 'المسلم', 'شخص', 'واحد', 'شي', 'شيء', 'افعل', 'يعمل', 'اعمل', 'قال', 'يقول', 'الله',
    ].map((word) => normalizeArabic(word)),
);

export type AyahHit = {
    surah: number;
    surahName: string;
    ayah: number;
    text: string;
    score: number;
    matched: string[];
};

type Index = {
    tokens: string[][];
    df: Map<string, number>;
    total: number;
};

let index: Index | null = null;

function buildIndex(): Index {
    const tokens: string[][] = [];
    const df = new Map<string, number>();
    let total = 0;
    for (const surah of SURAHS) {
        for (const ayah of surah.ayahs) {
            const words = normalizeArabic(ayah).split(' ').filter(Boolean).map(bare);
            tokens.push(words);
            for (const word of new Set(words)) df.set(word, (df.get(word) ?? 0) + 1);
            total += 1;
        }
    }
    return { tokens, df, total };
}

/** The key a word is compared on. «ال» carries no meaning of its own here, the Quran writes a
 *  long a as a waw in places (الصلوة / الصلاة, الربوا / الربا), and the long vowels are dropped
 *  from longer words. Short words keep their letters, because a two-letter skeleton matches
 *  half the Quran. البر and بر find each other; الوالدين no longer collides with الدين. */
function bare(word: string) {
    let key = word.length > 3 && word.startsWith('ال') ? word.slice(2) : word;
    const head = key.slice(0, 1);
    key = head + key.slice(1).replace(/و/g, 'ا').replace(/ا+/g, 'ا');
    key = key.replace(/وا$/, 'ا');
    return key.length >= 4 ? key.replace(/[اوىي]/g, '') : key;
}

export function queryWords(question: string) {
    const words = normalizeArabic(question)
        .split(' ')
        .map(bare)
        .filter((word) => word.length > 1 && !STOP.has(word));
    return Array.from(new Set(words));
}

/** The ayat that share the most (and the rarest) words with the question. */
export function searchQuran(question: string, limit = 6): AyahHit[] {
    const words = queryWords(question);
    if (!words.length) return [];
    if (!index) index = buildIndex();
    const { tokens, df, total } = index;
    const idf = new Map(words.map((word) => [word, Math.log(1 + total / (1 + (df.get(word) ?? 0)))]));

    const hits: { at: number; score: number; matched: string[] }[] = [];
    let at = 0;
    for (const surah of SURAHS) {
        for (let a = 0; a < surah.ayahs.length; a += 1) {
            const set = new Set(tokens[at]);
            at += 1;
            let score = 0;
            const matched: string[] = [];
            for (const word of words) {
                if (set.has(word)) {
                    score += idf.get(word) ?? 0;
                    matched.push(word);
                }
            }
            if (score > 0) hits.push({ at, score, matched });
        }
    }
    // more of the question's words first, then the rarer ones
    hits.sort((a, b) => b.matched.length - a.matched.length || b.score - a.score);
    return hits.slice(0, limit).map(({ at: position, score, matched }) => {
        let left = position - 1;
        for (const surah of SURAHS) {
            if (left < surah.ayahs.length) {
                return {
                    surah: surah.n,
                    surahName: surahByNumber(surah.n).name,
                    ayah: left + 1,
                    text: surah.ayahs[left],
                    score,
                    matched,
                };
            }
            left -= surah.ayahs.length;
        }
        return { surah: 1, surahName: surahByNumber(1).name, ayah: 1, text: '', score, matched };
    });
}
