import { useEffect, useState } from 'react'
import { fmtNum } from '../lib/format'
import { cx, Sheet } from './ui'

const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25]
const PLATE_COLOR: Record<number, string> = {
  25: '#dc2626',
  20: '#2563eb',
  15: '#ca8a04',
  10: '#16a34a',
  5: '#f4f5fb',
  2.5: '#1f2937',
  1.25: '#9ca3af',
}

/** Welke schijven per kant voor een totaal gewicht. */
export function platesFor(total: number, bar: number): { plates: number[]; rest: number } {
  let perSide = Math.max(0, (total - bar) / 2)
  const plates: number[] = []
  for (const p of PLATES) {
    while (perSide + 1e-9 >= p) {
      plates.push(p)
      perSide -= p
    }
  }
  return { plates, rest: Math.round(perSide * 2 * 100) / 100 }
}

export function PlateSheet({ weight, defaultBar, onClose }: { weight: number | null; defaultBar: number; onClose: () => void }) {
  const [bar, setBar] = useState(defaultBar)
  useEffect(() => setBar(defaultBar), [defaultBar, weight])
  if (weight == null) return null
  const { plates, rest } = platesFor(weight, bar)
  return (
    <Sheet open title={`${fmtNum(weight)} kg laden`} onClose={onClose}>
      <div className="mb-2 text-sm font-semibold text-mute">Stang of slede</div>
      <div className="mb-4 grid grid-cols-4 gap-2">
        {[20, 15, 10, 0].map((b) => (
          <button
            key={b}
            type="button"
            onClick={() => setBar(b)}
            className={cx('h-12 rounded-xl text-lg font-bold', b === bar ? 'bg-brand text-white' : 'bg-card2 text-ink')}
          >
            {b === 0 ? 'geen' : `${b} kg`}
          </button>
        ))}
      </div>

      <div className="mb-2 text-sm font-semibold text-mute">Per kant</div>
      {plates.length === 0 ? (
        <p className="mb-3 text-lg">Geen schijven nodig.</p>
      ) : (
        <>
          <div className="mb-3 flex h-28 items-center gap-1 rounded-2xl bg-card2 px-3">
            <div className="h-3 w-10 rounded bg-mute/60" />
            {plates.map((p, i) => (
              <div
                key={i}
                className="flex items-center justify-center rounded-md border border-black/20 text-xs font-black"
                style={{
                  background: PLATE_COLOR[p],
                  color: p === 5 || p === 1.25 ? '#151833' : '#fff',
                  width: p >= 10 ? 22 : 16,
                  height: 28 + Math.min(p, 25) * 2.6,
                }}
              >
                <span className="-rotate-90 whitespace-nowrap">{fmtNum(p)}</span>
              </div>
            ))}
          </div>
          <p className="mb-1 text-2xl font-black">{plates.map((p) => fmtNum(p)).join(' + ')} kg</p>
        </>
      )}
      {rest > 0 && <p className="text-warn">Niet exact te laden: {fmtNum(rest)} kg blijft over met deze schijven.</p>}
      <p className="mt-2 text-sm text-mute">Schijven: 25 · 20 · 15 · 10 · 5 · 2,5 · 1,25 kg.</p>
    </Sheet>
  )
}
