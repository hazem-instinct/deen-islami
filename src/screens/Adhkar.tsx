import React, { useState } from 'react';
import { Card, CardTitle, Note, RouteTabs } from '../components/ui';
import { ar, percentText } from '../lib/format';
import { ADHKAR } from '../data';
import { t } from '../lib/i18n';

export default function Adhkar() {
    const [counts, setCounts] = useState<number[]>(() => ADHKAR.items.map(() => 0));
    const done = ADHKAR.items.filter((item, index) => counts[index] >= item.repeat).length;

    const tap = (index: number) => {
        const repeat = ADHKAR.items[index].repeat;
        setCounts((current) => current.map((value, position) => (position === index ? Math.min(repeat, value + 1) : value)));
    };

    return (
        <>
            <RouteTabs
                items={[
                    { to: '/adhkar', label: t('الصباح والمساء'), end: true },
                    { to: '/adhkar/duas', label: t('الأدعية') },
                ]}
            />

            <Card>
                <CardTitle hint={`${ar(done)} ${t('من')} ${ar(ADHKAR.items.length)}`}>{t('أذكار الصباح والمساء')}</CardTitle>
                <div className="deen-bar">
                    <span style={{ width: `${(done / ADHKAR.items.length) * 100}%` }} />
                </div>
                <Note>
                    {t('تُقرأ في الصباح والمساء. اضغط على الذكر بعد كل مرة، والنص كما ورد في حصن المسلم، وفيه لفظ الصباح والمساء حيث اختلفا.')}
                </Note>
            </Card>

            <div className="deen-adhkar">
                {ADHKAR.items.map((item, index) => {
                    const count = counts[index];
                    const finished = count >= item.repeat;
                    return (
                        <button
                            key={index}
                            type="button"
                            className={`deen-dhikr ${finished ? 'is-done' : ''}`}
                            onClick={() => tap(index)}
                            aria-label={`${item.text.slice(0, 30)}${t('… اضغط للعدّ')}`}
                        >
                            <span className="deen-dhikr-text">{item.text}</span>
                            <span className="deen-dhikr-count">
                                {item.repeat > 1 ? `${ar(count)} ${t('من')} ${ar(item.repeat)}` : finished ? t('تم') : t('اضغط للعدّ')}
                            </span>
                        </button>
                    );
                })}
            </div>

            <Card>
                <CardTitle>{t('المصدر')}</CardTitle>
                <Note>{ADHKAR.source}{t('، باب')} {ADHKAR.title}.</Note>
                <div className="deen-row-actions">
                    <button type="button" className="deen-button is-quiet" onClick={() => setCounts(ADHKAR.items.map(() => 0))}>
                        {t('ابدأ من جديد')}
                    </button>
                </div>
                <Note>{t('العدّ هنا للجلسة الحالية فقط، ويبدأ من جديد لما تفتح التطبيق.')}</Note>
            </Card>
        </>
    );
}
