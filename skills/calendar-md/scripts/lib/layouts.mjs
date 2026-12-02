// The five layouts. Each returns a list of page HTML strings (".sheet").
// Every user string goes through esc() or escLines(). Numbers and names come
// from Intl and are escaped too, so a strange locale cannot break the markup.

import { dayNum, ymd, isoDay, isoWeek, weekStartOf, daysInMonth, dayOfYear, isLeap, monthKey } from './dates.mjs';
import { moonIcon } from './moon.mjs';
import { esc, escLines, isSafeUrl } from './text.mjs';

const KIND_ORDER = { holiday: 0, birthday: 1, event: 2 };

/** CSS classes for one day. */
function dayClasses(model, n, inMonth = true) {
  const iso = isoDay(n);
  const cls = [];
  if (!inMonth) cls.push('out');
  if (model.loc.isWeekend(iso)) cls.push('we');
  if (iso === 6) cls.push('sat');
  if (iso === 7) cls.push('sun');
  const evs = model.byDay.get(n);
  if (evs && inMonth) {
    if (evs.some((e) => e.kind === 'holiday')) cls.push('hol');
    if (evs.some((e) => e.kind === 'birthday')) cls.push('bd');
    if (evs.some((e) => e.kind === 'event' && e.from === e.to)) cls.push('ev');
    const span = evs.find((e) => e.from !== e.to);
    if (span) {
      cls.push('rng', `rng-${span.kind}`);
      if (n === span.from) cls.push('rs');
      if (n === span.to) cls.push('re');
    }
  }
  return cls.join(' ');
}

/** Event labels for a day: events that start here, and spans that began before the first visible day. */
function eventItems(model, n, firstVisible) {
  const evs = (model.byDay.get(n) || []).filter((e) => e.from === n || (n === firstVisible && e.from < n));
  evs.sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.order - b.order);
  return evs.map((e) => `<li class="ev k-${e.kind}${e.from !== e.to ? ' span' : ''}" dir="auto">${esc(e.label)}</li>`).join('');
}

const moonFor = (model, n) => (model.moon.has(n) ? moonIcon(model.moon.get(n)) : '');

/** The ISO week number for a row that starts on day ws: the week of the Monday in it. */
const rowWeek = (model, ws) => isoWeek(ws + ((1 - model.loc.weekStart + 7) % 7)).week;

function image(url, alt = '') {
  return isSafeUrl(url) ? `<img src="${esc(url)}" alt="${esc(alt)}">` : '';
}

/** A small month: name, weekday initials, six rows of numbers. */
export function miniMonth(model, y, m, { withYear = false, weekNumbers = model.weekNumbers } = {}) {
  const { loc } = model;
  const first = dayNum(y, m, 1);
  const ws = weekStartOf(first, loc.weekStart);
  const last = dayNum(y, m, daysInMonth(y, m));
  const cells = [];
  if (weekNumbers) cells.push('<span class="mw-h"></span>');
  for (const iso of loc.weekOrder) cells.push(`<span class="mdow${loc.isWeekend(iso) ? ' we' : ''}${iso === 6 ? ' sat' : ''}${iso === 7 ? ' sun' : ''}">${esc(loc.weekdayNarrow(iso))}</span>`);
  for (let r = 0; r < 6; r++) {
    const rs = ws + r * 7;
    if (weekNumbers) cells.push(rs <= last ? `<span class="mw">${esc(loc.num(rowWeek(model, rs)))}</span>` : '<span class="mw"></span>');
    for (let i = 0; i < 7; i++) {
      const n = rs + i;
      const inMonth = n >= first && n <= last;
      cells.push(inMonth ? `<span class="md ${dayClasses(model, n)}">${esc(loc.num(ymd(n).d))}</span>` : '<span class="md out"></span>');
    }
  }
  const name = withYear ? loc.monthYear(y, m) : loc.month(m);
  return `<div class="mini"><h3 class="mini-h">${esc(name)}</h3><div class="mini-grid${weekNumbers ? ' wk' : ''}">${cells.join('')}</div></div>`;
}

