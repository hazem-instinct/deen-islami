import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Card, CardTitle, Note, RouteTabs } from '../components/ui';
import { ar, durationText } from '../lib/format';
import { t } from '../lib/i18n';
import {
    PROPHETS,
    SERIES,
    SERIES_MB,
    TEXT_NOTE,
    deleteAllEpisodes,
    deleteEpisode,
    downloadAllEpisodes,
    downloadEpisode,
    episodeByNumber,
    episodeSource,
    prophetById,
    readLevel,
    saveLevel,
    storedEpisodes,
    type Episode,
    type Level,
} from '../lib/prophets';

const TABS = [
    { to: '/prophets', label: 'الأنبياء', end: true },
    { to: '/prophets/series', label: 'السلسلة الصوتية' },
];

const sizeText = (mb: number) => `${ar(mb.toFixed(1)).replace('.', '٫')} م.ب`;

/** One episode. Nothing is streamed: the row shows its size, the download puts it on the phone,
 *  and from then on the player reads the copy on the device. */
export function EpisodeRow({
    episode,
    onChange,
    storedOverride,
}: {
    episode: Episode;
    onChange?: () => void;
    /** the whole series downloads from the card above, so the list of what is on the device is
     *  handed down: a row never keeps its own idea of it when the parent has one */
    storedOverride?: Record<number, number>;
}) {
    const [ownStored, setStored] = useState<Record<number, number>>(() => storedEpisodes());
    const stored = storedOverride ?? ownStored;
    const [progress, setProgress] = useState<number | null>(null);
    const [failed, setFailed] = useState(false);
    const [source, setSource] = useState<string | null>(null);
    const [local, setLocal] = useState(false);

    const onDevice = Boolean(stored[episode.n]);

    useEffect(() => {
        setStored(storedEpisodes());
    }, []);

    useEffect(() => {
        if (!onDevice) {
            setSource(null);
            setLocal(false);
            return;
        }
        let revoked: string | null = null;
        let alive = true;
        episodeSource(episode).then((found) => {
            if (!alive) return;
            if (found.local) revoked = found.src;
            setSource(found.src);
            setLocal(found.local);
        });
        return () => {
            alive = false;
            if (revoked) URL.revokeObjectURL(revoked);
        };
    }, [episode.n, onDevice]);

    const start = async () => {
        setFailed(false);
        setProgress(0);
        try {
            await downloadEpisode(episode, (fraction) => setProgress(fraction));
            setStored(storedEpisodes());
            setProgress(null);
            if (onChange) onChange();
        } catch {
            setProgress(null);
            setFailed(true);
        }
    };

    const drop = async () => {
        await deleteEpisode(episode);
        setStored(storedEpisodes());
        if (onChange) onChange();
    };

    return (
        <li className="deen-ep" id={`ep-${episode.n}`}>
            <div className="deen-ep-head">
                <span className="deen-ep-n">{ar(episode.n)}</span>
                <div className="deen-ep-title">
                    <p>{episode.title}</p>
                    <p className="deen-ep-meta">
                        {durationText(episode.minutes * 60000)} · {sizeText(episode.mb)}
                        {onDevice ? ` · ${t('محفوظ')} ${sizeText(stored[episode.n] / 1000000)}` : ''}
                    </p>
                </div>
            </div>

            {onDevice ? <audio className="deen-ep-audio" controls preload="metadata" src={source ?? undefined} /> : null}

            <div className="deen-ep-actions">
                {onDevice ? (
                    <>
                        <span className="deen-ep-badge">{local ? t('بيتشغّل من غير نت') : t('محفوظ')}</span>
                        <button type="button" className="deen-button deen-ep-btn is-quiet" onClick={drop}>
                            {t('امسح المحفوظ')}
                        </button>
                    </>
                ) : progress !== null ? (
                    <span className="deen-ep-progress">
                        <span className="deen-bar">
                            <span style={{ width: `${Math.round(progress * 100)}%` }} />
                        </span>
                        <em>{ar(Math.round(progress * 100))}٪</em>
                    </span>
                ) : (
                    <button type="button" className="deen-button deen-ep-btn" onClick={start}>
                        {`${t('نزّل')} · ${sizeText(episode.mb)}`}
                    </button>
                )}
                {failed ? <span className="deen-ep-fail">{t('التنزيل ما كملش، جرّب تاني')}</span> : null}
            </div>
        </li>
    );
}

