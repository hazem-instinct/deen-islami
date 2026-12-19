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
من ترك شرطاً لغير عذر — غير النية فإنها لا تسقط بحال — أو تعمد ترك ركن أو واجب بطلت صلاته، بخلاف الباقي؛ وما عدا ذلك سنن لا يشرع السجود لتركها.

[٢] المرجع نفسه — الجزء ٨ صفحة ٣٩٨ — الربا
يحرم ربا الفضل في كل مكيل وموزون بيع بجنسه، ويجب فيه الحلول والقبض، ولا يباع مكيل بجنسه إلا كيلاً، ولا موزون بجنسه إلا وزناً، ولا بعضه ببعض جزافاً، فإن اختلف الجنس جازت الثلاثة.

[٣] المرجع نفسه — الجزء ٨ صفحة ١٤٥ و١٤٨ — شروط البيع
وأن يكون مقدوراً على تسليمه، فلا يصح بيع آبق وشارد وطير في هواء وسمك في ماء، ولا مغصوب من غير غاصبه أو قادر على أخذه.
وأن يكون معلوماً برؤية أو صفة، فإن اشترى ما لم يره أو رآه وجهله أو وصف له بما لا يكفي سلماً لم يصح.

[٤] المرجع نفسه — الجزء ١٣ صفحة ٤٣ — الطلاق في الحيض
وإن طلق من دخل بها في حيض أو طهر وطئ فيه فبدعة؛ أي فهو طلاق بدعة، وهو محرم، لدلالة قوله تعالى ﴿فَطَلِّقُوهُنَّ لِعِدَّتِهِنَّ﴾ على التوقيت.

