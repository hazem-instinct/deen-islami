import React from 'react';
import { Link } from '../shim';
import { Card, CardTitle, Note } from '../components/ui';
import { ar } from '../lib/format';
import { TOTAL_PAGES, useKhatma } from '../lib/store';
import { t } from '../lib/i18n';

const BOOKMARK_KEY = 'deen.mushaf.bookmark.v1';

/** الخاتمة: last place he stopped at, and the three controls he asked to keep —
 *  save the khatma mark, go to the khatma page, and mark a page read (the same
 *  action as «قرأت» inside the reader, so the count moves the same way). */
export default function Khatma() {
    const { value, update, markRead, saved } = useKhatma();
    const ephemeral = (saved as { status?: string }).status === 'memory' || saved.ready === false;
    const pages = Math.min(TOTAL_PAGES, Math.max(0, value.pages));
    const next = Math.min(TOTAL_PAGES, pages + 1);
    const [savedMark, setSavedMark] = React.useState(false);

    const saveMark = () => {
        update({ pages });
        try {
            window.localStorage.setItem(BOOKMARK_KEY, String(Math.max(1, pages)));
        } catch {
            /* private mode: the khatma position is still saved above */
        }
        setSavedMark(true);
        window.setTimeout(() => setSavedMark(false), 1800);
    };

    const openAt = (page: number) => {
        try {
            window.sessionStorage.setItem('deen-open-page', String(page));
        } catch {
            /* the reader opens at its own last verse */
        }
    };

    return (
        <>
            <Card className="deen-khatma">
                <p className="deen-next-label">{t('آخر صفحة وقفت عندها')}</p>
                <p className="deen-khatma-percent">{ar(pages)}</p>
            </Card>

            <Card>
                <CardTitle>{t('الخاتمة')}</CardTitle>
                <div className="deen-khatma-actions">
                    <button type="button" className="deen-button" onClick={saveMark}>
                        {savedMark ? t('اتحفظت ✓') : t('حفظ علامة الخاتمة')}
                    </button>
                    <Link to="/quran/mushaf/read" className="deen-button is-quiet" onClick={() => openAt(Math.max(1, pages))}>
                        {t('الذهاب للخاتمة')}
                    </Link>
                    <button
                        type="button"
                        className="deen-button is-quiet"
                        onClick={() => {
                            markRead(next);
                        }}
                    >
                        {`${t('قرأت الصفحة')} ${ar(next)}`}
                    </button>
                </div>
                <Note>
                    {ephemeral
                        ? t('هذا المتصفح لا يحفظ التقدم بين الجلسات، فالتقدم يبقى في هذه الجلسة فقط.')
                        : t('تقدمك محفوظ على جهازك، ويبقى كما هو عند فتح التطبيق مرة أخرى.')}
                </Note>
            </Card>
        </>
    );
}
