// Prayer time astronomy: solar declination and equation of time give the sun's
// noon, sunrise/sunset and the twilight angles. Standard method, no network.

const DEG = Math.PI / 180;
const dsin = (d: number) => Math.sin(d * DEG);
const dcos = (d: number) => Math.cos(d * DEG);
const dtan = (d: number) => Math.tan(d * DEG);
const darcsin = (x: number) => Math.asin(x) / DEG;
const darccos = (x: number) => Math.acos(x) / DEG;
const darctan2 = (y: number, x: number) => Math.atan2(y, x) / DEG;
const darccot = (x: number) => Math.atan(1 / x) / DEG;

const fix = (a: number, b: number) => {
    const r = a - b * Math.floor(a / b);
    return r < 0 ? r + b : r;
};
const fixAngle = (a: number) => fix(a, 360);
const fixHour = (a: number) => fix(a, 24);

export type Coords = { lat: number; lon: number };
export type PrayerKey = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export const PRAYER_NAMES: Record<PrayerKey, string> = {
    fajr: 'الفجر',
    sunrise: 'الشروق',
    dhuhr: 'الظهر',
    asr: 'العصر',
    maghrib: 'المغرب',
    isha: 'العشاء',
};

export const PRAYER_ORDER: PrayerKey[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const FIVE: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export type Method = { id: string; label: string; fajr: number; isha: number; ishaMinutes?: number };

export const METHODS: Method[] = [
    { id: 'egypt', label: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
    { id: 'mwl', label: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
    { id: 'umm', label: 'أم القرى، مكة المكرمة', fajr: 18.5, isha: 0, ishaMinutes: 90 },
    { id: 'karachi', label: 'جامعة العلوم الإسلامية، كراتشي', fajr: 18, isha: 18 },
    { id: 'isna', label: 'الجمعية الإسلامية لأمريكا الشمالية', fajr: 15, isha: 15 },
];

export function methodById(id: string): Method {
    return METHODS.find((m) => m.id === id) ?? METHODS[0];
}

function julianDay(year: number, month: number, day: number) {
    let y = year;
    let m = month;
    if (m <= 2) {
        y -= 1;
        m += 12;
    }
    const a = Math.floor(y / 100);
    const b = 2 - a + Math.floor(a / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5;
}

function sunPosition(jd: number) {
    const d = jd - 2451545.0;
    const g = fixAngle(357.529 + 0.98560028 * d);
    const q = fixAngle(280.459 + 0.98564736 * d);
    const l = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
    const e = 23.439 - 0.00000036 * d;
    const ra = fixHour(darctan2(dcos(e) * dsin(l), dcos(l)) / 15);
    const declination = darcsin(dsin(e) * dsin(l));
    const equation = q / 15 - ra;
    return { declination, equation };
}

function midDay(jd: number, t: number) {
    return fixHour(12 - sunPosition(jd + t).equation);
}

function sunAngleTime(jd: number, lat: number, angle: number, t: number, ccw: boolean) {
    const { declination } = sunPosition(jd + t);
    const noon = midDay(jd, t);
    const cosValue = (-dsin(angle) - dsin(declination) * dsin(lat)) / (dcos(declination) * dcos(lat));
    if (cosValue > 1 || cosValue < -1) return NaN;
    const delta = darccos(cosValue) / 15;
    return noon + (ccw ? -delta : delta);
}

function asrTime(jd: number, lat: number, factor: number) {
    const t = 1;
    const { declination } = sunPosition(jd + t);
    const angle = -darccot(factor + dtan(Math.abs(lat - declination)));
    return sunAngleTime(jd, lat, angle, t, false);
}

/** The zone's offset from UTC, in hours, at a given instant (DST included). */
export function tzOffsetHours(date: Date, timeZone: string): number {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    const wall = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
    return Math.round(((wall - date.getTime()) / 3600000) * 100) / 100;
}

/** The zone's calendar date at a given instant. */
export function zoneDate(date: Date, timeZone: string): { year: number; month: number; day: number } {
    const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
    const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
    return { year: get('year'), month: get('month'), day: get('day') };
}

/** The absolute instant of a wall-clock time in the zone. */
function zoneInstant(year: number, month: number, day: number, hours: number, timeZone: string): Date {
    const guess = Date.UTC(year, month - 1, day, 0, 0, 0, 0) + hours * 3600000;
    const offset = tzOffsetHours(new Date(guess), timeZone);
    return new Date(guess - offset * 3600000);
}

/** Prayer times for the city's calendar day, as decimal hours of the city's own wall-clock time. */
export function prayerHours(date: Date, coords: Coords, methodId: string, asrFactor: number, timeZone: string): Record<PrayerKey, number> {
    const method = methodById(methodId);
    const { year: y, month: m, day: d } = zoneDate(date, timeZone);
    const jd = julianDay(y, m, d) - coords.lon / (15 * 24);
    const tz = tzOffsetHours(new Date(Date.UTC(y, m - 1, d, 12)), timeZone);
    const adjust = (h: number) => (Number.isNaN(h) ? NaN : fixHour(h + tz - coords.lon / 15));

    const dhuhr = adjust(midDay(jd, 0.5));
    const sunrise = adjust(sunAngleTime(jd, coords.lat, 0.833, 0.5, true));
    const sunset = adjust(sunAngleTime(jd, coords.lat, 0.833, 0.5, false));
    let fajr = adjust(sunAngleTime(jd, coords.lat, method.fajr, 0.5, true));
    let isha = method.ishaMinutes
        ? (Number.isNaN(sunset) ? NaN : fixHour(sunset + method.ishaMinutes / 60))
        : adjust(sunAngleTime(jd, coords.lat, method.isha, 0.5, false));
    const asr = adjust(asrTime(jd, coords.lat, asrFactor));

    // Very high latitudes can leave a twilight angle undefined; fall back to a
    // share of the night so the day still shows usable times.
    const night = sunset - sunrise;
    if (Number.isNaN(fajr)) fajr = fixHour(sunrise - (night > 0 ? night / 7 : 1.5));
    if (Number.isNaN(isha)) isha = fixHour(sunset + (night > 0 ? night / 7 : 1.5));

    return { fajr, sunrise, dhuhr, asr, maghrib: sunset, isha };
}

export type NextPrayer = { key: PrayerKey; at: Date; previousAt: Date; previousKey: PrayerKey; progress: number };

/** The next of the five prayers from `now`, rolling to tomorrow's fajr after isha. */
export function nextPrayer(now: Date, coords: Coords, methodId: string, asrFactor: number, timeZone: string): NextPrayer {
    const today = zoneDate(now, timeZone);
    const todayHours = prayerHours(now, coords, methodId, asrFactor, timeZone);
    const tomorrowDate = new Date(Date.UTC(today.year, today.month - 1, today.day + 1, 12));
    const yesterdayDate = new Date(Date.UTC(today.year, today.month - 1, today.day - 1, 12));
    const tomorrowHours = prayerHours(tomorrowDate, coords, methodId, asrFactor, timeZone);
    const yesterdayHours = prayerHours(yesterdayDate, coords, methodId, asrFactor, timeZone);
    const at = (hours: number, dayShift = 0) => zoneInstant(today.year, today.month, today.day + dayShift, hours, timeZone);

    const entries: { key: PrayerKey; at: Date }[] = FIVE.map((key) => ({ key, at: at(todayHours[key]) }));

    let previousKey: PrayerKey = 'isha';
    let previousAt = at(yesterdayHours.isha, -1);
    for (const entry of entries) {
        if (entry.at.getTime() > now.getTime()) {
            const span = entry.at.getTime() - previousAt.getTime();
            return { key: entry.key, at: entry.at, previousAt, previousKey, progress: span > 0 ? Math.min(1, Math.max(0, (now.getTime() - previousAt.getTime()) / span)) : 0 };
        }
        previousKey = entry.key;
        previousAt = entry.at;
    }
    const fajrTomorrow = at(tomorrowHours.fajr, 1);
    const span = fajrTomorrow.getTime() - previousAt.getTime();
    return {
        key: 'fajr',
        at: fajrTomorrow,
        previousAt,
        previousKey,
        progress: span > 0 ? Math.min(1, Math.max(0, (now.getTime() - previousAt.getTime()) / span)) : 0,
    };
}
