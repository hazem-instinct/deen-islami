/** The one sentence he asked for when something needs the internet and there is none. */
export const OFFLINE_TEXT = 'لا يوجد اتصال إنترنت';

export function isOffline(): boolean {
    try {
        return typeof navigator !== 'undefined' && navigator.onLine === false;
    } catch {
        return false;
    }
}

/** A failed fetch is only called offline when the browser says there is no connection. */
export function offlineOr(error: unknown, fallback: string): string {
    if (isOffline()) return OFFLINE_TEXT;
    const text = error instanceof Error ? error.message : '';
    if (/Failed to fetch|NetworkError|Load failed/i.test(text)) return OFFLINE_TEXT;
    return fallback;
}