/** The big month grid of a wall page. */
function monthGrid(model, y, m) {
  const { loc } = model;
  const first = dayNum(y, m, 1);
  const last = dayNum(y, m, daysInMonth(y, m));
  const ws = weekStartOf(first, loc.weekStart);
  const rows = (weekStartOf(last, loc.weekStart) - ws) / 7 + 1;
  const wk = model.weekNumbers;
  const cells = [];
  if (wk) cells.push(`<span class="wk-h">${esc(loc.week.slice(0, 1))}</span>`);
  for (const iso of loc.weekOrder) {
    cells.push(`<span class="dow${loc.isWeekend(iso) ? ' we' : ''}${iso === 6 ? ' sat' : ''}${iso === 7 ? ' sun' : ''}">${esc(loc.weekdayShort(iso))}</span>`);
  }
  for (let r = 0; r < rows; r++) {
    const rs = ws + r * 7;
    if (wk) cells.push(`<span class="wk">${esc(loc.num(rowWeek(model, rs)))}</span>`);
    for (let i = 0; i < 7; i++) {
      const n = rs + i;
      const inMonth = n >= first && n <= last;
      const evs = inMonth ? eventItems(model, n, first) : '';
      cells.push(
        `<div class="day ${dayClasses(model, n, inMonth)}"><div class="dh"><span class="dn">${esc(loc.num(ymd(n).d))}</span>${inMonth ? moonFor(model, n) : ''}</div>` +
          `${evs ? `<ul class="evs fit">${evs}</ul>` : ''}</div>`,
      );
    }
  }
  return `<div class="mgrid${wk ? '' : ' no-wk'}" data-box style="--rows:${rows}">${cells.join('')}</div>`;
}

function yearLabel(model) {
  const a = ymd(model.from).y;
  const b = ymd(model.to).y;
  return a === b ? model.loc.num(a) : `${model.loc.num(a)}–${model.loc.num(b)}`;
}

function notesBlock(model, text, cls = 'mnote') {
  return `<div class="${cls}"><p class="note-h">${esc(model.loc.words.notes)}</p>${
    text ? `<p class="note-t" dir="auto">${escLines(text)}</p>` : '<div class="lines"></div>'
  }</div>`;
}

// ---------------------------------------------------------------- wall

function wallCover(model, ctx) {
  const { doc, loc } = model;
  const img = doc.cover && typeof doc.cover === 'object' ? image(doc.cover.image, doc.cover.alt) : '';
  const art = img || ctx.art({ kind: 'cover', index: 0, ...ctx.box('cover') });
  const months = model.months.slice(0, 12).map(({ m }) => `<li>${esc(loc.monthShort(m))}</li>`).join('');
  return ctx.sheet(
    'wall-cover',
    `<div class="art cover-art${img ? ' photo' : ''}"${img ? '' : ' aria-hidden="true"'}>${art}</div>
<div class="cover-text"><p class="cover-year">${esc(yearLabel(model))}</p><h1 class="cover-title" dir="auto">${esc(doc.title)}</h1>${
      doc.subtitle ? `<p class="cover-sub" dir="auto">${esc(doc.subtitle)}</p>` : ''
    }</div>
<ol class="cover-months">${months}</ol>`,
  );
}

function wallMonth(model, ctx, { y, m }, index) {
  const { loc, doc } = model;
  const img = image(model.monthImage(y, m));
  const art = img || ctx.art({ kind: 'month', y, m, index, ...ctx.box('month') });
  const prev = m === 1 ? { y: y - 1, m: 12 } : { y, m: m - 1 };
  const next = m === 12 ? { y: y + 1, m: 1 } : { y, m: m + 1 };
  return ctx.sheet(
    'wall-month',
    `<div class="art${img ? ' photo' : ''}" aria-hidden="true">${art}</div>
<header class="mhead"><span class="mnum">${esc(loc.num2(m))}</span><h2 class="mname">${esc(loc.month(m))}</h2><span class="myear">${esc(loc.num(y))}</span><span class="mtitle" dir="auto">${esc(doc.title)}</span></header>
${monthGrid(model, y, m)}
<footer class="mfoot">${notesBlock(model, model.monthNote(y, m))}<div class="mminis">${miniMonth(model, prev.y, prev.m, { weekNumbers: false })}${miniMonth(model, next.y, next.m, { weekNumbers: false })}</div></footer>`,
    { month: m },
  );
}

// ---------------------------------------------------------------- year

function keyDates(model) {
  const { loc } = model;
  return model.events
    .map((e) => {
      const a = ymd(e.from);
      const b = ymd(e.to);
      let d = loc.num(a.d);
      let mo = loc.monthShort(a.m);
      if (e.from !== e.to) {
        d = `${loc.num(a.d)}–${loc.num(b.d)}`;
        if (a.m !== b.m || a.y !== b.y) mo = `${loc.monthShort(a.m)}–${loc.monthShort(b.m)}`;
      }
      return `<li class="k-${e.kind}"><span class="kd-d">${esc(d)}</span><span class="kd-m">${esc(mo)}</span><span class="kd-l" dir="auto">${esc(e.label)}</span></li>`;
    })
    .join('');
}

