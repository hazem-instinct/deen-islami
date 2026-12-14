import { useLocalState } from '../shim';

export type Tasbih = { dhikr: string; count: number; target: number; rounds: number };
export const TASBIH_DEFAULTS: Tasbih = { dhikr: 'subhan', count: 0, target: 33, rounds: 0 };

export function useTasbih() {
    const [stored, setStored, saved] = useLocalState<Partial<Tasbih>>('deen.tasbih.v1', TASBIH_DEFAULTS);
    const value: Tasbih = { ...TASBIH_DEFAULTS, ...(stored ?? {}) };
    const update = (patch: Partial<Tasbih>) => setStored({ ...value, ...patch });
    return { value, update, saved: saved ?? {} };
}

export type Khatma = { pages: number; daily: number; day: string; todayPages: number };
export const KHATMA_DEFAULTS: Khatma = { pages: 0, daily: 20, day: '', todayPages: 0 };

/** The day the counters belong to, so a new day starts from zero without a timer. */
export function todayKey(date = new Date()) {
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}
export const TOTAL_PAGES = 604;
// End page of each of the thirty juz in the Madani mushaf.
export const JUZ_ENDS = [22, 42, 62, 82, 102, 122, 142, 162, 182, 202, 222, 242, 262, 282, 302, 322, 342, 362, 382, 402, 422, 442, 462, 482, 502, 522, 542, 562, 582, 604];

export function useKhatma() {
    const [stored, setStored, saved] = useLocalState<Partial<Khatma>>('deen.khatma.v1', KHATMA_DEFAULTS);
    const value: Khatma = { ...KHATMA_DEFAULTS, ...(stored ?? {}) };
    const update = (patch: Partial<Khatma>) => setStored({ ...value, ...patch });
    /** Counts a page as read today and keeps the khatma position at the furthest page. */
    const markRead = (page: number) => {
        const day = todayKey();
        const todayPages = (value.day === day ? value.todayPages : 0) + 1;
        setStored({ ...value, day, todayPages, pages: Math.max(value.pages, page) });
    };
    return { value, update, markRead, saved: saved ?? {} };
}

export type MemoriseChoice = { surah: number; ayah: number; reciter: string };
export const MEMORISE_DEFAULTS: MemoriseChoice = { surah: 1, ayah: 1, reciter: 'alafasy' };

export function useMemorise() {
    const [stored, setStored, saved] = useLocalState<Partial<MemoriseChoice>>('deen.memorise.v1', MEMORISE_DEFAULTS);
    const value: MemoriseChoice = { ...MEMORISE_DEFAULTS, ...(stored ?? {}) };
    const update = (patch: Partial<MemoriseChoice>) => setStored({ ...value, ...patch });
    return { value, update, saved: saved ?? {} };
}

export type MushafSpot = { surah: number; ayah: number; reciter: string };
export const MUSHAF_DEFAULTS: MushafSpot = { surah: 1, ayah: 1, reciter: 'alafasy' };

export function useMushaf() {
    const [stored, setStored, saved] = useLocalState<Partial<MushafSpot>>('deen.mushaf.v1', MUSHAF_DEFAULTS);
    const value: MushafSpot = { ...MUSHAF_DEFAULTS, ...(stored ?? {}) };
    const update = (patch: Partial<MushafSpot>) => setStored({ ...value, ...patch });
    return { value, update, saved: saved ?? {} };
}

export type ListenSpot = { surah: number; ayah: number };
export const LISTEN_DEFAULTS: ListenSpot = { surah: 1, ayah: 1 };

export function useListenSpot() {
    const [stored, setStored, saved] = useLocalState<Partial<ListenSpot>>('deen.listen.v1', LISTEN_DEFAULTS);
    const value: ListenSpot = { ...LISTEN_DEFAULTS, ...(stored ?? {}) };
    const update = (patch: Partial<ListenSpot>) => setStored({ ...value, ...patch });
    return { value, update, saved: saved ?? {} };
}
