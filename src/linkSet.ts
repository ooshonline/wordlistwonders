// Open a word list from a link: #words=cat,hat,map&name=Short a&go=bingo.
// The Ribbit Pond teacher planner uses it to start an activity with a lesson's
// own words. Everything sits after the "#", so it stays in the browser.
// Pure and DOM-free; App.tsx reads the address and store.openLinked acts on it.

import { SHEET_KINDS, type DisplayMode, type WordSet } from './types';

const PROJECT: DisplayMode[] = ['grid', 'carousel', 'reveal', 'quiz', 'missing', 'flyswatter', 'matching', 'sentence', 'wordday', 'category', 'guess', 'secret', 'gaps'];
const MAX_WORDS = 60;
const MAX_LENGTH = 40;

export interface LinkedSet {
  name: string;
  words: string[];
  mode: DisplayMode;
}

/** The list in a link's hash, or null when there isn't a usable one. */
export function readLink(hash: string): LinkedSet | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const seen = new Set<string>();
  const words: string[] = [];
  for (const raw of (params.get('words') ?? '').split(',')) {
    const w = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_LENGTH);
    if (!w || seen.has(w.toLowerCase())) continue;
    seen.add(w.toLowerCase());
    words.push(w);
    if (words.length >= MAX_WORDS) break;
  }
  if (!words.length) return null;
  const go = params.get('go') as DisplayMode;
  return {
    words,
    name: (params.get('name') ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) || 'My words',
    mode: [...PROJECT, ...SHEET_KINDS].includes(go) ? go : 'grid',
  };
}

/** A list the teacher already has with exactly these words, so opening a link twice doesn't add it twice. */
export function findSame(sets: WordSet[], words: string[]): WordSet | undefined {
  const key = (list: string[]) => list.map((w) => w.trim().toLowerCase()).sort().join('|');
  const want = key(words);
  return sets.find((s) => key(s.words.map((w) => w.text)) === want);
}

/** A new list from a link. It never replaces one the teacher made: a taken name gets a number. */
export function linkedWordSet(link: LinkedSet, sets: WordSet[], stamp: number): WordSet {
  const names = new Set(sets.map((s) => s.name));
  let name = link.name;
  for (let n = 2; names.has(name); n++) name = `${link.name} (${n})`;
  return {
    id: `set-${stamp}`,
    name,
    theme: '',
    gradeLevel: '',
    tags: [],
    ttsVoice: 'us',
    carouselSpeed: 4,
    positions: {},
    cardScale: {},
    printBlanks: {},
    printMode: 'manual',
    printRandomPercent: 30,
    words: link.words.map((text, i) => ({ id: `w-${stamp}-l${i}`, text, tier: 'normal' })),
  };
}
