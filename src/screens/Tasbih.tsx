import React, { useState } from 'react';
import { Card, CardTitle, Chips, Note } from '../components/ui';
import { ar } from '../lib/format';
import { useTasbih } from '../lib/store';
import { t } from '../lib/i18n';

const DHIKR = [
    { id: 'subhan', label: t('سبحان الله') },
    { id: 'hamd', label: t('الحمد لله') },
    { id: 'akbar', label: t('الله أكبر') },
    { id: 'tahlil', label: t('لا إله إلا الله') },
    { id: 'istighfar', label: t('أستغفر الله') },
    { id: 'hawla', label: t('لا حول ولا قوة إلا بالله') },
    { id: 'subhanhamdi', label: t('سبحان الله وبحمده') },
];

const TARGETS = [
    { id: 33, label: '33' },
    { id: 99, label: '99' },
    { id: 100, label: '100' },
    { id: 0, label: t('بلا حد') },
];

export default function Tasbih() {
    const { value, update, saved } = useTasbih();
    const [confirmReset, setConfirmReset] = useState(false);
    const ephemeral = (saved as { status?: string }).status === 'memory' || saved.ready === false;
    const dhikr = DHIKR.find((item) => item.id === value.dhikr) ?? DHIKR[0];
    const done = value.target > 0 && value.count >= value.target;

    const tap = () => {
        if (value.target > 0 && value.count >= value.target) {
            update({ count: 1, rounds: value.rounds + 1 });
            return;
        }
        update({ count: value.count + 1 });
    };

    return (
        <>
            <Chips
                label={t('الذكر')}
                options={DHIKR.map((item) => ({ id: item.id, label: item.label }))}
                value={value.dhikr}
                onChange={(id) => update({ dhikr: id, count: 0 })}
            />

            <Card className="deen-counter-card">
                <p className="deen-counter-dhikr">{dhikr.label}</p>
                <button type="button" className="deen-counter" onClick={tap} aria-label={`${t('عدّ')} ${dhikr.label}`}>
                    <span className="deen-counter-number">{ar(value.count)}</span>
                    <span className="deen-counter-of">{value.target > 0 ? `${t('من')} ${ar(value.target)}` : t('بلا حد')}</span>
                </button>
                <p className="deen-counter-rounds">{t('الجولات:')} {ar(value.rounds)}</p>
                {done ? <p className="deen-counter-done">{t('تمت الجولة. اضغط لتبدأ جولة جديدة.')}</p> : null}
            </Card>

            <Card>
                <CardTitle>{t('الهدف')}</CardTitle>
                <Chips label="عدد التسبيحات في الجولة" options={TARGETS} value={value.target} onChange={(id) => update({ target: id, count: 0 })} />
                <div className="deen-row-actions">
                    {confirmReset ? (
                        <>
                            <button
                                type="button"
                                className="deen-button"
                                onClick={() => {
                                    update({ count: 0, rounds: 0 });
                                    setConfirmReset(false);
                                }}
                            >
                                {t('تأكيد التصفير')}
                            </button>
                            <button type="button" className="deen-button is-quiet" onClick={() => setConfirmReset(false)}>
                                {t('إلغاء')}
                            </button>
                        </>
                    ) : (
                        <button type="button" className="deen-button is-quiet" onClick={() => setConfirmReset(true)}>
                            {t('ابدأ من جديد')}
                        </button>
                    )}
                </div>
                <Note>
                    {ephemeral
                        ? t('هذا المتصفح لا يحفظ العدّ بين الجلسات، فالعدّ يبقى في هذه الجلسة فقط.')
                        : t('العدّ محفوظ على جهازك، ويبقى كما هو عند إغلاق التطبيق وفتحه.')}
                </Note>
            </Card>
        </>
    );
}
