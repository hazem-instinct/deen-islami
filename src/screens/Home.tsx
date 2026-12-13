import React from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Bar } from '../components/ui';
import { ar, clockText, durationText, percentText } from '../lib/format';
import { FIVE, PRAYER_NAMES, nextPrayer, prayerHours } from '../lib/prayer';
import { qiblaBearing } from '../lib/qibla';
import { settingsZone, useSettings } from '../lib/settings';
import { useNow } from '../lib/useNow';
import { useKhatma, useTasbih, TOTAL_PAGES } from '../lib/store';
import { QUESTIONS } from '../data/quiz';

export default function Home() {
    const now = useNow();
    const { settings } = useSettings();
    const tz = settingsZone(settings);
    const times = prayerHours(now, settings, settings.method, settings.asr, tz);
    const next = nextPrayer(now, settings, settings.method, settings.asr, tz);
    const tasbih = useTasbih();
    const khatma = useKhatma();
    const bearing = Math.round(qiblaBearing(settings.lat, settings.lon));

    return (
        <>
            <Card className="deen-next">
                <p className="deen-next-label">الصلاة القادمة</p>
                <div className="deen-next-row">
                    <p className="deen-next-name">{PRAYER_NAMES[next.key]}</p>
                    <p className="deen-next-time">{clockText(times[next.key])}</p>
                </div>
                <p className="deen-next-count">بعد {durationText(next.at.getTime() - now.getTime())}</p>
                <Bar value={next.progress} label="ما مضى من الوقت بين الصلاتين" />
                <p className="deen-next-where">{settings.label} · {settings.cityId === 'current' ? 'بتوقيت جهازك' : 'بتوقيت المدينة'}</p>
            </Card>

            <Link to="/quran/listen" className="deen-listen-entry">
                <span className="deen-listen-entry-text">
                    <span className="deen-listen-entry-title">الاستماع للقرآن</span>
                    <span className="deen-listen-entry-sub">اختر الشيخ والسورة</span>
                </span>
                <span className="deen-listen-entry-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
                        <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
                    </svg>
                </span>
            </Link>

            <Card>
                <CardTitle hint="اليوم">مواعيد الصلاة</CardTitle>
                <ul className="deen-times">
                    {FIVE.map((key) => (
                        <li key={key} className={key === next.key ? 'is-next' : ''}>
                            <span className="deen-time-name">{PRAYER_NAMES[key]}</span>
                            <span className="deen-time-value">{clockText(times[key])}</span>
                        </li>
                    ))}
                </ul>
            </Card>

            <CardTitle hint="اضغط للفتح">أدوات</CardTitle>
            <div className="deen-tools">
                <Link to="/qibla" className="deen-tool">
                    <span className="deen-tool-name">القبلة</span>
                    <span className="deen-tool-value">{ar(bearing)}° من الشمال</span>
                </Link>
                <Link to="/tasbih" className="deen-tool">
                    <span className="deen-tool-name">التسبيح</span>
                    <span className="deen-tool-value">{ar(tasbih.value.count)} تسبيحة</span>
                </Link>
                <Link to="/quran" className="deen-tool">
                    <span className="deen-tool-name">الخاتمة</span>
                    <span className="deen-tool-value">{percentText(khatma.value.pages, TOTAL_PAGES)} من المصحف</span>
                </Link>
                <Link to="/quran/hifz" className="deen-tool">
                    <span className="deen-tool-name">التحفيظ</span>
                    <span className="deen-tool-value">اسمع الآية وسجّل صوتك</span>
                </Link>
                <Link to="/quran/quiz" className="deen-tool">
                    <span className="deen-tool-name">أسئلة قرآن</span>
                    <span className="deen-tool-value">{ar(QUESTIONS.length)} سؤالًا</span>
                </Link>
                <Link to="/adhkar" className="deen-tool">
                    <span className="deen-tool-name">الأذكار</span>
                    <span className="deen-tool-value">الصباح والمساء والأدعية</span>
                </Link>
            </div>
        </>
    );
}
