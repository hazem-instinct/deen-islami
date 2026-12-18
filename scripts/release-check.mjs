#!/usr/bin/env node
/**
 * Release gate: run this after every deploy, before telling anyone the update is live.
 *
 * It answers one question: is the site actually serving the build I just made?
 * Two passes, both required:
 *   1. Files — the published HTML, every asset it references, and sw.js are fetched with a
 *      cache-busting query, must be non-empty, and must be byte-identical to the local build.
 *   2. Browser — the home screen and the mushaf reader are loaded in a real Chrome at an
 *      Android phone size, once with a fresh profile and once again with the service worker
 *      already active, and both must render.
 *
 * Any failure exits non-zero with the reason. Nothing is "probably fine".
 *
 *   node scripts/release-check.mjs --url https://hazem-instinct.github.io/nasayem/
 *   CHROME_PATH=/usr/bin/google-chrome node scripts/release-check.mjs --dir . --url ...
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const arg = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const dir = resolve(arg('dir', join(here, '..')));
const base = arg('url', 'https://hazem-instinct.github.io/nasayem/').replace(/\/?$/, '/');
const bust = () => `cb=${Date.now()}${Math.floor(Math.random() * 1e6)}`;

const failures = [];
const notes = [];
const fail = (message) => {
    failures.push(message);
    console.log(`  FAIL  ${message}`);
};
const pass = (message) => console.log(`  ok    ${message}`);

const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');

async function fetchBytes(url) {
    const response = await fetch(url, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } });
    const body = Buffer.from(await response.arrayBuffer());
    return { status: response.status, body };
}

/* ---------- pass 1: the published files ---------- */

console.log(`\n1. published files at ${base}`);

let html = '';
try {
    const root = await fetchBytes(`${base}?${bust()}`);
    if (root.status !== 200) fail(`the site root returned HTTP ${root.status}`);
    else if (root.body.length === 0) fail('the site root returned an empty page (this is the blank-screen failure)');
    else {
        html = root.body.toString('utf8');
        pass(`site root: HTTP 200, ${root.body.length} bytes`);
    }
} catch (error) {
    fail(`the site root could not be fetched: ${error.message}`);
}

const referenced = [...html.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((match) => match[1]);
const assets = [...new Set([...referenced, 'sw.js'])].filter((name) => !name.endsWith('/'));
if (assets.length === 0) fail('the published HTML referenced no local assets, so the page cannot boot');

const checked = new Set();
for (const asset of assets) {
    const [path] = asset.split('?');
    if (checked.has(path)) continue;
    checked.add(path);
    const localPath = join(dir, path);
    let remote;
    try {
        remote = await fetchBytes(`${base}${path}?${bust()}`);
    } catch (error) {
        fail(`${path}: could not be fetched (${error.message})`);
        continue;
    }
    if (remote.status !== 200) {
        fail(`${path}: HTTP ${remote.status}`);
        continue;
    }
    if (remote.body.length === 0) {
        fail(`${path}: served 0 bytes (the file is missing from the published site)`);
        continue;
    }
    if (!existsSync(localPath)) {
        notes.push(`${path}: served ${remote.body.length} bytes, no local copy to compare against`);
        pass(`${path}: HTTP 200, ${remote.body.length} bytes (no local copy to compare)`);
        continue;
    }
    const local = readFileSync(localPath);
    if (local.length === 0) {
        fail(`${path}: the local build file is empty, run npm run build first`);
        continue;
    }
    if (sha(local) !== sha(remote.body)) {
        fail(`${path}: served ${remote.body.length} bytes but the local build is ${local.length} bytes (different content)`);
        continue;
    }
    pass(`${path}: HTTP 200, ${remote.body.length} bytes, identical to the local build`);
}

const appVersion = (() => {
    try {
        return readFileSync(join(dir, 'src/lib/updates.ts'), 'utf8').match(/APP_VERSION = '([^']+)'/)?.[1] ?? null;
    } catch {
        return null;
    }
})();
const swVersion = (() => {
    try {
        return readFileSync(join(dir, 'sw.js'), 'utf8').match(/VERSION = '([^']+)'/)?.[1] ?? null;
    } catch {
        return null;
    }
})();
if (appVersion && swVersion && appVersion !== swVersion) fail(`sw.js is ${swVersion} but the app bundle is ${appVersion}; bump both together`);
else if (appVersion && swVersion) pass(`versions agree: sw.js ${swVersion}, app ${appVersion}`);
if (appVersion && !html.includes(`main.js?v=${appVersion.replace(/^v/, '')}`)) {
    notes.push('the HTML asset stamp does not carry the current version; the next deploy will not reach devices by itself');
}

