// Botanical: a watercolour herbarium drawn in SVG. An old-style serif and a
// clean sans, deep green ink. Every month grows its own branch: holly in
// January, blossom in April, roses in June, sunflowers in August, hips in
// November. Turbulence filters give the washes their soft, bleeding edges.

import { svg, f, rng, blob, svgText } from './svg.mjs';

const INK = '#22362c';
const ROSE = '#b0445f';
const DISPLAY = '"Cormorant Garamond","Cormorant",Garamond,"Noto Naskh Arabic","Noto Serif Hebrew","Noto Serif JP","Noto Serif SC",serif';
const TEXT = '"Karla","Helvetica Neue",Arial,"Noto Kufi Arabic","Noto Sans Hebrew","Noto Sans JP","Noto Sans SC",sans-serif';

// Per month: leaf colour, bloom colour, bloom kind.
const SEASON = {
  1: ['#4f7466', '#b8323f', 'berry'],
  2: ['#6a8a78', '#e9eef0', 'flower'],
  3: ['#76984f', '#f0bf3c', 'flower'],
  4: ['#6c9a66', '#f2a7ba', 'flower'],
  5: ['#5d8f5b', '#a88bcb', 'flower'],
  6: ['#4e7d4b', '#df5f7f', 'rose'],
  7: ['#5c8848', '#7e72c4', 'flower'],
  8: ['#6a8b3a', '#e8a62a', 'sun'],
  9: ['#7b8a46', '#5a3a6b', 'berry'],
  10: ['#b4652f', '#c8452c', 'berry'],
  11: ['#8a6c3e', '#c0392b', 'berry'],
  12: ['#3f6b57', '#c22f3f', 'berry'],
};

/** Mix a #rrggbb colour toward black (amt > 0) or white (amt < 0). */
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const to = amt > 0 ? 0 : 255;
  const a = Math.abs(amt);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * (1 - a) + to * a));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** Watercolour: a displaced, slightly blurred wash, and a sharper edge for the pigment ring. */
const defs = (uid, s) =>
  `<defs><filter id="${uid}w" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="${f(0.08 / s)}" numOctaves="4" seed="7" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="${f(2.2 * s)}" xChannelSelector="R" yChannelSelector="G" result="d"/><feGaussianBlur in="d" stdDeviation="${f(0.12 * s)}"/></filter>` +
  `<filter id="${uid}e" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="${f(0.3 / s)}" numOctaves="2" seed="11" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="${f(0.9 * s)}" xChannelSelector="R" yChannelSelector="G"/></filter></defs>`;

/** A washed shape: a pale fill, a second glaze, and a darker bleeding edge. */
function wash(d, color, uid, { op = 0.55, edge = 0.3, sw = 0.25, transform = '' } = {}) {
  const t = transform ? ` transform="${transform}"` : '';
  return `<g${t}><path d="${d}" fill="${color}" opacity="${f(op)}" filter="url(#${uid}w)"/>` +
    `<path d="${d}" fill="none" stroke="${shade(color, 0.25)}" stroke-width="${f(sw)}" opacity="${f(edge)}" filter="url(#${uid}e)"/></g>`;
}

function leaf(x, y, len, angle, color, uid, rand) {
  const w = len * (0.26 + rand() * 0.1);
  const d = `M0 0C${f(len * 0.25)} ${f(-w)} ${f(len * 0.72)} ${f(-w * 0.9)} ${f(len)} 0C${f(len * 0.7)} ${f(w * 0.8)} ${f(len * 0.28)} ${f(w)} 0 0Z`;
  const tone = shade(color, (rand() - 0.5) * 0.3);
  return wash(d, tone, uid, { op: 0.5 + rand() * 0.25, sw: len * 0.025, transform: `translate(${f(x)} ${f(y)}) rotate(${f(angle)})` }) +
    `<path d="M${f(len * 0.05)} 0Q${f(len * 0.5)} ${f(-w * 0.12)} ${f(len * 0.9)} 0" fill="none" stroke="${shade(tone, 0.35)}" stroke-width="${f(len * 0.018)}" opacity=".45" transform="translate(${f(x)} ${f(y)}) rotate(${f(angle)})"/>`;
}

function flower(x, y, r, color, uid, rand, petals = 5) {
  const out = [];
  const turn = rand() * 360;
  for (let i = 0; i < petals; i++) {
    const a = turn + (i * 360) / petals;
    const d = `M0 0C${f(r * 0.35)} ${f(-r * 0.55)} ${f(r * 1.05)} ${f(-r * 0.45)} ${f(r)} 0C${f(r * 1.05)} ${f(r * 0.45)} ${f(r * 0.35)} ${f(r * 0.55)} 0 0Z`;
    out.push(wash(d, color, uid, { op: 0.62, edge: 0.4, sw: r * 0.05, transform: `translate(${f(x)} ${f(y)}) rotate(${f(a)})` }));
  }
  out.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.2)}" fill="#c99a2e" opacity=".85" filter="url(#${uid}e)"/>`);
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2;
    out.push(`<circle cx="${f(x + Math.cos(a) * r * 0.3)}" cy="${f(y + Math.sin(a) * r * 0.3)}" r="${f(r * 0.045)}" fill="${INK}" opacity=".6"/>`);
  }
  return out.join('');
}

