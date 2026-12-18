/** Prayer-time audio: the fifteen-minute reminder, the adhan, and the dua after it. */
import { useEffect, useRef, useState } from 'react';
import { FIVE, PRAYER_NAMES, prayerHours, type PrayerKey } from './prayer';
import { settingsZone, useSettings } from './settings';

export type Muezzin = { id: string; name: string; note: string; url: string };

/** The adhan that plays with no internet at all: a CC0 recording bundled in the app.
 *  Source: «The Adhan - Muslim Call to Prayer - Aaqib Azeez» on Wikimedia Commons,
 *  CC0 1.0 (public domain dedication), https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3
 *  Trimmed to mono 48 kbps (520 KB) so it can ship inside the app. */
export const OFFLINE_ADHAN = './assets/adhan/adhan-azeez.mp3';

/** The Cairo recordings from archive.org need internet every time, so they are marked as such. */
export const ADHANS: Muezzin[] = [
    {
        id: 'offline',
        name: 'أذان محفوظ في التطبيق',
        note: 'بيشتغل من غير نت',
        url: OFFLINE_ADHAN,
    },
    {
        id: 'basit',
        name: 'عبد الباسط عبد الصمد',
        note: 'أذان القاهرة · بيحتاج نت',
        url: 'https://archive.org/download/Athan_Mawsoa_mp3/025.mp3',
    },
    {
        id: 'rifat',
        name: 'محمد رفعت',
        note: 'أذان القاهرة · بيحتاج نت',
        url: 'https://archive.org/download/Athan_Mawsoa_mp3/026.mp3',
    },
    {
        id: 'husary',
        name: 'محمود خليل الحصري',
        note: 'أذان القاهرة · بيحتاج نت',
        url: 'https://archive.org/download/Athan_Mawsoa_mp3/028.mp3',
    },
    {
        id: 'banna',
        name: 'محمد علي البنا',
        note: 'أذان القاهرة · بيحتاج نت',
        url: 'https://archive.org/download/Athan_Mawsoa_mp3/027.mp3',
    },
];

export const DUA_SRC = 'https://archive.org/download/by_hassan_cha3raoui/sharawy_doaa_24.mp3';

export function adhanById(id: string): Muezzin {
    return ADHANS.find((item) => item.id === id) ?? ADHANS[0];
}

export type PrayerAudio = {
    muezzin: string;
    remind: Record<string, boolean>;
    adhan: Record<string, boolean>;
    dua: Record<string, boolean>;
    volume: number;
};

const KEY = 'deen.prayerAudio.v1';

export const PRAYER_AUDIO_DEFAULTS: PrayerAudio = {
    muezzin: 'basit',
    remind: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    adhan: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    dua: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    volume: 0.8,
};

export function readPrayerAudio(): PrayerAudio {
    try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return PRAYER_AUDIO_DEFAULTS;
        const parsed = JSON.parse(raw) as Partial<PrayerAudio>;
        return {
            muezzin: typeof parsed.muezzin === 'string' ? parsed.muezzin : PRAYER_AUDIO_DEFAULTS.muezzin,
            remind: { ...PRAYER_AUDIO_DEFAULTS.remind, ...(parsed.remind ?? {}) },
            adhan: { ...PRAYER_AUDIO_DEFAULTS.adhan, ...(parsed.adhan ?? {}) },
            dua: { ...PRAYER_AUDIO_DEFAULTS.dua, ...(parsed.dua ?? {}) },
            volume: typeof parsed.volume === 'number' ? parsed.volume : PRAYER_AUDIO_DEFAULTS.volume,
        };
    } catch {
        return PRAYER_AUDIO_DEFAULTS;
    }
}

export function writePrayerAudio(value: PrayerAudio) {
    try {
        localStorage.setItem(KEY, JSON.stringify(value));
    } catch {
        /* storage blocked */
    }
}

const firedKey = 'deen.prayerAudio.fired.v1';

function firedToday(): Set<string> {
    try {
        const raw = localStorage.getItem(firedKey);
        if (!raw) return new Set();
        const parsed = JSON.parse(raw) as { day: string; keys: string[] };
        const today = new Date().toDateString();
        return parsed.day === today ? new Set(parsed.keys) : new Set();
    } catch {
        return new Set();
    }
}

function markFired(key: string) {
    try {
        const today = new Date().toDateString();
        const keys = [...firedToday(), key];
        localStorage.setItem(firedKey, JSON.stringify({ day: today, keys }));
    } catch {
        /* ignore */
    }
}

/* One preview element for the whole app, so a tap can never stack a second adhan on top. */
let preview: HTMLAudioElement | null = null;

export function stopPreview() {
    if (!preview) return;
    preview.pause();
    preview.currentTime = 0;
}

/** True while the adhan that is playing is the bundled recording rather than his chosen one. */
let usingFallback = false;
export const adhanIsFallback = () => usingFallback;

/** Plays the preview, or stops it if it is already playing. Returns whether it is now playing.
 *  If his chosen recording cannot be reached (no internet), the bundled one plays instead,
 *  so the adhan still sounds — the card says when that happened. */
