/**
 * Netlify function behind «اسأل» in دينك اسلامي.
 *
 * The phone does the retrieval and sends the passages it found. This function holds the model
 * token in its environment, asks the model to answer only from those passages, and refuses to
 * let it add anything else. Nothing is stored.
 *
 * Environment: MODEL_URL, MODEL_ID, MODEL_API_KEY.
 */

const ALLOWED = /^https:\/\/hazem-instinct\.github\.io$/;

const SYSTEM = `أنت مساعد داخل تطبيق إسلامي. قواعدك ثابتة:
1. تجيب فقط من المقاطع التي تُعطى لك في هذه الرسالة. لا تستعمل معرفتك العامة، ولا تستنتج حكماً غير مذكور فيها.
2. لكل جملة جواب، اذكر رقم المقطع الذي أخذتها منه بين قوسين هكذا [1].
3. لو المقاطع لا تكفي للإجابة، اكتب هذه الجملة وحدها ولا تضف غيرها: "المقاطع اللي عندي مش كافية للإجابة على السؤال ده، واسأل شيخ موثوق."
4. لو المقاطع فيها خلاف بين المذاهب أو أقوال العلماء، اعرض الأقوال كلها منسوبة لأصحابها كما هي في المقاطع، ولا تختار واحداً.
5. لا تصدر فتوى لشخص بعينه، ولا تحكم على حالة شخصية.
6. اكتب بعربية بسيطة واضحة، بلا حشو، وبلا مقدمة.`;

const headers = (origin) => ({
    'Access-Control-Allow-Origin': ALLOWED.test(origin || '') ? origin : 'https://hazem-instinct.github.io',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Content-Type': 'application/json; charset=utf-8',
});

const reply = (body, status, origin) => new Response(JSON.stringify(body), { status, headers: headers(origin) });

export default async (request) => {
    const origin = request.headers.get('origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: headers(origin) });
    if (request.method !== 'POST') return reply({ error: 'method' }, 405, origin);
    if (origin && !ALLOWED.test(origin)) return reply({ error: 'origin' }, 403, origin);

    let payload;
    try {
        payload = await request.json();
    } catch {
        return reply({ error: 'json' }, 400, origin);
    }

    const question = String(payload?.question ?? '').slice(0, 500).trim();
    const passages = Array.isArray(payload?.passages) ? payload.passages.slice(0, 8) : [];
    if (!question || !passages.length) return reply({ error: 'empty' }, 400, origin);

    const numbered = passages
        .map((p, i) => `[${i + 1}] ${String(p?.ref ?? '').slice(0, 80)}\n${String(p?.text ?? '').slice(0, 1200)}`)
        .join('\n\n');

    const upstream = await fetch(`${process.env.MODEL_URL}/chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${process.env.MODEL_API_KEY}`,
        },
        body: JSON.stringify({
            model: process.env.MODEL_ID || 'openai/gpt-4o-mini',
            temperature: 0.2,
            max_tokens: 700,
            messages: [
                { role: 'system', content: SYSTEM },
                { role: 'user', content: `السؤال: ${question}\n\nالمقاطع:\n${numbered}` },
            ],
        }),
    });

    if (!upstream.ok) {
        const detail = await upstream.text();
        return reply({ error: 'upstream', status: upstream.status, detail: detail.slice(0, 300) }, 502, origin);
    }

    const data = await upstream.json();
    const answer = String(data?.choices?.[0]?.message?.content ?? '').trim();
    if (!answer) return reply({ error: 'empty-answer' }, 502, origin);
    return reply({ answer }, 200, origin);
};
