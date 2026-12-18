// Word-level recitation check.
//
// The browser turns speech into text, this module compares that text with the ayah word by
// word, and the screen marks what was said right, wrong or missed. It checks words only:
// it cannot hear tajweed, makharij or a letter pronounced in the wrong place.
import { useCallback, useEffect, useRef, useState } from 'react';

export type WordState = 'ok' | 'wrong' | 'missed';

export type WordMark = { text: string; state: WordState };

export type CheckResult = {
    marks: WordMark[];
    total: number;
    correct: number;
    wrong: number;
    missed: number;
    extra: string[];
    score: number;
    heard: string;
};

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08E1\u08E3-\u08FF\uFEFF]/g;
const PUNCTUATION = /[\u060C\u061B\u061F\u066B\u066C\u06D4.,!?؟؛:«»"'\u06DD\u06DE]/g;

/** Arabic as it is compared: no diacritics, one shape for alef, hamza, ta marbuta and alef maqsura. */
export function normalizeArabic(input: string): string {
    return input
        .replace(DIACRITICS, '')
        .replace(/\u0640/g, '')
        .replace(/[\u0622\u0623\u0625\u0627\u0671\u0672\u0673]/g, '\u0627')
        .replace(/\u0624/g, '\u0648')
        .replace(/[\u0626\u0649\u064A]/g, '\u064A')
        .replace(/\u0629/g, '\u0647')
        // a standalone hamza carries no sound of its own here, and the Uthmani text
        // writes some alef forms with one (ءامنوا) that a transcript never has
        .replace(/\u0621/g, '')
        .replace(/[\u06CC\u0649]/g, '\u064A')
        .replace(/[\u200B-\u200F\uFEFF]/g, '')
        .replace(PUNCTUATION, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}


/** Edit distance, stopping early once it passes `cap`. */
export function editDistance(a: string, b: string, cap = 3): number {
    if (a === b) return 0;
    const la = a.length;
    const lb = b.length;
    if (Math.abs(la - lb) > cap) return cap + 1;
    let prev: number[] = [];
    for (let j = 0; j <= lb; j += 1) prev[j] = j;
    for (let i = 1; i <= la; i += 1) {
        const row: number[] = [i];
        let best = i;
        for (let j = 1; j <= lb; j += 1) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
            if (row[j] < best) best = row[j];
        }
        if (best > cap) return cap + 1;
        prev = row;
    }
    return prev[lb];
}

/**
 * Whether two normalised words are the same word for the purpose of a recitation check.
 * Recognition writes a letter or two differently often enough that an exact match marks a
 * correct recitation wrong, so a near miss is accepted: one letter in a short word, two in
 * a long one. Anything further apart stays a different word.
 */
export function wordsMatch(a: string, b: string): boolean {
    if (a === b) return true;
    if (!a || !b) return false;
    // a different first letter is a different word: يعلمون and تعلمون are not a spelling slip
    if (a[0] !== b[0]) return false;
    const shortest = Math.min(a.length, b.length);
    if (shortest < 3) return false;
    const cap = shortest >= 8 ? 2 : 1;
    return editDistance(a, b, cap) <= cap;
}

type Token = { text: string; key: string };

/** Words of a text, each keeping the shape it is shown in and the shape it is compared in. */
export function tokenize(text: string): Token[] {
    return text
        .split(/\s+/)
        .map((word) => ({ text: word, key: normalizeArabic(word).replace(/\s+/g, '') }))
        .filter((word) => word.key.length > 0);
}

/**
 * Compares what was recited with the ayah. Words that line up in order are right; a word
 * said in place of an ayah word is wrong; an ayah word with nothing said in its place is
 * missed; anything said beyond the ayah is extra.
 */
export function checkRecitation(verse: string, transcript: string): CheckResult {
    const target = tokenize(verse);
    const said = tokenize(transcript);
    const n = target.length;
    const m = said.length;

    const table: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i -= 1) {
        for (let j = m - 1; j >= 0; j -= 1) {
            table[i][j] = wordsMatch(target[i].key, said[j].key) ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
        }
    }

    const marks: WordMark[] = target.map((word) => ({ text: word.text, state: 'missed' as WordState }));
    const unmatchedVerse: number[] = [];
    const extra: Token[] = [];
    let i = 0;
    let j = 0;
    let correct = 0;
    while (i < n && j < m) {
        if (wordsMatch(target[i].key, said[j].key)) {
            marks[i].state = 'ok';
            correct += 1;
            i += 1;
            j += 1;
        } else if (table[i + 1][j] >= table[i][j + 1]) {
            unmatchedVerse.push(i);
            i += 1;
        } else {
            extra.push(said[j]);
            j += 1;
        }
    }
    while (i < n) {
        unmatchedVerse.push(i);
        i += 1;
    }
    while (j < m) {
        extra.push(said[j]);
        j += 1;
    }

    // A missed ayah word with a spoken word standing in its place was said wrong, not skipped.
    const spare = extra.splice(0, Math.min(extra.length, unmatchedVerse.length));
    unmatchedVerse.slice(0, spare.length).forEach((index) => {
        marks[index].state = 'wrong';
    });

    const wrong = marks.filter((mark) => mark.state === 'wrong').length;
    const missed = marks.filter((mark) => mark.state === 'missed').length;
    return {
        marks,
        total: n,
        correct,
        wrong,
        missed,
        extra: extra.map((word) => word.text),
        score: n === 0 ? 0 : Math.round((correct / n) * 100),
        heard: transcript.trim(),
    };
}

