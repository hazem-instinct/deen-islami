import React, { useState } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { t } from '../lib/i18n';
import { searchQuran, type AyahHit } from '../lib/ask';
import { loadTafsir, type TafsirResult } from '../lib/tafsir';
import { ayahText as quranAyah, surahByNumber, surahLabel } from '../data';
import { OFFLINE_TEXT } from '../lib/net';
import { searchHadith, SUNNAH_SLUG, type HadithHit } from '../lib/hadithSearch';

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
    const [hadiths, setHadiths] = useState<HadithHit[]>([]);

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
        void searchHadith(clean, 2).then(setHadiths).catch(() => setHadiths([]));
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
    const nothing = !loading && result !== null && !result.found && local.length === 0;

    /* The first line is the answer itself when a source states one; otherwise the screen says
       plainly that it only has the texts. Nothing here is written by the app. */
    const anyCards = local.length > 0 || hadiths.length > 0;
    /* One state, one sentence, and no sentence of the app's own beyond it: the screen shows the
       sources' wording. Anything the backend wrote is not shown, because it cannot be checked. */
    const lead = anyCards
        ? offline
            ? `${t(OFFLINE_TEXT)} — ${t('دي أقرب النصوص اللي عندي على تليفونك، بالنص والمرجع.')}`
            : t('دي أقرب النصوص اللي لقيتها للسؤال ده، بالنص والمرجع:')
        : offline
          ? `${t(OFFLINE_TEXT)} — ${t('ومالقيتش في اللي على تليفونك حاجة مؤكدة للسؤال ده، فمش هألّف لك جواب.')}`
          : t('مالقيتش في اللي على تليفونك حاجة مؤكدة للسؤال ده. البحث في المصادر الموثوقة على النت لسه مش متاح في النسخة دي، فمش هألّف لك جواب.');

    const quranCards = local.slice(0, 3);
    const hadithCards = hadiths.slice(0, 2);

    const summary =
        quranCards.length || hadithCards.length
            ? `${t('اللي فوق من')} ${[
                  quranCards.length ? t('القرآن') : '',
                  hadithCards.length ? t('الحديث') : '',
              ]
                  .filter(Boolean)
                  .join(` ${t('و')} `)}${t('، بالنص والمصدر. مفيش حكم من عند التطبيق.')}`
            : '';

    const gradeLabel = (grades: { name: string; grade: string }[]): string => {
        const first = grades[0];
        if (!first) return '';
        const map: Record<string, string> = { sahih: 'صحيح', hasan: 'حسن', "da'if": 'ضعيف', daif: 'ضعيف' };
        const word = map[first.grade.trim().toLowerCase()] ?? first.grade.trim();
        return `${first.name}: ${word}`;
    };

    return (
        <div className="deen-chat-shell">
            <div className="deen-chat-thread">
                <Card>
                    <p className="deen-chat-question">{asked}</p>
                    {loading ? <p className="deen-chat-wait">{t('بدوّر في المصادر…')}</p> : null}
                    {lead ? <p className="deen-answer-lead">{lead}</p> : null}
                    {nothing ? (
                        <p className="deen-qibla-lead">
                            {t('المصادر اللي عندي ما لقيت فيها جواب واضح للسؤال ده. اسأل شيخ موثوق، ومتقبلش جواب من غير مصدر.')}
                        </p>
                    ) : null}

                </Card>

                {quranCards.map((item) => (
                    <div className="deen-ev" key={`q-${item.surah}:${item.ayah}`}>
                        <div className="deen-ev-top">
                            <span className="deen-ev-label">{t('قرآن')}</span>
                            <span className="deen-ev-chip">
                                {`${t('سورة')} ${surahLabel(surahByNumber(item.surah).name)} ${ar(item.surah)}:${ar(item.ayah)}`}
                            </span>
                        </div>
                        <p className="deen-ev-text">{quranAyah(item.surah, item.ayah)}</p>
                        <div className="deen-ev-links">
                            <a href={`https://quran.com/${item.surah}/${item.ayah}`} target="_blank" rel="noopener noreferrer">
                                {t('افتح الآية')}
                            </a>
                            <a href={`#/quran/mushaf/read?page=${item.surah}`}>{t('في المصحف')}</a>
                        </div>
                    </div>
                ))}

                {hadithCards.map((hit) => (
                    <div className="deen-ev" key={`h-${hit.collectionId}-${hit.number}`}>
                        <div className="deen-ev-top">
                            <span className="deen-ev-label">{t('حديث')}</span>
                            <span className="deen-ev-chip">{`${hit.collectionName} · ${ar(hit.number)}`}</span>
                            {hit.grades.length ? <span className="deen-ev-chip is-grade">{gradeLabel(hit.grades)}</span> : null}
                        </div>
                        <p className="deen-ev-hadith">{hit.text}</p>
                        <div className="deen-ev-links">
                            <a href={`#/hadith/${hit.collectionId}`}>{t('اقرأ الحديث')}</a>
                            <a
                                href={`https://sunnah.com/${SUNNAH_SLUG[hit.collectionId] ?? hit.collectionId}:${hit.number}`}
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {t('على sunnah.com')}
                            </a>
                        </div>
                    </div>
                ))}

                {summary ? (
                    <div className="deen-summary">
                        <p className="deen-summary-title">{t('الخلاصة')}</p>
                        <p>{summary}</p>
                    </div>
                ) : null}

                <Note>
                    {t('ده اللي في المصادر اللي فوق، مش فتوى. ولو المسألة تخصك، اسأل شيخ موثوق.')}
                </Note>
            </div>
            {composer}
        </div>
    );
}
