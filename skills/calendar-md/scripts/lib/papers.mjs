// Paper sizes in millimetres, portrait. A layout turns them landscape when it needs to.

export const PAPERS = {
  a4: { w: 210, h: 297, label: 'A4' },
  a5: { w: 148, h: 210, label: 'A5' },
  letter: { w: 215.9, h: 279.4, label: 'US Letter' },
  a3: { w: 297, h: 420, label: 'A3' },
};
export const PAPER_IDS = Object.keys(PAPERS);
export const DEFAULT_PAPER = 'a4';

export const ORIENTATIONS = ['portrait', 'landscape'];

/** Page size for a paper and orientation: { w, h } in millimetres. */
export function pageSize(paperId, orientation) {
  const p = PAPERS[paperId];
  return orientation === 'landscape' ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}
