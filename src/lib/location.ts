// Device location, in one tap and with a clear answer for every outcome.
//
// The browser gives us one of three answers: a position, a refusal, or nothing in time.
// This module asks for the position from a real tap, checks the permission first so a
// blocked site does not fail silently, keeps waiting while the permission dialog is still
// open, and reports each outcome separately so the screen can say what actually happened.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type GeoStatus = 'idle' | 'asking' | 'slow' | 'retrying' | 'ok' | 'denied' | 'timeout' | 'unavailable' | 'unsupported';

/** Why the browser would not give us a position. */
export type GeoReason = 'pre' | 'noprompt' | 'noanswer' | 'error';

export type GeoState = { status: GeoStatus; reason?: GeoReason; accuracy?: number };

export type GeoFix = { lat: number; lon: number; accuracy: number };

export type GeoEnv = {
    hasApi: boolean;
    secure: boolean;
    ios: boolean;
    android: boolean;
    webview: boolean;
    installed: boolean;
};

export function readGeoEnv(): GeoEnv {
    const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator as unknown as { maxTouchPoints?: number }).maxTouchPoints! > 1);
    const android = /Android/.test(ua);
    const webview =
        /; wv\)/.test(ua) ||
        (android && /Version\/[\d.]+ .*Chrome\//.test(ua)) ||
        (ios && !/Safari\//.test(ua)) ||
        /FBAN|FBAV|FB_IAB|Instagram|Line\/|Telegram|Twitter/i.test(ua);
    const standalone = (() => {
        try {
            return window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: minimal-ui)').matches;
        } catch {
            return false;
        }
    })();
    return {
        hasApi: typeof navigator !== 'undefined' && !!navigator.geolocation,
        secure: typeof window === 'undefined' || window.isSecureContext !== false,
        ios,
        android,
        webview,
        installed: standalone || !!(navigator as unknown as { standalone?: boolean }).standalone || /^android-app:\/\//.test(document.referrer || ''),
    };
}

type Permission = 'granted' | 'denied' | 'prompt' | 'unknown';

/** What the browser already thinks about this site's location permission. iOS has no answer here. */
export async function readPermission(): Promise<Permission> {
    try {
        const permissions = (navigator as unknown as { permissions?: { query?: (d: { name: string }) => Promise<{ state: string }> } }).permissions;
        if (!permissions || !permissions.query) return 'unknown';
        const status = await permissions.query({ name: 'geolocation' });
        return (status.state as Permission) || 'unknown';
    } catch {
        return 'unknown';
    }
}

class GeoFailure extends Error {
    status: GeoStatus;
    reason: GeoReason;
    constructor(status: GeoStatus, reason: GeoReason = 'error') {
        super(status);
        this.status = status;
        this.reason = reason;
    }
}

function statusOf(error: unknown): GeoStatus {
    if (error instanceof GeoFailure) return error.status;
    const code = (error as { code?: number } | null)?.code;
    if (code === 1) return 'denied';
    if (code === 2) return 'unavailable';
    if (code === 3) return 'timeout';
    return 'unavailable';
}

function reasonOf(error: unknown): GeoReason {
    return error instanceof GeoFailure ? error.reason : 'error';
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function ask(options: PositionOptions): Promise<GeoFix> {
    return new Promise<GeoFix>((resolve, reject) => {
        try {
            navigator.geolocation.getCurrentPosition(
                (position) => resolve({ lat: position.coords.latitude, lon: position.coords.longitude, accuracy: position.coords.accuracy }),
                (error) => reject(error),
                options,
            );
        } catch (error) {
            reject(error);
        }
    });
}

/** A request that always ends: either the browser answers, or the budget runs out. */
function within<T>(work: Promise<T>, budgetMs: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new GeoFailure('timeout')), budgetMs);
        work.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (error) => {
                clearTimeout(timer);
                reject(error);
            },
        );
    });
}