export function ProphetsList() {
    return (
        <>
            <RouteTabs items={TABS} />
            <Card>
                <CardTitle hint={`${ar(PROPHETS.length)} ${t('نبيًّا')}`}>{t('قصص الأنبياء')}</CardTitle>
                <Note>{t(TEXT_NOTE)}</Note>
                <ul className="deen-prophets">
                    {PROPHETS.map((prophet) => (
                        <li key={prophet.id}>
                            <Link className="deen-prophet-link" to={`/prophets/${prophet.id}`}>
                                <span className="deen-prophet-name">{prophet.name}</span>
                                <span className="deen-prophet-meta">
                                    {prophet.audio.length ? `${t('درس')} ${prophet.audio.map((n) => ar(n)).join('، ')}` : t('مفيش درس')}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </Card>
            <Card>
                <CardTitle hint={sizeText(SERIES_MB)}>{t('السلسلة الصوتية')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('السلسلة كلها بتنزّل على تليفونك وتفضل عليه، وبتشتغل من غير نت.')}
                </p>
                <p className="deen-hadith-meta">
                    {ar(SERIES.episodes.length)} {t('درس')} · {sizeText(SERIES_MB)}
                </p>
                <div className="deen-hadith-row-actions">
                    <Link className="deen-button" to="/prophets/series">
                        {t('افتح السلسلة')}
                    </Link>
                </div>
            </Card>
        </>
    );
}

export function ProphetsSeries() {
    const [stored, setStored] = useState<Record<number, number>>(() => storedEpisodes());
    const [working, setWorking] = useState<{ index: number; total: number } | null>(null);
    const [failed, setFailed] = useState<number[]>([]);

    const done = SERIES.episodes.filter((episode) => stored[episode.n]).length;
    const ready = done === SERIES.episodes.length;

    const startAll = async () => {
        setFailed([]);
        try {
            const left = await downloadAllEpisodes((progress) => {
                setWorking({ index: progress.index, total: progress.total });
                setStored(storedEpisodes());
            });
            setStored(storedEpisodes());
            setWorking(null);
            setFailed(left);
        } catch {
            setWorking(null);
            setStored(storedEpisodes());
            setFailed(SERIES.episodes.filter((episode) => !storedEpisodes()[episode.n]).map((episode) => episode.n));
        }
    };

    const clearAll = async () => {
        await deleteAllEpisodes();
        setStored(storedEpisodes());
    };

    return (
        <>
            <RouteTabs items={TABS} />
            <Card>
                <CardTitle hint={ready ? t('محفوظ') : sizeText(SERIES_MB)}>{t('سلسلة قصص الأنبياء')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('السلسلة كلها بتنزّل على تليفونك وتفضل عليه، وبتشتغل من غير نت. تنزّل درس درس، أو نزّل الكل مرة واحدة.')}
                </p>
                <p className="deen-hadith-meta">
                    {ar(SERIES.episodes.length)} {t('درس')} · {sizeText(SERIES_MB)} · {ar(done)} / {ar(SERIES.episodes.length)} {t('محفوظ')}
                </p>
                <div className="deen-hadith-row-actions">
                    {ready ? (
                        <button type="button" className="deen-button is-quiet" onClick={clearAll}>
                            {t('امسح اللي محفوظ')}
                        </button>
                    ) : (
                        <button type="button" className="deen-button" disabled={!!working} onClick={() => void startAll()}>
                            {working
                                ? `${t('بينزّل')} ${ar(working.index)} / ${ar(working.total)}`
                                : `${t('نزّل الكل')} · ${sizeText(SERIES_MB)}`}
                        </button>
                    )}
                </div>
                {failed.length ? (
                    <Note>
                        {`${t('نزل')} ${ar(done)} ${t('من')} ${ar(SERIES.episodes.length)}. ${t('اللي ما نزلش')}: ${failed.map((n) => ar(n)).join('، ')}. ${t('اللي نزل محفوظ، ودوس تاني وبيكمّل من غير ما يبدأ من الأول.')}`}
                    </Note>
                ) : null}
                <ul className="deen-eps">
                    {SERIES.episodes.map((episode) => (
                        <EpisodeRow
                            key={`${episode.n}-${stored[episode.n] ? 'on' : 'off'}`}
                            episode={episode}
                            storedOverride={stored}
                            onChange={() => setStored(storedEpisodes())}
                        />
                    ))}
                </ul>
            </Card>
        </>
    );
}

export function ProphetRead() {
    const { id } = useParams();
    const prophet = prophetById(id);
    const [level, setLevel] = useState<Level>(() => readLevel());

    useEffect(() => {
        setLevel(readLevel());
    }, [id]);

    const pick = (next: Level) => {
        setLevel(next);
        saveLevel(next);
    };

    const episodes = useMemo(() => (prophet ? (prophet.audio.map(episodeByNumber).filter(Boolean) as Episode[]) : []), [prophet]);

    if (!prophet) {
        return (
            <>
                <RouteTabs items={TABS} />
                <Card>
                    <CardTitle>{t('مفيش صفحة بالاسم ده')}</CardTitle>
                    <Link className="deen-button" to="/prophets">
                        {t('رجوع للأنبياء')}
                    </Link>
                </Card>
            </>
        );
    }

    const body = level === 'simple' ? prophet.simple : prophet.detailed;

    return (
        <>
            <RouteTabs items={TABS} />
            <Card>
                <CardTitle>{prophet.name}</CardTitle>
                <div className="deen-chips" role="group" aria-label={t('مستوى الشرح')}>
                    <button type="button" className={`deen-chip ${level === 'simple' ? 'is-on' : ''}`} aria-pressed={level === 'simple'} onClick={() => pick('simple')}>
                        {t('مختصر')}
                    </button>
                    <button type="button" className={`deen-chip ${level === 'detailed' ? 'is-on' : ''}`} aria-pressed={level === 'detailed'} onClick={() => pick('detailed')}>
                        {t('مفصّل')}
                    </button>
                </div>
                <p className="deen-prophet-text">{body}</p>
                <div className="deen-sources">
                    <span className="deen-sources-label">{t('المصدر')}</span>
                    {prophet.ayat.map((ayah) => (
                        <span key={ayah} className="deen-source">
                            {ayah}
                        </span>
                    ))}
                </div>
                {prophet.note ? <Note>{t(prophet.note)}</Note> : null}
            </Card>

            {episodes.length ? (
                <Card>
                    <CardTitle hint={t('من السلسلة')}>{t('الدرس اللي بيحكي عنه')}</CardTitle>
                    <ul className="deen-eps">
                        {episodes.map((episode) => (
                            <EpisodeRow key={episode.n} episode={episode} />
                        ))}
                    </ul>
                </Card>
            ) : (
                <Card>
                    <CardTitle>{t('مفيش درس')}</CardTitle>
                    <Note>{t('السلسلة ما فيهاش درس بالاسم ده، فمش هنخمّن درس يخصه.')}</Note>
                </Card>
            )}

            <p className="deen-prophets-back">
                <Link to="/prophets">{t('رجوع لكل الأنبياء')}</Link>
            </p>
        </>
    );
}
