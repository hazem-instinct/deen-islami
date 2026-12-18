import React, { useState } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { t } from '../lib/i18n';
import { searchQuran, type AyahHit } from '../lib/ask';
import { loadTafsir, type TafsirResult } from '../lib/tafsir';
import { ayahText as quranAyah, surahByNumber, surahLabel } from '../data';
import { OFFLINE_TEXT } from '../lib/net';

/**
 * The chat screen. The app matches the question against the Quran text it ships with, then
 * asks the backend for the tafsir works and the hadith. Everything on the screen is the
 * sources' own wording with its reference under it; the app adds no sentence of its own.
 */

const ASK_URL = 'https://deen-islami.netlify.app/.netlify/functions/ask';

type Classical = { work: string; lead: string; schools: string[] };

type ServerQuran = { s: number; a: number; text?: string; summary: string; classical: Classical[] };

type ServerHadith = {
    i: string;
    m: string;
    g: string;
    a: string;
    r: string;
    e: string;
    c: string;
};

type ServerAnswer = { n: number; from: string; text: string };

type ServerResult = {
    answer: ServerAnswer[];
    quran: ServerQuran[];
    hadith: ServerHadith[];
    found: boolean;
    disclaimer: string;
    fatwa: string;
};

type Local = AyahHit & { tafsir?: TafsirResult | 'loading' | 'failed' };

const EXAMPLES = ['الصلاة في السفر', 'الربا', 'بر الوالدين', 'الغيبة', 'الوضوء'];

