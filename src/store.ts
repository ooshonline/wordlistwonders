import type { WordRow } from './wordTable';
import { create } from 'zustand';
import type {
  ContentMode,
  DisplayMode,
  PrintMode,
  StylePreset,
  Tier,
  View,
  Voice,
  Word,
  WordSet,
} from './types';
import { SEED_SETS } from './seed';
import { copyStarterSet } from './starterSets';
import { findSame, linkedWordSet, type LinkedSet } from './linkSet';
import { shuffle } from './generators/random';
import { fillMissingClues } from './generators/clueSuggest';
import { moveWordBy, moveWordTo, sameOrder, sortAZ, sortByTier } from './generators/wordOrder';
import { autoPos as wallAutoPos } from './activities/wallLayout';
import { buildMatchDeck, type MatchCard, type MatchMode } from './generators/matching';
import type { SpellingPrompt } from './generators/spellingTest';
import type { ScrambleHint } from './generators/wordScramble';
import { buildSentenceSet, type SentenceCard, type SentenceMode } from './generators/sentenceBuilder';
import { buildMissingLetters, type LettersItem } from './generators/missingLetters';
import { buildWordOfDay, type WordOfDayCard } from './generators/wordOfDay';
import { buildSecretCards, clampSecretSeconds, SECRET_DEFAULT_SECONDS, type SecretCard, type SecretMode } from './generators/secretWord';
import { TRACE_DEFAULT_PER_PAGE, TRACE_DEFAULT_REPEATS } from './generators/traceWrite';
import { PICMATCH_DEFAULT_PER_PAGE } from './generators/pictureMatch';
import { LETTERS_DEFAULT_BLANKS, LETTERS_DEFAULT_PER_PAGE, type LettersMode } from './generators/missingLetters';
import { buildGuessCards, clampMisses, guessProgress, GUESS_DEFAULT_MISSES, type GuessCard } from './generators/guessWord';
import {
  buildCategorySort,
  buildBuckets,
  clampBucketCount,
  CATEGORY_MIN_BUCKETS,
  type SortChip,
  type SortBucket,
  type SortAssignments,
} from './generators/categorySort';

const STORAGE_KEY = 'vocabwall_v3';

// ── quiz sub-state ──────────────────────────────────────────────────────────
export interface QuizState {
  order: string[];
  pointer: number;
  targetId: string | null;
  options: Word[];
  answered: boolean;
  selected: string | null;
  correct: boolean | null;
  teamCount: number;
  scores: number[];
  countdown: 'off' | '10' | '20' | '30' | 'custom';
  customSeconds: number;
  timeLeft: number | null;
  missed: string[];
  done: boolean;
}

// ── matching / memory game sub-state (CX1) ──────────────────────────────────
// The deck comes from the pure `buildMatchDeck` generator; the store owns the
// live game: which cards are face-up, which pairs are found, team scores, whose
// turn it is. Flip two cards, then the component calls `resolveMatch` (after a
// brief reveal) to score a match or pass the turn on a miss.
export interface MatchState {
  mode: MatchMode;
  /** The shuffled deck for the current round. */
  cards: MatchCard[];
  cols: number;
  rows: number;
  /** Total pairs on the board. */
  pairs: number;
  /** Indices into `cards` currently face-up and awaiting compare (0–2). */
  flipped: number[];
  /** pairIds already matched (both cards stay face-up). */
  matched: string[];
  teamCount: number;
  scores: number[];
  /** Team index whose turn it is. */
  turn: number;
  /** Flip-pairs attempted this round. */
  moves: number;
  done: boolean;
}

// ── sentence-builder sub-state (CX2) ────────────────────────────────────────
// The cards come from the pure `buildSentenceSet` generator; the store owns the
// live projector session: which card is showing and whether its scaffolds
// (clue hint / translation) are revealed. One word at a time; next/prev step
// through the set, wrapping around.
export interface SentenceState {
  mode: SentenceMode;
  /** The built cards for the current session (in presentation order). */
  cards: SentenceCard[];
  /** 0-based index of the card currently on screen. */
  index: number;
  /** Whether the current card's hint/translation scaffolds are shown. */
  revealed: boolean;
  shuffleOrder: boolean;
  total: number;
}

// ── word-of-the-day sub-state (CX4) ─────────────────────────────────────────
// A calm, single-word focus session: one word at a time, big, with its picture.
// The class sees the word + image first; the teacher reveals its meaning (clue)
// and translation (gloss) when ready. next/prev step through the set, wrapping.
// Guess the Word (CX8): a friendly, no-gallows hangman. One hidden word at a
// time; the class calls letters, the teacher taps them on an A–Z keyboard.
// `guessed` is the raw letter history — guessProgress() derives hits/misses.
export interface GuessState {
  cards: GuessCard[];
  index: number;
  /** Letters tried on the current word, in order. */
  guessed: string[];
  /** Teacher pressed "Show the word" (gives up the round without a win). */
  revealed: boolean;
  maxMisses: number;
  shuffleOrder: boolean;
  total: number;
}

// Secret Word (CX10): charades / Pictionary / describe-it. One student secretly
// peeks at the word, then performs it while the class guesses. `revealed` shows
// the word on the projector; the round timer itself lives in the component.
export interface SecretState {
  cards: SecretCard[];
  index: number;
  revealed: boolean;
  mode: SecretMode;
  /** Round length in seconds; 0 = no timer. */
  seconds: number;
  shuffleOrder: boolean;
  total: number;
}

/** Fill the Gaps projector game (CX19). */
export interface GapsState {
  items: LettersItem[];
  index: number;
  /** Cell positions of the current word whose letter has been shown. */
  revealed: number[];
  blanks: number;
  mode: LettersMode;
  shuffleOrder: boolean;
}

export interface WordOfDayState {
  /** The built cards for the current session (in presentation order). */
  cards: WordOfDayCard[];
  /** 0-based index of the card currently on screen. */
  index: number;
  /** Whether the current word's meaning/translation are shown. */
  revealed: boolean;
  shuffleOrder: boolean;
  total: number;
}

// ── category-sort sub-state (CX5) ───────────────────────────────────────────
// The chips + buckets come from the pure `buildCategorySort` generator; the
// store owns the live sort: which bucket each chip has been dropped into. The
// teacher's bucket count and labels persist per set (on the WordSet), so a class
// re-opening a list finds the same categories. Assignments are the round's work
// and reset when the board is (re)built.
export interface CategoryState {
  /** Word chips in presentation order (list order, or shuffled). */
  chips: SortChip[];
  /** The buckets chips are sorted into (2..4). */
  buckets: SortBucket[];
  /** chipId → bucketId it currently sits in (absent = still in the tray). */
  assignments: SortAssignments;
  shuffleOrder: boolean;
  bucketCount: number;
  total: number;
}

interface DragState {
  wordId: string;
  startX: number;
  startY: number;
  origX: number;
  origY: number;
}
interface ResizeState {
  wordId: string;
  startX: number;
  startY: number;
  startScale: number;
}

