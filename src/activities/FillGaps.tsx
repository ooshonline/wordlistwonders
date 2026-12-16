import { useEffect, useRef, useState } from 'react';
import { useStore, currentSet } from '../store';
import { C, DISPLAY } from '../tokens';
import { Confetti } from '../components/Confetti';
import { ImageSlot } from '../components/ImageSlot';
import { Icon, icons, Kbd, KeyTip, LabeledSeg } from '../components/ui';
import { useActivityKeys, FORWARD_KEYS, BACK_KEYS } from '../components/activityKeys';
import { isOneSound, nextGap, type LettersMode } from '../generators/missingLetters';

// Fill the Gaps projector game (CX19): one word, big, with 1–3 letters missing.
// The class says each missing letter, then the teacher taps its box to check.
// Uses the same generator as the Missing Letters worksheet.
export function FillGaps() {
  const set = useStore(currentSet);
  const contentMode = useStore((s) => s.contentMode);
  const { items, index, revealed, blanks, mode, shuffleOrder } = useStore((s) => s.gaps);
  const initGaps = useStore((s) => s.initGaps);
  const step = useStore((s) => s.gapsStep);
  const reveal = useStore((s) => s.revealGaps);
  const hide = useStore((s) => s.hideGaps);

  // Rebuild on mount and when the active list changes.
  useEffect(() => {
    initGaps();
  }, [set.id, initGaps]);

  const item = items[index];

  // Celebrate (G9) when the last missing letter is revealed. Only a false -> true
  // change on the same word counts, so stepping to a word never fires it.
  const isSolved = !!item && nextGap(item.cells, revealed) < 0;
  const prevSolved = useRef({ slot: item?.slotId, solved: isSolved });
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    const prev = prevSolved.current;
    if (item && prev.slot === item.slotId && !prev.solved && isSolved) setBurst((b) => b + 1);
    prevSolved.current = { slot: item?.slotId, solved: isSolved };
  }, [item, isSolved]);

  useActivityKeys((key) => {
    if (!item) return false;
    if (FORWARD_KEYS.includes(key)) {
      const gap = nextGap(item.cells, revealed);
      if (gap >= 0) reveal([gap]);
      else step(1);
      return true;
    }
    if (BACK_KEYS.includes(key)) {
      step(-1);
      return true;
    }
    return false;
  });

  if (!item) {
    return (
      <div style={wrap}>
        <div style={{ fontFamily: DISPLAY, fontSize: 26, color: C.ink }}>No words yet</div>
        <div style={{ fontSize: 16, color: C.placeholderInk, maxWidth: 420, textAlign: 'center' }}>
          Add words with at least two letters in the Editor and they'll appear here.
        </div>
      </div>
    );
  }

  const solved = nextGap(item.cells, revealed) < 0;
  // Boxes shrink as the word (or phrase) gets longer so it fits the screen.
  const box = `clamp(26px, ${Math.floor(70 / item.cells.length)}vw, 88px)`;

  return (
    <div style={wrap}>
      {burst > 0 && <Confetti burstKey={burst} pieces={50} />}
      {contentMode !== 'wordOnly' && (
        <div style={{ width: 'min(300px, 70%)', height: 'min(220px, 28vh)', flexShrink: 0 }}>
          <ImageSlot key={item.slotId} id={item.slotId} fit="contain" shape="rounded" radius={20} placeholder="Picture cue" />
        </div>
      )}

      <div role="group" aria-label="Word with missing letters" style={wordRow}>
        {item.cells.map((cell, i) => {
          const size: React.CSSProperties = {
            width: box,
            height: box,
            fontSize: `calc(${box} * 0.62)`,
            fontFamily: DISPLAY,
            fontWeight: 800,
            lineHeight: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 0,
            borderRadius: `calc(${box} * 0.16)`,
          };
          const k = `${item.slotId}-${i}`;
          if (!cell.isLetter) {
            return (
              <span key={k} style={{ ...size, width: `calc(${box} * 0.5)`, color: C.ink }}>
                {cell.ch}
              </span>
            );
          }
          if (cell.hidden && !revealed.includes(i)) {
            return (
              <button
                key={k}
                type="button"
                aria-label={`Show missing letter ${i + 1}`}
                onClick={() => reveal([i])}
                style={{ ...size, background: C.surface, border: `4px dashed ${C.teal}`, cursor: 'pointer' }}
              />
            );
          }
          return (
            <span
              key={k}
              className={cell.hidden ? 'vw-reveal-pop' : undefined}
              style={{
                ...size,
                background: cell.hidden ? C.tealTint : C.surface,
                border: `3px solid ${cell.hidden ? C.teal : C.borderLight}`,
                color: C.ink,
              }}
            >
              {cell.ch}
            </span>
          );
        })}
      </div>

      <div style={row}>
        <button type="button" aria-label="Previous word" onClick={() => step(-1)} style={navBtn}>
          <Icon path={icons.chevronLeft} size={26} />
        </button>
        <button
          type="button"
          onClick={() => (solved ? hide() : reveal(item.cells.map((_, i) => i)))}
          style={textBtn}
        >
          {solved ? 'Hide letters' : 'Show the word'}
        </button>
        <button type="button" aria-label="Next word" onClick={() => step(1)} style={navBtn}>
          <Icon path={icons.chevronRight} size={26} />
        </button>
        <div style={{ fontSize: 14, fontWeight: 700, color: C.ink2 }}>
          {index + 1} / {items.length}
        </div>
      </div>

      <div style={row}>
        {!isOneSound(mode) && (
          <LabeledSeg
            label="Missing"
            name="vw-gaps-blanks"
            value={blanks}
            onChange={(v) => initGaps({ blanks: Number(v) })}
            options={[
              { value: 1, label: '1' },
              { value: 2, label: '2' },
              { value: 3, label: '3' },
            ]}
          />
        )}
        <LabeledSeg
          label="Which letters"
          name="vw-gaps-mode"
          value={mode}
          onChange={(v) => initGaps({ mode: v as LettersMode })}
          options={[
            { value: 'any', label: 'Any' },
            { value: 'vowels', label: 'Vowels only' },
            { value: 'first', label: 'First letter' },
            { value: 'last', label: 'Last letter' },
          ]}
        />
        <LabeledSeg
          label="Order"
          name="vw-gaps-order"
          value={shuffleOrder}
          onChange={(v) => initGaps({ shuffleOrder: Boolean(v) })}
          options={[
            { value: false, label: 'List order' },
            { value: true, label: 'Shuffle' },
          ]}
        />
      </div>

      <KeyTip>
        Tip: <Kbd>Space</Kbd> or <Kbd>→</Kbd> fills the next gap, then moves on. <Kbd>←</Kbd> goes back a word.
      </KeyTip>
    </div>
  );
}

const wrap: React.CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  // "safe" keeps the top reachable when the content is taller than the screen.
  justifyContent: 'safe center',
  gap: 22,
  padding: 24,
  minHeight: 0,
  overflow: 'auto',
};

const wordRow: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'center',
  gap: 8,
  maxWidth: '100%',
};

const row: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 16,
  flexWrap: 'wrap',
};

const navBtn: React.CSSProperties = {
  width: 56,
  height: 56,
  borderRadius: 999,
  background: C.track,
  border: 'none',
  color: C.ink,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  flexShrink: 0,
};

const textBtn: React.CSSProperties = {
  padding: '12px 22px',
  minWidth: 170,
  borderRadius: 999,
  background: C.tealTint,
  color: C.tealInk,
  border: 'none',
  fontWeight: 800,
  fontSize: 15,
  cursor: 'pointer',
};