export function togglePreview(url: string, volume: number, fallbackUrl: string = OFFLINE_ADHAN): boolean {
    if (!preview) preview = new Audio();
    const element = preview;
    if (!element.paused) {
        element.pause();
        element.currentTime = 0;
        usingFallback = false;
        return false;
    }
    const play = (source: string, isFallback: boolean) => {
        usingFallback = isFallback;
        if (element.src !== source) element.src = source;
        element.volume = volume;
        element.currentTime = 0;
        void element.play().catch(() => {
            if (!isFallback && source !== fallbackUrl) play(fallbackUrl, true);
        });
    };
    play(url, false);
    if (url !== fallbackUrl) {
        element.addEventListener(
            'error',
            () => {
                if (!usingFallback) play(fallbackUrl, true);
            },
            { once: true },
        );
    }
    return true;
}

export function useAudioPreview() {
    const [playing, setPlaying] = useState(false);
    useEffect(() => {
        const element = preview;
        if (!element) return undefined;
        const onEnd = () => setPlaying(false);
        const onPause = () => setPlaying(false);
        const onPlay = () => setPlaying(true);
        element.addEventListener('ended', onEnd);
        element.addEventListener('pause', onPause);
        element.addEventListener('play', onPlay);
        return () => {
            element.removeEventListener('ended', onEnd);
            element.removeEventListener('pause', onPause);
            element.removeEventListener('play', onPlay);
        };
    }, []);
    return {
        playing,
        toggle: (url: string, volume: number) => {
            const now = togglePreview(url, volume);
            setPlaying(now);
        },
    };
}

/** Speaks the reminder in Arabic, naming the prayer. */
function speakReminder(prayer: PrayerKey, volume: number) {
    if (typeof speechSynthesis === 'undefined') return false;
    try {
        const utterance = new SpeechSynthesisUtterance(`اقتربت صلاة ${PRAYER_NAMES[prayer]}`);
        utterance.lang = 'ar-EG';
        utterance.volume = volume;
        speechSynthesis.speak(utterance);
        return true;
    } catch {
        return false;
    }
}

/**
 * Watches the clock while the app is open (or in the background) and plays the three
 * pieces at their times. A closed app cannot do this; a notification is the fallback.
 */
export function usePrayerAudioEngine() {
    const { settings } = useSettings();
    const audio = useRef<HTMLAudioElement | null>(null);
    const queue = useRef<'adhan' | 'dua' | null>(null);

    useEffect(() => {
        const element = new Audio();
        element.preload = 'auto';
        audio.current = element;
        const onEnded = () => {
            if (queue.current === 'dua') {
                queue.current = null;
                return;
            }
            const next = readPrayerAudio();
            const last = element.dataset.prayer as PrayerKey | undefined;
            if (last && next.dua[last]) {
                queue.current = 'dua';
                element.src = DUA_SRC;
                element.volume = next.volume;
                void element.play().catch(() => undefined);
            }
        };
        element.addEventListener('ended', onEnded);
        return () => {
            element.removeEventListener('ended', onEnded);
            element.pause();
            audio.current = null;
        };
    }, []);

    useEffect(() => {
        const notify = (title: string, body: string) => {
            try {
                if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                    new Notification(title, { body, icon: './icon-192.png' });
                }
            } catch {
                /* notifications unavailable */
            }
        };

        const check = () => {
            const now = new Date();
            const config = readPrayerAudio();
            const zone = settingsZone(settings);
            const hours = prayerHours(now, settings, settings.method, settings.asr, zone);
            const fired = firedToday();
            for (const prayer of FIVE) {
                const at = new Date(now);
                const value = hours[prayer];
                const h = Math.floor(value);
                const m = Math.round((value - h) * 60);
                at.setHours(h, m, 0, 0);
                const remindAt = at.getTime() - 15 * 60 * 1000;
                const nowMs = now.getTime();
                const remindKey = `${prayer}:remind:${at.toDateString()}`;
                const adhanKey = `${prayer}:adhan:${at.toDateString()}`;
                if (config.remind[prayer] && !fired.has(remindKey) && nowMs >= remindAt && nowMs < remindAt + 60 * 1000) {
                    markFired(remindKey);
                    const spoke = speakReminder(prayer, config.volume);
                    if (!spoke || document.hidden) notify(`اقتربت صلاة ${PRAYER_NAMES[prayer]}`, 'باقي ربع ساعة على الأذان.');
                }
                if (config.adhan[prayer] && !fired.has(adhanKey) && nowMs >= at.getTime() && nowMs < at.getTime() + 60 * 1000) {
                    markFired(adhanKey);
                    const element = audio.current;
                    if (element) {
                        stopPreview();
                        element.dataset.prayer = prayer;
                        queue.current = 'adhan';
                        element.src = adhanById(config.muezzin).url;
                        element.volume = config.volume;
                        void element.play().catch(() => {
                            notify(`حان الآن وقت صلاة ${PRAYER_NAMES[prayer]}`, 'افتح التطبيق لتسمع الأذان والدعاء.');
                        });
                    }
                    if (document.hidden) notify(`حان الآن وقت صلاة ${PRAYER_NAMES[prayer]}`, 'افتح التطبيق لتسمع الأذان.');
                }
            }
        };

        check();
        const timer = window.setInterval(check, 20000);
        return () => window.clearInterval(timer);
    }, [settings]);
}

export function askNotificationPermission() {
    try {
        if (typeof Notification === 'undefined') return;
        if (Notification.permission === 'default') void Notification.requestPermission();
    } catch {
        /* ignore */
    }
}
