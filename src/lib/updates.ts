import { useEffect, useRef, useState } from 'react';

/** The build this bundle came from; the footer shows it so we can tell what is running. */
export const APP_VERSION = 'v190-preview';

export type AppUpdate = { ready: boolean; reload: () => void };

/**
 * Keeps the installed app on the newest build: asks for an update when the app opens
 * and whenever it comes back to the foreground, and reports when one is waiting.
 */
export function useAppUpdate(): AppUpdate {
    const [ready, setReady] = useState(false);
    const readyRef = useRef(false);
    readyRef.current = ready;
    const wasHidden = useRef(false);

    useEffect(() => {
        if (!('serviceWorker' in navigator)) return undefined;
        let registration: ServiceWorkerRegistration | null = null;
        let disposed = false;

        const promote = (worker: ServiceWorker | null) => {
            if (!worker || disposed) return;
            worker.postMessage({ type: 'SKIP_WAITING' });
            setReady(true);
        };

        const watch = (reg: ServiceWorkerRegistration) => {
            if (reg.waiting && navigator.serviceWorker.controller) promote(reg.waiting);
            reg.addEventListener('updatefound', () => {
                const installing = reg.installing;
                if (!installing) return;
                installing.addEventListener('statechange', () => {
                    if (installing.state === 'installed' && navigator.serviceWorker.controller) promote(installing);
                });
            });
        };

        void navigator.serviceWorker
            .register('./sw.js', { updateViaCache: 'none' })
            .then((reg) => {
                if (disposed) return;
                registration = reg;
                watch(reg);
                void reg.update().catch(() => undefined);
            })
            .catch(() => undefined);

        const check = () => {
            void registration?.update().catch(() => undefined);
        };

        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                wasHidden.current = true;
                return;
            }
            if (document.visibilityState !== 'visible') return;
            if (wasHidden.current && readyRef.current) {
                window.location.reload();
                return;
            }
            wasHidden.current = false;
            check();
        };

        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('focus', check);
        const timer = window.setInterval(check, 15 * 60 * 1000);

        return () => {
            disposed = true;
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('focus', check);
            window.clearInterval(timer);
        };
    }, []);

    return { ready, reload: () => window.location.reload() };
}
