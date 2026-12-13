const cache = new Map<string, string>();

export function audioUrl(folder: string, surah: number, ayah: number) {
    const pad = (value: number) => String(value).padStart(3, '0');
    return `https://everyayah.com/data/${folder}/${pad(surah)}${pad(ayah)}.mp3`;
}

/** The ayah's recitation as a local blob URL, fetched once per reciter and ayah. */
export async function loadAyah(folder: string, surah: number, ayah: number) {
    const key = `${folder}:${surah}:${ayah}`;
    const ready = cache.get(key);
    if (ready) return ready;
    const response = await fetch(audioUrl(folder, surah, ayah));
    if (!response.ok) throw new Error('audio');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    cache.set(key, url);
    return url;
}