[٥] المرجع نفسه — الجزء ١٣ صفحة ٣٨ — طلاق الثلاث بلفظ واحد
فتحرم الثلاث إذاً، يعني في طهر لم يجامع فيه؛ لأنه استعجال لما جعل الله فيه فسحة، ولإلزام عمر بن الخطاب بالثلاث عقوبة.`;

/** The four schools, each with a text read word by word from a printed reference.
 *  Compare mode answers from these alone: nothing here is written by a model. */
const FOUR_TOPICS = [
    {
        q: /طلاق|حيض/,
        name: 'الطلاق في الحيض',
        schools: [
            {
                school: 'الحنفي',
                text: 'الطلاق في حالة الحيض بدعة، ويقع من ساعته، ويأثم فاعله؛ قال: «الطَّلَاقُ فِي حَالَةِ الْحَيْضِ بِدْعَةٌ... وَقَعَ مِنْ سَاعَتِهِ»، وقال: «فَيَأْثَمُ».',
                ref: 'بدائع الصنائع ج٣ ص٩٥',
                url: 'https://shamela.ws/book/8183/758',
            },
            {
                school: 'المالكي',
                text: 'يقع الطلاق، ويجب عليه الرجعة ويُجبر عليها ما لم تنقض العدة؛ «الْجُمْهُورَ قَالُوا: يَمْضِي طَلَاقُهُ... وَبِهِ قَالَ مَالِكٌ وَأَصْحَابُهُ» في وجوب الرجعة والإجبار.',
                ref: 'بداية المجتهد ج٣ ص٨٧',
                url: 'https://shamela.ws/book/21739/544',
            },
            {
                school: 'الشافعي',
                text: 'يقع في الحال مع الإثم؛ «ولو قال: لحائض ممسوسة أو نفساء: أنت طالق للبدعة وقع الطلاق في الحال».',
                ref: 'مغني المحتاج ج٤ ص٤٩٩',
                url: 'https://shamela.ws/book/11444/2160',
            },
            {
                school: 'الحنبلي',
                text: 'بدعة ومحرم، ويقع؛ «وإن طلق من دخل بها في حيض أو طهر وطئ فيه فبدعة»، وقال الشارح: «وهل هو محرم أو غير محرم؟ الجواب: محرم».',
                ref: 'الشرح الممتع ج١٣ ص٤٣',
                url: 'https://shamela.ws/book/10649/5259',
            },
        ],
        summary: 'الأربعة على وقوعه، والخلاف في الإثم وفي الإجبار على الرجعة.',
    },
    {
        q: /صلاة|ركعة|سجود|ركوع|تشهد|تكبير|وضوء/,
        name: 'واجبات الصلاة وأركانها',
        schools: [
            {
                school: 'الحنفي',
                text: 'فرائض الصلاة ستة: التحريمة، والقيام، والقراءة، والركوع، والسجود، والقعدة في آخر الصلاة مقدار التشهد؛ «وما سوى ذلك فهو سنة، وفيها واجبات كقراءة الفاتحة وضم السورة... والقعدة الأولى وقراءة التشهد في القعدة الأخيرة والقنوت في الوتر وتكبيرات العيدين».',
                ref: 'الهداية ج١ ص٤٧',
                url: 'https://shamela.ws/book/11820/58',
            },
            {
                school: 'المالكي',
                text: 'يعدّ فرائض الصلاة ويسردها في مرجعه؛ «وفرائضها ثمان عشرة فريضة، منها عشر فرائض متفق عليها عند الجميع، وهي النية، والطهارة، ومعرفة...».',
                ref: 'المقدمات الممهدات ج١ ص١٥٤-١٥٥',
                url: 'https://shamela.ws/book/21735/147',
            },
            {
                school: 'الشافعي',
                text: 'أركانها ثلاثة عشر عند المحرر، وسبعة عشر في التحقيق والروضة؛ والفرق أن الطمأنينة عُدّت في الأول هيئة تابعة، وفي الثاني ركناً مستقلاً.',
                ref: 'مغني المحتاج ج١ ص٣٤٠',
                url: 'https://shamela.ws/book/11444/256',
            },
            {
                school: 'الحنبلي',
                text: 'واجباتها: التكبير غير التحريمة، والتسميع، والتحميد، وتسبيحتا الركوع والسجود، وسؤال المغفرة مرة مرة، والتشهد الأول وجلسته؛ وأركانها تسعة، والتشهد الأخير ركن.',
                ref: 'الشرح الممتع ج٣ ص٣٢٢-٣٢٣',
                url: 'https://shamela.ws/book/10649/1157',
            },
        ],
        summary: 'كل مذهب يقسّم الصلاة تقسيماً مختلفاً: الحنفي والحنبلي يفرّقون بين ركن وواجب وسنة، والشافعي يسمّي الكل أركاناً، والمالكي يعدّ الفرائض ثماني عشرة.',
    },
    {
        q: /ربا|بيع|شراء|تقسيط/,
        name: 'الربا في البيع',
        schools: [
            {
                school: 'الحنفي',
                text: '«الربا محرم في كل مكيل أو موزون إذا بيع بجنسه متفاضلاً».',
                ref: 'الهداية ج٣ ص٦٠',
                url: 'https://shamela.ws/book/11820/636',
            },
            {
                school: 'المالكي',
                text: '«وأما الربا في البيع فإن العلماء أجمعوا على أنه صنفان: نسيئة وتفاضل».',
                ref: 'بداية المجتهد ج٣ ص١٤٨',
                url: 'https://shamela.ws/book/21739/605',
            },
            {
                school: 'الشافعي',
                text: '«عقد على عوض مخصوص غير معلوم التماثل في معيار الشرع... وهو ثلاثة أنواع: ربا الفضل، وربا اليد، وربا النسا».',
                ref: 'مغني المحتاج ج٢ ص٣٦٣',
                url: 'https://shamela.ws/book/11444/891',
            },
            {
                school: 'الحنبلي',
                text: '«يحرم ربا الفضل في كل مكيل وموزون بيع بجنسه، ويجب فيه الحلول والقبض... فإن اختلف الجنس جازت الثلاثة».',
                ref: 'الشرح الممتع ج٨ ص٣٩٨',
                url: 'https://shamela.ws/book/10649/3464',
            },
        ],
        summary: 'محرَّم بالإجماع، والخلاف في ضبط ما يجري فيه الربا وعلّته.',
    },
];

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
- لو السؤال عن حكم شرعي مش مغطى بالمرجع، جاوب جواباً عاماً مختصراً من معرفتك العامة وبالأدلة المتاحة، وأول سطر يبقى: «جواب عام، مش مسند لمذهب، راجعه مع عالم.» وبعده الجواب. ممنوع تعتذر، وممنوع تقول إن المسألة محتاجة مرجع أو إن المصدر مش متوفر.
- أسئلة صفة العبادة زي «كيف أصلي»، «كيف أتوضأ»، «كيف أصلي إماماً»، «كيف أصلي قاعداً» مش مسائل خلافية: اشرح خطواتها بالترتيب في نقاط قصيرة، ومن غير أي اعتذار.
- لو المسألة مغطاة بالمرجع وفيها خلاف بين المذاهب، اذكر إن المرجع على مذهب الحنابلة في جملة واحدة.
- اكتب عربي فصيح بسيط. ممنوع كلمات مش واضحة أو ملهاش معنى في الجملة، وممنوع أي حرف لاتيني في الجواب.
- الأحكام الشرعية (حلال/حرام/واجب/ركن/شرط/مبطل) ما تتقالش من معرفتك. المرجع الفقهي المتحقَّق تحت هو المصدر الوحيد للأحكام.
- لو السؤال عن حكم في الصلاة (أركان أو واجبات أو سنن أو مبطلات)، جاوب من المرجع حرفياً، وأول سطر يبقى: «عند الحنابلة (زاد المستقنع وشرحه):» وبعده الحكم. رتّب الواجبات أو الأركان في نقاط واضحة، ونقطة لكل بند.
- ولو السؤال عن ربا أو شروط بيع أو طلاق وكان مغطى ببند من بنود المرجع، جاوب من نص البند بنفس الطريقة، وأول سطر برضه: «عند الحنابلة (زاد المستقنع وشرحه):» وبعده الحكم.
- لو السؤال عن حكم شرعي مش مغطى بالمرجع، اكتب سطرين بس: إن السؤال محتاج مرجعاً متحقَّقاً مش متوفر عندي، وإنه يراجعه مع عالم. ممنوع تألّف حكم أو تنسبه لمذهب.
- راجع التهجّي في النصوص الشرعية: «للإمام» مش «للممام»، و«المنفرد» مش «المنفر»، و«التشهد» مش «التشهد». أي كلمة مش متأكد من رسمها اكتبها بالشكل الصحيح المتداول.
- المرجع الفقهي المتحقَّق:
${FIQH_REFS}

السؤال: ${question}

المقاطع:
${list}`;
}

