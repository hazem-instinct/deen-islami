/**
 * The «اسأل» backend for دينك اسلامي.
 *
 * Nothing here writes wording of its own. It retrieves from a fixed list of sources and
 * returns their words with their references:
 *
 *   1. api.quran.com tafsirs — التفسير الميسر (16), تفسير القرطبي (90), تفسير ابن كثير (14),
 *      تفسير الطبري (15). The classical works are where the imams' positions and the
 *      madhhab differences are stated, and each passage is returned verbatim with the
 *      work named.
 *   2. hadeethenc.com — الموسوعة الحديثية of الدرر السنية: the matn, the grade, the
 *      attribution, the printed reference and the scholarly explanation. Indexed at build
 *      time into ./_data/hadith.mjs, because that source has no search endpoint.
 *
 * There is no fatwa source in the list. The screen says so instead of implying one.
 *
 * Request: POST { question: string, ayahs?: [{s,a}] }
 * The ayahs are the verses the app matched in the Quran text it ships with; the function
 * adds the tafsir works and the hadith. If none are sent it does not search the Quran text
 * itself, because Quran.com's search matches words, not questions.
 */

import corpus from './_data/hadith.mjs';

const QURAN = 'https://api.quran.com/api/v4';

const ALLOWED = /^https:\/\/hazem-instinct\.github\.io$/;
const CORS_FALLBACK = 'https://hazem-instinct.github.io';

const WORKS = {
    maysir: { id: 16, name: 'التفسير الميسر' },
    qurtubi: { id: 90, name: 'تفسير القرطبي' },
    ibnKathir: { id: 14, name: 'تفسير ابن كثير' },
    tabari: { id: 15, name: 'تفسير الطبري' },
};

/* The words that carry a madhhab position inside a tafsir passage. */
const SCHOOLS = [
    'مالك', 'الشافعي', 'الشافعى', 'أبو حنيفة', 'ابو حنيفة', 'أحمد بن حنبل', 'الحنفية', 'الحنفيه',
    'المالكية', 'المالكيه', 'الشافعية', 'الشافعيه', 'الحنابلة', 'الحنابله', 'الظاهرية', 'الظاهريه',
    'عند الجمهور', 'وقال الجمهور', 'الجمهور', 'الجمهور',
];

const MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ALEF = /[\u0622\u0623\u0625\u0671]/g;

