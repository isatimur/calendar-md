// Turn a calendar document into the facts every layout needs: the date range,
// the months and weeks in it, the events on each day, and the moon phases.

import { dayNum, ymd, parseDate, parseMonth, daysInMonth, isLeap, monthsBetween, weekStartOf, monthKey } from './dates.mjs';
import { makeLocale } from './locale.mjs';
import { moonPhases } from './moon.mjs';

/** Layouts, their default orientation and the largest range each accepts. */
export const LAYOUTS = {
  year: { orientation: 'landscape', unit: 'months', max: 12, label: 'Year at a glance (one page)' },
  wall: { orientation: 'portrait', unit: 'months', max: 24, label: 'Wall calendar (cover and one page per month)' },
  weekly: { orientation: 'portrait', unit: 'weeks', max: 106, label: 'Weekly planner (a week per page or per spread)' },
  daily: { orientation: 'portrait', unit: 'days', max: 400, label: 'Daily pages (one page per day)' },
  habits: { orientation: 'landscape', unit: 'months', max: 24, label: 'Habit tracker (one page per month)' },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS);
export const DEFAULT_LAYOUT = 'wall';
export const EVENT_KINDS = ['event', 'birthday', 'holiday'];

/**
 * The first and last day the document covers, as day numbers.
 * Returns { from, to } or { error } with a message that says how to fix it.
 */
export function resolveRange(doc, layout = doc.layout || DEFAULT_LAYOUT) {
  if (doc.year !== undefined) {
    if (!Number.isInteger(doc.year) || doc.year < 1900 || doc.year > 2200) return { error: '"year" must be a whole number from 1900 to 2200, e.g. 2027' };
    if (doc.start !== undefined || doc.end !== undefined) return { error: 'use either "year" or "start"/"end", not both' };
    return { from: dayNum(doc.year, 1, 1), to: dayNum(doc.year, 12, 31) };
  }
  if (doc.start === undefined) return { error: 'give "year" (e.g. 2027) or "start" (e.g. "2026-09-01")' };
  const startDay = parseDate(doc.start);
  const startMonth = parseMonth(doc.start);
  if (startDay === null && !startMonth) return { error: `"start" is "${doc.start}"; use a date "YYYY-MM-DD" or a month "YYYY-MM"` };
  const from = startDay ?? dayNum(startMonth.y, startMonth.m, 1);
  let to;
  if (doc.end === undefined) {
    if (layout === 'daily') to = from + 6;
    else {
      const s = ymd(from);
      to = dayNum(s.y, s.m + 12, s.d) - 1;
    }
  } else {
    const endDay = parseDate(doc.end);
    const endMonth = parseMonth(doc.end);
    if (endDay === null && !endMonth) return { error: `"end" is "${doc.end}"; use a date "YYYY-MM-DD" or a month "YYYY-MM"` };
    to = endDay ?? dayNum(endMonth.y, endMonth.m, daysInMonth(endMonth.y, endMonth.m));
  }
  if (to < from) return { error: '"end" is before "start"; swap them' };
  const y0 = ymd(from).y;
  const y1 = ymd(to).y;
  if (y0 < 1900 || y1 > 2200) return { error: 'dates must fall between 1900 and 2200' };
  return { from, to };
}

/** How many units (months, weeks or days) a range spans for a layout. */
export function rangeSize(layout, from, to, weekStart = 1) {
  const unit = LAYOUTS[layout].unit;
  if (unit === 'months') return monthsBetween(from, to).length;
  if (unit === 'weeks') return (weekStartOf(to, weekStart) - weekStartOf(from, weekStart)) / 7 + 1;
  return to - from + 1;
}

