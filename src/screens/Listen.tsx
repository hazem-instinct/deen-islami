import React, { useEffect, useRef, useState } from 'react';
import { Card, CardTitle, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { SURAHS, surahByNumber, surahLabel } from '../data';
import { RECITERS, reciterById } from '../data/reciters';
import { audioUrl } from '../lib/quranAudio';
import { useListenSpot, useMushaf } from '../lib/store';
import { ar } from '../lib/format';

const clock = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const rest = Math.floor(seconds % 60);
    return `${ar(minutes)}:${String(rest).padStart(2, '0')}`;
};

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
    const [playing, setPlaying] = useState(false);
    const [time, setTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle');

    playingRef.current = playing;

    const goTo = (surahNo: number, ayahNo: number) => {
        const target = surahByNumber(surahNo);
        const safeSurah = Math.min(Math.max(surahNo, 1), SURAHS.length);
        const safeAyah = Math.min(Math.max(ayahNo, 1), target.count);
        updateSpot({ surah: safeSurah, ayah: safeAyah });
    };

    const step = (delta: number, autoplay = false) => {
        const current = spot;
        const here = surahByNumber(current.surah);
        let nextSurah = current.surah;
        let nextAyah = current.ayah + delta;
        if (nextAyah > here.count) {
            nextSurah = current.surah + 1;
            nextAyah = 1;
        } else if (nextAyah < 1) {
            nextSurah = current.surah - 1;
            nextAyah = surahByNumber(nextSurah).count;
        }
        if (nextSurah < 1 || nextSurah > SURAHS.length) return false;
        if (autoplay) setPlaying(true);
        goTo(nextSurah, nextAyah);
        return true;
    };

    const jumpSurah = (delta: number) => {
        const next = spot.surah + delta;
        if (next < 1 || next > SURAHS.length) return;
        setPlaying(true);
        goTo(next, 1);
    };

    // one audio element for the life of the screen
    useEffect(() => {
        const element = new Audio();
        element.preload = 'auto';
        audio.current = element;
        const onTime = () => setTime(element.currentTime);
        const onMeta = () => setDuration(Number.isFinite(element.duration) ? element.duration : 0);
        const onReady = () => {
            setStatus('idle');
            onMeta();
        };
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

    // a new ayah or a new sheikh loads a new source
    useEffect(() => {
        const element = audio.current;
        if (!element) return;
        element.src = audioUrl(reciter.folder, spot.surah, spot.ayah);
        setTime(0);
        setDuration(0);
        setStatus('loading');
        if (playingRef.current) {
            void element.play().catch(() => {
                setStatus('error');
                setPlaying(false);
            });
        }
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

    const seek = (value: number) => {
        const element = audio.current;
        if (!element) return;
        element.currentTime = value;
        setTime(value);
    };

    const canBack = !(spot.surah === 1 && spot.ayah === 1);
    const canForward = !(spot.surah === SURAHS.length && spot.ayah === surahByNumber(SURAHS.length).count);

    return (
        <>
            <RouteTabs items={QURAN_TABS} />

            <Card className="deen-listen-player">
                <p className="deen-listen-now">{`سورة ${surahLabel(surah.name)}`}</p>
                <p className="deen-listen-meta">{`${reciter.name} · الآية ${ar(spot.ayah)} من ${ar(surah.count)}`}</p>
                <input
                    className="deen-listen-seek"
                    style={{ '--p': `${duration ? Math.min(100, (time / duration) * 100) : 0}%` } as React.CSSProperties}
                    type="range"
                    min={0}
                    max={duration || 0}
                    step={0.5}
                    value={Math.min(time, duration || 0)}
                    onChange={(event) => seek(Number(event.target.value))}
                    aria-label="موضع التلاوة"
                    disabled={!duration}
                />
                <div className="deen-listen-times">
                    <span>{clock(time)}</span>
                    <span>{duration ? clock(duration) : status === 'loading' ? 'جارٍ التحميل…' : '0:00'}</span>
                </div>
                <div className="deen-listen-controls">
                    <button type="button" className="deen-listen-skip" onClick={() => step(-1)} disabled={!canBack} aria-label="الآية السابقة">
                        <SkipIcon />
                    </button>
                    <button
                        type="button"
                        className="deen-listen-play"
                        onClick={() => setPlaying((current) => !current)}
                        aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'}
                    >
                        {playing ? <PauseIcon /> : <PlayIcon />}
                    </button>
                    <button type="button" className="deen-listen-skip" onClick={() => step(1)} disabled={!canForward} aria-label="الآية التالية">
                        <SkipIcon flip />
                    </button>
                </div>
                <div className="deen-listen-jumps">
                    <button type="button" onClick={() => jumpSurah(-1)} disabled={spot.surah <= 1}>
                        السورة السابقة
                    </button>
                    <button type="button" onClick={() => jumpSurah(1)} disabled={spot.surah >= SURAHS.length}>
                        السورة التالية
                    </button>
                </div>
                {status === 'error' ? (
                    <p className="deen-listen-error">تعذر تشغيل التلاوة. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.</p>
                ) : null}
            </Card>

            <Card>
                <CardTitle hint={reciter.name}>الشيخ</CardTitle>
                <div className="deen-listen-list" role="group" aria-label="اختيار الشيخ">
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
                <CardTitle hint={`${ar(SURAHS.length)} سورة`}>السورة</CardTitle>
                <div className="deen-listen-list deen-listen-surahs" role="group" aria-label="اختيار السورة">
                    {SURAHS.map((item) => (
                        <button
                            key={item.n}
                            type="button"
                            className={`deen-listen-item deen-listen-surah${item.n === spot.surah ? ' is-current' : ''}`}
                            aria-pressed={item.n === spot.surah}
                            onClick={() => pickSurah(item.n)}
                        >
                            <span className="deen-listen-surah-name">{`سورة ${surahLabel(item.name)}`}</span>
                            <span className="deen-listen-surah-count">{`${ar(item.count)} آية`}</span>
                        </button>
                    ))}
                </div>
            </Card>

            <Note>التلاوة تُسمع من تسجيلات كل قارئ، والاختيار محفوظ على جهازك مع آخر سورة وآية وصلت لها.</Note>
        </>
    );
}
