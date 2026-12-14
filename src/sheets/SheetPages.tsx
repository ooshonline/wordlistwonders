import type { CSSProperties, ReactNode } from 'react';
import { C, DISPLAY } from '../tokens';
import { ImageSlot } from '../components/ImageSlot';
import type { SheetPage } from './buildSheet';
import { isOneSound } from '../generators/missingLetters';
import { traceFontPx } from '../generators/traceWrite';
import {
  bingoCellImageStyle,
  bingoCellStyle,
  bingoCellTextStyle,
  clueBody,
  findWordsLabel,
  flashCardStyle,
  flashImageStyle,
  flashTextStyle,
} from './styles';

// One US-Letter worksheet page (816×1056 at 96dpi). Screen-only shadow; print
// rules strip the chrome. Header + optional Name/Date line + activity body.
export function SheetPageView({ page }: { page: SheetPage }) {
  return (
    <div
      className="vw-sheet"
      style={{
        width: 816,
        flex: 'none',
        marginInline: 'auto',
        minHeight: 1056,
        background: '#ffffff',
        boxShadow: '0 12px 32px rgba(26,50,96,0.16)',
        padding: 52,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        gap: 22,
        color: C.ink,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: 16,
          borderBottom: `2px solid ${C.borderLight}`,
          paddingBottom: 10,
        }}
      >
        <div style={{ fontFamily: DISPLAY, fontSize: 26, fontWeight: 800 }}>{page.title}</div>
        <div
          style={{
            fontSize: 12,
            fontWeight: 800,
            opacity: 0.45,
            whiteSpace: 'nowrap',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
          }}
        >
          {page.subtitle}
        </div>
      </div>

      {page.showNameLine && (
        <div style={{ display: 'flex', gap: 28, fontSize: 13, fontWeight: 800, color: C.placeholderInk }}>
          <div style={{ flex: 1, borderBottom: `2px dotted ${C.dotted}`, paddingBottom: 5 }}>Name</div>
          <div style={{ width: 190, borderBottom: `2px dotted ${C.dotted}`, paddingBottom: 5 }}>Date</div>
        </div>
      )}

      {page.kind === 'bingo' && <BingoBody page={page} />}
      {page.kind === 'flash' && <FlashBody page={page} />}
      {page.kind === 'search' && <SearchBody page={page} />}
      {page.kind === 'cross' && <CrossBody page={page} />}
      {page.kind === 'spelling' && <SpellingBody page={page} />}
      {page.kind === 'scramble' && <ScrambleBody page={page} />}
      {page.kind === 'alpha' && <AlphaBody page={page} />}
      {page.kind === 'roll' && <RollBody page={page} />}
      {page.kind === 'trace' && <TraceBody page={page} />}
      {page.kind === 'letters' && <LettersBody page={page} />}
      {page.kind === 'picmatch' && <PicMatchBody page={page} />}

      {page.credit && (
        <div
          style={{
            marginTop: 'auto',
            paddingTop: 12,
            borderTop: `1px solid ${C.borderLight}`,
            fontSize: 11,
            fontWeight: 700,
            textAlign: 'center',
            letterSpacing: '0.02em',
            color: C.placeholderInk,
          }}
        >
          {page.credit}
        </div>
      )}
    </div>
  );
}

