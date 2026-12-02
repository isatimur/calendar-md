// Journal: a quiet planner. A soft optical serif with a round sans, blue-black
// ink, dot grid and a ribbon marker. The art is the sky itself: the cover
// charts the Moon for every day of the year, and each month page shows that
// month's moons in a row.

import { svg, f, svgText, lunarAge, moonLit } from './svg.mjs';
import { dayNum, daysInMonth } from '../lib/dates.mjs';

const INK = '#273042';
const BLUE = '#3a58a3';
const ROSE = '#b55a66';
const PAPER = '#fbfbf9';
const DISPLAY = '"Fraunces",Georgia,"Noto Naskh Arabic","Noto Serif Hebrew","Noto Serif JP","Noto Serif SC",serif';
const TEXT = '"Mulish","Helvetica Neue",Arial,"Noto Kufi Arabic","Noto Sans Hebrew","Noto Sans JP","Noto Sans SC",sans-serif';

const dots = (w, h, step, uid, color = '#cfd3db') => {
  const id = `${uid}d`;
  return `<defs><pattern id="${id}" width="${f(step)}" height="${f(step)}" patternUnits="userSpaceOnUse"><circle cx="${f(step / 2)}" cy="${f(step / 2)}" r="${f(step * 0.06)}" fill="${color}"/></pattern></defs><rect width="${f(w)}" height="${f(h)}" fill="url(#${id})"/>`;
};

