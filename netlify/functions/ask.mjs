/**
 * The «اسأل» backend for دينك اسلامي.
 *
 * Nothing here writes wording of its own. It retrieves from a fixed list of sources and
 * returns their words with their references:
 *
 *   1. api.quran.com — search, then tafsirs: التفسير الميسر (16), تفسير القرطبي (90),
 *      تفسير ابن كثير (14), تفسير الطبري (15). The classical works are where the imams'
 *      positions and the madhhab differences are stated, and each passage is returned
 *      verbatim with the work named.
 *   2. hadeethenc.com — الموسوعة الحديثية of الدرر السنية: the matn, the attribution, the
 *      printed reference and the scholarly explanation. Indexed at build time into
 *      ./_data/hadith.mjs, because that source has no search endpoint.
 *
 * A verse or a tafsir passage is shown only when the question's own content words occur in
 * it. Nothing that qualifies is dropped silently: the screen shows the hadith alone rather
 * than a verse that is merely nearby.
 *
 * There is no fatwa source in the list. The screen says so instead of implying one.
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
    'عند الجمهور', 'وقال الجمهور', 'الجمهور',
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
        'حول', 'على', 'تقول', 'اذا', 'حتي', 'قد', 'لا', 'لم', 'لن', 'به', 'بها', 'فيه', 'فيها', 'بين', 'عند',
    ].map(normalizeArabic),
);

const plain = (html) =>
    String(html || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

const lead = (text, max = 480) => (text.length > max ? `${text.slice(0, max)}…` : text);

/* ---------------------------------------------------------------- the question's words */

/** The words that carry the topic, without the ones every question has. */
function contentWords(question) {
    return normalizeArabic(question)
        .split(' ')
        .filter((word) => word.length > 2 && !STOP.has(word));
}

const wordBag = (text) => new Set(normalizeArabic(text).split(' ').filter(Boolean));

/**
 * How many of the question's words actually occur in this text, as the same word.
 * «الغيبة» must not be answered by a verse about «الغيب», so the match keeps the article:
 * a bare question word matches the text's definite form, never the other way round.
 */
const countWords = (text, words) => {
    const bag = wordBag(text);
    return words.filter(
        (word) =>
            bag.has(word) ||
            bag.has(`ال${word}`) ||
            /* «وبالوالدين» still holds «الوالدين»; the letter before it is a prefix, not a new word. */
            (word.length >= 4 && [...bag].some((entry) => entry.endsWith(word))),
    ).length;
};

/* ---------------------------------------------------------------- hadith index */

let INDEX = null;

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
    const words = contentWords(question);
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

/* ---------------------------------------------------------------- quran + tafsir */

