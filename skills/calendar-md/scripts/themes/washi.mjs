// Washi: Japanese minimal. A Mincho serif with a quiet gothic, sumi ink on
// white, one vermilion seal. Each month page carries a brushed ensō and a
// light seasonal drift: snow, petals, rain or leaves.

import { svg, f, rng, svgText, poly } from './svg.mjs';

const SUMI = '#1c1c1e';
const SHU = '#cf3a24';
const AI = '#2d4a7a';
const DISPLAY = '"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho","Noto Serif JP","Noto Naskh Arabic","Noto Serif Hebrew","Noto Serif SC",serif';
const TEXT = '"Zen Kaku Gothic New","Hiragino Sans","Noto Sans JP","Noto Kufi Arabic","Noto Sans Hebrew","Noto Sans SC",sans-serif';

/** Brush texture: rough edges and a little ink bleed. */
const brushFilter = (id, scale) =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="${f(scale)}" xChannelSelector="R" yChannelSelector="G"/></filter>`;

/** An ensō: one brush stroke round a circle, thick at the start, dry and thin at the end. */
function enso(cx, cy, R, seed, uid, ink = SUMI) {
  const rand = rng(seed);
  const a0 = -100 + rand() * 40;
  const sweep = 318 + rand() * 22;
  const W = R * 0.2;
  const N = 140;
  const outer = [];
  const inner = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const a = ((a0 + sweep * t) * Math.PI) / 180;
    const ss = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a))) ** 0.6;
    const w = W * (1.1 - 0.45 * t) * ss(0, 0.07, t) * (1 - 0.8 * ss(0.86, 1, t));
    const r = R * (1 + 0.025 * Math.sin(a * 2 + seed) - 0.03 * t);
    outer.push([cx + (r + w / 2) * Math.cos(a), cy + (r + w / 2) * Math.sin(a)]);
    inner.push([cx + (r - w / 2) * Math.cos(a), cy + (r - w / 2) * Math.sin(a)]);
  }
  // Dry-brush streaks: thin paper-coloured arcs along the tail of the stroke.
  const streaks = [];
  for (let s = 0; s < 5; s++) {
    const off = (rand() - 0.5) * W * 0.5;
    const t0 = 0.45 + rand() * 0.3;
    const pts = [];
    for (let i = Math.floor(t0 * N); i <= N; i += 2) {
      const t = i / N;
      const a = ((a0 + sweep * t) * Math.PI) / 180;
      const r = R * (1 + 0.025 * Math.sin(a * 2 + seed) - 0.03 * t) + off;
      pts.push(`${f(cx + r * Math.cos(a))} ${f(cy + r * Math.sin(a))}`);
    }
    streaks.push(`<path d="M${pts.join('L')}" fill="none" stroke="#fff" stroke-width="${f(W * (0.02 + rand() * 0.03))}" stroke-linecap="round" opacity="${f(0.35 + rand() * 0.3)}"/>`);
  }
  return `<g filter="url(#${uid}b)"><path d="${poly([...outer, ...inner.reverse()])}" fill="${ink}" opacity=".93"/>${streaks.join('')}</g>`;
}

/** A square vermilion seal with a number or a short word in it. */
function seal(x, y, s, label, uid) {
  const len = [...label].length;
  const size = len > 2 ? (s * 0.72) / (0.62 * len) : s * 0.5;
  return `<g filter="url(#${uid}s)"><rect x="${f(x)}" y="${f(y)}" width="${f(s)}" height="${f(s)}" rx="${f(s * 0.06)}" fill="${SHU}"/>` +
    `<rect x="${f(x + s * 0.08)}" y="${f(y + s * 0.08)}" width="${f(s * 0.84)}" height="${f(s * 0.84)}" fill="none" stroke="#fff" stroke-width="${f(s * 0.035)}" opacity=".9"/>` +
    `<text x="${f(x + s / 2)}" y="${f(y + s / 2)}" dominant-baseline="central" text-anchor="middle" font-family='${DISPLAY}' font-weight="700" font-size="${f(size)}" fill="#fff">${svgText(label)}</text></g>`;
}

/** A light seasonal drift across the box. */
function drift(m, w, h, rand) {
  const out = [];
  if (m === 12 || m <= 2) {
    for (let i = 0; i < 46; i++) out.push(`<circle cx="${f(rand() * w)}" cy="${f(rand() * h)}" r="${f(0.35 + rand() * 0.9)}" fill="#9aa3ad" opacity="${f(0.25 + rand() * 0.45)}"/>`);
  } else if (m <= 5) {
    const pink = m === 5 ? '#c9a0c8' : '#eaa8b4';
    for (let i = 0; i < 26; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const s = 1.2 + rand() * 1.8;
      out.push(`<path d="M0 0C${f(s)} ${f(-s * 0.8)} ${f(s * 2)} ${f(-s * 0.2)} ${f(s * 1.9)} ${f(s * 0.3)}L${f(s * 1.5)} ${f(s * 0.1)}L${f(s * 1.6)} ${f(s * 0.6)}C${f(s)} ${f(s * 0.9)} ${f(s * 0.2)} ${f(s * 0.6)} 0 0Z" fill="${pink}" opacity="${f(0.55 + rand() * 0.4)}" transform="translate(${f(x)} ${f(y)}) rotate(${f(rand() * 360)})"/>`);
    }
  } else if (m <= 8) {
    for (let i = 0; i < 38; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const l = 3 + rand() * 7;
      out.push(`<line x1="${f(x)}" y1="${f(y)}" x2="${f(x - l * 0.18)}" y2="${f(y + l)}" stroke="${AI}" stroke-width="${f(0.18 + rand() * 0.2)}" stroke-linecap="round" opacity="${f(0.25 + rand() * 0.35)}"/>`);
    }
  } else {
    const cols = ['#c8552f', '#d98c2b', '#a8432a'];
    for (let i = 0; i < 18; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const s = 1.4 + rand() * 1.6;
      const pts = [];
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        const r = k % 2 ? s * 0.42 : s;
        pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
      }
      out.push(`<path d="${poly(pts)}" fill="${cols[i % 3]}" opacity="${f(0.55 + rand() * 0.35)}" transform="rotate(${f(rand() * 70 - 35)} ${f(x)} ${f(y)})"/>`);
    }
  }
  return out.join('');
}

const defs = (uid, scale) => `<defs>${brushFilter(`${uid}b`, scale)}${brushFilter(`${uid}s`, scale * 0.35)}</defs>`;

function monthArt({ w, h, m, rtl, uid, model }) {
  const rand = rng(m * 7919 + 17);
  const R = h * 0.36;
  const cx = rtl ? w * 0.3 : w * 0.7;
  const cy = h * 0.5;
  const s = h * 0.15;
  const sx = rtl ? cx + R * 0.95 : cx - R * 0.95 - s;
  const label = model.loc.num(m);
  return svg(
    w,
    h,
    `${defs(uid, R * 0.06)}<rect width="${f(w)}" height="${f(h)}" fill="#fcfcfa"/>${drift(m, w, h, rand)}${enso(cx, cy, R, m * 13, uid)}${seal(sx, cy + R * 0.38, s, label, uid)}` +
      `<line x1="${f(w * 0.06)}" y1="${f(h - 0.3)}" x2="${f(w * 0.94)}" y2="${f(h - 0.3)}" stroke="${SUMI}" stroke-width=".2"/>`,
  );
}

function coverArt({ w, h, uid, model }) {
  const R = Math.min(w, h) * 0.3;
  const cx = w / 2;
  const cy = h * 0.47;
  const a = model.months[0];
  const label = model.loc.num(a.y);
  const s = R * 0.36;
  return svg(
    w,
    h,
    `${defs(uid, R * 0.06)}<rect width="${f(w)}" height="${f(h)}" fill="#fcfcfa"/>${enso(cx, cy, R, 41, uid)}${seal(cx + R * 0.78, cy + R * 0.62, s, label.length > 4 ? label.slice(-2) : label, uid)}`,
  );
}

/** A thin row of twelve dots with the month in vermilion: the year at a glance in one line. */
function band({ w, h, m, rtl }) {
  if (!m) return '';
  const r = h * 0.12;
  const gap = (w - 2 * r) / 11;
  const dots = Array.from({ length: 12 }, (_, i) => {
    const x = r + (rtl ? 11 - i : i) * gap;
    return i + 1 === m
      ? `<circle cx="${f(x)}" cy="${f(h / 2)}" r="${f(r * 1.5)}" fill="${SHU}"/>`
      : `<circle cx="${f(x)}" cy="${f(h / 2)}" r="${f(r * 0.55)}" fill="${SUMI}" opacity=".35"/>`;
  });
  return svg(w, h, `<line x1="${f(r)}" y1="${f(h / 2)}" x2="${f(w - r)}" y2="${f(h / 2)}" stroke="${SUMI}" stroke-width="${f(h * 0.012)}" opacity=".35"/>${dots.join('')}`, { preserve: 'xMidYMid meet' });
}

export default {
  id: 'washi',
  label: 'Japanese minimal',
  mood: 'Mincho serif, sumi ink on white, a brushed ensō and one vermilion seal. Calm and spacious.',
  fonts: ['Shippori+Mincho:wght@400;600;800', 'Zen+Kaku+Gothic+New:wght@400;500;700'],
  serif: true,
  wallArt: 0.4,
  coverArt: 0.66,
  art(o) {
    if (o.kind === 'band') return band(o);
    if (o.kind === 'cover') return coverArt(o);
    return monthArt(o);
  },
  css: `
