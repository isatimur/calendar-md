// Validate a calendar document. Zero dependencies: this mirrors
// schema/calendar-md.schema.json, and test/engine.test.mjs keeps the two in step.

import { THEME_IDS } from '../themes/index.mjs';
import { PAPER_IDS, ORIENTATIONS } from './papers.mjs';
import { charCount } from './text.mjs';
import { parseDate, parseMonth } from './dates.mjs';
import { LAYOUTS, LAYOUT_IDS, DEFAULT_LAYOUT, EVENT_KINDS, resolveRange, rangeSize } from './model.mjs';
import { WEEK_STARTS, LABEL_KEYS, supportsNumbering, makeLocale } from './locale.mjs';
import { isSafeUrl } from './text.mjs';

export const LIMITS = { title: 80, subtitle: 120 };
export const ITEM_LIMITS = { event_label: 60, events: 500, habit: 40, habits: 16, month_note: 300, label: 30, alt: 120 };
export const REQUIRED = ['title'];
const FIELDS = [
  '$schema', 'title', 'subtitle', 'layout', 'year', 'start', 'end', 'locale', 'numbering', 'week_start', 'time_zone',
  'week_numbers', 'moon', 'weekly_style', 'day_hours', 'theme', 'paper', 'orientation', 'events', 'habits',
  'month_notes', 'cover', 'images', 'labels',
];
const EVENT_FIELDS = ['date', 'end', 'label', 'kind', 'yearly'];
const LANG = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$/;

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const oneOf = (list) => list.map((x) => `"${x}"`).join(', ');

