import { describe, expect, it } from 'vitest';
import { SEED_SETS } from './seed';
import { copyStarterSet } from './starterSets';

const colors = SEED_SETS.find((s) => s.id === 'set-colors')!;

describe('copyStarterSet', () => {
  it('gets a new set id and keeps word ids when they are unused', () => {
    const copy = copyStarterSet(colors, [], 5);
    expect(copy.id).toBe('set-5');
    expect(copy.name).toBe(colors.name);
    expect(copy.words).toEqual(colors.words);
    expect(copy.words[0]).not.toBe(colors.words[0]);
  });

  it('renames and re-ids when the list is already in the library', () => {
    const first = copyStarterSet(colors, [], 5);
    const second = copyStarterSet(colors, [first], 6);
    const third = copyStarterSet(colors, [first, second], 7);
    expect(second.name).toBe(`${colors.name} (2)`);
    expect(third.name).toBe(`${colors.name} (3)`);
    const ids = [first, second, third].flatMap((s) => s.words.map((w) => w.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});