export default function Ask() {
    const [question, setQuestion] = useState('');
    const [asked, setAsked] = useState('');
    const [local, setLocal] = useState<Local[]>([]);
    const [result, setResult] = useState<ServerResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [offline, setOffline] = useState(false);

    /** The tafsir the app already knows how to fetch, used when the backend is unreachable. */
    const loadLocal = async (found: AyahHit[]) => {
        setLocal(found.map((hit) => ({ ...hit, tafsir: 'loading' })));
        for (let i = 0; i < Math.min(3, found.length); i += 1) {
            try {
                const tafsir = await loadTafsir(found[i].surah, found[i].ayah);
                setLocal((current) => current.map((item, index) => (index === i ? { ...item, tafsir } : item)));
            } catch {
                setLocal((current) => current.map((item, index) => (index === i ? { ...item, tafsir: 'failed' } : item)));
            }
        }
    };

    const run = async (text: string) => {
        const clean = text.trim();
        if (!clean) return;
        setAsked(clean);
        setResult(null);
        setOffline(false);
        setLoading(false);
        /* What the device holds goes on screen at once. The network only adds to it. */
        const found = searchQuran(clean, 4);
        void loadLocal(found);
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 4000);
        try {
            const response = await fetch(ASK_URL, {
                method: 'POST',
                signal: controller.signal,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    question: clean,
                    ayahs: found.slice(0, 3).map((hit) => ({
                        s: hit.surah,
                        a: hit.ayah,
                        t: quranAyah(hit.surah, hit.ayah),
                    })),
                }),
            });
            if (!response.ok) throw new Error('status');
            const data = (await response.json()) as ServerResult;
            setResult(data);
        } catch {
            setOffline(true);
        } finally {
            window.clearTimeout(timer);
            setLoading(false);
        }
    };

    const composer = (
        <div className="deen-chat-composer">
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
                    enterKeyHint="send"
                />
                <button type="submit" className="deen-button" disabled={loading || !question.trim()}>
                    {t('اسأل')}
                </button>
            </form>
            {!asked ? (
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
            ) : null}
        </div>
    );

    if (!asked) {
        return (
            <div className="deen-chat-shell">
                <div className="deen-chat-thread">
                    <Card>
                        <CardTitle hint={t('من المصادر')}>{t('اسأل')}</CardTitle>
                        <p className="deen-qibla-lead">
                            {t('اكتب سؤالك، وأنا أدوّر في القرآن وتفسيره والحديث وأوريك النص ومصدره. مفيش كلام من عندي.')}
                        </p>
                    </Card>
                    <Note>
                        {t('اللي فوق نصوص ومصادرها، مش فتوى. الأحكام في المسائل الشخصية بتختلف بالحال، واسأل شيخ فيها.')}
                    </Note>
                </div>
                {composer}
            </div>
        );
    }

    const quranSources = result?.quran ?? [];
    const hadithSources = result?.hadith ?? [];
    const nothing = !loading && result !== null && !result.found && local.length === 0;

    return (
        <div className="deen-chat-shell">
            <div className="deen-chat-thread">
            <Card>
                <p className="deen-chat-question">{asked}</p>
                {loading ? <p className="deen-chat-wait">{t('بدوّر في المصادر…')}</p> : null}

                {result && result.answer.length ? (
                    <div className="deen-chat-answer">
                        <p className="deen-chat-head">{t('الجواب')}</p>
                        {result.answer.map((item) => (
                            <div key={item.n} className="deen-chat-quote">
                                <p className="deen-chat-text">{item.text}</p>
                                <p className="deen-ask-ref">{item.from}</p>
                            </div>
                        ))}
                    </div>
                ) : null}

                {nothing ? (
                    <p className="deen-qibla-lead">
                        {t('المصادر اللي عندي ما لقيت فيها جواب واضح للسؤال ده. اسأل شيخ موثوق، ومتقبلش جواب من غير مصدر.')}
                    </p>
                ) : null}
            </Card>

            {result && quranSources.length ? (
                <Card>
                    <CardTitle hint={t('من القرآن وتفسيره')}>{t('المصادر')}</CardTitle>
                    <ol className="deen-ask-list">
                        {quranSources.map((item) => (
                            <li key={`${item.s}:${item.a}`} className="deen-ask-item">
                                <p className="deen-ask-ayah">{item.text || quranAyah(item.s, item.a)}</p>
                                <p className="deen-ask-ref">
                                    {`${t('سورة')} ${surahLabel(surahByNumber(item.s).name)} · ${t('الآية')} ${ar(item.a)}`}
                                </p>
                                {item.classical.map((work) => (
                                    <div key={work.work} className="deen-src-work">
                                        <p className="deen-src-name">{work.work}</p>
                                        {work.schools.map((sentence) => (
                                            <p key={sentence.slice(0, 24)} className="deen-src-quote">
                                                {sentence}
                                            </p>
                                        ))}
                                        <p className="deen-src-lead">{work.lead}</p>
                                    </div>
                                ))}
                            </li>
                        ))}
                    </ol>
                </Card>
            ) : null}

            {hadithSources.length ? (
                <Card>
                    <CardTitle hint={t('من الموسوعة الحديثية')}>{t('الحديث')}</CardTitle>
                    <ol className="deen-ask-list">
                        {hadithSources.map((item) => (
                            <li key={item.i} className="deen-ask-item">
                                <p className="deen-ask-ayah">{item.m}</p>
                                <p className="deen-ask-ref">
                                    {[item.g, item.a, item.r].filter(Boolean).join(' · ')}
                                </p>
                                {item.e ? <p className="deen-ask-tafsir">{item.e}</p> : null}
                            </li>
                        ))}
                    </ol>
                </Card>
            ) : null}

            {local.length ? (
                <Card>
                    <CardTitle hint={t('من التطبيق')}>{t('المصادر')}</CardTitle>
                    <p className="deen-qibla-lead">
                        {offline
                            ? `${t(OFFLINE_TEXT)} — ${t('دي النصوص اللي عندي في التطبيق.')}`
                            : t('دي النصوص اللي عندي في التطبيق، وبكمّل من المصادر.')}
                    </p>
                    <ol className="deen-ask-list">
                        {local.map((item) => (
                            <li key={`${item.surah}:${item.ayah}`} className="deen-ask-item">
                                <p className="deen-ask-ayah">{item.text}</p>
                                <p className="deen-ask-ref">
                                    {`${t('سورة')} ${surahLabel(item.surahName)} · ${t('الآية')} ${ar(item.ayah)}`}
                                </p>
                                {item.tafsir === 'loading' ? (
                                    <p className="deen-ask-tafsir is-muted">{t('بجيب التفسير…')}</p>
                                ) : item.tafsir === 'failed' ? (
                                    <p className="deen-ask-tafsir is-muted">{t('التفسير مش متاح دلوقتي — النص فوق هو الأساس.')}</p>
                                ) : item.tafsir ? (
                                    <p className="deen-ask-tafsir">
                                        <b>{t('التفسير الميسر:')}</b> {item.tafsir.text}
                                    </p>
                                ) : null}
                            </li>
                        ))}
                    </ol>
                </Card>
            ) : null}

            <Note>
                {t('ده اللي في المصادر اللي فوق، مش فتوى. ولو المسألة تخصك، اسأل شيخ موثوق.')}
                <br />
                {t('مفيش عندي مصدر فتوى معتمد أربطه بيه، فالتطبيق ما بيدّيش فتاوى.')}
            </Note>
            </div>
            {composer}
        </div>
    );
}
