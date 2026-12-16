import React from 'react';
import { Link } from '../shim';
import { useParams } from 'react-router-dom';
import { Card, CardTitle, Note } from '../components/ui';
import { t } from '../lib/i18n';
import { ar } from '../lib/format';
import {
    COLLECTIONS,
    SAHIHAYN_NOTE,
    SOURCE_NOTE,
    collectionById,
    download,
    gradeArabic,
    isSound,
    read,
    remove,
    storedMap,
    type Hadith,
} from '../lib/hadith';

const PAGE = 40;

type State = 'idle' | 'working' | 'ready' | 'failed';

export function HadithList() {
    const [stored, setStored] = React.useState<Record<string, { count: number; at: number }>>(() => storedMap());
    const [busy, setBusy] = React.useState<string | null>(null);
    const [failed, setFailed] = React.useState<string | null>(null);

    const start = async (id: string) => {
        setBusy(id);
        setFailed(null);
        try {
            await download(id);
            setStored(storedMap());
        } catch {
            setFailed(id);
        } finally {
            setBusy(null);
        }
    };

    return (
        <>
            <Card>
                <CardTitle hint={t('مرة واحدة')}>{t('الأحاديث')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('سبعة كتب، ٣٦ ألف حديث. كل كتاب بيتنزّل أول مرة تفتحه، وبعد كده بيقرأ من غير نت.')}
                </p>
                <ul className="deen-hadith-list">
                    {COLLECTIONS.map((collection) => {
                        const done = stored[collection.id];
                        const state: State = busy === collection.id ? 'working' : done ? 'ready' : failed === collection.id ? 'failed' : 'idle';
                        return (
                            <li key={collection.id} className="deen-hadith-row">
                                <div className="deen-hadith-row-head">
                                    {state === 'ready' ? (
                                        <Link to={`/hadith/${collection.id}`} className="deen-hadith-name">
                                            {t(collection.name)}
                                        </Link>
                                    ) : (
                                        <span className="deen-hadith-name">{t(collection.name)}</span>
                                    )}
                                    <span className="deen-hadith-meta">
                                        {ar(collection.count)} {t('حديث')} · {collection.mb} {t('ميجا')}
                                    </span>
                                </div>
                                {state === 'ready' ? (
                                    <div className="deen-hadith-row-actions">
                                        <Link to={`/hadith/${collection.id}`} className="deen-button">
                                            {t('افتح')}
                                        </Link>
                                        <button
                                            type="button"
                                            className="deen-button is-quiet"
                                            onClick={async () => {
                                                await remove(collection.id);
                                                setStored(storedMap());
                                            }}
                                        >
                                            {t('امسح')}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="deen-hadith-row-actions">
                                        <button type="button" className="deen-button" disabled={state === 'working'} onClick={() => void start(collection.id)}>
                                            {state === 'working' ? t('بينزّل…') : state === 'failed' ? t('حاول تاني') : t('نزّل')}
                                        </button>
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                <Note>{t(SOURCE_NOTE)}</Note>
            </Card>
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

    React.useEffect(() => {
        let alive = true;
        void read(id).then((list) => {
            if (alive) setHadiths(list);
        });
        return () => {
            alive = false;
        };
    }, [id]);

    if (!collection) return <Card>{t('الكتاب مش موجود')}</Card>;

    if (!hadiths) {
        return (
            <Card>
                <CardTitle>{t(collection.name)}</CardTitle>
                <p className="deen-qibla-lead">{t('الكتاب ده مش متنزّل على تليفونك. نزّله من قائمة الأحاديث الأول.')}</p>
                <Link to="/hadith" className="deen-button">
                    {t('رجوع للأحاديث')}
                </Link>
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
                <CardTitle hint={`${ar(hadiths.length)} ${t('حديث')}`}>{t(collection.name)}</CardTitle>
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
                </div>
                <Note>
                    {needle || soundOnly
                        ? `${ar(filtered.length)} ${t('حديث في النتيجة')}`
                        : collection.graded
                          ? t('الدرجة المنقولة جوه الكتاب مع اسم العالم اللي حكم بيها.')
                          : t('الصحيحان مش محتاجين درجة، فمكتوب مكانها «من الصحيحين».')}
                </Note>
            </Card>

            <Card>
                <ul className="deen-hadith-items">
                    {filtered.slice(0, shown).map((hadith) => (
                        <li key={hadith.n} className="deen-hadith-item">
                            <div className="deen-hadith-item-head">
                                <span className="deen-hadith-number">{ar(hadith.n)}</span>
                                <span className="deen-hadith-grades">
                                    {collection.graded && hadith.grades.length
                                        ? hadith.grades.map((grade, index) => (
                                              <span key={`${grade.name}-${index}`} className={isSound(grade.grade) ? 'deen-grade is-sound' : 'deen-grade'}>
                                                  {gradeArabic(grade.grade)}
                                                  {grade.name ? <em>{grade.name}</em> : null}
                                              </span>
                                          ))
                                        : <span className="deen-grade is-sahihayn">{t(SAHIHAYN_NOTE)}</span>}
                                </span>
                            </div>
                            <p className="deen-hadith-text">{hadith.text}</p>
                            <button
                                type="button"
                                className="deen-button is-quiet deen-hadith-copy"
                                onClick={async () => {
                                    try {
                                        await navigator.clipboard.writeText(`${hadith.text}\n\n${collection.name} · ${t('حديث')} ${hadith.n}`);
                                        setCopied(hadith.n);
                                        setTimeout(() => setCopied(null), 1500);
                                    } catch {
                                        /* no clipboard: nothing to say */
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
