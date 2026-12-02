// Render a calendar document to one self-contained HTML file.
// The output is print-ready: @page matches the paper, every page is one
// ".sheet", and a small inline script hides event labels that do not fit a
// day cell (it shows "+2" instead) and sets data-fit on <html> for the checks.

import { esc, scriptsIn } from './text.mjs';
import { PAPERS, DEFAULT_PAPER, pageSize } from './papers.mjs';
import { buildModel, sheetCount, LAYOUTS } from './model.mjs';
import { buildSheets } from './layouts.mjs';
import { THEMES, THEME_IDS, DEFAULT_THEME } from '../themes/index.mjs';

const BASE_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
[hidden]{display:none!important}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-text-size-adjust:100%}
body{background:#cdcdc8;display:flex;flex-wrap:wrap;gap:36px;justify-content:center;align-items:flex-start;padding:36px 12px}
.sheet{--pad:calc(var(--k)*8mm);--lh:calc(var(--k)*6.2mm);position:relative;flex:none;width:var(--w);height:var(--h);overflow:hidden;display:flex;flex-direction:column;
  padding:var(--pad);background:var(--paper);color:var(--ink);font-family:var(--text);font-size:calc(var(--k)*8pt);line-height:1.25;
  box-shadow:0 1px 2px rgba(0,0,0,.1),0 18px 40px rgba(0,0,0,.18);overflow-wrap:break-word;font-variant-numeric:lining-nums;font-kerning:normal}
.sheet>*{flex:none;min-width:0}
.sheet ul,.sheet ol{list-style:none}
.sheet h1,.sheet h2,.sheet h3{font-weight:inherit;font-size:inherit}
.sheet svg{display:block}
.sheet img{display:block;width:100%;height:100%;object-fit:cover}
.moon{width:1em;height:1em;flex:none;color:var(--moon,var(--muted))}
.lines{flex:1 1 auto;min-height:0;background:repeating-linear-gradient(to bottom,transparent 0,transparent calc(var(--lh) - .22mm),var(--rule) calc(var(--lh) - .22mm),var(--rule) var(--lh))}
.lines.dots{background:radial-gradient(circle,var(--dot,var(--rule)) .3mm,transparent .36mm) 0 0/var(--lh) var(--lh)}
.note-h{font-size:.74em;text-transform:uppercase;letter-spacing:.12em;color:var(--muted);margin-bottom:.45em}
.band{display:none}
.art{position:relative;overflow:hidden}
.art>svg{width:100%;height:100%}

/* events */
.evs{flex:1 1 auto;min-height:0;overflow:hidden;margin-top:.25em;font-size:.66em;line-height:1.16}
.evs li{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;margin-top:.18em;hyphens:auto}
.evs li.more{display:block;color:var(--muted);font-weight:600}
.ev.k-holiday{color:var(--hol)}
.ev.k-birthday::before{content:"";display:inline-block;width:.6em;height:.6em;border:.22mm solid currentColor;border-radius:50%;margin-inline-end:.3em;vertical-align:-.02em}

/* wall: cover */
.wall-cover .cover-art{flex:0 0 var(--cover-h);height:var(--cover-h);margin:calc(var(--pad)*-1) calc(var(--pad)*-1) 0}
.cover-text{flex:1 1 auto;min-height:0;overflow:hidden;padding-top:calc(var(--k)*7mm)}
.cover-year{font-family:var(--display);font-size:1.5em;letter-spacing:.06em}
.cover-title{font-family:var(--display);font-size:3.4em;line-height:1.02;margin-top:.1em}
.cover-sub{margin-top:.55em;font-size:1.1em;color:var(--muted)}
.cover-months{display:flex;flex-wrap:wrap;gap:.25em 1.1em;margin-top:calc(var(--k)*6mm);font-size:.78em;text-transform:uppercase;letter-spacing:.12em;color:var(--muted)}

/* wall: month */
.wall-month .art{flex:0 0 var(--art-h);height:var(--art-h);margin:calc(var(--pad)*-1) calc(var(--pad)*-1) 0}
.mhead{display:flex;align-items:baseline;gap:.5em;padding:.8em 0 .55em}
.mnum,.mtitle{display:none}
.mname{font-family:var(--display);font-size:2.6em;line-height:1}
.myear{margin-inline-start:auto;font-family:var(--display);font-size:1.3em}
.mgrid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:calc(var(--k)*5mm) repeat(7,minmax(0,1fr));grid-template-rows:auto repeat(var(--rows),minmax(0,1fr))}
.mgrid.no-wk{grid-template-columns:repeat(7,minmax(0,1fr))}
.dow,.wk-h{font-size:.74em;padding:.35em .45em;text-transform:uppercase;letter-spacing:.08em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wk-h{color:var(--muted);padding-inline:0}
.wk{font-size:.62em;color:var(--muted);padding-top:.7em}
.day{display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden;padding:.35em .45em;border-top:.2mm solid var(--rule)}
.dh{display:flex;align-items:center;gap:.4em}
.dn{font-family:var(--num,var(--display));font-size:1.35em;line-height:1}
.day .moon{width:.9em;height:.9em}
.day.out .dn{opacity:.3}
.day.hol .dn,.day.sun .dn{color:var(--hol)}
.day.rng{background:var(--tint)}
.day.rng-holiday{background:var(--tint-hol)}
.mfoot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:calc(var(--k)*7mm);height:calc(var(--h)*.13);padding-top:calc(var(--k)*3.5mm)}
.mnote{display:flex;flex-direction:column;min-height:0;overflow:hidden}
.note-t{font-size:.8em;line-height:1.35;overflow:hidden}
.mminis{display:flex;gap:calc(var(--k)*5mm);min-height:0}
.mminis .mini{width:calc(var(--k)*27mm)}

