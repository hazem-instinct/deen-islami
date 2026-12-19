import React from 'react';
import { Link } from '../shim';
import { useParams } from 'react-router-dom';
import { Card, CardTitle, Note } from '../components/ui';
import { t } from '../lib/i18n';
import { ar } from '../lib/format';
import {

    COLLECTIONS,
    NUMBER_NOTE,
    SAHIHAYN_NOTE,
    SOURCE_NOTE,
    TOTAL_COUNT,
    TOTAL_MB,
    collectionById,
    download,
    downloadAll,
    gradeArabic,
    isSound,
    read,
    removeAll,
    search,
    storedMap,
    type Hadith,
    type Hit,
} from '../lib/hadith';
import { OFFLINE_TEXT, isOffline, offlineOr } from '../lib/net';
import { CORE_BOOKS, kitState } from '../lib/autoOffline';
import KitProgress from '../components/KitProgress';

const PAGE = 40;
const RESULTS = 20;

function GradeChips({ collection, hadith }: { collection: { id: string; graded: boolean }; hadith: Hadith }) {
    if (!collection.graded || !hadith.grades.length) {
        const sahihayn = collection.id === 'bukhari' || collection.id === 'muslim';
        return sahihayn ? <span className="deen-grade is-sahihayn">{t(SAHIHAYN_NOTE)}</span> : null;
    }
    return (
        <>
            {hadith.grades.map((grade, index) => (
                <span key={`${grade.name}-${index}`} className={isSound(grade.grade) ? 'deen-grade is-sound' : 'deen-grade'}>
                    {gradeArabic(grade.grade)}
                    {grade.name ? <em>{grade.name}</em> : null}
                </span>
            ))}
        </>
    );
}

