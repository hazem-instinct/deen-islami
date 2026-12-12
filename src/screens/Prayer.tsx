import React, { useState } from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Field, Note } from '../components/ui';
import { ar, clockText, durationText } from '../lib/format';
import { qiblaBearing } from '../lib/qibla';
import { METHODS, PRAYER_NAMES, PRAYER_ORDER, nextPrayer, prayerHours } from '../lib/prayer';
import { CITIES } from '../data/cities';
import { deviceTimeZone, settingsZone, useSettings } from '../lib/settings';
import { useNow } from '../lib/useNow';

export default function Prayer() {
    const now = useNow();
    const { settings, update } = useSettings();
    const [geo, setGeo] = useState<'idle' | 'asking' | 'ok' | 'denied'>('idle');
    const tz = settingsZone(settings);
    const times = prayerHours(now, settings, settings.method, settings.asr, tz);
    const next = nextPrayer(now, settings, settings.method, settings.asr, tz);

    const locate = () => {
        if (!navigator.geolocation) {
            setGeo('denied');
            return;
        }
        setGeo('asking');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                update({
                    lat: position.coords.latitude,
                    lon: position.coords.longitude,
                    label: 'موقعي الحالي',
                    cityId: 'current',
                    tz: deviceTimeZone(),
                });
                setGeo('ok');
            },
            () => setGeo('denied'),
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
        );
    };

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
                <button type="button" className="deen-button is-quiet" onClick={locate} disabled={geo === 'asking'}>
                    {geo === 'asking' ? 'جارٍ تحديد موقعك…' : 'استخدم موقعي الحالي'}
                </button>
                {geo === 'ok' ? <Note>تم تحديد موقعك، وتم تحديث المواعيد.</Note> : null}
                {geo === 'denied' ? <Note>المتصفح لم يسمح بالوصول للموقع. اختر مدينتك من القائمة لتُحسب المواعيد عليها.</Note> : null}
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

            <Link to="/qibla" className="deen-tool deen-tool-wide">
                <span className="deen-tool-name">اتجاه القبلة</span>
                <span className="deen-tool-value">{ar(Math.round(qiblaBearing(settings.lat, settings.lon)))}° من الشمال</span>
            </Link>
        </>
    );
}