/* mini month */
.mini{display:flex;flex-direction:column;min-height:0;min-width:0}
.mini-h{font-family:var(--display);font-size:.95em;margin-bottom:.3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.mini-grid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));grid-template-rows:auto repeat(6,minmax(0,1fr));font-size:.72em;text-align:center;align-items:center;line-height:1}
.mini-grid.wk{grid-template-columns:minmax(0,.85fr) repeat(7,minmax(0,1fr))}
.mdow{font-size:.86em;color:var(--muted);padding-bottom:.35em}
.mw{font-size:.74em;color:var(--muted);opacity:.8}
.md{position:relative;align-self:stretch;display:flex;align-items:center;justify-content:center;font-family:var(--num,var(--text))}
.md.hol,.md.sun{color:var(--hol)}
.md.ev::after{content:"";position:absolute;bottom:4%;left:50%;width:.34em;height:.34em;margin-left:-.17em;border-radius:50%;background:var(--accent)}
.md.bd::before{content:"";position:absolute;top:50%;left:50%;width:1.75em;height:1.75em;margin:-.875em 0 0 -.875em;border:.22mm solid var(--accent);border-radius:50%}
.md.rng{background:var(--tint)}
.md.rng-holiday{background:var(--tint-hol)}
.md.hol{font-weight:700}

