/**
 * The «اسأل» proxy for نسائم, meant for Cloudflare Workers (free plan).
 *
 * The Gemini key lives here as a Worker secret and never reaches the browser. The app sends the
 * question plus the passages it already retrieved; the model is told to answer only from those
 * passages and to end every sentence with the number of the passage it rests on. Everything that
 * comes back is checked here: a sentence without a valid [n] is dropped before the app sees it,
 * and if nothing survives the Worker says so and the app falls back to the sources alone.
 */

const MODEL = 'gemini-3.5-flash-lite';
const ALLOWED_ORIGIN = 'https://hazem-instinct.github.io';
const MAX_QUESTION = 400;
const MAX_PASSAGES = 8;
const MAX_PASSAGE_CHARS = 900;

const hits = new Map();

function rateLimited(ip) {
    const now = Date.now();
    const window = 60_000;
    const list = (hits.get(ip) ?? []).filter((at) => now - at < window);
    if (list.length >= 8) return true;
    list.push(now);
    hits.set(ip, list);
    return false;
}

const cors = {
    'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
};

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

/** Every sentence must name a passage that was actually sent. */
function validate(answer, passages) {
    const count = passages.length;
    const sentences = answer
        .split(/(?<=[.!؟])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
    const kept = [];
    const dropped = [];
    for (const sentence of sentences) {
        const refs = [...sentence.matchAll(/\[(\d{1,2})\]/g)].map((match) => Number(match[1]));
        if (refs.length && refs.every((n) => n >= 1 && n <= count)) kept.push(sentence);
        else dropped.push(sentence);
    }
    return { kept, dropped };
}

function prompt(question, passages) {
    const list = passages
        .map((passage, index) => `[${index + 1}] (${passage.kind === 'quran' ? 'قرآن' : 'حديث'} — ${passage.ref})\n${passage.text}`)
        .join('\n\n');
    return `أنت مساعد داخل تطبيق إسلامي اسمه نسائم. جاوب سؤال المستخدم بالعربي المصري البسيط.

قواعد صارمة:
- جاوب من المقاطع اللي تحت بس. ممنوع أي معلومة من عندك.
- ابدأ بسطر مباشر يجاوب السؤال (مثال: «نعم، الربا حرام»).
- بعد السطر المباشر اشرح الحكمة أو المعنى اللي في المقاطع بأسلوبك، بردو من غير زيادة عليهم.
- كل جملة لازم تنتهي برقم المقطع اللي جاية منه بين قوسين مربعين، زي [1] أو [2].
- لو المقاطع مش كافية للجواب، اكتب بالحرف: مفيش مصدر كافٍ.
- ممنوع تأليف حديث أو آية أو قول مذهب مش موجود في المقاطع.
- متكتبش أي ترجمة إنجليزي.

السؤال: ${question}

المقاطع:
${list}`;
}

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
        if (request.method !== 'POST') return json({ error: 'method' }, 405);
        if (!env.GEMINI_API_KEY) return json({ error: 'no-key' }, 500);

        const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
        if (rateLimited(ip)) return json({ error: 'rate', fallback: true }, 429);

        let body;
        try {
            body = await request.json();
        } catch {
            return json({ error: 'bad-json' }, 400);
        }
        const question = String(body?.question ?? '').slice(0, MAX_QUESTION).trim();
        const passages = (Array.isArray(body?.passages) ? body.passages : [])
            .slice(0, MAX_PASSAGES)
            .map((passage) => ({
                kind: passage?.kind === 'hadith' ? 'hadith' : 'quran',
                ref: String(passage?.ref ?? '').slice(0, 80),
                text: String(passage?.text ?? '').slice(0, MAX_PASSAGE_CHARS),
            }))
            .filter((passage) => passage.text.length > 20);
        if (!question) return json({ error: 'no-question' }, 400);
        if (!passages.length) return json({ fallback: true, reason: 'no-passages' });

        const started = Date.now();
        let response;
        try {
            response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ role: 'user', parts: [{ text: prompt(question, passages) }] }],
                        generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
                    }),
                },
            );
        } catch {
            return json({ fallback: true, reason: 'upstream' });
        }
        if (!response.ok) {
            // a full daily quota or a bad key: the app shows the sources instead of an error
            return json({ fallback: true, reason: `upstream-${response.status}` }, 200);
        }
        const data = await response.json();
        const answer = (data?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join(' ').trim();
        if (!answer || answer.includes('مفيش مصدر كافٍ')) return json({ fallback: true, reason: 'no-answer' });

        const { kept, dropped } = validate(answer, passages);
        if (!kept.length) return json({ fallback: true, reason: 'unverified' });
        return json({
            answer: kept.join(' '),
            dropped: dropped.length,
            passages: passages.length,
            ms: Date.now() - started,
            tokens: data?.usageMetadata?.totalTokenCount ?? null,
        });
    },
};
