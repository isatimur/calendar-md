// Every piece of user text must reach the page escaped. Two layers:
//   1. known attack strings in every text field, theme and layout;
//   2. a seeded property test with random hostile text (replay with the seed).
// Theme art is SVG, so <svg>, <text> and <rect> are legitimate. The checks
// look for the payloads themselves and for event handler attributes instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderCalendar, renderPreview } from '../skills/calendar-md/scripts/lib/render.mjs';
import { validate } from '../skills/calendar-md/scripts/lib/validate.mjs';
import { THEME_IDS } from '../skills/calendar-md/scripts/themes/index.mjs';
import { LAYOUT_IDS } from '../skills/calendar-md/scripts/lib/model.mjs';
import { LABEL_KEYS } from '../skills/calendar-md/scripts/lib/locale.mjs';

const ATTACKS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>',
  "'><iframe src=javascript:alert(1)>",
  '</title><script>alert(1)</script>',
  '</style><script>alert(1)</script>',
  '<b onmouseover=alert(1)>x</b>',
  ']]></text><script>alert(1)</script>',
  '&lt;script&gt; already escaped &amp; stays text',
];
const PAYLOADS = [/<script>alert/i, /<img src=x/i, /<svg onload/i, /<iframe/i, /<b onmouseover/i, /<\/title><script/i];

const RANGE = {
  year: { year: 2027 },
  wall: { start: '2027-01', end: '2027-02' },
  weekly: { start: '2027-01-04', end: '2027-01-10' },
  daily: { start: '2027-01-04', end: '2027-01-04' },
  habits: { start: '2027-01', end: '2027-01' },
};

/** A document with the same text in every user field. */
function hostile(text, layout) {
  return {
    title: text,
    subtitle: text,
    layout,
    ...RANGE[layout],
    events: [
      { date: '2027-01-04', label: text },
      { date: '2027-01-05', end: '2027-01-07', label: text, kind: 'holiday' },
      { date: '1990-01-04', label: text, kind: 'birthday', yearly: true },
    ],
    habits: [text, text],
    month_notes: { '2027-01': text },
    labels: Object.fromEntries(LABEL_KEYS.map((k) => [k, text])),
    cover: { image: text, alt: text },
    images: { '2027-01': text, '2027-02': text },
  };
}

/** The only <script> is the fit script; no tag carries an on* handler; no payload survives. */
function assertSafe(html, label) {
  assert.equal((html.match(/<script\b/gi) || []).length, 1, `${label}: one script only`);
  const markup = html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, '');
  for (const [tag] of markup.matchAll(/<[a-z][^>]*>/gi)) {
    // Look at attribute names only: drop quoted values, which hold escaped text.
    const names = tag.replace(/"[^"]*"/g, '""').replace(/'[^']*'/g, "''");
    assert.doesNotMatch(names, /\son[a-z]+\s*=/i, `${label}: event handler attribute in ${tag.slice(0, 80)}`);
    assert.doesNotMatch(names, /javascript:/i, `${label}: javascript: URL in ${tag.slice(0, 80)}`);
  }
  for (const p of PAYLOADS) assert.doesNotMatch(markup, p, `${label}: payload ${p}`);
  assert.doesNotMatch(markup, /<img\b[^>]*\bsrc="\s*(javascript|vbscript|file|data:(?!image\/(png|jpe?g|webp|gif|avif)))/i, `${label}: unsafe image`);
}

test('attack strings in every field, theme and layout are escaped', () => {
  for (const attack of ATTACKS) {
    for (const layout of LAYOUT_IDS) {
      const doc = hostile(attack, layout);
      for (const theme of THEME_IDS) assertSafe(renderCalendar(doc, { theme, webfonts: false }), `${layout}/${theme}: ${attack}`);
    }
  }
});

test('validate refuses hostile image URLs before they reach the page', () => {
  // The last attack string is plain text: a fine relative file name.
  for (const attack of ATTACKS.filter((a) => /[<>"']/.test(a))) {
    const errors = validate(hostile(attack, 'wall')).errors.join('\n');
    assert.match(errors, /cover\.image/, attack);
    assert.match(errors, /images\["2027-01"\]/, attack);
  }
});

test('the locale cannot break out of its attribute', () => {
  const html = renderCalendar({ title: 'T', year: 2027, layout: 'year', locale: 'en" onload="alert(1)' }, { webfonts: false });
  assert.match(html, /<html lang="en" dir="ltr"/);
  assertSafe(html, 'locale');
  assert.match(validate({ title: 'T', year: 2027, locale: 'en" onload="alert(1)' }).errors.join(), /"locale"/);
});

test('preview escapes too', () => {
  for (const layout of LAYOUT_IDS) assertSafe(renderPreview(hostile(ATTACKS[0], layout), { webfonts: false }), `preview ${layout}`);
  assertSafe(renderPreview(hostile(ATTACKS[2], 'wall'), { themes: THEME_IDS }), 'preview all themes');
});

// mulberry32: small, fast, deterministic.
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PIECES = ['<', '>', '"', "'", '&', '/', '=', 'script', 'onerror', ' ', '\n', ']]>', '</text>', 'مرحبا', 'שלום', '種', '🌱', 'é', 'x', String.fromCharCode(0x202e), String.fromCharCode(0)];

test('property: random hostile text never injects markup', () => {
  const SEED = 20261202;
  const CASES = 120;
  const r = rng(SEED);
  const text = (max) => Array.from({ length: 1 + Math.floor(r() * max) }, () => PIECES[Math.floor(r() * PIECES.length)]).join('');
  for (let i = 0; i < CASES; i++) {
    const layout = LAYOUT_IDS[i % LAYOUT_IDS.length];
    const doc = hostile(text(12), layout);
    doc.subtitle = text(20);
    doc.events[0].label = text(10);
    doc.habits = [text(8)];
    doc.month_notes = { '2027-01': text(30) };
    const theme = THEME_IDS[Math.floor(i / LAYOUT_IDS.length) % THEME_IDS.length];
    try {
      const html = renderCalendar(doc, { theme, webfonts: false });
      assertSafe(html, `case ${i}`);
    } catch (e) {
      e.message += `\n(seed ${SEED}, case ${i}, theme ${theme}, layout ${layout}, doc ${JSON.stringify(doc).slice(0, 400)})`;
      throw e;
    }
  }
});
