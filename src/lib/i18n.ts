// Two languages, Arabic and English.
//
// The Arabic string is the key: `t('الصلاة')` returns the English wording when the app is
// in English and the Arabic one otherwise. A string with no English entry stays Arabic
// rather than disappearing, so a screen that has not been translated yet is still usable.
//
// What is deliberately never translated: the Quran text, the tafsir, the adhkar and the
// duas, and the quiz questions and answers. Those are scripture and liturgy, and an
// English rendering of them is a different text, not a translation of this app.

export type Lang = 'ar' | 'en';

let lang: Lang = 'ar';
const listeners = new Set<() => void>();

export function currentLang() {
    return lang;
}

export function isEnglish() {
    return lang === 'en';
}

export function setLang(next: Lang) {
    if (next === lang) return;
    lang = next;
    listeners.forEach((listener) => listener());
}

export function onLangChange(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

const EN: Record<string, string> = {
    'الصلاة القادمة': 'Next prayer',
    'التسبيح': 'Tasbih',
    'الخاتمة': 'Khatma',
    'التحفيظ': 'Memorisation',
    'أسئلة قرآن': 'Quran questions',
    'المصحف': 'Mushaf',
    'الاستماع للقرآن': 'Listen to the Quran',
    'اختر الشيخ والسورة': 'Pick a reciter and a surah',
    'مواعيد الصلاة': 'Prayer times',
    'أدوات': 'Tools',
    'اضغط للفتح': 'Tap to open',
    'ورد النهاردة': "Today's portion",
    'خلصت ورد النهاردة ✓': 'Today\u2019s portion is done ✓',
    'لسه ما بدأتش الختمة': 'The khatma has not started',
    'اختار وردك وأنا أحسب لك كل يوم': 'Pick your portion and I will spread it over the days',
    'اضبط الورد': 'Set the portion',
    'افتح صفحة النهاردة': "Open today's page",
    'ما مضى من الوقت بين الصلاتين': 'Time gone between the two prayers',
    'بتوقيت جهازك': "your device's time",
    'بتوقيت المدينة': "the city's time",
    // shell
    'دينك اسلامي': 'Deen Islami',
    'الرئيسية': 'Home',
    'الصلاة': 'Prayer',
    'التسبيح': 'Tasbih',
    'القرآن': 'Quran',
    'الاستماع': 'Listen',
    'الأذكار': 'Adhkar',
    'أقسام التطبيق': 'App sections',
    'في تحديث جديد': 'A new version is ready',
    'تحديث': 'Update',
    'المواعيد تُحسب على جهازك من إحداثيات موقعك، فطابقها مع مسجدك.': 'Times are worked out on your device from your position, so check them against your mosque.',
    'القبلة اتجاه حسابي من موقعك إلى الكعبة.': 'The qibla is a bearing computed from your position to the Kaaba.',
    'التحفيظ: تسمع وتقارن، والتصحيح بيقارن الكلمات اللي اتعرّف عليها من كلامك، مش التجويد ولا المخارج.': 'Memorisation: you listen and compare. The check compares the words it recognised in what you said, not tajweed or articulation points.',

    // prayer names
    'الفجر': 'Fajr',
    'الشروق': 'Sunrise',
    'الظهر': 'Dhuhr',
    'العصر': 'Asr',
    'المغرب': 'Maghrib',
    'العشاء': 'Isha',

    // home
    'الصلاة القادمة': 'Next prayer',
    'ما مضى من الوقت بين الصلاتين': 'Time gone between the two prayers',
    'بتوقيت جهازك': "your device's time",
    'بتوقيت المدينة': "the city's time",
    'ورد النهاردة': "Today's portion",
    'خلصت ورد النهاردة ✓': 'Today\u2019s portion is done ✓',
    'لسه ما بدأتش الختمة': 'The khatma has not started',
    'اختار وردك وأنا أحسب لك كل يوم': 'Pick your portion and I will spread it over the days',
    'اضبط الورد': 'Set the portion',
    'افتح صفحة النهاردة': "Open today's page",
    'الاستماع للقرآن': 'Listen to the Quran',
    'اختر الشيخ والسورة': 'Pick a reciter and a surah',
    'مواعيد الصلاة': 'Prayer times',
    'اليوم': 'Today',
    'أدوات': 'Tools',
    'اضغط للفتح': 'Tap to open',
    'القبلة': 'Qibla',
    'من الشمال': 'from north',
    'التحفيظ': 'Memorisation',
    'المصحف': 'Mushaf',
    'أسئلة قرآن': 'Quran questions',
    'الأدعية': 'Duas',
    'الختمة': 'Khatma',
    'وردك': 'Your portion',

    // settings card
    'الإعدادات': 'Settings',
    'اللغة': 'Language',
    'العربية': 'Arabic',
    'الإنجليزية': 'English',
    'المظهر': 'Theme',
    'فاتح': 'Light',
    'غامق': 'Dark',
    'الموقع': 'Location',
    'المدينة': 'City',
    'المواعيد تُحسب على إحداثيات المدينة وتظهر بتوقيتها المحلي.': 'Times are computed from the city\u2019s coordinates and shown in its own time.',
    'طريقة الحساب': 'Calculation',
    'الهيئة': 'Authority',
    'وقت العصر': 'Asr time',
    'الحساب فلكي على جهازك بدون إنترنت، والفارق عن مسجدك قد يكون دقيقة أو دقيقتين.': 'The calculation is astronomical and runs on your device with no internet; it may differ from your mosque by a minute or two.',
    'استخدم موقعي الحالي': 'Use my current location',
    'حدّد موقعي': 'Locate me',
    'حدّث موقعي': 'Update my location',
    'حدّث الموقع': 'Update location',
    'حاول تاني': 'Try again',
    'جارٍ تحديد موقعك…': 'Finding your location…',
    'المؤذن': 'Muezzin',
    'مستوى الصوت': 'Volume',
    'أصوات الصلوات': 'Prayer sounds',
    'تذكير': 'Reminder',
    'أذان': 'Adhan',
    'دعاء': 'Dua',
    'اختيار المؤذن': 'Choosing the muezzin',
    'الشافعي: ظل المثل': 'Shafi\u2019i: shadow equal to the object',
    'الحنفي: ظل المثلين': 'Hanafi: shadow twice the object',

    // qibla
    'اتجاه القبلة': 'Qibla direction',
    'امسك الموبايل نايم في إيدك، ولف بنفسك لحد ما المؤشر يوصل للكعبة. هتحس بهزة لما تبقى متجه للقبلة.': 'Hold the phone flat in your hand and turn until the needle reaches the Kaaba. The phone gives a short vibration when you are facing the qibla.',
    'شغّل البوصلة': 'Start the compass',
    'بشغّل البوصلة…': 'Starting the compass…',
    'بوصلة حية مفعلة': 'Live compass on',
    'الجهاز ده مش بيبعت الشمال — اضغط للمحاولة': 'This device gives no north reference — tap to retry',
    'البوصلة مش متاحة على الجهاز ده': 'No compass on this device',
    'إذن الحركة مقفول — اضغط للمحاولة تاني': 'Motion permission is off — tap to retry',
    'أنت في اتجاه القبلة': 'You are facing the qibla',
    'المؤشر على الكعبة.': 'The needle is on the Kaaba.',
    'زاوية القبلة من الشمال:': 'Qibla bearing from north:',
    'المسافة إلى الكعبة:': 'Distance to the Kaaba:',
    'بناءً على موقعك:': 'Based on your location:',
    'كم': 'km',
    'ناحية اليمين · مع عقارب الساعة': 'to the right · clockwise',
    'ناحية اليسار · عكس عقارب الساعة': 'to the left · anticlockwise',
    'الشمال': 'North',
    'الشمال الشرقي': 'North-east',
    'الشرق': 'East',
    'الجنوب الشرقي': 'South-east',
    'الجنوب': 'South',
    'الجنوب الغربي': 'South-west',
    'الغرب': 'West',
    'الشمال الغربي': 'North-west',
    'خلي الموبايل نايم في إيدك، كده القراية بتظبط أكتر.': 'Keep the phone flat in your hand; the reading settles better.',
    'حدّث الموقع': 'Update location',

    // quiz
    'اختار المستوى اللي يناسبك. كل مستوى 25 سؤال، والأسئلة بتصعب مع كل مستوى.': 'Pick a level. Each has 25 questions, and they get harder as you go.',
    'الإجابات كلها من القرآن نفسه أو من ثوابت معروفة، وكل سؤال بيوريك المصدر بعد ما تجاوب.': 'Every answer comes from the Quran itself or from a well-known fact, and each question shows its source once you answer.',
    'سؤال': 'questions',
    'إجابة صحيحة.': 'Correct.',
    'الإجابة الصحيحة:': 'The right answer:',
    'السؤال التالي': 'Next question',
    'اعرض النتيجة': 'Show the score',
    'أعد المستوى': 'Replay the level',
    'المستويات': 'Levels',
    'النصوص الدينية زي القرآن والتفسير والأذكار والأدعية بتفضل عربي في اللغتين.': 'Religious text — the Quran, tafsir, adhkar and duas — stays in Arabic in both languages.',
    'ما شاء الله، كل الإجابات صحيحة.': 'All answers correct.',
    'نتيجة طيبة. جرّب المستوى اللي بعده.': 'Good score. Try the next level.',
    'نتيجة متوسطة. أعد المستوى تاني.': 'Halfway. Replay the level.',
    'راجع الأسئلة وحاول مرة أخرى.': 'Review the questions and try again.',
    'مسلم جديد': 'New Muslim',
    'سهلة': 'Easy',
    'مسلم': 'Muslim',
    'متوسطة': 'Medium',
    'شيخ': 'Sheikh',
    'صعبة': 'Hard',
    'عالم دين': 'Scholar',
    'اسطوري': 'Legendary',
};

/** The English wording for an Arabic string, or the Arabic one when there is none yet. */
export function t(text: string) {
    if (lang === 'ar') return text;
    return EN[text] ?? text;
}

/** For a sentence that carries a number: `t2('صفحة عليك', 'pages left')`. */
export function t2(arabic: string, english: string) {
    return lang === 'ar' ? arabic : english;
}

export function hasEnglish(text: string) {
    return text in EN;
}

/** How much of a screen is covered, for the honest note in the settings card. */
export function coverage() {
    return Object.keys(EN).length;
}
