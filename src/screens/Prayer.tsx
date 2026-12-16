import React from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Field, Note } from '../components/ui';
import { ar, clockText, durationText } from '../lib/format';
import { qiblaBearing } from '../lib/qibla';
import { FIVE, METHODS, PRAYER_NAMES, PRAYER_ORDER, nextPrayer, prayerHours } from '../lib/prayer';
import { CITIES } from '../data/cities';
import { deviceTimeZone, settingsZone, useSettings } from '../lib/settings';
import { geoMessage, openInBrowserHref, useLocate } from '../lib/location';
import { t, t2 } from '../lib/i18n';
import { useNow } from '../lib/useNow';
import { ADHANS, adhanById, askNotificationPermission, readPrayerAudio, useAudioPreview, writePrayerAudio } from '../lib/prayerAudio';
import { exportBackup, importBackup, takeImportResult } from '../lib/backup';

export default function Prayer() {
    const backupInput = React.useRef<HTMLInputElement | null>(null);
    const [backupMessage, setBackupMessage] = React.useState<string | null>(() => {
        const done = takeImportResult();
        if (!done) return null;
        return `رجّعت ${ar(done.restored)} حاجة من الملف. الباقي زي ما هو.`;
    });
    const [audio, setAudio] = React.useState(() => readPrayerAudio());
    const saveAudio = (next: typeof audio) => {
        setAudio(next);
        writePrayerAudio(next);
    };
    const updateAudio = saveAudio;
    const preview = useAudioPreview();
    const testAudio = (volume: number) => {
        preview.toggle(adhanById(audio.muezzin).url, volume);
    };
    const now = useNow();
    const { settings, update } = useSettings();
    const tz = settingsZone(settings);
    const times = prayerHours(now, settings, settings.method, settings.asr, tz);
    const next = nextPrayer(now, settings, settings.method, settings.asr, tz);
    const { state: geo, locate, env } = useLocate((fix) => {
        update({
            lat: fix.lat,
            lon: fix.lon,
            label: 'موقعي الحالي',
            cityId: 'current',
            tz: deviceTimeZone(),
        });
    });
    const asking = geo.status === 'asking' || geo.status === 'slow' || geo.status === 'retrying';
    const message = geoMessage(geo, env);
    const locateLabel = asking
        ? geo.status === 'retrying'
            ? t('بحاول تاني…')
            : 'جارٍ تحديد موقعك…'
        : geo.status === 'idle'
          ? t('استخدم موقعي الحالي')
          : geo.status === 'ok'
            ? t('حدّد موقعي')
            : t('حاول تاني');

    return (
        <>
            <Card>
                <CardTitle>{t('الإعدادات')}</CardTitle>
                <Field label={t('اللغة')}>
                    <select value={settings.lang} onChange={(event) => update({ lang: event.target.value === 'en' ? 'en' : 'ar' })}>
                        <option value="ar">{t('العربية')}</option>
                        <option value="en">English</option>
                    </select>
                </Field>
                <Field label={t('المظهر')}>
                    <select value={settings.theme} onChange={(event) => update({ theme: event.target.value === 'dark' ? 'dark' : 'light' })}>
                        <option value="light">{t('فاتح')}</option>
                        <option value="dark">{t('غامق')}</option>
                    </select>
                </Field>
                <Note>{t('النصوص الدينية زي القرآن والتفسير والأذكار والأدعية بتفضل عربي في اللغتين.')}</Note>
            </Card>

            <Card>
                <CardTitle>{t('نسخة احتياطية')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('الخاتمة والعلامة والتسبيح والإعدادات كلها متخزنة على تليفونك، مش على سيرفر. نزّل نسخة في ملف، وارجعها على أي تليفون تاني.')}
                </p>
                <div className="deen-backup-actions">
                    <button
                        type="button"
                        className="deen-button"
                        onClick={() => {
                            const out = exportBackup();
                            setBackupMessage(`نزّلت ملف اسمه ${out.name} وفيه ${ar(out.count)} حاجة. احفظه في مكان تلاقيه.`);
                        }}
                    >
                        {t('نزّل نسخة')}
                    </button>
                    <button type="button" className="deen-button is-quiet" onClick={() => backupInput.current?.click()}>
                        {t('استرجع من ملف')}
                    </button>
                </div>
                <input
                    ref={backupInput}
                    type="file"
                    accept="application/json,.json"
                    hidden
                    onChange={async (event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        if (!file) return;
                        const result = await importBackup(file);
                        if (result.failed) {
                            setBackupMessage('الملف مش مقروء، وبياناتك زي ما هي. جرّب ملف تاني.');
                            return;
                        }
                        if (!result.restored) {
                            setBackupMessage('الملف مفيهوش حاجة التطبيق يعرفها، وبياناتك زي ما هي.');
                            return;
                        }
                        setBackupMessage('برجّع البيانات دلوقتي…');
                    }}
                />
                <div aria-live="polite">{backupMessage ? <Note>{backupMessage}</Note> : null}</div>
                <Note>{t('الصوت اللي نزّلته مش جوه الملف. تقدر تنزّله تاني من شاشة الاستماع.')}</Note>
            </Card>

            <Card>
                <CardTitle hint={settings.cityId === 'current' ? t('بتوقيت جهازك') : t('بتوقيت المدينة')}>{settings.label}</CardTitle>
                <div className="deen-next-row deen-inline">
                    <p className="deen-next-name deen-md">{t(PRAYER_NAMES[next.key])}</p>
                    <p className="deen-next-time deen-md">{clockText(times[next.key])}</p>
                </div>
                <p className="deen-next-count">{t2('بعد', 'in')} {durationText(next.at.getTime() - now.getTime())}</p>
                <ul className="deen-times">
                    {PRAYER_ORDER.map((key) => (
                        <li key={key} className={key === next.key ? 'is-next' : ''}>
                            <span className="deen-time-name">{t(PRAYER_NAMES[key])}</span>
                            <span className="deen-time-value">{clockText(times[key])}</span>
                        </li>
                    ))}
                </ul>
            </Card>

            <Card>
                <CardTitle>{t('الموقع')}</CardTitle>
                <Field label={t('المدينة')} hint={t('المواعيد تُحسب على إحداثيات المدينة وتظهر بتوقيتها المحلي.')}>
                    <select
                        value={settings.cityId}
                        onChange={(event) => {
                            const city = CITIES.find((item) => item.id === event.target.value);
                            if (city) update({ cityId: city.id, lat: city.lat, lon: city.lon, label: city.name, tz: city.tz });
                        }}
                    >
                        {settings.cityId === 'current' ? <option value="current">{settings.label}</option> : null}
                        {CITIES.map((city) => (
                            <option key={city.id} value={city.id}>
                                {city.name}
                            </option>
                        ))}
                    </select>
                </Field>
                <button type="button" className="deen-button is-quiet" onClick={locate} disabled={asking}>
                    {locateLabel}
                </button>
                <div aria-live="polite">{message ? <Note>{message.text}</Note> : null}</div>
                {message && message.browser ? (
                    <div className="deen-loc-actions">
                        <a className="deen-loc-link" href={openInBrowserHref(env)}>
                            {t('افتح في المتصفح')}
                        </a>
                    </div>
                ) : null}
            </Card>

            <Card>
                <CardTitle>{t('طريقة الحساب')}</CardTitle>
                <Field label={t('الهيئة')}>
                    <select value={settings.method} onChange={(event) => update({ method: event.target.value })}>
                        {METHODS.map((method) => (
                            <option key={method.id} value={method.id}>
                                {method.label}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label={t('وقت العصر')}>
                    <select value={String(settings.asr)} onChange={(event) => update({ asr: Number(event.target.value) })}>
                        <option value="1">{t('الشافعي: ظل المثل')}</option>
                        <option value="2">{t('الحنفي: ظل المثلين')}</option>
                    </select>
                </Field>
                <Note>{t('الحساب فلكي على جهازك بدون إنترنت، والفارق عن مسجدك قد يكون دقيقة أو دقيقتين.')}</Note>
            </Card>

            <Card>
                <CardTitle hint={t('لكل صلاة')}>{t('صوت الصلاة')}</CardTitle>
                <div className="deen-muezzin" role="group" aria-label={t('اختيار المؤذن')}>
                    {ADHANS.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`deen-muezzin-item${audio.muezzin === item.id ? ' is-current' : ''}`}
                            aria-pressed={audio.muezzin === item.id}
                            onClick={() => updateAudio({ ...audio, muezzin: item.id })}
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
                        onChange={(event) => updateAudio({ ...audio, volume: Number(event.target.value) / 100 })}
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
                                    onClick={() => updateAudio({ ...audio, [kind]: { ...audio[kind], [key]: !audio[kind][key] } })}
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
                    <button type="button" className={`deen-audio-btn is-quiet${preview.playing ? ' is-playing' : ''}`} onClick={() => testAudio(audio.volume)}>
                        {preview.playing ? t('إيقاف') : t('تجربة الصوت')}
                    </button>
                </div>
                <Note>
                    {t('التذكير قبل الأذان بربع ساعة بصوت الجهاز العربي، والأذان ثم دعاء الشيخ الشعراوي بعد الأذان. الصوت يشتغل والتطبيق مفتوح أو في الخلفية؛ ولو التطبيق مقفول مش هيشتغل، وبيجي إشعار لو الإشعارات مفعّلة.')}
                </Note>
            </Card>

            <Link to="/qibla" className="deen-tool deen-tool-wide">
                <span className="deen-tool-name">{t('اتجاه القبلة')}</span>
                <span className="deen-tool-value">{ar(Math.round(qiblaBearing(settings.lat, settings.lon)))}° {t2('من الشمال', 'from north')}</span>
            </Link>
        </>
    );
}