function rose(x, y, r, color, uid, rand) {
  const out = [wash(blob(x, y, r, rand, 0.25), color, uid, { op: 0.5, sw: r * 0.04 })];
  for (let i = 0; i < 4; i++) {
    const rr = r * (0.8 - i * 0.18);
    const a0 = rand() * 360;
    out.push(`<path d="M${f(x + rr * Math.cos(a0))} ${f(y + rr * Math.sin(a0))}A${f(rr)} ${f(rr * 0.85)} 0 1 1 ${f(x + rr * Math.cos(a0 + 4))} ${f(y + rr * Math.sin(a0 + 4))}" fill="none" stroke="${shade(color, 0.3)}" stroke-width="${f(r * 0.07)}" opacity=".5" filter="url(#${uid}e)"/>`);
  }
  out.push(wash(blob(x, y, r * 0.35, rand, 0.3), shade(color, 0.2), uid, { op: 0.6, sw: r * 0.03 }));
  return out.join('');
}

function sunflower(x, y, r, color, uid, rand) {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const a = (i * 360) / 16 + rand() * 8;
    const d = `M0 0C${f(r * 0.3)} ${f(-r * 0.2)} ${f(r * 0.85)} ${f(-r * 0.16)} ${f(r)} 0C${f(r * 0.85)} ${f(r * 0.16)} ${f(r * 0.3)} ${f(r * 0.2)} 0 0Z`;
    out.push(wash(d, color, uid, { op: 0.66, sw: r * 0.03, transform: `translate(${f(x)} ${f(y)}) rotate(${f(a)})` }));
  }
  out.push(wash(blob(x, y, r * 0.42, rand, 0.15), '#6b4a2b', uid, { op: 0.85, sw: r * 0.03 }));
  return out.join('');
}

function berries(x, y, r, color, uid, rand) {
  const out = [];
  const n = 5 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 1.6;
    const bx = x + Math.cos(a) * d;
    const by = y + Math.sin(a) * d;
    const br = r * (0.45 + rand() * 0.25);
    out.push(wash(blob(bx, by, br, rand, 0.12, 7), color, uid, { op: 0.72, sw: br * 0.08 }));
    out.push(`<circle cx="${f(bx - br * 0.3)}" cy="${f(by - br * 0.3)}" r="${f(br * 0.18)}" fill="#fff" opacity=".55"/>`);
  }
  return out.join('');
}

/** A curved stem from (x0, y0) to (x1, y1) with leaves along it and blooms near the tip. */
function branch(p0, c, p1, m, size, uid, rand) {
  const [leafC, bloomC, kind] = SEASON[m];
  const at = (t) => [
    (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0],
    (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1],
  ];
  const tangent = (t) => {
    const dx = 2 * (1 - t) * (c[0] - p0[0]) + 2 * t * (p1[0] - c[0]);
    const dy = 2 * (1 - t) * (c[1] - p0[1]) + 2 * t * (p1[1] - c[1]);
    return (Math.atan2(dy, dx) * 180) / Math.PI;
  };
  const out = [`<path d="M${f(p0[0])} ${f(p0[1])}Q${f(c[0])} ${f(c[1])} ${f(p1[0])} ${f(p1[1])}" fill="none" stroke="${shade(leafC, 0.35)}" stroke-width="${f(size * 0.05)}" stroke-linecap="round" opacity=".8" filter="url(#${uid}e)"/>`];
  let side = 1;
  for (let t = 0.12; t < 0.95; t += 0.09 + rand() * 0.05) {
    const [x, y] = at(t);
    const len = size * (1.05 - t * 0.55) * (0.85 + rand() * 0.3);
    out.push(leaf(x, y, len, tangent(t) + side * (38 + rand() * 22), leafC, uid, rand));
    side = -side;
  }
  const blooms = [];
  const tips = kind === 'sun' ? [1] : [1, 0.72, 0.45];
  for (const t of tips) {
    const [x, y] = at(t);
    const r = size * (kind === 'sun' ? 0.75 : kind === 'rose' ? 0.42 : kind === 'berry' ? 0.16 : 0.36) * (t === 1 ? 1 : 0.8);
    if (kind === 'berry') blooms.push(berries(x, y, r, bloomC, uid, rand));
    else if (kind === 'rose') blooms.push(rose(x, y, r, bloomC, uid, rand));
    else if (kind === 'sun') blooms.push(sunflower(x, y, r, bloomC, uid, rand));
    else blooms.push(flower(x, y, r, bloomC, uid, rand, m === 2 ? 3 : 5));
  }
  return out.join('') + blooms.join('');
}

