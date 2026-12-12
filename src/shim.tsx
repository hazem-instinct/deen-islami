// Standalone shell for the published site: the same components the app was built
// against, with device storage going to localStorage instead of the viewer.
import React, { useCallback, useState } from 'react';

export { Link, NavLink, Route, Routes, HashRouter } from 'react-router-dom';

export function FileCard({ children, lang, dir }: { children: React.ReactNode; lang?: string; dir?: 'rtl' | 'ltr' }) {
    return (
        <div className="file-card" lang={lang} dir={dir}>
            {children}
        </div>
    );
}

type Saved = { ready: boolean; status: 'saved' | 'memory' | 'invalid'; message?: string };

export function useLocalState<T>(key: string, initialValue: T) {
    const [value, setValue] = useState<T>(() => {
        try {
            const raw = window.localStorage.getItem(key);
            return raw === null ? initialValue : (JSON.parse(raw) as T);
        } catch {
            return initialValue;
        }
    });
    const saved: Saved = { ready: true, status: 'saved' };
    const write = useCallback(
        (next: T) => {
            setValue(next);
            try {
                window.localStorage.setItem(key, JSON.stringify(next));
            } catch {
                /* private mode or a full quota: the value still lives for this session */
            }
        },
        [key],
    );
    return [value, write, saved] as const;
}
