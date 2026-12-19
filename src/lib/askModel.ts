/** The written answer, from the model behind the Worker, out of the passages the app retrieved.
 *
 * The key never reaches the browser: the app posts the question and the retrieved passages to the
 * Worker, and the Worker asks the model and drops every sentence that does not name one of those
 * passages. When the Worker answers with nothing usable (quota, network, no grounded sentence) the
 * caller keeps its own sources-only line. Nothing here invents a source.
 */

const WORKER_URL = 'https://nasayem-ask.hazem-nasayem.workers.dev/?mode=compare';
const TIMEOUT_MS = 25_000;

export type ModelPassage = { kind: 'quran' | 'hadith'; ref: string; text: string };

export type SchoolAnswer = { school: string; text: string; ref: string; url: string };
export type AskResult = { text: string | null; needsScholar: boolean; schools: SchoolAnswer[]; summary: string };

const NOTHING: AskResult = { text: null, needsScholar: false, schools: [], summary: '' };

export async function askModel(question: string, passages: ModelPassage[]): Promise<AskResult> {
    /* no passages is not a reason to stay silent: the answer comes from the model's knowledge,
       and the passages are only the evidence under it. */
    if (!question.trim()) return NOTHING;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return NOTHING;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), TIMEOUT_MS) : null;
    try {
        const response = await fetch(WORKER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                question: question.slice(0, 400),
                passages: passages.slice(0, 8).map((passage) => ({
                    kind: passage.kind,
                    ref: passage.ref,
                    text: passage.text.slice(0, 900),
                })),
            }),
            signal: controller?.signal,
        });
        if (!response.ok) return NOTHING;
        const data = (await response.json()) as {
            answer?: string;
            fallback?: boolean;
            needsScholar?: boolean;
            schools?: SchoolAnswer[];
            summary?: string;
        };
        const answer = (data.answer ?? '').trim();
        const schools = Array.isArray(data.schools)
            ? data.schools.filter((row) => row && row.school && row.text).map((row) => ({
                  school: String(row.school),
                  text: String(row.text),
                  ref: String(row.ref ?? ''),
                  url: String(row.url ?? ''),
              }))
            : [];
        /* the Worker says the ruling is not covered by a verified reference: the answer then stands
           alone, with no cards under it that would look like the evidence for it */
        return {
            text: answer.length > 20 ? answer : null,
            needsScholar: data.needsScholar === true,
            schools,
            summary: String(data.summary ?? ''),
        };
    } catch {
        return NOTHING;
    } finally {
        if (timer) clearTimeout(timer);
    }
}