function monthArt({ w, h, m, rtl, uid }) {
  const rand = rng(m * 104729 + 3);
  const s = h / 100;
  const [leafC, bloomC] = SEASON[m];
  // Two soft background washes, like a painter testing colours.
  const bg =
    wash(blob(w * 0.78, h * 0.42, h * 0.36, rand, 0.2, 11), shade(bloomC, -0.55), uid, { op: 0.35, edge: 0.15, sw: 0.3 }) +
    wash(blob(w * 0.2, h * 0.7, h * 0.28, rand, 0.2, 11), shade(leafC, -0.6), uid, { op: 0.3, edge: 0.12, sw: 0.3 });
  const size = h * 0.2;
  const art =
    branch([w * 0.02, h * 1.02], [w * 0.3, h * 0.1], [w * 0.62, h * 0.3], m, size, uid, rand) +
    branch([w * 1.0, h * 0.95], [w * 0.82, h * 0.45], [w * 0.86, h * 0.12], m, size * 0.85, uid, rand) +
    branch([w * 0.35, h * 1.05], [w * 0.42, h * 0.75], [w * 0.5, h * 0.62], m, size * 0.6, uid, rand);
  const body = `${defs(uid, s * 0.6)}<rect width="${f(w)}" height="${f(h)}" fill="#fcfbf8"/>${bg}${art}`;
  return svg(w, h, rtl ? `<g transform="translate(${f(w)} 0) scale(-1 1)">${body}</g>` : body);
}

function coverArt({ w, h, uid, model }) {
  const rand = rng(2027);
  const s = h / 100;
  const cx = w / 2;
  const cy = h * 0.52;
  const R = Math.min(w, h) * 0.34;
  const parts = [];
  // A wreath: twelve branches round the circle, one per month, in month order.
  for (let i = 0; i < 12; i++) {
    const m = (i % 12) + 1;
    const a0 = ((i / 12) * 360 - 90) * (Math.PI / 180);
    const a1 = a0 + (Math.PI * 2) / 12 * 1.15;
    const p0 = [cx + R * Math.cos(a0), cy + R * Math.sin(a0)];
    const p1 = [cx + R * Math.cos(a1), cy + R * Math.sin(a1)];
    const am = (a0 + a1) / 2;
    const c = [cx + R * 1.12 * Math.cos(am), cy + R * 1.12 * Math.sin(am)];
    parts.push(branch(p0, c, p1, m, R * 0.2, uid, rand));
  }
  const year = model.loc.num(model.months[0].y);
  const txt = `<text x="${f(cx)}" y="${f(cy)}" dominant-baseline="central" text-anchor="middle" font-family='${DISPLAY}' font-style="italic" font-weight="500" font-size="${f(R * 0.5)}" fill="${INK}">${svgText(year)}</text>`;
  const bg = wash(blob(cx, cy, R * 0.72, rand, 0.15, 13), '#e9efe6', uid, { op: 0.8, edge: 0.15, sw: 0.3 });
  return svg(w, h, `${defs(uid, s * 0.6)}<rect width="${f(w)}" height="${f(h)}" fill="#fcfbf8"/>${bg}${parts.join('')}${txt}`);
}

function band({ w, h, m, rtl, uid }) {
  if (!m) return '';
  const rand = rng(m * 31);
  const body = `${defs(uid, 0.25)}${branch([w * 0.04, h * 0.6], [w * 0.5, h * 0.2], [w * 0.94, h * 0.5], m, h * 0.42, uid, rand)}`;
  return svg(w, h, rtl ? `<g transform="translate(${f(w)} 0) scale(-1 1)">${body}</g>` : body, { preserve: 'xMidYMid meet' });
}

