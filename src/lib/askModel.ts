/** The written answer, from the model behind the Worker, out of the passages the app retrieved.
 *
 * The key never reaches the browser: the app posts the question and the retrieved passages to the
 * Worker, and the Worker asks the model and drops every sentence that does not name one of those
 * passages. When the Worker answers with nothing usable (quota, network, no grounded sentence) the
 * caller keeps its own sources-only line. Nothing here invents a source.
 */

const WORKER_URL = 'https://nasayem-ask.hazem-nasayem.workers.dev/?mode=general';
const TIMEOUT_MS = 25_000;

export type ModelPassage = { kind: 'quran' | 'hadith'; ref: string; text: string };

export async function askModel(question: string, passages: ModelPassage[]): Promise<string | null> {
    /* no passages is not a reason to stay silent: the answer comes from the model's knowledge,
       and the passages are only the evidence under it. */
    if (!question.trim()) return null;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;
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
        if (!response.ok) return null;
        const data = (await response.json()) as { answer?: string; fallback?: boolean };
        const answer = (data.answer ?? '').trim();
        return answer.length > 20 ? answer : null;
    } catch {
        return null;
    } finally {
        if (timer) clearTimeout(timer);
    }
}
