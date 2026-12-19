import puppeteer from 'puppeteer-core';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
    const clean = decodeURIComponent((req.url || '/').split('?')[0]);
    const file = join('/downloads/deen-islami', clean === '/' ? 'index.html' : clean);
    try {
        const body = readFileSync(file);
        res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
        res.end(body);
    } catch (error) {
        res.writeHead(404);
        res.end('missing');
    }
});
await new Promise((resolve) => server.listen(8100, '127.0.0.1', resolve));

const chromePath = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
    .find((p) => p && existsSync(p));

const ROUTES = [
    ['/', 'الرئيسية'],
    ['/#/quran', 'قرآن'],
    ['/#/quran/listen', 'الاستماع'],
    ['/#/quran/hifz', 'التحفيظ'],
    ['/#/quran/quiz', 'الاختبار'],
    ['/#/quran/mushaf', 'المصحف'],
    ['/#/quran/mushaf/read', 'المصحف قراءة'],
    ['/#/ask', 'اسأل'],
    ['/#/categories', 'تصنيفات'],
    ['/#/khatma', 'الخاتمة'],
    ['/#/salah', 'الصلاة'],
    ['/#/tasbih', 'التسبيح'],
    ['/#/prophets', 'قصص الأنبياء'],
    ['/#/prophets/adam', 'آدم'],
    ['/#/hadith', 'الأحاديث'],
    ['/#/library', 'المكتبة'],
    ['/#/qibla', 'القبلة'],
    ['/#/adhkar', 'الأذكار'],
    ['/#/adhkar/duas', 'الأدعية'],
    ['/#/settings', 'إعدادات'],
];

const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: 'new',
    userDataDir: `/tmp/audit-${Date.now()}`,
    args: ['--no-sandbox', '--lang=ar-EG'],
});
const page = await browser.newPage();
await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/* dark theme before the app boots */
await page.goto('http://localhost:8100/', { waitUntil: 'domcontentloaded' });
await new Promise((r) => setTimeout(r, 1200));
for (let k = 0; k < 8; k += 1) {
    const next = await page.$('.deen-welcome-next');
    if (!next) break;
    await next.click();
    await new Promise((r) => setTimeout(r, 500));
}
await page.evaluate(() => {
    try {
        const raw = window.localStorage.getItem('deen-settings');
        if (raw) {
            const parsed = JSON.parse(raw);
            parsed.theme = 'dark';
            window.localStorage.setItem('deen-settings', JSON.stringify(parsed));
        } else {
            window.localStorage.setItem('deen-settings', JSON.stringify({ theme: 'dark' }));
        }
    } catch (error) {
        /* ignore */
    }
});

const results = [];
for (const [route, name] of ROUTES) {
    await page.goto(`http://localhost:8100${route === '/' ? '/' : route}`, { waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 900));
    await page.evaluate(() => {
        document.documentElement.setAttribute('data-theme', 'dark');
        const shell = document.querySelector('.deen-shell');
        if (shell) {
            shell.classList.remove('is-light');
            shell.classList.add('is-dark');
        }
    });
    await new Promise((r) => setTimeout(r, 350));
    const theme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    const bad = await page.evaluate(() => {
        const parse = (color) => {
            const m = color.match(/rgba?\(([^)]+)\)/);
            if (!m) return null;
            const parts = m[1].split(',').map((v) => parseFloat(v));
            return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
        };
        const lum = (c) => {
            const f = (v) => {
                const s = v / 255;
                return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
        };
        const bgOf = (el) => {
            let node = el;
            while (node) {
                const s = getComputedStyle(node);
                const c = parse(s.backgroundColor);
                if (c && c.a > 0.5) return c;
                node = node.parentElement;
            }
            return { r: 8, g: 16, b: 26, a: 1 };
        };
        const out = [];
        const seen = new Set();
        document.querySelectorAll('body *').forEach((el) => {
            if (el.children.length > 0) return;
            const text = (el.textContent || '').trim();
            if (text.length < 2) return;
            const rect = el.getBoundingClientRect();
            if (rect.width < 4 || rect.height < 4) return;
            const s = getComputedStyle(el);
            if (s.visibility === 'hidden' || s.display === 'none' || parseFloat(s.opacity) < 0.15) return;
            const fg = parse(s.color);
            if (!fg) return;
            const bg = bgOf(el);
            const l1 = lum(fg);
            const l2 = lum(bg);
            const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
            if (ratio < 4.5) {
                const key = `${s.color}|${bg.r},${bg.g},${bg.b}|${text.slice(0, 24)}`;
                if (seen.has(key)) return;
                seen.add(key);
                out.push({
                    ratio: Math.round(ratio * 100) / 100,
                    color: s.color,
                    bg: `rgb(${bg.r},${bg.g},${bg.b})`,
                    size: s.fontSize,
                    cls: el.className && typeof el.className === 'string' ? el.className.slice(0, 40) : '',
                    text: text.slice(0, 40),
                });
            }
        });
        return out.sort((a, b) => a.ratio - b.ratio).slice(0, 12);
    });
    results.push({ route, name, theme, bad });
    const tag = route.replace(/[#/]/g, '_') || '_home';
    await page.screenshot({ path: `/downloads/audit-${tag}.png`, fullPage: false });
}

await browser.close();

let total = 0;
for (const r of results) {
    total += r.bad.length;
    console.log(`\n== ${r.name} (${r.route}) theme=${r.theme} bad=${r.bad.length}`);
    for (const b of r.bad) console.log(`   ${b.ratio}  ${b.color} on ${b.bg}  ${b.size}  ${b.cls}  «${b.text}»`);
}
console.log(`\nTOTAL VIOLATIONS: ${total}`);
