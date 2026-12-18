import React from 'react';
import { t } from '../lib/i18n';
import { useSettings, deviceTimeZone } from '../lib/settings';

type Props = { onDone: () => void };

/** First open only: a greeting, then the two permissions the app can use, each with a plain
 *  "not now". Nothing here is required: skipping both leaves every screen working, the times
 *  just come from the chosen city instead of the device. */
export default function Onboarding({ onDone }: Props) {
    const { update } = useSettings();
    const [step, setStep] = React.useState(0);
    const [where, setWhere] = React.useState<'idle' | 'asking' | 'ok' | 'no'>('idle');
    const [alerts, setAlerts] = React.useState<'idle' | 'asking' | 'ok' | 'no'>('idle');

    const askWhere = () => {
        setWhere('asking');
        if (!('geolocation' in navigator)) {
            setWhere('no');
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (fix) => {
                update({
                    cityId: 'current',
                    lat: fix.coords.latitude,
                    lon: fix.coords.longitude,
                    label: t('موقعي الحالي'),
                    tz: deviceTimeZone(),
                });
                setWhere('ok');
            },
            () => setWhere('no'),
            { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
        );
    };

    const askAlerts = () => {
        setAlerts('asking');
        if (!('Notification' in window)) {
            setAlerts('no');
            return;
        }
        const done = (result: string) => setAlerts(result === 'granted' ? 'ok' : 'no');
        try {
            const answer = Notification.requestPermission();
            if (answer && typeof answer.then === 'function') {
                void answer.then(done).catch(() => setAlerts('no'));
            } else {
                done(Notification.permission);
            }
        } catch {
            setAlerts('no');
        }
    };

    const finish = () => {
        try {
            window.localStorage.setItem('deen.onboarded.v1', 'true');
        } catch {
            /* private mode: the greeting shows again next time, nothing breaks */
        }
        onDone();
    };

    if (step === 0) {
        return (
            <div className="deen-welcome" dir="rtl">
                <div className="deen-welcome-mark" aria-hidden="true">
                    <svg viewBox="0 0 100 100" width="64" height="64" focusable="false">
                        <path
                            d="M29 79 L29 53 C29 39 39 30 50 22 C61 30 71 39 71 53 L71 79 Z"
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity="0.7"
                            strokeWidth="4.2"
                            strokeLinejoin="round"
                        />
                        <path d="M38 51 C43 47 48 47 53 51" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                        <path d="M38 63 C44 58 50 58 56 63" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
                    </svg>
                </div>
                <p className="deen-welcome-name">نسائم</p>
                <p className="deen-welcome-salah">{t('صلّ على النبي')}</p>
                <p className="deen-welcome-salah-2">{t('محمد ﷺ')}</p>
                <p className="deen-welcome-sub">{t('اللهم صلّ وسلّم على نبينا محمد')}</p>
                <button type="button" className="deen-welcome-next" onClick={() => setStep(1)}>
                    {t('التالي')}
                </button>
            </div>
        );
    }

    return (
        <div className="deen-welcome is-perms" dir="rtl">
            <p className="deen-welcome-title">{t('نسائم محتاجة حاجتين بس')}</p>
            <p className="deen-welcome-lead">{t('الاتنين اختياريين، والتطبيق بيفضل شغال لو رفضتهم.')}</p>

            <div className="deen-perm">
                <div>
                    <p className="deen-perm-name">{t('موقعك')}</p>
                    <p className="deen-perm-why">{t('عشان مواعيد الصلاة واتجاه القبلة يتحسبوا لمكانك. لو رفضت، بتختار مدينتك من الإعدادات.')}</p>
                </div>
                {where === 'ok' ? (
                    <span className="deen-perm-state is-ok">{t('تم')}</span>
                ) : where === 'no' ? (
                    <span className="deen-perm-state">{t('من غير الموقع')}</span>
                ) : (
                    <button type="button" className="deen-perm-btn" disabled={where === 'asking'} onClick={askWhere}>
                        {where === 'asking' ? t('بيجيب الموقع') : t('السماح')}
                    </button>
                )}
            </div>

            <div className="deen-perm">
                <div>
                    <p className="deen-perm-name">{t('الإشعارات')}</p>
                    <p className="deen-perm-why">{t('تنبيه بالأذكار وأوقات الصلاة لو حبيت. مش شرط.')}</p>
                </div>
                {alerts === 'ok' ? (
                    <span className="deen-perm-state is-ok">{t('تم')}</span>
                ) : alerts === 'no' ? (
                    <span className="deen-perm-state">{t('من غير إشعارات')}</span>
                ) : (
                    <button type="button" className="deen-perm-btn" disabled={alerts === 'asking'} onClick={askAlerts}>
                        {alerts === 'asking' ? t('بيطلب الإذن') : t('السماح')}
                    </button>
                )}
            </div>

            <button type="button" className="deen-welcome-next" onClick={finish}>
                {t('ابدأ')}
            </button>
            <button type="button" className="deen-welcome-skip" onClick={finish}>
                {t('دخول على طول')}
            </button>
        </div>
    );
}