export default {
  id: 'botanical',
  label: 'Botanical watercolour',
  mood: 'Cormorant serif, deep green ink and a hand-painted branch for every month. Warm, made for a kitchen wall.',
  fonts: ['Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500', 'Karla:wght@400;500;700'],
  serif: true,
  wallArt: 0.42,
  coverArt: 0.68,
  art(o) {
    if (o.kind === 'band') return band(o);
    if (o.kind === 'cover') return coverArt(o);
    return monthArt(o);
  },
  css: `
.theme-botanical{--paper:#fcfbf8;--ink:${INK};--muted:#6f7a72;--rule:#d9ddd5;--dot:#bfc7bd;--accent:${ROSE};--hol:${ROSE};--moon:#4b6457;--tint:#eef2ea;--tint-hol:#f7e4e8;
  --display:${DISPLAY};--text:${TEXT}}
.theme-botanical .note-h,.theme-botanical .kd-h,.theme-botanical .hcorner,.theme-botanical .htitle{font-family:var(--display);font-style:italic;text-transform:none;letter-spacing:.02em;font-size:1.05em;color:var(--accent)}
.theme-botanical.wall-cover .cover-text{text-align:center;padding-top:calc(var(--k)*3mm)}
.theme-botanical .cover-year{display:none}
.theme-botanical .cover-title{font-weight:500;font-size:3.6em;line-height:1}
.theme-botanical .cover-sub{font-family:var(--display);font-style:italic;font-size:1.35em;margin-top:.3em}
.theme-botanical .cover-months{justify-content:center;font-family:var(--display);font-style:italic;text-transform:none;letter-spacing:.02em;font-size:1em;gap:.2em .9em}
.theme-botanical .mhead{padding:.5em 0 .5em;align-items:baseline}
.theme-botanical .mname{font-weight:500;font-size:3em;font-style:italic}
.theme-botanical .myear{font-weight:500;font-size:1.6em;color:var(--accent)}
.theme-botanical .dow{text-transform:none;letter-spacing:.02em;font-family:var(--display);font-style:italic;font-size:.95em;color:var(--muted);text-align:center}
.theme-botanical .dow.sun{color:var(--accent)}
.theme-botanical .wk-h{font-family:var(--display);font-style:italic;text-transform:none}
.theme-botanical .wk{font-family:var(--display);font-style:italic;font-size:.72em}
.theme-botanical .mgrid{gap:.6mm}
.theme-botanical .day{border:none;border-radius:calc(var(--k)*1.2mm);background:#f3f5f0;padding:.4em .5em}
.theme-botanical .day.we{background:#edf1e9}
.theme-botanical .day.out{background:none}
.theme-botanical .day.out .dn{opacity:.25}
.theme-botanical .dn{font-family:var(--display);font-weight:600;font-size:1.6em}
.theme-botanical .day.rng{background:#e3ebdc}
.theme-botanical .day.rng-holiday,.theme-botanical .day.hol{background:#f7e4e8}
.theme-botanical .evs{font-size:.68em}
.theme-botanical .mfoot{border-top:none}
.theme-botanical .mini-h{font-style:italic;font-weight:600;font-size:1.05em}
.theme-botanical .md{font-family:var(--text)}
.theme-botanical .md.rng{background:#e3ebdc}
.theme-botanical .md.rng-holiday{background:#f7e4e8}
.theme-botanical .md.ev::after{background:${INK}}
.theme-botanical .band{display:block;width:calc(var(--k)*44mm);height:calc(var(--k)*10.3mm);align-self:center}
.theme-botanical .yhead{align-items:center;border-bottom:.2mm solid var(--rule)}
.theme-botanical .ytitle{font-weight:500;font-style:italic;font-size:2.6em}
.theme-botanical .yyear{font-weight:500;font-size:2.6em;color:var(--accent)}
.theme-botanical .ymonths{padding-top:calc(var(--k)*2mm)}
.theme-botanical .kd-d{font-family:var(--display);font-size:1.15em}
.theme-botanical .kd-m{font-family:var(--display);font-style:italic}
.theme-botanical .whead,.theme-botanical .dhead{border-bottom:.2mm solid var(--rule);align-items:center}
.theme-botanical .wlabel{font-family:var(--display);font-style:italic;text-transform:none;letter-spacing:.02em;font-size:1.05em}
.theme-botanical .wrange{font-weight:500;font-size:2.2em}
.theme-botanical .wyear{color:var(--accent)}
.theme-botanical .wd-n{font-weight:600;font-size:2.2em}
.theme-botanical .wd-name{font-family:var(--display);font-style:italic;text-transform:none;letter-spacing:.02em;font-size:1.05em}
.theme-botanical .dnum{font-weight:600}
.theme-botanical .dwd{font-style:italic;font-weight:500;font-size:2em}
.theme-botanical .boxes li{border-radius:999px;border-color:var(--rule);background:#f3f5f0}
.theme-botanical .checks li::before{border-radius:50%}
.theme-botanical .hmonth{font-style:italic;font-weight:500;font-size:2.8em}
.theme-botanical .hyear{color:var(--accent)}
.theme-botanical .hhead{align-items:center;border-bottom:.2mm solid var(--rule);margin-bottom:calc(var(--k)*2mm)}
.theme-botanical .hd b{font-family:var(--display);font-size:1.25em}
.theme-botanical .hname{font-family:var(--display);font-size:1.1em}
.theme-botanical .hc::after{width:58%;border-color:#b9c4b6;background:#fcfbf8}
.theme-botanical .hc.we{background:#eef2ea}
`,
};
