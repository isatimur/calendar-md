// Bauhaus: wide heavy grotesk, the three primaries and black on stone paper.
// Each month page builds a new composition of circles, halves, quarters,
// squares and triangles on a strict grid, seeded by the month so it never changes.

import { svg, f, rng, svgText } from './svg.mjs';

const INK = '#151515';
const RED = '#e2341d';
const BLUE = '#1f46b5';
const YELLOW = '#f4b400';
const PAPER = '#f2f0eb';
const FONT = '"Archivo","Arial Black","Helvetica Neue",Arial,"Noto Kufi Arabic","Noto Sans Hebrew","Noto Sans JP","Noto Sans SC",sans-serif';
const COLORS = [RED, BLUE, YELLOW, INK];

/** A random cell spec: [kind, fg, ground, rotation]. */
function randomSpec(rand) {
  const pick = () => COLORS[Math.floor(rand() * COLORS.length)];
  let fg = pick();
  const ground = rand() < 0.45 ? PAPER : pick();
  if (fg === ground) fg = ground === INK ? YELLOW : INK;
  return [Math.floor(rand() * 7), fg, ground, Math.floor(rand() * 4) * 90];
}

/** One grid cell: a primitive shape (0 disc, 1 half, 2 quarter, 3 triangle, 4 stripes, 5 square, 6 ring) on a ground. */
function cell(x, y, w, h, [kind, fg, ground, rot]) {
  const s = Math.min(w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const out = [`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${ground}"/>`];
  const r = s / 2;
  const g = (inner) => `<g transform="rotate(${rot} ${f(cx)} ${f(cy)})">${inner}</g>`;
  if (kind === 0) out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.92)}" fill="${fg}"/>`);
  else if (kind === 1) out.push(g(`<path d="M${f(cx - r)} ${f(cy + r)}A${f(r)} ${f(r)} 0 0 1 ${f(cx + r)} ${f(cy + r)}Z" fill="${fg}"/>`));
  else if (kind === 2) out.push(g(`<path d="M${f(cx - r)} ${f(cy + r)}L${f(cx - r)} ${f(cy - r)}A${f(2 * r)} ${f(2 * r)} 0 0 1 ${f(cx + r)} ${f(cy + r)}Z" fill="${fg}"/>`));
  else if (kind === 3) out.push(g(`<path d="M${f(cx - r)} ${f(cy + r)}L${f(cx)} ${f(cy - r)}L${f(cx + r)} ${f(cy + r)}Z" fill="${fg}"/>`));
  else if (kind === 4) {
    for (let i = 0; i < 4; i++) out.push(g(`<rect x="${f(cx - r)}" y="${f(cy - r + (i * 2 * r) / 4)}" width="${f(2 * r)}" height="${f(r / 4)}" fill="${fg}"/>`));
  } else if (kind === 5) out.push(`<rect x="${f(cx - r * 0.55)}" y="${f(cy - r * 0.55)}" width="${f(r * 1.1)}" height="${f(r * 1.1)}" fill="${fg}"/>`);
  else out.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.92)}" fill="none" stroke="${fg}" stroke-width="${f(r * 0.28)}"/>`);
  return out.join('');
}

function monthArt({ w, h, m, rtl, model }) {
  const rand = rng(m * 6007 + 1);
  const rows = 3;
  const ch = h / rows;
  const cols = Math.max(4, Math.round(w / ch));
  const cw = w / cols;
  const numCols = 2;
  const out = [`<rect width="${f(w)}" height="${f(h)}" fill="${PAPER}"/>`];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols - numCols; c++) {
      const x = (rtl ? c : c + numCols) * cw;
      out.push(cell(x, r * ch, cw, ch, randomSpec(rand)));
    }
  }
  // The numeral block: black, with the month number in yellow.
  const bx = rtl ? (cols - numCols) * cw : 0;
  const bw = numCols * cw;
  // "04" in Latin digits; a single "٤" where a leading zero reads oddly (Arabic-Indic and others).
  const two = model.loc.num2(m);
  const label = svgText(/^0/.test(two) ? two : model.loc.num(m));
  const size = Math.min(h * 0.7, (bw * 0.8) / (0.84 * [...label].length));
  out.push(`<rect x="${f(bx)}" y="0" width="${f(bw)}" height="${f(h)}" fill="${INK}"/>`);
  out.push(`<text x="${f(bx + bw / 2)}" y="${f(h * 0.9)}" text-anchor="middle" font-family='${FONT}' font-weight="900" font-stretch="125%" font-size="${f(size)}" letter-spacing="${f(-size * 0.04)}" fill="${YELLOW}">${label}</text>`);
  return svg(w, h, out.join(''));
}

// The cover is composed, not random: twelve cells, one for each month.
const COVER = [
  [[1, BLUE, PAPER, 180], [0, RED, PAPER, 0], [2, YELLOW, INK, 90], [4, INK, PAPER, 0]],
  [[2, INK, YELLOW, 0], [6, BLUE, PAPER, 0], [5, RED, PAPER, 0], [1, RED, BLUE, 90]],
  [[3, PAPER, RED, 0], [1, YELLOW, INK, 0], [0, BLUE, YELLOW, 0], [2, INK, PAPER, 270]],
];

