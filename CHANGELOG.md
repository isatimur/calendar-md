# Changelog

All notable changes to this project are listed here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-12-02

First release.

### Added

- Agent skill `calendar-md` for Claude Code, Cursor, Codex and other agents. The skill asks for missing details, writes a JSON file, validates it, shows three theme previews and renders the calendar.
- Zero-dependency Node CLI (Node 20 or newer) with the commands `validate`, `render`, `preview`, `pdf` and `themes`.
- Five layouts: `year` (one page), `wall` (a cover and one page per month), `weekly` (a page or a spread per week), `daily` and `habits`.
- Print-ready HTML for A4, A5, US Letter and A3. Every page fits its sheet, and a day with too many events shows "+n".
- Five themes with their own type and SVG art: `swiss`, `washi`, `botanical`, `bauhaus` and `journal`.
- Any language through Intl: month and day names, digits, the locale's first day of the week. Right-to-left pages for Arabic, Hebrew, Persian and Urdu.
- ISO 8601 week numbers and the four moon phases (Meeus, chapter 49), placed on the local day of a chosen time zone.
- Events, spans, yearly birthdays (29 February shows on 28 February in common years), holidays, month notes, habits, a cover photo and a photo per month. No bundled holiday data.
- All user text is escaped, and image URLs are checked.
- Website on GitHub Pages, built from real engine output.

[Unreleased]: https://github.com/isatimur/calendar-md/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/isatimur/calendar-md/releases/tag/v0.1.0
