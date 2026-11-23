// The Omnave mark: two stacked books (purple, rose) with white page edges, topped by an orange flashcard with a
// folded corner: notes becoming cards. One source for the React mark and the rendered app icons. Colours are fixed.
export const MARK_BOOKS = [
  { rotate: 'rotate(-4 24 36)', book: { x: 5, y: 30, width: 38, height: 12 }, pages: { x: 34, y: 32.5, width: 6.5, height: 7 }, fill: '#6949a8' },
  { rotate: 'rotate(5 24 24)', book: { x: 8, y: 18.5, width: 33, height: 11.5 }, pages: { x: 32, y: 21, width: 6.5, height: 6.5 }, fill: '#E35D7A' },
] as const;

/** The top flashcard: card body with a dog-eared top-right corner, the fold, and two lines of "text". */
export const MARK_CARD = {
  rotate: 'rotate(-6 24 13)',
  body: { d: 'M13 6.5h19l5.5 5.5v6a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3v-8.5a3 3 0 0 1 3-3z', fill: '#F59E4B' },
  fold: { d: 'M32 6.5v3.5a2 2 0 0 0 2 2h3.5z', fill: '#FDD3A6' },
  lines: [
    { x: 14, y: 11, width: 13, height: 2, opacity: 1 },
    { x: 14, y: 15, width: 9, height: 2, opacity: 0.75 },
  ],
} as const;

const rect = (r: { x: number; y: number; width: number; height: number }, rx: number, fill: string, opacity = 1) =>
  `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${rx}" fill="${fill}"${opacity < 1 ? ` opacity="${opacity}"` : ''}/>`;

/**
 * The mark as standalone SVG. `background` fills the square behind it; `scale` shrinks it inside the square
 * (an app icon keeps it inside the 80% safe zone that Android masks to a circle).
 */
export function markSvg({ size = 48, background, scale = 1 }: { size?: number; background?: string; scale?: number } = {}) {
  // scale > 1 crops the empty margin so the mark fills the square (favicons); < 1 adds room (maskable app icons).
  const inset = ((48 - 48 * scale) / 2).toFixed(2);
  const books = MARK_BOOKS.map(({ rotate, book, pages, fill }) => `<g transform="${rotate}">${rect(book, 4, fill)}${rect(pages, 1.5, '#ffffff')}</g>`).join('');
  const { rotate, body, fold, lines } = MARK_CARD;
  const card = `<g transform="${rotate}"><path d="${body.d}" fill="${body.fill}"/><path d="${fold.d}" fill="${fold.fill}"/>${lines.map((l) => rect(l, 1, '#ffffff', l.opacity)).join('')}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">`
    + (background ? `<rect width="48" height="48" fill="${background}"/>` : '')
    + `<g transform="translate(${inset} ${inset}) scale(${scale})">${books}${card}</g></svg>`;
}
