import React, { useState } from 'react';
import { Card, Note, RouteTabs, QURAN_TABS } from '../components/ui';
import { ar } from '../lib/format';
import { QUESTIONS } from '../data/quiz';

export default function Quiz() {
    const [index, setIndex] = useState(0);
    const [picked, setPicked] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const [finished, setFinished] = useState(false);
    const question = QUESTIONS[index];

    const choose = (option: number) => {
        if (picked !== null) return;
        setPicked(option);
        if (option === question.answer) setScore((current) => current + 1);
    };

    const next = () => {
        if (index + 1 >= QUESTIONS.length) {
            setFinished(true);
            return;
        }
        setIndex(index + 1);
        setPicked(null);
    };

    const restart = () => {
        setIndex(0);
        setPicked(null);
        setScore(0);
        setFinished(false);
    };

    return (
        <>
            <RouteTabs items={QURAN_TABS} />

            {finished ? (
                <Card className="deen-quiz-result">
                    <p className="deen-next-label">انتهت الأسئلة</p>
                    <p className="deen-khatma-percent">
                        {ar(score)} من {ar(QUESTIONS.length)}
                    </p>
                    <p className="deen-next-count">
                        {score === QUESTIONS.length
                            ? 'ما شاء الله، كل الإجابات صحيحة.'
                            : score >= QUESTIONS.length / 2
                              ? 'نتيجة طيبة. أعد الأسئلة اللي غلطت فيها.'
                              : 'راجع الأسئلة وحاول مرة أخرى.'}
                    </p>
                    <button type="button" className="deen-button" onClick={restart}>
                        ابدأ من جديد
                    </button>
                </Card>
            ) : (
                <Card>
                    <p className="deen-quiz-progress">
                        السؤال {ar(index + 1)} من {ar(QUESTIONS.length)} · النتيجة {ar(score)}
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
                                {picked === question.answer ? 'إجابة صحيحة.' : 'الإجابة الصحيحة: ' + question.options[question.answer]}
                            </p>
                            <Note>{question.note}</Note>
                            <button type="button" className="deen-button" onClick={next}>
                                {index + 1 >= QUESTIONS.length ? 'اعرض النتيجة' : 'السؤال التالي'}
                            </button>
                        </>
                    ) : null}
                </Card>
            )}
        </>
    );
}
