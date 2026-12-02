// Date arithmetic: ISO 8601 weeks at year boundaries, leap years, parsing,
// and yearly events on 29 February.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayNum, isoWeek, isoDay, isLeap, daysInMonth, parseDate, parseMonth, toISO, weekStartOf, monthsBetween } from '../skills/calendar-md/scripts/lib/dates.mjs';
import { buildModel, resolveRange } from '../skills/calendar-md/scripts/lib/model.mjs';

const week = (iso) => {
  const n = parseDate(iso);
  const w = isoWeek(n);
  return `${w.year}-W${String(w.week).padStart(2, '0')}`;
};

test('ISO week numbers match known dates at year boundaries', () => {
  const known = {
    '2026-12-31': '2026-W53',
    '2027-01-01': '2026-W53',
    '2027-01-03': '2026-W53',
    '2027-01-04': '2027-W01',
    '2026-01-01': '2026-W01',
    '2020-12-31': '2020-W53',
    '2021-01-03': '2020-W53',
    '2021-01-04': '2021-W01',
    '2024-12-30': '2025-W01',
    '2008-12-29': '2009-W01',
    '2010-01-03': '2009-W53',
    '2005-01-01': '2004-W53',
    '2027-12-31': '2027-W52',
    '2028-02-29': '2028-W09',
  };
  for (const [date, want] of Object.entries(known)) assert.equal(week(date), want, date);
});

test('weekdays and week starts', () => {
  assert.equal(isoDay(parseDate('2027-01-01')), 5); // a Friday
  assert.equal(isoDay(parseDate('2026-12-02')), 3); // a Wednesday
  const fri = parseDate('2027-01-01');
  assert.equal(toISO(weekStartOf(fri, 1)), '2026-12-28');
  assert.equal(toISO(weekStartOf(fri, 7)), '2026-12-27');
  assert.equal(toISO(weekStartOf(fri, 6)), '2026-12-26');
});

test('leap years and month lengths', () => {
  for (const y of [2024, 2000, 2028, 1904]) assert.equal(isLeap(y), true, y);
  for (const y of [2100, 1900, 2027, 2026]) assert.equal(isLeap(y), false, y);
  assert.equal(daysInMonth(2028, 2), 29);
  assert.equal(daysInMonth(2027, 2), 28);
  assert.equal(daysInMonth(2100, 2), 28);
  assert.equal(daysInMonth(2027, 4), 30);
  assert.equal(daysInMonth(2027, 12), 31);
});

test('parse dates and months strictly', () => {
  assert.equal(parseDate('2027-02-29'), null);
  assert.equal(parseDate('2027-13-01'), null);
  assert.equal(parseDate('2027-1-1'), null);
  assert.equal(parseDate('27-01-01'), null);
  assert.equal(parseDate(undefined), null);
  assert.equal(toISO(parseDate('2028-02-29')), '2028-02-29');
  assert.equal(parseDate('1970-01-02'), 1);
  assert.deepEqual(parseMonth('2026-09'), { y: 2026, m: 9 });
  assert.equal(parseMonth('2026-00'), null);
  assert.equal(monthsBetween(dayNum(2026, 9, 1), dayNum(2027, 8, 31)).length, 12);
});

test('ranges: year, start/end, default lengths, errors', () => {
  const y = resolveRange({ year: 2027 });
  assert.equal(toISO(y.from), '2027-01-01');
  assert.equal(toISO(y.to), '2027-12-31');
  const school = resolveRange({ start: '2026-09' });
  assert.equal(toISO(school.from), '2026-09-01');
  assert.equal(toISO(school.to), '2027-08-31');
  const daily = resolveRange({ start: '2027-03-01', layout: 'daily' });
  assert.equal(daily.to - daily.from, 6);
  assert.equal(toISO(resolveRange({ start: '2027-01', end: '2027-02' }).to), '2027-02-28');
  assert.match(resolveRange({}).error, /give "year"/);
  assert.match(resolveRange({ year: 2027, start: '2027-01' }).error, /not both/);
  assert.match(resolveRange({ start: '2027-05', end: '2027-01' }).error, /before "start"/);
  assert.match(resolveRange({ year: 1800 }).error, /1900 to 2200/);
});

test('a yearly 29 February birthday shows on 28 February in a common year', () => {
  const doc = { title: 'T', year: 2027, events: [{ date: '2000-02-29', label: 'Leap', kind: 'birthday', yearly: true }] };
  const model = buildModel(doc);
  assert.deepEqual(model.events.map((e) => toISO(e.from)), ['2027-02-28']);
  const leap = buildModel({ ...doc, year: 2028 });
  assert.deepEqual(leap.events.map((e) => toISO(e.from)), ['2028-02-29']);
});

test('yearly events repeat in every year of a range; spans cover every day', () => {
  const model = buildModel({
    title: 'T',
    start: '2026-09',
    events: [
      { date: '2010-10-05', label: 'B', kind: 'birthday', yearly: true },
      { date: '2015-03-20', label: 'C', kind: 'birthday', yearly: true },
      { date: '2026-12-21', end: '2027-01-02', label: 'Break' },
    ],
  });
  assert.deepEqual(model.events.map((e) => toISO(e.from)), ['2026-10-05', '2026-12-21', '2027-03-20']);
  for (let n = parseDate('2026-12-21'); n <= parseDate('2027-01-02'); n++) assert.ok(model.byDay.get(n)?.some((e) => e.label === 'Break'), toISO(n));
});