function yearPage(model, ctx) {
  const { doc, loc } = model;
  const landscape = ctx.page.orientation === 'landscape';
  const crossYear = ymd(model.from).y !== ymd(model.to).y;
  const months = model.months.map(({ y, m }) => miniMonth(model, y, m, { withYear: crossYear && (m === 1 || (y === model.months[0].y && m === model.months[0].m)) })).join('');
  const n = model.months.length;
  const cols = landscape ? (n > 9 ? 4 : n > 4 ? 3 : n) : n > 6 ? 3 : Math.min(n, 2);
  const yrows = Math.ceil(n / cols);
  const dates = keyDates(model);
  return ctx.sheet(
    'year-page',
    `<header class="yhead"><div class="yhead-t"><h1 class="ytitle" dir="auto">${esc(doc.title)}</h1>${doc.subtitle ? `<p class="ysub" dir="auto">${esc(doc.subtitle)}</p>` : ''}</div>
<div class="band" aria-hidden="true">${ctx.art({ kind: 'band', index: 0, ...ctx.box('band') })}</div><p class="yyear">${esc(yearLabel(model))}</p></header>
<div class="ybody${dates ? '' : ' no-dates'}"><div class="ymonths" data-box style="--cols:${cols};--yrows:${yrows}">${months}</div>${
      dates ? `<aside class="ydates"><h2 class="kd-h">${esc(loc.words.dates)}</h2><ul class="kd fit">${dates}</ul></aside>` : ''
    }</div>`,
  );
}

// ---------------------------------------------------------------- weekly

function weekDay(model, n) {
  const { loc } = model;
  const evs = eventItems(model, n, n);
  return `<div class="wday ${dayClasses(model, n)}"><div class="wd-h"><span class="wd-n">${esc(loc.num(ymd(n).d))}</span><span class="wd-name">${esc(loc.weekday(isoDay(n)))}</span>${moonFor(model, n)}</div>${
    evs ? `<ul class="evs fit">${evs}</ul>` : ''
  }<div class="lines"></div></div>`;
}

function weekNotes(model) {
  return `<div class="wnotes"><h3 class="note-h">${esc(model.loc.words.notes)}</h3><div class="lines dots"></div></div>`;
}

function weekSheets(model, ctx, ws, index) {
  const { loc } = model;
  const days = Array.from({ length: 7 }, (_, i) => ws + i);
  const label = `${loc.week} ${loc.num(rowWeek(model, ws))}`;
  const a = ymd(ws);
  const b = ymd(ws + 6);
  const years = a.y === b.y ? loc.num(a.y) : `${loc.num(a.y)}–${loc.num(b.y)}`;
  const head = (cls) =>
    `<header class="whead ${cls}"><div class="whead-t"><p class="wlabel">${esc(label)}</p><h2 class="wrange">${esc(loc.range(ws, ws + 6))}</h2></div>` +
    `<div class="band" aria-hidden="true">${ctx.art({ kind: 'band', index, m: a.m, week: ws, ...ctx.box('band') })}</div><p class="wyear">${esc(years)}</p></header>`;
  if (!model.spread) {
    return [ctx.sheet('week-page', `${head('')}<div class="wdays" data-box>${days.map((n) => weekDay(model, n)).join('')}${weekNotes(model)}</div>`, { month: a.m })];
  }
  return [
    ctx.sheet('week-spread spread-l', `${head('')}<div class="wdays" data-box>${days.slice(0, 3).map((n) => weekDay(model, n)).join('')}${weekNotes(model)}</div>`, { month: a.m }),
    ctx.sheet(
      'week-spread spread-r',
      `<header class="whead whead-r"><div class="whead-t"><p class="wlabel">${esc(label)}</p><h2 class="wrange">${esc(loc.monthYear(b.y, b.m))}</h2></div><p class="wyear">${esc(years)}</p></header>` +
        `<div class="wdays" data-box>${days.slice(3).map((n) => weekDay(model, n)).join('')}</div>`,
      { month: b.m },
    ),
  ];
}

// ---------------------------------------------------------------- daily

