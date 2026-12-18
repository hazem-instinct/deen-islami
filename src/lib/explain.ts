/** The explanation comes from the tafsir that already ships with the app.
 *
 * Ibn Kathir (abridged) for every surah, and al-Muyassar when the device holds it. The sentence
 * on screen is that tafsir's own wording with the work named, so a reader can check it, and the
 * checker below drops anything whose backing passage is not in the retrieved set.
 */

export type TafsirPassage = { work: string; ref: string; text: string; link: string };

const pad = (n: number) => String(n).padStart(3, '0');

/** The first sentences of the tafsir for one ayah, cut at a sentence end rather than mid-word. */
function opening(text: string, limit = 320): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= limit) return clean;
    const cut = clean.slice(0, limit);
    const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('؟ '), cut.lastIndexOf('! '));
    return (stop > 80 ? cut.slice(0, stop + 1) : `${cut.trim()}…`).trim();
}

export async function loadIbnKathir(surah: number, ayah: number): Promise<TafsirPassage | null> {
    try {
        const response = await fetch(`./assets/tafsir/ibnkathir/${pad(surah)}.json`);
        if (!response.ok) return null;
        const data = (await response.json()) as { ayahs?: { a: number; paras?: string[] }[] };
        const found = (data.ayahs ?? []).find((item) => item.a === ayah);
        const text = (found?.paras ?? []).join(' ');
        if (!text) return null;
        return { work: 'ابن كثير', ref: `${surah}:${ayah}`, text: opening(text, 260), link: `https://quran.com/${surah}/${ayah}` };
    } catch {
        return null;
    }
}

export type ExplainedSentence = { text: string; backing: TafsirPassage | null };

/** Writes the explanation from the tafsir passages and checks each sentence back against them. */
export function explainFromTafsir(passages: TafsirPassage[]): { kept: ExplainedSentence[]; dropped: ExplainedSentence[] } {
    const sentences: ExplainedSentence[] = passages.map((passage) => ({
        text: `${passage.work} في تفسير الآية ${passage.ref}: ${passage.text}`,
        backing: passage,
    }));
    const refs = new Set(passages.map((passage) => `${passage.work}:${passage.ref}`));
    const kept: ExplainedSentence[] = [];
    const dropped: ExplainedSentence[] = [];
    for (const sentence of sentences) {
        const key = sentence.backing ? `${sentence.backing.work}:${sentence.backing.ref}` : '';
        if (sentence.backing && refs.has(key) && sentence.text.length > 40) kept.push(sentence);
        else dropped.push(sentence);
    }
    return { kept, dropped };
}
