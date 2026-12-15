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
    theme: 'light',
};

export type Saved = { ready?: boolean; message?: string };
type Context = { settings: Settings; update: (patch: Partial<Settings>) => void; saved: Saved };

const SettingsContext = createContext<Context | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
    const [stored, setStored, saved] = useLocalState<Partial<Settings>>('deen.settings.v1', DEFAULT_SETTINGS);
    const settings: Settings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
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