function BingoBody({ page }: { page: Extract<SheetPage, { kind: 'bingo' }> }) {
  return (
    <div
      style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: `repeat(${page.columns}, minmax(0,1fr))`,
        gap: 26,
        alignContent: 'center',
      }}
    >
      {page.cards.map((card, ci) => (
        <div
          key={ci}
          className="vw-bingo-card"
          style={{ border: `2px solid ${C.ink}`, borderRadius: 16, padding: 16 }}
        >
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: 14,
              fontWeight: 800,
              textAlign: 'center',
              marginBottom: 10,
              letterSpacing: '0.04em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {card.title}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${card.size}, 1fr)`, gap: 6 }}>
            {card.cells.map((c, i) => (
              <div key={i} style={bingoCellStyle(c.kind, page.content)}>
                {c.showImage && c.slotId && (
                  <div style={bingoCellImageStyle}>
                    <ImageSlot id={c.slotId} fit="contain" shape="rounded" radius={8} placeholder="" />
                  </div>
                )}
                {c.showText && <div style={bingoCellTextStyle(page.content)}>{c.text}</div>}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function FlashBody({ page }: { page: Extract<SheetPage, { kind: 'flash' }> }) {
  return (
    <div
      style={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: `repeat(${page.columns}, 1fr)`,
        gridTemplateRows: `repeat(${page.rows}, 1fr)`,
      }}
    >
      {page.cards.map((card, i) => (
        <div key={i} className="vw-flashcard" style={flashCardStyle(page.cutLines)}>
          {card.showImage && (
            <div style={flashImageStyle}>
              <ImageSlot id={card.slotId} fit="contain" shape="rounded" radius={12} placeholder="" />
            </div>
          )}
          {card.showText && <div style={flashTextStyle(page.perPage)}>{card.text}</div>}
        </div>
      ))}
    </div>
  );
}

function SearchBody({ page }: { page: Extract<SheetPage, { kind: 'search' }> }) {
  const px = page.cellPx;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26, alignItems: 'center' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${page.size}, ${px}px)`, border: `2px solid ${C.ink}` }}>
        {page.cells.map((c, i) => (
          <div
            key={i}
            style={{
              width: px,
              height: px,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: `1px solid ${C.borderLight}`,
              fontSize: Math.round(px * 0.5),
              fontFamily: "'Nunito', sans-serif",
              ...(page.isKey && c.inWord
                ? { background: C.tealTint, color: C.tealInk, fontWeight: 800 }
                : { color: C.ink, fontWeight: 700 }),
            }}
          >
            {c.ch}
          </div>
        ))}
      </div>
      <div style={{ width: '100%' }}>
        <div style={findWordsLabel}>Find these words</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '8px 18px' }}>
          {page.bank.map((b, i) => (
            <div key={i} style={{ fontSize: 15, fontWeight: 700, letterSpacing: '0.03em' }}>
              {b}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SpellingBody({ page }: { page: Extract<SheetPage, { kind: 'spelling' }> }) {
  const isImage = page.prompt === 'image';
  // Small teacher/student instruction under the header (skipped on the key).
  const instruction = page.isKey
    ? 'Answer key — the correct spelling for every item.'
    : isImage
      ? 'Write the word for each picture on the line.'
      : 'Listen to each word your teacher reads, then write it on the line.';

  const NumberLine = ({ item }: { item: (typeof page.items)[number] }) => (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
      <span style={spellNum}>{item.num}.</span>
      <div style={spellLine}>{item.showAnswer && <span style={spellAnswer}>{item.answer}</span>}</div>
    </div>
  );

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.placeholderInk }}>{instruction}</div>
      {isImage ? (
        <div
          style={{
            flex: 1,
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0,1fr))',
            gap: '26px 34px',
            alignContent: 'start',
          }}
        >
          {page.items.map((it) => (
            <div key={it.num} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div
                style={{
                  height: 132,
                  border: `2px solid ${C.borderLight}`,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                <ImageSlot id={it.slotId} fit="contain" shape="rounded" radius={10} placeholder="" />
              </div>
              <NumberLine item={it} />
            </div>
          ))}
        </div>
      ) : (
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr', gap: 20, alignContent: 'start' }}>
          {page.items.map((it) => (
            <NumberLine key={it.num} item={it} />
          ))}
        </div>
      )}
    </div>
  );
}

const spellNum: CSSProperties = {
  fontFamily: DISPLAY,
  fontSize: 18,
  fontWeight: 800,
  color: C.ink,
  minWidth: 30,
  textAlign: 'right',
};
const spellLine: CSSProperties = {
  flex: 1,
  minWidth: 0,
  borderBottom: `2px dotted ${C.dotted}`,
  minHeight: 36,
  paddingBottom: 4,
  display: 'flex',
  alignItems: 'flex-end',
};
const spellAnswer: CSSProperties = {
  fontSize: 19,
  fontWeight: 800,
  color: C.tealInk,
  letterSpacing: '0.02em',
};

function ScrambleBody({ page }: { page: Extract<SheetPage, { kind: 'scramble' }> }) {
  const withPicture = page.hint === 'picture';
  const instruction = page.isKey
    ? 'Answer key — the unscrambled word for every item.'
    : page.wordBank.length
      ? 'Unscramble the letters to make a word from the word bank. Write it on the line.'
      : 'Unscramble the letters to make a word. Write it on the line.';

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.placeholderInk }}>{instruction}</div>

      {page.wordBank.length > 0 && (
        <div
          style={{
            border: `2px solid ${C.borderLight}`,
            borderRadius: 12,
            padding: '10px 14px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            gap: '6px 18px',
          }}
        >
          <span style={{ ...scrambleLabel, marginRight: 4 }}>Word bank</span>
          {page.wordBank.map((word, i) => (
            <span key={i} style={{ fontSize: 16, fontWeight: 700 }}>
              {word}
            </span>
          ))}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          // Picture cards are tall, so they go four across to keep 12 on a page.
          gridTemplateColumns: `repeat(${withPicture ? 4 : 2}, minmax(0,1fr))`,
          gap: withPicture ? '22px 20px' : '26px 40px',
          alignContent: 'start',
        }}
      >
        {page.items.map((it) => (
          <div key={it.num} style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
            {withPicture && (
              <div
                style={{
                  height: 92,
                  border: `2px solid ${C.borderLight}`,
                  borderRadius: 12,
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                <ImageSlot id={it.slotId} fit="contain" shape="rounded" radius={10} placeholder="" />
              </div>
            )}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0 }}>
              <span style={spellNum}>{it.num}.</span>
              <span style={{ ...scrambleLetters, fontSize: withPicture ? 18 : 22 }}>{it.scrambled}</span>
            </div>
            <div style={{ ...spellLine, marginLeft: withPicture ? 0 : 40 }}>
              {it.showAnswer ? (
                <span style={spellAnswer}>{it.answer}</span>
              ) : (
                page.hint === 'firstLetter' && <span style={scrambleFirst}>{it.firstLetter}</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const scrambleLabel: CSSProperties = {
  fontSize: 11,
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
  color: C.placeholderInk,
};
const scrambleLetters: CSSProperties = {
  fontFamily: DISPLAY,
  fontSize: 22,
  fontWeight: 800,
  letterSpacing: '0.18em',
  overflowWrap: 'anywhere',
  minWidth: 0,
};
const scrambleFirst: CSSProperties = {
  fontSize: 19,
  fontWeight: 800,
  color: C.placeholderInk,
};

/** Width of the open space between the two columns of dots (students draw here). */
const MATCH_GAP = 232;

function PicMatchBody({ page }: { page: Extract<SheetPage, { kind: 'picmatch' }> }) {
  const { rowPx, picPx, fontPx } = page;
  const row: CSSProperties = { height: rowPx, display: 'flex', alignItems: 'center', gap: 12 };
  const dot = <span style={{ width: 12, height: 12, borderRadius: 999, background: C.ink, flex: 'none' }} />;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ fontSize: 15, fontWeight: 700 }}>
        {page.isKey ? 'Answer key.' : 'Draw a line from each picture to its word.'}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div>
          {page.pictures.map((p) => (
            <div key={p.slotId} style={row}>
              <span style={{ width: 28, fontWeight: 800, fontSize: 16 }}>{p.num}.</span>
              <div style={{ width: picPx, height: picPx, border: `2px solid ${C.borderLight}`, borderRadius: 14, padding: 4 }}>
                <ImageSlot id={p.slotId} fit="contain" shape="rounded" radius={10} placeholder="" />
              </div>
              {dot}
            </div>
          ))}
        </div>
        <svg width={MATCH_GAP} height={rowPx * page.pictures.length} style={{ flex: 'none' }} aria-hidden>
          {page.isKey &&
            page.words.map((w, i) => (
              <line
                key={w.text}
                x1={0}
                y1={rowPx * (w.match + 0.5)}
                x2={MATCH_GAP}
                y2={rowPx * (i + 0.5)}
                stroke={C.tealDeep}
                strokeWidth={3}
              />
            ))}
        </svg>
        <div style={{ width: 240 }}>
          {page.words.map((w) => (
            <div key={w.text} style={row}>
              {dot}
              <span style={{ fontFamily: DISPLAY, fontWeight: 700, fontSize: fontPx, lineHeight: 1.15, minWidth: 0, overflowWrap: 'anywhere' }}>
                {w.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function LettersBody({ page }: { page: Extract<SheetPage, { kind: 'letters' }> }) {
  const { picPx } = page;
  const instruction = page.isKey
    ? 'Answer key — the missing letters are shaded.'
    : isOneSound(page.mode)
      ? `Listen to each word. Write its ${page.mode} letter.`
      : page.wordBank.length
        ? 'Fill in the missing letters to make a word from the word bank.'
        : 'Fill in the missing letters to finish each word.';

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.placeholderInk }}>{instruction}</div>

      {page.wordBank.length > 0 && (
        <div
          style={{
            border: `2px solid ${C.borderLight}`,
            borderRadius: 12,
            padding: '10px 14px',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'baseline',
            gap: '6px 18px',
          }}
        >
          <span style={{ ...scrambleLabel, marginRight: 4 }}>Word bank</span>
          {page.wordBank.map((word, i) => (
            <span key={i} style={{ fontSize: 16, fontWeight: 700 }}>
              {word}
            </span>
          ))}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${page.cols}, minmax(0,1fr))`,
          gap: '14px 40px',
          alignContent: 'start',
        }}
      >
        {page.items.map(({ boxPx, ...it }) => (
          <div key={it.num} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, minHeight: page.rowPx }}>
            <span style={{ ...spellNum, minWidth: 24 }}>{it.num}.</span>
            {picPx > 0 && (
              <div
                style={{
                  width: picPx,
                  height: picPx,
                  flex: 'none',
                  border: `2px solid ${C.borderLight}`,
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                <ImageSlot id={it.slotId} fit="contain" shape="rounded" radius={8} placeholder="" />
              </div>
            )}
            {/* One box per letter; spaces / hyphens print as plain gaps. */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, minWidth: 0 }}>
              {it.cells.map((cell, k) =>
                cell.isLetter ? (
                  <span
                    key={k}
                    style={{
                      width: boxPx,
                      height: boxPx,
                      flex: 'none',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 6,
                      // Gaps get a darker frame so they stand out in black-and-white print.
                      border: cell.hidden ? `2px solid ${C.ink}` : `2px solid ${C.dotted}`,
                      background: cell.hidden && page.isKey ? C.tealTint : '#ffffff',
                      fontFamily: DISPLAY,
                      fontSize: Math.round(boxPx * 0.62),
                      fontWeight: 800,
                      lineHeight: 1,
                      color: cell.hidden ? C.tealInk : C.ink,
                    }}
                  >
                    {cell.hidden && !page.isKey ? '' : cell.ch}
                  </span>
                ) : (
                  <span key={k} style={{ width: cell.ch === ' ' ? boxPx / 2 : 'auto', fontSize: Math.round(boxPx * 0.62), fontWeight: 800, alignSelf: 'center' }}>
                    {cell.ch === ' ' ? '' : cell.ch}
                  </span>
                ),
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CrossBody({ page }: { page: Extract<SheetPage, { kind: 'cross' }> }) {
  const px = page.cellPx;
  // Tall, narrow grids put the clues beside the grid (one column) so the page
  // still fits; otherwise clues sit below in Across | Down columns.
  const side = page.cluesBeside;
  return (
    <div style={{ display: 'flex', flexDirection: side ? 'row' : 'column', gap: 28, alignItems: 'flex-start' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${page.cols}, ${px}px)`,
          justifyContent: 'center',
          flex: 'none',
          alignSelf: side ? 'flex-start' : 'center',
        }}
      >
        {page.cells.map((c, i) =>
          c.letter ? (
            <div
              key={i}
              style={{
                position: 'relative',
                width: px,
                height: px,
                border: `1.5px solid ${C.ink}`,
                background: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: Math.round(px * 0.5),
                color: C.ink,
              }}
            >
              {c.num && (
                <span style={{ position: 'absolute', top: 1, left: 3, fontSize: 9, fontWeight: 800, opacity: 0.7 }}>
                  {c.num}
                </span>
              )}
              {c.showLetter && <span>{c.letter}</span>}
            </div>
          ) : (
            <div key={i} style={{ width: px, height: px }} />
          ),
        )}
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: side ? 'minmax(0,1fr)' : '1fr 1fr',
          gap: side ? 16 : 28,
          flex: 1,
          minWidth: 0,
          alignSelf: 'stretch',
          alignContent: 'start',
        }}
      >
        <div>
          <div style={{ ...findWordsLabel, color: C.teal }}>Across</div>
          {page.across.map((cl) => (
            <div key={cl.num} style={clueBody}>
              <b>{cl.num}.</b> {cl.clue}
            </div>
          ))}
        </div>
        <div>
          <div style={{ ...findWordsLabel, color: C.orange }}>Down</div>
          {page.down.map((cl) => (
            <div key={cl.num} style={clueBody}>
              <b>{cl.num}.</b> {cl.clue}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AlphaBody({ page }: { page: Extract<SheetPage, { kind: 'alpha' }> }) {
  const instruction = page.isKey
    ? 'Answer key — each set in ABC order.'
    : 'Write each set of words in ABC order. Look at the first letter; if two match, look at the next one.';

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.placeholderInk }}>{instruction}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '22px 28px', alignContent: 'start' }}>
        {page.groups.map((g) => (
          <div
            key={g.num}
            style={{
              border: `2px solid ${C.borderLight}`,
              borderRadius: 14,
              padding: '12px 16px 14px',
              display: 'flex',
              flexDirection: 'column',
              gap: 4,
              minWidth: 0,
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '2px 14px', marginBottom: 2 }}>
              <span style={scrambleLabel}>Set {g.num}</span>
              {g.jumbled.map((word, i) => (
                <span key={i} style={{ fontSize: 16, fontWeight: 800, overflowWrap: 'anywhere' }}>
                  {word}
                </span>
              ))}
            </div>
            {g.sorted.map((word, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-end', gap: 10, minWidth: 0 }}>
                <span style={{ ...spellNum, fontSize: 15, minWidth: 22 }}>{i + 1}.</span>
                <div style={{ ...spellLine, minHeight: 28 }}>
                  {g.showAnswer && <span style={{ ...spellAnswer, fontSize: 16 }}>{word}</span>}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Roll & Read ─────────────────────────────────────────────────────────────
// Pip positions (0–8, a 3×3 grid read left-to-right, top-to-bottom) per die face.
const DIE_PIPS: number[][] = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
// Fixed row heights (measured) keep every grid inside one US-Letter page.
const ROLL_ROW_H: Record<number, number> = { 4: 150, 6: 100, 8: 76 };

function DieFace({ face }: { face: number }) {
  const pips = DIE_PIPS[face - 1];
  return (
    <div
      aria-label={`Die face ${face}`}
      style={{
        width: 40,
        height: 40,
        border: `2.5px solid ${C.ink}`,
        borderRadius: 9,
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gridTemplateRows: 'repeat(3, 1fr)',
        padding: 4,
        boxSizing: 'border-box',
        background: '#ffffff',
      }}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {pips.includes(i) && <div style={{ width: 7, height: 7, borderRadius: '50%', background: C.ink }} />}
        </div>
      ))}
    </div>
  );
}

function RollBody({ page }: { page: Extract<SheetPage, { kind: 'roll' }> }) {
  const rowH = ROLL_ROW_H[page.rows.length] ?? 100;
  // Longer words/phrases step down so they stay inside the cell.
  const wordSize = (text: string) => {
    const base = page.pictures ? (rowH < 90 ? 13 : 16) : rowH < 90 ? 18 : 22;
    return text.length > 14 ? base - 5 : text.length > 9 ? base - 3 : base;
  };

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.placeholderInk }}>
        Roll the die. Read the next word in that column, then color its circle. Which column fills up first?
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0,1fr))', gap: 6 }}>
        {[1, 2, 3, 4, 5, 6].map((face) => (
          <div key={face} style={{ display: 'flex', justifyContent: 'center', paddingBottom: 4 }}>
            <DieFace face={face} />
          </div>
        ))}
        {page.rows.flat().map((cell, i) => (
          <div
            key={i}
            style={{
              height: rowH,
              border: `2px solid ${C.borderLight}`,
              borderRadius: 10,
              padding: '6px 6px 18px',
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              position: 'relative',
              minWidth: 0,
            }}
          >
            {page.pictures && (
              <div style={{ width: '100%', flex: 1, minHeight: 0 }}>
                <ImageSlot id={cell.slotId} fit="contain" shape="rounded" radius={6} placeholder="" />
              </div>
            )}
            <div
              style={{
                fontSize: wordSize(cell.text),
                fontWeight: 800,
                lineHeight: 1.1,
                textAlign: 'center',
                overflowWrap: 'anywhere',
                maxWidth: '100%',
              }}
            >
              {cell.text}
            </div>
            <div
              style={{
                position: 'absolute',
                right: 6,
                bottom: 5,
                width: 11,
                height: 11,
                borderRadius: '50%',
                border: `1.5px solid ${C.dotted}`,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// Trace & Write: fixed row heights that fit one page even with a wrapped title
// and the credit line (≈680px of rows inside the 1056px sheet).
const TRACE_ROWS_H = 680;
const TRACE_ROW_GAP = 14;
const TRACE_BAND_GAP = 6;
const TRACE_TEXT_W = 712 - 42; // page width minus the number column
const TRACE_COPY_GAP = 28;
// Nunito metrics (em): with line-height = band height the baseline sits at
// band/2 + 0.329em; ascenders reach ~0.76em above it, lowercase ~0.49em.
const NUNITO_BASELINE = 0.329;
const NUNITO_CAP = 0.76;
const NUNITO_X = 0.49;

/** One set of handwriting guide lines (top, dashed middle, baseline), placed
 *  from the font metrics so the trace letters sit exactly on them. */
function GuideBand({ band, font, children }: { band: number; font: number; children?: ReactNode }) {
  const base = band / 2 + NUNITO_BASELINE * font;
  const line = (top: number, style: CSSProperties) => (
    <div style={{ position: 'absolute', left: 0, right: 0, top: Math.round(top), ...style }} />
  );
  return (
    <div style={{ position: 'relative', height: band, minWidth: 0 }}>
      {line(base - NUNITO_CAP * font, { borderTop: `1.5px solid ${C.borderLight}` })}
      {line(base - NUNITO_X * font, { borderTop: `1.5px dashed ${C.dotted}` })}
      {line(base, { borderTop: `2px solid ${C.placeholderInk}` })}
      {children}
    </div>
  );
}

function TraceBody({ page }: { page: Extract<SheetPage, { kind: 'trace' }> }) {
  const rowH = Math.floor((TRACE_ROWS_H - TRACE_ROW_GAP * (page.perPage - 1)) / page.perPage);
  const band = Math.floor((rowH - TRACE_BAND_GAP) / 2);
  const textW = TRACE_TEXT_W - (page.pictures ? rowH + 12 : 0);

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ fontSize: 14, fontWeight: 700, color: C.placeholderInk }}>
        Trace each word, then write it on your own on the lines below.
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: TRACE_ROW_GAP }}>
        {page.items.map((item) => {
          const font = traceFontPx(item.text, page.repeats, band, textW, TRACE_COPY_GAP);
          return (
            <div key={item.num} style={{ display: 'flex', gap: 12, height: rowH, minWidth: 0 }}>
              <div style={{ width: 30, flex: 'none', fontSize: 16, fontWeight: 800, color: C.placeholderInk, paddingTop: 4 }}>
                {item.num}.
              </div>
              {page.pictures && (
                <div style={{ width: rowH, height: rowH, flex: 'none' }}>
                  <ImageSlot id={item.slotId} fit="contain" shape="rounded" radius={8} placeholder="" />
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: TRACE_BAND_GAP }}>
                <GuideBand band={band} font={font}>
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      display: 'flex',
                      gap: TRACE_COPY_GAP,
                      fontFamily: "'Nunito', sans-serif",
                      fontSize: font,
                      fontWeight: 800,
                      lineHeight: band + 'px',
                      whiteSpace: 'nowrap',
                      color: 'transparent',
                      WebkitTextStroke: `1.4px ${C.placeholderInk}`,
                      paddingLeft: 6,
                    }}
                  >
                    {Array.from({ length: page.repeats }, (_, i) => (
                      <span key={i}>{item.text}</span>
                    ))}
                  </div>
                </GuideBand>
                <GuideBand band={band} font={font} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
