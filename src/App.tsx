import React, { Suspense, lazy } from 'react';
import { FileCard, NavLink, Route, Routes } from './shim';
import { SettingsProvider } from './lib/settings';
import { gregorianText, hijriText } from './lib/format';
import { useNow } from './lib/useNow';
import { APP_VERSION, useAppUpdate } from './lib/updates';
import Home from './screens/Home';

/* The home screen is the only screen that has to be in the first download. Everything
   else arrives the moment he opens it, so opening the app does not carry the mushaf,
   the recitation player or the adhan engine. */
const Prayer = lazy(() => import('./screens/Prayer'));
const Qibla = lazy(() => import('./screens/Qibla'));
const Tasbih = lazy(() => import('./screens/Tasbih'));
const Khatma = lazy(() => import('./screens/Khatma'));
const Memorise = lazy(() => import('./screens/Memorise'));
const Quiz = lazy(() => import('./screens/Quiz'));
const MushafList = lazy(() => import('./screens/Mushaf').then((mod) => ({ default: mod.MushafList })));
const MushafRead = lazy(() => import('./screens/Mushaf').then((mod) => ({ default: mod.MushafRead })));
const Listen = lazy(() => import('./screens/Listen'));
const Adhkar = lazy(() => import('./screens/Adhkar'));
const Duas = lazy(() => import('./screens/Duas'));

const TABS = [
    { to: '/', label: 'الرئيسية', end: true },
    { to: '/salah', label: 'الصلاة' },
    { to: '/tasbih', label: 'التسبيح' },
    { to: '/quran', label: 'القرآن' },
    { to: '/quran/listen', label: 'الاستماع' },
    { to: '/adhkar', label: 'الأذكار' },
];

/** The adhan engine is not needed to draw the first screen, so it loads after it. */
const PrayerAudioEngine = lazy(async () => {
    const mod = await import('./lib/prayerAudio');
    return {
        default: function Engine() {
            mod.usePrayerAudioEngine();
            return null;
        },
    };
});

export function App() {
    const now = useNow(60000);
    const update = useAppUpdate();
    return (
        <FileCard lang="ar" dir="rtl">
            <div className="deen-shell">
                <header className="deen-head">
                    <div className="deen-brand">
                        <span className="deen-mark" aria-hidden="true">
                            ۞
                        </span>
                        <p className="deen-name">دينك اسلامي</p>
                    </div>
                    <p className="deen-date">{hijriText(now)}</p>
                    <p className="deen-date deen-date-2">{gregorianText(now)}</p>
                </header>

                <nav className="deen-tabs" aria-label="أقسام التطبيق">
                    {TABS.map((tab) => (
                        <NavLink key={tab.to} to={tab.to} end={tab.end}>
                            {tab.label}
                        </NavLink>
                    ))}
                </nav>

                <main className="deen-main">
                    <SettingsProvider>
                        <Suspense fallback={null}>
                            <PrayerAudioEngine />
                        </Suspense>
                        <Suspense fallback={null}>
                            <Routes>
                            <Route path="/" element={<Home />} />
                            <Route path="/salah" element={<Prayer />} />
                            <Route path="/qibla" element={<Qibla />} />
                            <Route path="/tasbih" element={<Tasbih />} />
                            <Route path="/quran" element={<Khatma />} />
                            <Route path="/quran/mushaf" element={<MushafList />} />
                            <Route path="/quran/mushaf/read" element={<MushafRead />} />
                            <Route path="/quran/listen" element={<Listen />} />
                            <Route path="/quran/hifz" element={<Memorise />} />
                            <Route path="/quran/quiz" element={<Quiz />} />
                            <Route path="/adhkar" element={<Adhkar />} />
                            <Route path="/adhkar/duas" element={<Duas />} />
                            </Routes>
                        </Suspense>
                    </SettingsProvider>
                </main>

                {update.ready ? (
                    <div className="deen-update" role="status">
                        <span className="deen-update-text">في تحديث جديد</span>
                        <button type="button" className="deen-update-btn" onClick={update.reload}>
                            تحديث
                        </button>
                    </div>
                ) : null}

                <footer className="deen-foot">
                    <p>المواعيد تُحسب على جهازك من إحداثيات موقعك، فطابقها مع مسجدك.</p>
                    <p>القبلة اتجاه حسابي من موقعك إلى الكعبة.</p>
                    <p>التحفيظ: تسمع وتقارن، والتصحيح بيقارن الكلمات اللي اتعرّف عليها من كلامك، مش التجويد ولا المخارج.</p>
                    <p className="deen-version">{`النسخة ${APP_VERSION}`}</p>
                </footer>
            </div>
        </FileCard>
    );
}
