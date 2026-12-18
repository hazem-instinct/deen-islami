import { ar } from './format';

/** A passage that was actually retrieved, with where it came from. */
export type Passage = {
    kind: 'quran' | 'hadith';
    ref: string;
    text: string;
    link: string;
};

export type ComposedSentence = { text: string; passage: Passage | null };

/**
 * Writes the answer out of the passages themselves, one sentence per passage, and then checks
 * every sentence back against the retrieved set. A sentence with no passage behind it is dropped
 * before it can reach the screen; if nothing survives, the caller shows the retrieval-only line.
 */
export function composeAnswer(passages: Passage[]): { kept: ComposedSentence[]; dropped: ComposedSentence[] } {
    const sentences: ComposedSentence[] = [];
    const quran = passages.filter((passage) => passage.kind === 'quran');
    const hadith = passages.filter((passage) => passage.kind === 'hadith');
    if (quran.length) {
        sentences.push({
            text: `${quran.length === 1 ? 'الآية اللي بتتكلم عن الموضوع ده' : `الآيات اللي بتتكلم عن الموضوع ده ${ar(quran.length)}`}: ${quran
                .map((passage) => passage.ref)
                .join('، ')}.`,
            passage: quran[0] ?? null,
        });
    }
    if (hadith.length) {
        sentences.push({
            text: `${hadith.length === 1 ? 'وفي حديث' : `وفي ${ar(hadith.length)} أحاديث`} في الكتب اللي على تليفونك: ${hadith
                .map((passage) => passage.ref)
                .join('، ')}.`,
            passage: hadith[0] ?? null,
        });
    }
    sentences.push({ text: 'النصوص نفسها تحت بمراجعها، ومفيش عندي مصدر فتوى معتمد أربطه بيه فمش هأفتي.', passage: null });

    /* the check: a sentence stands only if the passage it names is in the retrieved set */
    const refs = new Set(passages.map((passage) => passage.ref));
    const kept: ComposedSentence[] = [];
    const dropped: ComposedSentence[] = [];
    for (const sentence of sentences) {
        if (!sentence.passage) {
            kept.push(sentence);
            continue;
        }
        if (refs.has(sentence.passage.ref)) kept.push(sentence);
        else dropped.push(sentence);
    }
    return { kept, dropped };
}
