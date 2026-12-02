// Every name on the page comes from Intl: months, weekdays, numbers, date
// ranges, hours and the word for "week". Only a handful of planner words
// ("Notes", "To do") have no Intl source; LABELS covers them for common
// languages, and the document's "labels" field overrides any of them.

import { DAY_MS, utcDate } from './dates.mjs';

const RTL_LANGS = new Set(['ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'ug', 'yi', 'dv', 'ckb', 'syr']);
const WEEK_START = { monday: 1, saturday: 6, sunday: 7 };
export const WEEK_STARTS = Object.keys(WEEK_START);

export const LABEL_KEYS = ['notes', 'priorities', 'todo', 'habit', 'dates', 'schedule'];
const LABELS = {
  en: ['Notes', 'Priorities', 'To do', 'Habit', 'Key dates', 'Schedule'],
  pt: ['Notas', 'Prioridades', 'A fazer', 'Hábito', 'Datas', 'Agenda'],
  es: ['Notas', 'Prioridades', 'Pendientes', 'Hábito', 'Fechas', 'Agenda'],
  fr: ['Notes', 'Priorités', 'À faire', 'Habitude', 'Dates', 'Agenda'],
  de: ['Notizen', 'Prioritäten', 'Zu erledigen', 'Gewohnheit', 'Termine', 'Tagesplan'],
  it: ['Note', 'Priorità', 'Da fare', 'Abitudine', 'Date', 'Agenda'],
  nl: ['Notities', 'Prioriteiten', 'Te doen', 'Gewoonte', 'Data', 'Planning'],
  pl: ['Notatki', 'Priorytety', 'Do zrobienia', 'Nawyk', 'Daty', 'Plan dnia'],
  tr: ['Notlar', 'Öncelikler', 'Yapılacaklar', 'Alışkanlık', 'Tarihler', 'Program'],
  ru: ['Заметки', 'Приоритеты', 'Дела', 'Привычка', 'Даты', 'Расписание'],
  uk: ['Нотатки', 'Пріоритети', 'Справи', 'Звичка', 'Дати', 'Розклад'],
  ar: ['ملاحظات', 'الأولويات', 'مهام', 'العادة', 'تواريخ', 'الجدول'],
  he: ['הערות', 'עדיפויות', 'משימות', 'הרגל', 'תאריכים', 'לוח זמנים'],
  ja: ['メモ', '優先事項', 'やること', '習慣', '予定', 'スケジュール'],
  zh: ['备注', '优先事项', '待办', '习惯', '日期', '日程'],
  ko: ['메모', '우선순위', '할 일', '습관', '날짜', '일정'],
};

/** A canonical BCP 47 tag, with a numbering system when asked. Falls back to "en". */
export function safeLocale(tag, numbering) {
  try {
    const [canon] = Intl.getCanonicalLocales(String(tag || 'en'));
    return new Intl.Locale(canon, numbering ? { numberingSystem: String(numbering) } : {}).toString();
  } catch {
    return 'en';
  }
}

/** True when Intl formats numbers in this numbering system for this locale. */
export function supportsNumbering(tag, numbering) {
  try {
    const loc = new Intl.Locale(tag, { numberingSystem: numbering }).toString();
    return new Intl.NumberFormat(loc).resolvedOptions().numberingSystem === numbering;
  } catch {
    return false;
  }
}

function weekInfo(tag) {
  try {
    const l = new Intl.Locale(tag);
    const info = typeof l.getWeekInfo === 'function' ? l.getWeekInfo() : l.weekInfo;
    if (info && info.firstDay) return info;
  } catch {
    /* older Intl: use the defaults below */
  }
  return null;
}

/** Page direction for a language tag. */
export function langDir(tag) {
  return RTL_LANGS.has(String(tag ?? '').toLowerCase().split('-')[0]) ? 'rtl' : 'ltr';
}

const CJK_LANGS = new Set(['ja', 'zh', 'ko']);
const LATIN_LIKE =/^[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}.]+$/u;

/** Upper-case the first letter, the way the locale does it. */
function cap(text, tag) {
  const s = String(text);
  if (!s) return s;
  const first = String.fromCodePoint(s.codePointAt(0));
  return first.toLocaleUpperCase(tag) + s.slice(first.length);
}

/**
 * Build the locale helpers for one document.
 * weekStart: "monday" | "sunday" | "saturday" | undefined (the locale's own first day).
 */
export function makeLocale({ locale, numbering, weekStart, labels } = {}) {
  const tag = safeLocale(locale, numbering);
  const lang = tag.split('-')[0].toLowerCase();
  const fmt = (opts) => new Intl.DateTimeFormat(tag, { timeZone: 'UTC', ...opts });
  const info = weekInfo(tag);
  const first = WEEK_START[weekStart] || ([1, 6, 7].includes(info?.firstDay) ? info.firstDay : 1);
  const weekend = new Set(info?.weekend?.length ? info.weekend : [6, 7]);

  const nf = new Intl.NumberFormat(tag, { useGrouping: false });
  const nf2 = new Intl.NumberFormat(tag, { useGrouping: false, minimumIntegerDigits: 2 });
  const monthLong = fmt({ month: 'long' });
  const monthShort = fmt({ month: 'short' });
  const monthYear = fmt({ month: 'long', year: 'numeric' });
  const wdLong = fmt({ weekday: 'long' });
  const wdShort = fmt({ weekday: 'short' });
  const wdNarrow = fmt({ weekday: 'narrow' });
  const fullDate = fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const dayMonth = fmt({ day: 'numeric', month: 'long' });
  const hourF = fmt({ hour: 'numeric' });
  const MON = Date.UTC(2024, 0, 1); // a Monday

  let field = () => '';
  try {
    const dn = new Intl.DisplayNames(tag, { type: 'dateTimeField' });
    field = (f) => cap(dn.of(f) || '', tag);
  } catch {
    /* no DisplayNames: words stay empty, numbers still print */
  }
  const words = Object.fromEntries(LABEL_KEYS.map((k, i) => [k, (LABELS[lang] || LABELS.en)[i]]));
  for (const k of LABEL_KEYS) if (typeof labels?.[k] === 'string' && labels[k].trim()) words[k] = labels[k];

  const trimDot = (s) => s.replace(/\.$/, '');
  const shortDay = (iso) => {
    const s = trimDot(wdShort.format(MON + (iso - 1) * DAY_MS));
    // Hebrew "יום א׳": the narrow form "א׳" is what printed calendars use.
    if (/\s/.test(s)) return wdNarrow.format(MON + (iso - 1) * DAY_MS);
    // Some locales (pt-PT "segunda") give long "short" names; cut Latin-like ones to three letters.
    return LATIN_LIKE.test(s) && [...s].length > 4 ? [...s].slice(0, 3).join('') : s;
  };

  return {
    tag,
    lang,
    dir: langDir(tag),
    weekStart: first,
    isWeekend: (iso) => weekend.has(iso),
    /** ISO weekdays in display order, starting with the week start. */
    weekOrder: Array.from({ length: 7 }, (_, i) => ((first - 1 + i) % 7) + 1),
    num: (n) => nf.format(n),
    num2: (n) => nf2.format(n),
    month: (m) => cap(monthLong.format(Date.UTC(2024, m - 1, 1)), tag),
    monthShort: (m) => cap(trimDot(monthShort.format(Date.UTC(2024, m - 1, 1))), tag),
    monthYear: (y, m) => cap(monthYear.format(Date.UTC(y, m - 1, 1)), tag),
    weekday: (iso) => cap(wdLong.format(MON + (iso - 1) * DAY_MS), tag),
    weekdayShort: (iso) => cap(shortDay(iso), tag),
    weekdayNarrow: (iso) => wdNarrow.format(MON + (iso - 1) * DAY_MS),
    fullDate: (n) => cap(fullDate.format(utcDate(n)), tag),
    dayMonth: (n) => dayMonth.format(utcDate(n)),
    /** "13–19 September" style range, no year. */
    range: (a, b) => {
      if (a === b) return dayMonth.format(utcDate(a));
      // ICU prints CJK ranges as "09/13～09/19"; join the two long dates instead.
      if (CJK_LANGS.has(lang)) return `${dayMonth.format(utcDate(a))}–${dayMonth.format(utcDate(b))}`;
      return dayMonth.formatRange(utcDate(a), utcDate(b));
    },
    hour: (h) => hourF.format(Date.UTC(2024, 0, 1, h)),
    week: field('weekOfYear'),
    words,
  };
}
