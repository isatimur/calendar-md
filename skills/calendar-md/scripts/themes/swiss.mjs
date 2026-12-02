// Swiss grid: a grotesk set heavy and tight, black hairlines, one red.
// Month pages carry a giant numeral and a red sun that climbs a set of
// concentric arcs as the year goes on.

import { svg, f, arc, polar } from './svg.mjs';

const INK = '#0b0b0b';
const RED = '#e2231a';
const FONT = '"Schibsted Grotesk","Helvetica Neue",Arial,"Noto Kufi Arabic","Noto Sans Hebrew","Noto Sans JP","Noto Sans SC",sans-serif';

/** Twelve squares: months gone are black, this month is red, months to come are outlined. */
function monthBar(m, rtl) {
  const cells = Array.from({ length: 12 }, (_, i) => {
    const x = (rtl ? 11 - i : i) * 1.5;
    if (i + 1 === m) return `<rect x="${x}" y="0" width="1" height="1" fill="${RED}"/>`;
    if (i + 1 < m) return `<rect x="${x}" y="0" width="1" height="1" fill="${INK}"/>`;
    return `<rect x="${x + 0.06}" y="0.06" width="0.88" height="0.88" fill="none" stroke="${INK}" stroke-width="0.12"/>`;
  });
  return svg(17.5, 1, cells.join(''), { preserve: rtl ? 'xMaxYMid meet' : 'xMinYMid meet' });
}

function monthArt({ w, h, m, rtl, uid, model }) {
  const pad = w * 0.054;
  const cx = w * 0.865;
  const cy = h * 0.94;
  const widths = [0.05, 0.011, 0.028, 0.008, 0.018, 0.006, 0.012, 0.004];
  const rings = widths
    .map((sw, i) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(h * (0.15 + i * 0.105))}" fill="none" stroke="${INK}" stroke-width="${f(h * sw)}"/>`)
    .join('');
  const [sx, sy] = polar(cx, cy, h * 0.6, 180 + ((m - 1) / 11) * 90);
  const sun = `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f(h * 0.135)}" fill="${RED}" style="mix-blend-mode:multiply"/>`;
  const comp = `<clipPath id="${uid}c"><rect x="${f(w * 0.52)}" y="0" width="${f(w * 0.48)}" height="${f(h)}"/></clipPath><g clip-path="url(#${uid}c)">${rings}${sun}</g>`;
  const label = model.loc.num2(m);
  const size = Math.min(h * 0.86, (w * 0.46) / (0.6 * [...label].length));
  const num = `<text x="${f(rtl ? w - pad : pad)}" y="${f(h - h * 0.06)}" text-anchor="${rtl ? 'end' : 'start'}" font-family='${FONT}' font-weight="800" font-size="${f(size)}" letter-spacing="${f(-size * 0.05)}" fill="${INK}">${label.replace(/[<&>]/g, '')}</text>`;
  const rule = `<rect x="0" y="${f(h - 0.35)}" width="${f(w)}" height="0.35" fill="${INK}"/>`;
  const mirrored = rtl ? `<g transform="translate(${f(w)} 0) scale(-1 1)">${comp}</g>` : comp;
  return svg(w, h, `<rect width="${f(w)}" height="${f(h)}" fill="#fff"/>${mirrored}${num}${rule}`);
}