async function getJson(url) {
    try {
        const response = await fetch(url, {
            headers: { Accept: 'application/json' },
            signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) return null;
        return await response.json();
    } catch {
        return null;
    }
}

/** Quran.com's own search, used only to find verses worth fetching a tafsir for. */
async function searchVerses(words) {
    if (!words.length) return [];
    const data = await getJson(`${QURAN}/search?q=${encodeURIComponent(words.join(' '))}&size=6`);
    const results = Array.isArray(data?.search?.results) ? data.search.results : [];
    return results.map((item) => {
        const [s, a] = String(item?.verse_key || '').split(':').map(Number);
        return { s, a, t: plain(item?.text) };
    }).filter((item) => Number.isInteger(item.s) && Number.isInteger(item.a));
}

async function tafsir(work, key) {
    const data = await getJson(`${QURAN}/tafsirs/${work.id}/by_ayah/${key}`);
    const text = plain(data?.tafsir?.text);
    if (text.length < 40) return null;
    return { work: work.name, text };
}

/** The sentences of a passage that actually contain the question's words. */
function matchingSentences(text, words, max = 2) {
    const sentences = text.split(/(?<=[.؟!؛])\s+/).filter((sentence) => sentence.length >= 50);
    const picked = [];
    for (const sentence of sentences) {
        if (!countWords(sentence, words)) continue;
        picked.push(sentence.length > 420 ? `${sentence.slice(0, 420)}…` : sentence);
        if (picked.length >= max) break;
    }
    return picked;
}

/** The sentences that name a madhhab or one of the four imams. */
function schoolSentences(text, max = 2) {
    const sentences = text.split(/(?<=[.؟!؛])\s+/);
    const picked = [];
    for (const sentence of sentences) {
        if (sentence.length < 60) continue;
        if (!SCHOOLS.some((name) => sentence.includes(name))) continue;
        picked.push(sentence.length > 420 ? `${sentence.slice(0, 420)}…` : sentence);
        if (picked.length >= max) break;
    }
    return picked;
}

/* ---------------------------------------------------------------- handler */

export default async (request) => {
    const origin = request.headers.get('origin') || '';
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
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

    const words = contentWords(question);

    const fromApp = (Array.isArray(payload?.ayahs) ? payload.ayahs : [])
        .slice(0, 3)
        .map((item) => ({ s: Number(item?.s), a: Number(item?.a), t: String(item?.t ?? '').slice(0, 600) }))
        .filter((item) => Number.isInteger(item.s) && Number.isInteger(item.a) && item.s >= 1 && item.s <= 114);

    const searched = await searchVerses(words);

    /* The app's own matches first, then Quran.com's, without duplicates. */
    const seen = new Set();
    const candidates = [];
    for (const item of [...fromApp, ...searched]) {
        const key = `${item.s}:${item.a}`;
        if (seen.has(key)) continue;
        seen.add(key);
        candidates.push(item);
        if (candidates.length >= 5) break;
    }

    const [maysirAll, hadith] = await Promise.all([
        Promise.all(candidates.map((item) => tafsir(WORKS.maysir, `${item.s}:${item.a}`))),
        Promise.resolve(searchHadith(question)),
    ]);

    /* A verse counts only when the question's words are in the verse or in its tafsir. */
    const qualified = candidates
        .map((item, position) => {
            const summary = maysirAll[position]?.text || '';
            const score = Math.max(countWords(item.t, words), countWords(summary, words));
            return { item, summary, score };
        })
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 2);

    const classical = await Promise.all(
        qualified.map(async (entry) => {
            const key = `${entry.item.s}:${entry.item.a}`;
            const found = await Promise.all(
                [WORKS.qurtubi, WORKS.ibnKathir, WORKS.tabari].map((work) => tafsir(work, key)),
            );
            return found
                .filter(Boolean)
                .map((work) => ({
                    work: work.work,
                    lead: lead(work.text),
                    schools: schoolSentences(work.text),
                    matched: matchingSentences(work.text, words),
                }))
                /* A work is shown only when its own words contain the question's words. */
                .filter((work) => work.matched.length > 0)
                .map((work) => ({ ...work, lead: work.matched[0] }));
        }),
    );

    const quran = qualified.map((entry, position) => ({
        s: entry.item.s,
        a: entry.item.a,
        text: entry.item.t,
        summary: countWords(entry.summary, words) ? lead(entry.summary, 700) : '',
        classical: classical[position],
        score: entry.score,
    }));

    /* The answer block is the sources' own words, each with the work it came from. */
    const shown = hadith.map((item) => ({ ...item, r: shortRef(item.r) }));
    const answer = [];
    const topVerse = quran.find((item) => item.summary && item.score >= 2);
    if (topVerse) {
        answer.push({ n: 1, from: `${WORKS.maysir.name} — ${topVerse.s}:${topVerse.a}`, text: topVerse.summary });
    }
    const topHadith = shown.find((item) => item.e);
    if (topHadith) {
        answer.push({
            n: answer.length + 1,
            from: `شرح الحديث — ${topHadith.r || 'الموسوعة الحديثية'}`,
            text: lead(topHadith.e, 700),
        });
    }

    const found = answer.length > 0 || quran.length > 0 || shown.length > 0;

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

function cors(origin) {
    return {
        'Access-Control-Allow-Origin': ALLOWED.test(origin || '') ? origin : CORS_FALLBACK,
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '86400',
        'Content-Type': 'application/json; charset=utf-8',
    };
}

const reply = (body, status, origin) =>
    new Response(JSON.stringify(body), { status, headers: cors(origin) });
