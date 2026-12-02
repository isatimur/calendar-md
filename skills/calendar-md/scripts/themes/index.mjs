// Theme registry. To add a theme: copy a theme file, give it a new id,
// import it here, and add the id to the "theme" enum in both schema files.

import swiss from './swiss.mjs';
import washi from './washi.mjs';
import botanical from './botanical.mjs';
import bauhaus from './bauhaus.mjs';
import journal from './journal.mjs';

export const THEMES = Object.fromEntries([swiss, washi, botanical, bauhaus, journal].map((t) => [t.id, t]));
export const THEME_IDS = Object.keys(THEMES);
export const DEFAULT_THEME = 'swiss';