/**
 * Waits while the permission dialog is on screen, so the person's time to answer is not
 * counted as the browser being slow to fix the position. It also stops as soon as the
 * request itself ends, which is how a site whose prompt never appears shows up.
 */
async function permissionAnswered(request: Promise<GeoFix>): Promise<Permission | 'answered'> {
    let outcome: 'pending' | 'ok' | 'denied' | 'other' = 'pending';
    request.then(
        () => {
            outcome = 'ok';
        },
        (error) => {
            outcome = statusOf(error) === 'denied' ? 'denied' : 'other';
        },
    );
    for (let i = 0; i < 90; i += 1) {
        if (outcome === 'ok') return 'granted';
        if (outcome === 'denied') return 'denied';
        if (outcome === 'other') return 'answered';
        const state = await readPermission();
        if (state !== 'prompt') return state;
        await sleep(700);
    }
    return 'prompt';
}

const COARSE: PositionOptions = { enableHighAccuracy: false, timeout: 60000, maximumAge: 300000 };
const PRECISE: PositionOptions = { enableHighAccuracy: true, timeout: 60000, maximumAge: 0 };

/**
 * Finds the device position. Reports progress through `onStage`, and ends with a position
 * or a GeoFailure that says which of the outcomes happened.
 */
export async function findPosition(onStage: (status: GeoStatus) => void): Promise<GeoFix> {
    const env = readGeoEnv();
    if (!env.hasApi || !env.secure) throw new GeoFailure('unsupported');

    // iOS only shows the permission dialog for a call made straight from the tap, so there
    // the request goes out before anything is awaited.
    if (env.ios) {
        const slow = setTimeout(() => onStage('slow'), 6000);
        try {
            try {
                return await within(ask(COARSE), 40000);
            } catch (error) {
                const status = statusOf(error);
                if (status === 'denied' || status === 'unsupported') throw new GeoFailure(status, status === 'denied' ? 'noprompt' : 'error');
                onStage('retrying');
                return await within(ask(PRECISE), 25000);
            }
        } finally {
            clearTimeout(slow);
        }
    }

    const permission = await readPermission();
    if (permission === 'denied') throw new GeoFailure('denied', 'pre');

    const request = ask(COARSE);
    request.catch(() => undefined);

    if (permission === 'prompt') {
        const answered = await permissionAnswered(request);
        if (answered === 'denied') throw new GeoFailure('denied', 'noprompt');
        if (answered === 'prompt') throw new GeoFailure('denied', 'noanswer');
    }

    const slow = setTimeout(() => onStage('slow'), 6000);
    try {
        try {
            return await within(request, 14000);
        } catch (error) {
            const status = statusOf(error);
            if (status === 'denied') throw new GeoFailure('denied', 'noprompt');
            if (status === 'unsupported') throw new GeoFailure('unsupported');
            onStage('retrying');
            return await within(ask(PRECISE), 20000);
        }
    } finally {
        clearTimeout(slow);
    }
}

/** The same page in the browser, for a copy installed on the home screen or opened inside another app. */
export function openInBrowserHref(env: GeoEnv): string {
    const { host, pathname, protocol } = window.location;
    const scheme = protocol.replace(':', '');
    if (env.android && (env.installed || env.webview)) {
        // an intent link leaves the installed copy and lands in Chrome itself
        return `intent://${host}${pathname}#Intent;scheme=${scheme};package=com.android.chrome;end`;
    }
    return `${protocol}//${host}${pathname}`;
}

export type GeoMessage = { text: string; retry: boolean; browser: boolean };

