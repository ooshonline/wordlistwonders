import { useStore, currentSet } from '../store';
import { WordWall } from '../activities/WordWall';
import { Carousel } from '../activities/Carousel';
import { Reveal } from '../activities/Reveal';
import { Quiz } from '../activities/Quiz';
import { MissingWord } from '../activities/MissingWord';
import { Flyswatter } from '../activities/Flyswatter';
import { Matching } from '../activities/Matching';
import { SentenceBuilder } from '../activities/SentenceBuilder';
import { FillGaps } from '../activities/FillGaps';
import { WordOfDay } from '../activities/WordOfDay';
import { GuessWord } from '../activities/GuessWord';
import { SecretWord } from '../activities/SecretWord';
import { CategorySort } from '../activities/CategorySort';
import { SheetWorkspace } from '../sheets/SheetWorkspace';
import { EmptyList } from '../components/EmptyList';

export function Display() {
  const mode = useStore((s) => s.displayMode);
  // A list with no words would give a blank board or an empty printed page, so
  // every activity shows the same "add words" prompt instead (U6).
  const isEmpty = useStore((s) => currentSet(s)?.words.length === 0);
  if (isEmpty) return <EmptyList />;
  switch (mode) {
    case 'grid':
      return <WordWall />;
    case 'carousel':
      return <Carousel />;
    case 'reveal':
      return <Reveal />;
    case 'quiz':
      return <Quiz />;
    case 'missing':
      return <MissingWord />;
    case 'flyswatter':
      return <Flyswatter />;
    case 'matching':
      return <Matching />;
    case 'sentence':
      return <SentenceBuilder />;
    case 'wordday':
      return <WordOfDay />;
    case 'category':
      return <CategorySort />;
    case 'guess':
      return <GuessWord />;
    case 'secret':
      return <SecretWord />;
    case 'gaps':
      return <FillGaps />;
    case 'bingo':
    case 'flashcards':
    case 'wordsearch':
    case 'crossword':
    case 'spelling':
    case 'scramble':
    case 'alpha':
    case 'roll':
    case 'trace':
    case 'letters':
    case 'picmatch':
      return <SheetWorkspace />;
    default:
      return null;
  }
}
