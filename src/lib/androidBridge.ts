/** The Android wrapper around the app reads the prayer times from here, so its home-screen
 *  widget can count down to tomorrow's fajr while the app is closed. Seven days go in one call.
 *  A plain browser has no bridge, and nothing in the page may fail because of that. */
import { prayerHours, zoneDate } from './prayer';
import { settingsZone, type Settings } from './settings';

type Day = { date: string; fajr: string; sunrise: string; dhuhr: string; asr: string; maghrib: string; isha: string };
type Bridge = { savePrayerTimes?: (json: string) => void };

const DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

const two = (value: number) => String(value).padStart(2, '0');

/** 24-hour HH:MM in the city's own zone, which is how the wrapper stores it. */
function clock(hours: number): string {
    const total = Math.round(hours * 60);
    const hour = Math.floor(total / 60) % 24;
    const minute = total % 60;
    return `${two(hour)}:${two(minute)}`;
}

let lastSent = '';

export function publishTodayTimes(now: Date, settings: Settings) {
    try {
        const bridge = (window as unknown as { AndroidBridge?: Bridge }).AndroidBridge;
        if (!bridge || typeof bridge.savePrayerTimes !== 'function') return;
        const tz = settingsZone(settings);
        const days: Day[] = [];
        for (let index = 0; index < DAYS; index += 1) {
            const day = new Date(now.getTime() + index * DAY_MS);
            const times = prayerHours(day, settings, settings.method, settings.asr, tz);
            const stamp = zoneDate(day, tz);
            days.push({
                date: `${stamp.year}-${two(stamp.month)}-${two(stamp.day)}`,
                fajr: clock(times.fajr),
                sunrise: clock(times.sunrise),
                dhuhr: clock(times.dhuhr),
                asr: clock(times.asr),
                maghrib: clock(times.maghrib),
                isha: clock(times.isha),
            });
        }
        const json = JSON.stringify({ city: settings.label, tz, days });
        /* the clock ticks every minute; the wrapper only needs a new file when a day rolls over
           or the city or the calculation changes */
        if (json === lastSent) return;
        lastSent = json;
        bridge.savePrayerTimes(json);
    } catch {
        /* the wrapper failing must never take the page with it */
    }
}