/** What the screen says about a location state, and what it offers to do about it. */
export function geoMessage(state: GeoState, env: GeoEnv): GeoMessage | null {
    switch (state.status) {
        case 'idle':
            return null;
        case 'asking':
            return null;
        case 'slow':
            return { text: 'لسه بندور على موقعك. أول مرة بياخد وقت أطول، خصوصًا جوه البيت. استنى شوية أو اختار مدينتك من القائمة والمواعيد هتتحسب عليها.', retry: false, browser: false };
        case 'retrying':
            return { text: 'المحاولة الأولى مجابتش موقعك، بجرب تاني بدقة أعلى…', retry: false, browser: false };
        case 'ok':
            if (state.accuracy && state.accuracy >= 2000) {
                return { text: `تم تحديد موقعك بدقة حوالي ${Math.round(state.accuracy / 1000)} كم، وتم تحديث المواعيد. لو المواعيد بعيدة عن مسجدك اختار مدينتك من القائمة.`, retry: false, browser: false };
            }
            return { text: 'تم تحديد موقعك، وتم تحديث المواعيد.', retry: false, browser: false };
        case 'denied':
            if (state.reason === 'pre') {
                return { text: 'إذن الموقع مقفول للرابط ده، فالمتصفح مش هيسألك تاني. اسمح بالموقع من إعدادات المتصفح للرابط ده، وبعدين ارجع اضغط «حاول تاني».', retry: true, browser: true };
            }
            if (state.reason === 'noanswer') {
                return { text: 'طلب الإذن لسه من غير رد، فمش عارفين موقعك. اضغط «حاول تاني» ووافق على الطلب لما يظهر.', retry: true, browser: true };
            }
            return { text: 'المتصفح مطلعش طلب إذن خالص، وده معناه إن الإذن مقفول للرابط ده. افتحه في المتصفح واسمح بالموقع، وبعدين اضغط «حاول تاني».', retry: true, browser: true };
        case 'timeout':
            return { text: 'المتصفح مجابش موقعك في الوقت المتاح. جرّب تاني، ولو انت جوه البيت قرّب من الشباك أو اطلع بره شوية.', retry: true, browser: false };
        case 'unavailable':
            return { text: 'المتصفح مش لاقي موقعك دلوقتي. اتأكد إن خدمة الموقع شغالة في الموبايل، وجرّب تاني.', retry: true, browser: false };
        case 'unsupported':
            return { text: 'المتصفح اللي فاتح بيه التطبيق مش بيدعم تحديد الموقع. اختار مدينتك من القائمة والمواعيد هتتحسب عليها.', retry: false, browser: true };
        default:
            return null;
    }
}

/** Location for one screen: the current state, and the tap handler that asks for it. */
export function useLocate(onFix: (fix: GeoFix) => void) {
    const [state, setState] = useState<GeoState>({ status: 'idle' });
    const running = useRef(false);
    const env = useMemo(readGeoEnv, []);
    const fixRef = useRef(onFix);
    fixRef.current = onFix;

    // A permission that is already blocked is reported before the tap, so the button never
    // looks like it did nothing.
    useEffect(() => {
        let live = true;
        readPermission().then((permission) => {
            if (live && permission === 'denied') setState((current) => (current.status === 'idle' ? { status: 'denied', reason: 'pre' } : current));
        });
        return () => {
            live = false;
        };
    }, []);

    // Coming back from the browser settings: if the permission changed, let them try again.
    useEffect(() => {
        const recheck = () => {
            if (document.visibilityState !== 'visible') return;
            readPermission().then((permission) => {
                if (permission === 'granted' || permission === 'prompt') {
                    setState((current) => (current.status === 'denied' ? { status: 'idle' } : current));
                }
            });
        };
        document.addEventListener('visibilitychange', recheck);
        window.addEventListener('focus', recheck);
        return () => {
            document.removeEventListener('visibilitychange', recheck);
            window.removeEventListener('focus', recheck);
        };
    }, []);

    const locate = useCallback(async () => {
        if (running.current) return;
        running.current = true;
        setState({ status: 'asking' });
        try {
            const fix = await findPosition((stage) => setState({ status: stage }));
            fixRef.current(fix);
            setState({ status: 'ok', accuracy: Math.round(fix.accuracy) });
        } catch (error) {
            setState({ status: statusOf(error), reason: reasonOf(error) });
        } finally {
            running.current = false;
        }
    }, []);

    return { state, locate, env };
}
