/** Quran search from a source that allows programmatic use, with a link back to the page.
 *
 * alquran.cloud publishes the Quran text with an open CORS policy and a stated rate limit of
 * twelve requests a second, and asks that the source be credited; the card credits it and links
 * to the verse on quran.com. Nothing here writes a sentence of its own.
 */

export type OnlineAyah = { surah: number; ayah: number; text: string };

const SEARCH = 'https://api.alquran.cloud/v1/search';

/** The question's own words, longest first: the specific word is the one worth searching. */
function words(question: string): string[] {
    return question
        .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '')
        .replace(/[^\u0621-\u064A\s]/g, ' ')
        .split(/\s+/)
        .filter((word) => word.length > 2 && !['حكم', 'ما', 'هل', 'في', 'عن', 'علي', 'الي'].includes(word))
        .sort((a, b) => b.length - a.length)
        .slice(0, 2);
}

export async function searchQuranOnline(question: string, limit = 4): Promise<OnlineAyah[]> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return [];
    const found: OnlineAyah[] = [];
    const seen = new Set<string>();
    for (const word of words(question)) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 6000);
        try {
            const response = await fetch(`${SEARCH}/${encodeURIComponent(word)}/all/quran-simple`, { signal: controller.signal });
            if (!response.ok) continue;
            const data = (await response.json()) as { data?: { matches?: { surah: { number: number }; numberInSurah: number; text: string }[] } };
            for (const match of data.data?.matches ?? []) {
                const key = `${match.surah.number}:${match.numberInSurah}`;
                if (seen.has(key)) continue;
                seen.add(key);
                found.push({ surah: match.surah.number, ayah: match.numberInSurah, text: match.text });
                if (found.length >= limit) return found;
            }
        } catch {
            /* a source that does not answer leaves the screen honest: nothing is invented */
        } finally {
            clearTimeout(timer);
        }
    }
    return found;
}