export interface StoreState {
  view: View;
  presenterMode: boolean;
  displayMode: DisplayMode;
  stylePreset: StylePreset;
  contentMode: ContentMode;
  toast: string | null;
  /** Whether the visible toast offers an Undo action (delete toasts) or is a plain notice (import/export). */
  toastCanUndo: boolean;
  librarySearch: string;
  missingWord: { removedId: string | null; revealed: boolean; history: string[] };
  flyswatter: { scoreA: number; scoreB: number; lastWordId: string | null };
  bingo: { count: number; gridSize: string; perPage: number; content: string; allowRepeat: boolean };
  flash: { perPage: number; content: string; cutLines: boolean };
  wordsearch: { size: number; diagonals: boolean; backwards: boolean; answerKey: boolean };
  crossword: { answerKey: boolean };
  spelling: { prompt: SpellingPrompt; perPage: number; shuffleOrder: boolean; answerKey: boolean };
  scramble: { hint: ScrambleHint; wordBank: boolean; perPage: number; shuffleOrder: boolean; answerKey: boolean };
  /** ABC Order worksheet: words per group, mix the list before grouping, answer key. */
  alpha: { groupSize: number; shuffleGroups: boolean; answerKey: boolean };
  /** Roll & Read worksheet: rows per grid, mix the first pass, picture cues. */
  roll: { rows: number; shuffleOrder: boolean; pictures: boolean };
  /** Trace & Write worksheet: words per page, hollow copies per row, picture cues. */
  trace: { perPage: number; repeats: number; pictures: boolean };
  /** Picture Match worksheet (CX14). */
  picmatch: { perPage: number; shuffleOrder: boolean; answerKey: boolean };
  /** Missing Letters worksheet (CX18): letters hidden per word, which letters, layout. */
  letters: { blanks: number; mode: LettersMode; pictures: boolean; wordBank: boolean; perPage: number; shuffleOrder: boolean; answerKey: boolean };
  currentSetId: string;
  selectedWordId: string | null;
  dragging: DragState | null;
  resizing: ResizeState | null;
  gridZoom: number;
  wallSpeed: number;
  carouselIndex: number;
  carouselPlaying: boolean;
  revealedBySet: Record<string, Record<string, boolean>>;
  quiz: QuizState;
  match: MatchState;
  sentence: SentenceState;
  wordOfDay: WordOfDayState;
  gaps: GapsState;
  guess: GuessState;
  secret: SecretState;
  category: CategoryState;
  printOpen: boolean;
  sheetEditorOpen: boolean;
  sheetColW: number;
  /** Optional "Made with Wordlist Wonders" credit line on printed worksheets. */
  printCredit: boolean;
  /** Per-kind shuffle salt; incrementing busts the puzzle memo cache. */
  salt: { bingo: number; wordsearch: number; crossword: number; spelling: number; scramble: number; alpha: number; roll: number; letters: number; picmatch: number };
  sets: WordSet[];
}

export interface StoreActions {
  // navigation
  goHome: () => void;
  goLibrary: () => void;
  goEditor: () => void;
  goDisplay: () => void;
  togglePresenter: () => void;
  setMode: (mode: DisplayMode) => void;
  setStyle: (preset: StylePreset) => void;
  setContentMode: (mode: ContentMode) => void;
  openSet: (id: string) => void;
  openEditor: (id: string) => void;
  // zoom (word wall)
  zoomIn: () => void;
  zoomOut: () => void;
  zoomReset: () => void;
  setWallSpeed: (v: number) => void;
  // library
  setLibrarySearch: (v: string) => void;
  createSet: () => void;
  /** Open the list a link brought (adding it if it's new) in the activity it asked for. */
  openLinked: (link: LinkedSet) => void;
  duplicateSet: (id: string) => void;
  deleteSet: (id: string) => void;
  /** Add an already-parsed set (from an imported JSON file, F2), open it in the editor. */
  importSet: (set: WordSet) => void;
  /** Add a copy of a ready-made starter list and open it in the Editor (F5). */
  addStarterSet: (starterId: string) => void;
  // editor
  setSetName: (v: string) => void;
  setSetTheme: (v: string) => void;
  setSetGrade: (v: string) => void;
  setSetTags: (v: string) => void;
  setSetVoice: (v: Voice) => void;
  addWord: () => void;
  /** Bulk-append words parsed from a pasted blob (split on newlines / commas). */
  addWords: (texts: string[]) => void;
  addWordRows: (rows: WordRow[]) => void;
  removeWord: (id: string) => void;
  /** Move one word up (-1) or down (+1) in the current set (F4). */
  moveWord: (id: string, delta: number) => void;
  /** Drag-and-drop: put word `id` where `targetId` sits (F4). */
  moveWordTo: (id: string, targetId: string) => void;
  /** Re-order the whole set A–Z or by tier, with an undo toast (F4). */
  sortWords: (by: 'az' | 'tier') => void;
  updateWordField: (id: string, field: keyof Word, val: unknown) => void;
  /** Fill blank clues in the current set with local suggestions (F6). */
  suggestMissingClues: () => void;
  setWordTier: (id: string, tier: Tier) => void;
  setWordColor: (id: string, color: string | null) => void;
  toggleRecorded: (id: string) => void;
  speakWord: (word: Word) => void;
  // toast / undo
  dismissToast: () => void;
  undoToast: () => void;
  /** Show a plain, auto-dismissing notice with no Undo action (import/export feedback). */
  notify: (message: string) => void;
  // grid drag/resize
  startDrag: (e: React.MouseEvent, wordId: string, origin: { x: number; y: number }) => void;
  startResize: (e: React.MouseEvent, wordId: string) => void;
  onGridMouseMove: (e: React.MouseEvent) => void;
  onGridMouseUp: () => void;
  selectWord: (id: string | null) => void;
  resetGridLayout: (sortMode: 'random' | 'tier' | 'alpha') => void;
  // carousel
  carouselNext: () => void;
  carouselPrev: () => void;
  togglePlay: () => void;
  setSpeed: (v: number) => void;
  restartCarouselTimer: () => void;
  // reveal
  toggleReveal: (id: string) => void;
  resetReveal: () => void;
  // missing word
  removeOneWord: () => void;
  revealMissing: () => void;
  // flyswatter
  markFlyswatterWord: (id: string) => void;
  addFlyswatterScore: (team: 'scoreA' | 'scoreB') => void;
  // quiz
  initQuiz: () => void;
  setTeamCount: (n: number) => void;
  setCountdown: (v: QuizState['countdown']) => void;
  setQuizCustomSeconds: (v: number) => void;
  answerQuiz: (optId: string) => void;
  addScore: (teamIdx: number) => void;
  nextQuestion: () => void;
  playQuizAgain: () => void;
  createReviewSetFromMissed: () => void;
  // matching / memory game (CX1)
  initMatch: () => void;
  flipMatchCard: (index: number) => void;
  resolveMatch: () => void;
  setMatchMode: (mode: MatchMode) => void;
  setMatchTeamCount: (n: number) => void;
  reshuffleMatch: () => void;
  // sentence builder (CX2)
  initSentence: () => void;
  sentenceNext: () => void;
  sentencePrev: () => void;
  toggleSentenceReveal: () => void;
  setSentenceMode: (mode: SentenceMode) => void;
  setSentenceShuffle: (v: boolean) => void;
  reshuffleSentence: () => void;
  // word of the day (CX4)
  /** (Re)build the Fill the Gaps words, optionally changing a setting first. */
  initGaps: (options?: Partial<Pick<GapsState, 'blanks' | 'mode' | 'shuffleOrder'>>) => void;
  /** Move to the next (+1) or previous (-1) word, wrapping. */
  gapsStep: (delta: 1 | -1) => void;
  revealGaps: (cells: number[]) => void;
  hideGaps: () => void;
  initWordOfDay: () => void;
  wordOfDayNext: () => void;
  wordOfDayPrev: () => void;
  toggleWordOfDayReveal: () => void;
  setWordOfDayShuffle: (v: boolean) => void;
  reshuffleWordOfDay: () => void;
  // guess the word (CX8)
  initGuess: () => void;
  /** Try a letter on the current word (ignored once the round is over). */
  guessLetter: (letter: string) => void;
  guessNext: () => void;
  guessPrev: () => void;
  revealGuess: () => void;
  setGuessMisses: (n: number) => void;
  setGuessShuffle: (v: boolean) => void;
  reshuffleGuess: () => void;
  // secret word (CX10)
  initSecret: () => void;
  secretNext: () => void;
  secretPrev: () => void;
  setSecretRevealed: (v: boolean) => void;
  setSecretMode: (m: SecretMode) => void;
  setSecretSeconds: (n: number) => void;
  setSecretShuffle: (v: boolean) => void;
  reshuffleSecret: () => void;
  // category sort (CX5)
  /** Build the board for the current set, reading its persisted buckets/labels. */
  initCategory: () => void;
  /** Drop a chip into a bucket. */
  assignChip: (chipId: string, bucketId: string) => void;
  /** Send a chip back to the unsorted tray. */
  clearChip: (chipId: string) => void;
  /** Empty every bucket back to the tray (start the round over). */
  resetCategoryBoard: () => void;
  /** Rename a bucket (persists per set). */
  setBucketLabel: (index: number, label: string) => void;
  /** Change how many buckets there are, 2..4 (persists per set). */
  setBucketCount: (n: number) => void;
  setCategoryShuffle: (v: boolean) => void;
  reshuffleCategory: () => void;
  // sheet settings
  setBingoCount: (v: number) => void;
  setBingoGridSize: (v: string) => void;
  setBingoPerPage: (v: number) => void;
  setBingoContent: (v: string) => void;
  setBingoAllowRepeat: (v: boolean) => void;
  setFlashPerPage: (v: number) => void;
  setFlashContent: (v: string) => void;
  setFlashCutLines: (v: boolean) => void;
  setSearchSize: (v: number) => void;
  setSearchDiagonals: (v: boolean) => void;
  setSearchBackwards: (v: boolean) => void;
  setSearchAnswerKey: (v: boolean) => void;
  setCrossAnswerKey: (v: boolean) => void;
  setSpellingPrompt: (v: SpellingPrompt) => void;
  setSpellingPerPage: (v: number) => void;
  setSpellingShuffle: (v: boolean) => void;
  setSpellingAnswerKey: (v: boolean) => void;
  setScrambleHint: (v: ScrambleHint) => void;
  setScrambleWordBank: (v: boolean) => void;
  setScramblePerPage: (v: number) => void;
  setScrambleShuffle: (v: boolean) => void;
  setScrambleAnswerKey: (v: boolean) => void;
  setAlphaGroupSize: (v: number) => void;
  setAlphaShuffle: (v: boolean) => void;
  setAlphaAnswerKey: (v: boolean) => void;
  setRollRows: (v: number) => void;
  setRollShuffle: (v: boolean) => void;
  setRollPictures: (v: boolean) => void;
  setTracePerPage: (v: number) => void;
  setTraceRepeats: (v: number) => void;
  setTracePictures: (v: boolean) => void;
  setPicMatch: (patch: Partial<{ perPage: number; shuffleOrder: boolean; answerKey: boolean }>) => void;
  setLettersBlanks: (v: number) => void;
  setLettersMode: (v: LettersMode) => void;
  setLettersPictures: (v: boolean) => void;
  setLettersWordBank: (v: boolean) => void;
  setLettersPerPage: (v: number) => void;
  setLettersShuffle: (v: boolean) => void;
  setLettersAnswerKey: (v: boolean) => void;
  reshuffleSheet: (kind: 'bingo' | 'wordsearch' | 'crossword' | 'spelling' | 'scramble' | 'alpha' | 'roll' | 'letters' | 'picmatch') => void;
  toggleSheetEditor: () => void;
  setSheetColW: (w: number) => void;
  setPrintCredit: (v: boolean) => void;
  // print handout
  openPrint: () => void;
  closePrint: () => void;
  togglePrintBlank: (id: string) => void;
  setPrintMode: (mode: PrintMode) => void;
  setPrintPercent: (v: number) => void;
  shuffleRandomBlanks: () => void;
}

