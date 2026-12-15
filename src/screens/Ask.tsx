import React, { useState } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { t } from '../lib/i18n';
import { searchQuran, type AyahHit } from '../lib/ask';
import { loadTafsir, type TafsirResult } from '../lib/tafsir';
import { surahLabel } from '../data';

type Answer = AyahHit & { tafsir?: TafsirResult | 'loading' | 'failed' };

const EXAMPLES = ['الصلاة في السفر', 'الربا', 'بر الوالدين', 'الغيبة', 'الوضوء'];

export default function Ask() {
    const [question, setQuestion] = useState('');
    const [asked, setAsked] = useState('');
    const [answers, setAnswers] = useState<Answer[]>([]);
    const [busy, setBusy] = useState(false);

    const run = async (text: string) => {
        const clean = text.trim();
        if (!clean) return;
        setBusy(true);
        setAsked(clean);
        const hits = searchQuran(clean, 6);
        setAnswers(hits.map((hit) => ({ ...hit, tafsir: 'loading' })));
        setBusy(false);
        // the tafsir of the top three, one after another so the list can draw first
        for (let i = 0; i < Math.min(3, hits.length); i += 1) {
            try {
                const tafsir = await loadTafsir(hits[i].surah, hits[i].ayah);
                setAnswers((current) => current.map((item, index) => (index === i ? { ...item, tafsir } : item)));
            } catch {
                setAnswers((current) => current.map((item, index) => (index === i ? { ...item, tafsir: 'failed' } : item)));
            }
        }
    };

    return (
        <>
            <Card>
                <CardTitle hint={t('من المصادر')}>{t('اسأل')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('اكتب سؤالك، وأنا أدوّر في القرآن والتفسير اللي جوه التطبيق وأوريك النص ومصدره. مفيش كلام من عندي.')}
                </p>
                <form
                    className="deen-ask-form"
                    onSubmit={(event) => {
                        event.preventDefault();
                        void run(question);
                    }}
                >
                    <input
                        className="deen-ask-input"
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        placeholder={t('مثال: الصلاة في السفر')}
                        aria-label={t('سؤالك')}
                        enterKeyHint="search"
                    />
                    <button type="submit" className="deen-button" disabled={busy || !question.trim()}>
                        {t('دوّر')}
                    </button>
                </form>
                <div className="deen-ask-examples">
                    {EXAMPLES.map((example) => (
                        <button
                            key={example}
                            type="button"
                            className="deen-ask-chip"
                            onClick={() => {
                                setQuestion(example);
                                void run(example);
                            }}
                        >
                            {example}
                        </button>
                    ))}
                </div>
            </Card>

            {asked ? (
                answers.length ? (
                    <Card>
                        <CardTitle hint={t('من القرآن')}>{t('النصوص اللي لقيتها')}</CardTitle>
                        <ol className="deen-ask-list">
                            {answers.map((answer) => (
                                <li key={`${answer.surah}:${answer.ayah}`} className="deen-ask-item">
                                    <p className="deen-ask-ayah">{answer.text}</p>
                                    <p className="deen-ask-ref">
                                        {`${t('سورة')} ${surahLabel(answer.surahName)} · ${t('الآية')} ${ar(answer.ayah)}`}
                                    </p>
                                    {answer.tafsir === 'loading' ? (
                                        <p className="deen-ask-tafsir is-muted">{t('بجيب التفسير…')}</p>
                                    ) : answer.tafsir === 'failed' ? (
                                        <p className="deen-ask-tafsir is-muted">{t('التفسير مش متاح دلوقتي — النص فوق هو الأساس.')}</p>
                                    ) : answer.tafsir ? (
                                        <p className="deen-ask-tafsir">
                                            <b>{t('التفسير الميسر:')}</b> {answer.tafsir.text}
                                        </p>
                                    ) : null}
                                </li>
                            ))}
                        </ol>
                        <a className="deen-button is-quiet" href="#/quran/mushaf/read">
                            {t('اقرأها في المصحف')}
                        </a>
                    </Card>
                ) : (
                    <Card>
                        <CardTitle>{t('مفيش نص')}</CardTitle>
                        <p className="deen-qibla-lead">
                            {t('مفيش آية في المصادر اللي عندي بتجاوب السؤال ده. اسأل شيخ موثوق، ومتقبلش جواب من غير مصدر.')}
                        </p>
                    </Card>
                )
            ) : null}

            <Note>
                {t('اللي فوق نصوص ومصادرها، مش فتوى. الأحكام في المسائل الشخصية بتختلف بالحال، واسأل شيخ فيها.')}
            </Note>
        </>
    );
}
