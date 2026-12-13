import React from 'react';
import { NavLink } from '../shim';

export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
    return <section className={`deen-card ${className}`}>{children}</section>;
}

export function CardTitle({ children, hint }: { children: React.ReactNode; hint?: React.ReactNode }) {
    return (
        <div className="deen-card-title">
            <h3>{children}</h3>
            {hint ? <span className="deen-hint">{hint}</span> : null}
        </div>
    );
}

export function Bar({ value, label }: { value: number; label?: string }) {
    const width = Math.max(0, Math.min(1, value));
    return (
        <div className="deen-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(width * 100)} aria-label={label ?? 'التقدم'}>
            <span style={{ width: `${width * 100}%` }} />
        </div>
    );
}

export function Chips<T extends string | number>({
    options,
    value,
    onChange,
    label,
}: {
    options: { id: T; label: string }[];
    value: T;
    onChange: (id: T) => void;
    label: string;
}) {
    return (
        <div className="deen-chips" role="group" aria-label={label}>
            {options.map((option) => (
                <button
                    key={String(option.id)}
                    type="button"
                    className={`deen-chip ${option.id === value ? 'is-on' : ''}`}
                    aria-pressed={option.id === value}
                    onClick={() => onChange(option.id)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );
}

export const QURAN_TABS = [
    { to: '/quran', label: 'الخاتمة', end: true },
    { to: '/quran/mushaf', label: 'المصحف' },
    { to: '/quran/listen', label: 'الاستماع' },
    { to: '/quran/hifz', label: 'التحفيظ' },
    { to: '/quran/quiz', label: 'أسئلة قرآن' },
];

export function RouteTabs({ items }: { items: { to: string; label: string; end?: boolean }[] }) {
    return (
        <nav className="deen-subtabs" aria-label="أقسام هذا القسم">
            {items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}>
                    {item.label}
                </NavLink>
            ))}
        </nav>
    );
}

export function Note({ children }: { children: React.ReactNode }) {
    return <p className="deen-note">{children}</p>;
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
    return (
        <label className="deen-field">
            <span className="deen-field-label">{label}</span>
            {children}
            {hint ? <span className="deen-field-hint">{hint}</span> : null}
        </label>
    );
}
