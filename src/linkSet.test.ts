import { describe, it, expect } from 'vitest';
import { findSame, linkedWordSet, readLink } from './linkSet';

describe('readLink', () => {
  it('reads words, name and activity', () => {
    expect(readLink('#words=cat,hat%20rack,map&name=Short%20a&go=bingo')).toEqual({ words: ['cat', 'hat rack', 'map'], name: 'Short a', mode: 'bingo' });
  });
  it('drops blanks and repeats, and falls back to the word wall', () => {
    expect(readLink('#words=cat,,Cat, dog &go=nonsense')).toEqual({ words: ['cat', 'dog'], name: 'My words', mode: 'grid' });
  });
  it('ignores a hash with no words', () => {
    expect(readLink('')).toBeNull();
    expect(readLink('#library')).toBeNull();
    expect(readLink('#words=,,')).toBeNull();
  });
});

describe('linkedWordSet', () => {
  const link = { words: ['cat', 'dog'], name: 'Pets', mode: 'grid' as const };
  it('never takes a name already in use, and gives each word its own id', () => {
    const first = linkedWordSet(link, [], 1);
    const second = linkedWordSet({ ...link, words: ['fish'] }, [first], 2);
    expect(second.name).toBe('Pets (2)');
    expect(new Set([...first.words, ...second.words].map((w) => w.id)).size).toBe(3);
  });
  it('finds the same words again whatever their order or case', () => {
    const first = linkedWordSet(link, [], 1);
    expect(findSame([first], ['Dog', 'cat'])?.id).toBe(first.id);
    expect(findSame([first], ['dog'])).toBeUndefined();
  });
});
