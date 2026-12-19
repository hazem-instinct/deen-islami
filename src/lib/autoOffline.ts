/** The first download نسائم does by itself: the tafsir of every surah and the three hadith
 *  books he opens most. It starts on the first open with a connection, carries on where it
 *  stopped when a download was cut, and never asks him to press anything.
 *
 *  Size, measured from the files themselves: tafsir ٨٫٣ ميجا, البخاري ٨٫٥, مسلم ٧٫٥,
 *  الموطأ ١٫٨ — ٢٦ ميجا في المرة الأولى. الباقي بيفضل بزر «نزّل» لحد ما حازم يوافق على
 *  الزيادة فوق حد الـ٣٠ ميجا اللي هو حاطه. */
import { useEffect, useState } from 'react';
import { READABLE, collectionById, download, storedMap } from './hadith';

/* everything the app can read: the seven collections and the ten single books. حازم فتح المساحة
   في ١٩ ديسمبر، فمفيش سبب يخلّي أي كتاب يستنى زر. */
export const CORE_BOOKS = READABLE.map((book) => book.id);
const TAFSIR_CACHE = 'deen-tafsir-ibnkathir-v1';
const TAFSIR_FLAG = 'deen.prefetch.tafsir.v1';
const DONE_KEY = 'deen.autokit.v1';
/* a book is ~٦ ميجا and a surah's tafsir ~٧٠ ك.ب, so the bar weighs them the way the
   connection spends its time: a book counts as thirty surahs */
const BOOK_UNITS = 30;
const TOTAL_UNITS = 114 + CORE_BOOKS.length * BOOK_UNITS;

export type KitPhase = 'idle' | 'tafsir' | 'books' | 'waiting' | 'done';
export type KitState = {
    phase: KitPhase;
    done: number;
    total: number;
    label: string;
    percent: number;
    offline: boolean;
};

const pad = (n: number) => String(n).padStart(3, '0');

let state: KitState = { phase: 'idle', done: 0, total: TOTAL_UNITS, label: '', percent: 0, offline: false };
let running = false;
const listeners = new Set<() => void>();

function set(next: Partial<KitState>) {
    state = { ...state, ...next };
    const percent = state.total > 0 ? Math.min(100, Math.round((state.done / state.total) * 100)) : 0;
    state = { ...state, percent };
    for (const listener of listeners) listener();
}

export function kitState(): KitState {
    return state;
}

export function subscribeKit(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useKit(): KitState {
    const [, force] = useState(0);
    useEffect(() => {
        const off = subscribeKit(() => force((value) => value + 1));
        return off;
    }, []);
    return state;
}

function finishedBefore(): boolean {
    try {
        return localStorage.getItem(DONE_KEY) === 'true';
    } catch {
        return false;
    }
}

function markFinished() {
    try {
        localStorage.setItem(DONE_KEY, 'true');
    } catch {
        /* the cache itself is the real record */
    }
}

const online = () => {
    try {
        return navigator.onLine !== false;
    } catch {
        return true;
    }
};

async function fetchTafsir(step: () => void): Promise<boolean> {
    if (typeof caches === 'undefined') return false;
    let cache: Cache;
    try {
        cache = await caches.open(TAFSIR_CACHE);
    } catch {
        return false;
    }
    for (let surah = 1; surah <= 114; surah += 1) {
        const url = `./assets/tafsir/ibnkathir/${pad(surah)}.json`;
        try {
            const hit = await cache.match(url);
            if (!hit) {
                set({ phase: 'tafsir', label: 'التفسير' });
                const response = await fetch(url);
                if (!response.ok) return false;
                await cache.put(url, response.clone());
            }
            step();
        } catch {
            return false;
        }
    }
    try {
        localStorage.setItem(TAFSIR_FLAG, 'true');
    } catch {
        /* ignore */
    }
    return true;
}

async function fetchBooks(step: () => void): Promise<boolean> {
    for (const id of CORE_BOOKS) {
        const stored = storedMap()[id];
        if (stored) {
            step();
            continue;
        }
        set({ phase: 'books', label: collectionById(id)?.name ?? '' });
        try {
            await download(id);
            for (let unit = 0; unit < BOOK_UNITS; unit += 1) step();
        } catch {
            return false;
        }
    }
    return true;
}

/** Starts, or carries on with, the first download. Safe to call on every open. */
export function startAutoOffline() {
    if (running) return;
    if (finishedBefore()) {
        set({ phase: 'done', done: TOTAL_UNITS, label: '' });
        return;
    }
    running = true;
    const run = async () => {
        if (!online()) {
            set({ phase: 'waiting', offline: true });
            running = false;
            return;
        }
        /* the count starts from what is already on the device, so a resumed run shows real progress */
        let done = 0;
        const step = () => {
            done += 1;
            set({ done, offline: false });
        };
        const tafsirOk = await fetchTafsir(step);
        if (!tafsirOk) {
            set({ phase: 'waiting', offline: !online() });
            running = false;
            return;
        }
        const booksOk = await fetchBooks(step);
        if (!booksOk) {
            set({ phase: 'waiting', offline: !online() });
            running = false;
            return;
        }
        set({ phase: 'done', done: TOTAL_UNITS, label: '' });
        markFinished();
        running = false;
    };
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
    window.setTimeout(() => {
        if (idle) idle(() => void run(), { timeout: 8000 });
        else void run();
    }, 4000);
}
