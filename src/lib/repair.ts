/** Repairs what the app keeps on the device before the first screen draws.
 *
 * Every value here was written by some build of this app, and a build can change a shape. A field
 * with the wrong shape used to reach the screens and throw while drawing, which is a white page
 * with nothing to press. So each key is checked against the shape the current build reads, and a
 * bad field is replaced with its default (or, when nothing of the value can be trusted, the whole
 * key is dropped and the app starts from its defaults for that one thing).
 *
 * Only the broken piece is touched: a broken khatma does not cost him his tasbih.
 */
import { cleanSettings, DEFAULT_SETTINGS } from './settings';

const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const num = (value: unknown): number | null => (typeof value === 'number' && Number.isFinite(value) ? value : null);
const int = (value: unknown, min: number, max: number): number | null => {
    // a count saved as "27" by an older build is his count, not a reason to start from zero
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : num(value);
    return n !== null && Number.isInteger(n) && n >= min && n <= max ? n : null;
};
const isBox = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

const read = (key: string): unknown => {
    try {
        const raw = localStorage.getItem(key);
        return raw === null ? undefined : JSON.parse(raw);
    } catch {
        return null; // unreadable on purpose: null marks it for removal
    }
};

const write = (key: string, value: unknown) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* private mode or a full quota: the app still runs on defaults */
    }
};

const drop = (key: string) => {
    try {
        localStorage.removeItem(key);
    } catch {
        /* nothing else to do */
    }
};

/** Returns the keys it had to repair, so a test (or a report) can name them. */
export function repairStorage(): string[] {
    const fixed: string[] = [];
    const fix = (key: string, value: unknown) => {
        write(key, value);
        fixed.push(key);
    };

    const settings = read('deen.settings.v1');
    if (settings !== undefined) {
        const clean = cleanSettings(settings);
        if (JSON.stringify(clean) !== JSON.stringify(settings)) fix('deen.settings.v1', clean);
    }

    const khatma = read('deen.khatma.v1');
    if (khatma !== undefined) {
        if (!isBox(khatma)) drop('deen.khatma.v1');
        else {
            const clean = {
                pages: int(khatma.pages, 0, 604) ?? 0,
                daily: int(khatma.daily, 1, 604) ?? 20,
                day: typeof khatma.day === 'string' ? khatma.day : '',
                todayPages: int(khatma.todayPages, 0, 604) ?? 0,
            };
            if (JSON.stringify(clean) !== JSON.stringify(khatma)) fix('deen.khatma.v1', clean);
        }
    }

    for (const key of ['deen.mushaf.v1', 'deen.listen.v1', 'deen.memorise.v1']) {
        const spot = read(key);
        if (spot === undefined) continue;
        if (!isBox(spot)) {
            drop(key);
            continue;
        }
        const surah = int(spot.surah, 1, 114);
        const ayah = int(spot.ayah, 1, 286);
        const reciter = text(spot.reciter);
        if (surah === null || ayah === null || (key !== 'deen.listen.v1' && !reciter)) {
            fix(key, {
                surah: surah ?? 1,
                ayah: ayah ?? 1,
                ...(key === 'deen.listen.v1' ? {} : { reciter: reciter ? spot.reciter : 'alafasy' }),
            });
        }
    }

    const tasbih = read('deen.tasbih.v1');
    if (tasbih !== undefined) {
        if (!isBox(tasbih)) drop('deen.tasbih.v1');
        else {
            const clean = {
                dhikr: text(tasbih.dhikr) ? tasbih.dhikr : 'subhan',
                count: int(tasbih.count, 0, 1e9) ?? 0,
                target: int(tasbih.target, 0, 1e9) ?? 33,
                rounds: int(tasbih.rounds, 0, 1e9) ?? 0,
            };
            if (JSON.stringify(clean) !== JSON.stringify(tasbih)) fix('deen.tasbih.v1', clean);
        }
    }

    const bookmark = read('deen.mushaf.bookmark.v1');
    if (bookmark !== undefined) {
        const page = int(typeof bookmark === 'string' ? Number(bookmark) : bookmark, 1, 604);
        if (page === null) drop('deen.mushaf.bookmark.v1');
        else if (typeof bookmark !== 'number') fix('deen.mushaf.bookmark.v1', page);
    }

    const light = read('deen.mushaf.light.v1');
    if (light !== undefined && typeof light !== 'boolean' && light !== '0' && light !== '1') drop('deen.mushaf.light.v1');

    const audio = read('deen.prayerAudio.v1');
    if (audio !== undefined) {
        if (!isBox(audio)) drop('deen.prayerAudio.v1');
        else {
            const base = { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true };
            const flags = (value: unknown, fallback: Record<string, boolean>) => {
                const out = { ...fallback };
                if (isBox(value)) for (const [name, on] of Object.entries(value)) if (typeof on === 'boolean') out[name] = on;
                return out;
            };
            const clean = {
                muezzin: text(audio.muezzin) ? audio.muezzin : 'basit',
                remind: flags(audio.remind, base),
                adhan: flags(audio.adhan, base),
                dua: flags(audio.dua, { fajr: false, dhuhr: false, asr: false, maghrib: false, isha: false }),
                volume: num(audio.volume) ?? 0.8,
            };
            if (JSON.stringify(clean) !== JSON.stringify(audio)) fix('deen.prayerAudio.v1', clean);
        }
    }

    const fired = read('deen.prayerAudio.fired.v1');
    if (fired !== undefined && !isBox(fired) && !Array.isArray(fired)) drop('deen.prayerAudio.fired.v1');

    const tafsir = read('deen.tafsir.v1');
    if (tafsir !== undefined) {
        if (!isBox(tafsir)) drop('deen.tafsir.v1');
        else if (Object.values(tafsir).some((value) => typeof value !== 'string')) drop('deen.tafsir.v1');
    }

    const bitrate = read('deen.audioBitrate.v1');
    if (bitrate !== undefined && num(bitrate) === null && !text(bitrate)) drop('deen.audioBitrate.v1');

    for (const key of ['deen.surahBytes.v1', 'deen.reciterBytes.v1']) {
        const bytes = read(key);
        if (bytes !== undefined && (!isBox(bytes) || Object.values(bytes).some((value) => num(value) === null))) drop(key);
    }

    for (const key of ['deen.reciterJob.v1', 'deen.offline.v1']) {
        const box = read(key);
        if (box !== undefined && !isBox(box)) drop(key);
    }

    // Anything else this app wrote that cannot even be parsed is not worth keeping.
    try {
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (!key || !key.startsWith('deen.') || key === 'deen.settings.v1') continue;
            const raw = localStorage.getItem(key);
            if (raw === null) continue;
            try {
                JSON.parse(raw);
            } catch {
                drop(key);
                fixed.push(key);
            }
        }
    } catch {
        /* storage unavailable: nothing to repair */
    }

    return fixed;
}

export const SETTINGS_FALLBACK = DEFAULT_SETTINGS;
