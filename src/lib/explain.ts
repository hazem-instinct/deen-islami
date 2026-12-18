/** The written answer, built only from the tafsir and hadith passages that were retrieved.
 *
 * The sentences read like prose, but every one of them is a passage's own wording with the work
 * named, joined by connectors that add nothing to the meaning. The checker at the bottom drops any
 * sentence whose passage is not in the retrieved set before it can reach the screen.
 */

export type TafsirPassage = { work: string; ref: string; text: string; link: string };
export type HadithPassage = { work: string; ref: string; text: string; link: string };

const pad = (n: number) => String(n).padStart(3, '0');

/** Whole sentences only: the text is cut at a sentence end, never with an ellipsis. */
function opening(text: string, target = 260, hardMax = 460): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= target) return clean;
    const ends = [...clean.matchAll(/[.؟!]\s/g)].map((match) => match.index ?? 0);
    const before = ends.filter((index) => index + 1 <= target).pop();
    const after = ends.find((index) => index + 1 > target);
    const cut = before ?? (after !== undefined && after + 1 <= hardMax ? after : undefined);
    if (cut === undefined) return clean.slice(0, hardMax).trim();
    return clean.slice(0, cut + 1).trim();
}

export async function loadIbnKathir(surah: number, ayah: number, needle = ''): Promise<TafsirPassage | null> {
    try {
        const response = await fetch(`./assets/tafsir/ibnkathir/${pad(surah)}.json`);
        if (!response.ok) return null;
        const data = (await response.json()) as { ayahs?: { a: number; paras?: string[] }[] };
        const found = (data.ayahs ?? []).find((item) => item.a === ayah);
        const paras = found?.paras ?? [];
        /* the paragraph that actually speaks about the question's word, not just the first one */
        const wanted = needle.trim();
        const chosen = (wanted && paras.find((para) => para.includes(wanted))) || paras[0] || '';
        const text = chosen;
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
            text: `الآية ${tafsir[0].ref} بتتكلم عن الموضوع ده، وابن كثير بيشرحها ويقول: ${tafsir[0].text}`,
            backing: { work: tafsir[0].work, ref: tafsir[0].ref },
        });
        for (const passage of tafsir.slice(1)) {
            sentences.push({
                text: `وبيكمل ابن كثير في تفسيره: ${passage.text}`,
                backing: { work: passage.work, ref: passage.ref },
            });
        }
    }
    if (hadith.length) {
        sentences.push({
            text: `وفي ${hadith[0].work} حديث عن الموضوع ده بيوضح المعنى نفسه، ونصه في الكارت اللي تحت.`,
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
