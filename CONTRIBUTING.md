# Contributing

Thanks for helping. Bug reports, theme ideas and small fixes are all welcome.
For a big change, open an issue first so we can agree on the plan.

## Set up

You need Node 20 or newer. There is nothing to install.

```bash
git clone https://github.com/isatimur/calendar-md.git
cd calendar-md
npm test
```

The engine has no runtime dependencies. Keep it that way.

## Where things live

- `skills/calendar-md/`: the skill. `SKILL.md`, `references/`, `schema.json` and the engine in `scripts/`. This folder is all that `npx skills add` copies, so the engine must work from here alone.
- `skills/calendar-md/scripts/lib/`: the engine. `dates.mjs` (day numbers, ISO weeks), `moon.mjs` (moon phases), `locale.mjs` (Intl names), `model.mjs` (ranges, events, layouts), `layouts.mjs` (the page markup), `render.mjs` (the HTML file), `validate.mjs`.
- `skills/calendar-md/scripts/themes/`: one file per theme, plus `svg.mjs` with helpers for theme art.
- `cli/calendar-md.mjs`: a thin wrapper for `npx calendar-md`. Do not add a top-level `bin/` or `themes/` folder; they break plugin install.
- `schema/calendar-md.schema.json`: the public schema. `skills/calendar-md/schema.json` is a copy, and a test keeps them equal.
- `scripts/`: repo tools (site, shots, og image, print check, repo check). They are not shipped to npm.

## Run the checks

```bash
npm test             # unit tests
npm run check        # manifests, versions, layout, site links, npm pack contents
npm run print-check  # every example x theme x paper prints to the right page count
npm run shots        # site screenshots at 1440, 768 and 390 px
```

`print-check`, `site`, `og` and `shots` need Playwright. The scripts look for it in this order:
the `PLAYWRIGHT_PATH` environment variable, a local `playwright` install, then the global install of your Node.

```bash
npm install --no-save playwright && npx playwright install chromium
```

## Add a theme

1. Copy a theme in `skills/calendar-md/scripts/themes/` to `<id>.mjs`.
2. Set `id`, `label`, `mood` and `fonts`, and write the CSS. Scope every rule to `.theme-<id>`.
3. Write `art()` for the `cover`, `month` and `band` boxes. Draw into the exact width and height you get. Never put user text in the art.
4. Register it in `themes/index.mjs`.
5. Add the id to the `theme` enum in `schema/calendar-md.schema.json`, then copy that file to `skills/calendar-md/schema.json`.
6. Add a row to `skills/calendar-md/references/themes.md`.
7. Run `npm test`, `npm run print-check` and `npm run site`. Look at every shot, in a right-to-left language too.

The tests render every theme, so a new theme gets the XSS, moon and art-size checks for free.

## Add a layout

1. Add it to `LAYOUTS` in `lib/model.mjs` with its orientation, unit and largest range, and count its pages in `sheetCount`.
2. Write its pages in `lib/layouts.mjs` and its base CSS in `lib/render.mjs`. Escape every user string with `esc()`.
3. Add it to the `layout` enum in both schema files, and to the tables in `references/schema.md` and the README.
4. Add an example and run every check above.

## Dates and holidays

- Keep date math on whole day numbers (`lib/dates.mjs`). Do not use local clocks.
- Do not add holiday data. Holidays come from the user.
- Back a change to week numbers or moon phases with a test against a published date.

## Pull requests

- Keep each pull request to one change, squashed to one commit.
- Add or update a test for any change to the engine.
- Write docs in short, plain sentences.
- Add a line to `CHANGELOG.md` under **Unreleased**.
