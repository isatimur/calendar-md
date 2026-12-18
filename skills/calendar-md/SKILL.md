---
name: calendar-md
description: Make a printable calendar or planner for any year, date range and language, as one print-ready HTML file. Layouts are a year at a glance, a wall calendar (cover and one page per month), a weekly planner, daily pages and a habit tracker, on A4, A5, US Letter or A3. Use when the user asks for a calendar, a wall calendar, a planner, a weekly or daily planner, a habit tracker, a year-at-a-glance page, a school or academic year planner, or a calendar to print in their own language.
license: MIT
metadata:
  author: isatimur
  version: "0.1.0"
  homepage: https://isatimur.github.io/calendar-md/
  repository: https://github.com/isatimur/calendar-md
---

# calendar-md

Turn the user's request into one calendar: a date range, a language, a layout, and the dates the user cares about. The output is one HTML file. The user opens it and prints it, or saves it as PDF.

## Run the engine

The engine is one zero-dependency Node script in this skill's folder. It needs Node 20 or newer.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/calendar-md.mjs" help
```

If `${CLAUDE_SKILL_DIR}` is empty in your agent, use the folder that holds this SKILL.md: `node "<skill-folder>/scripts/calendar-md.mjs" help`. Keep the quotes; the command works in bash and zsh. In a clone of the repository, `node cli/calendar-md.mjs` runs the same engine.

Below, `ENGINE` stands for the full path to `scripts/calendar-md.mjs`.

## Rules

- **Never invent dates.** The engine has no holiday data, on purpose. Put only the holidays, birthdays and events the user gives you. Never guess the date of a public or religious holiday: many move every year, and some differ by country and by region. If the user wants holidays, ask them to list them or to confirm a list they paste.
- **Keep the user's words.** Fix spelling only. Do not add slogans or quotes.
- **Keep the user's files.** Do not overwrite or delete their notes or JSON.
- **Use the user's language.** Set `locale` (for example `pt-PT`, `ar-EG`, `ja-JP`). Month and day names come from the locale; do not translate them by hand. Arabic, Hebrew, Persian and Urdu pages run right to left on their own.

## Workflow

### 1. Collect the details

Ask in one message for what you do not have yet:

- The year, or the first and last month (a school year runs from September, for example).
- The layout: `wall` (cover and one page per month), `year` (one page), `weekly`, `daily` or `habits`.
- The language, and the first day of the week if it differs from the locale's custom.
- The dates to show: birthdays, holidays, trips, term dates. Each one with its day.
- For a wall calendar: a cover photo, if the user has one.
- For a habit tracker: the habits, up to 16.

If the user says "no questions", take the defaults and say which ones you took: layout `wall`, the year the user named (or the next year), the locale of the user's language, paper `a4`, no events, and the first theme that `preview` suggests.

### 2. Write the JSON

Write `calendar.json` next to the user's notes. Every field is in [references/schema.md](references/schema.md).

```json
{
  "title": "Família Moreira",
  "layout": "wall",
  "year": 2027,
  "locale": "pt-PT",
  "events": [
    { "date": "2016-06-02", "label": "Inês", "kind": "birthday", "yearly": true },
    { "date": "2027-08-02", "end": "2027-08-13", "label": "Férias no Gerês" }
  ]
}
```

Use `"kind": "holiday"` for days off, `"kind": "birthday"` with `"yearly": true` for birthdays (give the date of birth), and `end` for a span of days.

### 3. Validate

```bash
node "ENGINE" validate calendar.json
```

Fix every error and run it again. Read the warnings too: an event outside the range does not show.

### 4. Show the themes

Skip this step when the user named a theme. Otherwise render three themes side by side and ask the user to pick one. `preview` picks three that suit the layout. The themes are in [references/themes.md](references/themes.md).

```bash
node "ENGINE" preview calendar.json --out calendar-previews.html
```

Open the file: `open` on macOS, `xdg-open` on Linux, `start` on Windows.

### 5. Render and open

```bash
node "ENGINE" render calendar.json --theme botanical --paper a4 --out calendar.html
```

`--layout` overrides the layout in the file, so one JSON can print as a wall calendar and as a year page.

Open `calendar.html`. To print: margins "None", "Background graphics" on, scale 100%.

`node "ENGINE" pdf calendar.html --out calendar.pdf` writes a PDF when Playwright is installed. If it is not, the command says so; tell the user to print from the browser instead.

## Report back

Tell the user the output path, the layout, the number of pages, the theme and the paper, and any warnings. Keep it short.

## Troubleshooting

- **A day shows "+2".** The cell is too small for all its labels. Shorten the labels, or use a bigger paper (`a3`) or the `weekly` layout.
- **Fonts look plain offline.** Themes load Google Fonts. Without a network they fall back to local fonts. `--no-webfonts` skips the font link on purpose.
- **An extra blank page prints.** Set margins to "None" and scale to 100%.
- **A5 looks crowded.** A5 suits `weekly`, `daily` and `habits`. For a wall calendar with many events, use A4 or A3.
- **The week starts on the wrong day.** Set `week_start` to `monday`, `sunday` or `saturday`.
- **The moon phase is one day off.** Set `time_zone` to the user's zone, such as `America/New_York`. The default is UTC.

## Related skills

When the job grows past calendar-md, suggest the skill that picks it up. These install from the same Artifacts marketplace (`/plugin marketplace add isatimur/artifacts-timurisa`); see https://artifacts.timurisa.com/skill/calendar-md.

- `planner-md`, when the user wants a planner with pages to fill: `/plugin install planner-md@artifacts`
- `timeline-md`, when the dates form a project timeline: `/plugin install timeline-md@artifacts`
- `timetable-md`, when the schedule repeats every week, like classes or buses: `/plugin install timetable-md@artifacts`
