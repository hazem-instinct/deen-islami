import React, { useState } from 'react';
import { Card, CardTitle, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { ar } from '../lib/format';
import { LEVELS, type Level } from '../data/quiz';
import { t } from '../lib/i18n';

export default function Quiz() {
    const [level, setLevel] = useState<Level | null>(null);
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const [finished, setFinished] = useState(false);

    const open = (next: Level) => {
        setLevel(next);
        setIndex(0);
        setPicked(null);
        setScore(0);
        setFinished(false);
    };

    const close = () => {
        setLevel(null);
        setIndex(0);
        setPicked(null);
        setScore(0);
        setFinished(false);
    };

    if (!level) {
        return (
            <>
                <RouteTabs items={QURAN_TABS} />
                <Card>
                    <CardTitle hint={`${ar(LEVELS.reduce((total, item) => total + item.questions.length, 0))} ${t('سؤال')}`}>{t('أسئلة قرآن')}</CardTitle>
                    <p className="deen-quiz-lead">{t('اختار المستوى اللي يناسبك. كل مستوى')} {ar(25)} {t('سؤال، والأسئلة بتصعب مع كل مستوى.')}</p>
                    <ul className="deen-levels">
                        {LEVELS.map((item, levelIndex) => (
                            <li key={item.id}>
                                <button type="button" className="deen-level" onClick={() => open(item)}>
                                    <span className="deen-level-main">
                                        <span className="deen-level-name">{item.name}</span>
                                        <span className={`deen-level-tag is-${levelIndex + 1}`}>{item.tag}</span>
                                    </span>
                                    <span className="deen-level-count">{ar(item.questions.length)} {t('سؤال')}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                    <Note>{t('الإجابات كلها من القرآن نفسه أو من ثوابت معروفة، وكل سؤال بيوريك المصدر بعد ما تجاوب.')}</Note>
                </Card>
            </>
        );
    }

    const question = level.questions[index];

    const choose = (option: number) => {
        if (picked !== null) return;
        setPicked(option);
        if (option === question.answer) setScore((current) => current + 1);
    };

    const next = () => {
        if (index + 1 >= level.questions.length) {
            setFinished(true);
            return;
        }
        setIndex(index + 1);
        setPicked(null);
    };

    if (finished) {
        const total = level.questions.length;
        return (
            <>
                <RouteTabs items={QURAN_TABS} />
                <Card className="deen-quiz-result">
                    <p className="deen-next-label">{level.name} · {level.tag}</p>
                    <p className="deen-khatma-percent">
                        {ar(score)} من {ar(total)}
                    </p>
                    <p className="deen-next-count">
                        {score === total
                            ? t('ما شاء الله، كل الإجابات صحيحة.')
                            : score >= total * 0.7
                              ? t('نتيجة طيبة. جرّب المستوى اللي بعده.')
                              : score >= total / 2
                                ? t('نتيجة متوسطة. أعد المستوى تاني.')
                                : t('راجع الأسئلة وحاول مرة أخرى.')}
                    </p>
                    <div className="deen-row-actions deen-between">
                        <button type="button" className="deen-button" onClick={() => open(level)}>
                            {t('أعد المستوى')}
                        </button>
                        <button type="button" className="deen-button is-quiet" onClick={close}>
                            {t('المستويات')}
                        </button>
                    </div>
                </Card>
            </>
        );
    }

    return (
        <>
            <RouteTabs items={QURAN_TABS} />
            <Card>
                <p className="deen-quiz-progress">
                    {level.name} · {level.tag} · السؤال {ar(index + 1)} من {ar(level.questions.length)} · النتيجة {ar(score)}
                </p>
                <h3 className="deen-quiz-question">{question.q}</h3>
                <div className="deen-options">
                    {question.options.map((option, optionIndex) => {
                        const isAnswer = optionIndex === question.answer;
                        const chosen = picked === optionIndex;
                        const state = picked === null ? '' : isAnswer ? 'is-right' : chosen ? 'is-wrong' : 'is-quiet';
                        return (
                            <button
                                key={option}
                                type="button"
                                className={`deen-option ${state}`}
                                onClick={() => choose(optionIndex)}
                                aria-pressed={chosen}
                            >
                                {option}
                            </button>
                        );
                    })}
                </div>
                {picked !== null ? (
                    <>
                        <p className={`deen-answer ${picked === question.answer ? 'is-right' : 'is-wrong'}`}>
                            {picked === question.answer ? t('إجابة صحيحة.') : t('الإجابة الصحيحة: ') + question.options[question.answer]}
                        </p>
                        <Note>{question.note}</Note>
                        <div className="deen-row-actions deen-between">
                            <button type="button" className="deen-button" onClick={next}>
                                {index + 1 >= level.questions.length ? t('اعرض النتيجة') : t('السؤال التالي')}
                            </button>
                            <button type="button" className="deen-button is-quiet" onClick={close}>
                                {t('المستويات')}
                            </button>
                        </div>
                    </>
                ) : null}
            </Card>
        </>
    );
}