function coverArt({ w, h, rtl, model }) {
  const out = [`<rect width="${f(w)}" height="${f(h)}" fill="${PAPER}"/>`];
  const cols = 4;
  const cw = w / cols;
  const ch = (h * 0.74) / COVER.length;
  COVER.forEach((row, r) => row.forEach((spec, c) => {
    const [kind, fg, ground, rot] = spec;
    out.push(cell((rtl ? cols - 1 - c : c) * cw, r * ch, cw, ch, [kind, fg, ground, rtl ? (360 - rot) % 360 : rot]));
  }));
  out.push(`<rect x="0" y="${f(h * 0.74)}" width="${f(w)}" height="${f(h * 0.26)}" fill="${INK}"/>`);
  const a = model.months[0];
  const b = model.months[model.months.length - 1];
  const label = svgText(a.y === b.y ? model.loc.num(a.y) : `${model.loc.num(a.y)}–${model.loc.num(b.y)}`);
  const size = Math.min(h * 0.22, (w * 0.9) / (0.72 * [...label].length));
  out.push(`<text x="${f(rtl ? w * 0.95 : w * 0.05)}" y="${f(h * 0.74 + h * 0.13 + size * 0.36)}" text-anchor="${rtl ? 'end' : 'start'}" font-family='${FONT}' font-weight="900" font-stretch="125%" font-size="${f(size)}" letter-spacing="${f(-size * 0.03)}" fill="${PAPER}">${label}</text>`);
  return svg(w, h, out.join(''));
}

function band({ w, h, m, rtl }) {
  if (!m) return '';
  const s = Math.min(h * 0.6, (w / 12) * 0.78);
  const gap = (w - s) / 11;
  const shapes = Array.from({ length: 12 }, (_, i) => {
    const x = (rtl ? 11 - i : i) * gap;
    const y = (h - s) / 2;
    const on = i + 1 === m;
    const fill = on ? [RED, BLUE, YELLOW][m % 3] : 'none';
    const stroke = on ? 'none' : INK;
    const sw = f(s * 0.08);
    if (i % 3 === 0) return `<circle cx="${f(x + s / 2)}" cy="${f(h / 2)}" r="${f(s / 2 - s * 0.04)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    if (i % 3 === 1) return `<rect x="${f(x + s * 0.04)}" y="${f(y + s * 0.04)}" width="${f(s * 0.92)}" height="${f(s * 0.92)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
    return `<path d="M${f(x + s * 0.04)} ${f(y + s * 0.96)}L${f(x + s / 2)} ${f(y + s * 0.04)}L${f(x + s * 0.96)} ${f(y + s * 0.96)}Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="miter"/>`;
  });
  return svg(w, h, shapes.join(''), { preserve: 'xMidYMid meet' });
}

