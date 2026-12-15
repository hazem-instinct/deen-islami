/**
 * The explain layer for «اسأل» in دينك اسلامي.
 *
 * The phone does the retrieval and sends the passages it found. This Worker holds the model key,
 * asks the model to answer only from those passages, and refuses to let it add anything else.
 * Nothing is stored: the passages live in the request and the answer goes straight back.
 *
 * Deploy: `wrangler deploy` with MODEL_API_KEY set as a secret (`wrangler secret put MODEL_API_KEY`).
 * Nothing here needs a paid plan; the free tier covers this volume by a wide margin.
 */

const ALLOWED = /^https:\/\/hazem-instinct\.github\.io$/;

const SYSTEM = `أنت مساعد داخل تطبيق إسلامي. قواعدك ثابتة:
1. تجيب فقط من المقاطع التي تُعطى لك في هذه الرسالة. لا تستعمل معرفتك العامة، ولا تستنتج حكماً غير مذكور فيها.
2. لكل جملة جواب، اذكر رقم المقطع الذي أخذتها منه بين قوسين هكذا [1].
3. لو المقاطع لا تكفي للإجابة، قل بالحرف: "المقاطع اللي عندي مش كافية للإجابة على السؤال ده، واسأل شيخ موثوق." ولا تضف أي معلومة أخرى.
4. لو المقاطع فيها خلاف بين المذاهب أو أقوال العلماء، اعرض الأقوال كلها منسوبة لأصحابها كما هي في المقاطع، ولا تختار واحداً.
5. لا تصدر فتوى لشخص بعينه، ولا تحكم على حالة شخصية.
6. اكتب بعربية بسيطة واضحة، بلا حشو، وبلا مقدمة.`;

function cors(origin) {
    const allow = origin && ALLOWED.test(origin) ? origin : 'https://hazem-instinct.github.io';
    return {
        'Access-Control-Allow-Origin': allow,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
    };
}

const json = (body, status, origin) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors(origin) } });

export default {
    async fetch(request, env) {
        const origin = request.headers.get('Origin') ?? '';
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
        if (request.method !== 'POST') return json({ error: 'method' }, 405, origin);
        if (origin && !ALLOWED.test(origin)) return json({ error: 'origin' }, 403, origin);

        let payload;
        try {
            payload = await request.json();
        } catch {
            return json({ error: 'json' }, 400, origin);
        }

        const question = String(payload?.question ?? '').slice(0, 500).trim();
        const passages = Array.isArray(payload?.passages) ? payload.passages.slice(0, 8) : [];
        if (!question || !passages.length) return json({ error: 'empty' }, 400, origin);

        const numbered = passages
            .map((p, i) => `[${i + 1}] ${String(p?.ref ?? '').slice(0, 80)}\n${String(p?.text ?? '').slice(0, 1200)}`)
            .join('\n\n');

        const body = {
            model: env.MODEL_ID ?? 'gemini-2.0-flash',
            temperature: 0.2,
            messages: [
                { role: 'system', content: SYSTEM },
                { role: 'user', content: `السؤال: ${question}\n\nالمقاطع:\n${numbered}` },
            ],
        };

        const upstream = await fetch(env.MODEL_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.MODEL_API_KEY}` },
            body: JSON.stringify(body),
        });
        if (!upstream.ok) {
            const detail = await upstream.text();
            return json({ error: 'upstream', status: upstream.status, detail: detail.slice(0, 300) }, 502, origin);
        }
        const data = await upstream.json();
        const answer = String(data?.choices?.[0]?.message?.content ?? '').trim();
        if (!answer) return json({ error: 'empty-answer' }, 502, origin);
        return json({ answer }, 200, origin);
    },
};