function dailyPage(model, ctx, n, index) {
  const { loc } = model;
  const { y, m, d } = ymd(n);
  const evs = eventItems(model, n, n);
  const [h0, h1] = model.hours;
  const hours = Array.from({ length: h1 - h0 }, (_, i) => `<li><span class="hr">${esc(loc.hour(h0 + i))}</span></li>`).join('');
  const w = loc.words;
  const total = isLeap(y) ? 366 : 365;
  return ctx.sheet(
    `day-page ${dayClasses(model, n)}`,
    `<header class="dhead"><span class="dnum">${esc(loc.num(d))}</span><div class="dtext"><p class="dwd">${esc(loc.weekday(isoDay(n)))}</p><p class="dmy">${esc(loc.monthYear(y, m))}</p></div>
<div class="band" aria-hidden="true">${ctx.art({ kind: 'band', index, m, day: n, ...ctx.box('band') })}</div>
<p class="dmeta"><span>${esc(`${loc.week} ${loc.num(isoWeek(n).week)}`)}</span><span>${esc(`${loc.num(dayOfYear(n))}/${loc.num(total)}`)}</span>${moonFor(model, n)}</p></header>
${evs ? `<ul class="devs fit">${evs}</ul>` : ''}
<div class="dbody" data-box><section class="sched"><h3 class="note-h">${esc(w.schedule)}</h3><ol class="hours" style="--hrs:${h1 - h0}">${hours}</ol></section>
<div class="dside"><section class="prio"><h3 class="note-h">${esc(w.priorities)}</h3><ol class="boxes"><li></li><li></li><li></li></ol></section>
<section class="todo"><h3 class="note-h">${esc(w.todo)}</h3><ul class="checks">${'<li></li>'.repeat(7)}</ul></section>
<section class="dnotes"><h3 class="note-h">${esc(w.notes)}</h3><div class="lines dots"></div></section></div></div>`,
    { month: m },
  );
}

// ---------------------------------------------------------------- habits

function habitPage(model, ctx, { y, m }, index) {
  const { loc, doc } = model;
  const days = daysInMonth(y, m);
  const first = dayNum(y, m, 1);
  const habits = model.habits.length ? model.habits : Array(10).fill('');
  const cells = [`<span class="hcorner">${esc(loc.words.habit)}</span>`];
  for (let i = 0; i < days; i++) {
    const n = first + i;
    cells.push(`<span class="hd ${dayClasses(model, n)}"><b>${esc(loc.num(i + 1))}</b><i>${esc(loc.weekdayNarrow(isoDay(n)))}</i></span>`);
  }
  for (const h of habits) {
    cells.push(`<span class="hname${h ? '' : ' blank'}" dir="auto">${esc(h)}</span>`);
    for (let i = 0; i < days; i++) cells.push(`<span class="hc ${dayClasses(model, first + i)}"></span>`);
  }
  return ctx.sheet(
    'habit-page',
    `<header class="hhead"><div class="hhead-t"><p class="htitle" dir="auto">${esc(doc.title)}</p><h2 class="hmonth">${esc(loc.month(m))}</h2></div>
<div class="band" aria-hidden="true">${ctx.art({ kind: 'band', index, m, ...ctx.box('band') })}</div><p class="hyear">${esc(loc.num(y))}</p></header>
<div class="hgrid" data-box style="--days:${days};--rows:${habits.length}">${cells.join('')}</div>
<footer class="hfoot">${notesBlock(model, model.monthNote(y, m))}</footer>`,
    { month: m },
  );
}

/** All pages of a model, in print order. */
export function buildSheets(model, ctx) {
  switch (model.layout) {
    case 'year':
      return [yearPage(model, ctx)];
    case 'wall':
      return [wallCover(model, ctx), ...model.months.map((mo, i) => wallMonth(model, ctx, mo, i))];
    case 'weekly': {
      const out = [];
      const end = weekStartOf(model.to, model.loc.weekStart);
      for (let ws = weekStartOf(model.from, model.loc.weekStart), i = 0; ws <= end; ws += 7, i++) out.push(...weekSheets(model, ctx, ws, i));
      return out;
    }
    case 'daily': {
      const out = [];
      for (let n = model.from, i = 0; n <= model.to; n++, i++) out.push(dailyPage(model, ctx, n, i));
      return out;
    }
    case 'habits':
      return model.months.map((mo, i) => habitPage(model, ctx, mo, i));
    default:
      throw new Error(`unknown layout "${model.layout}"`);
  }
}

export { monthKey };
