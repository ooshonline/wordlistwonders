// Starter lists a teacher can add from the Library at any time (F5). Pure and DOM-free.

import type { WordSet } from './types';

/**
 * A fresh, independent copy of a starter list to add to the library.
 * Word ids are kept when unused (so pictures added to that starter earlier line
 * up again) and replaced when another list already has them, because pictures
 * are keyed by word id and two editable lists must not share them by accident.
 */
export function copyStarterSet(starter: WordSet, existing: WordSet[], stamp: number): WordSet {
  const usedIds = new Set(existing.flatMap((s) => s.words.map((w) => w.id)));
  const usedNames = new Set(existing.map((s) => s.name));

  let name = starter.name;
  for (let n = 2; usedNames.has(name); n++) name = `${starter.name} (${n})`;

  return {
    ...starter,
    id: `set-${stamp}`,
    name,
    tags: [...(starter.tags || [])],
    positions: {},
    cardScale: {},
    printBlanks: {},
    words: starter.words.map((w, i) => ({ ...w, id: usedIds.has(w.id) ? `w-${stamp}-s${i}` : w.id })),
  };
}