export type ReciteState =
    | { status: 'idle' }
    | { status: 'unsupported' }
    | { status: 'denied' }
    | { status: 'listening'; interim: string; heard: string }
    | { status: 'empty' }
    | { status: 'result'; result: CheckResult }
    | { status: 'failed'; message: string };

type Recognition = {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    maxAlternatives: number;
    start: () => void;
    stop: () => void;
    abort: () => void;
    onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
    onerror: ((event: { error: string }) => void) | null;
    onend: (() => void) | null;
};

function recognitionCtor(): (new () => Recognition) | null {
    if (typeof window === 'undefined') return null;
    const scope = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    return scope.SpeechRecognition || scope.webkitSpeechRecognition || null;
}

export function speechSupported(): boolean {
    return recognitionCtor() !== null;
}

const LISTEN_LIMIT_MS = 40000;

/** Records one attempt through the browser's speech recognition and checks it against the ayah. */
export function useRecitation(verse: string) {
    const [state, setState] = useState<ReciteState>({ status: 'idle' });
    const recognition = useRef<Recognition | null>(null);
    const heard = useRef('');
    const timer = useRef<number | null>(null);
    const verseRef = useRef(verse);
    verseRef.current = verse;

    const clearTimer = () => {
        if (timer.current !== null) {
            window.clearTimeout(timer.current);
            timer.current = null;
        }
    };

    const finish = useCallback((text: string) => {
        clearTimer();
        const clean = text.trim();
        if (!clean) {
            setState({ status: 'empty' });
            return;
        }
        setState({ status: 'result', result: checkRecitation(verseRef.current, clean) });
    }, []);

    const stop = useCallback(() => {
        clearTimer();
        try {
            recognition.current?.stop();
        } catch {
            finish(heard.current);
        }
    }, [finish]);

    useEffect(
        () => () => {
            clearTimer();
            try {
                recognition.current?.abort();
            } catch {
                /* already gone */
            }
        },
        [],
    );

    // a new ayah is a new attempt
    useEffect(() => {
        setState({ status: 'idle' });
    }, [verse]);

    const start = useCallback(() => {
        const Ctor = recognitionCtor();
        if (!Ctor) {
            setState({ status: 'unsupported' });
            return;
        }
        heard.current = '';
        const next = new Ctor();
        next.lang = 'ar-EG';
        next.continuous = true;
        next.interimResults = true;
        next.maxAlternatives = 1;
        let closed = false;
        const close = (text: string) => {
            if (closed) return;
            closed = true;
            finish(text);
        };
        next.onresult = (event) => {
            let interim = '';
            for (let index = event.resultIndex; index < event.results.length; index += 1) {
                const result = event.results[index];
                const text = result[0]?.transcript ?? '';
                if (result.isFinal) heard.current = `${heard.current} ${text}`;
                else interim = `${interim} ${text}`;
            }
            setState({ status: 'listening', interim: interim.trim(), heard: heard.current.trim() });
        };
        next.onerror = (event) => {
            const code = event.error;
            if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
                closed = true;
                clearTimer();
                setState({ status: 'denied' });
                return;
            }
            if (code === 'no-speech') {
                close('');
                return;
            }
            if (code === 'aborted') {
                close(heard.current);
                return;
            }
            closed = true;
            clearTimer();
            setState({
                status: 'failed',
                message:
                    typeof navigator !== 'undefined' && navigator.onLine === false
                        ? 'لا يوجد اتصال إنترنت'
                        : 'التعرف على الكلام وقف. جرّب تاني، أو استخدم «سجّل صوتك» واسمع نفسك.',
            });
        };
        next.onend = () => close(heard.current);
        recognition.current = next;
        try {
            next.start();
            setState({ status: 'listening', interim: '', heard: '' });
            clearTimer();
            timer.current = window.setTimeout(() => stop(), LISTEN_LIMIT_MS);
        } catch {
            setState({ status: 'failed', message: 'مقدرتش أبدأ التعرف على الكلام. جرّب تاني.' });
        }
    }, [finish, stop]);

    return { state, start, stop };
}

