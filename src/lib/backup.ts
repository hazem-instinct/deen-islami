/** Backup and restore of everything the app keeps on this device.
 *
 * Only browser storage is carried. The downloaded audio (Cache Storage and IndexedDB) is left
 * out on purpose: it can be downloaded again, and a backup that carries a gigabyte of audio is
 * neither fast nor reliable.
 */

const KEYS = [
    'deen.settings.v1',
    'deen.khatma.v1',
    'deen.mushaf.v1',
    'deen.mushaf.bookmark.v1',
    'deen.mushaf.light.v1',
    'deen.tasbih.v1',
    'deen.memorise.v1',
    'deen.listen.v1',
    'deen.prayerAudio.v1',
    'deen.prayerAudio.fired.v1',
    'deen.tafsir.v1',
    'deen.audioBitrate.v1',
    'deen.surahBytes.v1',
    'deen.reciterBytes.v1',
    'deen.reciterJob.v1',
];

const FORMAT = 1;
const RESULT_KEY = 'deen.backup.result';

const pad = (value: number) => String(value).padStart(2, '0');

/** Writes a JSON file with every key the app holds, and returns what it wrote. */
export function exportBackup(): { name: string; count: number } {
    const data: Record<string, unknown> = {};
    let count = 0;
    for (const key of KEYS) {
        let raw: string | null = null;
        try {
            raw = localStorage.getItem(key);
        } catch {
            raw = null;
        }
        if (raw == null) continue;
        try {
            data[key] = JSON.parse(raw);
        } catch {
            data[key] = raw;
        }
        count += 1;
    }
    const payload = { app: 'nasayem', format: FORMAT, at: new Date().toISOString(), data };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const now = new Date();
    const name = `nasayem-backup-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { name, count };
}

export type ImportResult = { restored: number; missing: number; failed: boolean };

/** Restores whatever the file holds. Keys that are absent are left exactly as they are now. */
export async function importBackup(file: File): Promise<ImportResult> {
    let payload: unknown;
    try {
        payload = JSON.parse(await file.text());
    } catch {
        return { restored: 0, missing: 0, failed: true };
    }
    const box = payload as { data?: unknown } | null;
    const data = box && typeof box === 'object' && box.data && typeof box.data === 'object' ? (box.data as Record<string, unknown>) : null;
    if (!data) return { restored: 0, missing: 0, failed: true };

    let restored = 0;
    let missing = 0;
    for (const key of KEYS) {
        if (!(key in data)) {
            missing += 1;
            continue;
        }
        try {
            const value = data[key];
            localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
            restored += 1;
        } catch {
            missing += 1;
        }
    }
    /* The screens read their state once on mount, so the page reloads and picks the new values
       up; the result is kept so the message survives that reload. */
    try {
        sessionStorage.setItem(RESULT_KEY, JSON.stringify({ restored, missing }));
    } catch {
        /* nothing to do: the reload still happens */
    }
    if (restored > 0) setTimeout(() => location.reload(), 600);
    return { restored, missing, failed: false };
}

/** The result of the import that just happened, read once after the reload. */
export function takeImportResult(): { restored: number; missing: number } | null {
    try {
        const raw = sessionStorage.getItem(RESULT_KEY);
        if (!raw) return null;
        sessionStorage.removeItem(RESULT_KEY);
        return JSON.parse(raw) as { restored: number; missing: number };
    } catch {
        return null;
    }
}
