import React, { useEffect, useState } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { t } from '../lib/i18n';
import { searchQuran, type AyahHit } from '../lib/ask';
import { loadTafsir, type TafsirResult } from '../lib/tafsir';
import { ayahText as quranAyah, surahByNumber, surahLabel } from '../data';
import { OFFLINE_TEXT } from '../lib/net';
import { searchHadith, SUNNAH_SLUG, type HadithHit } from '../lib/hadithSearch';
import { searchQuranOnline, type OnlineAyah } from '../lib/askOnline';
import { type Passage } from '../lib/composeAnswer';
import { loadIbnKathir, type TafsirPassage } from '../lib/explain';
import { askModel, type SchoolAnswer } from '../lib/askModel';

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

/** Everything the written answer is allowed to rest on: the cards that are actually on screen. */
function buildPassages(local: Local[], online: OnlineAyah[], hadiths: HadithHit[]): Passage[] {
    const mergedQuran = [
        ...local.map((hit) => ({ surah: hit.surah, ayah: hit.ayah })),
        ...online
            .filter((hit) => !local.some((own) => own.surah === hit.surah && own.ayah === hit.ayah))
            .map((hit) => ({ surah: hit.surah, ayah: hit.ayah })),
    ];
    return [
        ...mergedQuran.slice(0, 4).map((card) => ({
            kind: 'quran' as const,
            ref: `${t('سورة')} ${surahLabel(surahByNumber(card.surah).name)} ${ar(card.surah)}:${ar(card.ayah)}`,
            text: quranAyah(card.surah, card.ayah),
            link: `https://quran.com/${card.surah}/${card.ayah}`,
        })),
        ...hadiths.slice(0, 2).map((hit) => ({
            kind: 'hadith' as const,
            ref: `${hit.collectionName} ${ar(hit.number)}`,
            text: hit.text,
            link: `https://sunnah.com/${SUNNAH_SLUG[hit.collectionId] ?? hit.collectionId}:${hit.number}`,
        })),
    ];
}