function coverArt({ w, h, rtl, model }) {
  const pad = w * 0.054;
  const a = model.months[0];
  const b = model.months[model.months.length - 1];
  const label = a.y === b.y ? model.loc.num(a.y) : `${model.loc.num(a.y)}–${model.loc.num(b.y)}`;
  const glyphs = [...label].length;
  const size = Math.min(h * 0.42, (w - 2 * pad) / (0.6 * glyphs));
  const year = `<text x="${f(rtl ? w - pad : pad)}" y="${f(pad + size * 0.74)}" text-anchor="${rtl ? 'end' : 'start'}" font-family='${FONT}' font-weight="800" font-size="${f(size)}" letter-spacing="${f(-size * 0.055)}" fill="${INK}">${label.replace(/[<&>]/g, '')}</text>`;
  // Twelve dials: each fills one more twelfth of a turn; the last one is red.
  const top = pad + size * 0.98;
  const cols = 4;
  const rows = 3;
  const cw = (w - 2 * pad) / cols;
  const ch = (h - top - pad * 0.6) / rows;
  const r = Math.min(cw, ch) * 0.4;
  const dials = [];
  for (let i = 0; i < 12; i++) {
    const col = rtl ? cols - 1 - (i % cols) : i % cols;
    const cx = pad + cw * col + cw / 2;
    const cy = top + ch * Math.floor(i / cols) + ch / 2;
    if (i === 11) {
      dials.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${RED}"/>`);
      continue;
    }
    const end = -90 + (i + 1) * 30;
    dials.push(`<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="none" stroke="${INK}" stroke-width="${f(r * 0.025)}"/>`);
    dials.push(`<path d="M${f(cx)} ${f(cy)}L${arc(cx, cy, r, -90, end).slice(1)}Z" fill="${INK}"${rtl ? ` transform="translate(${f(2 * cx)} 0) scale(-1 1)"` : ''}/>`);
  }
  return svg(w, h, `<rect width="${f(w)}" height="${f(h)}" fill="#fff"/>${year}${dials.join('')}<rect x="${f(pad)}" y="${f(h - 0.6)}" width="${f(w - 2 * pad)}" height="0.6" fill="${INK}"/>`);
}

