import React, { useEffect, useMemo, useRef } from 'react';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { compassLabel, qiblaBearing, qiblaDistance, signedAngle } from '../lib/qibla';
import { declination } from '../lib/geomag';
import { screenAngle, useCompass, wrap360 } from '../lib/heading';
import { readGeoEnv } from '../lib/location';
import { deviceTimeZone, useSettings } from '../lib/settings';
import { geoMessage, openInBrowserHref, useLocate } from '../lib/location';

const ALIGNED_WITHIN = 3;

function pillText(status: string, source: string | null, calibrated: boolean) {
    if (status === 'idle') return 'شغّل البوصلة';
    if (status === 'asking') return 'بشغّل البوصلة…';
    if (status === 'denied') return 'إذن الحركة مقفول — اضغط للمحاولة تاني';
    if (status === 'on') return calibrated || source === 'calibrated' ? 'بوصلة معايرة يدويًا' : 'بوصلة حية مفعلة';
    if (status === 'relative') return 'الحساس شغال، بس مش بيقول الشمال — عايرها تحت';
    return 'مفيش قراية من الحساسات — شوف التشخيص تحت';
}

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

    // what this browser is, in plain words, so the advice matches the thing in his hand
    const browser = (() => {
        const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
        if (/SamsungBrowser/.test(ua)) return 'سامسونج إنترنت';
        if (/FBAN|FBAV|FB_IAB/.test(ua)) return 'فيسبوك';
        if (/Instagram/.test(ua)) return 'انستجرام';
        if (/; wv\)/.test(ua)) return 'تطبيق تاني';
        if (/EdgA|EdgiOS/.test(ua)) return 'إيدج';
        if (/Firefox|FxiOS/.test(ua)) return 'فايرفوكس';
        if (/CriOS|Chrome/.test(ua)) return 'كروم';
        return 'المتصفح ده';
    })();
    const inApp = readGeoEnv().webview;

    const magneticText = `${ar(Math.abs(magnetic).toFixed(1))}° ${magnetic >= 0 ? 'شرق' : 'غرب'}`;
    const northText =
        compass.source === 'ios'
            ? 'والقراية جاية من نظام الآيفون نفسه محسوبة على الشمال الحقيقي.'
            : compass.source === 'calibrated'
              ? 'والبوصلة دي معايرة يدويًا على الشمال، فهي مظبوطة طول ما الموبايل في نفس مكانه.'
              : compass.source === 'absolute' || compass.source === 'sensor'
              ? `والبوصلة بتقيس الشمال المغناطيسي، والتطبيق بيحوّله للشمال الحقيقي بفرق ${magneticText} في مكانك.`
              : `الفرق بين الشمال المغناطيسي والحقيقي في مكانك ${magneticText}، والتطبيق بيصححه لما البوصلة تشتغل.`;

    return (
        <Card className={`deen-qibla ${aligned ? 'is-aligned' : ''}`}>
            <CardTitle hint={settings.label}>اتجاه القبلة</CardTitle>

            <p className="deen-qibla-lead">امسك الموبايل نايم في إيدك، ولف بنفسك لحد ما المؤشر يوصل للكعبة. هتحس بهزة لما تبقى متجه للقبلة.</p>

            <button type="button" className={`deen-compass-pill is-${compass.status}`} onClick={() => compass.start(true)} disabled={compass.status === 'on'}>
                <span className="deen-pill-dot" aria-hidden="true" />
                {pillText(compass.status, compass.source, compass.calibrated)}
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

            {compass.status === 'unavailable' || compass.status === 'denied' || compass.status === 'idle' ? (
                <div className="deen-calibrate">
                    <p className="deen-calibrate-title">إزاي تشغّل البوصلة</p>
                    <ol className="deen-calibrate-steps">
                        <li>دوس «شغّل البوصلة» فوق، ولو ظهر طلب إذن الحركة اقبل.</li>
                        <li>
                            {inApp
                                ? `انت فاتح الصفحة جوه ${browser}، والتطبيقات دي بتمنع الحساسات غالبًا. افتح نفس الرابط في كروم.`
                                : browser === 'كروم'
                                  ? 'لو مفيش أي طلب ظهر خالص: اتأكد إن كروم محدَّث، وقفل التطبيق وافتحه تاني.'
                                  : `لو مفيش أي طلب ظهر، أو البوصلة مش شغالة في ${browser}: افتح نفس الرابط في كروم.`}
                        </li>
                        <li>ولو لسه: قفل الرابط وافتحه من جديد، وبعدين دوس «شغّل البوصلة».</li>
                    </ol>
                    <p className="deen-calibrate-text">وفي كل الحالات القبلة عندك على {ar(Math.round(bearing))}° من الشمال، والمسافة {ar(distance)} كم — تقدر تستخدمها ببوصلة عادية أو خريطة.</p>
                    <div className="deen-row-actions">
                        <button type="button" className="deen-button" onClick={() => compass.start(true)}>
                            شغّل البوصلة
                        </button>
                        <a className="deen-button is-quiet" href={openInBrowserHref(env)}>
                            افتح في المتصفح
                        </a>
                    </div>
                </div>
            ) : null}

            {compass.status === 'relative' || compass.calibrated ? (
                <div className="deen-calibrate">
                    <p className="deen-calibrate-title">معايرة الشمال</p>
                    <p className="deen-calibrate-text">
                        المتصفح بيديك دوران الموبايل بس، مش اتجاه الشمال. لف الموبايل لحد ما أعلاه يبقى ناحية الشمال (استخدم خريطة أو الشمس وقت الظهر)، وبعدين دوس الزرار.
                    </p>
                    <div className="deen-row-actions">
                        <button type="button" className="deen-button" onClick={compass.calibrate}>
                            اعتبرها الشمال دلوقتي
                        </button>
                        {compass.calibrated ? (
                            <button type="button" className="deen-button is-quiet" onClick={compass.clearCalibration}>
                                إلغاء المعايرة
                            </button>
                        ) : null}
                    </div>
                </div>
            ) : null}

            <details className="deen-diag">
                <summary>حالة الحساسات — صوّر الشاشة دي لو البوصلة مش شغالة</summary>
                <ul>
                    <li>الحالة: {compass.status}{compass.source ? ` · المصدر: ${compass.source}` : ''}</li>
                    <li>قرايات مطلقة (absolute): {compass.diagnostics.absoluteEvents}</li>
                    <li>قرايات عادية (نسبية): {compass.diagnostics.plainEvents}</li>
                    <li>
                        alpha / beta / gamma: {compass.diagnostics.alpha ?? '—'} / {compass.diagnostics.beta ?? '—'} / {compass.diagnostics.gamma ?? '—'}
                    </li>
                    <li>حساس الاتجاه المطلق (AbsoluteOrientationSensor): {compass.diagnostics.hasAbsoluteSensor ? 'موجود' : 'مش موجود'}</li>
                    <li>إذن الحركة: {compass.diagnostics.permission}</li>
                    {compass.diagnostics.error ? <li>خطأ: {compass.diagnostics.error}</li> : null}
                </ul>
                <button
                    type="button"
                    className="deen-button is-quiet"
                    onClick={() => {
                        const text = [
                            `status=${compass.status}`,
                            `source=${compass.source ?? 'none'}`,
                            `absoluteEvents=${compass.diagnostics.absoluteEvents}`,
                            `plainEvents=${compass.diagnostics.plainEvents}`,
                            `alpha=${compass.diagnostics.alpha}`,
                            `beta=${compass.diagnostics.beta}`,
                            `gamma=${compass.diagnostics.gamma}`,
                            `absoluteFlag=${String(compass.diagnostics.absoluteFlag)}`,
                            `AbsoluteOrientationSensor=${compass.diagnostics.hasAbsoluteSensor}`,
                            `permission=${compass.diagnostics.permission}`,
                            `ua=${navigator.userAgent}`,
                        ].join('\n');
                        try {
                            void navigator.clipboard?.writeText(text);
                        } catch {
                            /* clipboard blocked: the list above is already on screen */
                        }
                    }}
                >
                    انسخ التشخيص
                </button>
            </details>

            <Note>
                الاتجاه بيتحسب على الجهاز من إحداثيات موقعك، من غير نت. {northText}
                {compass.status === 'on' ? ' ولو المؤشر بيرعش، حرّك الموبايل على شكل ٨ تانيين.' : ''}
            </Note>
        </Card>
    );
}