export default function Ask() {
    const [question, setQuestion] = useState('');
    const [asked, setAsked] = useState('');
    const [local, setLocal] = useState<Local[]>([]);
    const [result, setResult] = useState<ServerResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [offline, setOffline] = useState(false);
    const [hadiths, setHadiths] = useState<HadithHit[]>([]);
    const [online, setOnline] = useState<OnlineAyah[]>([]);
    const [tafsirPassages, setTafsirPassages] = useState<TafsirPassage[]>([]);
    const [modelAnswer, setModelAnswer] = useState('');
    const [modelSchools, setModelSchools] = useState<SchoolAnswer[]>([]);
    const [modelSummary, setModelSummary] = useState('');
    const [modelNeedsScholar, setModelNeedsScholar] = useState(false);
    const [modelFor, setModelFor] = useState('');
    const [modelPending, setModelPending] = useState(false);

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
        setOnline([]);
        setTafsirPassages([]);
        setModelAnswer('');
        setModelSchools([]);
        setModelSummary('');
        setModelNeedsScholar(false);
        setModelFor('');
        setModelPending(false);
        setOffline(false);
        setLoading(false);
        /* What the device holds goes on screen at once. The network only adds to it. */
        const found = searchQuran(clean, 4);
        void loadLocal(found);
        void searchHadith(clean, 2).then(setHadiths).catch(() => setHadiths([]));
        void searchQuranOnline(clean, 4)
            .then((found) => setOnline(found))
            .catch(() => setOnline([]));
        /* No generated text anywhere: the screen shows the device's own matches and, when the
           network is up, what the open Quran source returns. */
        if (typeof navigator !== 'undefined' && navigator.onLine === false) setOffline(true);
        /* the tafsir that ships with the app explains the verses it finds, with no network */
        const verses = found.slice(0, 2);
        const needle = (clean.split(/\s+/).filter((word) => word.length > 2)[0] ?? '').replace(/^(ال)/, '');
        void Promise.all(verses.map((hit) => loadIbnKathir(hit.surah, hit.ayah, needle)))
            .then((list) =>
                setTafsirPassages(
                    list
                        .filter((item): item is TafsirPassage => Boolean(item))
                        .map((item) => {
                            const [surahNumber, ayahNumber] = item.ref.split(':').map(Number);
                            return { ...item, ref: `${surahLabel(surahByNumber(surahNumber).name)} ${ar(surahNumber)}:${ar(ayahNumber)}` };
                        }),
                ),
            )
            .catch(() => setTafsirPassages([]));
        setLoading(false);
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

    /* The written answer: the Worker asks the model with these exact passages, and anything it
       sends back that names none of them was already dropped there. No answer means the screen
       keeps the sources-only line it has always shown. */
    const modelPassages = buildPassages(local, online, hadiths);
    const modelKey = modelPassages.map((passage) => passage.ref).join('|');
    useEffect(() => {
        /* ask even with no retrieved passage: the answer comes from the model, the cards are evidence */
        if (!asked) return;
        const stamp = `${asked}::${modelKey}`;
        if (modelFor === stamp) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        let alive = true;
        /* the sources arrive one after another; wait until they stop coming so the model is asked
           once with the whole set instead of once per source */
        const timer = setTimeout(() => {
            setModelFor(stamp);
            setModelPending(true);
            void askModel(asked, modelPassages)
                .then((result) => {
                    if (!alive) return;
                    setModelNeedsScholar(result.needsScholar);
                    setModelSchools(result.schools);
                    setModelSummary(result.summary);
                    if (!result.text) return;
                    setModelAnswer(result.text.replace(/\[(\d{1,2})\]/g, (_match, digits: string) => `[${ar(Number(digits))}]`));
                })
                .finally(() => {
                    if (alive) setModelPending(false);
                });
        }, 1200);
        return () => {
            alive = false;
            clearTimeout(timer);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [asked, modelKey]);

    if (!asked) {
        return (
            <div className="deen-chat-shell">
                <div className="deen-chat-thread">
                    <Card>
                        <CardTitle hint={t('من المصادر')}>{t('اسأل')}</CardTitle>
                        <p className="deen-qibla-lead">
                            {t('اكتب سؤالك، وأنا أجاوبك وأشرح، وأوريك الآيات والأحاديث اللي تخص الموضوع تحت الجواب.')}
                        </p>
                    </Card>
                    <Note>
                        {t('الجواب آلي وممكن يغلط، والأحكام ترجع لأهل العلم.')}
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
    /* the device's own matches first, then whatever the source on the internet adds */
    const mergedQuran = [
        ...local.map((hit) => ({ surah: hit.surah, ayah: hit.ayah, from: 'local' as const })),
        ...online
            .filter((hit) => !local.some((own) => own.surah === hit.surah && own.ayah === hit.ayah))
            .map((hit) => ({ surah: hit.surah, ayah: hit.ayah, from: 'online' as const })),
    ];
    const quranCards = mergedQuran.slice(0, 4);
    const hadithCards = hadiths.slice(0, 2);

    /* Everything the answer is allowed to rest on. The answer is written from this list only. */
    const passages: Passage[] = modelPassages;
    const anyCards = passages.length > 0;
    const waiting = modelPending && !modelAnswer && anyCards;
    /* No not-found state: the answer is written from the model's own knowledge, and the cards under
       it are the evidence. The only line left is the honest one for a dead connection. */
    /* the answer reads as two parts: the ruling in its own line and colour, then the explanation.
       The first sentence is the heading; everything after it is the body. */
    /* the four schools carry their own references, so the generic cards would only add noise;
       a ruling the app has no reference for shows no cards at all */
    const hideCards = modelSchools.length > 0 || (modelNeedsScholar && Boolean(modelAnswer));

    const answerParts = (() => {
        const text = modelAnswer.trim();
        if (!text) return { head: '', body: '' };
        const cut = text.search(/[.؟!\n]/);
        if (cut === -1) return { head: text, body: '' };
        return { head: text.slice(0, cut + 1).trim(), body: text.slice(cut + 1).trim() };
    })();

    const summary =
        quranCards.length || hadithCards.length
            ? `${t('اللي فوق من')} ${[
                  quranCards.length ? t('القرآن') : '',
                  hadithCards.length ? t('الحديث') : '',
              ]
                  .filter(Boolean)
                  .join(` ${t('و')} `)}${t('، بالنص والمصدر.')}`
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
                    {waiting ? <p className="deen-chat-wait">{t('بكتب الجواب من المصادر اللي تحت…')}</p> : null}
                    {answerParts.head ? (
                        <div className="deen-answer-block">
                            <p className="deen-answer-head">{answerParts.head}</p>
                            {answerParts.body ? <p className="deen-answer-body">{answerParts.body}</p> : null}
                        </div>
                    ) : null}
                    {modelAnswer ? (
                        <p className="deen-answer-note">{t('ده جواب آلي وممكن يغلط، والأحكام ترجع لأهل العلم.')}</p>
                    ) : null}
                    {nothing ? (
                        <p className="deen-qibla-lead">
                            {offline
                                ? t(OFFLINE_TEXT)
                                : t('مش عارف أوصل للجواب دلوقتي. جرّب تسأل تاني بعد لحظة.')}
                        </p>
                    ) : null}

                </Card>

                {modelSchools.length ? (
                    <div className="deen-schools">
                        {modelSchools.map((row) => (
                            <div className="deen-ev" key={row.school}>
                                <div className="deen-ev-top">
                                    <span className="deen-ev-label">{row.school}</span>
                                </div>
                                <p className="deen-ev-text">{row.text}</p>
                                <div className="deen-ev-links">
                                    {row.url ? (
                                        <a href={row.url} target="_blank" rel="noopener noreferrer">
                                            {row.ref}
                                        </a>
                                    ) : (
                                        <span>{row.ref}</span>
                                    )}
                                </div>
                            </div>
                        ))}
                        {modelSummary ? (
                            <div className="deen-ev">
                                <div className="deen-ev-top">
                                    <span className="deen-ev-label">{t('الخلاصة')}</span>
                                </div>
                                <p className="deen-ev-text">{modelSummary}</p>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {hideCards ? null : quranCards.map((item) => (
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
                            {item.from === 'online' ? (
                                <a href="https://alquran.cloud/" target="_blank" rel="noopener noreferrer">
                                    {t('المصدر: alquran.cloud')}
                                </a>
                            ) : null}
                            <a href={`#/quran/mushaf/read?page=${item.surah}`}>{t('في المصحف')}</a>
                        </div>
                    </div>
                ))}

                {hideCards ? null : hadithCards.map((hit) => (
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

                {!hideCards && passages.length ? (
                    <div className="deen-ev" key="sources">
                        <div className="deen-ev-top">
                            <span className="deen-ev-label">{t('المصادر')}</span>
                        </div>
                        <div className="deen-ev-links">
                            {passages.map((passage) => (
                                <a key={passage.ref} href={passage.link} target="_blank" rel="noopener noreferrer">
                                    {passage.ref}
                                </a>
                            ))}
                        </div>
                    </div>
                ) : null}

                {!modelSchools.length && summary ? (
                    <div className="deen-summary">
                        <p className="deen-summary-title">{t('الخلاصة')}</p>
                        <p>{summary}</p>
                    </div>
                ) : null}

                <Note>
                    {t('الجواب آلي وممكن يغلط. ولو المسألة تخصك، اسأل شيخ موثوق.')}
                </Note>
            </div>
            {composer}
        </div>
    );
}
