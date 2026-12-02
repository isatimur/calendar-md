// Prove the print layout: render every example in every theme on every paper,
// print each to PDF in Chromium, and require the expected page count, no
// overflow, and dates big enough to read.
// Run: npm run print-check [-- outDir]   (needs Playwright, see load-playwright.mjs)
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadPlaywright, openCard, countPdfPages } from './load-playwright.mjs';
import { renderCalendar, countSheets } from '../skills/calendar-md/scripts/lib/render.mjs';
import { validate } from '../skills/calendar-md/scripts/lib/validate.mjs';
import { PAPER_IDS } from '../skills/calendar-md/scripts/lib/papers.mjs';
import { THEME_IDS } from '../skills/calendar-md/scripts/themes/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = process.argv[2] || path.join(root, '.cache', 'print-check');
mkdirSync(outDir, { recursive: true });

// The smallest date numeral we accept, in CSS px (5 pt = 6.67 px).
const MIN_DATE_PX = 6.67;
// The text that must stay readable: day numbers in every layout.
const DATE_TEXT = '.dn, .md, .hd b, .wd-n, .dnum';

const examples = readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json')).sort();
if (!examples.length) throw new Error('no examples/*.json to check');

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage();
let failures = 0;
let total = 0;
let smallest = Infinity;
for (const file of examples) {
  const doc = JSON.parse(readFileSync(path.join(root, 'examples', file), 'utf8'));
  const { errors } = validate(doc);
  if (errors.length) throw new Error(`${file}: ${errors.join('; ')}`);
  const expected = countSheets(doc);
  for (const theme of THEME_IDS) {
    for (const paper of PAPER_IDS) {
      const name = `${path.basename(file, '.json')}-${theme}-${paper}`;
      const html = path.join(outDir, `${name}.html`);
      writeFileSync(html, renderCalendar(doc, { theme, paper }));
      await openCard(page, html);
      await page.emulateMedia({ media: 'print' });
      await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
      const info = await page.evaluate((sel) => {
        let min = Infinity;
        for (const el of document.querySelectorAll(sel)) {
          if (!el.textContent.trim() || !el.getClientRects().length) continue;
          min = Math.min(min, parseFloat(getComputedStyle(el).fontSize));
        }
        return { fit: document.documentElement.dataset.fit, min };
      }, DATE_TEXT);
      const pdf = await page.pdf({ path: path.join(outDir, `${name}.pdf`), preferCSSPageSize: true, printBackground: true });
      await page.emulateMedia({ media: 'screen' });
      const pages = countPdfPages(pdf);
      const ok = pages === expected && info.fit === 'ok' && info.min >= MIN_DATE_PX;
      smallest = Math.min(smallest, info.min);
      total++;
      if (!ok) failures++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${pages}/${expected} page${expected === 1 ? '' : 's'}, fit=${info.fit}, smallest date ${info.min.toFixed(1)}px`);
    }
  }
}
await browser.close();
console.log(
  failures
    ? `${failures} of ${total} renders failed`
    : `all ${total} renders print to the expected page count, nothing overflows, smallest date ${smallest.toFixed(1)}px (PDFs in ${path.relative(root, outDir) || outDir})`,
);
process.exit(failures ? 1 : 0);
