# calendar-md

[![CI](https://github.com/isatimur/calendar-md/actions/workflows/ci.yml/badge.svg)](https://github.com/isatimur/calendar-md/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Release](https://img.shields.io/github/v/release/isatimur/calendar-md)](https://github.com/isatimur/calendar-md/releases)
[![Website](https://img.shields.io/badge/site-isatimur.github.io-17181b)](https://isatimur.github.io/calendar-md/)

Ask for a calendar or planner for any year and language, and print it.

![A wall calendar month in the botanical theme: watercolour blossom branches above a Portuguese April grid](site/shots/botanical.jpg)

calendar-md is an agent skill for Claude Code, Cursor, Codex and other coding agents, with a zero-dependency Node CLI. Website: https://isatimur.github.io/calendar-md/

## What it does

- Makes five layouts: a year on one page, a wall calendar (a cover and one page per month), a weekly planner, daily pages and a habit tracker.
- Prints on A4, A5, US Letter or A3. Every page fits its sheet.
- Speaks any language your browser knows. Month and day names come from Intl. Arabic, Hebrew, Persian and Urdu pages run right to left.
- Shows ISO week numbers and the four moon phases.
- Ships five themes, each with its own type and its own art drawn in SVG.
- Puts only your dates on the page. It has no holiday data of its own, so it never prints a wrong holiday.
- Runs on Node 20 or newer with no dependencies. Playwright is optional, for PDF export.

## Install

Claude Code:

```text
/plugin marketplace add isatimur/calendar-md
/plugin install calendar-md@calendar-md
```

Cursor, Codex and other agents ([skills.sh](https://skills.sh)):

```bash
npx skills add isatimur/calendar-md
```

Command line (Node 20 or newer):

```bash
npx github:isatimur/calendar-md render calendar.json --out calendar.html
```

## Ask your agent

> Make a wall calendar for 2027 in Portuguese for our kitchen. Add the kids' birthdays: Inês on 2 June, Tomás on 21 September.

The skill will:

1. Ask for the details it does not have yet.
2. Write a small JSON file.
3. Validate it and fix every problem it finds.
4. Show three themes side by side, so you can pick one.
5. Render the calendar and open it for you to print.

The skill never invents dates. Holidays come from you.

## Themes

| | |
| --- | --- |
| ![Swiss theme: a giant month numeral, black hairlines and one red sun](site/shots/swiss.jpg) **swiss**: heavy grotesk, black hairlines, one red | ![Botanical theme: a soft watercolour plant over the month grid](site/shots/botanical.jpg) **botanical**: watercolour leaves and flowers |

Also `washi` (Japanese minimal), `bauhaus` (red, blue and yellow blocks) and `journal` (a quiet dot-grid planner). See [skills/calendar-md/references/themes.md](skills/calendar-md/references/themes.md).

## Use the CLI

From a clone, run `node cli/calendar-md.mjs <command>`.

```text
calendar-md validate <calendar.json>
calendar-md render   <calendar.json> [--theme <id>] [--paper a4|a5|letter|a3] [--layout <id>] [--out calendar.html]
calendar-md preview  <calendar.json> [--themes a,b,c] [--out previews.html]
calendar-md pdf      <calendar.html> [--out calendar.pdf]    # only when Playwright is installed
calendar-md themes   [--json]
```

| Layout | Pages |
| --- | --- |
| `year` | One page with every month and a list of key dates. |
| `wall` | A cover, then one page per month with art, a grid and notes. |
| `weekly` | One page per week, or two facing pages. |
| `daily` | One page per day: schedule, priorities, to do, notes. |
| `habits` | One tracker page per month: a row per habit, a column per day. |

A small calendar file:

```json
{
  "title": "Família Moreira",
  "layout": "wall",
  "year": 2027,
  "locale": "pt-PT",
  "events": [
    { "date": "2027-04-25", "label": "Dia da Liberdade", "kind": "holiday" },
    { "date": "2016-06-02", "label": "Inês", "kind": "birthday", "yearly": true },
    { "date": "2027-08-02", "end": "2027-08-13", "label": "Férias no Gerês" }
  ]
}
```

Every field is in [skills/calendar-md/references/schema.md](skills/calendar-md/references/schema.md) and [schema/calendar-md.schema.json](schema/calendar-md.schema.json). The examples in [examples/](examples/) are fictional.

## How the dates work

- **Week numbers** follow ISO 8601: a week belongs to the year that holds its Thursday. So 1 January 2027 is in week 53 of 2026.
- **Moon phases** use the method in Jean Meeus, *Astronomical Algorithms* (2nd edition), chapter 49. The times fall within a few minutes of published tables. Set `time_zone` so each phase lands on your local day.
- **Holidays** are not built in. They differ by country and region, and many move every year. Add them as events with `"kind": "holiday"`.

## Develop

```bash
npm test             # dates, moon, engine, XSS, CLI and repo tests (node --test, no dependencies)
npm run check        # manifests, versions, layout, site links, npm pack contents
npm run print-check  # every example x theme x paper prints to the right page count (needs Playwright)
npm run site         # rebuild site/examples, site/shots and the sitemap (needs Playwright)
npm run og           # rebuild og.png, the favicons and the plugin icon (needs Playwright)
npm run shots        # screenshot the site at 1440, 768 and 390 px (needs Playwright)
```

Set `PLAYWRIGHT_PATH` if Playwright is installed where Node cannot find it. See [CONTRIBUTING.md](CONTRIBUTING.md).

## More agent skills

[presentation-md](https://github.com/isatimur/presentation-md) (slide decks), [menu-md](https://github.com/isatimur/menu-md) (menus), [invoice-md](https://github.com/isatimur/invoice-md) (invoices) and [certificate-md](https://github.com/isatimur/certificate-md) (certificates).

## License

MIT. See [LICENSE](LICENSE). Report security problems in private, as [SECURITY.md](SECURITY.md) explains.