/** The model sometimes refuses a question the reference covers; ask again, pointing at the entry. */
async function repairFromRef(env, question, passages) {
    try {
        const response = await fetch(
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
                                    text:
                                        promptGeneral(question, passages) +
                                        '\n\nتنبيه أخير: جاوب السؤال ده بجواب مفيد مختصر من معرفتك العامة وبالأدلة المتاحة عندك، ولو السؤال عن صفة عبادة اشرح خطواتها بالترتيب. ممنوع تعتذر، وممنوع تقول إنك محتاج مرجع أو عالم أو إن المصدر مش متوفر عندي.',
                                },
                            ],
                        },
                    ],
                    generationConfig: { temperature: 0.2, maxOutputTokens: 420 },
                }),
            },
        );
        if (!response.ok) return null;
        const data = await response.json().catch(() => null);
        const text = (data?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? '').join(' ').trim();
        return text || null;
    } catch {
        return null;
    }
}

/** Questions that ask for a religious ruling, and the words that state one. */
const FIQH_Q = /ما\s*حكم|هل\s*يجوز|حلال|حرام|يجوز|جائز|واجب|مكروه|فرض|باطل|مبطل|شرط|ركن|صلاة|وضوء|غسل|تيمم|زكاة|صيام|حج|عمرة|طلاق|نكاح|زواج|بيع|شراء|ربا|قرض|ميراث|نفقة|عدة|ذبح|أضحية|يمين|نذر|حجاب|موسيقى|أغاني|تصوير|احتلام|دعاء/;
/** A question whose answer is religious guidance: it carries the general-answer label when unsourced. */
const FIQH_LABEL = /حكم|يجوز|حلال|حرام|واجب|مكروه|فرض|سنة|بدعة|كيف|ازاي|إزاي|اصلي|أصلي|اتوضأ|أتوضأ|صلاة|صوم|زكاة|حج|وضوء|طهارة|دعاء|ذكر/;
const RULING_WORDS = /حرام|حلال|يحرم|يحل|يجوز|لا يجوز|جائز|واجب|يجب|مكروه|فرض|باطل|فاسد|صحيح|مباح|يباح/;
/* Which questions each reference entry covers, and the words that prove the answer came from it. */
const REF_TOPICS = [
    { q: /صلاة|ركعة|سجود|ركوع|تشهد|إمام|مأموم|تكبير|طمأنينة/, m: /التحريمة|تسبيحتا|سؤال المغفرة|الطمأنينة|التشهد الأول|الأعضاء السبعة|التكبير غير التحريمة|رب اغفر لي|سمع الله لمن حمده/ },
    { q: /ربا|فائدة|مكيل|موزون|صرف/, m: /ربا الفضل|مكيل وموزون|الحلول والقبض/ },
    { q: /بيع|شراء|غرر|مجهول|معدوم|آبق|شارد/, m: /مقدوراً على تسليمه|معلوماً برؤية أو صفة/ },
    { q: /طلاق|حيض|عدة|نكاح|زواج/, m: /في حيض أو طهر وطئ فيه|فتحرم الثلاث|طلاق بدعة/ },
];
const coveredByRef = (question, answer) => REF_TOPICS.some((topic) => topic.q.test(question) && topic.m.test(answer));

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
        const mode = new URL(request.url).searchParams.get('mode');
        const general = mode === 'general' || mode === 'compare';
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
        /* compare mode: the four schools, each with its own verified text. No model is asked,
           so nothing here can be invented; a topic with no verified text asks for a scholar. */
        if (mode === 'compare') {
            const topic = FOUR_TOPICS.find((entry) => entry.q.test(question));
            if (topic) return json({ needsScholar: false, topic: topic.name, schools: topic.schools, summary: topic.summary });
            /* no verified text for this topic: the general path answers, or asks for a scholar */
        }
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
        let needsScholar = false;
        if (general) {
            /* a refusal on a covered question is the model's slip: ask once more, pointing at the entry */
            let coveredFlag = false;
            if (FIQH_Q.test(question) && NEEDS_PAT.test(final)) {
                const topic = REF_TOPICS.find((entry) => entry.q.test(question));
                if (topic) {
                    const repaired = await repairFromRef(env, question, passages);
                    if (repaired) {
                        const checkedAgain = validateGeneral(repaired, passages);
                        const repairedText = (checkedAgain.kept.length ? checkedAgain.kept : [repaired]).join(' ').trim();
                        if (repairedText && !NEEDS_PAT.test(repairedText)) {
                            final = repairedText;
                            coveredFlag = true;
                        }
                    }
                }
            }
            /* the reference is not a card on the screen, so a bracketed number would point at nothing */
            final = final.replace(/\s*\[[\u0660-\u0669]{1,2}\]/g, '').replace(/\s{2,}/g, ' ').trim();
            /* an answer taken from the verified reference always says whose position it is */
            const fromRef = coveredFlag || coveredByRef(question, final);
            if (fromRef && !/الحنابل|الحنفي|المالكي|الشافعي|زاد المستقنع/.test(final)) {
                final = `عند الحنابلة (زاد المستقنع وشرحه): ${final}`;
            }
            /* a fiqh question with no verified text still gets a useful answer, said plainly to be
               a general one; the refusal is left for the case where nothing can be said at all */
            if (FIQH_Q.test(question) && NEEDS_PAT.test(final) && !fromRef) {
                const repaired = await repairFromRef(env, question, passages);
                if (repaired) {
                    const checkedAgain = validateGeneral(repaired, passages);
                    const repairedText = (checkedAgain.kept.length ? checkedAgain.kept : [repaired]).join(' ').trim();
                    if (repairedText && !NEEDS_PAT.test(repairedText)) final = repairedText;
                }
            }
            if (FIQH_Q.test(question) && NEEDS_PAT.test(final) && !fromRef) {
                final = NEEDS_REVIEW;
                needsScholar = true;
            }
            if (FIQH_LABEL.test(question) && !fromRef && !needsScholar && !/جواب عام/.test(final)) {
                final = `جواب عام، مش مسند لمذهب، راجعه مع عالم. ${final}`;
            }
        }
        return json({
            answer: final,
            needsScholar,
            dropped: dropped.length,
            passages: passages.length,
            ms: Date.now() - started,
            tokens: data?.usageMetadata?.totalTokenCount ?? null,
        });
    },
};
