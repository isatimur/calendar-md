# The quality bar

This repository started from **skill-repo-template**. Every box below must be ticked before the first release, and again before each release that changes the output. Tick a box only with evidence: a command and its output, or a screenshot you looked at.

## 0. Start

If the placeholders are still in place, rename them first. The script edits every file, renames the folders, and deletes itself:

```bash
node scripts/new-skill.mjs --name your-name-md --title "Your title" --tagline "One sentence that ends with a full stop."
npm test && npm run check
```

Then replace the demo (a note card) with your document. The demo lives in:

- `skills/<name>/scripts/`: the engine (`<name>.mjs`, `lib/`, `themes/`)
- `skills/<name>/SKILL.md` and `skills/<name>/references/`
- `schema/<name>.schema.json` and its copy `skills/<name>/schema.json`
- `examples/`, the tests in `test/`, and the copy on `site/index.html`

Keep the shape: engine inside the skill, thin wrapper in `cli/`, no top-level `bin/` or `themes/`.

## 1. Output

- [ ] Every image on the site and in the README is **real rendered output** from the engine (`npm run site`). Nothing is mocked up by hand.
- [ ] Examples are **fictional**: no real companies, venues or people. No invented stats, testimonials, user counts or GitHub stars anywhere.
- [ ] **All user text is escaped.** `test/xss.test.mjs` covers every field in every theme, plus a seeded property test.
- [ ] **Right-to-left and non-Latin text** work: Arabic or Hebrew sets `dir="rtl"`, and CJK, Cyrillic and accented names render. A test proves it.
- [ ] **Print fits the page.** `npm run print-check` passes: every example × theme × paper (A4 and US Letter at least) prints to the expected page count at a readable size.
- [ ] **Five themes** with distinct typographic identity: each has its own type pairing and layout, not just a new colour. No defaults: no Inter + purple gradient, no cream + terracotta.
- [ ] The CLI exits 0 on success, 1 on bad input, 2 on usage errors, and every error says how to fix it.

## 2. Site

- [ ] `npm run shots` passes at **1440, 768 and 390 px** with **no horizontal scroll**, and the 404 page too. Look at every screenshot.
- [ ] **Visible focus** on every link and button (`:focus-visible`), and a skip link.
- [ ] **Alt text** on every image that says what the image shows. Decorative images use `alt=""`.
- [ ] `og.png` (1280×640) is checked **by eye**: the text is readable, nothing is cut off, it shows real output. Rebuild with `npm run og`.
- [ ] Favicons and `.claude-plugin/icon.png` (512 px) show the new mark, not the template's.
- [ ] `npm run check` passes: every local link, asset, `og:image`, sitemap and robots URL exists.

## 3. Install paths

Test each path with a **temporary HOME**, so nothing from your own setup leaks in:

```bash
export HOME="$(mktemp -d)"
npx -y skills add isatimur/calendar-md -g -y --agent claude-code
ls "$HOME/.claude/skills/calendar-md"          # SKILL.md, references/, scripts/, schema.json only
claude plugin marketplace add isatimur/calendar-md
claude plugin install calendar-md@calendar-md
claude plugin validate .                     # run in the repo
npm pack --dry-run                           # runtime files only
```

- [ ] `npx skills add` copies **only the skill folder**, and the engine runs from there: `node "$HOME/.claude/skills/calendar-md/scripts/calendar-md.mjs" help`.
- [ ] `claude plugin marketplace add` and `claude plugin install` succeed.
- [ ] `claude plugin validate .` passes.
- [ ] `npm pack --dry-run` lists only `cli/`, `schema/`, `skills/`, README, CHANGELOG, LICENSE and package.json.

## 4. Git

- [ ] **One commit per pull request**: squash before merge.
- [ ] **No AI attribution** in commits or pull requests: no `Co-Authored-By` lines for tools.
- [ ] Versions agree in `package.json`, `.claude-plugin/plugin.json`, the SKILL.md front matter, `VERSION` in the engine and `CHANGELOG.md`. `npm run check` enforces it.

## 5. Publish

```bash
gh repo create isatimur/calendar-md --public --template isatimur/skill-repo-template --clone
# ...build the skill, pass every box above...
gh api -X POST repos/isatimur/calendar-md/pages -f build_type=workflow   # Pages from Actions
git push origin main                                                   # ci.yml and pages.yml run
gh repo edit isatimur/calendar-md --homepage https://isatimur.github.io/calendar-md/ --add-topic agent-skill --add-topic claude-code
git tag v0.1.0 && git push origin v0.1.0                               # release.yml runs
```

- [ ] CI is green on Node 20, 22 and 24.
- [ ] The Pages smoke job is green: the live URL answers 200 and names the project, `og.png` answers 200, a missing page answers 404.
- [ ] `release.yml` created the GitHub release from the CHANGELOG section. It publishes to npm only when the `NPM_TOKEN` secret is set; otherwise it skips with a notice.
- [ ] The repository description, homepage and topics are set, and the social preview image is `site/og.png`.
