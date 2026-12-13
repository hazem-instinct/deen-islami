import React from 'react';
import { FileCard, NavLink, Route, Routes } from './shim';
import { SettingsProvider } from './lib/settings';
import { gregorianText, hijriText } from './lib/format';
import { useNow } from './lib/useNow';
import { APP_VERSION, useAppUpdate } from './lib/updates';
import { usePrayerAudioEngine } from './lib/prayerAudio';
import Home from './screens/Home';
import Prayer from './screens/Prayer';
import Qibla from './screens/Qibla';
import Tasbih from './screens/Tasbih';
import Khatma from './screens/Khatma';
import Memorise from './screens/Memorise';
import Quiz from './screens/Quiz';
import { MushafList, MushafRead } from './screens/Mushaf';
import Listen from './screens/Listen';
import Adhkar from './screens/Adhkar';
import Duas from './screens/Duas';

const TABS = [
    { to: '/', label: 'الرئيسية', end: true },
    { to: '/salah', label: 'الصلاة' },
    { to: '/tasbih', label: 'التسبيح' },
    { to: '/quran', label: 'القرآن' },
    { to: '/quran/listen', label: 'الاستماع' },
    { to: '/adhkar', label: 'الأذكار' },
];

function PrayerAudioEngine() {
    usePrayerAudioEngine();
    return null;
}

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
                        <PrayerAudioEngine />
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
