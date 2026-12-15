import React, { useRef } from 'react';
import { Card, CardTitle, Chips, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { ar, percentText } from '../lib/format';
import { JUZ_ENDS, TOTAL_PAGES, todayKey, useKhatma } from '../lib/store';
import { t } from '../lib/i18n';

const DAILY = [
    { id: 5, label: t('5 صفحات') },
    { id: 10, label: t('10 صفحات') },
    { id: 20, label: t('20 صفحة') },
    { id: 30, label: t('30 صفحة') },
];

export default function Khatma() {
    const { value, update, saved } = useKhatma();
    const ephemeral = (saved as { status?: string }).status === 'memory' || saved.ready === false;
    const pages = Math.min(TOTAL_PAGES, Math.max(0, value.pages));
    const doneJuz = JUZ_ENDS.filter((end) => pages >= end).length;
    const remaining = TOTAL_PAGES - pages;
    const days = value.daily > 0 ? Math.ceil(remaining / value.daily) : 0;
    const step = (delta: number) => update({ pages: Math.min(TOTAL_PAGES, Math.max(0, pages + delta)) });
    const todayPages = value.day === todayKey() ? value.todayPages : 0;
    const todayLeft = Math.max(0, value.daily - todayPages);
    const hostRef = useRef<HTMLDivElement | null>(null);

    return (
        <>
            <RouteTabs items={QURAN_TABS} />

            <Card className="deen-offline-row">
                <button
                    type="button"
                    className="deen-offline-open"
                    onClick={() => {
                        const kit = (window as unknown as {
                            deenOfflineKit?: { toggle: (host: HTMLElement | null) => void };
                        }).deenOfflineKit;
                        if (kit) kit.toggle(hostRef.current);
                    }}
                >
                    <span className="deen-offline-title">{t('من غير نت')}</span>
                    <span className="deen-offline-sub" data-offline-summary>
                        {t('نزّل التفسير والأصوات مرة واحدة، وتشتغل بعدها من غير نت.')}
                    </span>
                </button>
                <div ref={hostRef} />
            </Card>

            <Card className="deen-khatma">
                <p className="deen-next-label">{t('النهاردة')}</p>
                <p className="deen-khatma-percent">
                    {remaining === 0 ? t('ختمت') : todayLeft === 0 ? t('خلصت ورد النهاردة ✓') : `${ar(todayLeft)} ${t('صفحة عليك')}`}
                </p>
                <p className="deen-next-count">
                    {`${t('قرأت النهاردة')} ${ar(todayPages)} ${t('من')} ${ar(value.daily)} ${t('صفحة · آخر صفحة وقفت عندها')} ${ar(pages)}`}
                </p>
            </Card>

            <Card className="deen-khatma">
                <p className="deen-next-label">{t('تقدمك في الختمة')}</p>
                <p className="deen-khatma-percent">{percentText(pages, TOTAL_PAGES)}</p>
                <div className="deen-bar deen-bar-tall">
                    <span style={{ width: `${(pages / TOTAL_PAGES) * 100}%` }} />
                </div>
                <p className="deen-next-count">
                    {ar(doneJuz)} من {ar(30)} جزءًا · {ar(pages)} صفحة من {ar(TOTAL_PAGES)}
                </p>
            </Card>

            <Card>
                <CardTitle hint={`${ar(remaining)} ${t('صفحة متبقية')}`}>{t('الأجزاء')}</CardTitle>
                <div className="deen-juz-grid" role="group" aria-label={t('أجزاء القرآن')}>
                    {JUZ_ENDS.map((end, index) => {
                        const done = pages >= end;
                        const start = index === 0 ? 1 : JUZ_ENDS[index - 1] + 1;
                        return (
                            <button
                                key={end}
                                type="button"
                                className={`deen-juz ${done ? 'is-done' : ''}`}
                                aria-pressed={done}
                                aria-label={`${t('الجزء')} ${ar(index + 1)}${t('، من الصفحة')} ${ar(start)} ${t('إلى')} ${ar(end)}`}
                                onClick={() => update({ pages: done ? start - 1 : end })}
                            >
                                {ar(index + 1)}
                            </button>
                        );
                    })}
                </div>
                <Note>{t('اضغط على الجزء الذي أتممته، وإن ضغطت عليه مرة أخرى يُلغى.')}</Note>
            </Card>

            <Card>
                <CardTitle hint={t('آخر صفحة وصلت لها')}>{t('الصفحة')}</CardTitle>
                <div className="deen-page-row">
                    <button type="button" className="deen-step" onClick={() => step(-10)} aria-label={t('عشر صفحات للخلف')}>
                        −10
                    </button>
                    <button type="button" className="deen-step" onClick={() => step(-1)} aria-label={t('صفحة للخلف')}>
                        −1
                    </button>
                    <span className="deen-page-number">{ar(pages)}</span>
                    <button type="button" className="deen-step" onClick={() => step(1)} aria-label={t('صفحة للأمام')}>
                        +1
                    </button>
                    <button type="button" className="deen-step" onClick={() => step(10)} aria-label={t('عشر صفحات للأمام')}>
                        +10
                    </button>
                </div>
            </Card>

            <Card>
                <CardTitle>{t('معدلك اليومي')}</CardTitle>
                <Chips label="عدد الصفحات في اليوم" options={DAILY} value={value.daily} onChange={(id) => update({ daily: id })} />
                <p className="deen-estimate">
                    {remaining === 0 ? t('تممت الختمة. تقبل الله.') : `${t('بمعدل')} ${ar(value.daily)} ${t('صفحة في اليوم، تقدر تختم في')} ${ar(days)} ${t('يومًا.')}`}
                </p>
                <Note>
                    {ephemeral
                        ? t('هذا المتصفح لا يحفظ التقدم بين الجلسات، فالتقدم يبقى في هذه الجلسة فقط.')
                        : t('تقدمك محفوظ على جهازك، ويبقى كما هو عند فتح التطبيق مرة أخرى.')}
                </Note>
            </Card>
        </>
    );
}
