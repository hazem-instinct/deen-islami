import React from 'react';
import { t, t2 } from '../lib/i18n';
import { useKit } from '../lib/autoOffline';

/** One quiet card for the download the app does by itself: the percentage while it runs, a
 *  plain line when the connection dropped, and nothing at all once it is done. No button. */
export default function KitProgress() {
    const kit = useKit();
    if (kit.phase === 'done' || kit.phase === 'idle') return null;
    if (kit.phase === 'waiting') {
        return (
            <section className="deen-kit is-waiting" role="status">
                <p className="deen-kit-title">{t('التنزيل هيكمل أول ما يرجع النت')}</p>
                <p className="deen-kit-sub">
                    {t2(
                        'التفسير وكتب الحديث الأساسية بتنزل مرة واحدة، وبعدها بتقرا من غير نت. اللي نزل خلاص محفوظ.',
                        'The tafsir and the main hadith books download once, then read with no connection. What is already here stays.',
                    )}
                </p>
            </section>
        );
    }
    return (
        <section className="deen-kit" role="status" aria-live="polite">
            <div className="deen-kit-head">
                <p className="deen-kit-title">{`${t('بينزّل')} ${t(kit.label || 'التفسير')}`}</p>
                <span className="deen-kit-pct">{`${kit.percent}٪`}</span>
            </div>
            <div className="deen-kit-bar" aria-hidden="true">
                <span style={{ width: `${kit.percent}%` }} />
            </div>
            <p className="deen-kit-sub">
                {t2(
                    'مرة واحدة بس: ٢٦ ميجا للتفسير والصحيحين والموطأ، وبعدها كل حاجة بتقرا من غير نت.',
                    'Once only: 26 MB for the tafsir, the two Sahihs and the Muwatta, then everything reads offline.',
                )}
            </p>
        </section>
    );
}
