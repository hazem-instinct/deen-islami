import React, { useEffect, useMemo, useRef } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { compassLabel, qiblaBearing, qiblaDistance, signedAngle } from '../lib/qibla';
import { declination } from '../lib/geomag';
import { screenAngle, useCompass, wrap360 } from '../lib/heading';
import { deviceTimeZone, useSettings } from '../lib/settings';
import { geoMessage, openInBrowserHref, useLocate } from '../lib/location';

const ALIGNED_WITHIN = 3;

const PILL: Record<string, string> = {
    idle: 'شغّل البوصلة',
    asking: 'بشغّل البوصلة…',
    on: 'بوصلة حية مفعلة',
    relative: 'الجهاز ده مش بيبعت الشمال — اضغط للمحاولة',
    unavailable: 'البوصلة مش متاحة على الجهاز ده',
    denied: 'إذن الحركة مقفول — اضغط للمحاولة تاني',
};

export default function Qibla() {
    const { settings, update } = useSettings();
    const bearing = qiblaBearing(settings.lat, settings.lon);
    const distance = qiblaDistance(settings.lat, settings.lon);
    // the gap between magnetic and true north where he is standing, worked out on the phone
    const magnetic = useMemo(() => declination(settings.lat, settings.lon, new Date()), [settings.lat, settings.lon]);
    const compass = useCompass(magnetic);

    const { state: geo, locate, env } = useLocate((fix) => {
        update({ lat: fix.lat, lon: fix.lon, label: 'موقعي الحالي', cityId: 'current', tz: deviceTimeZone() });
    });
    const message = geoMessage(geo, env);
    const asking = geo.status === 'asking' || geo.status === 'slow' || geo.status === 'retrying';

    // Android needs no permission, so the compass starts by itself; iPhone only answers the
    // permission request from a real tap, so there the pill is the way in.
    const autoStarted = useRef(false);
    useEffect(() => {
        if (autoStarted.current) return;
        autoStarted.current = true;
        compass.start();
    }, [compass.start]);

    const turn = screenAngle();
    const heading = compass.heading;
    // where the qibla sits on the screen: the rose turns with the phone, the needle is
    // pinned to the qibla's bearing on it
    const needle = heading === null ? bearing : wrap360(bearing - heading + turn);
    const rose = heading === null ? 0 : wrap360(turn - heading);
    const delta = signedAngle(needle);
    const aligned = heading !== null && Math.abs(delta) <= ALIGNED_WITHIN;

    const wasAligned = useRef(false);
    useEffect(() => {
        if (aligned && !wasAligned.current) {
            try {
                (navigator as Navigator & { vibrate?: (pattern: number) => boolean }).vibrate?.(40);
            } catch {
                /* no vibration on this device, the screen still shows it */
            }
        }
        wasAligned.current = aligned;
    }, [aligned]);

    // with no compass the dial is drawn north-up and the Kaaba sits at the qibla's bearing;
    // with one running the Kaaba stays at the top as the target to turn towards
    const kaabaAtTop = heading !== null;
    // the north label rides on the rose (so it is drawn at the top of the rotating group and
    // the rotation carries it), and is kept upright and out of the Kaaba's way
    const showNorth = Math.abs(signedAngle(kaabaAtTop ? rose : bearing)) > 14;

    const turnText =
        heading === null
            ? { big: compassLabel(bearing), sub: `القبلة على ${ar(Math.round(bearing))}° من الشمال. وجّه أعلى الموبايل ناحية الشمال.` }
            : aligned
              ? { big: 'أنت في اتجاه القبلة', sub: 'المؤشر على الكعبة.' }
              : { big: `لف ${ar(Math.round(Math.abs(delta)))}°`, sub: delta > 0 ? 'ناحية اليمين · مع عقارب الساعة' : 'ناحية اليسار · عكس عقارب الساعة' };

    const tiltOff = compass.status === 'on' && compass.tilt !== null && Math.abs(compass.tilt) > 45;

    const magneticText = `${ar(Math.abs(magnetic).toFixed(1))}° ${magnetic >= 0 ? 'شرق' : 'غرب'}`;
    const northText =
        compass.source === 'ios'
            ? 'والقراية جاية من نظام الآيفون نفسه محسوبة على الشمال الحقيقي.'
            : compass.source === 'absolute'
              ? `والبوصلة بتقيس الشمال المغناطيسي، والتطبيق بيحوّله للشمال الحقيقي بفرق ${magneticText} في مكانك.`
              : `الفرق بين الشمال المغناطيسي والحقيقي في مكانك ${magneticText}، والتطبيق بيصححه لما البوصلة تشتغل.`;

    return (
        <Card className={`deen-qibla ${aligned ? 'is-aligned' : ''}`}>
            <CardTitle hint={settings.label}>اتجاه القبلة</CardTitle>

            <p className="deen-qibla-lead">امسك الموبايل نايم في إيدك، ولف بنفسك لحد ما المؤشر يوصل للكعبة. هتحس بهزة لما تبقى متجه للقبلة.</p>

            <button type="button" className={`deen-compass-pill is-${compass.status}`} onClick={() => compass.start(true)} disabled={compass.status === 'on'}>
                <span className="deen-pill-dot" aria-hidden="true" />
                {PILL[compass.status] ?? PILL.idle}
            </button>

            <div className="deen-dial-wrap">
                <svg
                    viewBox="0 0 300 300"
                    className="deen-dial"
                    role="img"
                    aria-label={heading === null ? `القبلة على ${ar(Math.round(bearing))} درجة من الشمال` : `القبلة على ${ar(Math.round(needle))} درجة على شاشة الموبايل`}
                >
                    <circle cx="150" cy="150" r="132" fill="#fbf9f6" stroke="#e7e3df" strokeWidth="2" />
                    {aligned ? <circle cx="150" cy="150" r="132" fill="none" stroke="#2f6b5e" strokeWidth="3" opacity="0.4" /> : null}

                    <g transform={`rotate(${rose} 150 150)`}>
                        {Array.from({ length: 72 }, (_, index) => {
                            const angle = index * 5;
                            const major = angle % 90 === 0;
                            const medium = angle % 30 === 0;
                            const inner = major ? 106 : medium ? 113 : 120;
                            const rad = (angle * Math.PI) / 180;
                            return (
                                <line
                                    key={angle}
                                    x1={150 + Math.sin(rad) * inner}
                                    y1={150 - Math.cos(rad) * inner}
                                    x2={150 + Math.sin(rad) * 128}
                                    y2={150 - Math.cos(rad) * 128}
                                    stroke={major ? '#7d9a92' : medium ? '#b6c7c1' : '#d8e2dd'}
                                    strokeWidth={major ? 2.4 : medium ? 1.7 : 1.1}
                                    strokeLinecap="round"
                                />
                            );
                        })}

                        {kaabaAtTop ? (
                            <g transform={`rotate(${bearing} 150 150)`}>
                                <path d="M150 190 L154.5 146 L145.5 146 Z" fill="#c9d8d3" />
                                <path d="M150 46 L160 132 L150 124 L140 132 Z" fill="#2f6b5e" stroke="#ffffff" strokeWidth="1.5" strokeLinejoin="round" />
                            </g>
                        ) : null}

                        {showNorth ? (
                            <text x="150" y="14" textAnchor="middle" className="deen-dial-north" transform={`rotate(${-rose} 150 10)`}>
                                ش
                            </text>
                        ) : null}
                    </g>

                    {kaabaAtTop ? (
                        <>
                            <circle cx="150" cy="150" r="13" fill="#fbf9f6" stroke="#2f6b5e" strokeWidth="2.5" />
                            <circle cx="150" cy="150" r="3.5" fill="#2f6b5e" />
                            {aligned ? <circle cx="150" cy="30" r="33" fill="#2f6b5e" opacity="0.1" /> : null}
                            <g>
                                <polygon points="122,12 166,12 178,19 134,19" fill="#4d4347" />
                                <polygon points="166,12 178,19 178,49 166,42" fill="#3b3235" />
                                <rect x="122" y="12" width="44" height="30" fill="#251f21" rx="1" />
                                <rect x="122" y="24" width="44" height="5" fill="#c9b27c" />
                                <polygon points="166,24 178,31 178,36 166,29" fill="#b9a06b" />
                                <rect x="142" y="34" width="7" height="8" fill="#c9b27c" opacity="0.85" />
                            </g>
                        </>
                    ) : (
                        <g transform={`translate(${Math.sin((bearing * Math.PI) / 180) * 92} ${120 - Math.cos((bearing * Math.PI) / 180) * 92})`}>
                            <polygon points="122,12 166,12 178,19 134,19" fill="#4d4347" />
                            <polygon points="166,12 178,19 178,49 166,42" fill="#3b3235" />
                            <rect x="122" y="12" width="44" height="30" fill="#251f21" rx="1" />
                            <rect x="122" y="24" width="44" height="5" fill="#c9b27c" />
                            <polygon points="166,24 178,31 178,36 166,29" fill="#b9a06b" />
                            <rect x="142" y="34" width="7" height="8" fill="#c9b27c" opacity="0.85" />
                        </g>
                    )}
                </svg>
            </div>

            <p className="deen-turn">{turnText.big}</p>
            <p className="deen-turn-sub">{turnText.sub}</p>

            <ul className="deen-qibla-facts">
                <li>
                    زاوية القبلة من الشمال: <b>{ar(Math.round(bearing))}°</b>
                </li>
                <li>
                    المسافة إلى الكعبة: <b>{ar(distance)} كم</b>
                </li>
                <li>
                    بناءً على موقعك: <b>{settings.label}</b>
                </li>
            </ul>

            <button type="button" className="deen-button is-quiet" onClick={locate} disabled={asking}>
                {asking ? (geo.status === 'retrying' ? 'بحاول تاني…' : 'جارٍ تحديد موقعك…') : geo.status === 'ok' ? 'حدّث موقعي' : 'حدّث الموقع'}
            </button>
            <div aria-live="polite">{message ? <Note>{message.text}</Note> : null}</div>
            {message && message.browser ? (
                <div className="deen-loc-actions">
                    <a className="deen-loc-link" href={openInBrowserHref(env)}>
                        افتح في المتصفح
                    </a>
                </div>
            ) : null}

            {compass.status === 'on' && compass.accuracy !== null && compass.accuracy > 15 ? (
                <Note>حساس الجهاز بيقول إن قراية البوصلة ممكن تكون بعيدة ±{ar(compass.accuracy)}°، فحرّك الموبايل على شكل ٨ وشوف لو المؤشر اتصحح.</Note>
            ) : null}
            {tiltOff ? <Note>خلي الموبايل نايم في إيدك، كده القراية بتظبط أكتر.</Note> : null}

            <Note>
                الاتجاه بيتحسب على الجهاز من إحداثيات موقعك، من غير نت. {northText}
                {compass.status === 'on' ? ' ولو المؤشر بيرعش، حرّك الموبايل على شكل ٨ تانيين.' : ''}
            </Note>
        </Card>
    );
}