export default {
  id: 'bauhaus',
  label: 'Bold Bauhaus',
  mood: 'Wide black grotesk, red, blue and yellow shapes on a strict grid. Loud, playful, a poster for every month.',
  fonts: ['Archivo:wdth,wght@62..125,100..900'],
  serif: false,
  wallArt: 0.4,
  coverArt: 0.74,
  art(o) {
    if (o.kind === 'band') return band(o);
    if (o.kind === 'cover') return coverArt(o);
    return monthArt(o);
  },
  css: `
.theme-bauhaus{--paper:${PAPER};--ink:${INK};--muted:#6b6a66;--rule:#c9c6be;--dot:#b3afa6;--accent:${BLUE};--hol:${RED};--moon:${INK};--tint:#e6e3dc;--tint-hol:#f7d6cf;
  --display:${FONT};--text:${FONT}}
.theme-bauhaus .note-h,.theme-bauhaus .kd-h,.theme-bauhaus .hcorner,.theme-bauhaus .htitle{font-weight:800;font-stretch:125%;color:var(--ink);letter-spacing:.08em}
.theme-bauhaus .cover-year{display:none}
.theme-bauhaus.wall-cover .cover-text{padding-top:calc(var(--k)*5mm)}
.theme-bauhaus .cover-title{font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:3em;line-height:.95;letter-spacing:-.01em}
.theme-bauhaus .cover-sub{color:var(--ink);font-weight:500;margin-top:.7em}
.theme-bauhaus .cover-months{font-weight:800;font-stretch:125%;color:var(--ink);gap:.3em 1em}
.theme-bauhaus .cover-months li:nth-child(3n+1){color:${RED}}
.theme-bauhaus .cover-months li:nth-child(3n+2){color:${BLUE}}
.theme-bauhaus .mhead{padding:.65em 0 .45em;border-bottom:1.4mm solid var(--ink);margin-bottom:.15em}
.theme-bauhaus .mname{font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:2.5em;letter-spacing:-.01em}
.theme-bauhaus .myear{font-weight:900;font-stretch:125%;font-size:2.5em;line-height:1;color:${RED}}
.theme-bauhaus .dow{font-weight:800;font-stretch:125%;font-size:.7em;color:var(--ink)}
.theme-bauhaus .dow.we,.theme-bauhaus .mdow.we{color:${BLUE}}
.theme-bauhaus .wk-h,.theme-bauhaus .wk{color:${RED};font-weight:800}
.theme-bauhaus .day{border-top:.5mm solid var(--ink);padding:.35em .4em}
.theme-bauhaus .dn{font-weight:900;font-stretch:125%;font-size:1.5em}
.theme-bauhaus .day.we .dn{color:${BLUE}}
.theme-bauhaus .day.sun .dn{color:${BLUE}}
.theme-bauhaus .day.hol .dn{color:${RED}}
.theme-bauhaus .day.out .dn{opacity:0}
.theme-bauhaus .day.rng{background:#e6e3dc}
.theme-bauhaus .day.rng.rs{box-shadow:inset calc(var(--k)*1.2mm) 0 0 ${YELLOW}}
.theme-bauhaus.rtl .day.rng.rs{box-shadow:inset calc(var(--k)*-1.2mm) 0 0 ${YELLOW}}
.theme-bauhaus .day.rng-holiday{background:#f7d6cf}
.theme-bauhaus .evs{font-weight:600}
.theme-bauhaus .ev.k-birthday::before{border-radius:0;background:${YELLOW};border-color:${INK}}
.theme-bauhaus .mfoot{border-top:1.4mm solid var(--ink)}
.theme-bauhaus .mini-h{font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:.85em}
.theme-bauhaus .md{font-weight:600}
.theme-bauhaus .md.we{color:${BLUE}}
.theme-bauhaus .md.hol{color:${RED}}
.theme-bauhaus .md.bd::before{border-radius:0;border-color:${INK};background:${YELLOW};z-index:-1}
.theme-bauhaus .md{z-index:0}
.theme-bauhaus .md.ev::after{background:${RED};border-radius:0}
.theme-bauhaus .band{display:block;width:calc(var(--k)*36mm);height:calc(var(--k)*8.4mm);align-self:center}
.theme-bauhaus .yhead{border-bottom:1.4mm solid var(--ink);margin-bottom:calc(var(--k)*4mm);align-items:center}
.theme-bauhaus .ytitle{font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:2.4em}
.theme-bauhaus .ysub{color:var(--ink)}
.theme-bauhaus .yyear{font-weight:900;font-stretch:125%;font-size:3.4em;color:${RED};line-height:.85}
.theme-bauhaus .kd li{border-top:.4mm solid var(--ink)}
.theme-bauhaus .kd-d{font-weight:900;font-stretch:125%}
.theme-bauhaus .kd-m{font-weight:700;text-transform:uppercase;color:${BLUE}}
.theme-bauhaus .whead,.theme-bauhaus .dhead,.theme-bauhaus .hhead{border-bottom:1.4mm solid var(--ink);align-items:center}
.theme-bauhaus .wlabel{font-weight:800;font-stretch:125%;color:${RED}}
.theme-bauhaus .wrange{font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:1.7em}
.theme-bauhaus .wyear{font-weight:900;font-stretch:125%;color:${BLUE}}
.theme-bauhaus .wday,.theme-bauhaus .wnotes{border-bottom:.5mm solid var(--ink)}
.theme-bauhaus .wd-n{font-weight:900;font-stretch:125%}
.theme-bauhaus .wd-name{font-weight:800;font-stretch:115%}
.theme-bauhaus .wday.we .wd-n{color:${BLUE}}
.theme-bauhaus .dnum{font-weight:900;font-stretch:125%;font-size:5em;color:${RED}}
.theme-bauhaus .dwd{font-weight:900;font-stretch:125%;text-transform:uppercase}
.theme-bauhaus .boxes li{border-radius:0;border:.5mm solid var(--ink)}
.theme-bauhaus .boxes li:nth-child(1){border-inline-start:2.4mm solid ${RED}}
.theme-bauhaus .boxes li:nth-child(2){border-inline-start:2.4mm solid ${BLUE}}
.theme-bauhaus .boxes li:nth-child(3){border-inline-start:2.4mm solid ${YELLOW}}
.theme-bauhaus .checks li::before{border-radius:50%;border:.4mm solid var(--ink)}
.theme-bauhaus .hmonth{font-weight:900;font-stretch:125%;text-transform:uppercase;font-size:2.5em}
.theme-bauhaus .hyear{font-weight:900;font-stretch:125%;color:${RED};font-size:2.4em}
.theme-bauhaus .hhead{margin-bottom:calc(var(--k)*2mm)}
.theme-bauhaus .hd b{font-weight:900}
.theme-bauhaus .hd.we b{color:${BLUE}}
.theme-bauhaus .hname{font-weight:700;border-top:.4mm solid var(--ink)}
.theme-bauhaus .hc{border-top:.4mm solid var(--ink)}
.theme-bauhaus .hc::after{border-radius:0;width:52%;border:.3mm solid var(--ink)}
.theme-bauhaus .hc:nth-child(3n)::after{border-radius:50%}
.theme-bauhaus .hc.we{background:#e6e3dc}
`,
};
