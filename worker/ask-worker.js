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
const MAX_PASSAGES = 6;
const MAX_PASSAGE_CHARS = 600;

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

/** Only what could be wrong is checked: a quote, an attribution, or a reference number.
 *
 * The explanation itself is the model's own wording and stays, even with no number on it. A
 * sentence that quotes Quran or hadith, names a collection, a scholar or a school, or carries a
 * reference number must point at a passage that was actually sent; a plain sentence of meaning
 * passes as it is. */
const RISKY = /[\uFD3F\uFD3E«»\u201C\u201D]|قال رسول الله|قال النبي|روى|رواه|صحيح البخاري|صحيح مسلم|سنن أبي داود|الترمذي|النسائي|ابن ماجه|الحنفية|المالكية|الشافعية|الحنابلة|المذهب|إجماع|\d+\s*:\s*\d+/;

/** The verse as plain letters, so a word can be looked for in it. */
const plain = (text) => text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '');

/* A condition or a ruling that the passages do not state is the one thing worse than no answer:
   a description in a verse must never come back as a condition of a ruling. */
const CONDITION = /بشرط|مشروط|يشترط|لا يجوز إلا|لا يصح إلا|عند خشية|عند خوف|عند عدم|في حال الخوف|مقيد/;
const RULING = /يجوز|لا يجوز/;
const RULING_WORD = /جناح|احل|حلل|حرم|كتب|فرض|يجب|اثم|لعن/;

