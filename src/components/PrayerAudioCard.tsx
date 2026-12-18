import React from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { FIVE, PRAYER_NAMES } from '../lib/prayer';
import { t } from '../lib/i18n';
import { ADHANS, OFFLINE_ADHAN, adhanById, adhanIsFallback, askNotificationPermission, readPrayerAudio, useAudioPreview, writePrayerAudio } from '../lib/prayerAudio';

/** صوت الصلاة: the muezzin, the volume and the per-prayer switches.
 *  Lives on Home now; the choices are the same stored ones the alerts use. */
export default function PrayerAudioCard() {
    const [audio, setAudio] = React.useState(() => readPrayerAudio());
    const [fellBack, setFellBack] = React.useState(false);
    const preview = useAudioPreview();
    const save = (next: typeof audio) => {
        setAudio(next);
        writePrayerAudio(next);
    };

    return (
        <Card>
            <CardTitle hint={t('لكل صلاة')}>{t('صوت الصلاة')}</CardTitle>
            <div className="deen-muezzin" role="group" aria-label={t('اختيار المؤذن')}>
                {ADHANS.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        className={`deen-muezzin-item${audio.muezzin === item.id ? ' is-current' : ''}`}
                        aria-pressed={audio.muezzin === item.id}
                        onClick={() => save({ ...audio, muezzin: item.id })}
                    >
                        <span className="deen-muezzin-name">{item.name}</span>
                        <span className="deen-muezzin-note">{item.note}</span>
                    </button>
                ))}
            </div>
            <div className="deen-audio-head">
                <span>{t('الصوت')}</span>
                <input
                    className="deen-audio-volume"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(audio.volume * 100)}
                    onChange={(event) => save({ ...audio, volume: Number(event.target.value) / 100 })}
                    aria-label={t('مستوى الصوت')}
                />
                <span className="deen-audio-pct">{`${ar(Math.round(audio.volume * 100))}%`}</span>
            </div>
            <div className="deen-audio-table" role="group" aria-label={t('أصوات الصلوات')}>
                <span className="deen-audio-col" />
                <span className="deen-audio-col">{t('تذكير')}</span>
                <span className="deen-audio-col">{t('أذان')}</span>
                <span className="deen-audio-col">{t('دعاء')}</span>
                {FIVE.map((key) => (
                    <React.Fragment key={key}>
                        <span className="deen-audio-name">{PRAYER_NAMES[key]}</span>
                        {(['remind', 'adhan', 'dua'] as const).map((kind) => (
                            <button
                                key={kind}
                                type="button"
                                className={`deen-audio-toggle${audio[kind][key] ? ' is-on' : ''}`}
                                aria-pressed={Boolean(audio[kind][key])}
                                aria-label={`${kind === 'remind' ? t('تذكير') : kind === 'adhan' ? t('أذان') : t('دعاء')} ${t(PRAYER_NAMES[key])}`}
                                onClick={() => save({ ...audio, [kind]: { ...audio[kind], [key]: !audio[kind][key] } })}
                            >
                                {audio[kind][key] ? '✓' : '—'}
                            </button>
                        ))}
                    </React.Fragment>
                ))}
            </div>
            <div className="deen-audio-actions">
                <button type="button" className="deen-audio-btn" onClick={askNotificationPermission}>
                    {t('تفعيل الإشعارات')}
                </button>
                <button
                    type="button"
                    className={`deen-audio-btn is-quiet${preview.playing ? ' is-playing' : ''}`}
                    onClick={() => {
                        preview.toggle(adhanById(audio.muezzin).url, audio.volume, OFFLINE_ADHAN);
                        window.setTimeout(() => setFellBack(adhanIsFallback()), 1200);
                    }}
                >
                    {preview.playing ? t('إيقاف') : t('تجربة الصوت')}
                </button>
            </div>
            {fellBack ? (
                <Note>{t('المؤذن اللي اخترته محتاج نت، فاشتغل الأذان المحفوظ في التطبيق بدلًا منه.')}</Note>
            ) : null}
            <Note>
                {t('التذكير قبل الأذان بربع ساعة بصوت الجهاز العربي، والأذان ثم دعاء الشيخ الشعراوي بعد الأذان. الصوت يشتغل والتطبيق مفتوح أو في الخلفية؛ ولو التطبيق مقفول مش هيشتغل، وبيجي إشعار لو الإشعارات مفعّلة.')}
            </Note>
        </Card>
    );
}
