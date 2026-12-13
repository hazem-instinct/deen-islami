import React from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Field, Note } from '../components/ui';
import { ar, clockText, durationText } from '../lib/format';
import { qiblaBearing } from '../lib/qibla';
import { FIVE, METHODS, PRAYER_NAMES, PRAYER_ORDER, nextPrayer, prayerHours } from '../lib/prayer';
import { CITIES } from '../data/cities';
import { deviceTimeZone, settingsZone, useSettings } from '../lib/settings';
import { geoMessage, openInBrowserHref, useLocate } from '../lib/location';
import { useNow } from '../lib/useNow';
import { ADHANS, DUA_SRC, adhanById, askNotificationPermission, readPrayerAudio, writePrayerAudio } from '../lib/prayerAudio';

export default function Prayer() {
    const [audio, setAudio] = React.useState(() => readPrayerAudio());
    const saveAudio = (next: typeof audio) => {
        setAudio(next);
        writePrayerAudio(next);
    };
    const updateAudio = saveAudio;
    const testAudio = async (volume: number) => {
        const element = new Audio(adhanById(audio.muezzin).url);
        element.volume = volume;
        try {
            await element.play();
        } catch {
            return;
        }
        window.setTimeout(() => element.pause(), 8000);
        void DUA_SRC;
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
            ? 'بحاول تاني…'
            : 'جارٍ تحديد موقعك…'
        : geo.status === 'idle'
          ? 'استخدم موقعي الحالي'
          : geo.status === 'ok'
            ? 'حدّد موقعي'
            : 'حاول تاني';

    return (
        <>
            <Card>
                <CardTitle hint={settings.cityId === 'current' ? 'بتوقيت جهازك' : 'بتوقيت المدينة'}>{settings.label}</CardTitle>
                <div className="deen-next-row deen-inline">
                    <p className="deen-next-name deen-md">{PRAYER_NAMES[next.key]}</p>
                    <p className="deen-next-time deen-md">{clockText(times[next.key])}</p>
                </div>
                <p className="deen-next-count">بعد {durationText(next.at.getTime() - now.getTime())}</p>
                <ul className="deen-times">
                    {PRAYER_ORDER.map((key) => (
                        <li key={key} className={key === next.key ? 'is-next' : ''}>
                            <span className="deen-time-name">{PRAYER_NAMES[key]}</span>
                            <span className="deen-time-value">{clockText(times[key])}</span>
                        </li>
                    ))}
                </ul>
            </Card>

            <Card>
                <CardTitle>الموقع</CardTitle>
                <Field label="المدينة" hint="المواعيد تُحسب على إحداثيات المدينة وتظهر بتوقيتها المحلي.">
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
                            افتح في المتصفح
                        </a>
                    </div>
                ) : null}
            </Card>

            <Card>
                <CardTitle>طريقة الحساب</CardTitle>
                <Field label="الهيئة">
                    <select value={settings.method} onChange={(event) => update({ method: event.target.value })}>
                        {METHODS.map((method) => (
                            <option key={method.id} value={method.id}>
                                {method.label}
                            </option>
                        ))}
                    </select>
                </Field>
                <Field label="وقت العصر">
                    <select value={String(settings.asr)} onChange={(event) => update({ asr: Number(event.target.value) })}>
                        <option value="1">الشافعي: ظل المثل</option>
                        <option value="2">الحنفي: ظل المثلين</option>
                    </select>
                </Field>
                <Note>الحساب فلكي على جهازك بدون إنترنت، والفارق عن مسجدك قد يكون دقيقة أو دقيقتين.</Note>
            </Card>

            <Card>
                <CardTitle hint="لكل صلاة">صوت الصلاة</CardTitle>
                <div className="deen-muezzin" role="group" aria-label="اختيار المؤذن">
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
                    <span>الصوت</span>
                    <input
                        className="deen-audio-volume"
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={Math.round(audio.volume * 100)}
                        onChange={(event) => updateAudio({ ...audio, volume: Number(event.target.value) / 100 })}
                        aria-label="مستوى الصوت"
                    />
                    <span className="deen-audio-pct">{`${ar(Math.round(audio.volume * 100))}%`}</span>
                </div>
                <div className="deen-audio-table" role="group" aria-label="أصوات الصلوات">
                    <span className="deen-audio-col" />
                    <span className="deen-audio-col">تذكير</span>
                    <span className="deen-audio-col">أذان</span>
                    <span className="deen-audio-col">دعاء</span>
                    {FIVE.map((key) => (
                        <React.Fragment key={key}>
                            <span className="deen-audio-name">{PRAYER_NAMES[key]}</span>
                            {(['remind', 'adhan', 'dua'] as const).map((kind) => (
                                <button
                                    key={kind}
                                    type="button"
                                    className={`deen-audio-toggle${audio[kind][key] ? ' is-on' : ''}`}
                                    aria-pressed={Boolean(audio[kind][key])}
                                    aria-label={`${kind === 'remind' ? 'تذكير' : kind === 'adhan' ? 'أذان' : 'دعاء'} ${PRAYER_NAMES[key]}`}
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
                        تفعيل الإشعارات
                    </button>
                    <button type="button" className="deen-audio-btn is-quiet" onClick={() => void testAudio(audio.volume)}>
                        تجربة الصوت
                    </button>
                </div>
                <Note>
                    التذكير قبل الأذان بربع ساعة بصوت الجهاز العربي، والأذان ثم دعاء الشيخ الشعراوي بعد الأذان. الصوت يشتغل والتطبيق مفتوح أو في
                    الخلفية؛ ولو التطبيق مقفول مش هيشتغل، وبيجي إشعار لو الإشعارات مفعّلة.
                </Note>
            </Card>

            <Link to="/qibla" className="deen-tool deen-tool-wide">
                <span className="deen-tool-name">اتجاه القبلة</span>
                <span className="deen-tool-value">{ar(Math.round(qiblaBearing(settings.lat, settings.lon)))}° من الشمال</span>
            </Link>
        </>
    );
}