/** One moon: a faint disc with its lit part in ink. */
function moon(cx, cy, r, age, color = INK) {
  return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="#e7e9ee"/><g fill="${color}">${moonLit(cx, cy, r, age)}</g>`;
}

/** A strip of washi tape with torn ends. */
function tape(x, y, w, h, angle) {
  const teeth = 6;
  const pts = [];
  for (let i = 0; i <= teeth; i++) pts.push(`${f(x + (i % 2 ? w * 0.025 : 0))} ${f(y + (h * i) / teeth)}`);
  for (let i = teeth; i >= 0; i--) pts.push(`${f(x + w - (i % 2 ? w * 0.025 : 0))} ${f(y + (h * i) / teeth)}`);
  return `<path d="M${pts.join('L')}Z" fill="${BLUE}" opacity=".16" transform="rotate(${f(angle)} ${f(x + w / 2)} ${f(y + h / 2)})"/>`;
}

function monthArt({ w, h, y, m, rtl, uid }) {
  const days = daysInMonth(y, m);
  const first = dayNum(y, m, 1);
  const pad = w * 0.054;
  const gap = (w - 2 * pad) / days;
  const r = Math.min(gap * 0.38, h * 0.12);
  const out = [`<rect width="${f(w)}" height="${f(h)}" fill="${PAPER}"/>`, dots(w, h, gap, uid)];
  for (let i = 0; i < days; i++) {
    const age = lunarAge(first + i);
    const x = pad + gap * ((rtl ? days - 1 - i : i) + 0.5);
    // The moons ride a gentle arc, high at full moon.
    const lift = Math.sin(age * Math.PI);
    const cy = h * 0.66 - lift * h * 0.26;
    const full = Math.abs(age - 0.5) < 0.017;
    const nw = age < 0.017 || age > 0.983;
    out.push(moon(x, cy, full || nw ? r * 1.25 : r, age, full ? BLUE : INK));
  }
  out.push(tape(rtl ? pad : w - pad - w * 0.2, h * 0.06, w * 0.2, h * 0.16, rtl ? 4 : -4));
  out.push(`<line x1="${f(pad)}" y1="${f(h - 0.3)}" x2="${f(w - pad)}" y2="${f(h - 0.3)}" stroke="${INK}" stroke-width=".2" stroke-dasharray=".6 1"/>`);
  return svg(w, h, out.join(''));
}

/** The cover: every day of the year as a moon, one row per month. */
function coverArt({ w, h, rtl, model }) {
  const pad = w * 0.06;
  const months = model.months.slice(0, 12);
  const labelW = w * 0.09;
  const gridW = w - 2 * pad - labelW;
  const cell = Math.min(gridW / 31, (h - 2 * pad) / (months.length + 1.2));
  const r = cell * 0.36;
  const top = (h - cell * months.length) / 2 + cell * 0.3;
  const out = [`<rect width="${f(w)}" height="${f(h)}" fill="${PAPER}"/>`];
  months.forEach(({ y, m }, row) => {
    const cy = top + row * cell + cell / 2;
    const lx = rtl ? w - pad : pad;
    out.push(`<text x="${f(lx)}" y="${f(cy)}" dominant-baseline="central" text-anchor="${rtl ? 'end' : 'start'}" font-family='${TEXT}' font-weight="600" font-size="${f(cell * 0.42)}" letter-spacing="${f(cell * 0.04)}" fill="#8a8f9a">${svgText(model.loc.monthShort(m)).toLocaleUpperCase(model.loc.tag)}</text>`);
    const first = dayNum(y, m, 1);
    for (let d = 0; d < daysInMonth(y, m); d++) {
      const col = rtl ? 30 - d : d;
      const cx = rtl ? pad + (30 - d) * cell + cell / 2 : pad + labelW + col * cell + cell / 2;
      const age = lunarAge(first + d);
      const full = Math.abs(age - 0.5) < 0.017;
      out.push(moon(cx, cy, r, age, full ? BLUE : INK));
    }
  });
  out.push(tape(w * 0.38, top - cell * 1.25, w * 0.24, cell * 0.8, -2));
  return svg(w, h, out.join(''));
}

/** Weekly and daily pages: the moons of the week, today ringed. Other pages: twelve dots. */
function band({ w, h, m, week, day, rtl }) {
  const start = week ?? (day !== undefined ? day - 3 : undefined);
  if (start === undefined) {
    if (!m) return '';
    const gap = w / 12;
    return svg(w, h, Array.from({ length: 12 }, (_, i) => {
      const x = gap * ((rtl ? 11 - i : i) + 0.5);
      return i + 1 === m ? `<circle cx="${f(x)}" cy="${f(h / 2)}" r="${f(h * 0.2)}" fill="${BLUE}"/>` : `<circle cx="${f(x)}" cy="${f(h / 2)}" r="${f(h * 0.07)}" fill="${INK}" opacity=".35"/>`;
    }).join(''), { preserve: 'xMidYMid meet' });
  }
  const gap = w / 7;
  const r = Math.min(gap * 0.3, h * 0.3);
  const out = [];
  for (let i = 0; i < 7; i++) {
    const n = start + i;
    const x = gap * ((rtl ? 6 - i : i) + 0.5);
    out.push(moon(x, h / 2, n === day ? r * 1.15 : r, lunarAge(n)));
    if (n === day) out.push(`<circle cx="${f(x)}" cy="${f(h / 2)}" r="${f(r * 1.6)}" fill="none" stroke="${BLUE}" stroke-width="${f(r * 0.12)}"/>`);
  }
  return svg(w, h, out.join(''), { preserve: 'xMidYMid meet' });
}

export default {
  id: 'journal',
  label: 'Quiet journal',
  mood: 'Soft Fraunces serif, blue-black ink, dot grid, a ribbon marker and the Moon for every day. Calm, for writing in.',
  fonts: ['Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..600', 'Mulish:wght@400;600;700'],
  serif: true,
  wallArt: 0.24,
  coverArt: 0.5,
  art(o) {
    if (o.kind === 'band') return band(o);
    if (o.kind === 'cover') return coverArt(o);
    return monthArt(o);
  },
  css: `
.theme-journal{--paper:${PAPER};--ink:${INK};--muted:#878c98;--rule:#d8dbe2;--dot:#c4c8d1;--accent:${BLUE};--hol:${ROSE};--moon:${BLUE};--tint:#edf0f6;--tint-hol:#f6e5e7;
  --display:${DISPLAY};--text:${TEXT}}
.theme-journal .note-h,.theme-journal .kd-h,.theme-journal .hcorner,.theme-journal .htitle{font-weight:700;color:var(--accent);letter-spacing:.16em}
.theme-journal.wall-cover .cover-text{padding-top:calc(var(--k)*4mm)}
.theme-journal .cover-year{font-family:var(--text);font-weight:700;font-size:.9em;letter-spacing:.3em;color:var(--accent)}
.theme-journal .cover-title{font-weight:400;font-style:italic;font-size:3.6em;letter-spacing:-.015em;line-height:1}
.theme-journal .cover-sub{margin-top:.7em}
.theme-journal .cover-months{font-weight:600;letter-spacing:.14em}
.theme-journal.week-page::after,.theme-journal.spread-l::after,.theme-journal.day-page::after,.theme-journal.wall-month::after{content:"";position:absolute;top:0;inset-inline-end:calc(var(--pad)*.32);width:calc(var(--k)*3.4mm);height:calc(var(--k)*20mm);background:${BLUE};clip-path:polygon(0 0,100% 0,100% 100%,50% 84%,0 100%)}
.theme-journal .mhead{padding:.7em 0 .6em;align-items:baseline}
.theme-journal .mnum{display:block;font-family:var(--text);font-weight:700;font-size:.8em;color:var(--accent);letter-spacing:.1em;align-self:center}
.theme-journal .mname{font-weight:400;font-style:italic;font-size:2.8em;letter-spacing:-.015em}
.theme-journal .myear{font-family:var(--text);font-weight:600;font-size:.9em;letter-spacing:.24em;color:var(--muted)}
.theme-journal .dow{font-weight:700;font-size:.64em;letter-spacing:.16em;color:var(--muted)}
.theme-journal .dow.we{color:var(--accent)}
.theme-journal .wk{font-size:.58em}
.theme-journal .day{border-top:.2mm solid var(--rule);background:radial-gradient(circle,var(--dot) .22mm,transparent .28mm) 0 0/calc(var(--k)*3.2mm) calc(var(--k)*3.2mm)}
.theme-journal .day.out{background:none}
.theme-journal .day.out .dn{opacity:.25}
.theme-journal .dn{font-weight:400;font-size:1.5em}
.theme-journal .day.we .dn{color:var(--accent)}
.theme-journal .day.hol .dn{color:var(--hol)}
.theme-journal .day.rng{background-color:var(--tint)}
.theme-journal .day.rng-holiday{background-color:var(--tint-hol)}
.theme-journal .day.bd .dn{text-decoration:underline;text-decoration-color:var(--hol);text-underline-offset:.15em;text-decoration-thickness:.4mm}
.theme-journal .mfoot{border-top:.2mm solid var(--rule)}
.theme-journal .mini-h{font-style:italic;font-weight:500}
.theme-journal .mini-grid{font-size:.8em}
.theme-journal .md.we{color:var(--accent)}
.theme-journal .md.hol{color:var(--hol)}
.theme-journal .band{display:block;width:calc(var(--k)*40mm);height:calc(var(--k)*9.3mm);align-self:center}
.theme-journal .yhead{align-items:center;border-bottom:.2mm solid var(--rule)}
.theme-journal .ytitle{font-weight:400;font-style:italic;font-size:2.6em}
.theme-journal .yyear{font-family:var(--text);font-weight:700;font-size:1.2em;letter-spacing:.3em;color:var(--accent)}
.theme-journal .ymonths{padding-top:calc(var(--k)*3mm)}
.theme-journal .kd li{border-top-style:dotted}
.theme-journal .kd-d{font-family:var(--display);font-weight:500}
.theme-journal .whead,.theme-journal .dhead,.theme-journal .hhead{border-bottom:.2mm solid var(--ink);align-items:center}
.theme-journal .wlabel{font-weight:700;letter-spacing:.16em}
.theme-journal .wrange{font-weight:400;font-style:italic;font-size:2.1em}
.theme-journal .wyear{font-family:var(--text);font-weight:600;font-size:.9em;letter-spacing:.24em;color:var(--muted)}
.theme-journal .wday,.theme-journal .wnotes{border-bottom-style:dotted}
.theme-journal .wd-n{font-weight:300;font-size:2.3em}
.theme-journal .wd-name{font-weight:700;letter-spacing:.14em;font-size:.72em;color:var(--muted)}
.theme-journal .wday.we .wd-n{color:var(--accent)}
.theme-journal .wday .lines{background:radial-gradient(circle,var(--dot) .26mm,transparent .32mm) 0 0/var(--lh) var(--lh)}
.theme-journal .dnum{font-weight:300;font-size:5em}
.theme-journal .dwd{font-style:italic;font-size:1.9em}
.theme-journal .boxes li{border-style:dashed;border-color:#b8bdc8}
.theme-journal .checks li{border-bottom-style:dotted}
.theme-journal .checks li::before{border-radius:50%;border-color:var(--accent)}
.theme-journal .hmonth{font-weight:400;font-style:italic;font-size:2.7em}
.theme-journal .hyear{font-family:var(--text);font-weight:600;font-size:.9em;letter-spacing:.24em;color:var(--muted)}
.theme-journal .hhead{margin-bottom:calc(var(--k)*2mm)}
.theme-journal .hd.we b{color:var(--accent)}
.theme-journal .hname{font-family:var(--display);font-style:italic;font-size:1em;border-top-style:dotted}
.theme-journal .hc{border-top:.2mm dotted var(--rule)}
.theme-journal .hc::after{width:50%;border-color:#b8bdc8}
.theme-journal .hc.we{background:#f1f3f8}
`,
};
