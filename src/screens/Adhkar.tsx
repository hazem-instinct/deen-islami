import React, { useState } from 'react';
import { Card, CardTitle, Note, RouteTabs } from '../components/ui';
import { ar } from '../lib/format';
import { ADHKAR } from '../data';
import { t } from '../lib/i18n';

type Part = 'morning' | 'evening';

export default function Adhkar() {
    /* Morning before mid-afternoon, evening after: he opens it once and it is already on the
       list that belongs to the hour. */
    const [part, setPart] = useState<Part>(() => (new Date().getHours() < 15 ? 'morning' : 'evening'));
    const [counts, setCounts] = useState<Record<Part, number[]>>(() => ({
        morning: ADHKAR.morning.map(() => 0),
        evening: ADHKAR.evening.map(() => 0),
    }));

    const items = part === 'morning' ? ADHKAR.morning : ADHKAR.evening;
    const current = counts[part];
    const done = items.filter((item, index) => current[index] >= item.repeat).length;

    const tap = (index: number) => {
        const repeat = items[index].repeat;
        setCounts((all) => ({ ...all, [part]: all[part].map((value, position) => (position === index ? Math.min(repeat, value + 1) : value)) }));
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
                <CardTitle hint={`${ar(done)} ${t('من')} ${ar(items.length)}`}>
                    {part === 'morning' ? t('أذكار الصباح') : t('أذكار المساء')}
                </CardTitle>
                <div className="deen-chips" role="group" aria-label={t('صباح أم مساء')}>
                    <button type="button" className={`deen-chip ${part === 'morning' ? 'is-on' : ''}`} aria-pressed={part === 'morning'} onClick={() => setPart('morning')}>
                        {t('الصباح')} · {ar(ADHKAR.morning.length)}
                    </button>
                    <button type="button" className={`deen-chip ${part === 'evening' ? 'is-on' : ''}`} aria-pressed={part === 'evening'} onClick={() => setPart('evening')}>
                        {t('المساء')} · {ar(ADHKAR.evening.length)}
                    </button>
                </div>
                <div className="deen-bar">
                    <span style={{ width: `${(done / items.length) * 100}%` }} />
                </div>
                <Note>
                    {part === 'morning'
                        ? t('أذكار الصباح بلفظها، من بعد الفجر إلى الضحى. اضغط على الذكر بعد كل مرة.')
                        : t('أذكار المساء بلفظها، من بعد العصر إلى المغرب. اضغط على الذكر بعد كل مرة.')}
                </Note>
            </Card>

            <div className="deen-adhkar">
                {items.map((item, index) => {
                    const count = current[index];
                    const finished = count >= item.repeat;
                    return (
                        <button
                            key={`${part}-${index}`}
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
                <Note>{ADHKAR.source}{t('، باب أذكار الصباح والمساء.')} {t(ADHKAR.note)}</Note>
                <div className="deen-row-actions">
                    <button type="button" className="deen-button is-quiet" onClick={() => setCounts((all) => ({ ...all, [part]: items.map(() => 0) }))}>
                        {t('ابدأ من جديد')}
                    </button>
                </div>
            </Card>
        </>
    );
}
