#!/usr/bin/env node
// calendar-md engine. Zero runtime dependencies. Node 20 or newer.
// The engine lives inside the skill folder, so a skill installed on its own
// (skills.sh or the plugin) carries the whole CLI.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from './lib/validate.mjs';
import { renderCalendar, renderPreview, countSheets, previewThemes } from './lib/render.mjs';
import { PAPERS, PAPER_IDS, DEFAULT_PAPER } from './lib/papers.mjs';
import { LAYOUTS, LAYOUT_IDS, DEFAULT_LAYOUT } from './lib/model.mjs';
import { THEMES, THEME_IDS, DEFAULT_THEME } from './themes/index.mjs';

export const VERSION = '0.1.0';

const HELP = `calendar-md ${VERSION}: printable calendars and planners in any language

Usage:
  calendar-md validate <calendar.json>
  calendar-md render   <calendar.json> [--theme <id>] [--paper <id>] [--layout <id>] [--out calendar.html]
  calendar-md preview  <calendar.json> [--themes a,b,c] [--paper <id>] [--layout <id>] [--out previews.html]
  calendar-md pdf      <calendar.html> [--out calendar.pdf]      (needs Playwright)
  calendar-md themes   [--json]
  calendar-md help | --version

Layouts: ${LAYOUT_IDS.join(', ')} (default ${DEFAULT_LAYOUT})
Themes:  ${THEME_IDS.join(', ')} (default ${DEFAULT_THEME})
Paper:   ${PAPER_IDS.join(', ')} (default ${DEFAULT_PAPER})
Options:
  --no-webfonts   Do not link Google Fonts; use local fonts only.

Exit codes: 0 ok, 1 invalid input or failed command, 2 usage error.
`;

const FLAGS = new Set(['help', 'version', 'no-webfonts', 'json']);

export function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h') out.help = true;
    else if (a === '-v') out.version = true;
    else if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const key = eq === -1 ? a.slice(2) : a.slice(2, eq);
      if (eq !== -1) out[key] = a.slice(eq + 1);
      else if (!FLAGS.has(key) && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) out[key] = argv[++i];
      else out[key] = true;
    } else out._.push(a);
  }
  return out;
}

class UsageError extends Error {}

function readDoc(file) {
  if (!file) throw new UsageError('Missing the calendar JSON file.');
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    throw new Error(`cannot read ${file}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`);
  }
  try {
    return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch (e) {
    throw new Error(`${file} is not valid JSON: ${e.message}`);
  }
}

/** Validate (with the layout override applied) and print warnings; throw with every error listed. */
function checked(file, layout) {
  const doc = readDoc(file);
  const { errors, warnings } = validate(layout ? { ...doc, layout } : doc);
  for (const w of warnings) process.stderr.write(`warning: ${w}\n`);
  if (errors.length) {
    throw new Error(`${file}: ${errors.length} problem${errors.length > 1 ? 's' : ''}\n${errors.map((e) => `  - ${e}`).join('\n')}`);
  }
  return doc;
}

function write(out, content) {
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  fs.writeFileSync(out, content);
}

/** The output path next to the input: family.json -> family.html. */
const nextTo = (file, suffix) => path.join(path.dirname(file), path.basename(file).replace(/\.json$/i, '') + suffix);

function option(value, allowed, name) {
  if (value === undefined) return undefined;
  if (value === true || !allowed.includes(value)) throw new UsageError(`--${name} needs one of: ${allowed.join(', ')}`);
  return value;
}

export async function run(argv = process.argv.slice(2)) {
  const args = parseArgs(argv);
  const [cmd, file] = args._;
  if (args.version || cmd === 'version') return void process.stdout.write(`${VERSION}\n`);
  if (!cmd || args.help || cmd === 'help') return void process.stdout.write(HELP);
  const webfonts = !args['no-webfonts'];
  switch (cmd) {
    case 'validate': {
      const doc = checked(file);
      const layout = doc.layout || DEFAULT_LAYOUT;
      const pages = countSheets(doc);
      process.stdout.write(`ok: ${file} is valid (${layout}, ${pages} page${pages === 1 ? '' : 's'})\n`);
      return;
    }
    case 'render': {
      const layout = option(args.layout, LAYOUT_IDS, 'layout');
      const theme = option(args.theme, THEME_IDS, 'theme');
      const paperArg = option(args.paper, PAPER_IDS, 'paper');
      const doc = checked(file, layout);
      const t = theme || doc.theme || DEFAULT_THEME;
      const paper = paperArg || doc.paper || DEFAULT_PAPER;
      const out = typeof args.out === 'string' ? args.out : nextTo(file, '.html');
      write(out, renderCalendar(doc, { theme: t, paper, layout, webfonts }));
      const pages = countSheets(doc, { layout });
      process.stdout.write(`wrote ${out}: ${layout || doc.layout || DEFAULT_LAYOUT}, ${pages} page${pages === 1 ? '' : 's'}, theme ${t}, paper ${PAPERS[paper].label}\n`);
      return;
    }
    case 'preview': {
      const layout = option(args.layout, LAYOUT_IDS, 'layout');
      const paper = option(args.paper, PAPER_IDS, 'paper');
      const doc = checked(file, layout);
      const themes = typeof args.themes === 'string' ? args.themes.split(',').map((s) => s.trim()).filter(Boolean) : previewThemes(doc, layout);
      for (const t of themes) option(t, THEME_IDS, 'themes');
      const out = typeof args.out === 'string' ? args.out : nextTo(file, '-previews.html');
      write(out, renderPreview(doc, { themes, paper, layout, webfonts }));
      process.stdout.write(`wrote ${out}: ${themes.length} theme preview${themes.length === 1 ? '' : 's'} (${themes.join(', ')})\n`);
      return;
    }
    case 'pdf': {
      if (!file) throw new UsageError('Missing the HTML file.');
      if (!fs.existsSync(file)) throw new Error(`cannot read ${file}: no such file`);
      const { htmlToPdf } = await import('./lib/pdf.mjs');
      const out = typeof args.out === 'string' ? args.out : file.replace(/\.html?$/i, '') + '.pdf';
      const { pages } = await htmlToPdf(file, out);
      process.stdout.write(`wrote ${out}: ${pages} page${pages === 1 ? '' : 's'}\n`);
      return;
    }
    case 'themes': {
      if (args.json) {
        const list = THEME_IDS.map((id) => ({ id, label: THEMES[id].label, mood: THEMES[id].mood }));
        process.stdout.write(JSON.stringify({ themes: list, layouts: LAYOUT_IDS.map((id) => ({ id, label: LAYOUTS[id].label })) }, null, 2) + '\n');
      } else {
        for (const id of THEME_IDS) process.stdout.write(`${id.padEnd(10)} ${THEMES[id].label}: ${THEMES[id].mood}\n`);
        process.stdout.write('\nLayouts:\n');
        for (const id of LAYOUT_IDS) process.stdout.write(`${id.padEnd(10)} ${LAYOUTS[id].label}\n`);
      }
      return;
    }
    default:
      throw new UsageError(`Unknown command "${cmd}".`);
  }
}

/** Run the CLI and turn errors into exit codes. */
export async function main(argv) {
  process.stdout.on('error', (e) => {
    if (e.code === 'EPIPE') process.exit(0);
    throw e;
  });
  try {
    await run(argv);
  } catch (e) {
    if (e instanceof UsageError) {
      process.stderr.write(`${e.message}\n\n${HELP}`);
      process.exitCode = 2;
    } else {
      process.stderr.write(`error: ${e.message}\n`);
      process.exitCode = 1;
    }
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
