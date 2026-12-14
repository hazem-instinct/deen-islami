/** Surah downloads: the recitation kept in Cache Storage so it plays with no connection. */
import { audioUrl, folderBitrate, keepUrls, writeSurahTimes } from './quranAudio';

const STORE = 'deen-audio-v1';
const MANIFEST_KEY = 'deen.offline.v1';
const SIZES_KEY = 'deen.surahBytes.v1';

export type OfflineEntry = { folder: string; surah: number; bytes: number; count: number; at: number; missing?: number };
type Manifest = Record<string, OfflineEntry>;
type Sizes = Record<string, number>;

export const offlineKey = (folder: string, surah: number) => `${folder}:${surah}`;

function readJson<T>(key: string): T {
    try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : ({} as T);
    } catch {
        return {} as T;
    }
}

function writeJson(key: string, value: unknown) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        /* storage full: the cache itself still holds the audio */
    }
}

export function manifest(): Manifest {
    return readJson<Manifest>(MANIFEST_KEY);
}

export function downloadedBytes(): number {
    return Object.values(manifest()).reduce((sum, entry) => sum + (entry.bytes || 0), 0);
}

function rememberKeeps(folder: string, surah: number, count: number) {
    for (let ayah = 1; ayah <= count; ayah += 1) keepUrls.add(audioUrl(folder, surah, ayah));
}

function forgetKeeps(folder: string, surah: number, count: number) {
    for (let ayah = 1; ayah <= count; ayah += 1) keepUrls.delete(audioUrl(folder, surah, ayah));
}

/** Which surahs are complete on the device right now, read from the cache itself. */
export async function refreshStored(folder: string, counts: Record<number, number>): Promise<Manifest> {
    const stored = new Set<string>();
    if (typeof caches !== 'undefined') {
        try {
            const store = await caches.open(STORE);
            for (const request of await store.keys()) stored.add(request.url);
        } catch {
            /* no cache access: trust the manifest as it stands */
        }
    }
    const current = manifest();
    let changed = false;
    for (const [surahText, count] of Object.entries(counts)) {
        const surah = Number(surahText);
        const key = offlineKey(folder, surah);
        let found = 0;
        for (let ayah = 1; ayah <= count; ayah += 1) if (stored.has(audioUrl(folder, surah, ayah))) found += 1;
        if (found === count) {
            rememberKeeps(folder, surah, count);
            if (!current[key]) {
                current[key] = { folder, surah, bytes: 0, count, at: Date.now() };
                changed = true;
            }
        } else if (current[key]) {
            delete current[key];
            changed = true;
        }
    }
    if (changed) writeJson(MANIFEST_KEY, current);
    return current;
}