export type ListenState =
    | { status: 'idle' }
    | { status: 'listening'; interim: string; heard: string }
    | { status: 'denied' }
    | { status: 'failed'; message: string }
    | { status: 'heard'; transcript: string }
    | { status: 'empty' };

/** One listening session, with the transcript handed back rather than compared. */
export function useListen() {
    const [state, setState] = useState<ListenState>({ status: 'idle' });
    const recognition = useRef<Recognition | null>(null);
    const heard = useRef('');
    const timer = useRef<number | null>(null);

    const clearTimer = () => {
        if (timer.current !== null) {
            window.clearTimeout(timer.current);
            timer.current = null;
        }
    };

    const stop = useCallback(() => {
        clearTimer();
        const text = heard.current.trim();
        try {
            recognition.current?.stop();
        } catch {
            setState(text ? { status: 'heard', transcript: text } : { status: 'empty' });
        }
    }, []);

    useEffect(
        () => () => {
            clearTimer();
            try {
                recognition.current?.abort();
            } catch {
                /* already gone */
            }
        },
        [],
    );

    const start = useCallback(() => {
        const Ctor = recognitionCtor();
        if (!Ctor) {
            setState({ status: 'failed', message: 'المتصفح ده مش بيدعم تحويل الكلام لنص، فالتصحيح مش متاح عليه.' });
            return;
        }
        heard.current = '';
        const next = new Ctor();
        next.lang = 'ar-EG';
        next.continuous = true;
        next.interimResults = true;
        next.maxAlternatives = 1;
        let closed = false;
        const close = (text: string) => {
            if (closed) return;
            closed = true;
            clearTimer();
            const clean = text.trim();
            setState(clean ? { status: 'heard', transcript: clean } : { status: 'empty' });
        };
        next.onresult = (event) => {
            let interim = '';
            for (let index = event.resultIndex; index < event.results.length; index += 1) {
                const result = event.results[index];
                const text = result[0]?.transcript ?? '';
                if (result.isFinal) heard.current = `${heard.current} ${text}`;
                else interim = `${interim} ${text}`;
            }
            setState({ status: 'listening', interim: interim.trim(), heard: heard.current.trim() });
        };
        next.onerror = (event) => {
            const code = event.error;
            if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
                closed = true;
                clearTimer();
                setState({ status: 'denied' });
                return;
            }
            if (code === 'no-speech') {
                close('');
                return;
            }
            if (code === 'aborted') {
                close(heard.current);
                return;
            }
            closed = true;
            clearTimer();
            setState({ status: 'failed', message: 'التعرف على الكلام وقف. جرّب تاني.' });
        };
        next.onend = () => close(heard.current);
        recognition.current = next;
        try {
            next.start();
            setState({ status: 'listening', interim: '', heard: '' });
            clearTimer();
            timer.current = window.setTimeout(() => stop(), LISTEN_LIMIT_MS);
        } catch {
            setState({ status: 'failed', message: 'مقدرتش أبدأ التعرف على الكلام. جرّب تاني.' });
        }
    }, [stop]);

    return { state, start, stop };
}
