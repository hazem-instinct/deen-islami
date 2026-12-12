import React, { useEffect, useRef, useState } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { compassLabel, qiblaBearing, qiblaDistance } from '../lib/qibla';
import { useSettings } from '../lib/settings';

type Orientation = DeviceOrientationEvent & { webkitCompassHeading?: number };
type Status = 'idle' | 'waiting' | 'on' | 'unavailable';

export default function Qibla() {
    const { settings } = useSettings();
    const bearing = qiblaBearing(settings.lat, settings.lon);
    const distance = qiblaDistance(settings.lat, settings.lon);
    const [heading, setHeading] = useState<number | null>(null);
    const [status, setStatus] = useState<Status>('idle');
    const timer = useRef<number | null>(null);
    const handler = useRef<((event: Orientation) => void) | null>(null);

    useEffect(
        () => () => {
            if (handler.current) window.removeEventListener('deviceorientation', handler.current as EventListener);
            if (timer.current) window.clearTimeout(timer.current);
        },
        [],
    );

    const listen = () => {
        setStatus('waiting');
        handler.current = (event: Orientation) => {
            const compass = typeof event.webkitCompassHeading === 'number' ? event.webkitCompassHeading : null;
            const alpha = typeof event.alpha === 'number' ? (360 - event.alpha) % 360 : null;
            const value = compass ?? alpha;
            if (value === null) return;
            setHeading(value);
            setStatus('on');
            if (timer.current) window.clearTimeout(timer.current);
        };
        window.addEventListener('deviceorientation', handler.current as EventListener, true);
        timer.current = window.setTimeout(() => {
            setStatus((current) => (current === 'on' ? current : 'unavailable'));
        }, 2500);
    };

    const start = async () => {
        const request = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
        if (typeof request === 'function') {
            try {
                const answer = await request();
                if (answer !== 'granted') {
                    setStatus('unavailable');
                    return;
                }
            } catch {
                setStatus('unavailable');
                return;
            }
        }
        listen();
    };

    const rotation = heading === null ? 0 : -heading;
    const needle = bearing;
    const offset = heading === null ? null : Math.abs(((heading - bearing + 540) % 360) - 180);
    const aligned = offset !== null && offset < 4;
    const markerRad = (bearing * Math.PI) / 180;
    const markerX = 130 + Math.sin(markerRad) * 112;
    const markerY = 130 - Math.cos(markerRad) * 112;

    return (
        <>
            <Card className="deen-qibla">
                <CardTitle hint={settings.label}>اتجاه القبلة</CardTitle>
                <div className="deen-dial-wrap">
                    <svg viewBox="0 0 260 260" className="deen-dial" role="img" aria-label={`القبلة على ${ar(Math.round(bearing))} درجة من الشمال`}>
                        <g transform={`rotate(${rotation} 130 130)`}>
                            <circle cx="130" cy="130" r="112" fill="#fdfefd" stroke="#e0e9e5" strokeWidth="1.5" />
                            {Array.from({ length: 36 }, (_, index) => {
                                const angle = index * 10;
                                const long = index % 9 === 0;
                                const inner = long ? 94 : 103;
                                const rad = (angle * Math.PI) / 180;
                                const x1 = 130 + Math.sin(rad) * inner;
                                const y1 = 130 - Math.cos(rad) * inner;
                                const x2 = 130 + Math.sin(rad) * 110;
                                const y2 = 130 - Math.cos(rad) * 110;
                                return <line key={angle} x1={x1} y1={y1} x2={x2} y2={y2} stroke={long ? '#9fb3ac' : '#dfe7e3'} strokeWidth={long ? 2 : 1} />;
                            })}
                            <path d="M130 6 L140 24 L120 24 Z" fill="#251f21" />
                            <text x="130" y="52" textAnchor="middle" className="deen-dial-cardinal deen-dial-north" transform={`rotate(${-rotation} 130 52)`}>
                                شمال
                            </text>
                            <text x="130" y="218" textAnchor="middle" className="deen-dial-cardinal" transform={`rotate(${-rotation} 130 218)`}>
                                جنوب
                            </text>
                            <text x="214" y="135" textAnchor="middle" className="deen-dial-cardinal" transform={`rotate(${-rotation} 214 135)`}>
                                شرق
                            </text>
                            <text x="46" y="135" textAnchor="middle" className="deen-dial-cardinal" transform={`rotate(${-rotation} 46 135)`}>
                                غرب
                            </text>
                            <g transform={`rotate(${needle} 130 130)`}>
                                <path d="M130 34 L145 122 L130 112 L115 122 Z" fill="#2f6b5e" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
                            </g>
                            <circle cx="130" cy="130" r="6" fill="#251f21" />
                            {aligned ? <circle cx={markerX} cy={markerY} r={15} fill="none" stroke="#2f6b5e" strokeWidth="2.5" /> : null}
                            <circle cx={markerX} cy={markerY} r={8.5} fill="#b8432c" stroke="#ffffff" strokeWidth="2.5" />
                        </g>
                    </svg>
                </div>

                <p className="deen-qibla-legend">
                    <span className="deen-legend-dot" aria-hidden="true" />
                    العلامة الحمراء على الحلقة تحدد اتجاه القبلة
                </p>

                <div className="deen-qibla-facts">
                    <div>
                        <span className="deen-qibla-label">الدرجة</span>
                        <span className="deen-qibla-value">{ar(Math.round(bearing))}°</span>
                    </div>
                    <div>
                        <span className="deen-qibla-label">المسافة</span>
                        <span className="deen-qibla-value">{ar(distance)} كم</span>
                    </div>
                    <div>
                        <span className="deen-qibla-label">الاتجاه</span>
                        <span className="deen-qibla-value">{compassLabel(bearing)}</span>
                    </div>
                </div>

                {status === 'on' ? (
                    <Note>
                        {aligned
                            ? 'أنت في اتجاه القبلة الآن. العلامة الحمراء على الحلقة في اتجاه القبلة، والسهم عليها.'
                            : 'البوصلة تعمل. لفّ بجسمك حتى يقع السهم على العلامة الحمراء في الحلقة.'}
                    </Note>
                ) : null}
                {status === 'waiting' ? <Note>جارٍ تشغيل البوصلة…</Note> : null}
                {status === 'unavailable' ? (
                    <Note>
                        البوصلة غير متاحة على هذا الجهاز أو رفض المتصفح الإذن. وجّه أعلى الشاشة ناحية الشمال، والقبلة على {ar(Math.round(bearing))}° من الشمال في اتجاه عقارب
                        الساعة.
                    </Note>
                ) : null}
                {status === 'idle' ? (
                    <>
                        <button type="button" className="deen-button" onClick={start}>
                            تشغيل البوصلة
                        </button>
                        <Note>إن لم تكن البوصلة متاحة، وجّه أعلى الشاشة ناحية الشمال، والقبلة على {ar(Math.round(bearing))}° من الشمال في اتجاه عقارب الساعة.</Note>
                    </>
                ) : null}
            </Card>
        </>
    );
}