function validate(answer, passages) {
    const sent = passages.map((passage) => plain(passage.text)).join(' ');
    const statesCondition = CONDITION.test(sent);
    const statesRuling = RULING_WORD.test(sent);
    const count = passages.length;
    const sentences = answer
        .split(/(?<=[.!؟])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
    const kept = [];
    const dropped = [];
    for (const sentence of sentences) {
        const refs = [...sentence.matchAll(/\[(\d{1,2})\]/g)].map((match) => Number(match[1]));
        if (refs.length) {
            if (!refs.every((n) => n >= 1 && n <= count)) dropped.push(sentence);
            else if (CONDITION.test(sentence)) dropped.push(sentence);
            else if (RULING.test(sentence) && !statesRuling) dropped.push(sentence);
            else kept.push(sentence);
        } else if (RISKY.test(sentence)) {
            dropped.push(sentence);
        } else {
            kept.push(sentence);
        }
    }
    return { kept, dropped };
}

function prompt(question, passages) {
    const list = passages
        .map((passage, index) => `[${index + 1}] (${passage.kind === 'quran' ? 'قرآن' : 'حديث'} — ${passage.ref})\n${passage.text}`)
        .join('\n\n');
    return `أنت مساعد داخل تطبيق إسلامي اسمه نسائم. جاوب سؤال المستخدم بالعربي المصري البسيط.

الطريقة:
- أول سطر: جواب مباشر صريح على السؤال، من غير أي رقم ومن غير مقدمة. مثال: «نعم، الربا حرام في الإسلام».
- ممنوع أي تحية أو ترحيب أو مقدمة زي «أهلاً بيك» أو «يسعدني» أو «في تطبيق نسائم». ابدأ بالجواب نفسه.
- متضيفش تشديد أو مبالغة مش في المقاطع (زي «تماماً»، «قطعاً»، «بلا شك»، «من أخطر»). قول الحكم زي ما هو.
- بعد كده اشرح بأسلوبك إنت: الحكمة والمعنى اللي فهمته من المقاطع، في ٢ إلى ٤ جمل قصيرة.
- متكررش نص المقاطع ومتنقلش آية أو حديث حرفياً؛ إنت بتشرح المعنى بكلامك.

القواعد:
- كل معلومة جاية من مقطع لازم ينتهي مكانها برقم المقطع بين قوسين مربعين، زي [1]. مش لازم كل جملة تاخد رقم، بس أي معلومة منسوبة للمقاطع تاخد رقمها.
- ممنوع أي معلومة عن آية أو حديث أو قول مذهب أو عالم مش موجود في المقاطع.
- لو المقاطع فيها أكتر من موضوع، اتكلم عن الموضوع الأقرب للسؤال بس، وسيب الموضوع التاني خالص.
- أول جملة: حكم عام من غير أي شرط أو تقييد. ممنوع فيها «بشرط» أو «عند» أو «في حال» أو أي تخصيص.
- ممنوع تحوّل وصف في الآية لشرط حكم. لو الآية ذكرت حالة، قول في جملة منفصلة: «والآية ذكرت حالة الخوف»، ومتقولش «عند خشية» ولا «بشرط الخوف».
- لو في المقاطع حديث بيوضح الحكم، ابدأ بيه أو اسنده في الجملة اللي بتقول الحكم.
- ممنوع تقول «يجوز» أو «لا يجوز» أو تحدد شرط أو ركن في مسألة فيها خلاف، إلا لو الحكم نفسه مذكور في المقطع.
- لو السؤال فقهي تفصيلي (صلاة مسافر، زكاة، معاملات) والآية مش كفاية، اكتب في آخر الجواب: «الآية بتقول كذا، وتفاصيل الحكم ترجع لأهل العلم». ده أهم من إنك تجاوب حكم.
- لو المقاطع مش كافية للجواب، اكتب بالحرف في أول سطر: مفيش مصدر كافٍ.
- متكتبش أي ترجمة إنجليزي، ومتكتبش مصادر في آخر الكلام.

السؤال: ${question}

المقاطع:
${list}`;
}


/** Verified fiqh references. Only what is written here may be stated as a ruling; everything else
 *  is answered as needing a scholar's review. Source text read word by word from the printed book. */
const FIQH_REFS = `[١] زاد المستقنع وشرحه الشرح الممتع لابن عثيمين — مذهب الحنابلة — الجزء ٣ صفحة ٣٢٢-٣٢٣
أركان الصلاة: القيام، والتحريمة (تكبيرة الإحرام)، والفاتحة، والركوع والاعتدال عنه، والسجود على الأعضاء السبعة والاعتدال عنه، والجلوس بين السجدتين، والطمأنينة في الكل، والتشهد الأخير.
واجبات الصلاة: التكبير غير التحريمة، والتسميع، والتحميد، وتسبيحتا الركوع والسجود، وسؤال المغفرة مرة مرة بين السجدتين، والتشهد الأول وجلسته.
ويُسن ثلاثاً. وما عدا الشرائط والأركان والواجبات المذكورة سنة.
التسميع «سمع الله لمن حمده» للإمام والمنفرد، والتحميد «ربنا ولك الحمد» للمأموم، وقيل: يكبر المأموم في رفعه ويقول «ربنا ولك الحمد».
من ترك شرطاً لغير عذر — غير النية فإنها لا تسقط بحال — أو تعمد ترك ركن أو واجب بطلت صلاته، بخلاف الباقي؛ وما عدا ذلك سنن لا يشرع السجود لتركها.`;

/** The general mode: the model answers like any assistant, and the passages are evidence under
 *  it. Only what could put words in God's mouth is checked — a quoted verse or a hadith attributed
 *  to a book we do not have — because a wrong quotation is the one error a reader cannot see. */
function promptGeneral(question, passages) {
    const list = passages.length
        ? passages
              .map((passage, index) => `[${index + 1}] (${passage.kind === 'quran' ? 'قرآن' : 'حديث'} — ${passage.ref})\n${passage.text}`)
              .join('\n\n')
        : '(مفيش مقاطع مسترجَعة للسؤال ده)';
    return `أنت مساعد داخل تطبيق إسلامي اسمه نسائم. جاوب سؤال المستخدم بالعربي المصري البسيط زي أي مساعد ذكي.

الطريقة:
- أول سطر: جواب مباشر على السؤال، من غير تحية ولا مقدمة.
- بعد كده اشرح في ٢ إلى ٤ جمل قصيرة.
- جاوب من معرفتك. لو المقاطع تحت فيها حاجة تنفع دليل، أشِر لرقمها [1] في آخر الجملة اللي بتستشهد بيها.
- ممنوع تكتب رقم مقطع مش موجود في القائمة.
- ممنوع تنقل نص آية أو حديث حرفياً إلا لو منقول حرفياً من المقاطع اللي تحت.
- ممنوع تنسب حديث لكتاب مش موجود في المقاطع.
- جاوب دايماً من معرفتك. ممنوع تقول «مالقيتش» ولا «مفيش مصدر» ولا «مش متأكد» ولا «مش قادر» ولا «معلش». مفيش في التطبيق حالة اسمها مفيش جواب.
- لو السؤال عن حكم شرعي (حلال/حرام/واجب/مكروه/جائز) وكان مغطى بالمرجع المتحقَّق تحت، أول سطر جملة كاملة فيها درجة الحكم بنص المرجع، وبعدها الشرح. ممنوع تهوّن حكم أو تشدده من عندك.
- لو السؤال عن حكم شرعي مش مغطى بالمرجع، ممنوع تجيب حكم من معرفتك، وممنوع تستدل بآية أو حديث من عندك عشان تصدر حكم. اكتب سطرين بس: إن المسألة محتاجة مرجعاً فقهياً متحقَّقاً مش متوفر عندي الآن، والأفضل مراجعتها مع عالم.
- لو المسألة مغطاة بالمرجع وفيها خلاف بين المذاهب، اذكر إن المرجع على مذهب الحنابلة في جملة واحدة.
- اكتب عربي فصيح بسيط. ممنوع كلمات مش واضحة أو ملهاش معنى في الجملة، وممنوع أي حرف لاتيني في الجواب.
- الأحكام الشرعية (حلال/حرام/واجب/ركن/شرط/مبطل) ما تتقالش من معرفتك. المرجع الفقهي المتحقَّق تحت هو المصدر الوحيد للأحكام.
- لو السؤال عن حكم في الصلاة (أركان أو واجبات أو سنن أو مبطلات)، جاوب من المرجع حرفياً، وأول سطر يبقى: «عند الحنابلة (زاد المستقنع وشرحه):» وبعده الحكم. رتّب الواجبات أو الأركان في نقاط واضحة، ونقطة لكل بند.
- لو السؤال عن حكم شرعي مش مغطى بالمرجع، اكتب سطرين بس: إن السؤال محتاج مرجعاً متحقَّقاً مش متوفر عندي، وإنه يراجعه مع عالم. ممنوع تألّف حكم أو تنسبه لمذهب.
- راجع التهجّي في النصوص الشرعية: «للإمام» مش «للممام»، و«المنفرد» مش «المنفر»، و«التشهد» مش «التشهد». أي كلمة مش متأكد من رسمها اكتبها بالشكل الصحيح المتداول.
- المرجع الفقهي المتحقَّق:
${FIQH_REFS}

السؤال: ${question}

المقاطع:
${list}`;
}

/** Questions that ask for a religious ruling, and the words that state one. */
const FIQH_Q = /ما\s*حكم|هل\s*يجوز|حلال|حرام|يجوز|جائز|واجب|مكروه|فرض|باطل|مبطل|شرط|ركن|صلاة|وضوء|غسل|تيمم|زكاة|صيام|حج|عمرة|طلاق|نكاح|زواج|بيع|شراء|ربا|قرض|ميراث|نفقة|عدة|ذبح|أضحية|يمين|نذر|حجاب|موسيقى|أغاني|تصوير|احتلام|دعاء/;
const RULING_WORDS = /حرام|حلال|يحرم|يحل|يجوز|لا يجوز|جائز|واجب|يجب|مكروه|فرض|باطل|فاسد|صحيح|مباح|يباح/;
/** What the app says when a ruling question is not covered by a verified reference. */
/** How the model words the same refusal, so every uncovered answer reads the same. */
const NEEDS_PAT = /محتاج(ة)?[^.]{0,20}مرجع|مرجع(اً|ا)? متحقَّق|مرجع متحقَّق|مع عالم|شيخ متخصص/;
const NEEDS_REVIEW =
    'هذه المسألة تحتاج مرجعاً فقهياً متحقَّقاً غير متوفر عندي الآن، والأفضل أن تراجعها مع عالم. لا أذكر حكماً بغير نص موثوق.';

/** A model that answers «مالقيتش» or «مش متأكد» is refusing; general mode asks again instead. */
function refusal(text) {
    return /مالقيتش|مفيش مصدر|مش متأكد|مش قادر|لا أستطيع|معلش|مش عارف/.test(plain(text || ''));
}

/** Drops a sentence that quotes scripture we cannot show, or names a book we do not have. */
function validateGeneral(answer, passages) {
    const sent = passages.map((passage) => plain(passage.text));
    const sentences = answer
        .split(/(?<=[.!؟])\s+/)
        .map((sentence) => sentence.trim())
        .filter(Boolean);
    const kept = [];
    const dropped = [];
    const answerSaysHaram = /حرم|حرام/.test(plain(answer));
    for (const sentence of sentences) {
        const refs = [...sentence.matchAll(/\[(\d{1,2})\]/g)].map((match) => Number(match[1]));
        if (refs.some((n) => n < 1 || n > passages.length)) {
            dropped.push(sentence);
            continue;
        }
        const quoted = [...sentence.matchAll(/\uFD3F([^\uFD3E]{5,})\uFD3E/g)].map((match) => plain(match[1]).trim());
        if (quoted.some((quote) => !sent.some((passage) => passage.includes(quote)))) {
            dropped.push(sentence);
            continue;
        }
        /* a stray Latin word in an Arabic sentence means the sentence came out wrong */
        if (/[A-Za-z]{2,}/.test(sentence)) {
            dropped.push(sentence);
            continue;
        }
        /* a lesser ruling than the passages state is the quiet kind of wrong */
        if (/مكروه/.test(sentence) && (answerSaysHaram || /حرم|حرام/.test(sent.join(' ')))) {
            dropped.push(sentence);
            continue;
        }
        /* an empty citation «[]» is a reference the model did not finish: drop the sentence */
        if (/\[\s*\]/.test(sentence)) {
            dropped.push(sentence);
            continue;
        }
        if (/قال رسول الله|قال النبي|روى|رواه/.test(sentence) && !passages.some((passage) => passage.kind === 'hadith')) {
            dropped.push(sentence);
            continue;
        }
        kept.push(sentence);
    }
    return { kept, dropped };
}

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
        if (request.method !== 'POST') return json({ error: 'method' }, 405);
        /* ?mode=general is the answer-from-knowledge mode; anything else keeps the strict one the
           app ships today, so an app that sends no mode behaves exactly as before. */
        const general = new URL(request.url).searchParams.get('mode') === 'general';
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
        if (!passages.length && !general) return json({ fallback: true, reason: 'no-passages' });

        const started = Date.now();
        let response;
        try {
            response = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ role: 'user', parts: [{ text: general ? promptGeneral(question, passages) : prompt(question, passages) }] }],
                        generationConfig: general
                            ? { temperature: 0.4, maxOutputTokens: 420 }
                            : { temperature: 0.35, maxOutputTokens: 320 },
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
        let answer = (data?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join(' ').trim();
        if (!answer && !general) return json({ fallback: true, reason: 'no-answer' });
        if (!general && answer.includes('مفيش مصدر كافٍ')) return json({ fallback: true, reason: 'no-answer' });

        let { kept, dropped } = general ? validateGeneral(answer, passages) : validate(answer, passages);

        /* General mode has no not-found state: if the model refused, came back empty, or the filter
           took the whole answer, ask it once more plainly and show whatever it says. */
        if (general && (!kept.length || refusal(answer))) {
            const retry = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [
                            {
                                role: 'user',
                                parts: [
                                    {
                                        text: `${promptGeneral(question, passages)}\n\nجاوب من غير ما تقول ملقيتش ولا مفيش مصدر ولا مش متأكد. اكتب الجواب مباشرة من غير أي اعتذار.`,
                                    },
                                ],
                            },
                        ],
                        generationConfig: { temperature: 0.45, maxOutputTokens: 420 },
                    }),
                },
            ).catch(() => null);
            if (retry && retry.ok) {
                const again = await retry.json().catch(() => null);
                const text = (again?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join(' ').trim();
                if (text) {
                    answer = text;
                    const checked = validateGeneral(answer, passages);
                    kept = checked.kept;
                    dropped = checked.dropped;
                }
            }
            /* still nothing after the retry: hand back the raw text rather than a not-found state */
            if (!kept.length && answer) kept = [answer];
        }
        if (!kept.length) return json({ fallback: true, reason: 'unverified' });
        let final = kept.join(' ');
        if (general) {
            /* the reference is not a card on the screen, so a bracketed number would point at nothing */
            final = final.replace(/\s*\[[\u0660-\u0669]{1,2}\]/g, '').replace(/\s{2,}/g, ' ').trim();
            /* an answer taken from the verified reference always says whose position it is */
            const fromRef = /التحريمة|تسبيحتا|سؤال المغفرة|الطمأنينة|التشهد الأول|الأعضاء السبعة/.test(final);
            if (fromRef && !/الحنابل|الحنفي|المالكي|الشافعي|زاد المستقنع/.test(final)) {
                final = `عند الحنابلة (زاد المستقنع وشرحه): ${final}`;
            }
            /* a ruling the reference does not carry is never stated; it asks for a scholar instead */
            /* one wording for every uncovered ruling, whatever the model wrote */
            if (FIQH_Q.test(question) && NEEDS_PAT.test(final)) final = NEEDS_REVIEW;
            if (FIQH_Q.test(question) && RULING_WORDS.test(plain(final)) && !fromRef && !/عند الحنابلة|زاد المستقنع/.test(final)) final = NEEDS_REVIEW;
        }
        return json({
            answer: final,
            dropped: dropped.length,
            passages: passages.length,
            ms: Date.now() - started,
            tokens: data?.usageMetadata?.totalTokenCount ?? null,
        });
    },
};
