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

export default function Prayer() {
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

            <Link to="/qibla" className="deen-tool deen-tool-wide">
                <span className="deen-tool-name">{t('اتجاه القبلة')}</span>
                <span className="deen-tool-value">{ar(Math.round(qiblaBearing(settings.lat, settings.lon)))}° {t2('من الشمال', 'from north')}</span>
            </Link>
        </>
    );
}
