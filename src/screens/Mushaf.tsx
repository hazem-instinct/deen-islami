import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { ar } from '../lib/format';
import { SURAHS, surahByNumber, surahLabel } from '../data';
import { RECITERS, reciterById } from '../data/reciters';
import { loadAyah } from '../lib/quranAudio';
import { loadTafsir } from '../lib/tafsir';
import { TOTAL_PAGES, useKhatma, useMushaf } from '../lib/store';
import pageStarts from '../data/quranPages.json';
import { checkRecitation, tokenize, useListen, wordsMatch, type CheckResult } from '../lib/recite';
import { t } from '../lib/i18n';
import { OFFLINE_TEXT, isOffline } from '../lib/net';

const normalize = (text: string) =>
    text
        .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '')
        .replace(/[ٱأإآ]/g, 'ا')
        .replace(/ة/g, 'ه')
        .replace(/ى/g, 'ي')
        .trim();

/** Every ayah with its plain form, built once: a word search over the whole Quran stays instant. */
const AYAH_INDEX: { s: number; a: number; text: string; plain: string }[] = [];
for (const surah of SURAHS) {
    surah.ayahs.forEach((text, index) => {
        AYAH_INDEX.push({ s: surah.n, a: index + 1, text, plain: normalize(text) });
    });
}

const AYAH_HIT_LIMIT = 60;

/** The ayah as printed, with the word the reader searched for marked where it sits.
 *  The needle is normalised the same way the index is, so أ/ا and ى/ي still find the word. */
function highlightAyah(text: string, needle: string) {
    if (needle.length < 2) return text;
    let norm = '';
    const where: number[] = [];
    for (let i = 0; i < text.length; i += 1) {
        const ch = text[i];
        let out = ch;
        if (/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/.test(ch)) out = '';
        else if (/[ٱأإآ]/.test(ch)) out = 'ا';
        else if (ch === 'ة') out = 'ه';
        else if (ch === 'ى') out = 'ي';
        for (let k = 0; k < out.length; k += 1) {
            norm += out[k];
            where.push(i);
        }
    }
    const at = norm.indexOf(needle);
    if (at < 0) return text;
    const start = where[at];
    const endAt = at + needle.length;
    const end = endAt < where.length ? where[endAt] : text.length;
    return (
        <>
            {text.slice(0, start)}
            <mark className="deen-hit">{text.slice(start, end)}</mark>
            {text.slice(end)}
        </>
    );
}

