// Build the website assets from the real engine. Never hand-draw a sample.
//   site/examples/<example>-<theme>.html  every example in every theme
//   site/shots/<theme>.jpg                 the April page of the family wall calendar, per theme
//   site/shots/ex-<example>.jpg            the first page of each example in its own theme
//   site/shots/moons.svg                   the Moon for every day of January 2027, from lib/moon.mjs
//   site/sitemap.xml                       the home page plus every example page
// Run: npm run site            (shots need Playwright; skip them with --no-shots)
import { readdirSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCalendar } from '../skills/calendar-md/scripts/lib/render.mjs';
import { validate } from '../skills/calendar-md/scripts/lib/validate.mjs';
import { THEME_IDS } from '../skills/calendar-md/scripts/themes/index.mjs';
import { lunarAge, moonLit } from '../skills/calendar-md/scripts/themes/svg.mjs';
import { dayNum } from '../skills/calendar-md/scripts/lib/dates.mjs';

const SITE_URL = 'https://isatimur.github.io/calendar-md/';
const GALLERY = { example: 'moreira-family-2027', sheet: 4 }; // April
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = path.join(root, 'site');
const exDir = path.join(site, 'examples');
const shotDir = path.join(site, 'shots');
rmSync(exDir, { recursive: true, force: true });
for (const d of [exDir, shotDir]) mkdirSync(d, { recursive: true });

const examples = readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json')).sort();
const pages = [];
const docs = {};
for (const file of examples) {
  const name = path.basename(file, '.json');
  const doc = JSON.parse(readFileSync(path.join(root, 'examples', file), 'utf8'));
  const { errors } = validate(doc);
  if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
  docs[name] = doc;
  for (const theme of THEME_IDS) {
    const out = path.join(exDir, `${name}-${theme}.html`);
    writeFileSync(out, renderCalendar(doc, { theme }));
    pages.push({ out, name, theme });
  }
}
console.log(`rendered ${pages.length} pages into site/examples/`);

// A strip of real moons for the site's hero: January 2027, one per day.
const first = dayNum(2027, 1, 1);
const moons = Array.from({ length: 31 }, (_, i) => {
  const cx = 10 + i * 20;
  return `<circle cx="${cx}" cy="10" r="7" fill="currentColor" opacity=".16"/><g fill="currentColor">${moonLit(cx, 10, 7, lunarAge(first + i))}</g>`;
}).join('');
writeFileSync(path.join(shotDir, 'moons.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 620 20" width="620" height="20" color="#e8c15a">${moons}</svg>\n`);
console.log('wrote site/shots/moons.svg');

const today = new Date().toISOString().slice(0, 10);
const urls = [`  <url><loc>${SITE_URL}</loc><lastmod>${today}</lastmod></url>`]
  .concat(pages.map((p) => `  <url><loc>${SITE_URL}examples/${path.basename(p.out)}</loc></url>`));
writeFileSync(
  path.join(site, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
);
console.log(`wrote site/sitemap.xml: ${urls.length} URLs`);

if (!process.argv.includes('--no-shots')) {
  const { loadPlaywright, openCard } = await import('./load-playwright.mjs');
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 1.5 });
  const shoot = async (file, index, target) => {
    await openCard(page, file);
    const fit = await page.evaluate(() => document.documentElement.dataset.fit);
    if (fit !== 'ok') throw new Error(`${file}: a page overflows`);
    const sheets = await page.$$('.sheet');
    await sheets[index].screenshot({ path: path.join(shotDir, target), type: 'jpeg', quality: 84 });
    console.log(`shot site/shots/${target}`);
  };
  for (const p of pages.filter((x) => x.name === GALLERY.example)) await shoot(p.out, GALLERY.sheet, `${p.theme}.jpg`);
  for (const [name, doc] of Object.entries(docs)) {
    const p = pages.find((x) => x.name === name && x.theme === doc.theme);
    await shoot(p.out, 0, `ex-${name}.jpg`);
  }
  await browser.close();
}