function normalizeArabic(input) {
    return String(input || '')
        .replace(MARKS, '')
        .replace(ALEF, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/[^\u0621-\u064A\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

const STOP = new Set(
    [
        'من', 'في', 'علي', 'عن', 'الي', 'هل', 'ما', 'ماذا', 'لماذا', 'كيف', 'متي', 'اين', 'اي', 'هو', 'هي', 'هم',
        'التي', 'الذي', 'الذين', 'ان', 'انه', 'كان', 'كانت', 'يكون', 'هذا', 'هذه', 'ذلك', 'تلك', 'كل', 'بعض', 'او',
        'و', 'ثم', 'لكن', 'حكم', 'حكمه', 'يجوز', 'جائز', 'حرام', 'حلال', 'واجب', 'سنه', 'مكروه', 'مباح', 'شرع',
        'اسلام', 'المسلم', 'شخص', 'واحد', 'شي', 'شيء', 'افعل', 'يعمل', 'اعمل', 'قال', 'يقول', 'الله', 'السؤال',
        'حول', 'على', 'افعل', 'تقول', 'يقول', 'اذا', 'حتي', 'قد', 'لا', 'لم', 'لن', 'به', 'بها', 'فيه', 'فيها',
    ].map(normalizeArabic),
);

const plain = (html) =>
    String(html || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const headers = (origin) => ({
    'Access-Control-Allow-Origin': ALLOWED.test(origin || '') ? origin : CORS_FALLBACK,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Content-Type': 'application/json; charset=utf-8',
});

const reply = (body, status, origin) =>
    new Response(JSON.stringify(body), { status, headers: headers(origin) });

/* ---------------------------------------------------------------- hadith index */

let INDEX = null;

/** Built once per instance: the normalized text every search runs against. */
function index() {
    if (INDEX) return INDEX;
    INDEX = corpus.map((row) => ({
        row,
        matn: normalizeArabic(row.m),
        full: normalizeArabic(`${row.m} ${row.e} ${row.c}`),
    }));
    return INDEX;
}

function searchHadith(question, limit = 3) {
    const words = normalizeArabic(question)
        .split(' ')
        .filter((word) => word.length > 2 && !STOP.has(word));
    if (!words.length) return [];
    const scored = [];
    for (const item of index()) {
        let score = 0;
        let inMatn = 0;
        for (const word of words) {
            if (item.matn.includes(word)) {
                score += 3;
                inMatn += 1;
            } else if (item.full.includes(word)) {
                score += 1;
            }
        }
        if (!inMatn) continue;
        score += inMatn * 2;
        scored.push({ score, item });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, limit).map(({ item, score }) => ({ ...item.row, score }));
}

/* ---------------------------------------------------------------- quran + tafsir */

async function tafsir(work, key) {
    try {
        const response = await fetch(`${QURAN}/tafsirs/${work.id}/by_ayah/${key}`, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) return null;
        const data = await response.json();
        const text = plain(data?.tafsir?.text);
        if (text.length < 40) return null;
        return { work: work.name, text };
    } catch {
        return null;
    }
}

/** The sentences of a classical passage that name a madhhab or one of the four imams. */
function schoolSentences(text, max = 2) {
    const sentences = text.split(/(?<=[.؟!])\s+/);
    const picked = [];
    for (const sentence of sentences) {
        if (sentence.length < 60) continue;
        if (!SCHOOLS.some((name) => sentence.includes(name))) continue;
        picked.push(sentence.length > 420 ? `${sentence.slice(0, 420)}…` : sentence);
        if (picked.length >= max) break;
    }
    return picked;
}

const lead = (text, max = 480) => (text.length > max ? `${text.slice(0, max)}…` : text);

/** The printed reference, cut to the part that identifies the hadith: work, volume, number. */
function shortRef(reference) {
    const parts = String(reference || '')
        .split('،')
        .map((part) => part.trim())
        .filter(Boolean);
    if (!parts.length) return '';
    let out = parts[0];
    for (const part of parts.slice(1)) {
        if (!/\(\s*\d/.test(part)) continue;
        if (`${out}، ${part}`.length > 90) break;
        out = `${out}، ${part}`;
    }
    return out.length > 90 ? `${out.slice(0, 90)}…` : out;
}

/* ---------------------------------------------------------------- handler */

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

    const question = String(payload?.question ?? '').slice(0, 300).trim();
    if (!question) return reply({ error: 'empty' }, 400, origin);

    const ayahs = (Array.isArray(payload?.ayahs) ? payload.ayahs : [])
        .slice(0, 3)
        .map((item) => ({ s: Number(item?.s), a: Number(item?.a), t: String(item?.t ?? '').slice(0, 600) }))
        .filter((item) => Number.isInteger(item.s) && Number.isInteger(item.a) && item.s >= 1 && item.s <= 114);

    const wanted = [];
    for (const ayah of ayahs) {
        const key = `${ayah.s}:${ayah.a}`;
        wanted.push(tafsir(WORKS.maysir, key).then((found) => ({ ayah, found })));
        if (ayah === ayahs[0]) {
            for (const work of [WORKS.qurtubi, WORKS.ibnKathir]) {
                wanted.push(tafsir(work, key).then((found) => ({ ayah, found })));
            }
        }
    }
    const [tafsirs, hadith] = await Promise.all([Promise.all(wanted), Promise.resolve(searchHadith(question))]);

    const quran = ayahs.map((ayah) => {
        const key = `${ayah.s}:${ayah.a}`;
        const mine = tafsirs.filter((entry) => entry.found && `${entry.ayah.s}:${entry.ayah.a}` === key);
        const maysir = mine.find((entry) => entry.found.work === WORKS.maysir.name);
        const classical = mine
            .filter((entry) => entry.found.work !== WORKS.maysir.name)
            .map((entry) => ({
                work: entry.found.work,
                lead: lead(entry.found.text),
                schools: schoolSentences(entry.found.text),
            }));
        return {
            s: ayah.s,
            a: ayah.a,
            text: ayah.t,
            summary: maysir ? lead(maysir.found.text, 700) : '',
            classical,
        };
    });

    /* The answer block is the sources' own words, in their order, each with its number. */
    const answer = [];
    const words = normalizeArabic(question)
        .split(' ')
        .filter((word) => word.length > 2 && !STOP.has(word));
    /* The ayah leads the answer only when the question's own words land in it twice over;
       a single shared word is how "الغيبة" ends up answered by a verse about "الغيب". */
    const bare = (word) => word.replace(/^ال/, '');
    const asked = words.map(bare);
    const scored = quran
        .filter((item) => item.summary)
        .map((item, order) => {
            const bag = new Set(normalizeArabic(`${item.text} ${item.summary}`).split(' ').filter(Boolean).map(bare));
            const hits = asked.filter((word) => bag.has(word)).length;
            return { item, order, hits };
        })
        .sort((a, b) => b.hits - a.hits || a.order - b.order);
    const first = scored.length && scored[0].hits >= 2 ? scored[0].item : null;
    if (first) answer.push({ n: 1, from: `${WORKS.maysir.name} — ${first.s}:${first.a}`, text: first.summary });
    const shown = hadith.map((item) => ({ ...item, r: shortRef(item.r) }));
    const topHadith = shown.find((item) => item.e);
    if (topHadith) {
        answer.push({
            n: answer.length + 1,
            from: `شرح الحديث — ${topHadith.r || 'الموسوعة الحديثية'}`,
            text: lead(topHadith.e, 700),
        });
    }

    const found = answer.length > 0 || quran.some((item) => item.classical.length) || hadith.length > 0;

    return reply(
        {
            question,
            answer,
            quran,
            hadith: shown,
            found,
            disclaimer: 'ده اللي في المصادر اللي فوق، مش فتوى. ولو المسألة تخصك، اسأل شيخ موثوق.',
            fatwa: 'مفيش عندي مصدر فتوى معتمد أربطه بيه، فالتطبيق ما بيدّيش فتاوى.',
            grade: 'الموسوعة الحديثية بتدّي العزو والمرجع، ومش بتحدد درجة لكل حديث، فمفيش درجة مكتوبة هنا. مفيش تصحيح ولا تضعيف من عندي.',
            sources: {
                quran: 'api.quran.com — التفسير الميسر، تفسير القرطبي، تفسير ابن كثير، تفسير الطبري',
                hadith: 'الموسوعة الحديثية — الدرر السنية (hadeethenc.com)',
            },
        },
        200,
        origin,
    );
};
