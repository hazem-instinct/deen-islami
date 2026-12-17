// Checks the prophets corpus against the Quran text that ships in the app.
//
// Two things are verified, and both matter: every surah name resolves to a real surah, and every
// verse quoted inside a paragraph is really inside the verses that paragraph cites. A citation
// that points at the wrong ayah is worse than no citation, so this runs before a release.
import fs from 'node:fs';

const quran = JSON.parse(fs.readFileSync(new URL('../src/data/quran.json', import.meta.url), 'utf8'));
const corpus = JSON.parse(fs.readFileSync(new URL('../src/data/prophets.json', import.meta.url), 'utf8'));

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const latin = (text) => String(text).replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)));
// The shipped text is Uthmani rasm: it writes رءياك, الشيطن, الان where modern spelling has
// رؤياك, الشيطان, الآن. So comparison drops the weak letters and the hamza forms on both sides,
// which leaves the consonants that make the words recognisable.
const bare = (text) =>
    String(text)
        .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[ٱأإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/[^\u0621-\u064A\s]/g, '')
        .replace(/\s+/g, ' ')
        .trim();

// Consonants only, with runs of the same letter collapsed: the Uthmani rasm writes اليل where
// modern spelling has الليل, and that single difference of one ل would fail an honest quote.
const spine = (text) =>
    bare(text)
        .replace(/[اأإآوىيءئؤ\s]/g, '')
        .replace(/(.)\1+/g, '$1');

const surahByName = new Map();
for (const surah of quran.surahs) surahByName.set(bare(surah.name), surah);

function resolveSurah(name) {
    const key = bare(name);
    if (surahByName.has(key)) return surahByName.get(key);
    // «آل عمران» and the like differ only in the hamza the bare() step already flattened
    for (const [candidate, surah] of surahByName) if (candidate === key) return surah;
    return null;
}

function parseRef(ref) {
    const match = /^(.+?):\s*([٠-٩0-9]+)(?:\s*-\s*([٠-٩0-9]+))?$/.exec(ref.trim());
    if (!match) return null;
    return { name: match[1].trim(), from: Number(latin(match[2])), to: Number(latin(match[3] ?? match[2])) };
}

const quotes = (text) => [...String(text).matchAll(/«([^»]+)»/g)].map((m) => m[1]).filter((q) => bare(q).length >= 12);


/* The second guard: claims the Quran does not make. Each of these was a real error on a page at
   some point, or is the same class of error: a name the Quran never states, a detail that only
   lives in later retellings, or a description of a story called the name of its surah. */
const problems = [];

const FORBIDDEN = [
    'من صخرة',
    'قوم سدوم',
    'أهل نينوى',
    'أرض كنعان',
    'من هاجر',
    'من سارة',
    'زمزم',
    'كليم الله',
    'ابن أخي إبراهيم',
    'وسمّاها الله',
    'سماها الله «أحسن',
];

function guardText(where, text) {
    for (const phrase of FORBIDDEN) {
        if (String(text).includes(phrase)) problems.push(`${where}: «${phrase}» is not in the Quran and must not be stated as fact`);
    }
}

for (const prophet of corpus.prophets) {
    guardText(`${prophet.id} / short`, prophet.simple);
    guardText(`${prophet.id} / detailed`, prophet.detailed);
    if (prophet.note) guardText(`${prophet.id} / note`, prophet.note);
    if (prophet.full) {
        if (prophet.full.intro) guardText(`${prophet.id} / intro`, prophet.full.intro);
        for (const section of prophet.full.sections) {
            for (const para of section.paras) guardText(`${prophet.id} / ${section.title}`, para.text);
        }
    }
}

let checked = 0;
const unknownNames = new Set();

function checkParagraph(where, text, refs) {
    if (!refs || !refs.length) return;
    const ranges = [];
    for (const ref of refs) {
        const parsed = parseRef(ref);
        if (!parsed) {
            /* a hadith or a tafsir named as the source: nothing to check against the Quran text */
            if (/:/ .test(ref) === false) continue;
            continue;
        }
        const surah = resolveSurah(parsed.name);
        if (!surah) {
            unknownNames.add(parsed.name);
            problems.push(`${where}: no surah called «${parsed.name}»`);
            continue;
        }
        if (parsed.from < 1 || parsed.to > surah.count || parsed.from > parsed.to) {
            problems.push(`${where}: ${ref} is outside ${surah.name} (${surah.count} verses)`);
            continue;
        }
        ranges.push({ surah, parsed });
    }
    if (!ranges.length) return;
    const spanWords = ranges.flatMap(({ surah, parsed }) =>
        surah.ayahs.slice(parsed.from - 1, parsed.to).flatMap((ayah) => bare(ayah).split(' ').map(spine).filter(Boolean)),
    );
    const spanSet = new Set(spanWords);
    for (const quote of quotes(text)) {
        const words = bare(quote).split(' ').map(spine).filter((word) => word.length >= 2);
        if (!words.length) continue;
        const missing = words.filter((word) => !spanSet.has(word));
        checked += 1;
        const share = missing.length / words.length;
        if (share > 0.12) {
            problems.push(`${where}: the quote «${quote.slice(0, 40)}…» does not sit in ${refs.join('، ')} (${missing.length} of ${words.length} words are not there)`);
        }
    }
}


for (const prophet of corpus.prophets) {
    if (!prophet.full) continue;
    for (const section of prophet.full.sections) {
        for (const para of section.paras) checkParagraph(`${prophet.id} / ${section.title}`, para.text, para.sources);
    }
}

if (unknownNames.size) console.log('surah names that did not resolve:', [...unknownNames].join('، '));
if (problems.length) {
    for (const problem of problems) console.log('FAIL', problem);
    console.log(`\n${problems.length} problem(s), ${checked} quote(s) checked.`);
    process.exit(1);
}
console.log(`the prophets corpus matches the Quran text: ${checked} quote(s) checked against the verses they cite.`);
