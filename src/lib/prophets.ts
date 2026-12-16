/** The prophets section: the text of each story, and the audio series kept on the device
 *  only when he asks for one episode, never re-hosted. */
import raw from '../data/prophets.json';

export type Level = 'simple' | 'detailed';

export type Para = {
    text: string;
    /** the ayat, the named tafsir or the graded hadith this paragraph rests on */
    sources?: string[];
    /** shown when the material here is not from the Quran, so the reader knows where it came from */
    from?: string;
};

export type Section = { title: string; paras: Para[] };

export type Prophet = {
    id: string;
    name: string;
    simple: string;
    detailed: string;
    ayat: string[];
    audio: number[];
    note?: string;
    /** the full story, section by section; the short text above it stays as the quick entry */
    full?: { intro?: string; sections: Section[] };
    /** the story read aloud from this page's own text, served with the app */
    narration?: { url: string; mb: number; minutes: number };
};

export type Episode = { n: number; title: string; url: string; mb: number; minutes: number };

export const PROPHETS = raw.prophets as Prophet[];
export const TEXT_NOTE = raw.note as string;
export const SERIES = raw.audio as {
    series: string;
    episodes: Episode[];
};

/** The whole series in megabytes, the number he is shown before he starts. */
export const SERIES_MB = SERIES.episodes.reduce((sum, episode) => sum + episode.mb, 0);

export const prophetById = (id: string | undefined) => PROPHETS.find((prophet) => prophet.id === id);
export const episodeByNumber = (n: number) => SERIES.episodes.find((episode) => episode.n === n);

const STORE = 'deen-prophets-audio-v1';
const KEY = 'deen.prophetsAudio.v1';
const LEVEL_KEY = 'deen.prophetsLevel.v1';

export function readLevel(): Level {
    try {
        return localStorage.getItem(LEVEL_KEY) === 'detailed' ? 'detailed' : 'simple';
    } catch {
        return 'simple';
    }
}

export function saveLevel(level: Level) {
    try {
        localStorage.setItem(LEVEL_KEY, level);
    } catch {
        /* storage blocked: the choice still holds for this visit */
    }
}

function readManifest(): Record<string, { bytes: number; at: number }> {
    try {
        const raw = localStorage.getItem(KEY);
        return raw ? (JSON.parse(raw) as Record<string, { bytes: number; at: number }>) : {};
    } catch {
        return {};
    }
}

function writeManifest(next: Record<string, { bytes: number; at: number }>) {
    try {
        localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
        /* the cache itself still holds the audio */
    }
}

/** Which episodes are on the device right now, in bytes, keyed by episode number. */
export function storedEpisodes(): Record<number, number> {
    const map: Record<number, number> = {};
    for (const [key, entry] of Object.entries(readManifest())) map[Number(key)] = entry.bytes;
    return map;
}

export function totalStoredBytes(): number {
    return Object.values(readManifest()).reduce((sum, entry) => sum + (entry.bytes || 0), 0);
}

async function store() {
    return caches.open(STORE);
}

export async function downloadEpisode(episode: Episode, onProgress: (fraction: number) => void): Promise<void> {
    const store_ = await store();
    const already = await store_.match(episode.url);
    if (already) {
        const size = (await already.clone().blob()).size;
        const manifest = readManifest();
        manifest[String(episode.n)] = { bytes: size, at: Date.now() };
        writeManifest(manifest);
        return;
    }
    const response = await fetch(episode.url);
    if (!response.ok || !response.body) throw new Error('audio');
    const total = Number(response.headers.get('content-length') ?? 0) || episode.mb * 1024 * 1024;
    const reader = response.body.getReader();
    const chunks: BlobPart[] = [];
    let received = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
            chunks.push(value);
            received += value.byteLength;
            onProgress(Math.min(1, received / total));
        }
    }
    const blob = new Blob(chunks, { type: 'audio/mpeg' });
    if (blob.size === 0) throw new Error('empty');
    await store_.put(episode.url, new Response(blob, { headers: { 'content-type': 'audio/mpeg' } }));
    const manifest = readManifest();
    manifest[String(episode.n)] = { bytes: blob.size, at: Date.now() };
    writeManifest(manifest);
}

export async function deleteEpisode(episode: Episode): Promise<void> {
    try {
        const store_ = await store();
        await store_.delete(episode.url);
    } catch {
        /* nothing stored */
    }
    const manifest = readManifest();
    delete manifest[String(episode.n)];
    writeManifest(manifest);
}

/** A playable address for an episode: the copy on the device when there is one, the stream
 *  from archive.org otherwise. */
export async function episodeSource(episode: Episode): Promise<{ src: string; local: boolean }> {
    try {
        const store_ = await store();
        const hit = await store_.match(episode.url);
        if (hit) {
            const blob = await hit.blob();
            return { src: URL.createObjectURL(blob), local: true };
        }
    } catch {
        /* fall through to the stream */
    }
    return { src: episode.url, local: false };
}

/** Downloads the whole series, one episode at a time. Anything already on the device is skipped,
 *  so a run that stopped in the middle continues where it stopped. One episode that will not
 *  arrive is retried once and then left for the next run, instead of throwing the run away. */
export async function downloadAllEpisodes(
    onProgress: (progress: { index: number; total: number; bytes: number; failed: number[] }) => void,
): Promise<number[]> {
    const total = SERIES.episodes.length;
    const failed: number[] = [];
    let index = 0;
    for (const episode of SERIES.episodes) {
        index += 1;
        onProgress({ index, total, bytes: totalStoredBytes(), failed: [...failed] });
        try {
            await downloadEpisode(episode, () => undefined);
        } catch {
            await new Promise((resolve) => setTimeout(resolve, 1500));
            try {
                await downloadEpisode(episode, () => undefined);
            } catch {
                failed.push(episode.n);
            }
        }
    }
    onProgress({ index: total, total, bytes: totalStoredBytes(), failed: [...failed] });
    return failed;
}

export async function deleteAllEpisodes(): Promise<void> {
    for (const episode of SERIES.episodes) await deleteEpisode(episode);
}