/** The whole surah's size in bytes, from the files themselves, before anything is downloaded. */
export async function surahSize(folder: string, surah: number, count: number): Promise<number> {
    const sizes = readJson<Sizes>(SIZES_KEY);
    const key = offlineKey(folder, surah);
    if (sizes[key]) return sizes[key];
    let total = 0;
    let next = 1;
    const worker = async () => {
        while (next <= count) {
            const ayah = next;
            next += 1;
            try {
                const response = await fetch(audioUrl(folder, surah, ayah), { method: 'HEAD' });
                total += Number(response.headers.get('content-length') ?? 0);
            } catch {
                /* a failed probe just leaves that ayah out of the estimate */
            }
        }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    if (total > 0) {
        sizes[key] = total;
        writeJson(SIZES_KEY, sizes);
    }
    return total;
}

export type Job = {
    key: string;
    folder: string;
    surah: number;
    count: number;
    done: number;
    bytes: number;
    sizes: number[];
    state: 'working' | 'done' | 'partial' | 'failed';
};

const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();

function emit() {
    for (const listener of listeners) listener();
}

export function subscribeOffline(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

export function jobFor(folder: string, surah: number): Job | undefined {
    return jobs.get(offlineKey(folder, surah));
}

/** Downloads every ayah of one surah. Lives outside the screen, so leaving it does not stop it. */
export async function downloadSurah(folder: string, surah: number, count: number): Promise<void> {
    const key = offlineKey(folder, surah);
    if (jobs.get(key)?.state === 'working') return;
    const job: Job = { key, folder, surah, count, done: 0, bytes: 0, sizes: new Array<number>(count).fill(0), state: 'working' };
    jobs.set(key, job);
    emit();
    let store: Cache | null = null;
    try {
        store = await caches.open(STORE);
    } catch {
        job.state = 'failed';
        emit();
        return;
    }
    const missing: number[] = [];
    const attempt = async (ayat: number[]) => {
        let next = 0;
        const failed: number[] = [];
        const worker = async () => {
            while (next < ayat.length) {
                const ayah = ayat[next];
                next += 1;
                const url = audioUrl(folder, surah, ayah);
                try {
                    // what is already on the device is not fetched again: a second run only fills the gaps
                    const already = await store!.match(url);
                    if (already) {
                        const size = (await already.clone().blob()).size;
                        job.sizes[ayah - 1] = size;
                        job.done += 1;
                        job.bytes += size;
                        emit();
                        continue;
                    }
                    const response = await fetch(url);
                    if (!response.ok) throw new Error('audio');
                    const blob = await response.blob();
                    await store!.put(url, new Response(blob, { headers: { 'content-type': 'audio/mpeg' } }));
                    job.done += 1;
                    job.bytes += blob.size;
                    job.sizes[ayah - 1] = blob.size;
                    emit();
                } catch {
                    failed.push(ayah);
                    emit();
                }
            }
        };
        await Promise.all([worker(), worker(), worker()]);
        return failed;
    };
    const all: number[] = [];
    for (let ayah = 1; ayah <= count; ayah += 1) all.push(ayah);
    let failed = await attempt(all);
    // one retry for the ayat a flaky moment dropped, so a whole surah never dies on a single miss
    if (failed.length > 0) failed = await attempt(failed);
    missing.push(...failed);
    if (job.done === 0) {
        job.state = 'failed';
        emit();
        return;
    }
    if (missing.length > 0) {
        // keep what arrived and say plainly what is not there, instead of losing the lot
        rememberKeeps(folder, surah, count);
        const current = manifest();
        current[key] = { folder, surah, bytes: job.bytes, count, at: Date.now(), missing: missing.length };
        writeJson(MANIFEST_KEY, current);
        job.state = 'partial';
        emit();
        return;
    }
    rememberKeeps(folder, surah, count);
    // the bar over the whole surah keeps working with no connection
    const bitrate = folderBitrate(folder);
    if (bitrate > 0) writeSurahTimes(folder, surah, job.sizes.map((size) => (size > 0 ? (size * 8) / bitrate : 0)));
    const current = manifest();
    current[key] = { folder, surah, bytes: job.bytes, count, at: Date.now() };
    writeJson(MANIFEST_KEY, current);
    job.state = 'done';
    emit();
}

export async function deleteSurah(folder: string, surah: number, count: number): Promise<void> {
    jobs.delete(offlineKey(folder, surah));
    if (typeof caches !== 'undefined') {
        try {
            const store = await caches.open(STORE);
            for (let ayah = 1; ayah <= count; ayah += 1) await store.delete(audioUrl(folder, surah, ayah));
        } catch {
            /* nothing to delete */
        }
    }
    forgetKeeps(folder, surah, count);
    const current = manifest();
    delete current[offlineKey(folder, surah)];
    writeJson(MANIFEST_KEY, current);
    emit();
}

export function formatSize(bytes: number): string {
    if (!bytes) return '0 م.ب';
    const mb = bytes / (1024 * 1024);
    if (mb < 1) return `${Math.max(1, Math.round(mb * 1024))} ك.ب`;
    return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} م.ب`;
}

/* ---- the whole sheikh: every surah, resumable ---- */

export type ReciterJob = {
    kind: 'reciter';
    folder: string;
    surah: number;
    surahsDone: number;
    ayatDone: number;
    bytes: number;
    /** surahs that arrived with a few ayat missing, so a resume can finish them */
    skipped?: number;
    state: 'working' | 'paused' | 'failed';
};

const RECITER_KEY = 'deen.reciterJob.v1';
const RECITER_BYTES_KEY = 'deen.reciterBytes.v1';

let run: { paused: boolean; cancelled: boolean } | null = null;

export function reciterJob(): ReciterJob | null {
    try {
        const raw = localStorage.getItem(RECITER_KEY);
        return raw ? (JSON.parse(raw) as ReciterJob) : null;
    } catch {
        return null;
    }
}

function saveReciterJob(job: ReciterJob | null) {
    try {
        if (job) localStorage.setItem(RECITER_KEY, JSON.stringify(job));
        else localStorage.removeItem(RECITER_KEY);
    } catch {
        /* storage blocked */
    }
}

/** Every surah's size, summed: the number he is warned with before a whole-sheikh download. */
export async function reciterSize(folder: string, counts: Record<number, number>): Promise<number> {
    let cached: Record<string, number> = {};
    try {
        cached = JSON.parse(localStorage.getItem(RECITER_BYTES_KEY) ?? '{}') as Record<string, number>;
    } catch {
        cached = {};
    }
    if (cached[folder]) return cached[folder];
    // a spread sample of the recitation, scaled up: the real figure arrives as it downloads
    const all: { surah: number; ayah: number }[] = [];
    for (const [surahText, count] of Object.entries(counts)) {
        for (let ayah = 1; ayah <= count; ayah += 1) all.push({ surah: Number(surahText), ayah });
    }
    const samples = Math.min(90, all.length);
    const step = Math.max(1, Math.floor(all.length / samples));
    const picked = all.filter((_, index) => index % step === 0).slice(0, samples);
    let total = 0;
    let counted = 0;
    let next = 0;
    const worker = async () => {
        while (next < picked.length) {
            const task = picked[next];
            next += 1;
            try {
                const response = await fetch(audioUrl(folder, task.surah, task.ayah), { method: 'HEAD' });
                const size = Number(response.headers.get('content-length') ?? 0);
                if (size > 0) {
                    total += size;
                    counted += 1;
                }
            } catch {
                /* skip an ayah that will not answer */
            }
        }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
    if (!counted) return 0;
    const estimate = Math.round((total / counted) * all.length);
    cached[folder] = estimate;
    try {
        localStorage.setItem(RECITER_BYTES_KEY, JSON.stringify(cached));
    } catch {
        /* ignore */
    }
    return estimate;
}

export function reciterBusy(): boolean {
    return Boolean(run && !run.paused && !run.cancelled);
}

/** Downloads one surah's missing ayat into the store, and marks it only when all of it is there. */
async function storeSurah(folder: string, surah: number, count: number, job: { bytes: number; ayatDone: number }): Promise<'done' | 'partial' | 'empty' | 'stopped'> {
    let store: Cache | null = null;
    try {
        store = await caches.open(STORE);
    } catch {
        return 'empty';
    }
    const sizes = new Array<number>(count).fill(0);
    let missing = 0;
    const attempt = async (ayat: number[]) => {
        let next = 0;
        let failed = 0;
        const worker = async () => {
            while (next < ayat.length) {
                if (!run || run.paused || run.cancelled) return;
                const ayah = ayat[next];
                next += 1;
                const url = audioUrl(folder, surah, ayah);
                try {
                    const already = await store!.match(url);
                    if (already) {
                        const size = (await already.clone().blob()).size;
                        sizes[ayah - 1] = size;
                        job.ayatDone += 1;
                        job.bytes += size;
                        continue;
                    }
                    const response = await fetch(url);
                    if (!response.ok) throw new Error('audio');
                    const blob = await response.blob();
                    await store!.put(url, new Response(blob, { headers: { 'content-type': 'audio/mpeg' } }));
                    sizes[ayah - 1] = blob.size;
                    job.ayatDone += 1;
                    job.bytes += blob.size;
                    emit();
                } catch {
                    failed += 1;
                }
            }
        };
        await Promise.all([worker(), worker(), worker()]);
        return failed;
    };
    const all: number[] = [];
    for (let ayah = 1; ayah <= count; ayah += 1) all.push(ayah);
    let failed = await attempt(all);
    if (failed > 0) {
        const retry: number[] = [];
        for (let ayah = 1; ayah <= count; ayah += 1) if (!sizes[ayah - 1]) retry.push(ayah);
        failed = await attempt(retry);
    }
    missing = failed;
    if (!run || run.paused || run.cancelled) return 'stopped';
    if (missing > 0) {
        const storedBytes = sizes.reduce((sum, size) => sum + size, 0);
        if (storedBytes === 0) return 'empty';
        rememberKeeps(folder, surah, count);
        const partial = manifest();
        partial[offlineKey(folder, surah)] = { folder, surah, bytes: storedBytes, count, at: Date.now(), missing };
        writeJson(MANIFEST_KEY, partial);
        return 'partial';
    }
    rememberKeeps(folder, surah, count);
    const bitrate = folderBitrate(folder);
    if (bitrate > 0) writeSurahTimes(folder, surah, sizes.map((size) => (size * 8) / bitrate));
    const current = manifest();
    current[offlineKey(folder, surah)] = { folder, surah, bytes: sizes.reduce((sum, size) => sum + size, 0), count, at: Date.now() };
    writeJson(MANIFEST_KEY, current);
    return 'done';
}

/** Downloads a sheikh's whole recitation, surah by surah, and picks up where it stopped. */
export async function startReciterDownload(folder: string, counts: Record<number, number>): Promise<void> {
    if (reciterBusy()) return;
    run = { paused: false, cancelled: false };
    const totalAyat = Object.values(counts).reduce((sum, count) => sum + count, 0);
    const previous = reciterJob();
    const job: ReciterJob =
        previous && previous.folder === folder && previous.state !== 'failed'
            ? { ...previous, state: 'working' }
            : { kind: 'reciter', folder, surah: 1, surahsDone: 0, ayatDone: 0, bytes: 0, state: 'working' };
    saveReciterJob(job);
    emit();
    for (let surah = job.surah; surah <= 114; surah += 1) {
        if (!run || run.paused || run.cancelled) break;
        job.surah = surah;
        saveReciterJob(job);
        emit();
        const count = counts[surah] ?? 0;
        if (!count) continue;
        const outcome = await storeSurah(folder, surah, count, job);
        if (outcome === 'done') {
            job.surahsDone += 1;
            saveReciterJob(job);
            emit();
        } else if (outcome === 'partial') {
            // most of it arrived: keep going and remember that this surah needs finishing
            job.surahsDone += 1;
            job.skipped = (job.skipped ?? 0) + 1;
            saveReciterJob(job);
            emit();
        } else if (outcome === 'stopped') {
            break;
        } else if (run && !run.paused && !run.cancelled) {
            // nothing of this surah arrived: the connection is the problem, so stop and let him resume
            job.state = 'paused';
            saveReciterJob(job);
            emit();
            run = null;
            return;
        }
    }
    if (!run || run.cancelled) {
        saveReciterJob(null);
        run = null;
        emit();
        return;
    }
    if (run.paused) {
        job.state = 'paused';
        saveReciterJob(job);
        run = null;
        emit();
        return;
    }
    // every surah checked: if they are all stored, there is nothing left to remember
    const kept = manifest();
    const missing = Object.values(counts).some((_, index) => !kept[offlineKey(folder, index + 1)]);
    saveReciterJob(missing ? { ...job, state: 'paused' } : null);
    if (!missing) job.ayatDone = totalAyat;
    run = null;
    emit();
}

export function pauseReciterDownload() {
    if (run) run.paused = true;
    const job = reciterJob();
    if (job) saveReciterJob({ ...job, state: 'paused' });
    emit();
}

export function cancelReciterDownload() {
    if (run) run.cancelled = true;
    saveReciterJob(null);
    run = null;
    emit();
}

export async function deleteReciter(folder: string, counts: Record<number, number>): Promise<void> {
    cancelReciterDownload();
    const current = manifest();
    for (const [key, entry] of Object.entries(current)) {
        if (entry.folder !== folder) continue;
        await deleteSurah(folder, entry.surah, counts[entry.surah] ?? entry.count);
        delete current[key];
    }
    writeJson(MANIFEST_KEY, current);
    emit();
}
