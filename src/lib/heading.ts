// The compass: which way the top of the phone is pointing, in degrees clockwise from
// true north.
//
// A phone can hand a web page a heading in four different ways, and which one a browser
// gives is not something the page can know in advance. So this asks for all of them at
// once and uses the first that answers, in order of how much it can be trusted:
//
//   1. `deviceorientationabsolute` — alpha measured from magnetic north (Chrome on
//      Android where it works, Firefox).
//   2. `deviceorientation` with `absolute: true` — the same reading, older shape.
//   3. `AbsoluteOrientationSensor` — the generic sensor API, a second independent path to
//      the same fused orientation, for a browser that never fires the events above.
//   4. `webkitCompassHeading` — iPhone/Safari, which the system already derives.
//
// If the only thing arriving is a plain `deviceorientation` (alpha relative to wherever
// the phone happened to start), that is not a compass — but it is still a rotation sensor,
// so the screen offers a one-time calibration: point the top of the phone north, tap, and
// the offset is applied. That state is labelled as calibrated by hand, because it is.
//
// Nothing here touches the network, and nothing here draws an arrow from a reading it
// cannot name.
import { useCallback, useEffect, useRef, useState } from 'react';

type Orientation = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };

export type CompassStatus = 'idle' | 'asking' | 'on' | 'relative' | 'unavailable' | 'denied';

/** Where the heading came from, which is what the screen has to tell him. */
export type HeadingSource = 'ios' | 'absolute' | 'sensor' | 'calibrated' | null;

export type Diagnostics = {
    absoluteEvents: number;
    plainEvents: number;
    alpha: number | null;
    beta: number | null;
    gamma: number | null;
    absoluteFlag: boolean | null;
    hasAbsoluteSensor: boolean;
    sensorReading: boolean;
    permission: string;
    error: string | null;
};

export type Compass = {
    status: CompassStatus;
    /** True-north heading of the top edge of the phone, degrees clockwise, or null. */
    heading: number | null;
    accuracy: number | null;
    tilt: number | null;
    source: HeadingSource;
    /** Set when the heading comes from the hand-calibrated relative sensor. */
    calibrated: boolean;
    calibrate: () => void;
    clearCalibration: () => void;
    diagnostics: Diagnostics;
    start: (fromTap?: boolean) => void;
};

export const wrap360 = (value: number) => ((value % 360) + 360) % 360;

/** How far the screen is turned from the phone's natural orientation (0 in portrait). */
export function screenAngle() {
    const angle = (typeof screen !== 'undefined' && screen.orientation ? screen.orientation.angle : (window as unknown as { orientation?: number }).orientation) ?? 0;
    return typeof angle === 'number' ? wrap360(angle) : 0;
}

/** How much of each new reading to take: low enough to settle the needle, high enough to follow a turn. */
const SMOOTHING = 0.25;

const EMPTY: Diagnostics = {
    absoluteEvents: 0,
    plainEvents: 0,
    alpha: null,
    beta: null,
    gamma: null,
    absoluteFlag: null,
    hasAbsoluteSensor: false,
    sensorReading: false,
    permission: 'unknown',
    error: null,
};

type AbsoluteSensor = { quaternion: number[] | null; start: () => void; stop: () => void; addEventListener: (type: string, fn: () => void) => void };

/** The top edge of the phone as a bearing, from an AbsoluteOrientationSensor quaternion (ENU frame). */
function headingFromQuaternion(q: number[]) {
    const [x, y, z, w] = q;
    // rotate the device's +Y (its top edge) into the ENU frame
    const east = 2 * (x * y - w * z);
    const north = 1 - 2 * (x * x + z * z);
    if (Math.abs(east) < 1e-9 && Math.abs(north) < 1e-9) return null;
    return wrap360((Math.atan2(east, north) * 180) / Math.PI);
}

