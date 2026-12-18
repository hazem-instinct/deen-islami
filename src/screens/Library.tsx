import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card, CardTitle, Note } from '../components/ui';
import { t } from '../lib/i18n';
import { ar } from '../lib/format';
import { BOOKS, IBNKATHIR, SECTIONS, bookById, booksOf, sectionName, type SectionId } from '../data/library';
import { collectionById } from '../lib/hadith';
import { OFFLINE_TEXT, isOffline } from '../lib/net';

type SurahMeta = { s: number; n: string; c: number; t: number };
type TafsirFile = { surah: number; name: string; ayahs: { a: number; paras: string[] }[] };

const cacheName = 'deen-tafsir-ibnkathir-v1';
const TAFSIR_TOTAL = 114;

/** How many of the 114 surahs of tafsir are actually on the device right now. */
function useTafsirSaved() {
    const [saved, setSaved] = React.useState<number | null>(null);
    React.useEffect(() => {
        let alive = true;
        const count = async () => {
            if (typeof caches === 'undefined') return;
            try {
                const cache = await caches.open(cacheName);
                const keys = await cache.keys();
                if (alive) setSaved(keys.filter((key) => key.url.includes('/assets/tafsir/ibnkathir/')).length);
            } catch {
                if (alive) setSaved(null);
            }
        };
        void count();
        const timer = window.setInterval(() => void count(), 4000);
        return () => {
            alive = false;
            window.clearInterval(timer);
        };
    }, []);
    return saved;
}
const PAGE_AYAHS = 20;

/** The shipped surah names carry the Uthmani rasm; a heading reads better without it. */
const plainName = (name: string) => name.replace(/\u0671/g, 'ا').replace(/[\u064B-\u0652\u0670]/g, '');

async function fetchTafsir(path: string): Promise<TafsirFile> {
    const url = `./assets/tafsir/ibnkathir/${path}`;
    if (typeof caches !== 'undefined') {
        const cache = await caches.open(cacheName);
        const hit = await cache.match(url);
        if (hit) return (await hit.json()) as TafsirFile;
        const response = await fetch(url);
        if (!response.ok) throw new Error('tafsir');
        await cache.put(url, response.clone());
        return (await response.json()) as TafsirFile;
    }
    const response = await fetch(url);
    if (!response.ok) throw new Error('tafsir');
    return (await response.json()) as TafsirFile;
}