/* ---------- pass 2: a real browser ---------- */

console.log('\n2. a real browser at Android size');

const chromePath = [
    process.env.CHROME_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].find((candidate) => candidate && existsSync(candidate));

if (!chromePath) {
    fail('no Chrome found; set CHROME_PATH to the Chrome binary');
} else {
    let puppeteer;
    try {
        puppeteer = (await import('puppeteer-core')).default;
    } catch {
        fail('puppeteer-core is not installed; run npm install');
    }
    if (puppeteer) {
        const browser = await puppeteer.launch({
            executablePath: chromePath,
            headless: 'new',
            userDataDir: join(process.env.TMPDIR ?? '/tmp', `deen-release-check-${Date.now()}`),
            args: ['--no-sandbox', '--lang=ar-EG'],
        });
        const page = await browser.newPage();
        await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
        const errors = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
            if (message.type() === 'error') errors.push(message.text());
        });

        const renders = async (label) => {
            const shell = await page.evaluate(() => Boolean(document.querySelector('.deen-shell')));
            const text = await page.evaluate(() => document.body.innerText.trim().length);
            const version = await page.evaluate(() => (document.querySelector('.deen-version') || {}).textContent ?? '');
            if (!shell || text < 200) fail(`${label}: the app did not render (shell ${shell}, ${text} characters of text)`);
            else if (appVersion && !version.includes(appVersion)) fail(`${label}: the page shows «${version.trim()}» but the build is ${appVersion}`);
            else pass(`${label}: rendered, ${text} characters, ${version.trim()}`);
        };

        try {
            await page.goto(`${base}?${bust()}`, { waitUntil: 'networkidle2', timeout: 60000 });
            await new Promise((r) => setTimeout(r, 3000));
            const greeting = await page.evaluate(() => {
                const box = document.querySelector('.deen-welcome');
                return box ? box.innerText.trim() : '';
            });
            if (!greeting || !greeting.includes('صلّ على النبي')) fail('first open: the greeting screen did not show');
            else pass('first open shows the greeting before the app');

            // the greeting is a first-run screen: mark it seen the way the app does and check the app itself
            await page.evaluate(() => window.localStorage.setItem('deen.onboarded.v1', 'true'));
            await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
            await new Promise((r) => setTimeout(r, 3000));
            await renders('first load, fresh profile');

            await page.reload({ waitUntil: 'networkidle2', timeout: 60000 });
            await new Promise((r) => setTimeout(r, 2500));
            const sw = await page.evaluate(async () => {
                const registration = await navigator.serviceWorker.getRegistration();
                return registration?.active?.state ?? null;
            });
            await renders(`second load with the service worker ${sw ?? 'missing'}`);
            if (!sw) fail('the service worker did not activate, so offline and update behaviour is untested');

            await page.goto(`${base}#/quran/mushaf/read`, { waitUntil: 'networkidle2', timeout: 60000 });
            await new Promise((r) => setTimeout(r, 3000));
            const leaf = await page.evaluate(() => {
                const body = document.querySelector('.deen-leaf-body');
                return body ? body.innerText.trim().length : 0;
            });
            if (leaf < 40) fail(`the mushaf reader did not draw its page (${leaf} characters)`);
            else pass(`mushaf reader drew its page (${leaf} characters)`);

            // Navigation smoke test: every bottom tab and every tile in «تصنيفات» must open a real
            // screen through the visible UI. This is what would have caught «اسأل» disappearing.
            for (const tab of ['الرئيسية', 'قرآن', 'اسأل', 'تصنيفات', 'إعدادات']) {
                const clicked = await page.evaluate((label) => {
                    const item = [...document.querySelectorAll('.deen-bottomnav-item')].find((a) => a.textContent.includes(label));
                    if (!item) return false;
                    item.click();
                    return true;
                }, tab);
                if (!clicked) {
                    fail(`navigation: the «${tab}» tab is missing from the bottom bar`);
                    continue;
                }
                await new Promise((r) => setTimeout(r, 1500));
                const state = await page.evaluate(() => ({ text: document.body.innerText.trim().length, hash: window.location.hash }));
                if (state.text < 200) fail(`navigation: the «${tab}» tab did not open a screen (${state.text} characters)`);
                else pass(`navigation: «${tab}» opens ${state.hash || '#/'}`);
            }

            await page.evaluate(() => {
                const back = [...document.querySelectorAll('.deen-bottomnav-item')].find((a) => a.textContent.includes('تصنيفات'));
                if (back) back.click();
            });
            await new Promise((r) => setTimeout(r, 1500));
            const tiles = await page.evaluate(() =>
                [...document.querySelectorAll('.deen-tile')].map((tile) => ({
                    name: (tile.querySelector('.deen-tile-name') || tile).textContent.trim(),
                    href: tile.getAttribute('href') || '',
                })),
            );
            if (tiles.length === 0) fail('navigation: «تصنيفات» shows no tiles at all');
            else pass(`navigation: «تصنيفات» lists ${tiles.length} tiles`);
            for (const tileInfo of tiles) {
                const name = tileInfo.name;
                const result = await page.evaluate(async (target) => {
                    const back = [...document.querySelectorAll('.deen-bottomnav-item')].find((a) => a.textContent.includes('تصنيفات'));
                    if (back) back.click();
                    // the grid has to be back before the next tile is looked up
                    for (let wait = 0; wait < 20; wait += 1) {
                        if (document.querySelectorAll('.deen-tile').length > 0) break;
                        await new Promise((r) => setTimeout(r, 250));
                    }
                    await new Promise((r) => setTimeout(r, 600));
                    const tile = [...document.querySelectorAll('.deen-tile')].find((t) => (t.getAttribute('href') || '') === target.href);
                    if (!tile) return { found: false };
                    tile.scrollIntoView({ block: 'center' });
                    const box = tile.getBoundingClientRect();
                    tile.click();
                    await new Promise((r) => setTimeout(r, 1400));
                    return { found: true, visible: box.width > 0 && box.height > 0, hash: window.location.hash, text: document.body.innerText.trim().length };
                }, tileInfo);
                if (!result.found) fail(`navigation: the «${name}» tile is not in the grid`);
                else if (!result.visible) fail(`navigation: the «${name}» tile has no size on screen`);
                else if (result.text < 150) fail(`navigation: the «${name}» tile opened an empty screen (${result.text} characters)`);
                else pass(`navigation: «${name}» opens ${result.hash}`);
            }
        } catch (error) {
            fail(`browser pass threw: ${error.message}`);
        }

        const pageErrors = [...new Set(errors)].filter((message) => !/favicon/i.test(message));
        if (pageErrors.length > 0) fail(`the page reported errors: ${pageErrors.slice(0, 3).join(' | ')}`);
        else pass('no page errors');
        await browser.close();
    }
}

/* ---------- verdict ---------- */

if (notes.length > 0) {
    console.log('\nnotes');
    for (const note of notes) console.log(`  note  ${note}`);
}
if (failures.length > 0) {
    console.log(`\nRELEASE CHECK FAILED — ${failures.length} problem(s). Do not announce this deploy.\n`);
    process.exit(1);
}
console.log('\nRELEASE CHECK PASSED — the live site is serving this build.\n');