.theme-washi{--paper:#fcfcfa;--ink:${SUMI};--muted:#7d7f84;--rule:#dcdcd8;--dot:#c4c4c0;--accent:${SHU};--hol:${SHU};--moon:#5c5f66;--tint:#f1f1ee;--tint-hol:#f9e6e1;
  --display:${DISPLAY};--text:${TEXT};--num:${DISPLAY}}
.theme-washi .note-h,.theme-washi .kd-h,.theme-washi .hcorner,.theme-washi .htitle{letter-spacing:.3em;font-weight:500}
.theme-washi .cover-text{text-align:center;padding-top:calc(var(--k)*4mm)}
.theme-washi .cover-year{font-size:1.1em;letter-spacing:.6em;color:var(--muted);padding-inline-start:.6em}
.theme-washi .cover-title{font-weight:600;font-size:3em;letter-spacing:.08em;margin-top:.35em}
.theme-washi .cover-sub{letter-spacing:.12em;margin-top:.9em}
.theme-washi .cover-months{justify-content:center;letter-spacing:.2em;gap:.3em 1.2em;margin-top:auto;padding-bottom:calc(var(--k)*2mm)}
.theme-washi.wall-cover .cover-text{display:flex;flex-direction:column}
.theme-washi .mhead{padding:1.1em 0 .8em;align-items:baseline}
.theme-washi .mname{font-weight:600;font-size:2.5em;letter-spacing:.06em}
.theme-washi .myear{font-family:var(--text);font-size:.85em;letter-spacing:.4em;color:var(--muted)}
.theme-washi .dow{font-size:.68em;letter-spacing:.2em;color:var(--muted);text-transform:none;border-bottom:.2mm solid var(--ink);padding-bottom:.6em}
.theme-washi .wk-h{border-bottom:.2mm solid var(--ink)}
.theme-washi .dow.sun,.theme-washi .mdow.sun{color:var(--accent)}
.theme-washi .dow.sat,.theme-washi .mdow.sat{color:${AI}}
.theme-washi .wk{color:var(--muted);font-size:.58em;padding-top:.9em}
.theme-washi .day{border-top:none;border-bottom:.15mm solid var(--rule);padding:.5em .45em}
.theme-washi .dn{font-weight:500;font-size:1.45em}
.theme-washi .day.out .dn{opacity:.22}
.theme-washi .day.sat .dn{color:${AI}}
.theme-washi .day.hol .dn,.theme-washi .day.sun .dn{color:var(--accent)}
.theme-washi .day.rng{background:#f0f1f4}
.theme-washi .day.rng-holiday{background:#fbece8}
.theme-washi .ev.k-birthday::before{border-color:var(--accent)}
.theme-washi .mfoot{border-top:none}
.theme-washi .mini-h{font-weight:600;letter-spacing:.12em}
.theme-washi .md.sat{color:${AI}}
.theme-washi .md.rng{background:#eceef2}
.theme-washi .md.rng-holiday{background:#f9e6e1}
.theme-washi .band{display:block;width:calc(var(--k)*34mm);height:calc(var(--k)*8mm);align-self:center}
.theme-washi .yhead{align-items:center;padding-bottom:calc(var(--k)*6mm)}
.theme-washi .ytitle{font-weight:600;letter-spacing:.06em}
.theme-washi .yyear{font-size:1.4em;letter-spacing:.5em;color:var(--accent)}
.theme-washi .ymonths{gap:calc(var(--k)*6mm) calc(var(--k)*8mm)}
.theme-washi .mini-grid{font-size:.74em}
.theme-washi .kd li{border-top-color:var(--rule)}
.theme-washi .kd-d{font-weight:600}
.theme-washi .whead,.theme-washi .dhead{border-bottom:.2mm solid var(--ink);align-items:center}
.theme-washi .wlabel{letter-spacing:.3em;color:var(--accent)}
.theme-washi .wrange{font-weight:600;letter-spacing:.04em}
.theme-washi .wyear{font-family:var(--text);font-size:.9em;letter-spacing:.4em;color:var(--muted)}
.theme-washi .wday,.theme-washi .wnotes{border-bottom-color:var(--rule)}
.theme-washi .wd-n{font-weight:500}
.theme-washi .wd-name{letter-spacing:.2em;color:var(--muted);text-transform:none}
.theme-washi .wday.sat .wd-n{color:${AI}}
.theme-washi .dnum{font-weight:500;font-size:4.6em}
.theme-washi .dwd{font-weight:600;letter-spacing:.06em}
.theme-washi .day-page.sat .dnum{color:${AI}}
.theme-washi .boxes li{border-radius:0;border-color:var(--rule);border-inline-start:.8mm solid var(--accent)}
.theme-washi .hours li{background:none}
.theme-washi .hmonth{font-weight:600;letter-spacing:.06em}
.theme-washi .hyear{font-family:var(--text);font-size:.9em;letter-spacing:.4em;color:var(--muted)}
.theme-washi .hhead{border-bottom:.2mm solid var(--ink);margin-bottom:calc(var(--k)*2mm);align-items:center}
.theme-washi .hd.sat b{color:${AI}}
.theme-washi .hname{border-top-color:var(--rule)}
.theme-washi .hc{border-top-color:var(--rule)}
.theme-washi .hc::after{width:46%;border-color:#c9c9c4}
.theme-washi .hc.we{background:#f4f4f1}
`,
};
