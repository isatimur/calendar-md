// Moon phases. The algorithm is from Jean Meeus, "Astronomical Algorithms"
// (2nd ed., 1998), chapter 49 "Phases of the Moon": the mean phase plus the
// periodic terms for the Sun's and Moon's anomalies, the Moon's argument of
// latitude and the ascending node. We leave out the fourteen small planetary
// terms (each under 0.0004 day) and the TT-UT difference (about a minute).
// The result is within a few minutes of the published times, far inside the
// one-day resolution of a printed calendar. test/moon.test.mjs checks it
// against Meeus's worked example and published eclipse dates.

import { DAY_MS, dayNum } from './dates.mjs';

export const PHASES = ['new', 'first', 'full', 'last'];

const RAD = Math.PI / 180;
const sin = (deg) => Math.sin(deg * RAD);
const cos = (deg) => Math.cos(deg * RAD);

/**
 * Julian Ephemeris Day of a true phase. k counts lunations from the new moon
 * of 6 January 2000: an integer for a new moon, +0.25 first quarter,
 * +0.5 full moon, +0.75 last quarter.
 */
export function phaseJDE(k) {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T2 - 0.00000015 * T3 + 0.00000000073 * T4;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const M = 2.5534 + 29.1053567 * k - 0.0000014 * T2 - 0.00000011 * T3;
  const Mp = 201.5643 + 385.81693528 * k + 0.0107582 * T2 + 0.00001238 * T3 - 0.000000058 * T4;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T2 - 0.00000227 * T3 + 0.000000011 * T4;
  const O = 124.7746 - 1.56375588 * k + 0.0020672 * T2 + 0.00000215 * T3;
  const phase = Math.round((k - Math.floor(k)) * 4) % 4;

  if (phase === 0 || phase === 2) {
    const full = phase === 2;
    jde +=
      (full ? -0.40614 : -0.4072) * sin(Mp) +
      (full ? 0.17302 : 0.17241) * E * sin(M) +
      (full ? 0.01614 : 0.01608) * sin(2 * Mp) +
      (full ? 0.01043 : 0.01039) * sin(2 * F) +
      (full ? 0.00734 : 0.00739) * E * sin(Mp - M) -
      (full ? 0.00515 : 0.00514) * E * sin(Mp + M) +
      (full ? 0.00209 : 0.00208) * E * E * sin(2 * M) -
      0.00111 * sin(Mp - 2 * F) -
      0.00057 * sin(Mp + 2 * F) +
      0.00056 * E * sin(2 * Mp + M) -
      0.00042 * sin(3 * Mp) +
      0.00042 * E * sin(M + 2 * F) +
      0.00038 * E * sin(M - 2 * F) -
      0.00024 * E * sin(2 * Mp - M) -
      0.00017 * sin(O) -
      0.00007 * sin(Mp + 2 * M) +
      0.00004 * sin(2 * Mp - 2 * F) +
      0.00004 * sin(3 * M) +
      0.00003 * sin(Mp + M - 2 * F) +
      0.00003 * sin(2 * Mp + 2 * F) -
      0.00003 * sin(Mp + M + 2 * F) +
      0.00003 * sin(Mp - M + 2 * F) -
      0.00002 * sin(Mp - M - 2 * F) -
      0.00002 * sin(3 * Mp + M) +
      0.00002 * sin(4 * Mp);
  } else {
    jde +=
      -0.62801 * sin(Mp) +
      0.17172 * E * sin(M) -
      0.01183 * E * sin(Mp + M) +
      0.00862 * sin(2 * Mp) +
      0.00804 * sin(2 * F) +
      0.00454 * E * sin(Mp - M) +
      0.00204 * E * E * sin(2 * M) -
      0.0018 * sin(Mp - 2 * F) -
      0.0007 * sin(Mp + 2 * F) -
      0.0004 * sin(3 * Mp) -
      0.00034 * E * sin(2 * Mp - M) +
      0.00032 * E * sin(M + 2 * F) +
      0.00032 * E * sin(M - 2 * F) -
      0.00028 * E * E * sin(Mp + 2 * M) +
      0.00027 * E * sin(2 * Mp + M) -
      0.00017 * sin(O) -
      0.00005 * sin(Mp - M - 2 * F) +
      0.00004 * sin(2 * Mp + 2 * F) -
      0.00004 * sin(Mp + M + 2 * F) +
      0.00004 * sin(Mp - 2 * M) +
      0.00003 * sin(Mp + M - 2 * F) +
      0.00003 * sin(3 * M) +
      0.00002 * sin(2 * Mp - 2 * F) +
      0.00002 * sin(Mp - M + 2 * F) -
      0.00002 * sin(3 * Mp + M);
    const W = 0.00306 - 0.00038 * E * cos(M) + 0.00026 * cos(Mp) - 0.00002 * cos(Mp - M) + 0.00002 * cos(Mp + M) + 0.00002 * cos(2 * F);
    jde += phase === 1 ? W : -W;
  }
  return jde;
}

/** Milliseconds since 1970 for a Julian Day. */
export const jdToMs = (jd) => (jd - 2440587.5) * DAY_MS;

const dayFormatters = new Map();

/** The calendar day (day number) of an instant in an IANA time zone. */
export function localDay(ms, timeZone = 'UTC') {
  if (timeZone === 'UTC') return Math.floor(ms / DAY_MS);
  let f = dayFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' });
    dayFormatters.set(timeZone, f);
  }
  const p = Object.fromEntries(f.formatToParts(ms).map((x) => [x.type, x.value]));
  return dayNum(Number(p.year), Number(p.month), Number(p.day));
}

/**
 * Every principal phase from day `from` to day `to` (inclusive), as a Map of
 * day number to phase name: 'new', 'first', 'full' or 'last'.
 */
export function moonPhases(from, to, timeZone = 'UTC') {
  const out = new Map();
  const year = 1970 + from / 365.2425;
  let q = (Math.floor((year - 2000) * 12.3685) - 1) * 4; // quarter-lunations, a little before `from`
  for (let guard = 0; guard < 20000; guard++, q++) {
    const k = q / 4;
    const day = localDay(jdToMs(phaseJDE(k)), timeZone);
    if (day > to) break;
    if (day >= from) out.set(day, PHASES[((q % 4) + 4) % 4]);
  }
  return out;
}

/**
 * A small moon icon. Lit part filled with currentColor, the rest outlined.
 * Drawn as the Moon looks from the northern hemisphere; never mirrored in RTL.
 */
export function moonIcon(phase) {
  const ring = '<circle cx="8" cy="8" r="6.6" fill="none" stroke="currentColor" stroke-width="1.3"/>';
  const lit = {
    new: '',
    full: '<circle cx="8" cy="8" r="6.6" fill="currentColor"/>',
    first: '<path d="M8 1.4a6.6 6.6 0 0 1 0 13.2z" fill="currentColor"/>',
    last: '<path d="M8 1.4a6.6 6.6 0 0 0 0 13.2z" fill="currentColor"/>',
  }[phase];
  return `<svg class="moon moon-${phase}" viewBox="0 0 16 16" aria-hidden="true">${ring}${lit ?? ''}</svg>`;
}
