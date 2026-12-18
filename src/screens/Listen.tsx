import React, { useEffect, useRef, useState } from 'react';
import { Card, CardTitle, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { SURAHS, surahByNumber, surahLabel } from '../data';
import { RECITERS, reciterById } from '../data/reciters';
import { folderBitrate, loadAyah, readSurahTimes, rememberBitrate, writeSurahTimes } from '../lib/quranAudio';
import {
    cancelReciterDownload,
    deleteReciter,
    deleteSurah,
    pauseReciterDownload,
    reciterJob,
    reciterSize,
    startReciterDownload,
    downloadSurah,
    downloadedBytes,
    formatSize,
    jobFor,
    manifest,
    offlineKey,
    refreshStored,
    subscribeOffline,
    surahSize,
} from '../lib/offline';
import { useListenSpot, useMushaf } from '../lib/store';
import { ar } from '../lib/format';
import { t } from '../lib/i18n';
import { OFFLINE_TEXT, isOffline } from '../lib/net';

const clock = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const rest = total % 60;
    if (hours > 0) return `${ar(hours)}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
    return `${ar(minutes)}:${String(rest).padStart(2, '0')}`;
};

/** Each ayah's length from its file size, so the whole surah has a bar before anything plays. */
async function measureSurah(folder: string, surah: number, count: number): Promise<number[]> {
    const bitrate = folderBitrate(folder);
    const durations = new Array<number>(count).fill(0);
    let next = 0;
    const worker = async () => {
        while (next < count) {
            const index = next;
            next += 1;
            try {
                const response = await fetch(audioUrl(folder, surah, index + 1), { method: 'HEAD' });
                const size = Number(response.headers.get('content-length') ?? 0);
                durations[index] = size > 0 ? (size * 8) / bitrate : 0;
            } catch {
                durations[index] = 0;
            }
        }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    return durations;
}

const PlayIcon = () => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <path d="M8 5.5v13l11-6.5-11-6.5z" fill="currentColor" />
    </svg>
);

const PauseIcon = () => (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
        <rect x="7" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" />
        <rect x="13.4" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" />
    </svg>
);

const SkipIcon = ({ flip }: { flip?: boolean }) => (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" style={flip ? { transform: 'scaleX(-1)' } : undefined}>
        <path d="M6 5.5v13l9-6.5-9-6.5z" fill="currentColor" />
        <rect x="16.5" y="5.5" width="2.6" height="13" rx="1.1" fill="currentColor" />
    </svg>
);

export default function Listen() {
    const { value: mushaf, update: updateMushaf } = useMushaf();
    const { value: spot, update: updateSpot } = useListenSpot();
    const reciter = reciterById(mushaf.reciter);
    const surah = surahByNumber(spot.surah);
    const audio = useRef<HTMLAudioElement | null>(null);
    const playingRef = useRef(false);
    const pendingSeek = useRef<number | null>(null);
    const lastWrite = useRef(0);
    const [playing, setPlaying] = useState(false);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [times, setTimes] = useState<number[] | null>(null);
    const [stored, setStored] = useState(() => manifest());
    const [, setTick] = useState(0);
    const [ask, setAsk] = useState<null | { surah: number; bytes: number | null; busy: boolean }>(null);
    const [removing, setRemoving] = useState<number | null>(null);
    const [allAsk, setAllAsk] = useState<null | { busy: boolean; bytes: number | null; ratio: number }>(null);
    const [askDeleteAll, setAskDeleteAll] = useState(false);
    const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');

    playingRef.current = playing;

    const goTo = (surahNo: number, ayahNo: number) => {
        const safeSurah = Math.min(Math.max(surahNo, 1), SURAHS.length);
        const target = surahByNumber(safeSurah);
        const safeAyah = Math.min(Math.max(ayahNo, 1), target.count);
        updateSpot({ surah: safeSurah, ayah: safeAyah });
    };

    const step = (delta: number) => {
        const here = surahByNumber(spot.surah);
        let nextSurah = spot.surah;
        let nextAyah = spot.ayah + delta;
        if (nextAyah > here.count) {
            nextSurah = spot.surah + 1;
            nextAyah = 1;
        } else if (nextAyah < 1) {
            nextSurah = spot.surah - 1;
            nextAyah = surahByNumber(nextSurah).count;
        }
        if (nextSurah < 1 || nextSurah > SURAHS.length) return;
        goTo(nextSurah, nextAyah);
    };

    const jumpSurah = (delta: number) => {
        const next = spot.surah + delta;
        if (next < 1 || next > SURAHS.length) return;
        setPlaying(true);
        goTo(next, 1);
    };

    // downloads keep running outside this screen, so watch them through a small store
    useEffect(() => {
        const stop = subscribeOffline(() => {
            setTick((value) => value + 1);
            setStored(manifest());
        });
        const counts: Record<number, number> = {};
        for (const item of SURAHS) counts[item.n] = item.count;
        void refreshStored(reciter.folder, counts).then((next) => setStored({ ...next }));
        return stop;
    }, [reciter.folder]);

    // one audio element for the life of the screen
    useEffect(() => {
        const element = new Audio();
        element.preload = 'auto';
        audio.current = element;
        const onTime = () => setTime(element.currentTime);
        const onMeta = () => {
            const real = Number.isFinite(element.duration) ? element.duration : 0;
            setDuration(real);
            if (pendingSeek.current !== null && real > 0) {
                const target = Math.min(pendingSeek.current, Math.max(0, real - 0.25));
                element.currentTime = target;
                setTime(target);
                pendingSeek.current = null;
            }
        };
        const onReady = () => setStatus('idle');
        const onError = () => {
            setStatus('error');
            setPlaying(false);
        };
        element.addEventListener('timeupdate', onTime);
        element.addEventListener('loadedmetadata', onMeta);
        element.addEventListener('durationchange', onMeta);
        element.addEventListener('canplay', onReady);
        element.addEventListener('error', onError);
        return () => {
            element.pause();
            element.removeEventListener('timeupdate', onTime);
            element.removeEventListener('loadedmetadata', onMeta);
            element.removeEventListener('durationchange', onMeta);
            element.removeEventListener('canplay', onReady);
            element.removeEventListener('error', onError);
            audio.current = null;
        };
    }, []);

    // the whole surah's timeline, so the bar runs over the surah and not the ayah
    useEffect(() => {
        let alive = true;
        const cached = readSurahTimes(reciter.folder, spot.surah, surah.count);
        if (cached) {
            setTimes(cached);
            return () => {
                alive = false;
            };
        }
        setTimes(null);
        void measureSurah(reciter.folder, spot.surah, surah.count)
            .then((measured) => {
                if (!alive) return;
                setTimes(measured);
                writeSurahTimes(reciter.folder, spot.surah, measured);
            })
            .catch(() => {
                if (alive) setTimes(null);
            });
        return () => {
            alive = false;
        };
    }, [reciter.folder, spot.surah, surah.count]);

    // the ayah's real length replaces the estimate, and teaches the folder's bitrate
    useEffect(() => {
        if (!duration || !times) return;
        const index = spot.ayah - 1;
        const estimate = times[index] ?? 0;
        if (Math.abs(estimate - duration) < 0.2) return;
        const next = [...times];
        next[index] = duration;
        setTimes(next);
        if (estimate > 0) {
            const bitrate = Math.round((estimate * folderBitrate(reciter.folder)) / duration);
            if (Number.isFinite(bitrate) && bitrate > 0) rememberBitrate(reciter.folder, bitrate);
        }
        const now = Date.now();
        if (now - lastWrite.current > 2000) {
            lastWrite.current = now;
            writeSurahTimes(reciter.folder, spot.surah, next);
        }
    }, [duration, spot.ayah, spot.surah, reciter.folder]);

    // a new ayah or a new sheikh loads a new source, from the device when it is stored there
    useEffect(() => {
        const element = audio.current;
        if (!element) return;
        let alive = true;
        setTime(0);
        setDuration(0);
        setStatus('loading');
        void loadAyah(reciter.folder, spot.surah, spot.ayah)
            .then((source) => {
                if (!alive) return;
                element.src = source;
                if (playingRef.current) {
                    void element.play().catch(() => {
                        setStatus('error');
                        setPlaying(false);
                    });
                }
            })
            .catch(() => {
                if (alive) {
                    setStatus('error');
                    setPlaying(false);
                }
            });
        return () => {
            alive = false;
        };
    }, [spot.surah, spot.ayah, reciter.folder]);

    // the ayah ended: carry on with the next one, and with the next surah at the end
    useEffect(() => {
        const element = audio.current;
        if (!element) return;
        const onEnded = () => {
            const here = surahByNumber(spot.surah);
            if (spot.ayah < here.count) {
                updateSpot({ surah: spot.surah, ayah: spot.ayah + 1 });
                return;
            }
            if (spot.surah < SURAHS.length) {
                updateSpot({ surah: spot.surah + 1, ayah: 1 });
                return;
            }
            setPlaying(false);
        };
        element.addEventListener('ended', onEnded);
        return () => element.removeEventListener('ended', onEnded);
    }, [spot.surah, spot.ayah]);

    // play or pause without reloading the ayah
    useEffect(() => {
        const element = audio.current;
        if (!element || !element.src) return;
        if (playing) {
            void element.play().catch(() => {
                setStatus('error');
                setPlaying(false);
            });
        } else {
            element.pause();
        }
    }, [playing]);

    const pickSurah = (number: number) => {
        setPlaying(true);
        updateSpot({ surah: number, ayah: 1 });
    };

    const before = times ? times.slice(0, spot.ayah - 1).reduce((sum, value) => sum + value, 0) : 0;
    const surahTotal = times ? times.reduce((sum, value) => sum + value, 0) : 0;
    const total = surahTotal || duration;
    const elapsed = surahTotal ? before + time : time;

    const seekTo = (value: number) => {
        const element = audio.current;
        if (!element) return;
        if (!surahTotal || !times) {
            element.currentTime = value;
            setTime(value);
            return;
        }
        let start = 0;
        let index = 0;
        while (index < times.length - 1 && value >= start + times[index]) {
            start += times[index];
            index += 1;
        }
        const within = Math.max(0, value - start);
        if (index + 1 !== spot.ayah) {
            pendingSeek.current = within;
            updateSpot({ surah: spot.surah, ayah: index + 1 });
            return;
        }
        element.currentTime = within;
        setTime(within);
    };

    const askSize = async (surahNo: number, count: number) => {
        setAsk({ surah: surahNo, bytes: null, busy: true });
        const bytes = await surahSize(reciter.folder, surahNo, count);
        setAsk((current) => (current && current.surah === surahNo ? { surah: surahNo, bytes, busy: false } : current));
    };

    const counts = (() => {
        const map: Record<number, number> = {};
        for (const item of SURAHS) map[item.n] = item.count;
        return map;
    })();

    const askAll = async () => {
        setAllAsk({ busy: true, bytes: null, ratio: 0 });
        const bytes = await reciterSize(reciter.folder, counts);
        setAllAsk({ busy: false, bytes, ratio: 1 });
    };

    const removeSurah = async (surahNo: number, count: number) => {
        setRemoving(null);
        await deleteSurah(reciter.folder, surahNo, count);
        setStored(manifest());
    };

    const canBack = !(spot.surah === 1 && spot.ayah === 1);
    const canForward = !(spot.surah === SURAHS.length && spot.ayah === surah.count);

    return (
        <>
            <RouteTabs items={QURAN_TABS} />

            <Card className="deen-listen-player">
                <p className="deen-listen-now">{`${t('سورة')} ${surahLabel(surah.name)}`}</p>
                <p className="deen-listen-meta">{`${reciter.name} ${t('· الآية')} ${ar(spot.ayah)} ${t('من')} ${ar(surah.count)}`}</p>
                <input
                    className="deen-listen-seek"
                    style={{ '--p': `${total ? Math.min(100, (elapsed / total) * 100) : 0}%` } as React.CSSProperties}
                    type="range"
                    min={0}
                    max={total || 0}
                    step={1}
                    value={Math.min(elapsed, total || 0)}
                    onChange={(event) => seekTo(Number(event.target.value))}
                    aria-label={t('موضع التلاوة في السورة')}
                    disabled={!total}
                />
                <div className="deen-listen-times">
                    <span>{clock(elapsed)}</span>
                    <span>{total ? clock(total) : status === 'loading' ? t('جارٍ التحميل…') : '0:00'}</span>
                </div>
                <div className="deen-listen-controls">
                    <button type="button" className="deen-listen-skip" onClick={() => step(-1)} disabled={!canBack} aria-label={t('الآية السابقة')}>
                        <SkipIcon />
                    </button>
                    <button
                        type="button"
                        className="deen-listen-play"
                        onClick={() => setPlaying((current) => !current)}
                        aria-label={playing ? t('إيقاف مؤقت') : t('تشغيل')}
                    >
                        {playing ? <PauseIcon /> : <PlayIcon />}
                    </button>
                    <button type="button" className="deen-listen-skip" onClick={() => step(1)} disabled={!canForward} aria-label={t('الآية التالية')}>
                        <SkipIcon flip />
                    </button>
                </div>
                <div className="deen-listen-jumps">
                    <button type="button" onClick={() => jumpSurah(-1)} disabled={spot.surah <= 1}>
                        {t('السورة السابقة')}
                    </button>
                    <button type="button" onClick={() => jumpSurah(1)} disabled={spot.surah >= SURAHS.length}>
                        {t('السورة التالية')}
                    </button>
                </div>
                {status === 'error' ? (
                    <p className="deen-listen-error">{isOffline() ? t(OFFLINE_TEXT) : t('تعذر تشغيل التلاوة. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.')}</p>
                ) : null}
            </Card>

            <Card>
                <CardTitle hint={reciter.name}>{t('الشيخ')}</CardTitle>
                {(() => {
                    const job = reciterJob();
                    const mine = job && job.folder === reciter.folder ? job : null;
                    const kept = downloadedBytes();
                    if (mine && mine.state === 'working') {
                        return (
                            <div className="deen-dl-sheikh is-working">
                                <span className="deen-dl-sheikh-text">
                                    {`${t('جارٍ التنزيل · سورة')} ${surahLabel(surahByNumber(mine.surah).name)} · ${ar(mine.surahsDone)} ${t('من')} ${ar(SURAHS.length)}`}
                                </span>
                                <button type="button" className="deen-dl-sheikh-btn" onClick={pauseReciterDownload}>
                                    {t('إيقاف')}
                                </button>
                                <button type="button" className="deen-dl-sheikh-btn is-quiet" onClick={cancelReciterDownload}>
                                    {t('إلغاء')}
                                </button>
                            </div>
                        );
                    }
                    if (mine) {
                        return (
                            <div className="deen-dl-sheikh">
                                <span className="deen-dl-sheikh-text">
                                    {`${mine.state === 'failed' ? (isOffline() ? t(OFFLINE_TEXT) : t('تعذر إكمال التنزيل')) : t('التنزيل متوقف')} · ${ar(mine.surahsDone)} ${t('من')} ${ar(SURAHS.length)}${mine.skipped ? ` · ${ar(mine.skipped)} سورة ناقصة` : ''}`}
                                </span>
                                <button type="button" className="deen-dl-sheikh-btn" onClick={() => void startReciterDownload(reciter.folder, counts)}>
                                    {t('متابعة')}
                                </button>
                                <button type="button" className="deen-dl-sheikh-btn is-quiet" onClick={cancelReciterDownload}>
                                    {t('إلغاء')}
                                </button>
                            </div>
                        );
                    }
                    if (allAsk) {
                        return (
                            <div className="deen-dl-sheikh">
                                {allAsk.busy ? (
                                    <span className="deen-dl-sheikh-text">{`${t('بحسب الحجم…')} ${ar(Math.round(allAsk.ratio * 100))}%`}</span>
                                ) : (
                                    <>
                                        <span className="deen-dl-sheikh-text">{`${t('كل قراية')} ${reciter.name} ≈ ${formatSize(allAsk.bytes ?? 0)}`}</span>
                                        <button
                                            type="button"
                                            className="deen-dl-sheikh-btn"
                                            onClick={() => {
                                                setAllAsk(null);
                                                void startReciterDownload(reciter.folder, counts);
                                            }}
                                        >
                                            {t('تنزيل')}
                                        </button>
                                        <button type="button" className="deen-dl-sheikh-btn is-quiet" onClick={() => setAllAsk(null)}>
                                            {t('إلغاء')}
                                        </button>
                                    </>
                                )}
                            </div>
                        );
                    }
                    return (
                        <div className="deen-dl-sheikh">
                            <button type="button" className="deen-dl-all" onClick={() => void askAll()}>
                                {t('تنزيل قراية الشيخ كاملة')}
                            </button>
                            {kept > 0 ? (
                                askDeleteAll ? (
                                    <>
                                        <button
                                            type="button"
                                            className="deen-dl-sheikh-btn is-danger"
                                            onClick={() => {
                                                setAskDeleteAll(false);
                                                void deleteReciter(reciter.folder, counts).then(() => setStored(manifest()));
                                            }}
                                        >
                                            {`${t('حذف')} ${formatSize(kept)}`}
                                        </button>
                                        <button type="button" className="deen-dl-sheikh-btn is-quiet" onClick={() => setAskDeleteAll(false)}>
                                            {t('إلغاء')}
                                        </button>
                                    </>
                                ) : (
                                    <button type="button" className="deen-dl-sheikh-btn is-quiet" onClick={() => setAskDeleteAll(true)}>
                                        {`${t('حذف صوت الشيخ (')}${formatSize(kept)})`}
                                    </button>
                                )
                            ) : null}
                        </div>
                    );
                })()}
                <div className="deen-listen-list" role="group" aria-label={t('اختيار الشيخ')}>
                    {RECITERS.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`deen-listen-item${item.id === reciter.id ? ' is-current' : ''}`}
                            aria-pressed={item.id === reciter.id}
                            onClick={() => updateMushaf({ reciter: item.id })}
                        >
                            {item.name}
                        </button>
                    ))}
                </div>
            </Card>

            <Card>
                <CardTitle hint={downloadedBytes() ? `${t('المحفوظ')} ${formatSize(downloadedBytes())}` : `${ar(SURAHS.length)} ${t('سورة')}`}>{t('السورة')}</CardTitle>
                <div className="deen-listen-list deen-listen-surahs" role="group" aria-label={t('اختيار السورة')}>
                    {SURAHS.map((item) => {
                        const key = offlineKey(reciter.folder, item.n);
                        const job = jobFor(reciter.folder, item.n);
                        const isStored = Boolean(stored[key]);
                        const asking = ask && ask.surah === item.n ? ask : null;
                        return (
                            <div key={item.n} className={`deen-listen-row${item.n === spot.surah ? ' is-current' : ''}`}>
                                <button
                                    type="button"
                                    className="deen-listen-item deen-listen-surah"
                                    aria-pressed={item.n === spot.surah}
                                    onClick={() => pickSurah(item.n)}
                                >
                                    <span className="deen-listen-surah-name">{`${t('سورة')} ${surahLabel(item.name)}`}</span>
                                    <span className="deen-listen-surah-count">{`${ar(item.count)} ${t('آية')}`}</span>
                                </button>
                                {job && job.state === 'working' ? (
                                    <span className="deen-listen-dl is-working">{`${ar(Math.round((job.done / job.count) * 100))}%`}</span>
                                ) : removing === item.n ? (
                                    <span className="deen-listen-dl-ask">
                                        <button type="button" className="deen-listen-dl is-danger" onClick={() => void removeSurah(item.n, item.count)}>
                                            {t('حذف')}
                                        </button>
                                        <button type="button" className="deen-listen-dl" onClick={() => setRemoving(null)}>
                                            {t('إلغاء')}
                                        </button>
                                    </span>
                                ) : isStored && !stored[key]?.missing ? (
                                    <button
                                        type="button"
                                        className="deen-listen-dl is-stored"
                                        aria-label={`${t('سورة')} ${surahLabel(item.name)} ${t('محفوظة على الجهاز، اضغط للحذف')}`}
                                        onClick={() => setRemoving(item.n)}
                                    >
                                        ✓
                                    </button>
                                ) : isStored ? (
                                    <button
                                        type="button"
                                        className="deen-listen-dl is-partial"
                                        aria-label={`${t('سورة')} ${surahLabel(item.name)} ${t('ناقصة')} ${ar(stored[key]?.missing ?? 0)} ${t('آية، اضغط لاستكمالها')}`}
                                        onClick={() => void downloadSurah(reciter.folder, item.n, item.count)}
                                    >
                                        !
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        className="deen-listen-dl"
                                        aria-label={`${t('تنزيل سورة')} ${surahLabel(item.name)}`}
                                        onClick={() => void askSize(item.n, item.count)}
                                    >
                                        ↓
                                    </button>
                                )}
                                {asking ? (
                                    <div className="deen-listen-confirm">
                                        {asking.busy ? (
                                            <span>{t('جارٍ حساب الحجم…')}</span>
                                        ) : (
                                            <>
                                                <span>{`${t('سورة')} ${surahLabel(item.name)} · ${formatSize(asking.bytes ?? 0)}`}</span>
                                                <button
                                                    type="button"
                                                    className="deen-listen-confirm-yes"
                                                    onClick={() => {
                                                        setAsk(null);
                                                        void downloadSurah(reciter.folder, item.n, item.count);
                                                    }}
                                                >
                                                    {t('تنزيل')}
                                                </button>
                                                <button type="button" className="deen-listen-confirm-no" onClick={() => setAsk(null)}>
                                                    {t('إلغاء')}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                ) : null}
                            </div>
                        );
                    })}
                </div>
            </Card>

            <Note>{t('شريط التقديم يمشي على السورة كلها. التلاوة تُسمع من تسجيلات كل قارئ، والاختيار محفوظ على جهازك مع آخر سورة وآية وصلت لها.')}</Note>
        </>
    );
}
