// Picture Match worksheet (CX14): pictures down the left, the same words jumbled
// down the right, students draw a line between each pair. Pure and DOM-free; the
// caller says which words have a picture.

import { shuffle } from './random';

export const PICMATCH_PER_PAGE_CHOICES = [4, 5, 6];
export const PICMATCH_DEFAULT_PER_PAGE = 5;

/** Height the matching rows may use on a US Letter page (title, name line,
 *  instruction and credit line take the rest). */
const BODY_H = 640;
const ROW_MAX = 150;

export interface PicMatchPageData {
  /** Pictures, top to bottom. */
  pictures: { num: number; id: string }[];
  /** Words, top to bottom. `match` is the row of the picture it belongs to. */
  words: { text: string; match: number }[];
}

export interface PicMatchData {
  pages: PicMatchPageData[];
  total: number;
  /** Words left out because they have no picture yet. */
  noPicture: number;
}

/** A random order of 0..n-1 where nothing stays in its own place (n > 1), so a
 *  word is never printed straight across from its picture (Sattolo's shuffle). */
export function derange(n: number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Split into page-sized chunks, never leaving one lonely pair on the last page. */
export function chunkPairs<T>(items: T[], perPage: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) chunks.push(items.slice(i, i + perPage));
  const last = chunks[chunks.length - 1];
  if (chunks.length > 1 && last.length === 1) last.unshift(chunks[chunks.length - 2].pop()!);
  return chunks;
}

export function buildPictureMatch(
  words: { id: string; text: string }[],
  hasPicture: (id: string) => boolean,
  opts: { perPage: number; shuffleOrder: boolean },
): PicMatchData {
  const seen = new Set<string>();
  const usable: { id: string; text: string }[] = [];
  let noPicture = 0;
  for (const w of words) {
    const text = (w.text || '').trim();
    // A repeated word would give two right answers, so it only appears once.
    if (!text || seen.has(text.toLowerCase())) continue;
    if (!hasPicture(w.id)) {
      noPicture++;
      continue;
    }
    seen.add(text.toLowerCase());
    usable.push({ id: w.id, text });
  }
  const ordered = opts.shuffleOrder ? shuffle(usable) : usable;
  let num = 0;
  const pages = chunkPairs(ordered, opts.perPage).map((chunk) => ({
    pictures: chunk.map((w) => ({ num: ++num, id: w.id })),
    words: derange(chunk.length).map((i) => ({ text: chunk[i].text, match: i })),
  }));
  return { pages, total: usable.length, noPicture };
}

/** Row height, picture box and word size that keep one page on one sheet. */
export function picMatchLayout(rows: number, longestWord: number) {
  const rowPx = Math.min(ROW_MAX, Math.floor(BODY_H / Math.max(1, rows)));
  const picPx = rowPx - 14;
  const fontPx = Math.max(16, Math.min(30, Math.floor(360 / Math.max(1, longestWord))));
  return { rowPx, picPx, fontPx };
}
