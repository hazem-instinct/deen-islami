/** The Islamic library: six sections, each a shelf of books.
 *
 * A book whose text this app can carry ships with its own reader; a book whose edition is not
 * clearly free to redistribute shows as a card that names it and says where to read it, and no
 * text. That rule is the reason some cards have no reader yet.
 */

export type SectionId = 'tafsir' | 'hadith' | 'fiqh' | 'aqida' | 'sira' | 'akhlaq';

export type Section = { id: SectionId; name: string };

export const SECTIONS: Section[] = [
    { id: 'tafsir', name: 'التفسير' },
    { id: 'hadith', name: 'الحديث' },
    { id: 'fiqh', name: 'الفقه' },
    { id: 'aqida', name: 'العقيدة' },
    { id: 'sira', name: 'السيرة' },
    { id: 'akhlaq', name: 'الأخلاق والتزكية' },
];

export type Book = {
    id: string;
    section: SectionId;
    name: string;
    author: string;
    desc: string;
    /** set when this app carries the text and can open a reader for it */
    reader?: 'ibnkathir' | 'hadith';
    /** the hadith collection this card opens, when reader is 'hadith' */
    hadithId?: string;
    /** where the text can be read outside the app, when we may not host it */
    readAt?: { label: string; url: string };
    /** shown instead of a reader when the text is not carried */
    why?: string;
};

