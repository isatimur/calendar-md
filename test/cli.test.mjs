// CLI tests: run the real entry point as a user would and check exit codes and files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../skills/calendar-md/scripts/calendar-md.mjs';
import { THEME_IDS } from '../skills/calendar-md/scripts/themes/index.mjs';
import { LAYOUT_IDS } from '../skills/calendar-md/scripts/lib/model.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(root, 'cli', 'calendar-md.mjs');
const ENGINE = path.join(root, 'skills', 'calendar-md', 'scripts', 'calendar-md.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'calendar-md-cli-'));
const run = (args, bin = CLI) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8', cwd: tmp });
const write = (name, value) => {
  const p = path.join(tmp, name);
  fs.writeFileSync(p, typeof value === 'string' ? value : JSON.stringify(value));
  return p;
};
const example = write('family.json', {
  title: 'Family wall',
  year: 2027,
  locale: 'en-GB',
  events: [{ date: '2027-05-01', label: 'Garden party' }],
});

test('help and version', () => {
  const r = run(['help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage:/);
  for (const id of [...THEME_IDS, ...LAYOUT_IDS]) assert.match(r.stdout, new RegExp(id));
  assert.equal(run([]).status, 0);
  assert.equal(run(['--version']).stdout.trim(), VERSION);
  assert.equal(run(['-v']).stdout.trim(), VERSION);
});

test('the wrapper and the engine inside the skill give the same result', () => {
  assert.equal(run(['themes'], ENGINE).stdout, run(['themes']).stdout);
  const list = JSON.parse(run(['themes', '--json']).stdout);
  assert.deepEqual(list.themes.map((t) => t.id), THEME_IDS);
  assert.ok(list.themes.every((t) => t.label && t.mood));
  assert.deepEqual(list.layouts.map((l) => l.id), LAYOUT_IDS);
});

test('validate: ok exits 0; a bad file exits 1 and lists every problem', () => {
  const ok = run(['validate', example]);
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /is valid \(wall, 13 pages\)/);
  const bad = run(['validate', write('bad.json', { title: '', year: 2027, theme: 'neon', extra: 1 })]);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /3 problems/);
  assert.match(bad.stderr, /unknown field "extra"/);
  const broken = run(['validate', write('broken.json', '{ "title": ')]);
  assert.equal(broken.status, 1);
  assert.match(broken.stderr, /not valid JSON/);
  const missing = run(['validate', 'missing.json']);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /no such file/);
  const bom = run(['validate', write('bom.json', String.fromCharCode(0xfeff) + '{"title":"T","year":2027}')]);
  assert.equal(bom.status, 0, bom.stderr);
  const warn = run(['validate', write('warn.json', { title: 'T', year: 2027, events: [{ date: '2030-01-01', label: 'Far' }] })]);
  assert.equal(warn.status, 0);
  assert.match(warn.stderr, /warning: 1 event falls outside/);
});

test('render writes the HTML file; theme, paper and layout flags apply', () => {
  const out = path.join(tmp, 'out', 'calendar.html');
  const theme = THEME_IDS[THEME_IDS.length - 1];
  const r = run(['render', example, '--theme', theme, '--paper', 'letter', '--layout', 'year', '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`year, 1 page, theme ${theme}, paper US Letter`));
  const html = fs.readFileSync(out, 'utf8');
  assert.match(html, new RegExp(`class="sheet theme-${theme} layout-year`));
  assert.match(html, /@page\{size:279.4mm 215.9mm/);
  const a5 = run(['render', example, '--paper=a5', '--layout=habits', '--out', path.join(tmp, 'h.html')]);
  assert.equal(a5.status, 0, a5.stderr);
  assert.match(a5.stdout, /habits, 12 pages/);
});

test('render defaults the output next to the input file', () => {
  const input = write('plan.json', { title: 'T', start: '2027-03-01', layout: 'daily' });
  const r = run(['render', input]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /daily, 7 pages/);
  assert.ok(fs.existsSync(path.join(tmp, 'plan.html')));
  assert.ok(fs.existsSync(input), 'keeps the input');
});

test('preview renders three themes by default, or the chosen ones', () => {
  const out = path.join(tmp, 'prev.html');
  const r = run(['preview', example, '--out', out]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /3 theme previews/);
  assert.equal((fs.readFileSync(out, 'utf8').match(/<figure/g) || []).length, 3);
  const two = run(['preview', example, '--themes', THEME_IDS.slice(0, 2).join(','), '--out', out]);
  assert.equal(two.status, 0, two.stderr);
  assert.equal((fs.readFileSync(out, 'utf8').match(/<figure/g) || []).length, 2);
  assert.ok(fs.existsSync(path.join(tmp, 'family.json')));
  assert.equal(run(['preview', example]).status, 0);
  assert.ok(fs.existsSync(path.join(tmp, 'family-previews.html')));
});

test('usage errors exit 2 and print the help', () => {
  const r = run(['bogus']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Unknown command "bogus"/);
  assert.match(r.stderr, /Usage:/);
  assert.equal(run(['render']).status, 2);
  assert.match(run(['render', example, '--theme', 'neon']).stderr, /--theme needs one of/);
  assert.equal(run(['render', example, '--theme', 'neon']).status, 2);
  assert.equal(run(['render', example, '--paper']).status, 2);
  assert.equal(run(['render', example, '--layout', 'month']).status, 2);
  assert.equal(run(['preview', example, '--themes', 'neon']).status, 2);
  assert.equal(run(['pdf']).status, 2);
});

test('invalid input exits 1 for render too', () => {
  const r = run(['render', write('range.json', { title: 'T', layout: 'year', start: '2027-01', end: '2028-12' })]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /at most 12 months/);
});

test('pdf of a missing file exits 1 with a clear message', () => {
  const r = run(['pdf', 'nope.html']);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no such file/);
});
