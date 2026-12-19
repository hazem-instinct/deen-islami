/** The hadith collections: downloaded once per collection, then read with no connection.
 *
 * The corpus is hadith-api (github.com/fawazahmed0/hadith-api), Arabic editions, released into
 * the public domain under The Unlicense; the Arabic text there comes from sunnah.com. Nothing of
 * it ships inside the app: a collection is fetched the first time it is opened and kept in Cache
 * Storage, so the app stays small and a collection he never opens costs nothing.
 */

export type BookSource = {
    edition: string;
    pageUrl: string;
    licence: string;
    licenceUrl: string;
    changes: string;
    completeness: string;
};

export type Collection = {
    id: string;
    name: string;
    count: number;
    mb: string;
    graded: boolean;
    sizeLabel?: string;
    /** a book that ships with the app instead of coming from the hadith-api CDN */
    file?: string;
    /** the credit line a book from another source must show */
    credit?: string;
    /** where the text came from, what was changed, and how complete it is */
    source?: BookSource;
    /** what one numbered item is called on screen: a hadith, or a passage of prose */
    unit?: string;
};

export const COLLECTIONS: Collection[] = [
    { id: 'bukhari', name: 'صحيح البخاري', count: 7580, mb: '٨٫٥', graded: false, source: { edition: 'hadith-api، النسخة العربية ara-bukhari، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-bukhari.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '٧٥٨٠ من ٧٥٨٩ رقمًا، و٩ أرقام بلا نص في المصدر' } },
    { id: 'muslim', name: 'صحيح مسلم', count: 7360, mb: '٧٫٥', graded: false, source: { edition: 'hadith-api، النسخة العربية ara-muslim، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-muslim.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '٧٣٦٠ من ٧٥٦٣ رقمًا، و٢٠٣ أرقام بلا نص في المصدر' } },
    { id: 'abudawud', name: 'سنن أبي داود', count: 5272, mb: '٦٫١', graded: true, source: { edition: 'hadith-api، النسخة العربية ara-abudawud، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-abudawud.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '٥٢٧٢ من ٥٢٧٤ رقمًا، ورقمان بلا نص في المصدر' } },
    { id: 'tirmidhi', name: 'جامع الترمذي', count: 3924, mb: '٦٫١', graded: true, source: { edition: 'hadith-api، النسخة العربية ara-tirmidhi، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-tirmidhi.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '٣٩٢٤ من ٣٩٩٨ رقمًا، و٧٤ رقمًا بلا نص في المصدر' } },
    { id: 'nasai', name: 'سنن النسائي', count: 5679, mb: '٥٫٩', graded: true, source: { edition: 'hadith-api، النسخة العربية ara-nasai، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-nasai.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '٥٦٧٩ من ٥٧٦٥ رقمًا، و٨٦ رقمًا بلا نص في المصدر' } },
    { id: 'ibnmajah', name: 'سنن ابن ماجه', count: 4338, mb: '٤٫٥', graded: true, source: { edition: 'hadith-api، النسخة العربية ara-ibnmajah، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-ibnmajah.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '٤٣٣٨ من ٤٣٤٣ رقمًا، و٥ أرقام بلا نص في المصدر' } },
    { id: 'malik', name: 'موطأ مالك', count: 1829, mb: '١٫٨', graded: true, source: { edition: 'hadith-api، النسخة العربية ara-malik، ترقيم sunnah.com، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-malik.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر؛ بس المداخل اللي ملهاش نص بتتشال وقت التنزيل، ومفيش أي تحرير في النص.', completeness: '١٨٢٩ من ١٨٥٨ رقمًا، و٢٩ رقمًا بلا نص في المصدر' } },
];

/* The counts are what a reader can actually open: the editions carry numbering gaps that sunnah.com
   leaves without text (٩ in البخاري, ٢٠٣ in مسلم, ...), and an entry with no text is not a hadith
   the app can show, so it is dropped at download. The size is what the collection takes on the
   phone, measured off the stored body. */
/** Everything in one download, because search has to reach the whole corpus, not one book. */
export const TOTAL_COUNT = COLLECTIONS.reduce((sum, item) => sum + item.count, 0);
export const TOTAL_MB = '٤٠';

/** Books that are not one of the seven collections but open in the same reader: downloaded once,
 *  kept on the phone, read and searched with no connection. Same source, same licence. */
export const TEXTS: Collection[] = [
    { id: 'muhlikat', name: 'ربع المهلكات', count: 870, mb: '١٫٤', graded: false, file: 'assets/books/muhlikat.json', unit: 'مقطع', credit: 'ربع المهلكات من إحياء علوم الدين، أبو حامد الغزالي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=280384', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الكتب والأبواب؛ مفيش تحرير في النص.', completeness: '٨ كتب من ١٠ متاحة في نسخة ويكي مصدر، بترتيب المؤلف: عجائب القلب، رياضة النفس، كسر الشهوتين، آفات اللسان، ذم الغضب والحقد والحسد، ذم الدنيا، ذم البخل وحب المال، ذم الجاه والرياء. الناقص في المصدر: ذم الكبر والعجب (التاسع)، ذم الغرور (العاشر) — مالهاش نص عندنا، بتتقرأ على ghazali.org.' } },
    { id: 'qurtubi', name: 'الجامع لأحكام القرآن', count: 10508, mb: '١٠٫٧', graded: false, file: 'assets/books/qurtubi.json', unit: 'مقطع', credit: 'الجامع لأحكام القرآن، أبو عبد الله القرطبي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=488578', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الأبواب؛ مفيش تحرير في النص.', completeness: 'كل النص المتاح في نسخة ويكي مصدر: ١٠٥٠٨ مقاطع في ٤٢٨ بابًا.' } },
    { id: 'ihya', name: 'إحياء علوم الدين', count: 2232, mb: '٤٫٥', graded: false, file: 'assets/books/ihya.json', unit: 'مقطع', credit: 'إحياء علوم الدين، أبو حامد الغزالي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=280384', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الأبواب؛ مفيش تحرير في النص.', completeness: 'كل النص المتاح في نسخة ويكي مصدر: ٢٨ كتابًا من ٤٠ (٢٢٣٢ مقطعًا). الأرباع الناقصة مش موجودة في المصدر.' } },
    { id: 'lumaa', name: 'لمعة الاعتقاد', count: 68, mb: '٣٠ ك.ب', graded: false, file: 'assets/books/lumaa.json', unit: 'مقطع', credit: 'لمعة الاعتقاد الهادي إلى سبيل الرشاد، ابن قدامة المقدسي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=434348', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الأبواب؛ مفيش تحرير في النص.', completeness: 'المتن كامل كما في نسخة ويكي مصدر: ٦٨ مقطعًا.' } },
    { id: 'bidaya', name: 'بداية المجتهد', count: 1350, mb: '٢٫٨', graded: false, file: 'assets/books/bidaya2.json', unit: 'مقطع', credit: 'بداية المجتهد ونهاية المقتصد، ابن رشد الحفيد.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=136187', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الأبواب؛ مفيش تحرير في النص.', completeness: 'كل النص المتاح في نسخة ويكي مصدر: ٢١ كتابًا (١٣٥٠ مقطعًا). الكتاب مش كامل على ويكي مصدر، والكتب الناقصة مش موجودة.' } },
    { id: 'rawda', name: 'الروضة الندية شرح الدرر البهية', count: 2272, mb: '٣٫٢', graded: false, file: 'assets/books/rawda.json', unit: 'مقطع', credit: 'الروضة الندية شرح الدرر البهية، محمد بن علي الشوكاني.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=87359', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الأبواب؛ مفيش تحرير في النص.', completeness: 'كل النص المتاح في نسخة ويكي مصدر: ٢٢٧٢ مقطعًا في ٩٥ بابًا.' } },
    { id: 'halabiyya', name: 'السيرة الحلبية', count: 15153, mb: '١٢٫٩', graded: false, file: 'assets/books/halabiyya.json', unit: 'مقطع', credit: 'السيرة الحلبية (إنسان العيون في سيرة الأمين المأمون)، علي بن برهان الدين الحلبي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=280549', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص على الأبواب؛ مفيش تحرير في النص.', completeness: 'كل النص المتاح في نسخة ويكي مصدر: ١٥١٥٣ مقطعًا في ١٦٢ بابًا، من أول الكتاب لآخره.' } },
    { id: 'nawawi', name: 'الأربعون النووية', count: 42, mb: '٠', graded: false, sizeLabel: '٤٠ ك.ب', source: { edition: 'hadith-api، النسخة العربية ara-nawawi، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-nawawi.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر، من غير أي تحرير.', completeness: '٤٢ حديثًا، وهي كل الكتاب.' } },
    { id: 'qudsi', name: 'الأحاديث القدسية', count: 40, mb: '٠', graded: false, sizeLabel: '٥٠ ك.ب', source: { edition: 'hadith-api، النسخة العربية ara-qudsi، مثبّتة على الالتزام df5790 (يونيو ٢٠٢٦)', pageUrl: 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-qudsi.min.json', licence: 'Unlicense (ملكية عامة)', licenceUrl: 'https://unlicense.org/', changes: 'النص زي ما هو من المصدر، من غير أي تحرير.', completeness: '٤٠ حديثًا، وهي كل الكتاب.' } },
    { id: 'tahawiyya', name: 'العقيدة الطحاوية', count: 89, mb: '٢٤ ك.ب', graded: false, sizeLabel: '٢٤ ك.ب', file: 'assets/books/tahawiyya.json', unit: 'مقطع', credit: 'العقيدة الطحاوية، أبو جعفر الطحاوي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=611017', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص مقاطع؛ مفيش تحرير في النص.', completeness: 'المتن كامل كما في نسخة ويكي مصدر، ٨٩ مقطعًا.' } },
    { id: 'wasitiyya', name: 'العقيدة الواسطية', count: 104, mb: '٥٥ ك.ب', graded: false, sizeLabel: '٥٥ ك.ب', file: 'assets/books/wasitiyya.json', unit: 'مقطع', credit: 'العقيدة الواسطية، شيخ الإسلام ابن تيمية.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=305171', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) وتقسيم النص مقاطع؛ مفيش تحرير في النص.', completeness: 'المتن كامل كما في نسخة ويكي مصدر، ١٠٤ مقاطع.' } },
    { id: 'riyad', name: 'رياض الصالحين', count: 1895, mb: '١٫٢', graded: false, file: 'assets/books/riyad.json', credit: 'رياض الصالحين، يحيى بن شرف النووي.', source: { edition: 'نسخة ويكي مصدر، مراجعة مثبّتة (oldid) في الرابط، نُسخت في ١٧ ديسمبر ٢٠٢٦', pageUrl: 'https://ar.wikisource.org/w/index.php?oldid=302507', licence: 'CC BY-SA 4.0', licenceUrl: 'https://creativecommons.org/licenses/by-sa/4.0/deed.ar', changes: 'تنضيف تنسيق الويكي (قوالب ووسوم وأقواس) واستخراج نص الحديث من الصفحات؛ مفيش تحرير في نص الحديث نفسه.', completeness: 'كل النص المتاح في نسخة ويكي مصدر: ١٨٩٥ حديثًا. الأرقام ٩٠ و٤٥٦ و٥٢١ و١٦٣٨ و١٦٥٤ مش موجودة في المصدر نفسه.' } },
];

export const NUMBER_NOTE = 'الأرقام على ترقيم sunnah.com، وفيه أرقام محجوزة بلا نص في المصدر فمش ظاهرة.';
export const SOURCE_NOTE = 'الأحاديث من hadith-api بترخيص الملكية العامة (Unlicense)، والنص العربي مصدره sunnah.com.';
export const SAHIHAYN_NOTE = 'من الصحيحين';

export type Grade = { name: string; grade: string };
export type Hadith = { n: number; text: string; grades: Grade[]; /** the chapter this hadith sits in, when the book has chapters */ s?: string };
type Meta = { count: number; at: number };

const CACHE = 'deen-hadith-v1';
/* A normal https key for the stored copy: Cache Storage only accepts http(s) request URLs. */
const key = (id: string) => new Request(`https://nasayem.local/hadith/${id}-${collectionById(id)?.count ?? 0}.json`);
const KEY = 'deen.hadith.v1';

/* the copy that ships with the app: the seven collections live in the repo, so a bundle that
   carries the site carries the hadiths too, and nothing here needs a connection */
const local = (id: string) => new URL(`assets/hadith/${id}.json`, document.baseURI).href;
const primary = (id: string) => `https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@df57907be35291c91ad6a6691180e22ca9920784/editions/ara-${id}.min.json`;
const spare = (id: string) => `https://raw.githubusercontent.com/fawazahmed0/hadith-api/df57907be35291c91ad6a6691180e22ca9920784/editions/ara-${id}.min.json`;

export function collectionById(id: string): Collection | undefined {
    return COLLECTIONS.find((item) => item.id === id) ?? TEXTS.find((item) => item.id === id);
}

/** Everything the reader can open, the seven collections and the single books. */
export const READABLE: Collection[] = [...COLLECTIONS, ...TEXTS];

/** Which collections are on this device right now. */
export function storedMap(): Record<string, Meta> {
    try {
        const raw = localStorage.getItem(KEY);
        const parsed = raw ? (JSON.parse(raw) as Record<string, Meta>) : {};
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
}

function writeMap(map: Record<string, Meta>) {
    try {
        localStorage.setItem(KEY, JSON.stringify(map));
    } catch {
        /* the cache itself still holds the collection */
    }
}

const slim = (raw: unknown): Hadith[] => {
    const box = raw as { hadiths?: unknown } | null;
    const list = box && Array.isArray(box.hadiths) ? box.hadiths : [];
    const out: Hadith[] = [];
    for (const item of list) {
        const row = item as { hadithnumber?: unknown; n?: unknown; text?: unknown; grades?: unknown; s?: unknown };
        const raw = row.hadithnumber !== undefined ? row.hadithnumber : row.n;
        const n = typeof raw === 'number' ? raw : Number(raw);
        const text = typeof row.text === 'string' ? row.text.trim() : '';
        if (!Number.isFinite(n) || !text) continue;
        const grades = Array.isArray(row.grades)
            ? row.grades
                  .map((grade) => {
                      const g = grade as { name?: unknown; grade?: unknown };
                      return { name: typeof g.name === 'string' ? g.name : '', grade: typeof g.grade === 'string' ? g.grade : '' };
                  })
                  .filter((g) => g.grade)
            : [];
        const section = typeof row.s === 'string' && row.s ? row.s : undefined;
        out.push(section ? { n, text, grades, s: section } : { n, text, grades });
    }
    return out;
};

/** Fetches one collection and keeps it on the device. Throws only when both sources fail. */
export async function download(id: string): Promise<Meta> {
    let lastError: unknown = null;
    const own = collectionById(id)?.file;
    const sources = own ? [new URL(own, document.baseURI).href] : [local(id), primary(id), spare(id)];
    for (const url of sources) {
        try {
            const response = await fetch(url, { cache: 'no-store' });
            if (!response.ok) throw new Error('status ' + response.status);
            const text = await response.text();
            const hadiths = slim(JSON.parse(text));
            if (!hadiths.length) throw new Error('empty');
            // Normalising once here, at download time, is what keeps a search instant: the query
            // then scans ready text instead of running the Arabic rules over 36,000 hadiths.
            // The normalised copy is rebuilt in memory on load instead of being stored: storing it
            // doubled what a collection takes on the phone, and load() already knows how to build it.
            const body = JSON.stringify({ hadiths, source: collectionById(id)?.source ?? null });
            const cache = await caches.open(CACHE);
            await cache.put(key(id), new Response(body, { headers: { 'Content-Type': 'application/json' } }));
            const meta = { count: hadiths.length, at: Date.now() };
            const map = storedMap();
            map[id] = meta;
            writeMap(map);
            return meta;
        } catch (error) {
            lastError = error;
        }
    }
    throw lastError instanceof Error ? lastError : new Error('download failed');
}

export type Progress = { done: number; total: number; current: string };

/** Downloads every collection, one after another, reporting progress as it goes. */
export async function downloadAll(onProgress?: (progress: Progress) => void): Promise<number> {
    let downloaded = 0;
    for (let index = 0; index < COLLECTIONS.length; index += 1) {
        const collection = COLLECTIONS[index];
        onProgress?.({ done: index, total: COLLECTIONS.length, current: collection.name });
        if (storedMap()[collection.id]) {
            downloaded += 1;
            continue;
        }
        await download(collection.id);
        await load(collection.id);
        downloaded += 1;
    }
    onProgress?.({ done: COLLECTIONS.length, total: COLLECTIONS.length, current: '' });
    return downloaded;
}

export async function removeAll(): Promise<void> {
    for (const collection of COLLECTIONS) await remove(collection.id);
}

/** Arabic matching: tashkeel, tatweel and the shapes of alef, ya, ta marbuta and hamza are all
 *  levelled, and the definite article is dropped, so «الصلاه» finds «الصَّلاة». */
export function normalise(text: string): string {
    return text
        .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
        .replace(/\u0649/g, '\u064A')
        .replace(/\u0629/g, '\u0647')
        .replace(/\u0624/g, '\u0648')
        .replace(/\u0626/g, '\u064A')
        .replace(/\u0621/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

const words = (query: string): string[] =>
    normalise(query)
        .split(' ')
        .map((word) => (word.length > 3 && word.startsWith('\u0627\u0644') ? word.slice(2) : word))
        .filter(Boolean);

export type Hit = { collection: Collection; hadith: Hadith; snippet: string };

/** Every hadith in every stored collection whose words all appear somewhere in the text. */
export async function search(query: string, limit = 200, onPartial?: (hits: Hit[]) => void): Promise<Hit[]> {
    const parts = words(query);
    if (!parts.length) return [];
    const stored = storedMap();
    const available = COLLECTIONS.filter((item) => stored[item.id]).length;
    const each = Math.max(8, Math.ceil(limit / Math.max(1, available)));
    const perCollection: Hit[][] = [];
    for (const collection of COLLECTIONS) {
        if (!stored[collection.id]) continue;
        const loaded = await load(collection.id);
        if (!loaded) continue;
        const { hadiths, norm } = loaded;
        const mine: Hit[] = [];
        for (let index = 0; index < hadiths.length && mine.length < each; index += 1) {
            const haystack = norm[index];
            if (!parts.every((part) => haystack.includes(part))) continue;
            const hadith = hadiths[index];
            const at = haystack.indexOf(parts[0]);
            const start = Math.max(0, at - 60);
            mine.push({
                collection,
                hadith,
                snippet: (start > 0 ? '…' : '') + hadith.text.slice(start, start + 220) + (hadith.text.length > start + 220 ? '…' : ''),
            });
        }
        perCollection.push(mine);
        /* Results appear collection by collection: the first screenful does not wait for the
           other six files to be parsed. */
        if (onPartial) onPartial(interleave(perCollection, limit));
    }
    return interleave(perCollection, limit);
}

/** Round-robin, so a word that fills Bukhari still shows what Muslim and the rest say. */
function interleave(perCollection: Hit[][], limit: number): Hit[] {
    const hits: Hit[] = [];
    for (let round = 0; hits.length < limit; round += 1) {
        let added = false;
        for (const list of perCollection) {
            if (list[round]) {
                hits.push(list[round]);
                added = true;
                if (hits.length >= limit) break;
            }
        }
        if (!added) break;
    }
    return hits;
}

/** The collection as it sits on the device, or null when it was never downloaded. */
type Loaded = { hadiths: Hadith[]; norm: string[] };

/* Parsed collections stay in memory for the session: reading 9 MB back out of Cache Storage on
   every keystroke would cost more than the search itself. */
const memo = new Map<string, Loaded>();

async function load(id: string): Promise<Loaded | null> {
    const ready = memo.get(id);
    if (ready) return ready;
    try {
        const cache = await caches.open(CACHE);
        const hit = await cache.match(key(id));
        if (!hit) {
            /* nothing on the device yet: take the copy that ships with the app, so a bundle that
               carries the collections reads them with no connection at all */
            if (collectionById(id)?.file) return null;
            try {
                const response = await fetch(local(id));
                if (!response.ok) return null;
                const hadiths = slim(await response.json());
                if (!hadiths.length) return null;
                const loaded: Loaded = { hadiths, norm: hadiths.map((hadith) => normalise(hadith.text)) };
                memo.set(id, loaded);
                const body = JSON.stringify({ hadiths, source: collectionById(id)?.source ?? null });
                await cache.put(key(id), new Response(body, { headers: { 'Content-Type': 'application/json' } }));
                const map = storedMap();
                map[id] = { count: hadiths.length, at: Date.now() };
                writeMap(map);
                return loaded;
            } catch {
                return null;
            }
        }
        const data = (await hit.json()) as { hadiths?: Hadith[]; norm?: string[] };
        if (!Array.isArray(data.hadiths)) return null;
        const loaded: Loaded = {
            hadiths: data.hadiths,
            norm:
                Array.isArray(data.norm) && data.norm.length === data.hadiths.length
                    ? data.norm
                    : data.hadiths.map((hadith) => normalise(hadith.text)),
        };
        memo.set(id, loaded);
        return loaded;
    } catch {
        return null;
    }
}

export async function read(id: string): Promise<Hadith[] | null> {
    const loaded = await load(id);
    return loaded ? loaded.hadiths : null;
}

export async function remove(id: string): Promise<void> {
    memo.delete(id);
    try {
        const cache = await caches.open(CACHE);
        await cache.delete(key(id));
        // the key used before it carried the count
        await cache.delete(new Request(`https://nasayem.local/hadith/${id}.json`));
    } catch {
        /* nothing stored */
    }
    const map = storedMap();
    delete map[id];
    writeMap(map);
}

/** The corpus grades in English; the screen says them in Arabic and keeps the scholar's name. */
export function gradeArabic(grade: string): string {
    const key = grade.trim().toLowerCase();
    const table: Record<string, string> = {
        sahih: 'صحيح',
        'sahih - bukhari and muslim': 'صحيح، متفق عليه',
        'sahih - agreed upon': 'صحيح، متفق عليه',
        'sahih muslim': 'صحيح، رواه مسلم',
        'sahih bukhari': 'صحيح، رواه البخاري',
        'hasan sahih': 'حسن صحيح',
        'hasan saheeh': 'حسن صحيح',
        hasan: 'حسن',
        'sahih lighairihi': 'صحيح لغيره',
        'hasan lighairihi': 'حسن لغيره',
        'daif isnaad': 'ضعيف الإسناد',
        'daif isnad': 'ضعيف الإسناد',
        'very daif': 'ضعيف جداً',
        daif: 'ضعيف',
        munkar: 'منكر',
        mawdu: 'موضوع',
        shadh: 'شاذ',
        'isnaad sahih': 'إسناده صحيح',
        'sahih isnaad': 'إسناده صحيح',
        'isnaad hasan': 'إسناده حسن',
        'hasan isnaad': 'إسناده حسن',
        'sahih hadith': 'حديث صحيح',
        'sahih mutawatir': 'صحيح متواتر',
    };
    if (table[key]) return table[key];
    // A wording we have not met: keep the source's own words rather than guess a translation.
    return grade;
}

/** True when the grade reads as authentic enough for the «صحيح وحسن بس» filter. */
export function isSound(grade: string): boolean {
    const key = grade.trim().toLowerCase();
    if (key.includes('daif') || key.includes('mawdu') || key.includes('munkar') || key.includes('shadh') || key.includes('batil')) return false;
    return key.includes('sahih') || key.includes('hasan');
}
