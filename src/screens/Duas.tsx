import React, { useState } from 'react';
import { Card, CardTitle, Note, RouteTabs } from '../components/ui';
import { ar } from '../lib/format';
import { DUAS, ayahText, surahByNumber, surahLabel } from '../data';
import { t } from '../lib/i18n';

const QURAN_DUAS: { surah: number; ayah: number }[] = [
    { surah: 2, ayah: 201 },
    { surah: 3, ayah: 8 },
    { surah: 7, ayah: 23 },
    { surah: 20, ayah: 25 },
    { surah: 23, ayah: 118 },
    { surah: 25, ayah: 74 },
];

export default function Duas() {
    const [open, setOpen] = useState<number | null>(DUAS.chapters[0]?.id ?? null);

    return (
        <>
            <RouteTabs
                items={[
                    { to: '/adhkar', label: t('الصباح والمساء'), end: true },
                    { to: '/adhkar/duas', label: t('الأدعية') },
                ]}
            />

            <Card>
                <CardTitle hint={t('من القرآن')}>{t('أدعية قرآنية')}</CardTitle>
                <ul className="deen-dua-list">
                    {QURAN_DUAS.map((entry) => (
                        <li key={`${entry.surah}-${entry.ayah}`}>
                            <p className="deen-dua-text">{ayahText(entry.surah, entry.ayah)}</p>
                            <p className="deen-dua-source">
                                سورة {surahLabel(surahByNumber(entry.surah).name)}، الآية {ar(entry.ayah)}
                            </p>
                        </li>
                    ))}
                </ul>
            </Card>

            <CardTitle hint={`${ar(DUAS.chapters.length)} ${t('بابًا')}`}>{t('أدعية من السنة')}</CardTitle>
            <div className="deen-chapters">
                {DUAS.chapters.map((chapter) => {
                    const isOpen = open === chapter.id;
                    return (
                        <div key={chapter.id} className={`deen-chapter ${isOpen ? 'is-open' : ''}`}>
                            <button type="button" className="deen-chapter-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : chapter.id)}>
                                <span>{chapter.title}</span>
                                <span className="deen-chapter-count">{ar(chapter.items.length)}</span>
                            </button>
                            {isOpen ? (
                                <ul className="deen-dua-list">
                                    {chapter.items.map((item, index) => (
                                        <li key={index}>
                                            <p className="deen-dua-text">{item.text}</p>
                                            {item.repeat > 1 ? <p className="deen-dua-source">{t('تُقال')} {ar(item.repeat)} {t('مرات')}</p> : null}
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </div>
                    );
                })}
            </div>

            <Note>{t('المصدر:')} {DUAS.source} {t('للشيخ سعيد بن علي بن وهف القحطاني.')}</Note>
        </>
    );
}