export function MushafList() {
    const { value } = useMushaf();
    const [query, setQuery] = useState('');
    const spot = surahByNumber(value.surah);
    const needle = normalize(query);
    const matches = needle
        ? SURAHS.filter((surah) => normalize(surahLabel(surah.name)).includes(needle) || String(surah.n) === needle)
        : SURAHS;
    /* a word of two letters or more also searches the ayah text itself */
    const ayahHits = needle.length >= 2 ? AYAH_INDEX.filter((row) => row.plain.includes(needle)) : [];
    const ayahShown = ayahHits.slice(0, AYAH_HIT_LIMIT);
    /* the word search takes the screen: the field stays put and the surah list gives way */
    const wordMode = needle.length >= 2 && ayahHits.length > 0;

    return (
        <>
            <Card className="deen-resume">
                <p className="deen-next-label">{t('متابعة القراءة')}</p>
                <p className="deen-resume-line">
                    سورة {surahLabel(spot.name)} · الآية {ar(Math.min(value.ayah, spot.count))}
                </p>
                <Link to="/quran/mushaf/read" className="deen-button">
                    {t('تابع من حيث توقفت')}
                </Link>
            </Card>

            <Card>
                <CardTitle hint={wordMode ? `${ar(ayahHits.length)} ${t('آية')}` : `${ar(matches.length)} ${t('سورة')}`}>
                    {t('ابحث في القرآن')}
                </CardTitle>
                <div className="deen-search-row">
                    <input
                        className="deen-search"
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={t('ابحث باسم السورة أو بكلمة في الآيات')}
                        aria-label={t('ابحث باسم السورة أو بكلمة في الآيات')}
                    />
                    {query ? (
                        <button
                            type="button"
                            className="deen-search-clear"
                            onClick={() => setQuery('')}
                            aria-label={t('مسح البحث')}
                        >
                            ×
                        </button>
                    ) : null}
                </div>
                {wordMode ? null : (
                <ul className="deen-surah-list">
                    {matches.map((surah) => (
                        <li key={surah.n}>
                            <Link
                                to="/quran/mushaf/read"
                                className={`deen-surah ${surah.n === value.surah ? 'is-current' : ''}`}
                                onClick={() => {
                                    if (surah.n === value.surah) return;
                                    try {
                                        window.sessionStorage.setItem('deen-open-surah', String(surah.n));
                                    } catch {
                                        /* no session storage: the reader keeps its own select */
                                    }
                                }}
                            >
                                <span className="deen-surah-number">{ar(surah.n)}</span>
                                <span className="deen-surah-name">{t('سورة')} {surahLabel(surah.name)}</span>
                                <span className="deen-surah-count">{ar(surah.count)} {t('آية')}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
                )}
                {matches.length === 0 && !wordMode ? (
                    <Note>{t('لا توجد سورة بهذا الاسم. جرّب جزءًا من الاسم أو رقم السورة.')}</Note>
                ) : null}
            </Card>

            {needle.length >= 2 ? (
                <Card>
                    <CardTitle hint={`${ar(ayahHits.length)} ${t('آية')}`}>{t('بحث في الآيات')}</CardTitle>
                    {ayahShown.length ? (
                        <ul className="deen-ayah-hits">
                            {ayahShown.map((row) => (
                                <li key={`${row.s}:${row.a}`}>
                                    <Link
                                        to="/quran/mushaf/read"
                                        className="deen-ayah-hit"
                                        onClick={() => {
                                            try {
                                                window.sessionStorage.setItem('deen-open-page', String(pageOfVerse(row.s, row.a)));
                                            } catch {
                                                /* no session storage: the reader opens where it was */
                                            }
                                        }}
                                    >
                                        <span className="deen-ayah-hit-ref">
                                            {`${t('سورة')} ${surahLabel(surahByNumber(row.s).name)} · ${t('الآية')} ${ar(row.a)}`}
                                        </span>
                                        <span className="deen-ayah-hit-text">{highlightAyah(row.text, needle)}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <Note>{t('مفيش آية فيها الكلمة دي. جرّب كلمة أقصر، أو شيل «ال» من أولها.')}</Note>
                    )}
                    {ayahHits.length > AYAH_HIT_LIMIT ? (
                        <Note>{`${t('أول')} ${ar(AYAH_HIT_LIMIT)} ${t('نتيجة من')} ${ar(ayahHits.length)}`}</Note>
                    ) : null}
                </Card>
            ) : null}
        </>
    );
}

const PAGE_STARTS = pageStarts as [number, number][];
const TOTAL_PAGES = PAGE_STARTS.length;
const LAST_VERSE: [number, number] = [114, 7];

const arabicDigits = (value: number | string) =>
    String(value).replace(/[0-9]/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);

const JUZ_NAMES = [
    t('الأول'), t('الثاني'), t('الثالث'), t('الرابع'), t('الخامس'), t('السادس'), t('السابع'), t('الثامن'), t('التاسع'), t('العاشر'),
    t('الحادي عشر'), t('الثاني عشر'), t('الثالث عشر'), t('الرابع عشر'), t('الخامس عشر'), t('السادس عشر'), t('السابع عشر'), t('الثامن عشر'),
    t('التاسع عشر'), t('العشرون'), t('الحادي والعشرون'), t('الثاني والعشرون'), t('الثالث والعشرون'), t('الرابع والعشرون'),
    t('الخامس والعشرون'), t('السادس والعشرون'), t('السابع والعشرون'), t('الثامن والعشرون'), t('التاسع والعشرون'), t('الثلاثون'),
];

const juzOfPage = (page: number) => Math.min(30, Math.floor((page - 1) / 20) + 1);
const hizbOfPage = (page: number) => Math.min(60, Math.floor((page - 1) / 10) + 1);
const pageOfJuz = (juz: number) => (juz - 1) * 20 + 1;

const pageOfVerse = (surah: number, ayah: number) => {
    let low = 0;
    let high = TOTAL_PAGES - 1;
    let found = 0;
    while (low <= high) {
        const mid = (low + high) >> 1;
        const [s, a] = PAGE_STARTS[mid];
        if (s < surah || (s === surah && a <= ayah)) {
            found = mid;
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return found + 1;
};

type LeafVerse = { s: number; a: number };

const versesOfPage = (page: number): LeafVerse[] => {
    const [s0, a0] = PAGE_STARTS[page - 1];
    const [s1, a1] = page < TOTAL_PAGES ? PAGE_STARTS[page] : LAST_VERSE;
    const out: LeafVerse[] = [];
    let s = s0;
    let a = a0;
    let guard = 0;
    while ((s < s1 || (s === s1 && a < a1)) && guard < 400) {
        out.push({ s, a });
        const count = surahByNumber(s).count;
        if (a >= count) {
            s += 1;
            a = 1;
        } else {
            a += 1;
        }
        guard += 1;
    }
    return out;
};

const plainVerse = (s: number, a: number) => {
    const surah = surahByNumber(s);
    const raw = surah.ayahs[a - 1] ?? '';
    if (a === 1 && surah.basmala) return raw.slice(surah.basmala.length).trim();
    return raw;
};

const nextVerse = (s: number, a: number): [number, number] | null => {
    const surah = surahByNumber(s);
    if (a < surah.count) return [s, a + 1];
    if (s < 114) return [s + 1, 1];
    return null;
};

const BOOKMARK_KEY = 'deen.mushaf.bookmark.v1';
/** الخاتمة has its own bookmark; the two readers never read or write each other's. */
const KHATMA_BOOKMARK_KEY = 'deen.khatma.bookmark.v1';
const LIGHT_KEY = 'deen.mushaf.light.v1';

const readBookmark = (key: string = BOOKMARK_KEY): number | null => {
    try {
        const raw = window.localStorage.getItem(key);
        const page = raw ? Number(raw) : NaN;
        return Number.isFinite(page) && page >= 1 && page <= TOTAL_PAGES ? page : null;
    } catch {
        return null;
    }
};

const BandOrnament = () => (
    <svg viewBox="0 0 40 24" aria-hidden="true">
        <g fill="none" stroke="#5a3f16" strokeWidth="1.15" strokeLinecap="round">
            <path d="M2.6 21.6c0-10.4 8-18.4 18.6-19.4" />
            <path d="M7.4 21.6c0-7.4 5.6-13 13.2-14" />
            <path d="M3.2 21.6c3.4-0.8 5.8-2.2 7.2-4.4" />
            <circle cx="11.6" cy="15.2" r="2.3" fill="#5a3f16" fillOpacity="0.12" />
            <circle cx="19.6" cy="9.2" r="1.55" fill="#5a3f16" fillOpacity="0.12" />
            <circle cx="27.2" cy="5" r="1" fill="#5a3f16" fillOpacity="0.12" />
            <path d="M13.9 15.8c2.6 0.5 4.6 0 6-1.6" />
        </g>
    </svg>
);

export function MushafRead({ mode = 'mushaf' }: { mode?: 'mushaf' | 'khatma' }) {
    const { value, update } = useMushaf();
    const [page, setPage] = useState(() => {
        if (mode === 'khatma') {
            const saved = Number(window.localStorage.getItem('deen.khatma.v1') ? JSON.parse(window.localStorage.getItem('deen.khatma.v1') as string).pages : 1);
            const n = Number.isFinite(saved) && saved >= 1 && saved <= TOTAL_PAGES ? saved : 1;
            return n;
        }
        try {
            const wanted = window.sessionStorage.getItem('deen-open-page');
            if (wanted) {
                window.sessionStorage.removeItem('deen-open-page');
                const n = Number(wanted);
                if (Number.isFinite(n) && n >= 1 && n <= TOTAL_PAGES) return n;
            }
        } catch {
            /* the reader still opens on the last verse it knows */
        }
        try {
            const pending = window.sessionStorage.getItem('deen-open-surah');
            if (pending) {
                window.sessionStorage.removeItem('deen-open-surah');
                return pageOfVerse(Number(pending) || value.surah, 1);
            }
        } catch {
            /* session storage is optional here */
        }
        return pageOfVerse(value.surah, value.ayah);
    });
    const [spot, setSpot] = useState<LeafVerse>(() => ({ s: value.surah, a: value.ayah }));
    const [playing, setPlaying] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sheet, setSheet] = useState<null | 'actions' | 'reciters' | 'juz' | 'pages'>(null);
    const [tajweed, setTajweed] = useState<string[][] | null>(null);
    const [bookmark, setBookmark] = useState<number | null>(() => readBookmark(mode === 'khatma' ? KHATMA_BOOKMARK_KEY : BOOKMARK_KEY));
    const [light, setLight] = useState<number>(() => {
        try {
            const raw = window.localStorage.getItem(LIGHT_KEY);
            const n = raw ? Number(raw) : 100;
            return Number.isFinite(n) && n >= 35 && n <= 100 ? n : 100;
        } catch {
            return 100;
        }
    });
    const [pageInput, setPageInput] = useState('');
    const [hifz, setHifz] = useState<null | { phase: 'hidden' } | { phase: 'listening' } | { phase: 'result'; result: CheckResult }>(null);
    const [hifzNote, setHifzNote] = useState<string | null>(null);
    const [rules, setRules] = useState<{ h: number; y: number } | null>(null);
    const [turn, setTurn] = useState<'next' | 'prev' | null>(null);
    const [marker, setMarker] = useState(false);
    const [bar, setBar] = useState(mode === 'khatma');
    const khatma = useKhatma();
    // the same store the Home card reads, so the two can never disagree
    const khatmaRead = Math.min(TOTAL_PAGES, Math.max(0, khatma.value.pages));
    const khatmaLeft = Math.max(0, TOTAL_PAGES - khatmaRead);
    const [menu, setMenu] = useState<null | { s: number; a: number; x: number; y: number; w: number; h: number; step: 'listen' | 'reciters' }>(null);
    const [tafsir, setTafsir] = useState<null | { s: number; a: number; status: 'loading' | 'ready' | 'error'; text?: string; span?: string }>(null);
    const listen = useListen();
    const audio = useRef<HTMLAudioElement | null>(null);
    const playingRef = useRef(false);
    const frame = useRef<HTMLDivElement | null>(null);
    const body = useRef<HTMLDivElement | null>(null);
    const gesture = useRef<{ x: number; y: number; t: number; verse: { s: number; a: number } | null; timer: number | null } | null>(null);

    const reciter = reciterById(value.reciter);
    const verses = useMemo(() => versesOfPage(page), [page]);
    const firstVerse = verses[0] ?? { s: 1, a: 1 };
    const surahNow = surahByNumber(spot.s);
    const juz = juzOfPage(page);
    const hizb = hizbOfPage(page);
    const side: 'right' | 'left' = page % 2 === 1 ? 'right' : 'left';

    useEffect(() => {
        document.body.classList.add('deen-reading');
        return () => document.body.classList.remove('deen-reading');
    }, []);

    useEffect(() => {
        let alive = true;
        fetch('./tajweed.json')
            .then((response) => (response.ok ? response.json() : null))
            .then((data) => {
                if (alive && Array.isArray(data)) setTajweed(data as string[][]);
            })
            .catch(() => {});
        return () => {
            alive = false;
        };
    }, []);

    const stop = () => {
        playingRef.current = false;
        setPlaying(false);
        audio.current?.pause();
    };

    useEffect(
        () => () => {
            playingRef.current = false;
            audio.current?.pause();
        },
        [],
    );

    useEffect(() => {
        if (mode === 'khatma') return;
        const start = verses[0];
        if (!start) return;
        if (value.surah !== start.s || value.ayah !== start.a) update({ surah: start.s, ayah: start.a });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page]);

    useEffect(() => {
        if (!playing) return;
        const target = pageOfVerse(spot.s, spot.a);
        if (target !== page) setPage(target);
    }, [playing, spot, page]);

    useLayoutEffect(() => {
        const leaf = frame.current;
        const text = body.current;
        if (!leaf || !text) return;
        let alive = true;
        const fit = () => {
            if (!alive || !leaf.isConnected) return;
            const box = getComputedStyle(text);
            const padY = parseFloat(box.paddingTop) + parseFloat(box.paddingBottom);
            const avail = text.clientHeight - padY;
            if (avail < 60) return;
            text.style.lineHeight = '';
            text.style.fontSize = '';
            const overflows = () => text.scrollHeight > text.clientHeight + 1;
            let lo = 12;
            let hi = 44;
            for (let i = 0; i < 16; i += 1) {
                const mid = (lo + hi) / 2;
                text.style.fontSize = `${mid}px`;
                if (overflows()) hi = mid;
                else lo = mid;
            }
            const size = Math.floor(lo * 4) / 4;
            text.style.fontSize = `${size}px`;
            // spread the height a page does not need across its own lines so the
            // last line always lands just above the bottom bar, never mid-page
            const kids = Array.from(text.children) as HTMLElement[];
            if (!kids.length) return;
            const bodyTop = text.getBoundingClientRect().top + parseFloat(box.paddingTop);
            const contentH = kids[kids.length - 1].getBoundingClientRect().bottom - bodyTop;
            let fixed = 0;
            kids.forEach((el) => {
                if (!el.classList.contains('deen-band') && !el.classList.contains('deen-leaf-basmala')) return;
                const kcs = getComputedStyle(el);
                fixed += el.getBoundingClientRect().height + parseFloat(kcs.marginTop || '0') + parseFloat(kcs.marginBottom || '0');
            });
            const lh = parseFloat(getComputedStyle(text).lineHeight) || size * 1.9;
            const lines = Math.max(1, Math.round((contentH - fixed) / lh));
            const slack = avail - contentH;
            let target = lh;
            if (slack > 1) {
                target = Math.min(lh * 1.35, lh + slack / lines);
                text.style.lineHeight = `${target}px`;
                let guard = 0;
                while (overflows() && guard < 80) {
                    guard += 1;
                    target -= 0.25;
                    text.style.lineHeight = `${target}px`;
                }
            }
            const firstAyah = text.querySelector('.deen-leaf-ayah') as HTMLElement | null;
            const lineHeightNow = parseFloat(getComputedStyle(text).lineHeight);
            if (firstAyah && lineHeightNow > 0) {
                setRules({ h: Math.round(lineHeightNow * 4) / 4, y: Math.max(0, Math.round(firstAyah.getBoundingClientRect().top - bodyTop)) });
            } else {
                setRules(null);
            }
            (window as unknown as { __leafFit?: unknown }).__leafFit = {
                size,
                avail,
                contentH,
                lines,
                lh,
                target: parseFloat(getComputedStyle(text).lineHeight),
                slack,
            };
        };
        fit();
        const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
        if (fonts?.ready) void fonts.ready.then(fit);
        return () => {
            alive = false;
        };
    }, [page, verses.length, tajweed, hifz?.phase]);

    // turning the page moves the reading position with it, so the surah name in the bar and
    // the saved position describe the page actually on screen
    React.useEffect(() => {
        if (!verses.length) return;
        if (verses.some((verse) => verse.s === spot.s && verse.a === spot.a)) return;
        const first = verses[0];
        if (!first) return;
        setSpot({ s: first.s, a: first.a });
        if (mode === 'khatma') khatma.update({ pages: page });
        else update({ surah: first.s, ayah: first.a });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, verses]);

    const goToPage = (target: number) => {
        if (target < 1 || target > TOTAL_PAGES) return;
        setTurn(target > page ? 'next' : 'prev');
        setPage(target);
        window.setTimeout(() => setTurn(null), 460);
    };

    const playVerse = async (s: number, a: number, reciterId: string) => {
        if (!playingRef.current) return;
        setSpot({ s, a });
        if (mode === 'khatma') update({ reciter: reciterId });
        else update({ surah: s, ayah: a, reciter: reciterId });
        try {
            const url = await loadAyah(reciterById(reciterId).folder, s, a);
            if (!playingRef.current) return;
            if (!audio.current) audio.current = new Audio();
            const element = audio.current;
            element.src = url;
            element.onended = () => {
                if (!playingRef.current) return;
                const following = nextVerse(s, a);
                if (following) void playVerse(following[0], following[1], reciterId);
                else {
                    playingRef.current = false;
                    setPlaying(false);
                }
            };
            await element.play();
            const following = nextVerse(s, a);
            if (following) {
                void loadAyah(reciterById(reciterId).folder, following[0], following[1]).catch(() => {});
            }
        } catch {
            playingRef.current = false;
            setPlaying(false);
            setError(t('تعذر تشغيل التلاوة. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.'));
        }
    };

    // a rosette tap in تسميع mode plays that one ayah, without starting the page
    const playOne = async (s: number, a: number, reciterId: string = reciter.id) => {
        setError(null);
        playingRef.current = false;
        audio.current?.pause();
        setSpot({ s, a });
        try {
            const url = await loadAyah(reciterById(reciterId).folder, s, a);
            if (!audio.current) audio.current = new Audio();
            const element = audio.current;
            element.src = url;
            element.onended = () => setPlaying(false);
            await element.play();
            setPlaying(true);
        } catch {
            setPlaying(false);
            setError(t('تعذر تشغيل التلاوة. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.'));
        }
    };

    const startPlaying = (reciterId: string = reciter.id) => {
        setError(null);
        setSheet(null);
        playingRef.current = true;
        setPlaying(true);
        const onThisPage = verses.some((verse) => verse.s === spot.s && verse.a === spot.a);
        const from = onThisPage ? spot : firstVerse;
        void playVerse(from.s, from.a, reciterId);
    };

    const saveBookmark = () => {
        try {
            window.localStorage.setItem(mode === 'khatma' ? KHATMA_BOOKMARK_KEY : BOOKMARK_KEY, String(page));
        } catch {
            /* private mode */
        }
        setBookmark(page);
        setSheet(null);
    };

    const setLightAndStore = (next: number) => {
        const clamped = Math.min(100, Math.max(35, Math.round(next)));
        setLight(clamped);
        try {
            window.localStorage.setItem(LIGHT_KEY, String(clamped));
        } catch {
            /* private mode */
        }
    };

    const sharePage = () => {
        const url = `${window.location.origin}${window.location.pathname}#/quran/mushaf/p${page}`;
        const data = { title: t('نسائم'), text: `${t('صفحة')} ${page} ${t('من المصحف')}`, url };
        if (navigator.share) {
            void navigator.share(data).catch(() => {});
            return;
        }
        try {
            void navigator.clipboard.writeText(url);
        } catch {
            /* ignore */
        }
    };

    const openTafsir = (s: number, a: number) => {
        setMenu(null);
        setTafsir({ s, a, status: 'loading' });
        void loadTafsir(s, a)
            .then((result) => {
                setTafsir((current) =>
                    current && current.s === s && current.a === a
                        ? { ...current, status: 'ready', text: result.text, span: result.span }
                        : current,
                );
            })
            .catch(() => {
                setTafsir((current) => (current && current.s === s && current.a === a ? { ...current, status: 'error' } : current));
            });
    };

    const onPointerDown = (event: React.PointerEvent) => {
        const box = frame.current?.getBoundingClientRect();
        const target = event.target as HTMLElement | null;
        const holder = target?.closest?.('.deen-leaf-ayah') as HTMLElement | null;
        const parts = holder?.dataset.verse?.split(':');
        const verse = parts && parts.length === 2 ? { s: Number(parts[0]), a: Number(parts[1]) } : null;
        const x = event.clientX;
        const y = event.clientY;
        const bodyBox = body.current?.getBoundingClientRect();
        const timer = verse
            ? window.setTimeout(() => {
                  gesture.current = null;
                  const origin = bodyBox ?? box;
                  setMenu({
                      s: verse.s,
                      a: verse.a,
                      x: origin ? x - origin.left : 40,
                      y: origin ? y - origin.top : 40,
                      w: bodyBox?.width ?? 320,
                      h: bodyBox?.height ?? 520,
                      step: 'listen',
                  });
              }, 520)
            : null;
        gesture.current = { x, y, t: Date.now(), verse, timer };
    };

    const onPointerMove = (event: React.PointerEvent) => {
        const start = gesture.current;
        if (!start || start.timer === null) return;
        if (Math.abs(event.clientX - start.x) > 12 || Math.abs(event.clientY - start.y) > 12) {
            window.clearTimeout(start.timer);
            start.timer = null;
        }
    };

    const onPointerUp = (event: React.PointerEvent) => {
        const start = gesture.current;
        gesture.current = null;
        if (!start) return;
        if (start.timer !== null) window.clearTimeout(start.timer);
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            setMenu(null);
            setTafsir(null);
            // turning the other way: a swipe to the right moves on, a swipe to the left goes back
            goToPage(dx > 0 ? page + 1 : page - 1);
            return;
        }
        if (Math.abs(dx) > 14 || Math.abs(dy) > 14) return;
        // a tap never turns the page: it takes the tafsir away, then the menu, then the marker, or marks the ayah
        if (tafsir) {
            setTafsir(null);
            return;
        }
        if (menu) {
            setMenu(null);
            return;
        }
        if (marker || bar) {
            setMarker(false);
            setBar(false);
            return;
        }
        if (start.verse) setSpot(start.verse);
        setMarker(true);
        setBar(true);
    };

    const verseHtml = (s: number, a: number) => {
        const fromTajweed = tajweed?.[s - 1]?.[a - 1];
        if (fromTajweed) return fromTajweed;
        return plainVerse(s, a);
    };

    // the listening session ends: compare what he recited with the ayat on this page
    useEffect(() => {
        if (!hifz || hifz.phase !== 'listening') return;
        const state = listen.state;
        if (state.status === 'heard') {
            const text = verses.map((verse) => plainVerse(verse.s, verse.a)).join(' ');
            setHifz({ phase: 'result', result: checkRecitation(text, state.transcript) });
            setHifzNote(null);
            return;
        }
        if (state.status === 'empty') {
            setHifz({ phase: 'hidden' });
            setHifzNote(t('مسمعتش حاجة. اضغط «ابدأ التسميع» واقرأ بصوت أعلى.'));
            return;
        }
        if (state.status === 'denied') {
            setHifz({ phase: 'hidden' });
            setHifzNote(t('المتصفح مش سامح بالميكروفون، فمش هقدر أسمعك. اسمح بالميكروفون من إعدادات المتصفح.'));
            return;
        }
        if (state.status === 'failed') {
            setHifz({ phase: 'hidden' });
            setHifzNote(state.message);
        }
    }, [listen.state, hifz, verses]);

    const marksByVerse = useMemo(() => {
        if (!hifz || hifz.phase !== 'result') return null;
        let index = 0;
        return verses.map((verse) => {
            const count = tokenize(plainVerse(verse.s, verse.a)).length;
            const slice = hifz.result.marks.slice(index, index + count);
            index += count;
            return slice;
        });
    }, [hifz, verses]);

    // words written onto the page as he recites: matched in order, one word at a time, and the
    // page's own words are what is drawn, so the layout never jumps while the text fills in
    const liveByVerse = useMemo(() => {
        if (!hifz || hifz.phase !== 'listening') return null;
        const state = listen.state;
        const text = state.status === 'listening' ? `${state.heard} ${state.interim}`.trim() : '';
        const spoken = tokenize(text).map((word) => word.key);
        const perVerse = verses.map((verse) => tokenize(plainVerse(verse.s, verse.a)));
        const flat = perVerse.reduce<{ text: string; key: string }[]>((all, words) => all.concat(words), []);
        const states: ('ok' | 'wrong' | 'missed' | 'pending')[] = flat.map(() => 'pending');
        let expected = 0;
        let said = 0;
        while (expected < flat.length && said < spoken.length) {
            if (wordsMatch(flat[expected].key, spoken[said])) {
                states[expected] = 'ok';
                expected += 1;
                said += 1;
            } else if (expected + 1 < flat.length && wordsMatch(flat[expected + 1].key, spoken[said])) {
                states[expected] = 'missed';
                expected += 1;
            } else {
                states[expected] = 'wrong';
                expected += 1;
                said += 1;
            }
        }
        let cursor = 0;
        return perVerse.map((words) => words.map((word) => ({ text: word.text, state: states[cursor++] })));
    }, [hifz, verses, listen.state]);

    const leafItems: React.ReactNode[] = [];
    let shownSurah = 0;
    verses.forEach(({ s, a }, verseIndex) => {
        const surah = surahByNumber(s);
        if (s !== shownSurah && a === 1) {
            leafItems.push(
                <div className="deen-band" key={`band-${s}`}>
                    <span className="deen-band-orn" aria-hidden="true">
                        <BandOrnament />
                    </span>
                    <span className="deen-band-side">
                        <span className="deen-band-med">{`${t('الحزب')} ${arabicDigits(hizbOfPage(page))}`}</span>
                    </span>
                    <span className="deen-band-name">{`${t('سُورَةُ')} ${surahLabel(surah.name)}`}</span>
                    <span className="deen-band-side">
                        <span className="deen-band-med">{`${arabicDigits(surah.count)} ${t('آية')}`}</span>
                    </span>
                    <span className="deen-band-orn deen-band-orn-flip" aria-hidden="true">
                        <BandOrnament />
                    </span>
                </div>,
            );
            if (surah.basmala && s !== 1) {
                leafItems.push(
                    <p className="deen-leaf-basmala" key={`b-${s}`}>
                        {surah.basmala}
                    </p>,
                );
            }
        }
        shownSurah = s;
        const isCurrent = spot.s === s && spot.a === a;
        const marks: { text: string; state: string }[] | undefined = marksByVerse?.[verseIndex] ?? liveByVerse?.[verseIndex];
        leafItems.push(
            <React.Fragment key={`v-${s}-${a}`}>
                {marks ? (
                    <span data-verse={`${s}:${a}`} className="deen-leaf-ayah is-checked">
                        {marks.map((word, index) => (
                            <span key={`${word.text}-${index}`} className={`deen-word is-${word.state}`}>
                                {word.text}{' '}
                            </span>
                        ))}
                    </span>
                ) : (
                    <span
                        data-verse={`${s}:${a}`}
                        className={`deen-leaf-ayah${isCurrent ? ' is-current' : ''}`}
                        dangerouslySetInnerHTML={{ __html: verseHtml(s, a) }}
                    />
                )}{' '}
                <span
                    className={`deen-ayah-rosette${hifz && isCurrent ? ' is-current' : ''}`}
                    onClick={hifz ? () => void playOne(s, a) : undefined}
                    onPointerDown={hifz ? (event) => event.stopPropagation() : undefined}
                    onPointerUp={hifz ? (event) => event.stopPropagation() : undefined}
                    role={hifz ? 'button' : undefined}
                    aria-label={hifz ? `${t('اسمع الآية')} ${ar(a)}` : undefined}
                >
                    {arabicDigits(a)}
                </span>{' '}
            </React.Fragment>,
        );
    });

    const khatmaTools: { label: string; icon: string; onClick: () => void }[] = [
        {
            label: t('انتقال إلى صفحة الخاتمة'),
            icon: 'khatma',
            onClick: () => {
                // the saved mark first: «حفظ علامة الخاتمة» then «انتقال» must come back to it
                const target = bookmark ?? khatma.value.pages;
                goToPage(Math.min(TOTAL_PAGES, Math.max(1, target)));
                setSheet(null);
            },
        },
        { label: t('حفظ علامة الخاتمة'), icon: 'bookmark', onClick: saveBookmark },
        {
            label: t('قرأت'),
            icon: 'check',
            onClick: () => {
                khatma.markRead(page);
                setSheet(null);
            },
        },
    ];

    const tools: { label: string; icon: string; onClick: () => void }[] = [
        { label: t('بحث'), icon: 'search', onClick: () => window.location.assign('#/quran/mushaf') },
        { label: t('حفظ علامة'), icon: 'bookmark', onClick: saveBookmark },
        {
            label: t('انتقال إلى العلامة'),
            icon: 'bookmarkOpen',
            onClick: () => {
                if (bookmark) goToPage(bookmark);
                setSheet(null);
            },
        },
        { label: t('الفهرس'), icon: 'list', onClick: () => window.location.assign('#/quran/mushaf') },
        { label: t('الأجزاء'), icon: 'grid', onClick: () => setSheet('juz') },
        { label: t('الصفحات'), icon: 'pages', onClick: () => setSheet('pages') },
        { label: t('مشاركة'), icon: 'share', onClick: sharePage },
        {
            label: t('قرأت'),
            icon: 'check',
            onClick: () => {
                khatma.markRead(page);
                setSheet(null);
            },
        },
        {
            label: t('الخاتمة'),
            icon: 'khatma',
            onClick: () => {
                goToPage(Math.min(TOTAL_PAGES, Math.max(1, khatma.value.pages + 1)));
                setSheet(null);
            },
        },
        {
            label: t('حفظ الخاتمة'),
            icon: 'bookmark',
            onClick: () => {
                khatma.update({ pages: page });
                setSheet(null);
            },
        },
    ];
    if (mode === 'khatma') {
        tools.length = 0;
        tools.push(...khatmaTools);
    }
    if (!hifz && mode !== 'khatma') {
        // right after «بحث»: the bar grows a third row on a phone and the bottom nav covers it,
        // so the button has to sit in the first row to be seen at all
        tools.splice(1, 0, {
            label: t('تسميع'),
            icon: 'hifz',
            onClick: () => {
                setHifz({ phase: 'hidden' });
                setHifzNote(null);
                setSheet(null);
                stop();
            },
        });
    }
    if (hifz) {
        // one tool swapped for two keeps the bar at the same height, so the page never shifts
        const keep = tools.filter((tool) => tool.label !== t('مشاركة'));
        keep.push({ label: t('رجّع الكلام'), icon: 'hifz', onClick: () => { setHifz(null); setHifzNote(null); setSheet(null); } });
        keep.push({
            label: hifz.phase === 'listening' ? t('خلصت، صحّح') : hifz.phase === 'result' ? t('صحّح تاني') : t('ابدأ التسميع'),
            icon: 'mic',
            onClick: () => {
                setHifzNote(null);
                if (hifz.phase === 'listening') listen.stop();
                else {
                    setHifz({ phase: 'listening' });
                    listen.start();
                }
            },
        });
        tools.length = 0;
        tools.push(...keep);
    }

    return (
        <div className="deen-reader">
            <div className="deen-top">
                <span className="deen-top-juz">{`${t('الجزء')} ${JUZ_NAMES[juz - 1]}`}</span>
                <span className="deen-top-page">{arabicDigits(page)}</span>
                <span className="deen-top-surah">{`${t('سورة')} ${surahLabel(surahNow.name)}`}</span>
            </div>

            <div
                className={`deen-leaf${hifz ? ' is-hifz-mode' : ''}${hifz && hifz.phase === 'hidden' ? ' is-hifz' : ''}`}
                ref={frame}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                role="group"
                aria-label={`${t('صفحة')} ${page} ${t('من')} ${TOTAL_PAGES}`}
                style={{ filter: `brightness(${light}%)` }}
            >
                <div className={`deen-leaf-body${turn ? ` is-turn-${turn}` : ''}`} data-turn={turn ?? 'none'} ref={body} key={page}>
                    {hifz && hifz.phase !== 'result' && rules ? (
                        <div
                            className="deen-leaf-rules"
                            aria-hidden="true"
                            style={{
                                top: `${rules.y}px`,
                                backgroundImage: `repeating-linear-gradient(to bottom, transparent 0px, transparent ${rules.h - 1}px, rgba(90, 63, 22, 0.17) ${rules.h - 1}px, rgba(90, 63, 22, 0.17) ${rules.h}px)`,
                            }}
                        />
                    ) : null}
                    {leafItems}
                    {menu ? (
                        <div
                            className={`deen-ayah-menu is-${menu.step}`}
                            style={{
                                left: `${Math.max(6, Math.min(menu.x - (menu.step === 'listen' ? 88 : 109), Math.max(6, menu.w - (menu.step === 'listen' ? 176 : 218) - 6)))}px`,
                                top: `${Math.max(
                                    6,
                                    Math.min(
                                        menu.step === 'listen' ? (menu.y - 46 < 6 ? menu.y + 24 : menu.y - 46) : menu.y + 18,
                                        Math.max(6, menu.h - (menu.step === 'listen' ? 38 : 214) - 6),
                                    ),
                                )}px`,
                            }}
                            onPointerDown={(event) => event.stopPropagation()}
                            onPointerMove={(event) => event.stopPropagation()}
                            onPointerUp={(event) => event.stopPropagation()}
                        >
                            {menu.step === 'listen' ? (
                                <div className="deen-ayah-menu-row">
                                    <button type="button" className="deen-ayah-menu-listen" onClick={() => setMenu({ ...menu, step: 'reciters' })}>
                                        {t('اسمع')}
                                    </button>
                                    <button type="button" className="deen-ayah-menu-tafsir" onClick={() => openTafsir(menu.s, menu.a)}>
                                        {t('التفسير')}
                                    </button>
                                </div>
                            ) : (
                                <>
                                    <p className="deen-ayah-menu-title">{`${t('آية')} ${arabicDigits(menu.a)} ${t('· اختر القارئ')}`}</p>
                                    <div className="deen-ayah-menu-list">
                                        {RECITERS.map((item) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                className={`deen-ayah-menu-item${item.id === reciter.id ? ' is-current' : ''}`}
                                                onClick={() => {
                                                    update({ reciter: item.id });
                                                    setMenu(null);
                                                    void playOne(menu.s, menu.a, item.id);
                                                }}
                                            >
                                                {item.name}
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    ) : null}
                    {tafsir ? (
                        <div
                            className="deen-tafsir"
                            role="dialog"
                            aria-label={t('التفسير')}
                            onPointerDown={(event) => event.stopPropagation()}
                            onPointerMove={(event) => event.stopPropagation()}
                            onPointerUp={(event) => event.stopPropagation()}
                        >
                            <p className="deen-tafsir-head">
                                {`${t('سورة')} ${surahLabel(surahByNumber(tafsir.s).name)} · ${
                                    tafsir.span && tafsir.span.includes('-')
                                        ? `الآيات ${arabicDigits(tafsir.span.split('-')[0])}-${arabicDigits(tafsir.span.split('-')[1])}`
                                        : `الآية ${arabicDigits(tafsir.a)}`
                                }`}
                            </p>
                            <div className="deen-tafsir-scroll">
                                {tafsir.status === 'loading' ? <p className="deen-tafsir-body is-muted">{t('جارٍ جلب التفسير…')}</p> : null}
                                {tafsir.status === 'error' ? (
                                    <p className="deen-tafsir-body is-error">{isOffline() ? t(OFFLINE_TEXT) : t('تعذر جلب التفسير الآن. تأكد من الاتصال بالإنترنت ثم حاول مرة أخرى.')}</p>
                                ) : null}
                                {tafsir.status === 'ready' ? <p className="deen-tafsir-body">{tafsir.text}</p> : null}
                            </div>
                            <p className="deen-tafsir-src">{t('التفسير الميسر · مجمع الملك فهد لطباعة المصحف الشريف · عبر Quran.com وalquran.cloud')}</p>
                        </div>
                    ) : null}
                    {marker ? (
                        <div className="deen-marker" role="status">
                            <p className="deen-marker-top">{`${t('الجزء')} ${JUZ_NAMES[juz - 1]} ${t('· الحزب')} ${arabicDigits(hizb)}`}</p>
                            <p className="deen-marker-page">{`${t('صفحة')} ${arabicDigits(page)}`}</p>
                            <div className="deen-spread" aria-hidden="true">
                                <span className={`deen-spread-leaf${side === 'right' ? ' is-lit' : ''}`} />
                                <span className="deen-spread-spine" />
                                <span className={`deen-spread-leaf${side === 'left' ? ' is-lit' : ''}`} />
                            </div>
                            <p className="deen-marker-side">{side === 'right' ? t('الصفحة على اليمين') : t('الصفحة على الشمال')}</p>
                            <button
                                type="button"
                                className="deen-marker-play"
                                onPointerDown={(event) => event.stopPropagation()}
                                onPointerUp={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    setMarker(false);
                                    setSheet('actions');
                                }}
                            >
                                {t('اسمع التلاوة')}
                            </button>
                        </div>
                    ) : null}
                </div>
            </div>

            {hifz && hifz.phase === 'result' ? (
                <div className="deen-hifz-score" role="status">
                    <p className="deen-hifz-count">
                        {ar(hifz.result.correct)} من {ar(hifz.result.total)} كلمة صح · {ar(hifz.result.score)}٪
                        {hifz.result.wrong ? ` · ${ar(hifz.result.wrong)} ${t('غلط')}` : ''}
                        {hifz.result.missed ? ` · ${ar(hifz.result.missed)} ${t('ناقص')}` : ''}
                    </p>
                    <p className="deen-hifz-sub">{t('المقارنة على الكلمات اللي اتعرّف عليها من كلامك، مش على نطقك ولا تجويدك.')}</p>
                </div>
            ) : null}
            {hifzNote ? <Note>{hifzNote}</Note> : null}
            {error ? <Note>{error}</Note> : null}

            <p className="deen-read-line">
                {khatmaLeft === 0
                    ? t('ختمت المصحف ✓')
                    : `${t('قريت')} ${ar(khatmaRead)} ${t('من')} ${ar(TOTAL_PAGES)} ${t('صفحة · فاضل')} ${ar(khatmaLeft)}`}
            </p>

            {mode === 'khatma' ? (
                <div className="deen-khatma-bar">
                    {khatmaTools.map((tool) => (
                        <button key={tool.label} type="button" className="deen-khatma-bar-item" onClick={tool.onClick}>
                            <ToolIcon name={tool.icon} />
                            <span>{tool.label}</span>
                        </button>
                    ))}
                </div>
            ) : null}

            <div className="deen-bottom" hidden={!bar}>
                <div className="deen-tools">
                    {tools.map((tool) => (
                        <button key={tool.label} type="button" className="deen-tool" onClick={tool.onClick}>
                            <ToolIcon name={tool.icon} />
                            <span>{tool.label}</span>
                        </button>
                    ))}
                    <label className="deen-tool deen-tool-light">
                        <ToolIcon name="sun" />
                        {hifz && hifz.phase !== 'result' ? (
                            <span className="deen-hifz-hint">{t('الصوت بيتبعت لخدمة التعرف على الكلام في المتصفح.')}</span>
                        ) : (
                            <input
                                type="range"
                                min={35}
                                max={100}
                                value={light}
                                onChange={(event) => setLightAndStore(Number(event.target.value))}
                                aria-label={t('سطوع الصفحة')}
                            />
                        )}
                    </label>
                </div>
            </div>

            {sheet ? (
                <div className="deen-sheet-backdrop" onClick={() => setSheet(null)}>
                    <div className="deen-sheet" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true">
                        {sheet === 'actions' ? (
                            <>
                                <p className="deen-sheet-title">{`${t('سورة')} ${surahLabel(surahNow.name)} ${t('· الآية')} ${ar(spot.a)}`}</p>
                                <p className="deen-sheet-sub">{reciter.name}</p>
                                <div className="deen-sheet-actions">
                                    <button
                                        type="button"
                                        className="deen-button"
                                        onClick={() => {
                                            if (playing) {
                                                stop();
                                                setSheet(null);
                                            } else {
                                                startPlaying();
                                            }
                                        }}
                                    >
                                        {playing ? t('إيقاف') : t('اسمع')}
                                    </button>
                                    <button type="button" className="deen-button deen-button-ghost" onClick={() => setSheet('reciters')}>
                                        {t('شغل')}
                                    </button>
                                </div>
                            </>
                        ) : null}

                        {sheet === 'reciters' ? (
                            <>
                                <p className="deen-sheet-title">{t('اختر القارئ')}</p>
                                <p className="deen-sheet-sub">{`${t('التشغيل من الآية')} ${ar(spot.a)}`}</p>
                                <div className="deen-reciter-list">
                                    {RECITERS.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            className={`deen-reciter-item${item.id === reciter.id ? ' is-current' : ''}`}
                                            onClick={() => {
                                                update({ reciter: item.id });
                                                startPlaying(item.id);
                                            }}
                                        >
                                            <span>{item.name}</span>
                                            {item.id === reciter.id ? <span className="deen-reciter-flag">{t('الحالي')}</span> : null}
                                        </button>
                                    ))}
                                </div>
                            </>
                        ) : null}

                        {sheet === 'juz' ? (
                            <>
                                <p className="deen-sheet-title">{t('الأجزاء')}</p>
                                <div className="deen-juz-grid">
                                    {JUZ_NAMES.map((name, index) => (
                                        <button
                                            key={name}
                                            type="button"
                                            className={`deen-juz${juz === index + 1 ? ' is-current' : ''}`}
                                            onClick={() => {
                                                goToPage(pageOfJuz(index + 1));
                                                setSheet(null);
                                            }}
                                        >
                                            {arabicDigits(index + 1)}
                                        </button>
                                    ))}
                                </div>
                            </>
                        ) : null}

                        {sheet === 'pages' ? (
                            <>
                                <p className="deen-sheet-title">{t('الصفحات')}</p>
                                <p className="deen-sheet-sub">{`${t('من')} ${arabicDigits(1)} ${t('إلى')} ${arabicDigits(TOTAL_PAGES)}`}</p>
                                <form
                                    className="deen-page-form"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        const target = Number(pageInput.replace(/[^0-9٠-٩]/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))));
                                        if (target) goToPage(target);
                                        setSheet(null);
                                    }}
                                >
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        value={pageInput}
                                        onChange={(event) => setPageInput(event.target.value)}
                                        placeholder={t('رقم الصفحة')}
                                        aria-label={t('رقم الصفحة')}
                                    />
                                    <button type="submit" className="deen-button">
                                        {t('انتقال')}
                                    </button>
                                </form>
                            </>
                        ) : null}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function ToolIcon({ name }: { name: string }) {
    const paths: Record<string, React.ReactNode> = {
        search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
        bookmark: <path d="M7 4h10v16l-5-4-5 4z" />,
        bookmarkOpen: <path d="M7 4h10v16l-5-4-5 4z" strokeDasharray="2 2" />,
        list: <><path d="M4 6h16M4 12h16M4 18h10" /></>,
        grid: <><rect x="4" y="4" width="6" height="6" /><rect x="14" y="4" width="6" height="6" /><rect x="4" y="14" width="6" height="6" /><rect x="14" y="14" width="6" height="6" /></>,
        pages: <><rect x="6" y="3" width="12" height="18" rx="2" /><path d="M9 8h6M9 12h6" /></>,
        share: <><circle cx="7" cy="12" r="2.4" /><circle cx="17" cy="6" r="2.4" /><circle cx="17" cy="18" r="2.4" /><path d="M9 11l6-4M9 13l6 4" /></>,
        sun: <><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" /></>,
        hifz: <><path d="M4 6h16M4 12h10M4 18h7" /><path d="M17 13v6M17 13l3 1.5-3 1.5" /></>,
        mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M9 21h6" /></>,
        check: <path d="M5 13l4 4L19 7" />,
        khatma: <><path d="M4 5h7a3 3 0 0 1 3 3v11a3 3 0 0 0-3-3H4z" /><path d="M20 5h-3a3 3 0 0 0-3 3v11a3 3 0 0 1 3-3h3z" /></>,
    };
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <g fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                {paths[name] ?? null}
            </g>
        </svg>
    );
}

/** الخاتمة reader: the same page renderer, with its own position and its own three controls. */
export function KhatmaReader() {
    return <MushafRead mode="khatma" />;
}
