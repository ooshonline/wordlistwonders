import { describe, expect, it } from 'vitest';
import { buildPictureMatch, chunkPairs, derange, picMatchLayout } from './pictureMatch';

const words = ['cat', 'dog', 'fish', 'bird', 'frog', 'ant'].map((text, i) => ({ id: 'w' + i, text }));
const all = () => true;
const opts = { perPage: 5, shuffleOrder: false };

describe('derange', () => {
  it('leaves nothing in place and uses every index once', () => {
    for (let run = 0; run < 200; run++) {
      const n = 2 + (run % 5);
      const order = derange(n);
      expect(order.every((v, i) => v !== i)).toBe(true);
      expect([...order].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
    }
  });
});

describe('chunkPairs', () => {
  it('never leaves a single pair on the last page', () => {
    expect(chunkPairs([1, 2, 3, 4, 5, 6], 5).map((c) => c.length)).toEqual([4, 2]);
    expect(chunkPairs([1], 5).map((c) => c.length)).toEqual([1]);
    expect(chunkPairs([], 5)).toEqual([]);
  });
});

describe('buildPictureMatch', () => {
  it('pairs every word with its own picture', () => {
    const data = buildPictureMatch(words, all, opts);
    for (const page of data.pages) {
      for (const w of page.words) {
        const picId = page.pictures[w.match].id;
        expect(words.find((x) => x.id === picId)!.text).toBe(w.text);
      }
    }
    expect(data.pages.flatMap((p) => p.pictures.map((x) => x.num))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('leaves out words without pictures and counts them', () => {
    const data = buildPictureMatch(words, (id) => id === 'w0' || id === 'w1', opts);
    expect(data.total).toBe(2);
    expect(data.noPicture).toBe(4);
  });

  it('skips blank and repeated words', () => {
    const data = buildPictureMatch([...words.slice(0, 2), { id: 'x', text: 'Cat' }, { id: 'y', text: '  ' }], all, opts);
    expect(data.total).toBe(2);
    expect(data.noPicture).toBe(0);
  });
});

describe('picMatchLayout', () => {
  it('fits the rows on one page', () => {
    for (const rows of [1, 2, 4, 5, 6]) expect(picMatchLayout(rows, 8).rowPx * rows).toBeLessThanOrEqual(640);
  });
});
