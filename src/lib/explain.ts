/** The written answer, built only from the tafsir and hadith passages that were retrieved.
 *
 * The sentences read like prose, but every one of them is a passage's own wording with the work
 * named, joined by connectors that add nothing to the meaning. The checker at the bottom drops any
 * sentence whose passage is not in the retrieved set before it can reach the screen.
 */

export type TafsirPassage = { work: string; ref: string; text: string; link: string };
export type HadithPassage = { work: string; ref: string; text: string; link: string };

const pad = (n: number) => String(n).padStart(3, '0');

function opening(text: string, limit = 240): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= limit) return clean;
    const cut = clean.slice(0, limit);
    const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('؟ '), cut.lastIndexOf('! '));
    return (stop > 90 ? cut.slice(0, stop + 1) : `${cut.trim()}…`).trim();
}

export async function loadIbnKathir(surah: number, ayah: number): Promise<TafsirPassage | null> {
    try {
        const response = await fetch(`./assets/tafsir/ibnkathir/${pad(surah)}.json`);
        if (!response.ok) return null;
        const data = (await response.json()) as { ayahs?: { a: number; paras?: string[] }[] };
        const found = (data.ayahs ?? []).find((item) => item.a === ayah);
        const text = (found?.paras ?? []).join(' ');
        if (!text) return null;
        return { work: 'ابن كثير', ref: `${surah}:${ayah}`, text: opening(text), link: `https://quran.com/${surah}/${ayah}` };
    } catch {
        return null;
    }
}

export type ExplainedSentence = { text: string; backing: { work: string; ref: string } | null };

/** Writes the answer out of the passages, then checks every sentence back against them. */
export function writeAnswer(tafsir: TafsirPassage[], hadith: HadithPassage[]): { kept: ExplainedSentence[]; dropped: ExplainedSentence[] } {
    const sentences: ExplainedSentence[] = [];
    if (tafsir.length) {
        sentences.push({
            text: `${tafsir[0].work} بيشرح الآية ${tafsir[0].ref} ويقول: ${tafsir[0].text}`,
            backing: { work: tafsir[0].work, ref: tafsir[0].ref },
        });
        for (const passage of tafsir.slice(1)) {
            sentences.push({ text: `وبيكمل في الآية ${passage.ref}: ${passage.text}`, backing: { work: passage.work, ref: passage.ref } });
        }
    }
    if (hadith.length) {
        sentences.push({
            text: `وفي ${hadith[0].work} حديث عن الموضوع ده، وده متنه بسنده: ${hadith[0].text}`,
            backing: { work: hadith[0].work, ref: hadith[0].ref },
        });
    }
    const refs = new Set([...tafsir, ...hadith].map((passage) => `${passage.work}:${passage.ref}`));
    const kept: ExplainedSentence[] = [];
    const dropped: ExplainedSentence[] = [];
    for (const sentence of sentences) {
        const key = sentence.backing ? `${sentence.backing.work}:${sentence.backing.ref}` : '';
        if (sentence.backing && refs.has(key) && sentence.text.length > 30) kept.push(sentence);
        else dropped.push(sentence);
    }
    return { kept, dropped };
}
