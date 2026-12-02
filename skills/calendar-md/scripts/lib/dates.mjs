// Calendar arithmetic on day numbers: whole days since 1970-01-01 in the
// proleptic Gregorian calendar. No clocks and no time zones in this file.

export const DAY_MS = 86400000;

/** Day number for a year, month (1-12) and day. */
export function dayNum(y, m, d) {
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** { y, m, d } for a day number. */
export function ymd(n) {
  const t = new Date(n * DAY_MS);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** A Date at midnight UTC, for Intl formatters that use timeZone "UTC". */
export const utcDate = (n) => new Date(n * DAY_MS);

/** ISO weekday: 1 Monday ... 7 Sunday. */
export function isoDay(n) {
  const w = new Date(n * DAY_MS).getUTCDay();
  return w === 0 ? 7 : w;
}

export const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
export const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * ISO 8601 week: the week belongs to the year that holds its Thursday.
 * Returns { year, week }.
 */
export function isoWeek(n) {
  const thursday = n + 4 - isoDay(n);
  const year = ymd(thursday).y;
  return { year, week: Math.floor((thursday - dayNum(year, 1, 1)) / 7) + 1 };
}

/** The first day of the week that holds day n. weekStart is an ISO weekday (1, 6 or 7). */
export function weekStartOf(n, weekStart) {
  return n - ((isoDay(n) - weekStart + 7) % 7);
}

/** Day of the year, 1-based. */
export const dayOfYear = (n) => n - dayNum(ymd(n).y, 1, 1) + 1;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;

/** Parse "YYYY-MM-DD" to a day number; null when the text is not a real date. */
export function parseDate(text) {
  const m = ISO_DATE.exec(String(text ?? ''));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > daysInMonth(y, mo)) return null;
  return dayNum(y, mo, d);
}

/** Parse "YYYY-MM" to { y, m }; null when it is not a real month. */
export function parseMonth(text) {
  const m = ISO_MONTH.exec(String(text ?? ''));
  if (!m) return null;
  const [y, mo] = [Number(m[1]), Number(m[2])];
  return mo >= 1 && mo <= 12 ? { y, m: mo } : null;
}

/** "YYYY-MM-DD" for a day number. */
export function toISO(n) {
  const { y, m, d } = ymd(n);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** "YYYY-MM" for a year and month. */
export const monthKey = (y, m) => `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}`;

/** Every { y, m } from the month of day a to the month of day b, inclusive. */
export function monthsBetween(a, b) {
  const out = [];
  let { y, m } = ymd(a);
  const end = ymd(b);
  while (y < end.y || (y === end.y && m <= end.m)) {
    out.push({ y, m });
    m++;
    if (m > 12) { m = 1; y++; }
  }
  return out;
}