/** Check a document. Returns { errors, warnings }; errors block rendering. */
export function validate(doc) {
  const errors = [];
  const warnings = [];
  if (!isObj(doc)) return { errors: ['the file must hold one JSON object'], warnings };

  for (const key of Object.keys(doc)) {
    if (!FIELDS.includes(key)) errors.push(`unknown field "${key}" (allowed: ${FIELDS.slice(1).join(', ')})`);
  }
  for (const key of REQUIRED) {
    if (typeof doc[key] !== 'string' || doc[key].trim() === '') errors.push(`"${key}" is required and must be non-empty text`);
  }
  for (const key of ['$schema', 'subtitle', 'locale', 'numbering', 'time_zone']) {
    if (doc[key] !== undefined && typeof doc[key] !== 'string') errors.push(`"${key}" must be text`);
  }
  for (const [key, max] of Object.entries(LIMITS)) {
    if (typeof doc[key] === 'string' && charCount(doc[key]) > max) errors.push(`"${key}" has ${charCount(doc[key])} characters; the limit is ${max}`);
  }
  for (const key of ['week_numbers', 'moon']) {
    if (doc[key] !== undefined && typeof doc[key] !== 'boolean') errors.push(`"${key}" must be true or false`);
  }
  const enumField = (key, list) => {
    if (doc[key] !== undefined && !list.includes(doc[key])) errors.push(`"${key}" is ${JSON.stringify(doc[key])}; use one of: ${oneOf(list)}`);
  };
  enumField('layout', LAYOUT_IDS);
  enumField('theme', THEME_IDS);
  enumField('paper', PAPER_IDS);
  enumField('orientation', ORIENTATIONS);
  enumField('week_start', WEEK_STARTS);
  enumField('weekly_style', ['page', 'spread']);

  // Locale, numbering and time zone go straight to Intl, so check them with Intl.
  if (typeof doc.locale === 'string') {
    let ok = LANG.test(doc.locale);
    if (ok) {
      try {
        Intl.getCanonicalLocales(doc.locale);
      } catch {
        ok = false;
      }
    }
    if (!ok) errors.push(`"locale" is "${doc.locale}"; use a language tag such as "en-GB", "pt-PT", "ar-EG" or "ja-JP"`);
    else if (!Intl.DateTimeFormat.supportedLocalesOf([doc.locale]).length) warnings.push(`this Node has no date names for "${doc.locale}"; it falls back to English`);
  }
  if (typeof doc.numbering === 'string' && !supportsNumbering(typeof doc.locale === 'string' ? doc.locale : 'en', doc.numbering)) {
    errors.push(`"numbering" is "${doc.numbering}"; Intl does not support it here. Try "latn", "arab", "arabext", "deva", "thai" or "hanidec", or leave it out`);
  }
  if (typeof doc.time_zone === 'string') {
    try {
      new Intl.DateTimeFormat('en', { timeZone: doc.time_zone });
    } catch {
      errors.push(`"time_zone" is "${doc.time_zone}"; use an IANA zone such as "Europe/Lisbon" or "UTC"`);
    }
  }

  // The date range.
  const layout = LAYOUT_IDS.includes(doc.layout) ? doc.layout : DEFAULT_LAYOUT;
  let range = null;
  for (const key of ['start', 'end']) if (doc[key] !== undefined && typeof doc[key] !== 'string') errors.push(`"${key}" must be text such as "2026-09-01"`);
  if (doc.year !== undefined && typeof doc.year !== 'number') errors.push('"year" must be a number such as 2027');
  else {
    const r = resolveRange(doc, layout);
    if (r.error) errors.push(r.error);
    else range = r;
  }
  if (range) {
    let weekStart = 1;
    try {
      weekStart = makeLocale({ locale: doc.locale, weekStart: doc.week_start }).weekStart;
    } catch {
      /* reported above */
    }
    const size = rangeSize(layout, range.from, range.to, weekStart);
    const { unit, max } = LAYOUTS[layout];
    if (size > max) errors.push(`the "${layout}" layout covers at most ${max} ${unit}; this range has ${size}. Shorten "start"/"end" or pick another layout`);
    if (layout === 'daily' && size > 31) warnings.push(`daily pages for ${size} days print ${size} pages`);
  }

  if (doc.day_hours !== undefined) {
    const h = doc.day_hours;
    if (!Array.isArray(h) || h.length !== 2 || !h.every((x) => Number.isInteger(x) && x >= 0 && x <= 24) || h[0] >= h[1]) {
      errors.push('"day_hours" must be two whole hours from 0 to 24, first one smaller, e.g. [7, 21]');
    } else if (h[1] - h[0] > 18) errors.push('"day_hours" spans more than 18 hours; the schedule would be too tight to write in');
  }

  // Events.
  if (doc.events !== undefined) {
    if (!Array.isArray(doc.events)) errors.push('"events" must be a list of { "date", "label" } objects');
    else {
      if (doc.events.length > ITEM_LIMITS.events) errors.push(`"events" has ${doc.events.length} entries; the limit is ${ITEM_LIMITS.events}`);
      let outside = 0;
      doc.events.forEach((ev, i) => {
        const at = `events[${i}]`;
        if (!isObj(ev)) return void errors.push(`${at} must be an object such as { "date": "2027-03-14", "label": "Dentist" }`);
        for (const k of Object.keys(ev)) if (!EVENT_FIELDS.includes(k)) errors.push(`${at}: unknown field "${k}" (allowed: ${EVENT_FIELDS.join(', ')})`);
        const start = parseDate(ev.date);
        if (start === null) errors.push(`${at}: "date" is ${JSON.stringify(ev.date)}; use a real date "YYYY-MM-DD"`);
        if (typeof ev.label !== 'string' || !ev.label.trim()) errors.push(`${at}: "label" is required text`);
        else if (charCount(ev.label) > ITEM_LIMITS.event_label) errors.push(`${at}: "label" has ${charCount(ev.label)} characters; the limit is ${ITEM_LIMITS.event_label}`);
        if (ev.kind !== undefined && !EVENT_KINDS.includes(ev.kind)) errors.push(`${at}: "kind" is ${JSON.stringify(ev.kind)}; use one of: ${oneOf(EVENT_KINDS)}`);
        if (ev.yearly !== undefined && typeof ev.yearly !== 'boolean') errors.push(`${at}: "yearly" must be true or false`);
        if (ev.end !== undefined) {
          const end = parseDate(ev.end);
          if (end === null) errors.push(`${at}: "end" is ${JSON.stringify(ev.end)}; use a real date "YYYY-MM-DD"`);
          else if (start !== null && end < start) errors.push(`${at}: "end" is before "date"`);
          else if (ev.yearly === true) errors.push(`${at}: a "yearly" event is one day; remove "end" or "yearly"`);
        }
        if (range && start !== null && ev.yearly !== true) {
          const end = parseDate(ev.end) ?? start;
          if (end < range.from || start > range.to) outside++;
        }
      });
      if (outside) warnings.push(`${outside} event${outside === 1 ? ' falls' : 's fall'} outside the calendar's dates and will not show`);
    }
  }

  if (doc.habits !== undefined) {
    if (!Array.isArray(doc.habits) || !doc.habits.every((h) => typeof h === 'string')) errors.push('"habits" must be a list of short texts, e.g. ["Read 20 pages", "Walk"]');
    else {
      if (doc.habits.length > ITEM_LIMITS.habits) errors.push(`"habits" has ${doc.habits.length} entries; the limit is ${ITEM_LIMITS.habits}`);
      doc.habits.forEach((h, i) => {
        if (charCount(h) > ITEM_LIMITS.habit) errors.push(`habits[${i}] has ${charCount(h)} characters; the limit is ${ITEM_LIMITS.habit}`);
      });
    }
    if (layout !== 'habits') warnings.push('"habits" only shows in the "habits" layout');
  }

  const monthMap = (key, check) => {
    if (doc[key] === undefined) return;
    if (!isObj(doc[key])) return void errors.push(`"${key}" must be an object keyed by month, e.g. { "2027-03": "..." }`);
    for (const [k, v] of Object.entries(doc[key])) {
      if (!parseMonth(k)) errors.push(`${key}: key "${k}" must be a month "YYYY-MM"`);
      if (typeof v !== 'string') errors.push(`${key}["${k}"] must be text`);
      else check(k, v);
    }
  };
  monthMap('month_notes', (k, v) => {
    if (charCount(v) > ITEM_LIMITS.month_note) errors.push(`month_notes["${k}"] has ${charCount(v)} characters; the limit is ${ITEM_LIMITS.month_note}`);
  });
  monthMap('images', (k, v) => {
    if (!isSafeUrl(v)) errors.push(`images["${k}"]: use an https:// URL, a relative file path, or a data:image/ URI`);
  });

  if (doc.cover !== undefined) {
    if (!isObj(doc.cover)) errors.push('"cover" must be an object such as { "image": "cover.jpg", "alt": "..." }');
    else {
      for (const k of Object.keys(doc.cover)) if (!['image', 'alt'].includes(k)) errors.push(`cover: unknown field "${k}" (allowed: image, alt)`);
      if (doc.cover.image !== undefined && (typeof doc.cover.image !== 'string' || !isSafeUrl(doc.cover.image))) {
        errors.push('cover.image: use an https:// URL, a relative file path, or a data:image/ URI');
      }
      if (doc.cover.alt !== undefined && (typeof doc.cover.alt !== 'string' || charCount(doc.cover.alt) > ITEM_LIMITS.alt)) {
        errors.push(`cover.alt must be text of at most ${ITEM_LIMITS.alt} characters`);
      }
    }
  }

  if (doc.labels !== undefined) {
    if (!isObj(doc.labels)) errors.push(`"labels" must be an object with any of: ${LABEL_KEYS.join(', ')}`);
    else {
      for (const [k, v] of Object.entries(doc.labels)) {
        if (!LABEL_KEYS.includes(k)) errors.push(`labels: unknown key "${k}" (allowed: ${LABEL_KEYS.join(', ')})`);
        else if (typeof v !== 'string' || charCount(v) > ITEM_LIMITS.label) errors.push(`labels.${k} must be text of at most ${ITEM_LIMITS.label} characters`);
      }
    }
  }
  return { errors, warnings };
}
