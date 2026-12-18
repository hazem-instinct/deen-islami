import React from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { CITIES } from '../data/cities';
import { deviceTimeZone, settingsZone, useSettings } from '../lib/settings';
import { APP_VERSION, useAppUpdate } from '../lib/updates';
import { ar } from '../lib/format';
import { exportBackup, importBackup, takeImportResult } from '../lib/backup';
import { muyassarReady } from '../lib/tafsir';
import { t } from '../lib/i18n';

export default function Settings() {
    const { settings, update } = useSettings();
    const app = useAppUpdate();
    const backupInput = React.useRef<HTMLInputElement | null>(null);
    const [backupMessage, setBackupMessage] = React.useState<string | null>(() => {
        const done = takeImportResult();
        if (!done) return null;
        return `رجّعت ${ar(done.restored)} حاجة من الملف. الباقي زي ما هو.`;
    });
    const [muyassar, setMuyassar] = React.useState<boolean | null>(null);
    React.useEffect(() => {
        let alive = true;
        const check = () => void muyassarReady().then((ok) => { if (alive) setMuyassar(ok); });
        check();
        const timer = window.setInterval(check, 5000);
        return () => {
            alive = false;
            window.clearInterval(timer);
        };
    }, []);
    const [where, setWhere] = React.useState<'idle' | 'asking' | 'no'>('idle');
    const [alerts, setAlerts] = React.useState<string>(() => {
        try {
            return 'Notification' in window ? Notification.permission : 'unsupported';
        } catch {
            return 'unsupported';
        }
    });

    const locate = () => {
        setWhere('asking');
        if (!('geolocation' in navigator)) {
            setWhere('no');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (fix) => {
                update({ cityId: 'current', lat: fix.coords.latitude, lon: fix.coords.longitude, label: t('موقعي الحالي'), tz: deviceTimeZone() });
                setWhere('idle');
            },
            () => setWhere('no'),
            { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 },
        );
    };

    const askAlerts = () => {
        try {
            if (!('Notification' in window)) {
                setAlerts('unsupported');
                return;
            }
            const answer = Notification.requestPermission();
            if (answer && typeof answer.then === 'function') {
                void answer.then((value) => setAlerts(value)).catch(() => setAlerts('denied'));
            } else {
                setAlerts(Notification.permission);
            }
        } catch {
            setAlerts('unsupported');
        }
    };

    return (
        <>
            <Card>
                <CardTitle>{t('الشكل')}</CardTitle>
                <div className="deen-choice-row">
                    {(['dark', 'light'] as const).map((theme) => (
                        <button
                            key={theme}
                            type="button"
                            className={settings.theme === theme ? 'deen-choice is-on' : 'deen-choice'}
                            onClick={() => {
                                try {
                                    window.localStorage.setItem('deen.theme.chosen.v1', 'true');
                                } catch {
                                    /* nothing to remember */
                                }
                                update({ theme });
                            }}
                        >
                            {theme === 'dark' ? t('كحلي غامق') : t('فاتح')}
                        </button>
                    ))}
                </div>
                <div className="deen-choice-row">
                    {(['ar', 'en'] as const).map((lang) => (
                        <button
                            key={lang}
                            type="button"
                            className={settings.lang === lang ? 'deen-choice is-on' : 'deen-choice'}
                            onClick={() => update({ lang })}
                        >
                            {lang === 'ar' ? 'العربية' : 'English'}
                        </button>
                    ))}
                </div>
            </Card>

            <Card>
                <CardTitle hint={settings.cityId === 'current' ? t('من الجهاز') : t('من القائمة')}>{t('المكان')}</CardTitle>
                <select
                    className="deen-select"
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
                <button type="button" className="deen-button is-quiet" disabled={where === 'asking'} onClick={locate}>
                    {where === 'asking' ? t('بيجيب الموقع') : t('استخدم موقعي الحالي')}
                </button>
                {where === 'no' ? <Note>{t('مقدرناش نجيب الموقع. اختار مدينتك من القائمة.')}</Note> : null}
                <Note>{`${t('التوقيت')}: ${settingsZone(settings)}`}</Note>
            </Card>

            <Card>
                <CardTitle>{t('الإشعارات')}</CardTitle>
                <p className="deen-qibla-lead">
                    {alerts === 'granted'
                        ? t('الإشعارات مسموحة على الجهاز.')
                        : alerts === 'denied'
                          ? t('الإشعارات مرفوضة من إعدادات المتصفح. تقدر تسمح بيها من هناك.')
                          : alerts === 'unsupported'
                            ? t('المتصفح ده مش بيدعم الإشعارات.')
                            : t('لسه ما طلبتش الإذن.')}
                </p>
                {alerts === 'default' ? (
                    <button type="button" className="deen-button is-quiet" onClick={askAlerts}>
                        {t('اسمح بالإشعارات')}
                    </button>
                ) : null}
            </Card>

            <Card>
                <CardTitle hint={muyassar ? t('محفوظ') : t('مرة واحدة')}>{t('التفسير الميسر')}</CardTitle>
                <p className="deen-qibla-lead">
                    {muyassar
                        ? t('التفسير الميسر كامل (١١٤ سورة، ٦٢٣٦ آية) محفوظ على تليفونك، وتفسير أي آية جوه المصحف بيقرا من غير نت.')
                        : t('التفسير الميسر بينزل مرة واحدة والنت شغال، وبعد كده تفسير أي آية جوه المصحف بيقرا من غير نت.')}
                </p>
                <Note>
                    {muyassar
                        ? t('المصدر: التفسير الميسر · مجمع الملك فهد لطباعة المصحف الشريف · عبر alquran.cloud')
                        : t('سيب التطبيق مفتوح والنت شغال دقيقة، وبيكمل لوحده.')}
                </Note>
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
                <CardTitle hint={APP_VERSION}>{t('عن نسائم')}</CardTitle>
                <p className="deen-qibla-lead">
                    {t('نسائم: المصحف والصلاة والأذكار وكتب العلم، بتشتغل من غير نت بعد أول فتح.')}
                </p>
                <p className="deen-hadith-meta">{t('المواعيد تُحسب على جهازك من إحداثيات موقعك، فطابقها مع مسجدك.')}</p>
                {app.ready ? (
                    <button type="button" className="deen-button" onClick={app.reload}>
                        {t('في تحديث جديد — حدّث')}
                    </button>
                ) : (
                    <Note>{t('إنت على آخر نسخة.')}</Note>
                )}
            </Card>
        </>
    );
}
