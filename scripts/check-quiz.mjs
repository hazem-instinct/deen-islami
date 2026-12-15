#!/usr/bin/env node
/**
 * Checks the question bank in src/data/quiz.ts.
 *
 * Every question that says it comes from the Quran text (`check`) is recomputed here from
 * the same data the app ships — src/data/quran.json and src/data/quranPages.json — so a
 * count or a page number that drifts from the mushaf fails the build instead of reaching
 * him as a wrong answer.
 *
 * It also enforces the shape: four levels of twenty-five, four options each, one right
 * answer, no repeated question, no repeated option inside a question.
 *
 *   node scripts/check-quiz.mjs
 */
import { readFileSync } from 'node:fs';

const here = new URL('..', import.meta.url).pathname;
const read = (name) => readFileSync(`${here}src/data/${name}`, 'utf8');

const quiz = read('quiz.ts');
const quran = JSON.parse(read('quran.json'));
const pages = JSON.parse(read('quranPages.json'));

// The bank is TypeScript; pull the question objects out of the literal with a tiny scan so
// this check never needs a build step.
const questions = [];
const blockRe = /\{\s*q:\s*'([^']*)',\s*options:\s*\[([^\]]*)\],\s*answer:\s*(\d+),\s*note:\s*'([^']*)'(?:,\s*check:\s*\{\s*kind:\s*'(\w+)',\s*surah:\s*(\d+)\s*\})?\s*\}/g;
let match;
while ((match = blockRe.exec(quiz)) !== null) {
    const [, q, rawOptions, answer, note, kind, surah] = match;
    const options = rawOptions.split(',').map((part) => part.trim().replace(/^'|'$/g, ''));
    questions.push({ q, options, answer: Number(answer), note, check: kind ? { kind, surah: Number(surah) } : null });
}

const levels = [...quiz.matchAll(/id:\s*'([a-z]+)',\s*name:\s*'([^']*)',\s*tag:\s*'([^']*)'/g)].map((m) => ({ id: m[1], name: m[2], tag: m[3] }));

const failures = [];
const fail = (message) => {
    failures.push(message);
    console.log(`  FAIL  ${message}`);
};

const WANTED = [
    ['new', 'مسلم جديد', 'سهلة'],
    ['muslim', 'مسلم', 'متوسطة'],
    ['sheikh', 'شيخ', 'صعبة'],
    ['scholar', 'عالم دين', 'اسطوري'],
];

console.log('\n1. levels');
if (levels.length !== 4) fail(`expected 4 levels, found ${levels.length}`);
WANTED.forEach(([id, name, tag], index) => {
    const found = levels[index];
    if (!found) return;
    if (found.id !== id || found.name !== name || found.tag !== tag) fail(`level ${index + 1} should be ${id}/${name}/${tag}, found ${found.id}/${found.name}/${found.tag}`);
    else console.log(`  ok    ${name} — ${tag}`);
});

console.log('\n2. shape');
if (questions.length !== 100) fail(`expected 100 questions, found ${questions.length}`);
const perLevel = quiz.split(/id:\s*'(?:new|muslim|sheikh|scholar)'/).slice(1).map((chunk) => (chunk.match(/q:\s*'/g) || []).length);
perLevel.forEach((count, index) => {
    if (count !== 25) fail(`level ${index + 1} has ${count} questions, expected 25`);
    else console.log(`  ok    level ${index + 1}: 25`);
});
const seen = new Set();
for (const [index, question] of questions.entries()) {
    const where = `question ${index + 1} (${question.q.slice(0, 30)}…)`;
    if (question.options.length !== 4) fail(`${where}: ${question.options.length} options`);
    if (question.answer < 0 || question.answer >= question.options.length) fail(`${where}: answer index ${question.answer} is out of range`);
    if (new Set(question.options).size !== question.options.length) fail(`${where}: a repeated option`);
    if (!question.note.trim()) fail(`${where}: no note`);
    if (seen.has(question.q)) fail(`${where}: repeated question`);
    seen.add(question.q);
}
if (failures.length === 0) console.log('  ok    every question: 4 distinct options, one answer, a note, no repeats');

console.log('\n3. the Quran facts, recomputed from the shipped text');
const strip = (text) => text.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08F0-\u08F2\u0640]/g, '');
let checked = 0;
for (const question of questions) {
    if (!question.check) continue;
    const surah = quran.surahs[question.check.surah - 1];
    if (!surah) {
        fail(`${question.q}: surah ${question.check.surah} is not in quran.json`);
        continue;
    }
    const right = question.options[question.answer];
    if (question.check.kind === 'ayahs') {
        const count = surah.ayahs.length;
        if (!right.startsWith(String(count))) fail(`${question.q}: answer «${right}» but the text has ${count} ayahs`);
        else console.log(`  ok    ${surah.name.trim()} = ${count} ayahs`);
        checked += 1;
    } else if (question.check.kind === 'page') {
        const page = pages.findIndex((entry) => entry[0] === question.check.surah && entry[1] === 1) + 1;
        if (!page) fail(`${question.q}: no page entry for surah ${question.check.surah}`);
        else if (!right.includes(String(page))) fail(`${question.q}: answer «${right}» but the surah opens on page ${page}`);
        else console.log(`  ok    ${surah.name.trim()} opens on page ${page}`);
        checked += 1;
    }
}
console.log(`  ${checked} questions verified against the shipped Quran text`);
void strip;

if (failures.length > 0) {
    console.log(`\nQUIZ CHECK FAILED — ${failures.length} problem(s).\n`);
    process.exit(1);
}
console.log('\nQUIZ CHECK PASSED\n');