export function LibraryList() {
    const [section, setSection] = React.useState<SectionId>('tafsir');
    const [sheet, setSheet] = React.useState(false);
    const books = booksOf(section);
    const tafsirSaved = useTafsirSaved();

    return (
        <>
            <Card className="deen-library">
                <div className="deen-library-head">
                    <h2>{t('المكتبة الإسلامية')}</h2>
                    <p>{t('مجموعة مختارة من أمهات الكتب الإسلامية عبر أبرز العلوم الشرعية.')}</p>
                    {tafsirSaved !== null ? (
                        <p className="deen-hadith-meta">
                            {tafsirSaved >= TAFSIR_TOTAL
                                ? t('التفسير كله محفوظ على تليفونك، بيقرا من غير نت.')
                                : `${t('التفسير محفوظ')} ${ar(tafsirSaved)} ${t('من')} ${ar(TAFSIR_TOTAL)} ${t('سورة — بيكمل لوحده والنت شغال.')}`}
                        </p>
                    ) : null}
                </div>
                <button type="button" className="deen-picker" onClick={() => setSheet(true)} aria-expanded={sheet}>
                    <span>{t(sectionName(section))}</span>
                    <span className="deen-picker-caret" aria-hidden="true">▾</span>
                </button>
                {sheet ? (
                    <div className="deen-sheet-wrap" role="dialog" aria-label={t('الأقسام')}>
                        <button type="button" className="deen-sheet-scrim" aria-label={t('إغلاق')} onClick={() => setSheet(false)} />
                        <ul className="deen-sheet">
                            {SECTIONS.map((item) => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        className={`deen-sheet-item ${item.id === section ? 'is-on' : ''}`}
                                        onClick={() => {
                                            setSection(item.id);
                                            setSheet(false);
                                        }}
                                    >
                                        {item.id === section ? <span className="deen-sheet-tick" aria-hidden="true">✓</span> : null}
                                        <span>{t(item.name)}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ) : null}
            </Card>

            <ul className="deen-books">
                {books.map((book) => (
                    <li key={book.id}>
                        <Card className="deen-bookcard">
                            <h3>{t(book.name)}</h3>
                            <p className="deen-bookcard-author">{t(book.author)}</p>
                            <p className="deen-bookcard-desc">{t(book.desc)}</p>
                            {book.reader === 'hadith' && book.hadithId && collectionById(book.hadithId) ? (
                                <p className="deen-bookcard-meta">
                                    {ar(collectionById(book.hadithId)!.count)} {t(collectionById(book.hadithId)!.unit ?? 'حديث')} ·{' '}
                                    {collectionById(book.hadithId)!.sizeLabel ?? `${collectionById(book.hadithId)!.mb} ${t('ميجا')}`}
                                </p>
                            ) : null}
                            {book.reader === 'hadith' && book.hadithId ? (
                                <>
                                    <Link className="deen-bookcard-open" to={`/hadith/${book.hadithId}`}>
                                        {t('اقرأ')}
                                    </Link>
                                    {book.readAt ? (
                                        <a className="deen-bookcard-out" href={book.readAt.url} target="_blank" rel="noopener noreferrer">
                                            {isOffline() ? `${t(book.readAt.label)} · ${t(OFFLINE_TEXT)}` : t(book.readAt.label)}
                                        </a>
                                    ) : null}
                                </>
                            ) : book.reader ? (
                                <Link className="deen-bookcard-open" to={`/library/${book.id}`}>
                                    {t('اقرأ')}
                                </Link>
                            ) : (
                                <>
                                    <p className="deen-bookcard-why">{t(book.why ?? '')}</p>
                                    {book.readAt ? (
                                        <a className="deen-bookcard-out" href={book.readAt.url} target="_blank" rel="noopener noreferrer">
                                            {isOffline() ? `${t(book.readAt.label)} · ${t(OFFLINE_TEXT)}` : t(book.readAt.label)}
                                        </a>
                                    ) : null}
                                </>
                            )}
                        </Card>
                    </li>
                ))}
            </ul>
            <p className="deen-library-note">
                {t('الكتب اللي نصّها مرخّص بتنزل كاملة جوه التطبيق. اللي رخصته مش واضحة بيظهر كارت باسمه ومؤلفه بس، من غير نص، ومعه لينك يفتحه على المكتبة الشاملة بره التطبيق — اللينك ده محتاج نت.')}
            </p>
        </>
    );
}

export function LibraryBook() {
    const { id } = useParams();
    const book = bookById(id ?? '');
    const [index, setIndex] = React.useState<SurahMeta[] | null>(null);
    const [failed, setFailed] = React.useState(false);

    React.useEffect(() => {
        if (!book || book.reader !== 'ibnkathir') return;
        let alive = true;
        fetchTafsir('index.json')
            .then((file) => {
                if (!alive) return;
                setIndex((file as unknown as { surahs: SurahMeta[] }).surahs ?? []);
            })
            .catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, [book]);

    if (!book) return <Card><p>{t('الكتاب مش موجود.')}</p></Card>;
    if (book.reader !== 'ibnkathir') {
        return (
            <Card>
                <CardTitle>{t(book.name)}</CardTitle>
                <p className="deen-prophet-text">{t(book.desc)}</p>
                <Note>{t(book.why ?? '')}</Note>
            </Card>
        );
    }

    return (
        <>
            <Card>
                <CardTitle hint={t(sectionName(book.section))}>{t(IBNKATHIR.title)}</CardTitle>
                <p className="deen-prophet-text">{t(IBNKATHIR.subtitle)}</p>
                <Note>{t(IBNKATHIR.about)}</Note>
            </Card>
            {failed ? <Card><p>{t('محتاج اتصال مرة واحدة عشان ينزّل الفهرس.')}</p></Card> : null}
            {index ? (
                <ul className="deen-surahs">
                    {index.map((surah) => (
                        <li key={surah.s}>
                            <Link to={`/library/${book.id}/${surah.s}`} className="deen-surah">
                                <span className="deen-surah-n">{ar(surah.s)}</span>
                                <span className="deen-surah-name">{plainName(surah.n)}</span>
                                <span className="deen-surah-count">{ar(surah.c)}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : null}
        </>
    );
}

export function LibraryRead() {
    const { id, surah } = useParams();
    const book = bookById(id ?? '');
    const n = Number(surah ?? 1);
    const [file, setFile] = React.useState<TafsirFile | null>(null);
    const [failed, setFailed] = React.useState(false);
    const [shown, setShown] = React.useState(PAGE_AYAHS);

    React.useEffect(() => {
        let alive = true;
        setFile(null);
        setFailed(false);
        setShown(PAGE_AYAHS);
        fetchTafsir(`${String(n).padStart(3, '0')}.json`)
            .then((data) => alive && setFile(data))
            .catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, [n]);

    if (!book || book.reader !== 'ibnkathir') return <Card><p>{t('الكتاب مش موجود.')}</p></Card>;

    return (
        <div className="deen-book">
            <div className="deen-book-intro">
                <p>{t(IBNKATHIR.subtitle)}</p>
            </div>
            <section className="deen-book-chapter">
                <header className="deen-book-head">
                    <span className="deen-book-n" aria-hidden="true">{ar(n)}</span>
                    <h3>{file ? plainName(file.name) : t('بينزل…')}</h3>
                </header>
                {failed ? <p className="deen-book-para">{t('محتاج اتصال مرة واحدة عشان ينزّل تفسير السورة.')}</p> : null}
                {file?.ayahs.slice(0, shown).map((ayah) => (
                    <div key={ayah.a} className="deen-book-para">
                        <p className="deen-ayah-n">{t('آية')} {ar(ayah.a)}</p>
                        {ayah.paras.map((text, index) => (
                            <p key={index}>{text}</p>
                        ))}
                    </div>
                ))}
                {file && shown < file.ayahs.length ? (
                    <button type="button" className="deen-more" onClick={() => setShown((n) => n + PAGE_AYAHS)}>
                        {t('المزيد')} · {ar(file.ayahs.length - shown)}
                    </button>
                ) : null}
            </section>
            <p className="deen-book-src">{t(IBNKATHIR.subtitle)} · {t('المصدر: الموسوعة القرآنية quranpedia.net')}</p>
        </div>
    );
}
