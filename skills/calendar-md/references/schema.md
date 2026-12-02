# Calendar JSON

One calendar is one JSON object. The JSON Schema is in [../schema.json](../schema.json). Any field not listed here is an error.

## The page

| Field | Required | Type | What it holds |
| --- | --- | --- | --- |
| `title` | yes | text, 80 characters | The name on the cover and on each page. |
| `subtitle` | no | text, 120 characters | A short line under the title. |
| `layout` | no | `year`, `wall`, `weekly`, `daily`, `habits` | Default `wall`. See the table below. |
| `theme` | no | `swiss`, `washi`, `botanical`, `bauhaus`, `journal` | Default `swiss`. See [themes.md](themes.md). |
| `paper` | no | `a4`, `a5`, `letter`, `a3` | Default `a4`. |
| `orientation` | no | `portrait`, `landscape` | Default: landscape for `year` and `habits`, portrait for the rest. |

## The dates

| Field | Type | What it holds |
| --- | --- | --- |
| `year` | whole number, 1900 to 2200 | A full calendar year. Use `year` or `start`, not both. |
| `start` | `YYYY-MM-DD` or `YYYY-MM` | The first day or month. Use it for a school year or a term. |
| `end` | `YYYY-MM-DD` or `YYYY-MM` | The last day or month. Without `end`, the range is 12 months (7 days for `daily`). |
| `locale` | language tag | Default `en`. Month and day names come from the browser's Intl data. `ar`, `he`, `fa` and `ur` set the page right to left. |
| `numbering` | text | Digits, such as `arab` (٠١٢), `arabext`, `deva`, `thai` or `hanidec`. Default: the locale's own. |
| `week_start` | `monday`, `sunday`, `saturday` | Default: the locale's own first day. |
| `week_numbers` | true or false | Default true. ISO 8601 week numbers. |
| `moon` | true or false | Default true. New moon, first quarter, full moon and last quarter. |
| `time_zone` | IANA zone | Default `UTC`. The moon phase falls on the day it happens in this zone, such as `Europe/Lisbon`. |

Each layout has a largest range:

| Layout | Pages | Largest range |
| --- | --- | --- |
| `year` | one page, all months | 12 months |
| `wall` | a cover, then one page per month | 24 months |
| `weekly` | one page per week (`weekly_style: "spread"`: two) | 106 weeks |
| `daily` | one page per day | 400 days |
| `habits` | one tracker page per month | 24 months |

## Events

`events` is a list of up to 500 dates from the user. **The engine has no holiday data.** Every holiday on the page comes from this list.

| Field | Required | Type | What it holds |
| --- | --- | --- | --- |
| `date` | yes | `YYYY-MM-DD` | The day. For a yearly birthday, the date of birth. |
| `label` | yes | text, 60 characters | What happens. |
| `kind` | no | `event`, `holiday`, `birthday` | Default `event`. Holidays print in the accent colour; birthdays get a small ring. |
| `end` | no | `YYYY-MM-DD` | The last day of a span, such as a school break. |
| `yearly` | no | true or false | Repeat every year of the range. A 29 February date shows on 28 February in other years. |

When a day cell has too many labels, the page shows the first ones and "+2" for the rest.

## Other fields

| Field | Type | What it holds |
| --- | --- | --- |
| `habits` | list of up to 16 texts, 40 characters each | Rows of the `habits` layout. Empty: ten blank rows. |
| `month_notes` | object, `"YYYY-MM": "text"`, 300 characters | A note on a month page. |
| `cover` | `{ "image": "...", "alt": "..." }` | A cover photo for the `wall` layout. Without it, the theme draws its own art. |
| `images` | object, `"YYYY-MM": "photo.jpg"` | A photo per month for the `wall` layout. |
| `weekly_style` | `page` or `spread` | `weekly` layout only. |
| `day_hours` | `[first, last]` | `daily` layout only. Default `[7, 21]`. At most 18 hours. |
| `labels` | object | Override the words Intl does not give: `notes`, `priorities`, `todo`, `habit`, `dates`, `schedule`. 30 characters each. |
| `$schema` | URL | Lets editors check the file. |

Images must be an `https://` URL, a relative file path, or a `data:image/` URI (PNG, JPEG, WebP, GIF or AVIF). The engine refuses SVG data, `javascript:` and `file:` URLs.

All text is escaped. HTML in a label shows as text; it never runs.

## Example

```json
{
  "$schema": "https://raw.githubusercontent.com/isatimur/calendar-md/main/schema/calendar-md.schema.json",
  "title": "Família Moreira",
  "subtitle": "Calendário de parede para a cozinha",
  "layout": "wall",
  "year": 2027,
  "locale": "pt-PT",
  "week_start": "monday",
  "time_zone": "Europe/Lisbon",
  "theme": "botanical",
  "paper": "a4",
  "events": [
    { "date": "2027-04-25", "label": "Dia da Liberdade", "kind": "holiday" },
    { "date": "2016-06-02", "label": "Inês", "kind": "birthday", "yearly": true },
    { "date": "2027-08-02", "end": "2027-08-13", "label": "Férias no Gerês" }
  ],
  "month_notes": { "2027-06": "Santos populares: sardinhas no dia 13." }
}
```
