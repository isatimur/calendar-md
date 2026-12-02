// Engine tests: validation, schema agreement, layouts, paper sizes, locales,
// right-to-left pages, previews, the theme contract and art box sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate, LIMITS, ITEM_LIMITS, REQUIRED } from '../skills/calendar-md/scripts/lib/validate.mjs';
import { renderCalendar, renderPreview, countSheets, previewThemes } from '../skills/calendar-md/scripts/lib/render.mjs';
import { LAYOUTS, LAYOUT_IDS, EVENT_KINDS, buildModel } from '../skills/calendar-md/scripts/lib/model.mjs';
import { makeLocale, langDir, LABEL_KEYS } from '../skills/calendar-md/scripts/lib/locale.mjs';
import { textDir, isSafeUrl, esc } from '../skills/calendar-md/scripts/lib/text.mjs';
import { PAPERS, PAPER_IDS, pageSize } from '../skills/calendar-md/scripts/lib/papers.mjs';
import { THEMES, THEME_IDS } from '../skills/calendar-md/scripts/themes/index.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const examples = fs.readdirSync(path.join(root, 'examples')).filter((f) => f.endsWith('.json'));
const load = (f) => JSON.parse(fs.readFileSync(path.join(root, 'examples', f), 'utf8'));
const base = { title: 'Kitchen wall', year: 2027 };
const errs = (doc) => validate(doc).errors.join('\n');
const body = (html) => html.slice(html.indexOf('<body>'));
const sheets = (html) => (html.match(/<section class="sheet /g) || []).length;

/** A short range per layout, so tests stay fast. */
const SMALL = {
  year: { year: 2027 },
  wall: { start: '2027-01', end: '2027-03' },
  weekly: { start: '2027-03-01', end: '2027-03-14', week_start: 'monday' },
  daily: { start: '2027-03-01', end: '2027-03-03' },
  habits: { start: '2027-02', end: '2027-03' },
};
const small = (layout, extra = {}) => ({ title: 'Small', layout, ...SMALL[layout], ...extra });

test('there are at least five examples, and every example is valid', () => {
  assert.ok(examples.length >= 5, `${examples.length} examples`);
  for (const f of examples) assert.deepEqual(validate(load(f)).errors, [], f);
});

test('validate: required title, unknown fields, enums, types', () => {
  assert.deepEqual(validate(base), { errors: [], warnings: [] });
  assert.match(errs({ year: 2027 }), /"title" is required/);
  assert.match(errs({ ...base, title: '  ' }), /"title" is required/);
  assert.match(errs({ ...base, colour: 'red' }), /unknown field "colour"/);
  assert.match(errs({ ...base, title: 'x'.repeat(81) }), /81 characters; the limit is 80/);
  assert.match(errs({ ...base, theme: 'neon' }), /"theme" is "neon"/);
  assert.match(errs({ ...base, paper: 'a6' }), /"paper" is "a6"/);
  assert.match(errs({ ...base, layout: 'month' }), /"layout" is "month"/);
  assert.match(errs({ ...base, week_start: 'friday' }), /"week_start"/);
  assert.match(errs({ ...base, moon: 'yes' }), /"moon" must be true or false/);
  assert.match(errs({ ...base, subtitle: 5 }), /"subtitle" must be text/);
  assert.match(errs({ ...base, locale: 'english!' }), /"locale" is "english!"/);
  assert.match(errs({ ...base, numbering: 'klingon' }), /"numbering"/);
  assert.match(errs({ ...base, time_zone: 'Mars/Olympus' }), /"time_zone"/);
  assert.match(errs({ ...base, day_hours: [9, 8] }), /"day_hours"/);
  assert.match(errs({ ...base, day_hours: [0, 24] }), /more than 18 hours/);
  assert.match(errs([]), /one JSON object/);
  assert.match(errs(null), /one JSON object/);
});

test('validate: date ranges and the largest range per layout', () => {
  assert.match(errs({ title: 'T' }), /give "year"/);
  assert.match(errs({ ...base, start: '2027-01' }), /not both/);
  assert.match(errs({ title: 'T', start: '2027/01/01' }), /"start" is "2027\/01\/01"/);
  assert.match(errs({ title: 'T', start: '2027-06', end: '2027-01' }), /before "start"/);
  assert.match(errs({ title: 'T', year: 2027.5 }), /whole number/);
  assert.match(errs({ title: 'T', year: '2027' }), /must be a number/);
  assert.match(errs({ title: 'T', layout: 'year', start: '2027-01', end: '2028-06' }), /at most 12 months; this range has 18/);
  assert.match(errs({ title: 'T', layout: 'wall', start: '2027-01', end: '2029-06' }), /at most 24 months/);
  assert.deepEqual(validate({ title: 'T', layout: 'weekly', start: '2026-09', end: '2027-07' }).errors, []);
  assert.match(validate({ title: 'T', layout: 'daily', start: '2027-01-01', end: '2027-03-01' }).warnings.join(), /print 60 pages/);
});

test('validate: events, habits, notes, images, cover, labels', () => {
  const ev = (e) => errs({ ...base, events: [e] });
  assert.match(errs({ ...base, events: {} }), /"events" must be a list/);
  assert.match(ev({ date: '2027-02-30', label: 'X' }), /use a real date/);
  assert.match(ev({ date: '2027-02-01' }), /"label" is required/);
  assert.match(ev({ date: '2027-02-01', label: 'x'.repeat(61) }), /61 characters; the limit is 60/);
  assert.match(ev({ date: '2027-02-01', label: 'X', kind: 'party' }), /"kind" is "party"/);
  assert.match(ev({ date: '2027-02-01', label: 'X', when: 1 }), /unknown field "when"/);
  assert.match(ev({ date: '2027-02-05', end: '2027-02-01', label: 'X' }), /"end" is before "date"/);
  assert.match(ev({ date: '2027-02-05', end: '2027-02-06', label: 'X', yearly: true }), /a "yearly" event is one day/);
  assert.match(ev('Dentist'), /must be an object/);
  assert.match(validate({ ...base, events: [{ date: '2030-01-01', label: 'Far' }] }).warnings.join(), /1 event falls outside/);
  assert.deepEqual(validate({ ...base, events: [{ date: '1990-05-01', label: 'B', kind: 'birthday', yearly: true }] }).warnings, []);
  assert.deepEqual(EVENT_KINDS, ['event', 'birthday', 'holiday']);

  assert.match(errs({ ...base, layout: 'habits', habits: 'read' }), /"habits" must be a list/);
  assert.match(errs({ ...base, layout: 'habits', habits: Array(17).fill('x') }), /17 entries; the limit is 16/);
  assert.match(errs({ ...base, layout: 'habits', habits: ['x'.repeat(41)] }), /habits\[0\] has 41/);
  assert.match(validate({ ...base, habits: ['Read'] }).warnings.join(), /only shows in the "habits" layout/);

  assert.match(errs({ ...base, month_notes: { '2027-13': 'x' } }), /key "2027-13"/);
  assert.match(errs({ ...base, month_notes: { '2027-01': 'x'.repeat(301) } }), /301 characters; the limit is 300/);
  assert.match(errs({ ...base, month_notes: [] }), /keyed by month/);

  for (const bad of ['javascript:alert(1)', 'file:///etc/passwd', 'data:image/svg+xml;base64,PHN2Zz4=', '//evil.example/x.png', 'x" onerror="y']) {
    assert.match(errs({ ...base, images: { '2027-01': bad } }), /images\["2027-01"\]/, bad);
    assert.match(errs({ ...base, cover: { image: bad } }), /cover\.image/, bad);
  }
  assert.deepEqual(validate({ ...base, cover: { image: 'https://example.org/c.jpg', alt: 'A lemon tree' }, images: { '2027-02': 'photos/feb.jpg' } }).errors, []);
  assert.match(errs({ ...base, cover: { image: 'c.jpg', caption: 'x' } }), /cover: unknown field "caption"/);
  assert.match(errs({ ...base, cover: { alt: 'x'.repeat(121) } }), /cover\.alt/);

  assert.match(errs({ ...base, labels: { notes: 'Notizen', footer: 'x' } }), /labels: unknown key "footer"/);
  assert.match(errs({ ...base, labels: { notes: 'x'.repeat(31) } }), /labels\.notes/);
});

test('limits count characters, not UTF-16 units', () => {
  assert.deepEqual(validate({ ...base, title: '🌱'.repeat(80) }).errors, []);
  assert.equal(validate({ ...base, title: '🌱'.repeat(81) }).errors.length, 1);
});

test('the skill copy of the schema matches schema/, and both match the engine', () => {
  const a = fs.readFileSync(path.join(root, 'schema/calendar-md.schema.json'), 'utf8');
  const b = fs.readFileSync(path.join(root, 'skills/calendar-md/schema.json'), 'utf8');
  assert.equal(b, a, 'copy schema/calendar-md.schema.json to skills/calendar-md/schema.json');
  const s = JSON.parse(a);
  const p = s.properties;
  assert.deepEqual(s.required, REQUIRED);
  assert.deepEqual(p.theme.enum, THEME_IDS);
  assert.deepEqual(p.paper.enum, PAPER_IDS);
  assert.deepEqual(p.layout.enum, LAYOUT_IDS);
  assert.deepEqual(p.events.items.properties.kind.enum, EVENT_KINDS);
  assert.deepEqual(Object.keys(p.labels.properties), LABEL_KEYS);
  for (const [k, max] of Object.entries(LIMITS)) assert.equal(p[k].maxLength, max, k);
  assert.equal(p.events.maxItems, ITEM_LIMITS.events);
  assert.equal(p.events.items.properties.label.maxLength, ITEM_LIMITS.event_label);
  assert.equal(p.habits.maxItems, ITEM_LIMITS.habits);
  assert.equal(p.habits.items.maxLength, ITEM_LIMITS.habit);
  assert.equal(p.month_notes.additionalProperties.maxLength, ITEM_LIMITS.month_note);
  assert.equal(p.cover.properties.alt.maxLength, ITEM_LIMITS.alt);
  for (const k of LABEL_KEYS) assert.equal(p.labels.properties[k].maxLength, ITEM_LIMITS.label, k);
  // Every schema field is one the validator accepts, and the other way round.
  const doc = { title: 'T' };
  for (const k of Object.keys(p)) assert.doesNotMatch(errs({ ...doc, [k]: undefined }), /unknown field/, k);
  assert.match(errs({ ...base, notInSchema: 1 }), /allowed: (.*)/);
  const allowed = /allowed: ([^)]*)/.exec(errs({ ...base, notInSchema: 1 }))[1].split(', ');
  assert.deepEqual(['$schema', ...allowed].sort(), Object.keys(p).sort());
});

test('render: every layout on every paper has the right page size and page count', () => {
  for (const layout of LAYOUT_IDS) {
    for (const paper of PAPER_IDS) {
      const doc = small(layout);
      const html = renderCalendar(doc, { paper, theme: THEME_IDS[0], webfonts: false });
      const { w, h } = pageSize(paper, LAYOUTS[layout].orientation);
      assert.match(html, new RegExp(`@page\\{size:${w}mm ${h}mm;margin:0\\}`), `${layout}/${paper}`);
      assert.equal(sheets(html), countSheets(doc), `${layout}/${paper}`);
      assert.match(html, /data-fit="pending"/);
      assert.match(html, /<title>Small<\/title>/);
    }
  }
  assert.equal(countSheets({ ...base, layout: 'wall' }), 13);
  assert.equal(countSheets({ ...base, layout: 'year' }), 1);
  assert.equal(countSheets({ ...base, layout: 'habits' }), 12);
  assert.equal(countSheets(small('weekly')), 2);
  assert.equal(countSheets(small('weekly', { weekly_style: 'spread' })), 4);
  assert.equal(countSheets(small('daily')), 3);
  assert.equal(countSheets({ title: 'T', layout: 'weekly', year: 2026 }), 53);
});

test('render: year and habits print landscape; orientation overrides; landscape A3 is 420 x 297', () => {
  assert.equal(LAYOUTS.year.orientation, 'landscape');
  assert.equal(LAYOUTS.habits.orientation, 'landscape');
  assert.match(renderCalendar(small('year'), { webfonts: false }), /class="sheet [^"]* landscape /);
  assert.match(renderCalendar(small('year', { orientation: 'portrait' }), { webfonts: false }), /@page\{size:210mm 297mm/);
  assert.match(renderCalendar(small('habits'), { paper: 'a3', webfonts: false }), /@page\{size:420mm 297mm/);
  assert.match(renderCalendar(small('wall'), { paper: 'letter', webfonts: false }), /@page\{size:215.9mm 279.4mm/);
});

test('render: options override the document; unknown theme or paper throws', () => {
  const doc = { ...small('wall'), theme: THEME_IDS[0] };
  for (const id of THEME_IDS) assert.match(renderCalendar(doc, { theme: id, webfonts: false }), new RegExp(`class="sheet theme-${id} `));
  assert.match(renderCalendar(doc, { layout: 'year', webfonts: false }), /layout-year/);
  assert.throws(() => renderCalendar(doc, { theme: 'neon' }), /unknown theme/);
  assert.throws(() => renderCalendar(doc, { paper: 'a6' }), /unknown paper/);
  assert.doesNotMatch(renderCalendar(doc, { webfonts: false }), /fonts\.googleapis/);
  assert.match(renderCalendar(doc), /fonts\.googleapis/);
});

test('locale: month and day names come from Intl', () => {
  const pt = makeLocale({ locale: 'pt-PT' });
  assert.equal(pt.month(1), 'Janeiro');
  assert.equal(pt.month(3), 'Março');
  assert.match(renderCalendar({ ...small('wall'), locale: 'pt-PT' }, { webfonts: false }), /Fevereiro/);
  assert.equal(makeLocale({ locale: 'ru' }).month(3), 'Март');
  assert.equal(makeLocale({ locale: 'ja-JP' }).month(1), '1月');
  assert.match(makeLocale({ locale: 'zh-CN' }).weekday(1), /星期一/);
  assert.match(makeLocale({ locale: 'de' }).weekday(1), /Montag/);
  const ja = renderCalendar({ ...small('wall'), locale: 'ja-JP', title: '家族のカレンダー' }, { webfonts: false });
  assert.match(ja, /家族のカレンダー/);
  assert.match(ja, /<html lang="ja-JP" dir="ltr"/);
  assert.equal(makeLocale({ locale: 'not a tag' }).tag, 'en');
});

test('locale: the week starts on the locale\'s own day unless week_start says otherwise', () => {
  const hasWeekInfo = (() => {
    try {
      const l = new Intl.Locale('en-US');
      return Boolean((typeof l.getWeekInfo === 'function' ? l.getWeekInfo() : l.weekInfo)?.firstDay);
    } catch {
      return false;
    }
  })();
  if (hasWeekInfo) {
    assert.equal(makeLocale({ locale: 'en-US' }).weekStart, 7);
    assert.equal(makeLocale({ locale: 'en-GB' }).weekStart, 1);
    assert.ok([1, 6, 7].includes(makeLocale({ locale: 'ar-EG' }).weekStart));
  } else {
    assert.equal(makeLocale({ locale: 'en-US' }).weekStart, 1);
  }
  assert.ok([1, 7].includes(makeLocale({ locale: 'pt-PT' }).weekStart));
  for (const [ws, n] of [['monday', 1], ['sunday', 7], ['saturday', 6]]) {
    const loc = makeLocale({ locale: 'en-US', weekStart: ws });
    assert.equal(loc.weekStart, n);
    assert.equal(loc.weekOrder[0], n);
    assert.equal(loc.weekOrder.length, 7);
  }
  // The wall grid follows the week start: January 2027 begins on a Friday.
  const sun = renderCalendar({ ...small('wall'), locale: 'en-GB', week_start: 'sunday' }, { webfonts: false });
  const mon = renderCalendar({ ...small('wall'), locale: 'en-GB', week_start: 'monday' }, { webfonts: false });
  const firstDow = (html) => /<span class="dow[^"]*">([^<]+)<\/span>/.exec(html)[1];
  assert.equal(firstDow(sun), 'Sun');
  assert.equal(firstDow(mon), 'Mon');
});

test('numbering: Arabic-Indic digits when asked', () => {
  const doc = { ...small('wall'), locale: 'ar-EG', numbering: 'arab' };
  assert.deepEqual(validate(doc).errors, []);
  const html = renderCalendar(doc, { webfonts: false });
  assert.match(html, /<span class="dn">١٥<\/span>/);
  assert.match(html, /٢٠٢٧/);
});

test('right-to-left and non-Latin text', () => {
  assert.equal(textDir('مرحبا'), 'rtl');
  assert.equal(textDir('שלום'), 'rtl');
  assert.equal(textDir('123 hello'), 'ltr');
  assert.equal(textDir('123'), 'auto');
  for (const tag of ['ar', 'ar-EG', 'he-IL', 'fa-IR', 'ur']) assert.equal(langDir(tag), 'rtl', tag);
  for (const tag of ['pt-BR', 'ja', 'en']) assert.equal(langDir(tag), 'ltr', tag);
  const arBase = { title: 'تقويم العائلة', locale: 'ar-EG', events: [{ date: '2027-01-14', label: 'عيد ميلاد سارة', kind: 'birthday' }] };
  const ar = { ...arBase, ...SMALL.wall };
  assert.deepEqual(validate(ar).errors, []);
  for (const layout of LAYOUT_IDS) {
    const html = renderCalendar({ ...arBase, ...SMALL[layout], layout }, { webfonts: false });
    assert.match(html, /<html lang="ar-EG" dir="rtl"/, layout);
    assert.match(html, /class="sheet [^"]* rtl/, layout);
  }
  assert.match(renderCalendar({ ...ar, layout: 'wall' }, { webfonts: false }), /dir="auto">عيد ميلاد سارة</);
  assert.match(renderCalendar({ ...ar, layout: 'wall' }, { webfonts: false }), /يناير/);
  assert.match(renderCalendar({ ...small('wall'), locale: 'he-IL', title: 'לוח שנה' }, { webfonts: false }), /<html lang="he-IL" dir="rtl"/);
  // Arabic text loads an Arabic web font; Latin text does not.
  assert.match(renderCalendar(ar), /Noto\+(Kufi|Naskh)\+Arabic/);
  assert.doesNotMatch(renderCalendar(small('wall')), /family=Noto\+\w+\+Arabic/);
});

test('no bundled holiday data: holidays come only from the document', () => {
  for (const locale of ['en-US', 'pt-PT', 'ar-EG', 'ja-JP']) {
    const html = body(renderCalendar({ title: 'T', year: 2027, locale }, { webfonts: false }));
    assert.doesNotMatch(html, /class="[^"]*\bhol\b/, locale);
    assert.doesNotMatch(html, /k-holiday/, locale);
  }
  const html = body(renderCalendar({ title: 'T', year: 2027, events: [{ date: '2027-04-25', label: 'Liberty Day', kind: 'holiday' }] }, { webfonts: false }));
  assert.match(html, /k-holiday/);
  assert.match(html, /Liberty Day/);
});

