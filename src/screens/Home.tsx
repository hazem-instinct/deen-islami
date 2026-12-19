import React from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Bar } from '../components/ui';
import { ar, clockText, durationText, percentText } from '../lib/format';
import { FIVE, PRAYER_NAMES, nextPrayer, prayerHours } from '../lib/prayer';
import { qiblaBearing } from '../lib/qibla';
import { settingsZone, useSettings } from '../lib/settings';
import { useNow } from '../lib/useNow';
import { todayKey, useKhatma, useTasbih, TOTAL_PAGES } from '../lib/store';
import { LEVELS } from '../data/quiz';
import { t, t2 } from '../lib/i18n';
import PrayerAudioCard from '../components/PrayerAudioCard';

export default function Home() {
    const now = useNow();
    const { settings } = useSettings();
    const tz = settingsZone(settings);
    const times = prayerHours(now, settings, settings.method, settings.asr, tz);
    const next = nextPrayer(now, settings, settings.method, settings.asr, tz);
    const tasbih = useTasbih();
    const khatma = useKhatma();
    const khatmaPages = Math.min(TOTAL_PAGES, Math.max(0, khatma.value.pages));
    const daily = Math.max(1, khatma.value.daily || 20);
    const todayPages = khatma.value.day === todayKey() ? khatma.value.todayPages : 0;
    const todayLeft = Math.max(0, daily - todayPages);
    const nextPage = Math.min(TOTAL_PAGES, khatmaPages + 1);
    const khatmaStarted = khatmaPages > 0 || todayPages > 0;
    const openTodayPage = () => {
        try {
            window.sessionStorage.setItem('deen-open-page', String(nextPage));
        } catch {
            /* the reader falls back to the last verse it knows */
        }
    };
    const bearing = Math.round(qiblaBearing(settings.lat, settings.lon));

    return (
        <>
            <Card className="deen-next">
                <p className="deen-next-label">{t('الصلاة القادمة')}</p>
                <div className="deen-next-row">
                    <p className="deen-next-name">{t(PRAYER_NAMES[next.key])}</p>
                    <p className="deen-next-time">{clockText(times[next.key])}</p>
                </div>
                <p className="deen-next-count">{t2('بعد', 'in')} {durationText(next.at.getTime() - now.getTime())}</p>
                <Bar value={next.progress} label={t('ما مضى من الوقت بين الصلاتين')} />
                <p className="deen-next-where">{settings.label} · {settings.cityId === 'current' ? t('بتوقيت جهازك') : t('بتوقيت المدينة')}</p>
            </Card>

            <Card className="deen-today">
                <p className="deen-next-label">{t('ورد النهاردة')}</p>
                <p className="deen-today-main">
                    {khatmaStarted
                        ? todayLeft === 0
                            ? t('خلصت ورد النهاردة ✓')
                            : `${ar(todayLeft)} ${t2('صفحة عليك', 'pages left')}`
                        : t('لسه ما بدأتش الختمة')}
                </p>
                <p className="deen-next-count">
                    {khatmaStarted
                        ? t2(`قريت ${ar(todayPages)} من ${ar(daily)} صفحة · تبدأ من صفحة ${ar(nextPage)}`, `Read ${ar(todayPages)} of ${ar(daily)} pages · next is page ${ar(nextPage)}`)
                        : t('اختار وردك وأنا أحسب لك كل يوم')}
                </p>
                <Link
                    to={khatmaStarted ? '/quran/mushaf/read' : '/quran'}
                    className="deen-today-go"
                    onClick={khatmaStarted ? openTodayPage : undefined}
                >
                    {khatmaStarted ? t('افتح صفحة النهاردة') : t('اضبط الورد')}
                </Link>
            </Card>

            <Link to="/quran/listen" className="deen-listen-entry">
                <span className="deen-listen-entry-text">
                    <span className="deen-listen-entry-title">{t('الاستماع للقرآن')}</span>
                    <span className="deen-listen-entry-sub">{t('اختر الشيخ والسورة')}</span>
                </span>
                <span className="deen-listen-entry-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
                        <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
                    </svg>
                </span>
            </Link>

            <Link to="/prophets" className="deen-listen-entry">
                <span className="deen-listen-entry-text">
                    <span className="deen-listen-entry-title">{t('قصص الأنبياء')}</span>
                    <span className="deen-listen-entry-sub">{t('٢٥ نبيًّا · والصوت بينزل على تليفونك')}</span>
                </span>
                <span className="deen-listen-entry-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
                        <path d="M4.5 5.2A2.2 2.2 0 0 1 6.7 3H11v15H6.7a2.2 2.2 0 0 0-2.2 2.2V5.2z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                        <path d="M19.5 5.2A2.2 2.2 0 0 0 17.3 3H13v15h4.3a2.2 2.2 0 0 1 2.2 2.2V5.2z" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
                    </svg>
                </span>
            </Link>

            <a href="./download/nasayem.apk" className="deen-listen-entry deen-app-download" download>
                <span className="deen-listen-entry-text">
                    <span className="deen-listen-entry-title">{t('نزّل التطبيق')}</span>
                    <span className="deen-listen-entry-sub">{t('نسائم كتطبيق أندرويد: ودجت المواقيت على الشاشة. أول فتح محتاج نت، وبعد كده بيشتغل على المحتوى اللي اتحمّل.')}</span>
                </span>
                <span className="deen-listen-entry-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="20" height="20" focusable="false">
                        <path d="M12 4v10.5M12 14.5 8 10.5M12 14.5l4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        <path d="M5 18.5h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                    </svg>
                </span>
            </a>

            <Card>
                <CardTitle hint={t('اليوم')}>{t('مواعيد الصلاة')}</CardTitle>
                <ul className="deen-times">
                    {FIVE.map((key) => (
                        <li key={key} className={key === next.key ? 'is-next' : ''}>
                            <span className="deen-time-name">{t(PRAYER_NAMES[key])}</span>
                            <span className="deen-time-value">{clockText(times[key])}</span>
                        </li>
                    ))}
                </ul>
            </Card>

            <PrayerAudioCard />
        </>
    );
}