export function HadithList() {
    const [stored, setStored] = React.useState<Record<string, { count: number; at: number }>>(() => storedMap());
    const [working, setWorking] = React.useState<string | null>(null);
    const [failed, setFailed] = React.useState(false);
    const [query, setQuery] = React.useState('');
    const [hits, setHits] = React.useState<Hit[] | null>(null);
    const [shown, setShown] = React.useState(RESULTS);
    const [open, setOpen] = React.useState<string | null>(null);
    const [copied, setCopied] = React.useState<string | null>(null);

    const ready = COLLECTIONS.every((collection) => stored[collection.id]);
    const done = Object.keys(stored).length;

    const start = async () => {
        setFailed(false);
        try {
            await downloadAll((progress) => setWorking(`${ar(progress.done)} / ${ar(progress.total)} · ${t(progress.current || 'خلص')}`));
            setStored(storedMap());
        } catch {
            setFailed(true);
            setStored(storedMap());
        } finally {
            setWorking(null);
        }
    };

    /* Filters as he types: the work is on the device against the prebuilt index, so the first
       results land within a frame or two of the last keystroke. */
    React.useEffect(() => {
        const clean = query.trim();
        if (!clean) {
            setHits(null);
            return undefined;
        }
        const timer = window.setTimeout(() => {
            void search(clean, 200, (partial) => {
                setHits(partial);
                setShown(RESULTS);
            }).then((found) => {
                setHits(found);
                setShown(RESULTS);
            });
        }, 120);
        return () => window.clearTimeout(timer);
    }, [query]);

    const run = async (text: string) => {
        const clean = text.trim();
        if (!clean) {
            setHits(null);
            return;
        }
        setWorking(null);
        const found = await search(clean, 200);
        setHits(found);
        setShown(RESULTS);
    };

    return (
        <>
            <Card>
                <CardTitle hint={ready ? t('محفوظ') : `${TOTAL_MB} ${t('ميجا')}`}>{t('الأحاديث')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('سبعة كتب، ٣٦ ألف حديث. الصحيحان والموطأ بينزلوا لوحدهم مع التفسير أول مرة، والباقي تنزّله بزر. بعد كده البحث بيشتغل من غير نت.')}
                </p>
                <p className="deen-hadith-meta">
                    {ar(ready ? Object.values(stored).reduce((sum, item) => sum + item.count, 0) : TOTAL_COUNT)} {t('حديث')} · {TOTAL_MB} {t('ميجا')}
                    {ready ? '' : ` · ${ar(done)} / ${ar(COLLECTIONS.length)} ${t('محفوظ')}`}
                </p>
                {ready ? (
                    <div className="deen-hadith-row-actions">
                        <button
                            type="button"
                            className="deen-button is-quiet"
                            onClick={async () => {
                                await removeAll();
                                setStored(storedMap());
                                setHits(null);
                            }}
                        >
                            {t('امسح اللي محفوظ')}
                        </button>
                    </div>
                ) : (
                    <div className="deen-hadith-row-actions">
                        <button type="button" className="deen-button" disabled={!!working} onClick={() => void start()}>
                            {working
                                ? `${t('بينزّل')} ${working}`
                                : failed
                                  ? t('حاول تاني')
                                  : done > 0
                                    ? t('نزّل الباقي')
                                    : t('نزّل الكل')}
                        </button>
                    </div>
                )}
                <Note>{t(SOURCE_NOTE)}</Note>
                <Note>{t(NUMBER_NOTE)}</Note>
            </Card>

            <KitProgress />

            {done > 0 ? (
                <Card>
                    <CardTitle hint={hits ? `${ar(hits.length)} ${t('نتيجة')}` : undefined}>{t('دوّر في الأحاديث')}</CardTitle>
                    <form
                        className="deen-ask-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void run(query);
                        }}
                    >
                        <input
                            className="deen-ask-input"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder={t('مثال: الصلاة في السفر')}
                            aria-label={t('كلمة في الحديث')}
                        />
                        <button type="submit" className="deen-button">
                            {t('دوّر')}
                        </button>
                    </form>
                    {hits && !hits.length ? <Note>{t('مفيش حديث فيه الكلمة دي في الكتب اللي على تليفونك. جرّب كلمة تانية.')}</Note> : null}
                    {hits && hits.length ? (
                        <>
                            <ul className="deen-hadith-items">
                                {hits.slice(0, shown).map((hit) => {
                                    const key = `${hit.collection.id}:${hit.hadith.n}`;
                                    const expanded = open === key;
                                    return (
                                        <li key={key} className="deen-hadith-item">
                                            <button
                                                type="button"
                                                className="deen-hit-open"
                                                onClick={() => setOpen(expanded ? null : key)}
                                                aria-expanded={expanded}
                                            >
                                                <span className="deen-hadith-item-head">
                                                    <span className="deen-hadith-number">{t(hit.collection.name)} · {ar(hit.hadith.n)}</span>
                                                    <span className="deen-hadith-grades">
                                                        <GradeChips collection={hit.collection} hadith={hit.hadith} />
                                                    </span>
                                                </span>
                                                <span className="deen-hadith-text">{expanded ? hit.hadith.text : hit.snippet}</span>
                                            </button>
                                            {expanded ? (
                                                <button
                                                    type="button"
                                                    className="deen-button is-quiet deen-hadith-copy"
                                                    onClick={async () => {
                                                        try {
                                                            await navigator.clipboard.writeText(`${hit.hadith.text}\n\n${t(hit.collection.name)} · ${t('حديث')} ${hit.hadith.n}`);
                                                            setCopied(key);
                                                            setTimeout(() => setCopied(null), 1500);
                                                        } catch {
                                                            /* no clipboard */
                                                        }
                                                    }}
                                                >
                                                    {copied === key ? t('اتنسخ') : t('انسخ')}
                                                </button>
                                            ) : null}
                                        </li>
                                    );
                                })}
                            </ul>
                            {hits.length > shown ? (
                                <button type="button" className="deen-button" onClick={() => setShown(shown + RESULTS * 2)}>
                                    {t('المزيد')}
                                </button>
                            ) : null}
                        </>
                    ) : null}
                </Card>
            ) : null}

            {done > 0 ? (
                <Card>
                    <CardTitle hint={`${ar(done)} / ${ar(COLLECTIONS.length)}`}>{t('الكتب')}</CardTitle>
                    <ul className="deen-hadith-list">
                        {COLLECTIONS.map((collection) => {
                            const has = stored[collection.id];
                            return (
                                <li key={collection.id} className="deen-hadith-row">
                                    <div className="deen-hadith-row-head">
                                        {has ? (
                                            <Link to={`/hadith/${collection.id}`} className="deen-hadith-name">
                                                {t(collection.name)}
                                            </Link>
                                        ) : (
                                            <span className="deen-hadith-name">{t(collection.name)}</span>
                                        )}
                                        <span className="deen-hadith-meta">
                                            {ar(has ? has.count : collection.count)} {t('حديث')}
                                        </span>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </Card>
            ) : null}
        </>
    );
}

export function HadithRead() {
    const { id = '' } = useParams();
    const collection = collectionById(id);
    const [hadiths, setHadiths] = React.useState<Hadith[] | null>(null);
    const [shown, setShown] = React.useState(PAGE);
    const [query, setQuery] = React.useState('');
    const [soundOnly, setSoundOnly] = React.useState(false);
    const [copied, setCopied] = React.useState<number | null>(null);
    const [fetching, setFetching] = React.useState(false);
    const [failed, setFailed] = React.useState(false);

    const load = React.useCallback(() => {
        let alive = true;
        void read(id).then((list) => {
            if (alive) setHadiths(list);
        });
        return () => {
            alive = false;
        };
    }, [id]);

    React.useEffect(() => load(), [load]);

    // inside the app the text ships in the package, so it loads by itself with no connection;
    // on the web the same button still fetches it, because the file is not on the device yet
    React.useEffect(() => {
        const native = typeof window !== 'undefined' && Boolean((window as unknown as { NasayemAndroid?: unknown }).NasayemAndroid);
        if (!native) return;
        if (!collectionById(id)?.file) return;
        let alive = true;
        void read(id).then(async (list) => {
            if (!alive) return;
            if (list && list.length) {
                setHadiths(list);
                return;
            }
            try {
                await download(id);
                const loaded = await read(id);
                if (alive && loaded && loaded.length) setHadiths(loaded);
            } catch {
                /* the download card stays, with its own message */
            }
        });
        return () => {
            alive = false;
        };
    }, [id]);

    const fetch = async () => {
        if (fetching) return;
        setFetching(true);
        setFailed(false);
        try {
            await download(id);
            const list = await read(id);
            if (list) setHadiths(list);
            else setFailed(true);
        } catch {
            setFailed(true);
        } finally {
            setFetching(false);
        }
    };

    if (!collection) return <Card>{t('الكتاب مش موجود')}</Card>;

    // an empty list means nothing is stored yet: the same card offers the download
    if (!hadiths || hadiths.length === 0) {
        return (
            <Card>
                <CardTitle>{t(collection.name)}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('الكتاب ده مش متنزّل على تليفونك لسه. نزّله مرة واحدة، وبعدها بيقرا من غير نت.')}
                </p>
                {failed || isOffline() ? (
                    <p className="deen-hadith-fail">{offlineOr(null, t('التنزيل ما كملش، جرّب تاني'))}</p>
                ) : null}
                {CORE_BOOKS.includes(collection.id) && !failed ? (
                    <p className="deen-hadith-meta">
                        {kitState().phase === 'done'
                            ? t('الكتاب بينزل مع التطبيق، جرّب تفتحه تاني بعد لحظة.')
                            : t('الكتاب ده بينزل لوحده مع التفسير، مش محتاج تدوس حاجة.')}
                    </p>
                ) : (
                    <div className="deen-hadith-row-actions">
                        <button type="button" className="deen-button" disabled={fetching} onClick={() => void fetch()}>
                            {fetching ? t('بينزّل') : failed ? t('حاول تاني') : t('نزّل الكتاب')}
                        </button>
                        <Link to="/hadith" className="deen-button is-quiet">
                            {t('رجوع للأحاديث')}
                        </Link>
                    </div>
                )}
            </Card>
        );
    }

    const needle = query.trim();
    const filtered = hadiths.filter((hadith) => {
        if (soundOnly && hadith.grades.length && !hadith.grades.some((grade) => isSound(grade.grade))) return false;
        if (!needle) return true;
        return hadith.text.includes(needle) || String(hadith.n) === needle;
    });

    return (
        <>
            <Card>
                <CardTitle hint={`${ar(hadiths.length)} ${t(collection.unit ?? 'حديث')}`}>{t(collection.name)}</CardTitle>
                <div className="deen-hadith-tools">
                    <input
                        className="deen-ask-input"
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setShown(PAGE);
                        }}
                        placeholder={t('دوّر في الكتاب')}
                        aria-label={t('دوّر في الكتاب')}
                    />
                    {collection.graded ? (
                        <label className="deen-hadith-filter">
                            <input
                                type="checkbox"
                                checked={soundOnly}
                                onChange={(event) => {
                                    setSoundOnly(event.target.checked);
                                    setShown(PAGE);
                                }}
                            />
                            <span>{t('صحيح وحسن بس')}</span>
                        </label>
                    ) : null}
                </div>
                {collection.credit || collection.source ? (
                    <div className="deen-source">
                        {collection.credit ? <p className="deen-source-line">{t(collection.credit)}</p> : null}
                        {collection.source ? (
                            <dl className="deen-source-list">
                                <dt>{t('النسخة')}</dt>
                                <dd>{t(collection.source.edition)}</dd>
                                <dt>{t('صفحة المصدر')}</dt>
                                <dd>
                                    <a href={collection.source.pageUrl} target="_blank" rel="noopener noreferrer">
                                        {collection.source.pageUrl}
                                    </a>
                                </dd>
                                <dt>{t('الرخصة')}</dt>
                                <dd>
                                    <a href={collection.source.licenceUrl} target="_blank" rel="noopener noreferrer">
                                        {t(collection.source.licence)}
                                    </a>
                                </dd>
                                <dt>{t('اللي اتغيّر')}</dt>
                                <dd>{t(collection.source.changes)}</dd>
                                <dt>{t('الاكتمال')}</dt>
                                <dd>{t(collection.source.completeness)}</dd>
                            </dl>
                        ) : null}
                    </div>
                ) : null}
                <Note>
                    {needle || soundOnly
                        ? `${ar(filtered.length)} ${t(`${collection.unit ?? 'حديث'} في النتيجة`)}`
                        : collection.graded
                          ? t('الدرجة المنقولة جوه الكتاب مع اسم العالم اللي حكم بيها.')
                          : collection.id === 'bukhari' || collection.id === 'muslim'
                            ? t('الصحيحان مش محتاجين درجة، فمكتوب مكانها «من الصحيحين».')
                            : t('الكتاب ده مش منقول بدرجات، فمفيش حكم درجة على أحاديثه.')}
                </Note>
            </Card>

            <Card>
                <ul className="deen-hadith-items">
                    {filtered.slice(0, shown).map((hadith, index) => (
                        <li key={hadith.n} className="deen-hadith-item">
                            {hadith.s && (index === 0 || filtered[index - 1].s !== hadith.s) ? (
                                <h4 className="deen-hadith-bab">{t(hadith.s)}</h4>
                            ) : null}
                            <div className="deen-hadith-item-head">
                                <span className="deen-hadith-number">{ar(hadith.n)}</span>
                                <span className="deen-hadith-grades">
                                    <GradeChips collection={collection} hadith={hadith} />
                                </span>
                            </div>
                            <p className="deen-hadith-text">{hadith.text}</p>
                            <button
                                type="button"
                                className="deen-button is-quiet deen-hadith-copy"
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(`${hadith.text}\n\n${t(collection.name)} · ${t('حديث')} ${hadith.n}`);
                                        setCopied(hadith.n);
                                        setTimeout(() => setCopied(null), 1500);
                                    } catch {
                                        /* no clipboard */
                                    }
                                }}
                            >
                                {copied === hadith.n ? t('اتنسخ') : t('انسخ')}
                            </button>
                        </li>
                    ))}
                </ul>
                {filtered.length > shown ? (
                    <button type="button" className="deen-button" onClick={() => setShown(shown + PAGE * 2)}>
                        {t('المزيد')}
                    </button>
                ) : null}
                {!filtered.length ? <Note>{t('مفيش حاجة بالكلمة دي في الكتاب ده.')}</Note> : null}
            </Card>
        </>
    );
}