test('events: spans, birthdays and labels land on their days', () => {
  const doc = {
    ...small('wall'),
    locale: 'en-GB',
    events: [
      { date: '2027-02-10', end: '2027-02-12', label: 'Ski trip' },
      { date: '1990-01-20', label: 'Ana', kind: 'birthday', yearly: true },
    ],
  };
  const model = buildModel(doc);
  assert.equal(model.events.length, 2);
  const html = renderCalendar(doc, { webfonts: false });
  assert.match(html, /<div class="day [^"]*\brng\b[^"]*\brs\b[^"]*"><div class="dh"><span class="dn">10<\/span>/);
  assert.match(html, /<div class="day [^"]*\bbd\b[^"]*"><div class="dh"><span class="dn">20<\/span>/);
  assert.match(html, /<li class="ev k-birthday" dir="auto">Ana<\/li>/);
});

test('labels override the planner words', () => {
  const html = renderCalendar(small('daily', { labels: { schedule: 'Timetable', todo: 'Tasks' } }), { webfonts: false });
  assert.match(html, /Timetable/);
  assert.match(html, /Tasks/);
  assert.match(renderCalendar(small('daily', { locale: 'de' }), { webfonts: false }), /Notizen/);
});

test('habits: one row per habit, one column per day', () => {
  const html = renderCalendar(small('habits', { habits: ['Read 20 pages', 'Walk'] }), { webfonts: false });
  assert.match(html, /Read 20 pages/);
  assert.match(html, /--days:28;--rows:2/); // February 2027
  assert.match(renderCalendar(small('habits'), { webfonts: false }), /--rows:10/);
});

