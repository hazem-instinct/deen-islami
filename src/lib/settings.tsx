import React, { createContext, useCallback, useContext } from 'react';
import { useLocalState } from '../shim';
import { CITIES, DEFAULT_CITY } from '../data/cities';

export type Settings = { cityId: string; lat: number; lon: number; label: string; method: string; asr: number; tz: string; lang: 'ar' | 'en'; theme: 'light' | 'dark' };

const DEVICE_TZ = (() => {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo';
    } catch {
        return 'Africa/Cairo';
    }
})();

/** The device's own zone, used only when the position comes from the device itself. */
export function deviceTimeZone() {
    return DEVICE_TZ;
}

/** The zone the times are shown in: the chosen city's own zone, or the device's for a located position. */
export function settingsZone(settings: Settings) {
    return settings.cityId === 'current' ? DEVICE_TZ : settings.tz;
}

export const DEFAULT_SETTINGS: Settings = {
    cityId: DEFAULT_CITY.id,
    lat: DEFAULT_CITY.lat,
    lon: DEFAULT_CITY.lon,
    label: DEFAULT_CITY.name,
    method: 'egypt',
    asr: 1,
    tz: DEFAULT_CITY.tz,
    lang: 'ar',
    // the look he asked for: deep navy with dark green
    theme: 'dark',
};


const isText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/** Checks every stored field one by one. A single field saved with an unexpected shape used to
 *  crash the first screen, and a crash there is a white page with nothing to press. */
export function cleanSettings(raw: unknown): Settings {
    const box = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const known = isText(box.cityId) && (box.cityId === 'current' || CITIES.some((city) => city.id === box.cityId));
    const cityId = known ? (box.cityId as string) : DEFAULT_SETTINGS.cityId;
    const city = CITIES.find((item) => item.id === cityId);
    const lat = isNumber(box.lat) ? box.lat : city ? city.lat : DEFAULT_SETTINGS.lat;
    const lon = isNumber(box.lon) ? box.lon : city ? city.lon : DEFAULT_SETTINGS.lon;
    const label = isText(box.label) ? box.label : cityId === 'current' ? 'موقعي الحالي' : city ? city.name : DEFAULT_SETTINGS.label;
    const tz = isText(box.tz) ? box.tz : city ? city.tz : DEFAULT_SETTINGS.tz;
    const method = isText(box.method) ? box.method : DEFAULT_SETTINGS.method;
    const asr = box.asr === 0 || box.asr === 1 ? box.asr : DEFAULT_SETTINGS.asr;
    const lang = box.lang === 'en' ? 'en' : 'ar';
    const theme = box.theme === 'dark' ? 'dark' : 'light';
    return { cityId, lat, lon, label, method, asr, tz, lang, theme };
}

export type Saved = { ready?: boolean; message?: string };
type Context = { settings: Settings; update: (patch: Partial<Settings>) => void; saved: Saved };

const SettingsContext = createContext<Context | null>(null);

const THEME_CHOSEN = 'deen.theme.chosen.v1';

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const [stored, setStored, saved] = useLocalState<Partial<Settings>>('deen.settings.v1', DEFAULT_SETTINGS);
    // anyone who never picked a theme gets the new navy look once; a deliberate choice is kept
    React.useEffect(() => {
        try {
            if (window.localStorage.getItem(THEME_CHOSEN) === 'true') return;
            window.localStorage.setItem(THEME_CHOSEN, 'true');
            if ((stored ?? {}).theme === 'light') setStored({ ...DEFAULT_SETTINGS, ...(stored ?? {}), theme: 'dark' });
        } catch {
            /* private mode: the stored settings stay as they are */
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const settings: Settings = cleanSettings(stored);
    // a city saved before cities carried their own zone still shows in that city's time
    if (settings.cityId !== 'current') {
        settings.tz = CITIES.find((city) => city.id === settings.cityId)?.tz ?? settings.tz;
    }
    const update = useCallback(
        (patch: Partial<Settings>) => setStored({ ...DEFAULT_SETTINGS, ...(stored ?? {}), ...patch }),
        [setStored, stored],
    );
    return <SettingsContext.Provider value={{ settings, update, saved: (saved ?? {}) as Saved }}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
    const value = useContext(SettingsContext);
    if (!value) throw new Error('SettingsProvider is missing');
    return value;
}

export function cityName(id: string) {
    return CITIES.find((city) => city.id === id)?.name ?? DEFAULT_CITY.name;
}