export const BOOKS: Book[] = [
    // التفسير
    {
        id: 'ibnkathir',
        section: 'tafsir',
        name: 'مختصر تفسير ابن كثير',
        author: 'الإمام إسماعيل بن كثير · اختصره محمد نسيب الرفاعي',
        desc: 'تيسير العلي القدير لاختصار تفسير ابن كثير: يفسّر القرآن بالقرآن وبالحديث وأقوال الصحابة، في صورة مختصرة قريبة.',
        reader: 'ibnkathir',
    },
    {
        id: 'saadi',
        section: 'tafsir',
        name: 'تفسير السعدي',
        author: 'عبد الرحمن بن ناصر السعدي',
        desc: 'تيسير الكريم الرحمن: تفسير موجز يعتني بمعاني الآيات وهدايتها، بأسلوب سهل.',
        why: 'نصّه محفوظ الحقوق لناشره، فما ينفعش نشحنه. هيتضاف أول ما نلاقي نسخة مرخّصة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/42' },
    },
    {
        id: 'baghawi',
        section: 'tafsir',
        name: 'معالم التنزيل',
        author: 'أبو محمد الحسين البغوي',
        desc: 'تفسير أثري يجمع بين الرواية والدراية، من أشهر تفاسير المحدّثين.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/12217' },
    },
    {
        id: 'qurtubi',
        section: 'tafsir',
        name: 'الجامع لأحكام القرآن',
        author: 'أبو عبد الله القرطبي',
        desc: 'تفسير فقهي جامع لأحكام القرآن ووجوه القراءات واللغة.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
    },
    {
        id: 'tabari',
        section: 'tafsir',
        name: 'جامع البيان',
        author: 'ابن جرير الطبري',
        desc: 'أصل التفاسير بالمأثور، يجمع الأقوال بأسانيدها ويوازن بينها.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/43' },
    },
    // الحديث
    {
        id: 'bukhari',
        section: 'hadith',
        name: 'صحيح البخاري',
        author: 'الإمام محمد بن إسماعيل البخاري',
        desc: 'أصحّ كتاب بعد كتاب الله، بأرقامه وكتبه.',
        reader: 'hadith',
        hadithId: 'bukhari',
    },
    {
        id: 'muslim',
        section: 'hadith',
        name: 'صحيح مسلم',
        author: 'الإمام مسلم بن الحجاج',
        desc: 'ثاني الصحيحين، حسن الترتيب والجمع بين طرق الحديث.',
        reader: 'hadith',
        hadithId: 'muslim',
    },
    {
        id: 'abudawud',
        section: 'hadith',
        name: 'سنن أبي داود',
        author: 'أبو داود السجستاني',
        desc: 'في السنن والأحكام، مع بيان درجة الحديث.',
        reader: 'hadith',
        hadithId: 'abudawud',
    },
    {
        id: 'tirmidhi',
        section: 'hadith',
        name: 'جامع الترمذي',
        author: 'أبو عيسى الترمذي',
        desc: 'يجمع بين الحديث والعلل ودرجات الأحاديث.',
        reader: 'hadith',
        hadithId: 'tirmidhi',
    },
    {
        id: 'nasai',
        section: 'hadith',
        name: 'سنن النسائي',
        author: 'أحمد بن شعيب النسائي',
        desc: 'من أدق كتب السنن في الرواية.',
        reader: 'hadith',
        hadithId: 'nasai',
    },
    {
        id: 'ibnmajah',
        section: 'hadith',
        name: 'سنن ابن ماجه',
        author: 'محمد بن يزيد ابن ماجه',
        desc: 'في السنن والأحكام.',
        reader: 'hadith',
        hadithId: 'ibnmajah',
    },
    {
        id: 'malik',
        section: 'hadith',
        name: 'موطأ مالك',
        author: 'الإمام مالك بن أنس',
        desc: 'من أوائل كتب الحديث، يجمع الحديث وعمل أهل المدينة.',
        reader: 'hadith',
        hadithId: 'malik',
    },
    // الفقه
    {
        id: 'rawda',
        section: 'fiqh',
        name: 'الروضة الندية شرح الدرر البهية',
        author: 'محمد بن علي الشوكاني',
        desc: 'شرح فقهي يجمع الأدلة ويقارن بين المذاهب في المسائل.',
        reader: 'hadith',
        hadithId: 'rawda',
    },
    {
        id: 'ghaya',
        section: 'fiqh',
        name: 'الغاية والتقريب',
        author: 'أبو شجاع أحمد بن الحسين',
        desc: 'متن مختصر في فقه الشافعية، من أشهر المتون للمبتدئين.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/11370' },
    },
    {
        id: 'quduri',
        section: 'fiqh',
        name: 'مختصر القدوري',
        author: 'أحمد بن محمد القدوري',
        desc: 'متن معتمد في فقه الحنفية.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/124336' },
    },
    {
        id: 'khalil',
        section: 'fiqh',
        name: 'مختصر خليل',
        author: 'خليل بن إسحاق الجندي',
        desc: 'متن معتمد في فقه المالكية.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/11355' },
    },
    {
        id: 'akhsar',
        section: 'fiqh',
        name: 'أخصر المختصرات',
        author: 'ابن بلبان الحنبلي',
        desc: 'متن مختصر في فقه الحنابلة.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/147656' },
    },
    {
        id: 'bidaya',
        section: 'fiqh',
        name: 'بداية المجتهد',
        author: 'ابن رشد الحفيد',
        desc: 'فقه مقارن يعرض الخلاف وأدلته بين المذاهب.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
    },
    // العقيدة
    {
        id: 'qudsi',
        section: 'aqida',
        name: 'الأحاديث القدسية',
        author: 'أربعون حديثًا قدسيًا',
        desc: 'أحاديث يرويها النبي ﷺ عن ربّه، بألفاظها كما وردت.',
        reader: 'hadith',
        hadithId: 'qudsi',
    },
    {
        id: 'tahawiyya',
        section: 'aqida',
        name: 'العقيدة الطحاوية',
        author: 'أبو جعفر الطحاوي',
        desc: 'بيان عقيدة أهل السنة والجماعة في أصول الإيمان.',
        reader: 'hadith',
        hadithId: 'tahawiyya',
    },
    {
        id: 'wasitiyya',
        section: 'aqida',
        name: 'العقيدة الواسطية',
        author: 'شيخ الإسلام ابن تيمية',
        desc: 'متن في أسماء الله وصفاته وأصول الإيمان.',
        reader: 'hadith',
        hadithId: 'wasitiyya',
    },
    {
        id: 'lumaa',
        section: 'aqida',
        name: 'لمعة الاعتقاد',
        author: 'ابن قدامة المقدسي',
        desc: 'متن مختصر في أصول الدين.',
        reader: 'hadith',
        hadithId: 'lumaa',
    },
    {
        id: 'risala',
        section: 'aqida',
        name: 'رسالة ابن أبي زيد القيرواني',
        author: 'ابن أبي زيد القيرواني',
        desc: 'رسالة في العقيدة والفقه على مذهب المالكية.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/11373' },
    },
    {
        id: 'tawhid',
        section: 'aqida',
        name: 'كتاب التوحيد',
        author: 'محمد بن عبد الوهاب',
        desc: 'أبواب في التوحيد وما ينافيه، مع أدلتها من القرآن والسنة.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/11318' },
    },
    // السيرة
    {
        id: 'halabiyya',
        section: 'sira',
        name: 'السيرة الحلبية',
        author: 'علي بن برهان الدين الحلبي',
        desc: 'من أشهر كتب السيرة النبوية، من المولد إلى آخر العهد النبوي.',
        reader: 'hadith',
        hadithId: 'halabiyya',
    },
    {
        id: 'ibnhisham',
        section: 'sira',
        name: 'السيرة النبوية',
        author: 'عبد الملك بن هشام',
        desc: 'أشهر كتب السيرة، نقلًا عن ابن إسحاق، من المولد إلى الوفاة.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/23833' },
    },
    {
        id: 'zad',
        section: 'sira',
        name: 'زاد المعاد (قسم السيرة)',
        author: 'ابن قيم الجوزية',
        desc: 'سيرة النبي ﷺ وهديه في العبادة والمعاملة.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/197' },
    },
    {
        id: 'bidaya-sira',
        section: 'sira',
        name: 'البداية والنهاية (قسم السيرة)',
        author: 'ابن كثير',
        desc: 'قسم السيرة من تاريخ ابن كثير، يجمع الروايات ويوازن بينها.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/30097' },
    },
    {
        id: 'shifa',
        section: 'sira',
        name: 'الشفا بتعريف حقوق المصطفى',
        author: 'القاضي عياض',
        desc: 'في حقوق النبي ﷺ وشمائله وخصائصه.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/23645' },
    },
    {
        id: 'mukhtasar-sira',
        section: 'sira',
        name: 'مختصر سيرة الرسول ﷺ',
        author: 'محمد بن عبد الوهاب',
        desc: 'عرض مختصر لسيرة النبي ﷺ.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/31465' },
    },
    // الأخلاق والتزكية
    {
        id: 'mukhtasar-minhaj',
        section: 'akhlaq',
        name: 'مختصر منهاج القاصدين',
        author: 'ابن قدامة المقدسي (نجم الدين)',
        desc: 'اختصار «منهاج القاصدين» لابن الجوزي، في أعمال القلوب وتهذيب النفس.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/98087' },
    },
    {
        id: 'muhlikat',
        section: 'akhlaq',
        name: 'ربع المهلكات',
        author: 'أبو حامد الغزالي · الربع الثالث من الإحياء',
        desc: 'في أمراض النفس وعلاجها: عجائب القلب، ورياضة النفس، وكسر الشهوتين، وآفات اللسان، وذم الدنيا والرياء.',
        reader: 'hadith',
        hadithId: 'muhlikat',
        readAt: { label: 'الكتب الناقصة على ghazali.org', url: 'https://www.ghazali.org/ihya-arabic/' },
    },
    {
        id: 'nawawi',
        section: 'akhlaq',
        name: 'الأربعون النووية',
        author: 'الإمام يحيى بن شرف النووي',
        desc: 'اثنان وأربعون حديثًا تجمع أصول الدين وقواعده.',
        reader: 'hadith',
        hadithId: 'nawawi',
    },
    {
        id: 'riyad-akhlaq',
        section: 'akhlaq',
        name: 'رياض الصالحين',
        author: 'الإمام النووي',
        desc: 'أحاديث في الأخلاق والرقائق والعبادات، مرتّبة على الأبواب — كل النص المتاح في نسخة ويكي مصدر.',
        reader: 'hadith',
        hadithId: 'riyad',
    },
    {
        id: 'ihya',
        section: 'akhlaq',
        name: 'إحياء علوم الدين',
        author: 'أبو حامد الغزالي',
        desc: 'في العبادات والأخلاق وتزكية النفس — المتاح من النسخة الكاملة.',
        reader: 'hadith',
        hadithId: 'ihya',
    },
    {
        id: 'madarij',
        section: 'akhlaq',
        name: 'مدارج السالكين',
        author: 'ابن قيم الجوزية',
        desc: 'شرح منازل السائرين، في السلوك والتزكية.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/8370' },
    },
    {
        id: 'adab',
        section: 'akhlaq',
        name: 'الأدب المفرد',
        author: 'الإمام البخاري',
        desc: 'أحاديث في آداب المسلم مع نفسه وأهله والناس.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/12991' },
    },
    {
        id: 'zuhd',
        section: 'akhlaq',
        name: 'الزهد والرقائق',
        author: 'عبد الله بن المبارك',
        desc: 'أخبار وأحاديث في الزهد والرقائق.',
        why: 'مش منشور جوه نسائم لأن رخصة النسخة الرقمية مش واضحة.',
        readAt: { label: 'اقرأه على المكتبة الشاملة', url: 'https://shamela.ws/book/13028' },
    },
];

export const booksOf = (section: SectionId) => BOOKS.filter((book) => book.section === section);
export const bookById = (id: string) => BOOKS.find((book) => book.id === id);
export const sectionName = (id: SectionId) => SECTIONS.find((s) => s.id === id)?.name ?? '';

/** The tafsir this app carries, and the credit line its licence asks to keep visible. */
export const IBNKATHIR = {
    title: 'مختصر تفسير ابن كثير',
    subtitle: 'تيسير العلي القدير لاختصار تفسير ابن كثير — اختصار محمد نسيب الرفاعي',
    about:
        'هذه الصفحة اختصار لتفسير ابن كثير، مش النص الكامل. النص من «الموسوعة القرآنية quranpedia.net» ورخصته تسمح بالاستعمال داخل التطبيقات.',
};