export function useCompass(magneticCorrection: number): Compass {
    const [status, setStatus] = useState<CompassStatus>('idle');
    const [heading, setHeading] = useState<number | null>(null);
    const [accuracy, setAccuracy] = useState<number | null>(null);
    const [tilt, setTilt] = useState<number | null>(null);
    const [source, setSource] = useState<HeadingSource>(null);
    const [diagnostics, setDiagnostics] = useState<Diagnostics>(EMPTY);
    const [offset, setOffset] = useState(0);

    const correction = useRef(magneticCorrection);
    correction.current = magneticCorrection;
    const offsetRef = useRef(0);
    offsetRef.current = offset;

    const target = useRef<number | null>(null);
    const relative = useRef<number | null>(null);
    const tiltTarget = useRef<number | null>(null);
    const smoothed = useRef<number | null>(null);
    const shownHeading = useRef<number | null>(null);
    const shownTilt = useRef<number | null>(null);
    const frame = useRef<number | null>(null);
    const listener = useRef<((event: Orientation) => void) | null>(null);
    const sensor = useRef<AbsoluteSensor | null>(null);
    const settle = useRef<number | null>(null);
    const heard = useRef(false);
    const sawAny = useRef(false);
    const started = useRef(false);
    const counts = useRef({ absolute: 0, plain: 0 });

    const publish = useCallback((patch: Partial<Diagnostics>) => {
        setDiagnostics((current) => ({ ...current, ...patch }));
    }, []);

    const tick = useCallback(() => {
        const value = target.current;
        if (value !== null) {
            const previous = smoothed.current;
            smoothed.current = previous === null ? value : wrap360(previous + (((value - previous + 540) % 360) - 180) * SMOOTHING);
            const rounded = Math.round(smoothed.current * 10) / 10;
            if (shownHeading.current !== rounded) {
                shownHeading.current = rounded;
                setHeading(rounded);
            }
        }
        const nextTilt = tiltTarget.current;
        if (nextTilt !== null) {
            const rounded = Math.round(nextTilt);
            if (shownTilt.current !== rounded) {
                shownTilt.current = rounded;
                setTilt(rounded);
            }
        }
        frame.current = requestAnimationFrame(tick);
    }, []);

    const detach = useCallback(() => {
        if (listener.current) {
            window.removeEventListener('deviceorientationabsolute', listener.current as EventListener, true);
            window.removeEventListener('deviceorientation', listener.current as EventListener, true);
            listener.current = null;
        }
        if (sensor.current) {
            try {
                sensor.current.stop();
            } catch {
                /* already stopped */
            }
            sensor.current = null;
        }
        if (frame.current !== null) {
            cancelAnimationFrame(frame.current);
            frame.current = null;
        }
        if (settle.current !== null) {
            window.clearTimeout(settle.current);
            settle.current = null;
        }
        target.current = null;
        smoothed.current = null;
        shownHeading.current = null;
    }, []);

    useEffect(() => detach, [detach]);

    /** Turn on the sensor API path as a second, independent source. */
    const startSensor = useCallback(() => {
        const Ctor = (window as unknown as { AbsoluteOrientationSensor?: new (options?: { frequency?: number }) => AbsoluteSensor }).AbsoluteOrientationSensor;
        if (!Ctor || sensor.current) return;
        try {
            const instance = new Ctor({ frequency: 20 });
            instance.addEventListener('reading', () => {
                const q = instance.quaternion;
                if (!q) return;
                const value = headingFromQuaternion(q as unknown as number[]);
                if (value === null) return;
                heard.current = true;
                counts.current.absolute += 1;
                target.current = wrap360(value + correction.current);
                setSource((current) => (current === 'sensor' || current === 'ios' ? current : 'sensor'));
                publish({ sensorReading: true, absoluteEvents: counts.current.absolute });
                if (frame.current === null) frame.current = requestAnimationFrame(tick);
                setStatus((current) => (current === 'on' ? current : 'on'));
            });
            instance.addEventListener('error', (event: unknown) => {
                publish({ error: String((event as { error?: { name?: string } })?.error?.name ?? 'sensor error') });
            });
            instance.start();
            sensor.current = instance;
        } catch (error) {
            publish({ error: error instanceof Error ? error.message : 'sensor unavailable' });
        }
    }, [publish, tick]);

    const start = useCallback(
        async (fromTap = false) => {
            if (started.current) return;
            started.current = true;
            setStatus('asking');

            const request = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
            if (typeof request === 'function') {
                try {
                    const answer = await request();
                    publish({ permission: answer });
                    if (answer !== 'granted') {
                        setStatus(fromTap ? 'denied' : 'idle');
                        started.current = false;
                        return;
                    }
                } catch {
                    publish({ permission: 'refused' });
                    setStatus(fromTap ? 'denied' : 'idle');
                    started.current = false;
                    return;
                }
            } else {
                publish({ permission: 'not needed' });
            }

            if (!listener.current) {
                listener.current = (event: Orientation) => {
                    const absolute = event.absolute === true;
                    if (absolute) counts.current.absolute += 1;
                    else counts.current.plain += 1;
                    publish({
                        absoluteFlag: absolute,
                        alpha: typeof event.alpha === 'number' ? Math.round(event.alpha) : null,
                        beta: typeof event.beta === 'number' ? Math.round(event.beta) : null,
                        gamma: typeof event.gamma === 'number' ? Math.round(event.gamma) : null,
                        absoluteEvents: counts.current.absolute,
                        plainEvents: counts.current.plain,
                    });

                    if (typeof event.beta === 'number') tiltTarget.current = event.beta;

                    const apple = typeof event.webkitCompassHeading === 'number' && event.webkitCompassHeading >= 0 ? event.webkitCompassHeading : null;
                    if (apple !== null) {
                        const appleAccuracy = typeof event.webkitCompassAccuracy === 'number' ? event.webkitCompassAccuracy : null;
                        if (appleAccuracy !== null && appleAccuracy < 0) return;
                        if (appleAccuracy !== null) setAccuracy(Math.round(appleAccuracy));
                        heard.current = true;
                        sawAny.current = true;
                        setSource((current) => (current === 'ios' ? current : 'ios'));
                        target.current = wrap360(apple);
                    } else if (absolute && typeof event.alpha === 'number') {
                        heard.current = true;
                        sawAny.current = true;
                        setSource((current) => (current === 'absolute' || current === 'sensor' ? current : 'absolute'));
                        // alpha is measured from magnetic north; the bearing is from true north
                        target.current = wrap360(360 - event.alpha + correction.current);
                    } else if (typeof event.alpha === 'number') {
                        // relative to wherever the phone started: a rotation sensor, not a compass
                        sawAny.current = true;
                        relative.current = wrap360(360 - event.alpha);
                        // the sensor is alive but says nothing about north: offer the calibration
                        setStatus((current) => (current === 'on' ? current : 'relative'));
                        if (offsetRef.current !== 0 || source === 'calibrated') {
                            heard.current = true;
                            target.current = wrap360(relative.current + offsetRef.current);
                        }
                    } else {
                        return;
                    }

                    if (frame.current === null) frame.current = requestAnimationFrame(tick);
                    if (heard.current) setStatus((current) => (current === 'on' ? current : 'on'));
                };
                window.addEventListener('deviceorientationabsolute', listener.current as EventListener, true);
                window.addEventListener('deviceorientation', listener.current as EventListener, true);
            }

            startSensor();
            if (frame.current === null) frame.current = requestAnimationFrame(tick);

            if (settle.current !== null) window.clearTimeout(settle.current);
            settle.current = window.setTimeout(() => {
                started.current = false;
                setStatus((current) => (current === 'on' ? current : heard.current ? 'on' : sawAny.current ? 'relative' : 'unavailable'));
            }, 3000);
        },
        [publish, source, startSensor, tick],
    );

    /** Point the top of the phone north, then tap: from here on the relative sensor reads north. */
    const calibrate = useCallback(() => {
        const raw = relative.current;
        if (raw === null) return;
        const next = wrap360(-raw);
        setOffset(next);
        offsetRef.current = next;
        smoothed.current = null;
        shownHeading.current = null;
        target.current = wrap360(raw + next);
        setSource('calibrated');
        setStatus('on');
        if (frame.current === null) frame.current = requestAnimationFrame(tick);
    }, [tick]);

    const clearCalibration = useCallback(() => {
        setOffset(0);
        offsetRef.current = 0;
        target.current = null;
        smoothed.current = null;
        shownHeading.current = null;
        setHeading(null);
        setSource(null);
        setStatus('relative');
    }, []);

    useEffect(() => {
        const Ctor = (window as unknown as { AbsoluteOrientationSensor?: unknown }).AbsoluteOrientationSensor;
        if (Ctor) publish({ hasAbsoluteSensor: true });
    }, [publish]);

    return { status, heading, accuracy, tilt, source, calibrated: offset !== 0, calibrate, clearCalibration, diagnostics, start };
}
