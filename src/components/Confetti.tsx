import { useEffect, useMemo, useState, type CSSProperties } from 'react'

const COLORS = ['#ea580c', '#e11d48', '#9333ea', '#2563eb', '#16a34a', '#facc15']

/** Korte confetti-regen. Verandert `burst`, dan valt er opnieuw confetti. */
export function Confetti({ burst }: { burst: number }) {
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    if (!burst) return
    setVisible(true)
    const t = window.setTimeout(() => setVisible(false), 3200)
    return () => window.clearTimeout(t)
  }, [burst])

  const pieces = useMemo(
    () =>
      Array.from({ length: 60 }, (_, i) => ({
        left: Math.random() * 100,
        dx: `${(Math.random() - 0.5) * 160}px`,
        dur: `${1.8 + Math.random() * 1.2}s`,
        delay: `${Math.random() * 0.4}s`,
        color: COLORS[i % COLORS.length],
        round: Math.random() > 0.6,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [burst],
  )

  if (!visible) return null
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${p.left}%`,
              background: p.color,
              borderRadius: p.round ? '50%' : '2px',
              '--dx': p.dx,
              '--dur': p.dur,
              '--delay': p.delay,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
}
