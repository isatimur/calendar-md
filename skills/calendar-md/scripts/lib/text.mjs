// Text helpers: HTML escaping, text direction, safe image URLs.
// Every piece of user text goes through esc() before it reaches the page.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Escape a value for HTML text and attribute positions. */
export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
}

/** Escape text and keep its line breaks. */
export function escLines(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').trim().split('\n').map(esc).join('<br>');
}

const RTL_CHAR = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}\p{Script=Adlam}]/u;
const LETTER = /\p{L}/u;

/** Direction of the first strong letter: 'rtl', 'ltr', or 'auto' when there is none. */
export function textDir(text) {
  for (const ch of String(text ?? '')) {
    if (RTL_CHAR.test(ch)) return 'rtl';
    if (LETTER.test(ch)) return 'ltr';
  }
  return 'auto';
}

/** Which extra scripts the text needs fonts for. */
export function scriptsIn(text) {
  const s = String(text ?? '');
  const out = new Set();
  if (/[\p{Script=Arabic}]/u.test(s)) out.add('arabic');
  if (/[\p{Script=Hebrew}]/u.test(s)) out.add('hebrew');
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s)) out.add('jp');
  else if (/[\p{Script=Han}]/u.test(s)) out.add('cjk');
  if (/[\p{Script=Hangul}]/u.test(s)) out.add('kr');
  return out;
}

/**
 * Image sources we allow: https/http URLs, data:image URIs (not SVG, which can
 * carry script), and relative file paths. Everything else (javascript:, file:,
 * vbscript:) is refused.
 */
export function isSafeUrl(url) {
  const u = String(url ?? '').trim();
  if (!u || u.length > 5_000_000 || /[\u0000-\u001f"'<>`\\]/.test(u)) return false;
  if (/^https?:\/\/[^/]/i.test(u)) return true;
  if (/^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(u)) return true;
  return !/^[a-z][a-z0-9+.-]*:/i.test(u) && !u.startsWith('//');
}

/** Length in characters (code points), the way JSON Schema maxLength counts. */
export function charCount(text) {
  return [...String(text ?? '')].length;
}
