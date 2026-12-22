import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { C, DISPLAY, BODY, RAINBOW } from '../tokens';
import { Icon, icons } from '../components/ui';

// The canonical live app URL teachers should share (always the deployed site,
// never the dev/localhost origin). Served from ribbitpond.com since 2026-10;
// the old github.io address still works.
const APP_URL = 'https://ribbitpond.com/wordlist-wonders/';

interface FloatWord {
  key: number;
  text: string;
  color: string;
  opacity: number;
  fontSize: number;
}

interface Phys {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  measured: boolean;
}

// Decorative floating vocabulary on the landing screen. Physics ported from
// the prototype (velocity + wall bounce + pairwise separation).
export function Home() {
  const sets = useStore((s) => s.sets);
  const goLibrary = useStore((s) => s.goLibrary);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(APP_URL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. insecure context): the link is shown in a
      // selectable field the teacher can copy by hand, so no action needed.
    }
  };

  const nativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: 'Wordlist Wonders',
        text: 'Turn any word list into ready-to-run classroom activities.',
        url: APP_URL,
      });
    } catch {
      // User dismissed the native share sheet — nothing to do.
    }
  };
  const elsRef = useRef<(HTMLDivElement | null)[]>([]);
  const physRef = useRef<Phys[]>([]);
  const rafRef = useRef<number>(0);

  const floatWords = useMemo<FloatWord[]>(() => {
    const pool: string[] = [];
    sets.forEach((set) => set.words.forEach((w) => pool.push(w.text)));
    if (!pool.length) return [];
    // A phone only has room above and below the title.
    const count = window.innerWidth < 600 ? 8 : 20;
    const words: FloatWord[] = [];
    for (let i = 0; i < count; i++) {
      words.push({
        key: i,
        text: pool[Math.floor(Math.random() * pool.length)],
        color: RAINBOW[Math.floor(Math.random() * RAINBOW.length)],
        opacity: +(0.3 + Math.random() * 0.1).toFixed(2),
        fontSize: Math.round(16 + Math.random() * 34),
      });
    }
    return words;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sets.length]);

  useEffect(() => {
    const box = containerRef.current;
    const vw = (box?.clientWidth || window.innerWidth) || 1200;
    const vh = (box?.clientHeight || window.innerHeight) || 800;
    const minSpawnDist = Math.min(vw, vh) / 5;
    const phys: Phys[] = [];
    for (let i = 0; i < floatWords.length; i++) {
      let x = 0;
      let y = 0;
      let tries = 0;
      let ok = false;
      while (!ok && tries < 40) {
        x = Math.random() * vw;
        y = Math.random() * vh;
        tries++;
        ok = phys.every((p) => Math.hypot(p.x - x, p.y - y) >= minSpawnDist);
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 / 60;
      phys.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, w: 0, h: 0, measured: false });
    }
    physRef.current = phys;

    const separate = (ph: Phys[], w: number, h: number) => {
      const n = ph.length;
      for (let pass = 0; pass < 14; pass++) {
        let moved = false;
        for (let i = 0; i < n; i++) {
          const p = ph[i];
          if (!p.measured) continue;
          for (let j = i + 1; j < n; j++) {
            const q = ph[j];
            if (!q.measured) continue;
            const pcx = p.x + p.w / 2;
            const pcy = p.y + p.h / 2;
            const qcx = q.x + q.w / 2;
            const qcy = q.y + q.h / 2;
            let dx = pcx - qcx;
            let dy = pcy - qcy;
            let dist = Math.sqrt(dx * dx + dy * dy);
            const minDist = Math.max(p.w, q.w) / 2 + Math.max(p.h, q.h) / 2 + 20;
            if (dist < minDist) {
              moved = true;
              if (dist < 0.01) {
                dx = Math.random() - 0.5 || 0.1;
                dy = Math.random() - 0.5 || 0.1;
                dist = Math.sqrt(dx * dx + dy * dy);
              }
              const push = (minDist - dist) * 0.65;
              const ux = dx / dist;
              const uy = dy / dist;
              p.x = Math.max(0, Math.min(w - p.w, p.x + ux * push));
              p.y = Math.max(0, Math.min(h - p.h, p.y + uy * push));
              q.x = Math.max(0, Math.min(w - q.w, q.x - ux * push));
              q.y = Math.max(0, Math.min(h - q.h, q.y - uy * push));
            }
          }
        }
        if (!moved) break;
      }
    };

    // Keep the words off the title and buttons: move any word that touches them
    // out by the shortest route that stays on screen, and send it that way.
    const avoidContent = (ph: Phys[], w: number, h: number) => {
      const box = containerRef.current?.getBoundingClientRect();
      const c = contentRef.current?.getBoundingClientRect();
      if (!box || !c) return;
      const gap = 14;
      const left = c.left - box.left - gap;
      const right = c.right - box.left + gap;
      const top = c.top - box.top - gap;
      const bottom = c.bottom - box.top + gap;
      for (const p of ph) {
        if (!p.measured) continue;
        if (p.x + p.w <= left || p.x >= right || p.y + p.h <= top || p.y >= bottom) continue;
        const exits = [
          { ok: left - p.w >= 0, by: p.x + p.w - left, go: () => { p.x = left - p.w; p.vx = -Math.abs(p.vx); } },
          { ok: right + p.w <= w, by: right - p.x, go: () => { p.x = right; p.vx = Math.abs(p.vx); } },
          { ok: top - p.h >= 0, by: p.y + p.h - top, go: () => { p.y = top - p.h; p.vy = -Math.abs(p.vy); } },
          { ok: bottom + p.h <= h, by: bottom - p.y, go: () => { p.y = bottom; p.vy = Math.abs(p.vy); } },
        ].filter((e) => e.ok);
        exits.sort((a, b) => a.by - b.by)[0]?.go();
      }
    };

    const tick = () => {
      const el0 = containerRef.current;
      const w = el0?.clientWidth || window.innerWidth;
      const h = el0?.clientHeight || window.innerHeight;
      const els = elsRef.current;
      const ph = physRef.current;
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const p = ph[i];
        if (!el || !p) continue;
        if (!p.measured) {
          p.w = el.offsetWidth || 100;
          p.h = el.offsetHeight || 40;
          p.measured = true;
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.x <= 0) {
          p.x = 0;
          p.vx = Math.abs(p.vx);
        } else if (p.x + p.w >= w) {
          p.x = w - p.w;
          p.vx = -Math.abs(p.vx);
        }
        if (p.y <= 0) {
          p.y = 0;
          p.vy = Math.abs(p.vy);
        } else if (p.y + p.h >= h) {
          p.y = h - p.h;
          p.vy = -Math.abs(p.vy);
        }
      }
      separate(ph, w, h);
      avoidContent(ph, w, h);
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        const p = ph[i];
        if (!el || !p) continue;
        el.style.transform = `translate(${p.x}px,${p.y}px)`;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [floatWords]);

  return (
    <div
      ref={containerRef}
      style={{
        flex: 1,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: C.paper,
      }}
    >
      {/* Hidden while the share panel is open: on a phone it leaves the words no room. */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'hidden',
          pointerEvents: 'none',
          opacity: shareOpen ? 0 : 1,
          transition: 'opacity 0.2s',
        }}
      >
        {floatWords.map((fw, i) => (
          <div
            key={fw.key}
            ref={(el) => (elsRef.current[i] = el)}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              color: fw.color,
              opacity: fw.opacity,
              fontSize: fw.fontSize,
              fontFamily: DISPLAY,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              willChange: 'transform',
            }}
          >
            {fw.text}
          </div>
        ))}
      </div>
      <div
        ref={contentRef}
        style={{
          position: 'relative',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 22,
        }}
      >
        <div style={{ fontFamily: DISPLAY, fontSize: 64, fontWeight: 800, color: C.ink }}>Wordlist Wonders</div>
        <div style={{ fontSize: 18, fontWeight: 600, color: C.ink2, maxWidth: 440 }}>
          Turn any wordlist into ready-to-run classroom activities.
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: C.ink2, maxWidth: 400, opacity: 0.85 }}>
          Free for teachers, with no sign-up. Your word lists and pictures stay on this device.
        </div>
        <button
          type="button"
          onClick={goLibrary}
          style={{
            marginTop: 12,
            padding: '18px 48px',
            borderRadius: 999,
            background: C.green,
            color: '#fff',
            border: 'none',
            fontFamily: "'Nunito', sans-serif",
            fontWeight: 800,
            fontSize: 22,
            cursor: 'pointer',
            boxShadow: `0 6px 0 ${C.greenShadow}`,
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = C.greenHover)}
          onMouseLeave={(e) => (e.currentTarget.style.background = C.green)}
        >
          Start
        </button>

        <button
          type="button"
          onClick={() => setShareOpen((v) => !v)}
          aria-expanded={shareOpen}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            marginTop: 2,
            padding: '8px 16px',
            borderRadius: 999,
            background: 'transparent',
            border: 'none',
            color: C.ink2,
            fontFamily: BODY,
            fontWeight: 700,
            fontSize: 15,
            cursor: 'pointer',
          }}
        >
          <Icon path={icons.share} size={16} />
          Share this app
        </button>

        {shareOpen && (
          <div
            style={{
              width: 'min(360px, 88vw)',
              background: C.surface,
              border: `1px solid ${C.borderCard}`,
              borderRadius: 16,
              boxShadow: '0 10px 30px rgba(26,50,96,0.14)',
              padding: 20,
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              textAlign: 'left',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: 18, color: C.ink }}>
                Share Wordlist Wonders
              </div>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share panel"
                style={{
                  display: 'inline-flex',
                  padding: 4,
                  background: 'transparent',
                  border: 'none',
                  color: C.muted,
                  cursor: 'pointer',
                  borderRadius: 8,
                }}
              >
                <Icon path={icons.x} size={18} />
              </button>
            </div>

            <div style={{ fontSize: 14, fontWeight: 600, color: C.ink2 }}>
              It's free — pass it on to another teacher.
            </div>

            <input
              type="text"
              readOnly
              value={APP_URL}
              onFocus={(e) => e.currentTarget.select()}
              aria-label="App link"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 10,
                border: `1px solid ${C.borderCard}`,
                background: C.track,
                color: C.ink,
                fontFamily: BODY,
                fontSize: 14,
                fontWeight: 600,
              }}
            />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                onClick={copyLink}
                style={{
                  flex: 1,
                  minWidth: 130,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '11px 18px',
                  borderRadius: 999,
                  background: copied ? C.tealTint : C.green,
                  color: copied ? C.tealInk : '#fff',
                  border: 'none',
                  fontFamily: BODY,
                  fontWeight: 800,
                  fontSize: 15,
                  cursor: 'pointer',
                }}
              >
                <Icon path={copied ? icons.check : icons.copy} size={16} />
                {copied ? 'Copied!' : 'Copy link'}
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={nativeShare}
                  style={{
                    flex: 1,
                    minWidth: 130,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '11px 18px',
                    borderRadius: 999,
                    background: C.surface,
                    color: C.ink,
                    border: `2px solid ${C.ink}`,
                    fontFamily: BODY,
                    fontWeight: 700,
                    fontSize: 15,
                    cursor: 'pointer',
                  }}
                >
                  <Icon path={icons.share} size={16} />
                  Share…
                </button>
              )}
            </div>
          </div>
        )}

        <a
          href="https://ribbitpond.com/"
          style={{ fontSize: 14, fontWeight: 700, color: C.ink2, textDecoration: 'underline', textUnderlineOffset: 3 }}
        >
          More from Ribbit Pond
        </a>
      </div>
    </div>
  );
}