/** Expand events into day entries. Yearly events repeat in every year of the range. */
function expandEvents(events, from, to) {
  const list = [];
  (Array.isArray(events) ? events : []).forEach((ev, order) => {
    if (!ev || typeof ev !== 'object') return;
    const kind = EVENT_KINDS.includes(ev.kind) ? ev.kind : 'event';
    const label = String(ev.label ?? '');
    const start = parseDate(ev.date);
    if (start === null) return;
    if (ev.yearly === true) {
      const { m, d } = ymd(start);
      for (let y = Math.max(ymd(start).y, ymd(from).y); y <= ymd(to).y; y++) {
        // A 29 February birthday shows on 28 February in other years.
        const day = m === 2 && d === 29 && !isLeap(y) ? dayNum(y, 2, 28) : dayNum(y, m, d);
        if (day >= from && day <= to) list.push({ from: day, to: day, label, kind, order });
      }
      return;
    }
    const end = parseDate(ev.end);
    const last = end !== null && end >= start ? end : start;
    if (last < from || start > to) return;
    list.push({ from: start, to: last, label, kind, order });
  });
  list.sort((a, b) => a.from - b.from || EVENT_KINDS.indexOf(b.kind) - EVENT_KINDS.indexOf(a.kind) || a.order - b.order);
  return list;
}

/** Build the model every layout reads. Options override the document. */
export function buildModel(doc, { layout } = {}) {
  const lay = LAYOUTS[layout] ? layout : LAYOUTS[doc.layout] ? doc.layout : DEFAULT_LAYOUT;
  const range = resolveRange(doc, lay);
  if (range.error) throw new Error(range.error);
  const { from, to } = range;
  const loc = makeLocale({ locale: doc.locale, numbering: doc.numbering, weekStart: doc.week_start, labels: doc.labels });
  const events = expandEvents(doc.events, from, to);
  const byDay = new Map();
  for (const ev of events) {
    for (let n = Math.max(ev.from, from); n <= Math.min(ev.to, to); n++) {
      if (!byDay.has(n)) byDay.set(n, []);
      byDay.get(n).push(ev);
    }
  }
  let tz = 'UTC';
  if (typeof doc.time_zone === 'string') {
    try {
      new Intl.DateTimeFormat('en', { timeZone: doc.time_zone });
      tz = doc.time_zone;
    } catch {
      /* invalid zone: the validator reports it; render in UTC */
    }
  }
  const moonOn = doc.moon !== false;
  const pad = 42; // moon phases for the grey days around each month too
  const moon = moonOn ? moonPhases(from - pad, to + pad, tz) : new Map();
  const hours = Array.isArray(doc.day_hours) && doc.day_hours.length === 2 && doc.day_hours.every(Number.isInteger) && doc.day_hours[0] < doc.day_hours[1]
    ? [Math.max(0, doc.day_hours[0]), Math.min(24, doc.day_hours[1])]
    : [7, 21];
  const notes = doc.month_notes && typeof doc.month_notes === 'object' ? doc.month_notes : {};
  const images = doc.images && typeof doc.images === 'object' ? doc.images : {};
  return {
    doc,
    layout: lay,
    from,
    to,
    loc,
    months: monthsBetween(from, to),
    events,
    byDay,
    moon,
    weekNumbers: doc.week_numbers !== false,
    spread: doc.weekly_style === 'spread',
    hours,
    habits: Array.isArray(doc.habits) ? doc.habits.map((h) => String(h ?? '')) : [],
    monthNote: (y, m) => (typeof notes[monthKey(y, m)] === 'string' ? notes[monthKey(y, m)] : ''),
    monthImage: (y, m) => (typeof images[monthKey(y, m)] === 'string' ? images[monthKey(y, m)] : ''),
  };
}

/** Number of printed pages for a model. */
export function sheetCount(model) {
  const { layout, from, to, loc } = model;
  if (layout === 'year') return 1;
  if (layout === 'wall') return 1 + model.months.length;
  if (layout === 'habits') return model.months.length;
  if (layout === 'daily') return to - from + 1;
  const weeks = rangeSize('weekly', from, to, loc.weekStart);
  return model.spread ? weeks * 2 : weeks;
}
