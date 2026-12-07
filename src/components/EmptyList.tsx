import { useStore } from '../store';
import { C, DISPLAY } from '../tokens';

/** Shown in place of any activity when the open word list has no words yet. */
export function EmptyList() {
  const goEditor = useStore((s) => s.goEditor);
  return (
    <div
      className="vw-noprint"
      style={{
        flex: 1,
        minHeight: 0,
        overflow: 'auto',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'safe center',
        gap: 12,
        padding: 24,
        textAlign: 'center',
      }}
    >
      <div style={{ fontFamily: DISPLAY, fontSize: 28, fontWeight: 800 }}>Add some words first</div>
      <div style={{ maxWidth: 420, lineHeight: 1.5 }}>
        This list is empty. Add a few words and your worksheets and class games will be ready to go.
      </div>
      <button
        type="button"
        onClick={goEditor}
        style={{
          marginTop: 8,
          padding: '12px 28px',
          border: 'none',
          borderRadius: 999,
          background: C.tealDeep,
          color: '#fff',
          fontFamily: DISPLAY,
          fontSize: 18,
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        Add words
      </button>
    </div>
  );
}
