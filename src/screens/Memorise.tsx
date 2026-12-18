import React, { useEffect, useRef, useState } from 'react';
import { Card, CardTitle, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { ar } from '../lib/format';
import { SURAHS, surahByNumber, surahLabel } from '../data';
import { useMemorise } from '../lib/store';
import { t } from '../lib/i18n';
import { RECITERS, reciterById } from '../data/reciters';
import { loadAyah } from '../lib/quranAudio';
import { useRecitation } from '../lib/recite';

export default function Memorise() {
    const { value, update } = useMemorise();
    const surah = surahByNumber(value.surah);
    const reciter = reciterById(value.reciter);
    const ayah = Math.min(Math.max(value.ayah, 1), surah.count);
    const [playState, setPlayState] = useState<'idle' | 'loading' | 'playing'>('idle');
    const [error, setError] = useState<string | null>(null);
    const [record, setRecord] = useState<'idle' | 'asking' | 'recording' | 'ready' | 'blocked'>('idle');
    const [recordUrl, setRecordUrl] = useState<string | null>(null);
    const [hidden, setHidden] = useState(false);
    const audio = useRef<HTMLAudioElement | null>(null);
    const recorder = useRef<MediaRecorder | null>(null);
    const chunks = useRef<Blob[]>([]);
    const stream = useRef<MediaStream | null>(null);
    const recite = useRecitation(surah.ayahs[ayah - 1]);
    const hearing = recite.state.status === 'listening';

    useEffect(
        () => () => {
            audio.current?.pause();
            if (recorder.current?.state === 'recording') recorder.current.stop();
            stream.current?.getTracks().forEach((track) => track.stop());
        },
        [],
    );

    const play = async () => {
        setError(null);
        if (playState === 'playing') {
            audio.current?.pause();
            setPlayState('idle');
            return;
        }
        setPlayState('loading');
        try {
            const url = await loadAyah(reciter.folder, surah.n, ayah);
            if (!audio.current) audio.current = new Audio();
            const element = audio.current;
            element.src = url;
            element.onended = () => setPlayState('idle');
            element.onerror = () => {
                setPlayState('idle');
                setError('تعذر تشغيل التلاوة.');
            };
            await element.play();
            setPlayState('playing');
        } catch {
            setPlayState('idle');
            setError('تعذر تحميل التلاوة. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.');
        }
    };

    const startRecording = async () => {
        setError(null);
        setRecordUrl(null);
        setRecord('asking');
        try {
            const media = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.current = media;
            const next = new MediaRecorder(media);
            recorder.current = next;
            chunks.current = [];
            next.ondataavailable = (event) => {
                if (event.data.size > 0) chunks.current.push(event.data);
            };
            next.onstop = () => {
                const blob = new Blob(chunks.current, { type: next.mimeType || 'audio/webm' });
                setRecordUrl(URL.createObjectURL(blob));
                media.getTracks().forEach((track) => track.stop());
                setRecord('ready');
            };
            next.start();
            setRecord('recording');
        } catch {
            setRecord('blocked');
        }
    };

    const stopRecording = () => {
        if (recorder.current && recorder.current.state === 'recording') recorder.current.stop();
    };

    const go = (delta: number) => {
        let nextAyah = ayah + delta;
        let nextSurah = surah.n;
        if (nextAyah < 1) {
            if (surah.n === 1) return;
            nextSurah = surah.n - 1;
            nextAyah = surahByNumber(nextSurah).count;
        } else if (nextAyah > surah.count) {
            if (surah.n === SURAHS.length) return;
            nextSurah = surah.n + 1;
            nextAyah = 1;
        }
        audio.current?.pause();
        setPlayState('idle');
        setHidden(false);
        update({ surah: nextSurah, ayah: nextAyah });
    };

    return (
        <>
            <RouteTabs items={QURAN_TABS} />

            <Card>
                <div className="deen-two-fields">
                    <label className="deen-field">
                        <span className="deen-field-label">{t('السورة')}</span>
                        <select
                            value={surah.n}
                            onChange={(event) => update({ surah: Number(event.target.value), ayah: 1 })}
                        >
                            {SURAHS.map((item) => (
                                <option key={item.n} value={item.n}>
                                    سورة {surahLabel(item.name)}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="deen-field">
                        <span className="deen-field-label">{t('الآية')}</span>
                        <select value={ayah} onChange={(event) => update({ ayah: Number(event.target.value) })}>
                            {Array.from({ length: surah.count }, (_, index) => (
                                <option key={index + 1} value={index + 1}>
                                    {ar(index + 1)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                <label className="deen-field">
                    <span className="deen-field-label">{t('القارئ')}</span>
                    <select value={value.reciter} onChange={(event) => update({ reciter: event.target.value })}>
                        {RECITERS.map((item) => (
                            <option key={item.id} value={item.id}>
                                {item.name}
                            </option>
                        ))}
                    </select>
                </label>

                <div className="deen-ayah">
                    <p className="deen-ayah-meta">
                        سورة {surahLabel(surah.name)} · الآية {ar(ayah)}
                    </p>
                    {hidden ? (
                        <p className="deen-ayah-hidden">{t('الآية مخفية. اقرأها من حفظك، ثم اكشفها لتقارن.')}</p>
                    ) : (
                        <p className="deen-ayah-text">{surah.ayahs[ayah - 1]}</p>
                    )}
                </div>

                <div className="deen-row-actions">
                    <button type="button" className="deen-button" onClick={play} disabled={playState === 'loading'}>
                        {playState === 'loading' ? 'جارٍ التحميل…' : playState === 'playing' ? 'إيقاف التلاوة' : 'اسمع التلاوة'}
                    </button>
                    <button type="button" className="deen-button is-quiet" onClick={() => setHidden((current) => !current)}>
                        {hidden ? 'اكشف الآية' : 'أخفِ الآية'}
                    </button>
                </div>
                <p className="deen-ayah-reciter">{t('التلاوة:')} {reciter.name}</p>
                {error ? <Note>{error}</Note> : null}
            </Card>

            <Card>
                <CardTitle hint="تسميع">{t('سجّل صوتك')}</CardTitle>
                {record === 'blocked' ? (
                    <Note>{t('المتصفح لم يسمح باستخدام الميكروفون، فالتسجيل غير متاح هنا. استخدم الآية المخفية للتسميع، أو سجّل بصوت هاتفك.')}</Note>
                ) : (
                    <Note>{t('اسمع التلاوة، ثم سجّل صوتك، واسمع التسجيل وقارنه بالتلاوة بنفسك.')}</Note>
                )}

                {record === 'blocked' ? null : <div className="deen-row-actions">
                    {record === 'recording' ? (
                        <button type="button" className="deen-button" onClick={stopRecording}>
                            أوقف التسجيل
                        </button>
                    ) : (
                        <button type="button" className="deen-button" onClick={startRecording} disabled={record === 'asking'}>
                            {record === 'asking' ? 'جارٍ فتح الميكروفون…' : record === 'ready' ? 'سجّل من جديد' : 'سجّل صوتك'}
                        </button>
                    )}
                </div>}
                {record === 'recording' ? <p className="deen-recording">{t('جارٍ التسجيل…')}</p> : null}
                {recordUrl ? (
                    <>
                        <audio className="deen-audio" controls src={recordUrl} />
                        <Note>{t('هذا تسجيلك. اسمعه وقارنه بالتلاوة، وكرر الآية حتى تثبت.')}</Note>
                    </>
                ) : null}
            </Card>


            <Card>
                <CardTitle hint="كلمة بكلمة">{t('صحّح تلاوتي')}</CardTitle>
                {recite.state.status === 'unsupported' ? (
                    <Note>{t('المتصفح اللي فاتح بيه التطبيق مش بيدعم تحويل الكلام لنص، فالتصحيح الآلي مش متاح عليه. استخدم «سجّل صوتك» واسمع نفسك وقارن بالتلاوة.')}</Note>
                ) : (
                    <Note>{t('اضغط «صحّح تلاوتي» واقرأ الآية بصوت واضح. الصوت بيتبعت لخدمة التعرف على الكلام في المتصفح، والمقارنة على اللي اتعرّف عليه مش على نطقك.')}</Note>
                )}
                {recite.state.status === 'denied' ? (
                    <Note>{t('المتصفح مش سامح بالميكروفون، فمش هقدر أسمعك. اسمح بالميكروفون من إعدادات المتصفح، أو استخدم «سجّل صوتك» واسمع نفسك.')}</Note>
                ) : null}
                {recite.state.status === 'failed' ? <Note>{recite.state.message}</Note> : null}
                {recite.state.status === 'empty' ? <Note>{t('مسمعتش حاجة. قرّب الميكروفون واقرأ بصوت أعلى، وجرّب تاني.')}</Note> : null}
                {hearing ? (
                    <p className="deen-listening">
                        بيسمعك… {recite.state.status === 'listening' ? recite.state.interim || 'اقرأ الآية' : ''}
                    </p>
                ) : null}
                {recite.state.status === 'result' ? (
                    <>
                        <p className="deen-ayah-text deen-marked">
                            {recite.state.result.marks.map((word, index) => (
                                <span key={`${word.text}-${index}`} className={`deen-word is-${word.state}`}>
                                    {word.text}{' '}
                                </span>
                            ))}
                        </p>
                        <p className="deen-score">
                            {ar(recite.state.result.correct)} من {ar(recite.state.result.total)} كلمة صح · {ar(recite.state.result.score)}٪
                            {recite.state.result.wrong ? ` · ${ar(recite.state.result.wrong)} غلط` : ''}
                            {recite.state.result.missed ? ` · ${ar(recite.state.result.missed)} ناقص` : ''}
                        </p>
                        {recite.state.result.extra.length ? (
                            <Note>{t('وزوّدت كلمات مش من الآية:')} {recite.state.result.extra.join(' ')}</Note>
                        ) : null}
                        <Note>{t('ده بيقارن الكلمات اللي اتقالت بالآية، مش التجويد ولا المخارج، والتحويل من الكلام لنص ممكن يغلط لوحده.')}</Note>
                    </>
                ) : null}
                <div className="deen-row-actions">
                    {hearing ? (
                        <button type="button" className="deen-button" onClick={recite.stop}>
                            أوقف واعرض النتيجة
                        </button>
                    ) : (
                        <button type="button" className="deen-button" onClick={recite.start} disabled={recite.state.status === 'unsupported'}>
                            {recite.state.status === 'result' || recite.state.status === 'empty' ? 'صحّح تاني' : 'صحّح تلاوتي'}
                        </button>
                    )}
                </div>
            </Card>
            <Card>
                <div className="deen-row-actions deen-between">
                    <button type="button" className="deen-button is-quiet" onClick={() => go(-1)}>
                        الآية السابقة
                    </button>
                    <button type="button" className="deen-button is-quiet" onClick={() => go(1)}>
                        الآية التالية
                    </button>
                </div>
            </Card>
        </>
    );
}
