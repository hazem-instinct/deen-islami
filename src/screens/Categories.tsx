import React from 'react';
import { Link } from '../shim';
import { t } from '../lib/i18n';

type Tile = { to: string; name: string; hint: string; icon: string };

/** Simple line icons drawn inline, so they look the same on every phone. */
function TileIcon({ name }: { name: string }) {
    const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    const shapes: Record<string, React.ReactNode> = {
        salah: (
            <>
                <path d="M5 20h14" {...common} />
                <path d="M7 20v-6a5 5 0 0 1 10 0v6" {...common} />
                <path d="M12 4c1.4 1.2 1.4 2.6 0 3.8-1.4-1.2-1.4-2.6 0-3.8z" {...common} />
            </>
        ),
        tasbih: (
            <>
                <circle cx="12" cy="9" r="4.2" {...common} />
                <path d="M12 13.2V20" {...common} />
                <path d="M9 20h6" {...common} />
            </>
        ),
        prophets: (
            <>
                <path d="M5 5.5h6a2 2 0 0 1 2 2V19H7a2 2 0 0 1-2-2z" {...common} />
                <path d="M19 5.5h-6v13.5h6z" {...common} />
            </>
        ),
        hadith: (
            <>
                <path d="M6 4.5h12v15H6z" {...common} />
                <path d="M9 8h6M9 11.5h6M9 15h4" {...common} />
            </>
        ),
        ask: (
            <>
                <path d="M12 4.5a6 6 0 0 0-4.2 10.3L6 20l4-1.4a6 6 0 1 0 2-14.1z" {...common} />
                <path d="M10 10.2a2 2 0 1 1 2.6 1.9c-.6.2-.9.7-.9 1.3v.3" {...common} />
                <path d="M11.7 15.6h.02" {...common} />
            </>
        ),
        library: (
            <>
                <path d="M5 6h3v14H5zM10 6h3v14h-3z" {...common} />
                <path d="M15.5 6.6l3 13.2" {...common} />
            </>
        ),
        qibla: (
            <>
                <circle cx="12" cy="12" r="7.5" {...common} />
                <path d="M9.5 14.5l2-5 3 2-5 3z" {...common} />
            </>
        ),
        adhkar: (
            <>
                <circle cx="12" cy="12" r="4" {...common} />
                <path d="M12 3v2.4M12 18.6V21M4.5 12H3M21 12h-1.5M6.4 6.4 5.2 5.2M18.8 18.8l-1.2-1.2M17.6 6.4l1.2-1.2M5.2 18.8l1.2-1.2" {...common} />
            </>
        ),
        duas: (
            <>
                <path d="M8 20c-1.6-1.6-2.4-3.6-2.4-6 0-2.6.8-4.6 2.4-6" {...common} />
                <path d="M16 20c1.6-1.6 2.4-3.6 2.4-6 0-2.6-.8-4.6-2.4-6" {...common} />
                <path d="M12 4v9" {...common} />
            </>
        ),
        listen: (
            <>
                <path d="M6 14v-2a6 6 0 0 1 12 0v2" {...common} />
                <path d="M6 14h2.5v5H7a1 1 0 0 1-1-1zM18 14h-2.5v5H17a1 1 0 0 0 1-1z" {...common} />
            </>
        ),
        hifz: (
            <>
                <rect x="9" y="4" width="6" height="10" rx="3" {...common} />
                <path d="M6 11a6 6 0 0 0 12 0M12 17v3" {...common} />
            </>
        ),
        quiz: (
            <>
                <circle cx="12" cy="12" r="7.5" {...common} />
                <path d="M9.8 9.6a2.3 2.3 0 1 1 3.4 2c-.8.5-1.2 1-1.2 1.9" {...common} />
                <path d="M12 16.6h.01" {...common} />
            </>
        ),
        khatma: (
            <>
                <path d="M5 5.5h5.5A1.5 1.5 0 0 1 12 7v12a2 2 0 0 0-2-2H5z" {...common} />
                <path d="M19 5.5h-5.5A1.5 1.5 0 0 0 12 7v12a2 2 0 0 1 2-2h5z" {...common} />
                <path d="M9.4 9.5h1.6M13 9.5h1.6" {...common} />
            </>
        ),
        mushaf: (
            <>
                <path d="M5 5.5h5.5A1.5 1.5 0 0 1 12 7v12a2 2 0 0 0-2-2H5z" {...common} />
                <path d="M19 5.5h-5.5A1.5 1.5 0 0 0 12 7v12a2 2 0 0 1 2-2h5z" {...common} />
            </>
        ),
    };
    return (
        <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
            {shapes[name] ?? shapes.mushaf}
        </svg>
    );
}

/** Everything that is not one of the four tabs, as squares. The order is the order he asked
 *  for: worship first, then reading, then the tools. */
const TILES: Tile[] = [
    { to: '/khatma', name: 'الخاتمة', hint: 'آخر صفحة وقفت عندها', icon: 'khatma' },
    { to: '/salah', name: 'الصلاة', hint: 'المواقيت والقبلة', icon: 'salah' },
    { to: '/tasbih', name: 'التسبيح', hint: 'عدّاد الأذكار', icon: 'tasbih' },
    { to: '/prophets', name: 'قصص الأنبياء', hint: '٢٥ نبيًا بنص وصوت', icon: 'prophets' },
    { to: '/hadith', name: 'الأحاديث', hint: 'سبعة كتب', icon: 'hadith' },
    { to: '/library', name: 'المكتبة', hint: 'تفسير وكتب', icon: 'library' },
    { to: '/ask', name: 'اسأل', hint: 'دور في المصادر', icon: 'ask' },
    { to: '/qibla', name: 'القبلة', hint: 'اتجاه الكعبة', icon: 'qibla' },
    { to: '/adhkar', name: 'الأذكار', hint: 'صباح ومساء', icon: 'adhkar' },
    { to: '/adhkar/duas', name: 'الأدعية', hint: 'أدعية مأثورة', icon: 'duas' },
    { to: '/quran/listen', name: 'الاستماع', hint: 'تلاوة صوتية', icon: 'listen' },
    { to: '/quran/hifz', name: 'التحفيظ', hint: 'سماع وتصحيح', icon: 'hifz' },
    { to: '/quran/quiz', name: 'الاختبار', hint: 'أسئلة ومراجعة', icon: 'quiz' },
    { to: '/quran/mushaf', name: 'المصحف', hint: 'قراءة بالصفحة', icon: 'mushaf' },
];

export default function Categories() {
    return (
        <div className="deen-categories">
            <h2 className="deen-cat-title">{t('تصنيفات')}</h2>
            <p className="deen-cat-lead">{t('كل أدوات نسائم في مكان واحد، تدوس على اللي عايزه.')}</p>
            <ul className="deen-cat-grid">
                {TILES.map((tile) => (
                    <li key={tile.to}>
                        <Link to={tile.to} className="deen-tile">
                            <span className="deen-tile-glyph" aria-hidden="true">
                                <TileIcon name={tile.icon} />
                            </span>
                            <span className="deen-tile-name">{t(tile.name)}</span>
                            <span className="deen-tile-hint">{t(tile.hint)}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </div>
    );
}
