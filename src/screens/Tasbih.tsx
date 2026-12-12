import React, { useState } from 'react';
import { Card, CardTitle, Chips, Note } from '../components/ui';
import { ar } from '../lib/format';
import { useTasbih } from '../lib/store';

const DHIKR = [
    { id: 'subhan', label: 'سبحان الله' },
    { id: 'hamd', label: 'الحمد لله' },
    { id: 'akbar', label: 'الله أكبر' },
    { id: 'tahlil', label: 'لا إله إلا الله' },
    { id: 'istighfar', label: 'أستغفر الله' },
    { id: 'hawla', label: 'لا حول ولا قوة إلا بالله' },
    { id: 'subhanhamdi', label: 'سبحان الله وبحمده' },
];

const TARGETS = [
    { id: 33, label: '33' },
    { id: 99, label: '99' },
    { id: 100, label: '100' },
    { id: 0, label: 'بلا حد' },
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
                label="الذكر"
                options={DHIKR.map((item) => ({ id: item.id, label: item.label }))}
                value={value.dhikr}
                onChange={(id) => update({ dhikr: id, count: 0 })}
            />

            <Card className="deen-counter-card">
                <p className="deen-counter-dhikr">{dhikr.label}</p>
                <button type="button" className="deen-counter" onClick={tap} aria-label={`عدّ ${dhikr.label}`}>
                    <span className="deen-counter-number">{ar(value.count)}</span>
                    <span className="deen-counter-of">{value.target > 0 ? `من ${ar(value.target)}` : 'بلا حد'}</span>
                </button>
                <p className="deen-counter-rounds">الجولات: {ar(value.rounds)}</p>
                {done ? <p className="deen-counter-done">تمت الجولة. اضغط لتبدأ جولة جديدة.</p> : null}
            </Card>

            <Card>
                <CardTitle>الهدف</CardTitle>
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
                                تأكيد التصفير
                            </button>
                            <button type="button" className="deen-button is-quiet" onClick={() => setConfirmReset(false)}>
                                إلغاء
                            </button>
                        </>
                    ) : (
                        <button type="button" className="deen-button is-quiet" onClick={() => setConfirmReset(true)}>
                            ابدأ من جديد
                        </button>
                    )}
                </div>
                <Note>
                    {ephemeral
                        ? 'هذا المتصفح لا يحفظ العدّ بين الجلسات، فالعدّ يبقى في هذه الجلسة فقط.'
                        : 'العدّ محفوظ على جهازك، ويبقى كما هو عند إغلاق التطبيق وفتحه.'}
                </Note>
            </Card>
        </>
    );
}
