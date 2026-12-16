/** Arabic-Indic digits, the shape the rest of the app uses for dates and counters. */
const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function ar(value: number | string): string {
    return String(value).replace(/[0-9]/g, (digit) => ARABIC_DIGITS[Number(digit)]);
}

export function clockParts(hours: number) {
    const total = Math.round(hours * 60);
    const h24 = Math.floor(total / 60) % 24;
    const minutes = total % 60;
    const suffix = isEnglish() ? (h24 < 12 ? 'AM' : 'PM') : h24 < 12 ? 'ص' : 'م';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return { time: `${ar(h12)}:${ar(String(minutes).padStart(2, '0'))}`, suffix };
}

export function clockText(hours: number) {
    const { time, suffix } = clockParts(hours);
    return `${time} ${suffix}`;
}

export function dateClockText(date: Date) {
    return clockText(date.getHours() + date.getMinutes() / 60);
}

/** "ساعة و١٤ دقيقة" for a millisecond gap. */
export function durationText(ms: number) {
    const minutes = Math.max(0, Math.round(ms / 60000));
    if (isEnglish()) {
        if (minutes < 1) return 'less than a minute';
        const h = Math.floor(minutes / 60);
        const m = minutes % 60;
        const parts: string[] = [];
        if (h > 0) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
        if (m > 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
        return parts.join(' and ');
    }
    if (minutes < 1) return 'أقل من دقيقة';
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    const parts: string[] = [];
    if (hours > 0) parts.push(hours === 1 ? 'ساعة' : hours === 2 ? 'ساعتين' : `${ar(hours)} ${hours <= 10 ? 'ساعات' : 'ساعة'}`);
    if (rest > 0) parts.push(rest === 1 ? 'دقيقة' : rest === 2 ? 'دقيقتين' : `${ar(rest)} ${rest <= 10 ? 'دقائق' : 'دقيقة'}`);
    return parts.join(' و');
}

import { isEnglish } from './i18n';

const hijriFormat = () => new Intl.DateTimeFormat(isEnglish() ? 'en-GB-u-ca-islamic-umalqura' : 'ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
const gregorianFormat = () => new Intl.DateTimeFormat(isEnglish() ? 'en-GB' : 'ar-EG', { weekday: 'long', day: 'numeric', month: 'long' });

const toLatinDigits = (text: string) => text.replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660));

export function hijriText(date: Date) {
    const text = toLatinDigits(hijriFormat().format(date));
    if (isEnglish()) return text.includes('AH') ? text : `${text} AH`;
    return text.includes('هـ') ? text : `${text} هـ`;
}

export function gregorianText(date: Date) {
    return toLatinDigits(gregorianFormat().format(date));
}

export function percentText(part: number, whole: number) {
    const sign = isEnglish() ? '%' : '٪';
    if (whole <= 0) return ar(0) + sign;
    return `${ar(Math.round((part / whole) * 100))}${sign}`;
}
