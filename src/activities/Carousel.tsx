import { useStore, currentSet } from '../store';
import { C } from '../tokens';
import { ImageSlot } from '../components/ImageSlot';
import { Icon, icons, Kbd, KeyTip } from '../components/ui';
import { contentBoxStyle } from '../components/wordCard';

export function Carousel() {
  const set = useStore(currentSet);
  const idx = useStore((s) => s.carouselIndex);
  const preset = useStore((s) => s.stylePreset);
  const contentMode = useStore((s) => s.contentMode);
  const playing = useStore((s) => s.carouselPlaying);
  const prev = useStore((s) => s.carouselPrev);
  const next = useStore((s) => s.carouselNext);
  const togglePlay = useStore((s) => s.togglePlay);
  const setSpeed = useStore((s) => s.setSpeed);

  const words = set.words;
  const speed = set.carouselSpeed || 4;
  const showImage = contentMode !== 'wordOnly';
  const showText = contentMode !== 'imageOnly';
  const carIdx = words.length ? idx % words.length : 0;
  const w = words[carIdx];

  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 28,
        padding: 'clamp(12px, 4vw, 32px)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(8px, 3vw, 32px)', maxWidth: '100%' }}>
        <button type="button" aria-label="Previous" onClick={prev} style={navBtn}>
          <Icon path={icons.chevronLeft} size={26} />
        </button>
        <div
          style={{
            ...(w ? contentBoxStyle(w.tier, preset, showImage, showText) : {}),
            width: 420,
            minWidth: 0, // lets the card shrink on a phone so both arrows stay on screen
            overflowWrap: 'anywhere',
            textAlign: 'center',
            animation: 'vw-pop 0.25s ease',
          }}
          key={carIdx}
        >
          {w && showImage && (
            <div style={{ width: 'min(280px,100%)', height: 280, maxHeight: '38vh', margin: '0 auto 16px' }}>
              <ImageSlot id={`slot-${w.id}`} fit="contain" shape="rounded" radius={22} placeholder="Image" />
            </div>
          )}
          {w && showText && <div>{w.text}</div>}
        </div>
        <button type="button" aria-label="Next" onClick={next} style={navBtn}>
          <Icon path={icons.chevronRight} size={26} />
        </button>
      </div>
      {words.length > 0 && (
        <div
          style={{
            width: 420,
            maxWidth: '90%',
            height: 8,
            borderRadius: 999,
            background: C.track,
            overflow: 'hidden',
          }}
          aria-hidden
        >
          {/* Fill restarts on every advance (keyed on the index) and pauses with
              the carousel. Duration matches the auto-advance interval so the bar
              reaches full just as the next word appears. */}
          <div
            key={`${carIdx}-${playing}`}
            style={{
              height: '100%',
              width: '0%',
              borderRadius: 999,
              background: C.teal,
              animation: playing
                ? `vw-carousel-progress ${speed}s linear forwards`
                : 'none',
            }}
          />
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <button
          type="button"
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={togglePlay}
          style={{
            width: 48,
            height: 48,
            borderRadius: 999,
            background: C.green,
            color: '#fff',
            border: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            boxShadow: `0 4px 0 ${C.greenShadow}`,
          }}
        >
          <Icon path={playing ? icons.mediaPause : icons.mediaPlay} size={22} />
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <label style={{ fontSize: 14, fontWeight: 700, opacity: 0.7 }}>Seconds/word</label>
          <input
            type="number"
            min={1}
            max={60}
            value={set.carouselSpeed || 4}
            onChange={(e) => setSpeed(parseInt(e.target.value, 10))}
            style={{ width: 64, padding: 8, borderRadius: 10, border: `2px solid ${C.borderLight}`, fontWeight: 700 }}
          />
        </div>
        <div style={{ fontSize: 14, fontWeight: 700, opacity: 0.7 }}>
          {words.length ? `${carIdx + 1} / ${words.length}` : '0 / 0'}
        </div>
      </div>
      {words.length > 0 && (
        <KeyTip>
          Tip: <Kbd>←</Kbd> <Kbd>→</Kbd> (or a clicker) to move, <Kbd>Space</Kbd> to play or pause.
        </KeyTip>
      )}
    </div>
  );
}

const navBtn: React.CSSProperties = {
  width: 56,
  height: 56,
  borderRadius: 999,
  flexShrink: 0,
  background: C.track,
  border: 'none',
  color: C.ink,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};