export default {
  id: 'swiss',
  label: 'Swiss grid',
  mood: 'Heavy grotesk, black hairlines and one red. Precise, graphic, made for a wall.',
  fonts: ['Schibsted+Grotesk:wght@400..900', 'IBM+Plex+Mono:wght@400;500;600'],
  serif: false,
  wallArt: 0.36,
  coverArt: 0.7,
  art(o) {
    if (o.kind === 'band') return o.m ? monthBar(o.m, o.rtl) : '';
    if (o.kind === 'cover') return coverArt(o);
    return monthArt(o);
  },
  css: `
.theme-swiss{--paper:#ffffff;--ink:${INK};--muted:#77777a;--rule:#d2d2d2;--dot:#b9b9b9;--accent:${RED};--hol:${RED};--moon:${INK};--tint:#efefed;--tint-hol:#fde2de;
  --display:${FONT};--text:${FONT};--mono:"IBM Plex Mono",ui-monospace,Menlo,monospace}
.theme-swiss .note-h,.theme-swiss .kd-h,.theme-swiss .hcorner,.theme-swiss .htitle{font-family:var(--mono);font-weight:500;color:var(--ink)}
.theme-swiss .cover-year{display:none}
.theme-swiss .cover-text{border-top:.8mm solid var(--ink);margin-top:calc(var(--k)*2mm)}
.theme-swiss .cover-title{font-weight:800;letter-spacing:-.035em;font-size:3.6em}
.theme-swiss .cover-sub{color:var(--ink)}
.theme-swiss .cover-months{font-family:var(--mono);color:var(--ink);letter-spacing:.04em;gap:.25em 1.4em}
.theme-swiss .cover-months li:last-child{color:var(--accent)}
.theme-swiss .mhead{gap:.45em;border-bottom:.7mm solid var(--ink);padding:.7em 0 .35em}
.theme-swiss .mname{font-weight:800;letter-spacing:-.03em;font-size:2.5em}
.theme-swiss .myear{margin-inline-start:0;color:var(--accent);font-weight:800;font-size:2.5em;line-height:1;letter-spacing:-.03em}
.theme-swiss .mtitle{display:block;margin-inline-start:auto;font-family:var(--mono);font-size:.7em;text-transform:uppercase;letter-spacing:.06em;align-self:flex-end;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40%}
.theme-swiss .dow{font-family:var(--mono);font-size:.66em;font-weight:500;padding:.55em .45em .4em}
.theme-swiss .dow.sun,.theme-swiss .mdow.sun{color:var(--accent)}
.theme-swiss .wk-h,.theme-swiss .wk,.theme-swiss .mw{font-family:var(--mono);color:var(--accent)}
.theme-swiss .day{border-top:.25mm solid var(--ink);padding:.4em .45em}
.theme-swiss .dn{font-weight:700;font-size:1.55em;letter-spacing:-.03em}
.theme-swiss .day.out .dn{opacity:0}
.theme-swiss .day.rng{background:none;box-shadow:inset 0 calc(var(--k)*1.1mm) 0 var(--ink)}
.theme-swiss .day.rng-holiday{background:none;box-shadow:inset 0 calc(var(--k)*1.1mm) 0 var(--accent)}
.theme-swiss .evs{font-weight:500}
.theme-swiss .mfoot{border-top:.25mm solid var(--ink)}
.theme-swiss .mini-h{font-weight:800;text-transform:uppercase;letter-spacing:.03em;font-size:.82em;border-top:.55mm solid var(--ink);padding-top:.35em}
.theme-swiss .mdow{font-family:var(--mono);color:var(--ink)}
.theme-swiss .md{font-weight:500}
.theme-swiss .md.rng{background:none;box-shadow:inset 0 -.5mm 0 var(--ink)}
.theme-swiss .md.rng-holiday{background:none;box-shadow:inset 0 -.5mm 0 var(--accent)}
.theme-swiss .band{display:block;width:calc(var(--k)*30mm);height:calc(var(--k)*2.4mm);align-self:flex-start;margin-top:.3em}
.theme-swiss .yhead{border-bottom:.8mm solid var(--ink);margin-bottom:calc(var(--k)*4mm)}
.theme-swiss .ytitle{font-weight:800;font-size:2.7em;letter-spacing:-.035em}
.theme-swiss .ysub{color:var(--ink)}
.theme-swiss .yyear{color:var(--accent);font-weight:800;font-size:4.4em;letter-spacing:-.05em;line-height:.78}
.theme-swiss .kd li{border-top-color:var(--ink)}
.theme-swiss .kd-d{font-family:var(--mono);font-weight:600}
.theme-swiss .kd-m{font-family:var(--mono);color:var(--ink);text-transform:uppercase;font-size:.9em}
.theme-swiss .whead{border-bottom-width:.8mm}
.theme-swiss .wlabel{font-family:var(--mono);font-weight:600}
.theme-swiss .wrange{font-weight:800;letter-spacing:-.03em}
.theme-swiss .wyear{font-weight:800;color:var(--accent);font-size:1.9em;line-height:1}
.theme-swiss .wday,.theme-swiss .wnotes{border-bottom:.25mm solid var(--ink)}
.theme-swiss .wd-n{font-weight:800;letter-spacing:-.03em}
.theme-swiss .wd-name{font-family:var(--mono);font-weight:500}
.theme-swiss .dhead{border-bottom-width:.8mm}
.theme-swiss .dnum{font-weight:800;letter-spacing:-.06em;font-size:5em}
.theme-swiss .dwd{font-weight:800;letter-spacing:-.02em}
.theme-swiss .dmeta{font-family:var(--mono);color:var(--ink)}
.theme-swiss .hr{font-family:var(--mono)}
.theme-swiss .boxes li{border-radius:0;border-color:var(--ink)}
.theme-swiss .checks li::before{border-radius:0;border-color:var(--ink)}
.theme-swiss .hmonth{font-weight:800;letter-spacing:-.035em;font-size:2.7em}
.theme-swiss .hyear{font-weight:800;color:var(--accent);font-size:2.7em;line-height:1}
.theme-swiss .hhead{border-bottom:.8mm solid var(--ink);margin-bottom:calc(var(--k)*2mm)}
.theme-swiss .hd b{font-weight:700}
.theme-swiss .hd i{font-family:var(--mono)}
.theme-swiss .hname{font-weight:600;border-top-color:var(--ink)}
.theme-swiss .hc{border-top-color:var(--ink)}
.theme-swiss .hc::after{border-radius:0;width:56%;border-color:#9a9a9a}
`,
};
