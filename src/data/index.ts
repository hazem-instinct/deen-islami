import quranRaw from './quran.json';
import adhkarRaw from './adhkar.json';
import duasRaw from './duas.json';

export type Surah = { n: number; name: string; count: number; ayahs: string[]; basmala: string | null };
export type Dhikr = { text: string; repeat: number };

export const SURAHS = (quranRaw as { surahs: Surah[] }).surahs;
export const ADHKAR = adhkarRaw as { source: string; note: string; morning: Dhikr[]; evening: Dhikr[] };
export const DUAS = duasRaw as { source: string; chapters: { id: number; title: string; items: Dhikr[] }[] };

export function surahByNumber(number: number): Surah {
    return SURAHS.find((surah) => surah.n === number) ?? SURAHS[0];
}

export function ayahText(surah: number, ayah: number): string {
    const found = surahByNumber(surah);
    return found.ayahs[Math.min(Math.max(ayah, 1), found.count) - 1] ?? '';
}

/** Surah name without the case ending, for labels like "سورة البقرة". */
export function surahLabel(name: string): string {
    return name.replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '').replace(/\u0671/g, 'ا');
}
