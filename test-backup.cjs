const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const DL = '/tmp/dl';
const SHOTS = '/downloads/shots';
fs.rmSync(DL, { recursive: true, force: true });
fs.mkdirSync(DL, { recursive: true });

const SEED = {
    'deen.khatma.v1': JSON.stringify({ pages: 123, daily: 20, day: '2026-12-16', todayPages: 4 }),
    'deen.tasbih.v1': JSON.stringify({ dhikr: 'subhan', count: 27, target: 33, rounds: 2 }),
    'deen.mushaf.bookmark.v1': '42',
};

(async () => {
    const browser = await puppeteer.launch({
        executablePath: '/usr/bin/google-chrome',
        headless: 'new',
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
        defaultViewport: { width: 412, height: 915, deviceScaleFactor: 2 },
    });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const cdp = await page.createCDPSession();
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });

    await page.evaluateOnNewDocument((seed) => {
        if (!sessionStorage.getItem('seeded')) {
            for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, v);
            sessionStorage.setItem('seeded', '1');
        }
    }, SEED);

    const base = 'http://localhost:8099/';
    await page.goto(base + '#/salah', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1500));

    const readKeys = () =>
        page.evaluate(() => ({
            khatma: localStorage.getItem('deen.khatma.v1'),
            tasbih: localStorage.getItem('deen.tasbih.v1'),
            bookmark: localStorage.getItem('deen.mushaf.bookmark.v1'),
        }));

    console.log('before export:', JSON.stringify(await readKeys()));

    // --- the settings card as he sees it
    const card = await page.evaluateHandle(() => {
        const titles = [...document.querySelectorAll('.deen-card, section, div')];
        const title = [...document.querySelectorAll('*')].find((n) => n.children.length === 0 && n.textContent.trim() === 'نسخة احتياطية');
        return title ? title.closest('.deen-card') || title.parentElement.parentElement : null;
    });
    await page.evaluate(() => {
        const t = [...document.querySelectorAll('*')].find((n) => n.children.length === 0 && n.textContent.trim() === 'نسخة احتياطية');
        if (t) t.scrollIntoView({ block: 'center' });
    });
    await new Promise((r) => setTimeout(r, 400));
    await page.screenshot({ path: SHOTS + '/nasayem-backup-card.png' });

    // --- export
    const clicked = await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'نزّل نسخة');
        if (!btn) return false;
        btn.click();
        return true;
    });
    console.log('export button found:', clicked);
    await new Promise((r) => setTimeout(r, 2500));
    const files = fs.readdirSync(DL).filter((f) => f.endsWith('.json'));
    console.log('downloaded:', files);
    const file = path.join(DL, files[0]);
    const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
    console.log('file keys:', Object.keys(payload.data).sort().join(','));
    console.log('file bytes:', fs.statSync(file).size);
    await page.screenshot({ path: SHOTS + '/nasayem-backup-exported.png' });

    // --- wipe everything the app keeps
    await page.evaluate(() => localStorage.clear());
    await page.reload({ waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1200));
    console.log('after wipe:', JSON.stringify(await readKeys()));

    // --- import through the picker
    const input = await page.$('input[type=file]');
    await input.uploadFile(file);
    await new Promise((r) => setTimeout(r, 3500));
    console.log('after import:', JSON.stringify(await readKeys()));
    const message = await page.evaluate(() => {
        const n = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /رجّعت/.test(x.textContent));
        return n ? n.textContent.trim() : null;
    });
    console.log('message on screen:', message);
    await page.screenshot({ path: SHOTS + '/nasayem-backup-restored.png' });

    // --- the values on the screens that own them
    await page.goto(base + '#/tasbih', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1200));
    const tasbihText = await page.evaluate(() => document.querySelector('.deen-main')?.innerText.slice(0, 300));
    console.log('tasbih screen:', JSON.stringify(tasbihText));
    await page.screenshot({ path: SHOTS + '/nasayem-backup-tasbih.png' });

    await page.goto(base + '#/quran', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1200));
    const khatmaText = await page.evaluate(() => document.querySelector('.deen-main')?.innerText.slice(0, 300));
    console.log('khatma screen:', JSON.stringify(khatmaText));
    await page.screenshot({ path: SHOTS + '/nasayem-backup-khatma.png' });

    // --- a bad file must change nothing
    fs.writeFileSync('/tmp/dl/broken.json', 'not json at all');
    await page.goto(base + '#/salah', { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 1000));
    const input2 = await page.$('input[type=file]');
    await input2.uploadFile('/tmp/dl/broken.json');
    await new Promise((r) => setTimeout(r, 1500));
    console.log('after bad file:', JSON.stringify(await readKeys()));
    const badMsg = await page.evaluate(() => {
        const n = [...document.querySelectorAll('*')].find((x) => x.children.length === 0 && /مش مقروء/.test(x.textContent));
        return n ? n.textContent.trim() : null;
    });
    console.log('bad file message:', badMsg);
    await page.screenshot({ path: SHOTS + '/nasayem-backup-badfile.png' });

    console.log('page errors:', errors);
    await browser.close();
})();