test('preview: three themes by default, or the ones named', () => {
  for (const layout of LAYOUT_IDS) {
    const doc = small(layout);
    const picks = previewThemes(doc);
    assert.equal(picks.length, Math.min(3, THEME_IDS.length), layout);
    for (const id of picks) assert.ok(THEME_IDS.includes(id), `${layout}: ${id}`);
    const html = renderPreview(doc, { webfonts: false });
    assert.equal((html.match(/<figure class="preview">/g) || []).length, picks.length, layout);
    for (const id of picks) assert.match(html, new RegExp(`${id} <span>· ${esc(THEMES[id].label)}`));
  }
  assert.equal(previewThemes({ ...small('wall'), theme: 'journal' })[0], 'journal');
  assert.equal((renderPreview(small('wall'), { themes: [THEME_IDS[0]], webfonts: false }).match(/<figure/g) || []).length, 1);
  // A wall preview shows the cover and the first month.
  assert.equal(sheets(renderPreview(small('wall'), { themes: [THEME_IDS[0]], webfonts: false })), 2);
});

test('every theme has an id, label, mood, fonts, art and scoped CSS', () => {
  assert.equal(THEME_IDS.length, 5);
  for (const [id, t] of Object.entries(THEMES)) {
    assert.equal(t.id, id);
    for (const k of ['label', 'mood', 'css']) assert.equal(typeof t[k], 'string', `${id}.${k}`);
    assert.ok(Array.isArray(t.fonts) && t.fonts.length, `${id}.fonts`);
    const css = t.css.replace(/\/\*[\s\S]*?\*\//g, '');
    for (const block of css.split('}').map((r) => r.trim()).filter(Boolean)) {
      const selectors = block.split('{')[0];
      if (/^@/.test(selectors) || !selectors.trim()) continue;
      for (const sel of selectors.split(',')) assert.match(sel.trim(), new RegExp(`^\\.theme-${id}\\b`), `${id}: scope every rule to .theme-${id}: ${sel.trim().slice(0, 60)}`);
    }
    if (t.art) {
      const model = buildModel({ ...base, layout: 'wall' });
      for (const kind of ['cover', 'month', 'band']) {
        const out = t.art({ kind, index: 0, y: 2027, m: 3, w: 210, h: 120, uid: `${id}t`, rtl: false, model });
        assert.equal(typeof out, 'string', `${id}.art(${kind})`);
      }
    }
  }
});

test('art boxes: the SVG art is drawn for the exact box the page gives it', () => {
  const num = (s) => Number.parseFloat(s);
  for (const id of THEME_IDS) {
    for (const paper of PAPER_IDS) {
      const html = renderCalendar(small('wall'), { theme: id, paper, webfonts: false });
      const { w } = PAPERS[paper];
      const parts = html.split('<section class="sheet ').slice(1);
      for (const [i, sheet] of parts.entries()) {
        const style = /style="([^"]+)"/.exec(sheet)[1];
        const coverH = num(/--cover-h:([\d.]+)mm/.exec(style)[1]);
        const artH = num(/--art-h:([\d.]+)mm/.exec(style)[1]);
        const cls = i === 0 ? 'cover-art' : 'art';
        const m = new RegExp(`<div class="${cls}[^"]*"[^>]*><svg[^>]*viewBox="0 0 ([\\d.]+) ([\\d.]+)"`).exec(sheet);
        if (!m) continue; // the theme drew no art for this box
        assert.ok(Math.abs(num(m[1]) - w) < 0.02, `${id}/${paper} sheet ${i}: art width ${m[1]} != page ${w}`);
        assert.ok(Math.abs(num(m[2]) - (i === 0 ? coverH : artH)) < 0.02, `${id}/${paper} sheet ${i}: art height ${m[2]}`);
      }
    }
  }
});

test('image URLs: only http(s), relative paths and raster data URIs', () => {
  for (const ok of ['https://example.org/a.jpg', 'photos/jan.jpg', 'data:image/png;base64,iVBORw0KGgo=']) assert.ok(isSafeUrl(ok), ok);
  for (const bad of ['javascript:alert(1)', 'JAVASCRIPT:alert(1)', 'vbscript:x', 'file:///x', 'data:text/html;base64,PHNjcmlwdD4=', 'data:image/svg+xml;base64,PHN2Zz4=', '//x.org/a.png', 'a"b.jpg', '']) {
    assert.equal(isSafeUrl(bad), false, bad);
  }
  const html = renderCalendar({ ...small('wall'), cover: { image: 'photos/cover.jpg', alt: 'Our lemon tree' }, images: { '2027-02': 'photos/feb.jpg' } }, { webfonts: false });
  assert.match(html, /<img src="photos\/cover.jpg" alt="Our lemon tree">/);
  assert.match(html, /<img src="photos\/feb.jpg" alt="">/);
});
