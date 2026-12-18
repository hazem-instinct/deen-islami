#!/usr/bin/env node
/**
 * Writes chunks.json: the chunk files the entry bundle imports, so the service worker can
 * keep them for an offline start. Lazily loaded screens are left out on purpose — they are
 * cached the moment he opens them, and precaching the Quran data at install would put the
 * weight back on the first load.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dir = resolve(join(here, '..'));
const meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
const outputs = meta.outputs;

const seen = new Set();
const walk = (name) => {
    const key = Object.keys(outputs).find((path) => path.endsWith(`/${name}`) || path === name);
    if (!key) return;
    for (const next of outputs[key].imports ?? []) {
        // dynamic imports are the screens he has not opened yet: they cache themselves then
        if (next.kind && next.kind !== 'import-statement') continue;
        const file = next.path.split('/').pop();
        if (seen.has(file)) continue;
        seen.add(file);
        walk(file);
    }
};

walk('main.js');
const list = [...seen].map((file) => `./${file}`).sort();
const lazy = Object.keys(outputs)
    .map((path) => path.split('/').pop())
    .filter((file) => file.startsWith('chunk-') && !seen.has(file))
    .sort()
    .map((file) => `./${file}`);
writeFileSync(join(dir, 'chunks.json'), `${JSON.stringify(list, null, 2)}\n`);
writeFileSync(join(dir, 'chunks-lazy.json'), `${JSON.stringify(lazy, null, 2)}\n`);
console.log(`chunks.json: ${list.length} entry chunks · chunks-lazy.json: ${lazy.length} screen chunks`);
