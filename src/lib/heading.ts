// The compass: which way the top of the phone is pointing, in degrees clockwise from
// true north.
//
// Two things this file refuses to do, because both would draw a confident arrow in the
// wrong direction:
//   - it does not treat a relative alpha (one that only knows which way it started) as
//     north; that reading is not a compass and it is reported as unavailable instead;
//   - it does not draw anything until a real earth-referenced reading has arrived.
//
// Which north each browser gives us:
//   - iPhone / Safari: `webkitCompassHeading`, which iOS derives itself from the device
//     heading. Used as given. iOS needs location services for it; `webkitCompassAccuracy`
//     of -1 means the compass is not calibrated and the reading is dropped.
//   - Android / Chrome: `deviceorientationabsolute`, whose alpha is measured from magnetic
//     north. The qibla bearing is measured from true north, so the local magnetic
//     declination (computed on the device in ./geomag.js) is added here.
//
// Nothing in this file touches the network. The sensor, the model and the arithmetic are
// all on the phone.
import { useCallback, useEffect, useRef, useState } from 'react';

type Orientation = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };

export type CompassStatus = 'idle' | 'asking' | 'on' | 'relative' | 'unavailable' | 'denied';

export type Compass = {
    status: CompassStatus;
    /** True-north heading of the top edge of the phone, degrees clockwise, or null. */
    heading: number | null;
    /** How accurate iOS says the reading is, in degrees, when it says at all. */
    accuracy: number | null;
    /** Front-to-back tilt: 0 is flat in the hand, 90 is upright. */
    tilt: number | null;
    /** Which north reference the reading came from, so the screen can say what it corrected. */
    source: 'ios' | 'absolute' | null;
    /** `fromTap` is true when the person pressed something: only then is a refusal their answer. */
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

export function useCompass(magneticCorrection: number): Compass {
    const [status, setStatus] = useState<CompassStatus>('idle');
    const [heading, setHeading] = useState<number | null>(null);
    const [accuracy, setAccuracy] = useState<number | null>(null);
    const [tilt, setTilt] = useState<number | null>(null);
    const [source, setSource] = useState<'ios' | 'absolute' | null>(null);

    const correction = useRef(magneticCorrection);
    correction.current = magneticCorrection;

    const target = useRef<number | null>(null);
    const tiltTarget = useRef<number | null>(null);
    const smoothed = useRef<number | null>(null);
    const shownHeading = useRef<number | null>(null);
    const shownTilt = useRef<number | null>(null);
    const frame = useRef<number | null>(null);
    const listener = useRef<((event: Orientation) => void) | null>(null);
    const settle = useRef<number | null>(null);
    const heard = useRef(false);
    const sawAny = useRef(false);
    const started = useRef(false);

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

    const start = useCallback(async (fromTap = false) => {
        if (started.current) return;
        started.current = true;
        setStatus('asking');

        const request = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission;
        if (typeof request === 'function') {
            // Safari only answers this from a real tap. When it says no without one, that is
            // not the person refusing: go back to the invitation instead of claiming a refusal.
            try {
                if ((await request()) !== 'granted') {
                    setStatus(fromTap ? 'denied' : 'idle');
                    started.current = false;
                    return;
                }
            } catch {
                setStatus(fromTap ? 'denied' : 'idle');
                started.current = false;
                return;
            }
        }

        if (!listener.current) {
            listener.current = (event: Orientation) => {
                if (typeof event.alpha === 'number' || typeof event.webkitCompassHeading === 'number') sawAny.current = true;
                if (typeof event.beta === 'number') tiltTarget.current = event.beta;

                const apple = typeof event.webkitCompassHeading === 'number' && event.webkitCompassHeading >= 0 ? event.webkitCompassHeading : null;
                if (apple !== null) {
                    const appleAccuracy = typeof event.webkitCompassAccuracy === 'number' ? event.webkitCompassAccuracy : null;
                    if (appleAccuracy !== null && appleAccuracy < 0) return; // iOS says the compass is not calibrated
                    if (appleAccuracy !== null) setAccuracy(Math.round(appleAccuracy));
                    heard.current = true;
                    setSource((current) => (current === 'ios' ? current : 'ios'));
                    target.current = wrap360(apple);
                } else if (event.absolute && typeof event.alpha === 'number') {
                    // alpha is measured from magnetic north; the bearing is from true north
                    heard.current = true;
                    setSource((current) => (current === 'absolute' ? current : 'absolute'));
                    target.current = wrap360(360 - event.alpha + correction.current);
                } else {
                    return;
                }

                if (frame.current === null) frame.current = requestAnimationFrame(tick);
                setStatus((current) => (current === 'on' ? current : 'on'));
            };
            window.addEventListener('deviceorientationabsolute', listener.current as EventListener, true);
            window.addEventListener('deviceorientation', listener.current as EventListener, true);
        }

        if (frame.current === null) frame.current = requestAnimationFrame(tick);
        if (settle.current !== null) window.clearTimeout(settle.current);
        settle.current = window.setTimeout(() => {
            started.current = false;
            setStatus((current) => (current === 'on' ? current : heard.current ? 'on' : sawAny.current ? 'relative' : 'unavailable'));
        }, 3000);
    }, [tick]);

    return { status, heading, accuracy, tilt, source, start };
}
