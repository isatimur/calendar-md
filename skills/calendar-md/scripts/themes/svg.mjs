// Small helpers for theme art. Art never contains user text: only shapes,
// and numbers that come from Intl (escaped all the same).

import { phaseJDE } from '../lib/moon.mjs';

/**
 * The Moon's age in lunations (0 new, 0.5 full) at noon UTC of day n,
 * from the true new moons of lib/moon.mjs. For art only.
 */
export function lunarAge(n) {
  const jd = n + 2440588; // noon UTC of day n
  let k = Math.floor((jd - 2451550.09766) / 29.530588861);
  while (phaseJDE(k + 1) <= jd) k++;
  while (phaseJDE(k) > jd) k--;
  const a = phaseJDE(k);
  return (jd - a) / (phaseJDE(k + 1) - a);
}

/** The lit part of a moon disc of radius r at age (0..1), as a path. Northern-hemisphere view. */
export function moonLit(cx, cy, r, age) {
  const lit = (1 - Math.cos(age * 2 * Math.PI)) / 2; // illuminated fraction
  if (lit < 0.02) return '';
  if (lit > 0.98) return `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/>`;
  const waxing = age < 0.5;
  const ex = Math.abs(1 - 2 * lit) * r; // terminator ellipse half-width
  const top = `${f(cx)} ${f(cy - r)}`;
  const bot = `${f(cx)} ${f(cy + r)}`;
  // Limb: the right half when waxing. Terminator bulges out past the middle when more than half is lit.
  const limbSweep = waxing ? 1 : 0;
  const termSweep = lit > 0.5 ? limbSweep : 1 - limbSweep;
  return `<path d="M${top}A${f(r)} ${f(r)} 0 0 ${limbSweep} ${bot}A${f(ex)} ${f(r)} 0 0 ${termSweep} ${top}Z"/>`;
}

/** mulberry32: a small seeded random generator, so the same month draws the same art. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number with at most two decimals, for compact SVG. */
export const f = (x) => String(Math.round(x * 100) / 100);

/** An <svg> that fills its box. */
export function svg(w, h, inner, { preserve = 'xMidYMid slice', cls = '' } = {}) {
  return `<svg${cls ? ` class="${cls}"` : ''} viewBox="0 0 ${f(w)} ${f(h)}" preserveAspectRatio="${preserve}" direction="ltr" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
}

/** Point on a circle, angle in degrees (0 = right, 90 = down). */
export function polar(cx, cy, r, deg) {
  const a = (deg * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

/** An SVG arc path from angle a0 to a1 (degrees, clockwise). */
export function arc(cx, cy, r, a0, a1) {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) % 360 > 180 ? 1 : 0;
  return `M${f(x0)} ${f(y0)}A${f(r)} ${f(r)} 0 ${large} 1 ${f(x1)} ${f(y1)}`;
}

/** Strip the few characters that could break SVG text. Intl output only. */
export const svgText = (s) => String(s).replace(/[<>&"']/g, '');

/** A polygon path through points [[x, y], ...]. */
export const poly = (pts) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

/** A smooth closed path through points (Catmull-Rom turned into cubic Béziers). */
export function smooth(pts) {
  const n = pts.length;
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + 'Z';
}

/** An irregular round blob: a circle with seeded wobble, for washes and berries. */
export function blob(cx, cy, r, rand, wobble = 0.18, points = 9) {
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const rr = r * (1 - wobble / 2 + rand() * wobble);
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return smooth(pts);
}

/** The full moons in the model's range, as day numbers, for theme art. */
export function fullMoons(model) {
  return [...model.moon].filter(([n, p]) => p === 'full' && n >= model.from && n <= model.to).map(([n]) => n);
}
