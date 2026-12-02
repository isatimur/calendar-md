// Moon phases: Meeus, "Astronomical Algorithms" (2nd ed.), chapter 49.
// Checked against Meeus's worked example and published phase times
// (US Naval Observatory tables, UTC). A printed calendar needs the right day;
// we also hold the instant to a few minutes where the time is published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phaseJDE, jdToMs, moonPhases, localDay, PHASES } from '../skills/calendar-md/scripts/lib/moon.mjs';
import { dayNum, toISO, parseDate, DAY_MS } from '../skills/calendar-md/scripts/lib/dates.mjs';
import { renderCalendar } from '../skills/calendar-md/scripts/lib/render.mjs';
import { THEME_IDS } from '../skills/calendar-md/scripts/themes/index.mjs';

test("Meeus example 49.a: the new moon of 1977 February", () => {
  // k = -283; Meeus gives JDE 2443192.65118 (1977 Feb 18, 3:37:42 TD).
  // We leave out the planetary terms, so allow 0.002 day (under 3 minutes).
  assert.ok(Math.abs(phaseJDE(-283) - 2443192.65118) < 0.002, String(phaseJDE(-283)));
  assert.equal(toISO(Math.floor(jdToMs(phaseJDE(-283)) / DAY_MS)), '1977-02-18');
});

/** The computed phase nearest to an instant: { ms, phase }. */
function nearest(ms) {
  const lunations = (ms - Date.UTC(2000, 0, 6, 18, 14)) / DAY_MS / 29.530588861;
  let best = null;
  for (let q = Math.floor(lunations * 4) - 4; q <= Math.floor(lunations * 4) + 4; q++) {
    const at = jdToMs(phaseJDE(q / 4));
    if (!best || Math.abs(at - ms) < Math.abs(best.ms - ms)) best = { ms: at, phase: PHASES[((q % 4) + 4) % 4] };
  }
  return best;
}

// Published times in UTC. Several are eclipses, which pin the instant well.
const PUBLISHED = [
  ['2024-01-25T17:54:00Z', 'full'],
  ['2024-04-08T18:21:00Z', 'new'], // total solar eclipse
  ['2025-03-14T06:55:00Z', 'full'], // total lunar eclipse
  ['2026-03-03T11:38:00Z', 'full'], // total lunar eclipse
  ['2027-01-07T20:24:00Z', 'new'],
  ['2027-01-22T12:17:00Z', 'full'],
];

test('phases fall within a few minutes of published times', () => {
  for (const [iso, phase] of PUBLISHED) {
    const ms = Date.parse(iso);
    const got = nearest(ms);
    assert.equal(got.phase, phase, iso);
    const minutes = Math.abs(got.ms - ms) / 60000;
    assert.ok(minutes < 5, `${iso}: ${minutes.toFixed(1)} minutes off`);
  }
});

test('moonPhases puts each phase on its published day, within one day', () => {
  const PUBLISHED_DAYS = [
    ...PUBLISHED.map(([iso, p]) => [iso.slice(0, 10), p]),
    ['2027-08-02', 'new'], // total solar eclipse of 2 August 2027
    ['2000-01-06', 'new'],
    ['2026-12-24', 'full'],
  ];
  const map = moonPhases(dayNum(1999, 12, 1), dayNum(2027, 12, 31));
  for (const [date, phase] of PUBLISHED_DAYS) {
    const n = parseDate(date);
    const hits = [n - 1, n, n + 1].filter((d) => map.get(d) === phase);
    assert.equal(hits.length, 1, `${phase} moon near ${date}`);
  }
  // Exact days in UTC for the ones with a published time.
  for (const [iso, phase] of PUBLISHED) assert.equal(map.get(parseDate(iso.slice(0, 10))), phase, iso);
});

test('phases come in order, about 7.4 days apart, four per lunation', () => {
  const list = [...moonPhases(dayNum(2027, 1, 1), dayNum(2027, 12, 31))];
  assert.ok(list.length >= 48 && list.length <= 51, String(list.length));
  for (let i = 1; i < list.length; i++) {
    const gap = list[i][0] - list[i - 1][0];
    assert.ok(gap >= 6 && gap <= 9, `gap ${gap} at ${toISO(list[i][0])}`);
    assert.equal(PHASES.indexOf(list[i][1]), (PHASES.indexOf(list[i - 1][1]) + 1) % 4);
  }
});

test('the time zone decides the day', () => {
  // New moon 2027-01-07 20:24 UTC: still 7 January in Lisbon, already 8 January in Tokyo.
  const ms = nearest(Date.parse('2027-01-07T20:24:00Z')).ms;
  assert.equal(toISO(localDay(ms, 'UTC')), '2027-01-07');
  assert.equal(toISO(localDay(ms, 'Europe/Lisbon')), '2027-01-07');
  assert.equal(toISO(localDay(ms, 'Asia/Tokyo')), '2027-01-08');
  const tokyo = moonPhases(dayNum(2027, 1, 1), dayNum(2027, 1, 31), 'Asia/Tokyo');
  assert.equal(tokyo.get(dayNum(2027, 1, 8)), 'new');
});

test('on a wall page, each moon icon sits in the cell of its own date', () => {
  const doc = { title: 'Moon', year: 2027, locale: 'en-GB' };
  const phases = moonPhases(dayNum(2027, 1, 1), dayNum(2027, 12, 31));
  for (const theme of THEME_IDS) {
    const html = renderCalendar(doc, { theme, webfonts: false });
    const seen = new Map();
    for (const sheet of html.split('<section class="sheet ').slice(1)) {
      const month = Number(/\bm(\d{1,2})"/.exec(sheet.slice(0, sheet.indexOf('>')))?.[1]);
      if (!month) continue; // the cover
      const cells = sheet.matchAll(/<div class="day ([^"]*)"><div class="dh"><span class="dn">(\d+)<\/span>(?:<svg class="moon moon-(\w+)")?/g);
      for (const [, cls, d, phase] of cells) {
        if (cls.split(' ').includes('out')) {
          assert.equal(phase, undefined, `${theme}: a moon on a grey day`);
          continue;
        }
        if (phase) seen.set(dayNum(2027, month, Number(d)), phase);
      }
    }
    assert.deepEqual([...seen].sort((a, b) => a[0] - b[0]), [...phases], theme);
  }
});

test('moon: false turns the phases off', () => {
  const html = renderCalendar({ title: 'No moon', year: 2027, moon: false }, { webfonts: false });
  assert.doesNotMatch(html, /class="moon /);
});