/* year */
.yhead{display:flex;align-items:flex-end;gap:1em;padding-bottom:calc(var(--k)*4.5mm)}
.yhead-t{flex:1 1 auto;min-width:0}
.ytitle{font-family:var(--display);font-size:2.3em;line-height:1.05}
.ysub{margin-top:.35em;color:var(--muted)}
.yyear{font-family:var(--display);font-size:2.3em;line-height:1;white-space:nowrap}
.ybody{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 22%;gap:calc(var(--k)*7mm)}
.portrait .ybody{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) 22%;gap:calc(var(--k)*5mm)}
.ybody.no-dates{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.ymonths{display:grid;grid-template-columns:repeat(var(--cols),minmax(0,1fr));grid-template-rows:repeat(var(--yrows),minmax(0,1fr));gap:calc(var(--k)*4.5mm) calc(var(--k)*6mm);min-height:0}
.ydates{display:flex;flex-direction:column;min-height:0;overflow:hidden}
.kd-h{font-size:.74em;text-transform:uppercase;letter-spacing:.12em;margin-bottom:.5em;color:var(--muted)}
.kd{flex:1 1 auto;min-height:0;overflow:hidden;font-size:.8em}
.portrait .kd{columns:3;column-gap:calc(var(--k)*6mm);column-fill:auto}
.kd li{display:grid;grid-template-columns:3.4em 3.6em minmax(0,1fr);gap:.4em;padding:.3em 0;border-top:.2mm solid var(--rule);align-items:baseline;break-inside:avoid}
.kd li.more{display:block;color:var(--muted);font-weight:600}
.kd-d{font-family:var(--num,var(--display));font-weight:600;white-space:nowrap}
.kd-m{color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.kd .k-holiday .kd-l{color:var(--hol)}

/* weekly */
.whead{display:flex;align-items:flex-end;gap:1em;padding-bottom:calc(var(--k)*3mm);border-bottom:.3mm solid var(--ink)}
.whead-t{flex:1 1 auto;min-width:0}
.wlabel{font-size:.78em;text-transform:uppercase;letter-spacing:.12em;color:var(--accent)}
.wrange{font-family:var(--display);font-size:1.9em;line-height:1.08}
.wyear{font-family:var(--display);font-size:1.3em;white-space:nowrap}
.wdays{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(4,minmax(0,1fr));grid-auto-flow:column;column-gap:calc(var(--k)*6mm)}
.week-spread .wdays{grid-template-columns:minmax(0,1fr);grid-auto-flow:row}
.wday,.wnotes{display:flex;flex-direction:column;min-height:0;min-width:0;overflow:hidden;padding-top:.55em;border-bottom:.2mm solid var(--rule)}
.wd-h{display:flex;align-items:baseline;gap:.5em}
.wd-n{font-family:var(--num,var(--display));font-size:2em;line-height:1}
.wd-name{flex:0 1 auto;font-size:.82em;text-transform:uppercase;letter-spacing:.1em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wd-h .moon{width:1.05em;height:1.05em;align-self:center}
.wday .evs{flex:0 1 auto;max-height:46%;font-size:.8em}
.wday .lines{margin-top:.35em}
.wday.hol .wd-n,.wday.sun .wd-n{color:var(--hol)}
.wday.rng .wd-name{color:var(--accent)}
.wnotes .lines{margin-bottom:.4em}

/* daily */
.dhead{display:flex;align-items:center;gap:calc(var(--k)*4mm);padding-bottom:calc(var(--k)*3.5mm);border-bottom:.3mm solid var(--ink)}
.dnum{font-family:var(--num,var(--display));font-size:4.4em;line-height:.85}
.dtext{flex:1 1 auto;min-width:0}
.dwd{font-family:var(--display);font-size:1.6em;line-height:1.1}
.dmy{color:var(--muted);margin-top:.15em}
.dmeta{display:flex;flex-direction:column;align-items:flex-end;gap:.25em;font-size:.78em;color:var(--muted);white-space:nowrap}
.dmeta .moon{width:1.5em;height:1.5em}
.day-page.hol .dnum,.day-page.sun .dnum{color:var(--hol)}
.devs{display:flex;flex-wrap:wrap;gap:.2em 1.2em;padding:.6em 0 0;font-size:.9em;max-height:calc(var(--k)*15mm);overflow:hidden}
.devs li{display:block;line-height:1.5}
.devs li.more{color:var(--muted)}
.dbody{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:calc(var(--k)*7mm);padding-top:calc(var(--k)*4mm)}
.sched,.dside,.todo,.dnotes{display:flex;flex-direction:column;min-height:0}
.hours{flex:1 1 auto;min-height:0;display:grid;grid-template-rows:repeat(var(--hrs),minmax(0,1fr))}
.hours li{position:relative;border-top:.2mm solid var(--rule);background:linear-gradient(to right,var(--rule) 50%,transparent 0) 0 50%/calc(var(--k)*1.6mm) .2mm repeat-x}
.hr{display:inline-block;font-size:.74em;color:var(--muted);padding:.25em .4em 0 0;background:var(--paper)}
.dside{gap:calc(var(--k)*5mm)}
.boxes{display:grid;gap:calc(var(--k)*1.6mm)}
.boxes li{height:calc(var(--k)*7mm);border:.22mm solid var(--rule);border-radius:calc(var(--k)*1mm)}
.todo,.dnotes{flex:1 1 0}
.checks{flex:1 1 auto;min-height:0;display:grid;grid-template-rows:repeat(7,minmax(0,1fr))}
.checks li{display:flex;align-items:center;border-bottom:.2mm solid var(--rule)}
.checks li::before{content:"";width:.95em;height:.95em;border:.22mm solid var(--muted);border-radius:.18em}

/* habits */
.hhead{display:flex;align-items:flex-end;gap:1em;padding-bottom:calc(var(--k)*3.5mm)}
.hhead-t{flex:1 1 auto;min-width:0}
.htitle{font-size:.78em;text-transform:uppercase;letter-spacing:.12em;color:var(--muted)}
.hmonth{font-family:var(--display);font-size:2.4em;line-height:1}
.hyear{font-family:var(--display);font-size:1.4em}
.hgrid{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:minmax(0,22%) repeat(var(--days),minmax(0,1fr));grid-template-rows:auto repeat(var(--rows),minmax(0,1fr))}
.hcorner{font-size:.72em;text-transform:uppercase;letter-spacing:.1em;color:var(--muted);align-self:end;padding-bottom:.45em}
.hd{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;font-size:.7em;padding-bottom:.4em;line-height:1.15}
.hd b{font-weight:600;font-family:var(--num,var(--text))}
.hd i{font-style:normal;color:var(--muted);font-size:.85em}
.hd.hol b,.hd.sun b{color:var(--hol)}
.hname{display:flex;align-items:center;border-top:.2mm solid var(--rule);padding-inline-end:.6em;font-size:.9em;line-height:1.15;overflow:hidden}
.hc{display:flex;align-items:center;justify-content:center;border-top:.2mm solid var(--rule)}
.hc::after{content:"";width:64%;aspect-ratio:1;max-height:72%;border:.22mm solid var(--rule);border-radius:50%}
.hc.we{background:var(--tint)}
.hfoot{display:flex;height:calc(var(--h)*.15);padding-top:calc(var(--k)*4mm)}
.hfoot .mnote{flex:1 1 auto}

/* preview */
.preview{display:flex;flex-direction:column;align-items:center;gap:12px}
.preview .sheets{display:flex;gap:24px;zoom:var(--zoom,.5)}
.preview figcaption{font:500 15px/1.3 system-ui,-apple-system,"Segoe UI",sans-serif;color:#26282c}
.preview figcaption span{color:#5f6368;font-weight:400}
@media print{
  html,body{width:var(--page-w)}
  body{display:block;background:none;padding:0}
  .sheet{box-shadow:none;break-after:page;page-break-after:always}
  .sheet:last-of-type{break-after:auto;page-break-after:auto}
}`;

// Hide trailing event labels that do not fit their box (show "+n"), then
// check that no page or grid overflows. Runs again after fonts load and
// before printing. Writes data-fit and data-hidden on <html>.
const FIT_SCRIPT = `(function(){var html=document.documentElement,nf;try{nf=new Intl.NumberFormat(html.getAttribute('data-locale')||'en')}catch(e){nf=new Intl.NumberFormat('en')}
function over(b){return b.scrollHeight>b.clientHeight+1||b.scrollWidth>b.clientWidth+1}
function fit(){var hidden=0,bad=0;document.querySelectorAll('.fit').forEach(function(box){box.querySelectorAll('li.more').forEach(function(m){m.remove()});var items=box.querySelectorAll('li');items.forEach(function(li){li.hidden=false});if(!over(box))return;var more=document.createElement('li');more.className='more';box.appendChild(more);var cut=0,n=items.length;while(cut<n&&over(box)){cut++;items[n-cut].hidden=true;more.textContent='+'+nf.format(cut)}hidden+=cut;if(over(box))bad++;});
document.querySelectorAll('.sheet,[data-box]').forEach(function(b){if(over(b))bad++});html.setAttribute('data-hidden',String(hidden));html.setAttribute('data-fit',bad?'overflow':'ok');}
fit();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fit);addEventListener('load',fit);addEventListener('beforeprint',fit);})();`;

const SCRIPT_FONTS = {
  arabic: ['Noto+Kufi+Arabic:wght@400;600;800', 'Noto+Naskh+Arabic:wght@400;600;700'],
  hebrew: ['Noto+Sans+Hebrew:wght@400;600;800', 'Noto+Serif+Hebrew:wght@400;600;800'],
  jp: ['Noto+Sans+JP:wght@400;500;700', 'Noto+Serif+JP:wght@400;600;700'],
  cjk: ['Noto+Sans+SC:wght@400;500;700', 'Noto+Serif+SC:wght@400;600;700'],
  kr: ['Noto+Sans+KR:wght@400;500;700', 'Noto+Serif+KR:wght@400;600;700'],
};

function pickTheme(id) {
  const theme = THEMES[id];
  if (!theme) throw new Error(`unknown theme "${id}"; use one of: ${THEME_IDS.join(', ')}`);
  return theme;
}

function pickPaper(id) {
  if (!PAPERS[id]) throw new Error(`unknown paper "${id}"; use one of: ${Object.keys(PAPERS).join(', ')}`);
  return id;
}

/** All the text on the pages, to decide which script fonts to load. */
function allText(model) {
  const { doc, loc } = model;
  const names = [1, 2, 3].map((m) => loc.month(m)).join(' ') + loc.weekday(1) + loc.words.notes;
  const evs = model.events.map((e) => e.label).join(' ');
  const notes = Object.values(doc.month_notes && typeof doc.month_notes === 'object' ? doc.month_notes : {}).join(' ');
  return [doc.title, doc.subtitle, names, evs, model.habits.join(' '), notes].join(' ');
}

function fontLink(themes, model) {
  const scripts = scriptsIn(allText(model));
  const families = [...new Set(themes.flatMap((t) => [...(t.fonts || []), ...[...scripts].map((s) => SCRIPT_FONTS[s][t.serif ? 1 : 0])]))];
  if (!families.length) return '';
  return `<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&amp;')}&amp;display=swap">`;
}

/** Page geometry for a model: size in mm, orientation and the type scale k (A5 short side = 1). */
function geometry(model, paperId) {
  const doc = model.doc;
  const orientation = doc.orientation === 'portrait' || doc.orientation === 'landscape' ? doc.orientation : LAYOUTS[model.layout].orientation;
  const { w, h } = pageSize(paperId, orientation);
  return { w, h, k: Math.min(w, h) / 148, orientation };
}

/** The pages of one theme. */
function themedSheets(model, theme, page, { limit } = {}) {
  let uid = 0;
  const rtl = model.loc.dir === 'rtl';
  const ctx = {
    page,
    box(kind) {
      if (kind === 'cover') return { w: page.w, h: page.h * (theme.coverArt ?? 0.62) };
      if (kind === 'month') return { w: page.w, h: page.h * (theme.wallArt ?? 0.4) };
      return { w: 60 * page.k, h: 14 * page.k };
    },
    art(opts) {
      if (!theme.art) return '';
      return theme.art({ ...opts, uid: `${theme.id}${uid++}`, rtl, model });
    },
    sheet(cls, inner, { month } = {}) {
      const mm = (x) => `${Math.round(x * 100) / 100}mm`;
      const style = `--w:${page.w}mm;--h:${page.h}mm;--k:${page.k.toFixed(4)};--art-h:${mm(this.box('month').h)};--cover-h:${mm(this.box('cover').h)}`;
      return `<section class="sheet theme-${theme.id} layout-${model.layout} ${page.orientation} ${cls}${rtl ? ' rtl' : ''}${month ? ` m${month}` : ''}" style="${style}">\n${inner}\n</section>`;
    },
  };
  const sheets = buildSheets(model, ctx);
  return limit ? sheets.slice(0, limit) : sheets;
}

function pageHtml({ model, themes, page, body, webfonts }) {
  const { loc, doc } = model;
  return `<!doctype html>
<html lang="${esc(loc.tag)}" dir="${loc.dir}" data-fit="pending" data-locale="${esc(loc.tag)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(doc.title)}</title>
${webfonts ? fontLink(themes, model) : ''}
<style>
@page{size:${page.w}mm ${page.h}mm;margin:0}
:root{--page-w:${page.w}mm;--page-h:${page.h}mm}
${BASE_CSS}
${themes.map((t) => t.css).join('\n')}
</style>
</head>
<body>
${body}
<script>${FIT_SCRIPT}</script>
</body>
</html>
`;
}

/** Render every page of the calendar. Options override the document's theme, paper and layout. */
export function renderCalendar(doc, { theme, paper, layout, webfonts = true } = {}) {
  const t = pickTheme(theme || doc.theme || DEFAULT_THEME);
  const p = pickPaper(paper || doc.paper || DEFAULT_PAPER);
  const model = buildModel(doc, { layout });
  const page = geometry(model, p);
  return pageHtml({ model, themes: [t], page, body: themedSheets(model, t, page).join('\n'), webfonts });
}

/** Themes to show when the user has not named any: the document's own, then two that suit the layout. */
export const PREVIEW_PICKS = {
  wall: ['botanical', 'bauhaus', 'washi'],
  year: ['swiss', 'washi', 'journal'],
  weekly: ['journal', 'swiss', 'washi'],
  daily: ['journal', 'washi', 'swiss'],
  habits: ['journal', 'bauhaus', 'swiss'],
};

export function previewThemes(doc, layout) {
  const lay = layout || doc.layout || 'wall';
  const picks = [...(THEMES[doc.theme] ? [doc.theme] : []), ...(PREVIEW_PICKS[lay] || PREVIEW_PICKS.wall)];
  return [...new Set(picks)].slice(0, 3);
}

/** The first pages in several themes side by side, for the user to pick one. */
export function renderPreview(doc, { themes, paper, layout, webfonts = true } = {}) {
  const model = buildModel(doc, { layout });
  const list = (themes && themes.length ? themes : previewThemes(doc, model.layout)).map(pickTheme);
  const p = pickPaper(paper || doc.paper || DEFAULT_PAPER);
  const page = geometry(model, p);
  // A wall calendar shows its cover and first month; a weekly spread its two facing pages.
  const limit = model.layout === 'wall' || (model.layout === 'weekly' && model.spread) ? 2 : 1;
  const body = list
    .map((t) => `<figure class="preview"><div class="sheets">${themedSheets(model, t, page, { limit }).join('\n')}</div><figcaption>${esc(t.id)} <span>· ${esc(t.label)}</span></figcaption></figure>`)
    .join('\n');
  return pageHtml({ model, themes: list, page, body, webfonts });
}

/** How many pages the calendar prints to. */
export function countSheets(doc, { layout } = {}) {
  return sheetCount(buildModel(doc, { layout }));
}