export type Store = StoreState & StoreActions;

// ── module-level timers (mirror the prototype's this._timer / this._quizTimer)
let carouselTimer: ReturnType<typeof setInterval> | null = null;
let quizTimer: ReturnType<typeof setInterval> | null = null;
let toastTimer: ReturnType<typeof setTimeout> | null = null;
let pendingUndo: (() => void) | null = null;

// ── persistence ─────────────────────────────────────────────────────────────
function loadInitial(): { sets: WordSet[]; currentSetId: string } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (data && Array.isArray(data.sets) && data.sets.length) {
        return { sets: data.sets, currentSetId: data.currentSetId || data.sets[0].id };
      }
    }
  } catch {
    /* ignore */
  }
  return { sets: SEED_SETS, currentSetId: 'set-food' };
}

function persist(sets: WordSet[], currentSetId: string) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ sets, currentSetId }));
  } catch {
    /* ignore */
  }
}

// ── TTS (Web Speech API stands in for real recorded audio) ──────────────────
function speak(text: string, voicePref: Voice | undefined) {
  try {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices() || [];
    const want = voicePref === 'uk' ? 'en-GB' : 'en-US';
    const v = voices.find((vc) => vc.lang === want) || voices.find((vc) => vc.lang && vc.lang.startsWith('en'));
    if (v) u.voice = v;
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

const initial = loadInitial();

export const useStore = create<Store>((set, get) => {
  const getCurrentSet = (sets?: WordSet[]): WordSet => {
    const list = sets || get().sets;
    return list.find((s) => s.id === get().currentSetId) || list[0];
  };

  // Mutate sets then persist; optional callback runs after state settles.
  const mutateSets = (updater: (sets: WordSet[]) => WordSet[], cb?: () => void) => {
    set((s) => ({ sets: updater(s.sets) }));
    const st = get();
    persist(st.sets, st.currentSetId);
    if (cb) cb();
  };

  // Replace the current set's word list with a re-ordered copy (F4).
  const setCurrentWords = (reorder: (words: Word[]) => Word[]) =>
    mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, words: reorder(s.words) } : s)));

  const showUndoToast = (message: string, restoreFn: () => void) => {
    if (toastTimer) clearTimeout(toastTimer);
    pendingUndo = restoreFn;
    set({ toast: message, toastCanUndo: true });
    toastTimer = setTimeout(() => {
      pendingUndo = null;
      set({ toast: null });
    }, 6000);
  };

  // A plain notice (no Undo) — used for import/export feedback and errors.
  const showNotice = (message: string) => {
    if (toastTimer) clearTimeout(toastTimer);
    pendingUndo = null;
    set({ toast: message, toastCanUndo: false });
    toastTimer = setTimeout(() => set({ toast: null }), 6000);
  };

  const buildQuizOptions = (targetId: string, words: Word[]): Word[] => {
    const target = words.find((w) => w.id === targetId)!;
    // Distractors are keyed by their *displayed* text, not id: a teacher's list
    // can hold duplicate words, and if a duplicate slipped into the options the
    // answer's text would show on two buttons — a student could pick the right
    // word yet be graded wrong. Dedupe by text (and skip the answer's text) so
    // every option reads differently.
    const seen = new Set([target.text.trim().toLowerCase()]);
    const pool: Word[] = [];
    for (const w of words) {
      if (w.id === targetId) continue;
      const key = w.text.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push(w);
    }
    const distractors = shuffle(pool).slice(0, 3);
    return shuffle([target, ...distractors]);
  };

  const startQuizCountdown = () => {
    if (quizTimer) clearInterval(quizTimer);
    const q = get().quiz;
    const secs =
      q.countdown === 'custom'
        ? q.customSeconds || 15
        : ({ '10': 10, '20': 20, '30': 30 } as Record<string, number>)[q.countdown];
    if (!secs || q.answered || q.done) {
      set((s) => ({ quiz: { ...s.quiz, timeLeft: null } }));
      return;
    }
    set((s) => ({ quiz: { ...s.quiz, timeLeft: secs } }));
    quizTimer = setInterval(() => {
      const s = get();
      if (s.quiz.answered || s.quiz.done) return;
      const left = (s.quiz.timeLeft || 0) - 1;
      if (left <= 0) {
        if (quizTimer) clearInterval(quizTimer);
        const target = getCurrentSet().words.find((w) => w.id === s.quiz.targetId);
        const missed =
          target && !s.quiz.missed.includes(target.id) ? [...s.quiz.missed, target.id] : s.quiz.missed;
        set({ quiz: { ...s.quiz, answered: true, selected: null, correct: false, timeLeft: 0, missed } });
      } else {
        set({ quiz: { ...s.quiz, timeLeft: left } });
      }
    }, 1000);
  };

  return {
    // ── initial state ──
    view: 'home',
    presenterMode: false,
    displayMode: 'grid',
    stylePreset: 'card',
    contentMode: 'both',
    toast: null,
    toastCanUndo: false,
    librarySearch: '',
    missingWord: { removedId: null, revealed: false, history: [] },
    flyswatter: { scoreA: 0, scoreB: 0, lastWordId: null },
    bingo: { count: 6, gridSize: 'auto', perPage: 2, content: 'words', allowRepeat: false },
    flash: { perPage: 4, content: 'imageWord', cutLines: true },
    wordsearch: { size: 12, diagonals: true, backwards: false, answerKey: false },
    crossword: { answerKey: false },
    spelling: { prompt: 'readAloud', perPage: 10, shuffleOrder: false, answerKey: true },
    scramble: { hint: 'none', wordBank: true, perPage: 10, shuffleOrder: false, answerKey: true },
    alpha: { groupSize: 5, shuffleGroups: false, answerKey: true },
    roll: { rows: 6, shuffleOrder: false, pictures: false },
    trace: { perPage: TRACE_DEFAULT_PER_PAGE, repeats: TRACE_DEFAULT_REPEATS, pictures: false },
    picmatch: { perPage: PICMATCH_DEFAULT_PER_PAGE, shuffleOrder: false, answerKey: true },
    letters: { blanks: LETTERS_DEFAULT_BLANKS, mode: 'any', pictures: false, wordBank: true, perPage: LETTERS_DEFAULT_PER_PAGE, shuffleOrder: false, answerKey: true },
    currentSetId: initial.currentSetId,
    selectedWordId: null,
    dragging: null,
    resizing: null,
    gridZoom: 1,
    wallSpeed: 45,
    carouselIndex: 0,
    carouselPlaying: false,
    revealedBySet: {},
    quiz: {
      order: [],
      pointer: 0,
      targetId: null,
      options: [],
      answered: false,
      selected: null,
      correct: null,
      teamCount: 2,
      scores: [0, 0],
      countdown: 'off',
      customSeconds: 15,
      timeLeft: null,
      missed: [],
      done: false,
    },
    match: {
      mode: 'clue',
      cards: [],
      cols: 0,
      rows: 0,
      pairs: 0,
      flipped: [],
      matched: [],
      teamCount: 2,
      scores: [0, 0],
      turn: 0,
      moves: 0,
      done: false,
    },
    sentence: { mode: 'mixed', cards: [], index: 0, revealed: false, shuffleOrder: false, total: 0 },
    wordOfDay: { cards: [], index: 0, revealed: false, shuffleOrder: false, total: 0 },
    gaps: { items: [], index: 0, revealed: [], blanks: 1, mode: 'any', shuffleOrder: false },
    guess: { cards: [], index: 0, guessed: [], revealed: false, maxMisses: GUESS_DEFAULT_MISSES, shuffleOrder: false, total: 0 },
    secret: { cards: [], index: 0, revealed: false, mode: 'act', seconds: SECRET_DEFAULT_SECONDS, shuffleOrder: false, total: 0 },
    category: { chips: [], buckets: [], assignments: {}, shuffleOrder: false, bucketCount: 2, total: 0 },
    printOpen: false,
    sheetEditorOpen: false,
    sheetColW: 900,
    printCredit: false,
    salt: { bingo: 0, wordsearch: 0, crossword: 0, spelling: 0, scramble: 0, alpha: 0, roll: 0, letters: 0, picmatch: 0 },
    sets: initial.sets,

    // ── navigation ──
    goHome: () => set({ view: 'home' }),
    goLibrary: () => set({ view: 'library' }),
    goEditor: () => set({ view: 'editor' }),
    goDisplay: () => set({ view: 'display' }),
    togglePresenter: () => set((s) => ({ presenterMode: !s.presenterMode })),
    setMode: (mode) => {
      if (quizTimer) clearInterval(quizTimer);
      set({ displayMode: mode });
      if (mode === 'quiz') get().initQuiz();
      if (mode === 'matching') get().initMatch();
      if (mode === 'sentence') get().initSentence();
      if (mode === 'wordday') get().initWordOfDay();
      if (mode === 'category') get().initCategory();
      if (mode === 'guess') get().initGuess();
      if (mode === 'secret') get().initSecret();
      if (mode !== 'carousel') {
        set({ carouselPlaying: false });
        get().restartCarouselTimer();
      }
    },
    setStyle: (preset) =>
      set((s) => ({
        stylePreset: preset,
        contentMode: preset === 'stylized' ? 'wordOnly' : s.contentMode,
      })),
    setContentMode: (mode) => set({ contentMode: mode }),
    openSet: (id) => {
      const changed = id !== get().currentSetId;
      set({ currentSetId: id, view: 'display', carouselIndex: 0, selectedWordId: null });
      // Opening a *different* word list means a fresh game — re-initialize the
      // stateful projector activities so none of them show words, decks, or
      // scores carried over from the previous list (B7). Only the activity that
      // holds its own state needs this: Carousel's index is reset above, and
      // Reveal / Word Wall / Sentence Builder / Word of the Day already key off
      // the set id themselves. Skip when re-opening the same set so an
      // in-progress round survives a trip back to the Library.
      if (changed) {
        const mode = get().displayMode;
        if (mode === 'quiz') get().initQuiz();
        if (mode === 'matching') get().initMatch();
        if (mode === 'category') get().initCategory();
        if (mode === 'secret') get().initSecret();
        set({
          missingWord: { removedId: null, revealed: false, history: [] },
          flyswatter: { scoreA: 0, scoreB: 0, lastWordId: null },
        });
      }
    },
    openEditor: (id) => set({ currentSetId: id, view: 'editor' }),

    // ── zoom ──
    zoomIn: () => set((s) => ({ gridZoom: Math.max(0.25, Math.min(3, +(s.gridZoom + 0.1).toFixed(2))) })),
    zoomOut: () => set((s) => ({ gridZoom: Math.max(0.25, Math.min(3, +(s.gridZoom - 0.1).toFixed(2))) })),
    zoomReset: () => set({ gridZoom: 1 }),
    setWallSpeed: (v) => set({ wallSpeed: Math.max(25, Math.min(75, v || 45)) }),

    // ── library ──
    setLibrarySearch: (v) => set({ librarySearch: v }),
    createSet: () => {
      const id = 'set-' + Date.now();
      mutateSets(
        (sets) => [
          ...sets,
          {
            id,
            name: 'New Word List',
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
            words: [],
          },
        ],
        () => set({ currentSetId: id, view: 'editor' }),
      );
    },
    openLinked: (link) => {
      const have = findSame(get().sets, link.words);
      const target = have ?? linkedWordSet(link, get().sets, Date.now());
      mutateSets(
        (sets) => (have ? sets : [...sets, target]),
        () => {
          get().openSet(target.id);
          get().setMode(link.mode);
          persist(get().sets, get().currentSetId);
        },
      );
    },
    duplicateSet: (id) => {
      mutateSets((sets) => {
        const src = sets.find((s) => s.id === id)!;
        const stamp = Date.now();
        const copy: WordSet = {
          ...src,
          id: 'set-' + stamp,
          name: src.name + ' (Copy)',
          words: src.words.map((w, i) => ({ ...w, id: w.id + '-c' + stamp + '-' + i })),
        };
        return [...sets, copy];
      });
    },
    deleteSet: (id) => {
      const snapshot = get().sets;
      const prevCurrent = get().currentSetId;
      mutateSets(
        (sets) => sets.filter((s) => s.id !== id),
        () => {
          if (get().currentSetId === id) {
            const remaining = get().sets;
            set({ currentSetId: remaining[0] ? remaining[0].id : '' });
            persist(get().sets, get().currentSetId);
          }
        },
      );
      showUndoToast('Word list deleted.', () =>
        mutateSets(
          () => snapshot,
          () => {
            set({ currentSetId: prevCurrent });
            persist(get().sets, get().currentSetId);
          },
        ),
      );
    },
    addStarterSet: (starterId) => {
      const starter = SEED_SETS.find((s) => s.id === starterId);
      if (!starter) return;
      const copy = copyStarterSet(starter, get().sets, Date.now());
      mutateSets(
        (sets) => [...sets, copy],
        () => set({ currentSetId: copy.id, view: 'editor' }),
      );
      showNotice(`Added "${copy.name}" — ${copy.words.length} words.`);
    },
    importSet: (imported) => {
      mutateSets(
        (sets) => [...sets, imported],
        () => set({ currentSetId: imported.id, view: 'editor' }),
      );
      const n = imported.words.length;
      showNotice(`Imported "${imported.name}" — ${n} ${n === 1 ? 'word' : 'words'}.`);
    },

    // ── editor ──
    setSetName: (v) => mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, name: v } : s))),
    setSetTheme: (v) => mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, theme: v } : s))),
    setSetGrade: (v) =>
      mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, gradeLevel: v } : s))),
    setSetTags: (v) => {
      const tags = v
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, tags } : s)));
    },
    setSetVoice: (v) => mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, ttsVoice: v } : s))),
    addWord: () => {
      const id = 'w-' + Date.now();
      mutateSets((sets) =>
        sets.map((s) =>
          s.id === get().currentSetId ? { ...s, words: [...s.words, { id, text: 'new word', tier: 'normal' as Tier }] } : s,
        ),
      );
    },
    addWords: (texts) => {
      const stamp = Date.now();
      const words = texts
        .map((t) => t.trim())
        .filter(Boolean)
        .map((text, i) => ({ id: `w-${stamp}-${i}`, text, tier: 'normal' as Tier }));
      if (words.length === 0) return;
      mutateSets((sets) =>
        sets.map((s) => (s.id === get().currentSetId ? { ...s, words: [...s.words, ...words] } : s)),
      );
    },
    addWordRows: (rows) => {
      const stamp = Date.now();
      const words = rows
        .filter((r) => r.text.trim())
        .map((r, i) => ({
          id: `w-${stamp}-${i}`,
          text: r.text.trim(),
          tier: r.tier,
          ...(r.clue ? { clue: r.clue } : {}),
        }));
      if (words.length === 0) return;
      mutateSets((sets) =>
        sets.map((s) => (s.id === get().currentSetId ? { ...s, words: [...s.words, ...words] } : s)),
      );
    },
    removeWord: (id) => {
      const snapshot = get().sets;
      mutateSets((sets) =>
        sets.map((s) => (s.id === get().currentSetId ? { ...s, words: s.words.filter((w) => w.id !== id) } : s)),
      );
      showUndoToast('Word deleted.', () => mutateSets(() => snapshot));
    },
    moveWord: (id, delta) => setCurrentWords((ws) => moveWordBy(ws, id, delta)),
    moveWordTo: (id, targetId) => setCurrentWords((ws) => moveWordTo(ws, id, targetId)),
    sortWords: (by) => {
      const cur = getCurrentSet().words;
      const sorted = by === 'az' ? sortAZ(cur) : sortByTier(cur);
      if (sameOrder(cur, sorted)) {
        showNotice(by === 'az' ? 'Already in A–Z order.' : 'Already sorted by tier.');
        return;
      }
      const snapshot = get().sets;
      setCurrentWords(() => sorted);
      showUndoToast(by === 'az' ? 'Sorted A–Z.' : 'Sorted by tier: Key, Normal, Bonus.', () =>
        mutateSets(() => snapshot),
      );
    },
    updateWordField: (id, field, val) =>
      mutateSets((sets) =>
        sets.map((s) =>
          s.id === get().currentSetId
            ? { ...s, words: s.words.map((w) => (w.id === id ? { ...w, [field]: val } : w)) }
            : s,
        ),
      ),
    suggestMissingClues: () => {
      const cur = getCurrentSet();
      const { filled } = fillMissingClues(cur.words);
      if (!filled) return;
      const snapshot = get().sets;
      mutateSets((sets) =>
        sets.map((s) =>
          s.id === get().currentSetId ? { ...s, words: fillMissingClues(s.words).words } : s,
        ),
      );
      showUndoToast(
        `Filled ${filled} clue${filled === 1 ? '' : 's'} — edit any of them in the word list.`,
        () => mutateSets(() => snapshot),
      );
    },
    setWordTier: (id, tier) => get().updateWordField(id, 'tier', tier),
    setWordColor: (id, color) => get().updateWordField(id, 'color', color),
    toggleRecorded: (id) => {
      const w = getCurrentSet().words.find((x) => x.id === id);
      get().updateWordField(id, 'audioRecorded', !w?.audioRecorded);
    },
    speakWord: (word) => speak(word.text, getCurrentSet().ttsVoice),

    // ── toast ──
    dismissToast: () => {
      if (toastTimer) clearTimeout(toastTimer);
      pendingUndo = null;
      set({ toast: null });
    },
    undoToast: () => {
      if (toastTimer) clearTimeout(toastTimer);
      if (pendingUndo) pendingUndo();
      pendingUndo = null;
      set({ toast: null });
    },
    notify: (message) => showNotice(message),

    // ── grid drag / resize ──
    startDrag: (e, wordId, origin) => {
      e.stopPropagation();
      e.preventDefault();
      set({
        selectedWordId: wordId,
        dragging: { wordId, startX: e.clientX, startY: e.clientY, origX: origin.x, origY: origin.y },
      });
    },
    startResize: (e, wordId) => {
      e.stopPropagation();
      e.preventDefault();
      const s = getCurrentSet();
      const scale = (s.cardScale && s.cardScale[wordId]) || 1;
      set({
        selectedWordId: wordId,
        resizing: { wordId, startX: e.clientX, startY: e.clientY, startScale: scale },
      });
    },
    onGridMouseMove: (e) => {
      const zoom = get().gridZoom || 1;
      const d = get().dragging;
      if (d) {
        const dx = (e.clientX - d.startX) / zoom;
        const dy = (e.clientY - d.startY) / zoom;
        const nx = Math.max(0, d.origX + dx);
        const ny = Math.max(0, d.origY + dy);
        set((s) => ({
          sets: s.sets.map((st) =>
            st.id === s.currentSetId
              ? { ...st, positions: { ...st.positions, [d.wordId]: { x: nx, y: ny } } }
              : st,
          ),
        }));
        return;
      }
      const r = get().resizing;
      if (r) {
        const delta = (e.clientX - r.startX + (e.clientY - r.startY)) / 2 / zoom;
        const next = Math.max(0.3, Math.min(6, +(r.startScale + delta / 120).toFixed(2)));
        set((s) => ({
          sets: s.sets.map((st) =>
            st.id === s.currentSetId ? { ...st, cardScale: { ...st.cardScale, [r.wordId]: next } } : st,
          ),
        }));
      }
    },
    onGridMouseUp: () => {
      if (get().dragging || get().resizing) {
        set({ dragging: null, resizing: null });
        persist(get().sets, get().currentSetId);
      }
    },
    selectWord: (id) => set({ selectedWordId: id }),
    resetGridLayout: (sortMode) => {
      const s = getCurrentSet();
      let orderedIds: string[];
      if (sortMode === 'tier') {
        const rank: Record<string, number> = { key: 0, normal: 1, bonus: 2 };
        orderedIds = [...s.words].sort((a, b) => rank[a.tier] - rank[b.tier]).map((w) => w.id);
      } else if (sortMode === 'alpha') {
        orderedIds = [...s.words].sort((a, b) => a.text.localeCompare(b.text)).map((w) => w.id);
      } else {
        orderedIds = shuffle(s.words.map((w) => w.id));
      }
      const cm = get().contentMode;
      const showImage = cm !== 'wordOnly';
      const showText = cm !== 'imageOnly';
      const positions: Record<string, { x: number; y: number }> = {};
      orderedIds.forEach((id, i) => (positions[id] = wallAutoPos(i, showImage, showText)));
      const cardScale: Record<string, number> = {};
      s.words.forEach((w) => (cardScale[w.id] = 1));
      const before = { positions: s.positions, cardScale: s.cardScale };
      mutateSets((sets) => sets.map((st) => (st.id === s.id ? { ...st, positions, cardScale } : st)));
      // Restore only this set's card layout, so edits made elsewhere meanwhile survive an undo.
      showUndoToast('Card layout reset.', () =>
        mutateSets((sets) => sets.map((st) => (st.id === s.id ? { ...st, ...before } : st))),
      );
    },

    // ── carousel ──
    carouselNext: () =>
      set((s) => {
        const cur = s.sets.find((x) => x.id === s.currentSetId) || s.sets[0];
        if (!cur.words.length) return {};
        return { carouselIndex: (s.carouselIndex + 1) % cur.words.length };
      }),
    carouselPrev: () =>
      set((s) => {
        const cur = s.sets.find((x) => x.id === s.currentSetId) || s.sets[0];
        if (!cur.words.length) return {};
        return { carouselIndex: (s.carouselIndex - 1 + cur.words.length) % cur.words.length };
      }),
    togglePlay: () => {
      set((s) => ({ carouselPlaying: !s.carouselPlaying }));
      get().restartCarouselTimer();
    },
    setSpeed: (v) => {
      const val = Math.max(1, Math.min(60, v || 4));
      mutateSets(
        (sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, carouselSpeed: val } : s)),
        () => get().restartCarouselTimer(),
      );
    },
    restartCarouselTimer: () => {
      if (carouselTimer) clearInterval(carouselTimer);
      if (get().carouselPlaying) {
        const s = getCurrentSet();
        carouselTimer = setInterval(() => get().carouselNext(), (s.carouselSpeed || 4) * 1000);
      }
    },

    // ── reveal ──
    toggleReveal: (wordId) =>
      set((s) => {
        const cur = { ...(s.revealedBySet[s.currentSetId] || {}) };
        cur[wordId] = !cur[wordId];
        return { revealedBySet: { ...s.revealedBySet, [s.currentSetId]: cur } };
      }),
    resetReveal: () => {
      const setId = get().currentSetId;
      const before = get().revealedBySet[setId];
      set((s) => ({ revealedBySet: { ...s.revealedBySet, [setId]: {} } }));
      // Nothing was revealed, so there is nothing worth undoing.
      if (!before || !Object.values(before).some(Boolean)) return;
      showUndoToast('All words hidden again.', () =>
        set((s) => ({ revealedBySet: { ...s.revealedBySet, [setId]: before } })),
      );
    },

    // ── missing word ──
    removeOneWord: () => {
      const s = getCurrentSet();
      const remaining = s.words.map((w) => w.id).filter((id) => !get().missingWord.history.includes(id));
      const pool = remaining.length ? remaining : s.words.map((w) => w.id);
      const history = remaining.length ? get().missingWord.history : [];
      const pick = pool[Math.floor(Math.random() * pool.length)];
      set({ missingWord: { removedId: pick, revealed: false, history: [...history, pick] } });
    },
    revealMissing: () => set((s) => ({ missingWord: { ...s.missingWord, revealed: true } })),

    // ── flyswatter ──
    markFlyswatterWord: (id) => set((s) => ({ flyswatter: { ...s.flyswatter, lastWordId: id } })),
    addFlyswatterScore: (team) => set((s) => ({ flyswatter: { ...s.flyswatter, [team]: s.flyswatter[team] + 1 } })),

    // ── quiz ──
    initQuiz: () => {
      const s = getCurrentSet();
      if (!s.words.length) return;
      const order = shuffle(s.words.map((w) => w.id));
      const targetId = order[0];
      const options = buildQuizOptions(targetId, s.words);
      const teamCount = get().quiz.teamCount || 2;
      set((st) => ({
        quiz: {
          order,
          pointer: 0,
          targetId,
          options,
          answered: false,
          selected: null,
          correct: null,
          teamCount,
          scores: new Array(teamCount).fill(0),
          countdown: st.quiz.countdown || 'off',
          customSeconds: st.quiz.customSeconds || 15,
          timeLeft: null,
          missed: [],
          done: false,
        },
      }));
      startQuizCountdown();
    },
    setTeamCount: (n) =>
      set((s) => ({
        quiz: { ...s.quiz, teamCount: n, scores: new Array(n).fill(0).map((_, i) => s.quiz.scores[i] || 0) },
      })),
    setCountdown: (v) => {
      set((s) => ({ quiz: { ...s.quiz, countdown: v } }));
      startQuizCountdown();
    },
    setQuizCustomSeconds: (v) => {
      const val = Math.max(3, Math.min(300, v || 15));
      set((s) => ({ quiz: { ...s.quiz, customSeconds: val } }));
      if (get().quiz.countdown === 'custom') startQuizCountdown();
    },
    answerQuiz: (optId) => {
      if (get().quiz.answered) return;
      if (quizTimer) clearInterval(quizTimer);
      const correct = optId === get().quiz.targetId;
      set((s) => {
        const missed = correct
          ? s.quiz.missed
          : s.quiz.missed.includes(s.quiz.targetId!)
            ? s.quiz.missed
            : [...s.quiz.missed, s.quiz.targetId!];
        return { quiz: { ...s.quiz, answered: true, selected: optId, correct, missed } };
      });
    },
    addScore: (teamIdx) =>
      set((s) => {
        const scores = [...s.quiz.scores];
        scores[teamIdx] = (scores[teamIdx] || 0) + 1;
        return { quiz: { ...s.quiz, scores } };
      }),
    nextQuestion: () => {
      const s = getCurrentSet();
      set((st) => {
        const pointer = st.quiz.pointer + 1;
        const order = st.quiz.order;
        if (pointer >= order.length) {
          return { quiz: { ...st.quiz, done: true, timeLeft: null } };
        }
        const targetId = order[pointer];
        const options = buildQuizOptions(targetId, s.words);
        return {
          quiz: { ...st.quiz, pointer, order, targetId, options, answered: false, selected: null, correct: null },
        };
      });
      startQuizCountdown();
    },
    playQuizAgain: () => get().initQuiz(),
    createReviewSetFromMissed: () => {
      const s = getCurrentSet();
      const missedWords = s.words.filter((w) => get().quiz.missed.includes(w.id));
      if (!missedWords.length) return;
      const id = 'set-' + Date.now();
      const stamp = Date.now();
      const newSet: WordSet = {
        id,
        name: s.name + ' — Review',
        theme: s.theme,
        gradeLevel: s.gradeLevel,
        tags: s.tags,
        ttsVoice: s.ttsVoice,
        carouselSpeed: 4,
        positions: {},
        cardScale: {},
        printBlanks: {},
        printMode: 'manual',
        printRandomPercent: 30,
        words: missedWords.map((w, i) => ({ ...w, id: w.id + '-rev-' + stamp + '-' + i })),
      };
      mutateSets(
        (sets) => [...sets, newSet],
        () => {
          set({ currentSetId: id, view: 'library' });
          persist(get().sets, get().currentSetId);
        },
      );
    },

    // ── matching / memory game (CX1) ──
    initMatch: () => {
      const s = getCurrentSet();
      const m = get().match;
      const deck = buildMatchDeck(s.words, m.mode);
      const teamCount = m.teamCount || 2;
      set({
        match: {
          ...m,
          cards: deck.cards,
          cols: deck.cols,
          rows: deck.rows,
          pairs: deck.pairs,
          flipped: [],
          matched: [],
          teamCount,
          scores: new Array(teamCount).fill(0),
          turn: 0,
          moves: 0,
          done: false,
        },
      });
    },
    flipMatchCard: (index) =>
      set((s) => {
        const m = s.match;
        const card = m.cards[index];
        // Ignore clicks on an already-found pair, a face-up card, or a full pair.
        if (!card || m.flipped.length >= 2 || m.flipped.includes(index) || m.matched.includes(card.pairId)) {
          return {} as Partial<StoreState>;
        }
        return { match: { ...m, flipped: [...m.flipped, index] } };
      }),
    // Called by the component after the two face-up cards have been shown briefly.
    resolveMatch: () =>
      set((s) => {
        const m = s.match;
        if (m.flipped.length !== 2) return {} as Partial<StoreState>;
        const [a, b] = m.flipped;
        const isMatch = m.cards[a]?.pairId === m.cards[b]?.pairId;
        if (isMatch) {
          const matched = [...m.matched, m.cards[a].pairId];
          const scores = m.scores.slice();
          scores[m.turn] = (scores[m.turn] || 0) + 1;
          return {
            match: {
              ...m,
              matched,
              scores,
              flipped: [],
              moves: m.moves + 1,
              done: matched.length >= m.pairs, // a correct guess keeps the same team's turn
            },
          };
        }
        // Miss: pass the turn to the next team and flip both back down.
        return {
          match: { ...m, flipped: [], moves: m.moves + 1, turn: (m.turn + 1) % Math.max(1, m.teamCount) },
        };
      }),
    setMatchMode: (mode) => {
      set((s) => ({ match: { ...s.match, mode } }));
      get().initMatch();
    },
    setMatchTeamCount: (n) => {
      const teamCount = Math.max(1, Math.min(4, n || 1));
      set((s) => ({ match: { ...s.match, teamCount, scores: new Array(teamCount).fill(0) } }));
      get().initMatch();
    },
    reshuffleMatch: () => get().initMatch(),

    // ── sentence builder (CX2) ──
    initSentence: () => {
      const s = getCurrentSet();
      const st = get().sentence;
      const data = buildSentenceSet(s.words, { mode: st.mode, shuffleOrder: st.shuffleOrder });
      set({ sentence: { ...st, cards: data.cards, total: data.total, index: 0, revealed: false } });
    },
    sentenceNext: () =>
      set((s) => {
        const t = s.sentence.total;
        if (t <= 0) return {} as Partial<StoreState>;
        return { sentence: { ...s.sentence, index: (s.sentence.index + 1) % t, revealed: false } };
      }),
    sentencePrev: () =>
      set((s) => {
        const t = s.sentence.total;
        if (t <= 0) return {} as Partial<StoreState>;
        return { sentence: { ...s.sentence, index: (s.sentence.index - 1 + t) % t, revealed: false } };
      }),
    toggleSentenceReveal: () => set((s) => ({ sentence: { ...s.sentence, revealed: !s.sentence.revealed } })),
    setSentenceMode: (mode) => {
      set((s) => ({ sentence: { ...s.sentence, mode } }));
      get().initSentence();
    },
    setSentenceShuffle: (v) => {
      set((s) => ({ sentence: { ...s.sentence, shuffleOrder: v } }));
      get().initSentence();
    },
    reshuffleSentence: () => get().initSentence(),

    // ── guess the word (CX8) ──
    initGuess: () => {
      const st = get().guess;
      const cards = buildGuessCards(getCurrentSet().words, { shuffleOrder: st.shuffleOrder });
      set({ guess: { ...st, cards, total: cards.length, index: 0, guessed: [], revealed: false } });
    },
    guessLetter: (letter) =>
      set((s) => {
        const g = s.guess;
        const card = g.cards[g.index];
        const l = letter.toUpperCase();
        if (!card || g.revealed || !/^[A-Z]$/.test(l) || g.guessed.includes(l)) return {};
        if (guessProgress(card, g.guessed, g.maxMisses).over) return {};
        return { guess: { ...g, guessed: [...g.guessed, l] } };
      }),
    guessNext: () =>
      set((s) => {
        const t = s.guess.total;
        if (!t) return {};
        return { guess: { ...s.guess, index: (s.guess.index + 1) % t, guessed: [], revealed: false } };
      }),
    guessPrev: () =>
      set((s) => {
        const t = s.guess.total;
        if (!t) return {};
        return { guess: { ...s.guess, index: (s.guess.index - 1 + t) % t, guessed: [], revealed: false } };
      }),
    revealGuess: () => set((s) => ({ guess: { ...s.guess, revealed: true } })),
    setGuessMisses: (n) => set((s) => ({ guess: { ...s.guess, maxMisses: clampMisses(n), guessed: [], revealed: false } })),
    setGuessShuffle: (v) => {
      set((s) => ({ guess: { ...s.guess, shuffleOrder: v } }));
      get().initGuess();
    },
    reshuffleGuess: () => get().initGuess(),

    // ── secret word (CX10) ──
    initSecret: () => {
      const st = get().secret;
      const cards = buildSecretCards(getCurrentSet().words, { shuffleOrder: st.shuffleOrder });
      set({ secret: { ...st, cards, total: cards.length, index: 0, revealed: false } });
    },
    secretNext: () =>
      set((s) => {
        const t = s.secret.total;
        if (!t) return {};
        return { secret: { ...s.secret, index: (s.secret.index + 1) % t, revealed: false } };
      }),
    secretPrev: () =>
      set((s) => {
        const t = s.secret.total;
        if (!t) return {};
        return { secret: { ...s.secret, index: (s.secret.index - 1 + t) % t, revealed: false } };
      }),
    setSecretRevealed: (v) => set((s) => ({ secret: { ...s.secret, revealed: v } })),
    setSecretMode: (m) => set((s) => ({ secret: { ...s.secret, mode: m } })),
    setSecretSeconds: (n) => set((s) => ({ secret: { ...s.secret, seconds: clampSecretSeconds(n) } })),
    setSecretShuffle: (v) => {
      set((s) => ({ secret: { ...s.secret, shuffleOrder: v } }));
      get().initSecret();
    },
    reshuffleSecret: () => get().initSecret(),

    // ── fill the gaps (CX19) ──
    initGaps: (options) => {
      const st = { ...get().gaps, ...options };
      const data = buildMissingLetters(getCurrentSet().words, st);
      set({ gaps: { ...st, items: data.items, index: 0, revealed: [] } });
    },
    gapsStep: (delta) =>
      set((s) => {
        const n = s.gaps.items.length;
        if (!n) return {};
        return { gaps: { ...s.gaps, index: (s.gaps.index + delta + n) % n, revealed: [] } };
      }),
    revealGaps: (cells) =>
      set((s) => ({ gaps: { ...s.gaps, revealed: [...new Set([...s.gaps.revealed, ...cells])] } })),
    hideGaps: () => set((s) => ({ gaps: { ...s.gaps, revealed: [] } })),

    // ── word of the day (CX4) ──
    initWordOfDay: () => {
      const s = getCurrentSet();
      const st = get().wordOfDay;
      const data = buildWordOfDay(s.words, { shuffleOrder: st.shuffleOrder });
      set({ wordOfDay: { ...st, cards: data.cards, total: data.total, index: 0, revealed: false } });
    },
    wordOfDayNext: () =>
      set((s) => {
        const t = s.wordOfDay.total;
        if (t <= 0) return {};
        return { wordOfDay: { ...s.wordOfDay, index: (s.wordOfDay.index + 1) % t, revealed: false } };
      }),
    wordOfDayPrev: () =>
      set((s) => {
        const t = s.wordOfDay.total;
        if (t <= 0) return {};
        return { wordOfDay: { ...s.wordOfDay, index: (s.wordOfDay.index - 1 + t) % t, revealed: false } };
      }),
    toggleWordOfDayReveal: () => set((s) => ({ wordOfDay: { ...s.wordOfDay, revealed: !s.wordOfDay.revealed } })),
    setWordOfDayShuffle: (v) => {
      set((s) => ({ wordOfDay: { ...s.wordOfDay, shuffleOrder: v } }));
      get().initWordOfDay();
    },
    reshuffleWordOfDay: () => get().initWordOfDay(),

    // ── category sort (CX5) ──
    initCategory: () => {
      const s = getCurrentSet();
      const st = get().category;
      // The teacher's bucket count + labels persist on the set; fall back to the
      // live state (or defaults) for a set that has never been sorted before.
      // A set remembers its own bucket count + labels (on `categorySort`). A set
      // that has never been sorted starts at the default count with default
      // headings — it must NOT inherit the previous set's live config, or opening
      // a fresh list would show the last list's group count.
      const cfg = s.categorySort;
      const bucketCount = clampBucketCount(cfg ? cfg.bucketCount : CATEGORY_MIN_BUCKETS);
      const labels = cfg ? cfg.labels : [];
      const data = buildCategorySort(s.words, { shuffleOrder: st.shuffleOrder, bucketCount, labels });
      set({
        category: {
          ...st,
          chips: data.chips,
          buckets: data.buckets,
          total: data.total,
          bucketCount,
          assignments: {}, // a fresh board — nothing sorted yet
        },
      });
    },
    assignChip: (chipId, bucketId) =>
      set((s) => ({ category: { ...s.category, assignments: { ...s.category.assignments, [chipId]: bucketId } } })),
    clearChip: (chipId) =>
      set((s) => {
        const next = { ...s.category.assignments };
        delete next[chipId];
        return { category: { ...s.category, assignments: next } };
      }),
    resetCategoryBoard: () => set((s) => ({ category: { ...s.category, assignments: {} } })),
    setBucketLabel: (index, label) => {
      // Update the live bucket heading, and persist it on the set so the class
      // finds the same categories next time this list is opened.
      set((s) => {
        const buckets = s.category.buckets.map((b, i) =>
          i === index ? { ...b, label: label } : b,
        );
        return { category: { ...s.category, buckets } };
      });
      const labels = get().category.buckets.map((b) => b.label);
      mutateSets((sets) =>
        sets.map((st) =>
          st.id === get().currentSetId
            ? { ...st, categorySort: { bucketCount: get().category.bucketCount, labels } }
            : st,
        ),
      );
    },
    setBucketCount: (n) => {
      const count = clampBucketCount(n);
      const labels = get().category.buckets.map((b) => b.label);
      const buckets = buildBuckets(count, labels);
      const valid = new Set(buckets.map((b) => b.id));
      // Keep assignments that still point at a surviving bucket; drop the rest
      // back to the tray so no chip is stranded in a removed bucket.
      set((s) => {
        const next: SortAssignments = {};
        for (const [chipId, bucketId] of Object.entries(s.category.assignments)) {
          if (typeof bucketId === 'string' && valid.has(bucketId)) next[chipId] = bucketId;
        }
        return { category: { ...s.category, bucketCount: count, buckets, assignments: next } };
      });
      const persistedLabels = buckets.map((b) => b.label);
      mutateSets((sets) =>
        sets.map((st) =>
          st.id === get().currentSetId
            ? { ...st, categorySort: { bucketCount: count, labels: persistedLabels } }
            : st,
        ),
      );
    },
    setCategoryShuffle: (v) => {
      set((s) => ({ category: { ...s.category, shuffleOrder: v } }));
      get().initCategory();
    },
    reshuffleCategory: () => get().initCategory(),

    // ── sheet settings ──
    setBingoCount: (v) => set((s) => ({ bingo: { ...s.bingo, count: Math.max(1, Math.min(30, v || 1)) } })),
    setBingoGridSize: (v) => set((s) => ({ bingo: { ...s.bingo, gridSize: v } })),
    setBingoPerPage: (v) => set((s) => ({ bingo: { ...s.bingo, perPage: v } })),
    setBingoContent: (v) => set((s) => ({ bingo: { ...s.bingo, content: v } })),
    setBingoAllowRepeat: (v) => set((s) => ({ bingo: { ...s.bingo, allowRepeat: v } })),
    setFlashPerPage: (v) => set((s) => ({ flash: { ...s.flash, perPage: v } })),
    setFlashContent: (v) => set((s) => ({ flash: { ...s.flash, content: v } })),
    setFlashCutLines: (v) => set((s) => ({ flash: { ...s.flash, cutLines: v } })),
    setSearchSize: (v) => set((s) => ({ wordsearch: { ...s.wordsearch, size: v } })),
    setSearchDiagonals: (v) => set((s) => ({ wordsearch: { ...s.wordsearch, diagonals: v } })),
    setSearchBackwards: (v) => set((s) => ({ wordsearch: { ...s.wordsearch, backwards: v } })),
    setSearchAnswerKey: (v) => set((s) => ({ wordsearch: { ...s.wordsearch, answerKey: v } })),
    setCrossAnswerKey: (v) => set((s) => ({ crossword: { ...s.crossword, answerKey: v } })),
    setSpellingPrompt: (v) => set((s) => ({ spelling: { ...s.spelling, prompt: v } })),
    setSpellingPerPage: (v) => set((s) => ({ spelling: { ...s.spelling, perPage: v } })),
    setSpellingShuffle: (v) => set((s) => ({ spelling: { ...s.spelling, shuffleOrder: v } })),
    setSpellingAnswerKey: (v) => set((s) => ({ spelling: { ...s.spelling, answerKey: v } })),
    setScrambleHint: (v) => set((s) => ({ scramble: { ...s.scramble, hint: v } })),
    setScrambleWordBank: (v) => set((s) => ({ scramble: { ...s.scramble, wordBank: v } })),
    setScramblePerPage: (v) => set((s) => ({ scramble: { ...s.scramble, perPage: v } })),
    setScrambleShuffle: (v) => set((s) => ({ scramble: { ...s.scramble, shuffleOrder: v } })),
    setScrambleAnswerKey: (v) => set((s) => ({ scramble: { ...s.scramble, answerKey: v } })),
    setAlphaGroupSize: (v) => set((s) => ({ alpha: { ...s.alpha, groupSize: v } })),
    setAlphaShuffle: (v) => set((s) => ({ alpha: { ...s.alpha, shuffleGroups: v } })),
    setAlphaAnswerKey: (v) => set((s) => ({ alpha: { ...s.alpha, answerKey: v } })),
    setRollRows: (v) => set((s) => ({ roll: { ...s.roll, rows: v } })),
    setRollShuffle: (v) => set((s) => ({ roll: { ...s.roll, shuffleOrder: v } })),
    setRollPictures: (v) => set((s) => ({ roll: { ...s.roll, pictures: v } })),
    setTracePerPage: (v) => set((s) => ({ trace: { ...s.trace, perPage: v } })),
    setTraceRepeats: (v) => set((s) => ({ trace: { ...s.trace, repeats: v } })),
    setTracePictures: (v) => set((s) => ({ trace: { ...s.trace, pictures: v } })),
    setPicMatch: (patch) => set((s) => ({ picmatch: { ...s.picmatch, ...patch } })),
    setLettersBlanks: (v) => set((s) => ({ letters: { ...s.letters, blanks: v } })),
    setLettersMode: (v) => set((s) => ({ letters: { ...s.letters, mode: v } })),
    setLettersPictures: (v) => set((s) => ({ letters: { ...s.letters, pictures: v } })),
    setLettersWordBank: (v) => set((s) => ({ letters: { ...s.letters, wordBank: v } })),
    setLettersPerPage: (v) => set((s) => ({ letters: { ...s.letters, perPage: v } })),
    setLettersShuffle: (v) => set((s) => ({ letters: { ...s.letters, shuffleOrder: v } })),
    setLettersAnswerKey: (v) => set((s) => ({ letters: { ...s.letters, answerKey: v } })),
    reshuffleSheet: (kind) => set((s) => ({ salt: { ...s.salt, [kind]: s.salt[kind] + 1 } })),
    toggleSheetEditor: () => set((s) => ({ sheetEditorOpen: !s.sheetEditorOpen })),
    setSheetColW: (w) => set({ sheetColW: w }),
    setPrintCredit: (v) => set({ printCredit: v }),

    // ── print handout ──
    openPrint: () => set({ printOpen: true }),
    closePrint: () => set({ printOpen: false }),
    togglePrintBlank: (wordId) =>
      mutateSets((sets) =>
        sets.map((s) => {
          if (s.id !== get().currentSetId) return s;
          const pb = { ...s.printBlanks };
          pb[wordId] = !pb[wordId];
          return { ...s, printBlanks: pb };
        }),
      ),
    setPrintMode: (mode) =>
      mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, printMode: mode } : s))),
    setPrintPercent: (v) =>
      mutateSets((sets) => sets.map((s) => (s.id === get().currentSetId ? { ...s, printRandomPercent: v } : s))),
    shuffleRandomBlanks: () => {
      const s = getCurrentSet();
      const n = Math.round(((s.printRandomPercent || 30) / 100) * s.words.length);
      const ids = shuffle(s.words.map((w) => w.id)).slice(0, n);
      const pb: Record<string, boolean> = {};
      ids.forEach((id) => (pb[id] = true));
      mutateSets((sets) => sets.map((st) => (st.id === s.id ? { ...st, printBlanks: pb } : st)));
    },
  };
});

/** Selector helper: the current set (falls back to the first). */
export function currentSet(s: Store): WordSet {
  return s.sets.find((x) => x.id === s.currentSetId) || s.sets[0];
}
