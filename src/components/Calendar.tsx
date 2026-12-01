import { useState } from 'react'
import { WORKOUT_META } from '../data/program'
import type { Session } from '../db'
import { addDays, mondayOf, toISO, todayISO } from '../lib/dates'
import { Card, cx } from './ui'

const monthFmt = new Intl.DateTimeFormat('nl-BE', { month: 'long', year: 'numeric' })
const DAYS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']

/** Maandkalender met een gekleurd bolletje per training. Tik op een dag om de training te openen. */
export function Calendar({ sessions, onOpen }: { sessions: Session[]; onOpen: (id: number) => void }) {
  const [offset, setOffset] = useState(0)
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const start = mondayOf(first)
  const today = todayISO()
  const byDate = new Map<string, Session[]>()
  for (const s of sessions) {
    if (s.status !== 'done') continue
    byDate.set(s.date, [...(byDate.get(s.date) ?? []), s])
  }
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  // Laatste rij weglaten als die volledig in de volgende maand valt
  const rows = cells[35].getMonth() !== first.getMonth() ? 5 : 6
  const inMonth = sessions.filter((s) => s.status === 'done' && s.date.startsWith(toISO(first).slice(0, 7))).length

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <button type="button" aria-label="Vorige maand" className="h-10 w-10 rounded-xl bg-card2 text-xl font-bold" onClick={() => setOffset(offset - 1)}>
          ‹
        </button>
        <div className="text-center">
          <div className="text-lg font-black capitalize">{monthFmt.format(first)}</div>
          <div className="text-sm text-mute">{inMonth} trainingen</div>
        </div>
        <button
          type="button"
          aria-label="Volgende maand"
          disabled={offset >= 0}
          className="h-10 w-10 rounded-xl bg-card2 text-xl font-bold disabled:opacity-30"
          onClick={() => setOffset(offset + 1)}
        >
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center">
        {DAYS.map((d) => (
          <div key={d} className="pb-1 text-xs font-bold text-mute uppercase">
            {d}
          </div>
        ))}
        {cells.slice(0, rows * 7).map((d) => {
          const iso = toISO(d)
          const list = byDate.get(iso) ?? []
          const other = d.getMonth() !== first.getMonth()
          const main = list[0]
          return (
            <button
              key={iso}
              type="button"
              disabled={!main}
              onClick={() => main && onOpen(main.id!)}
              className={cx(
                'relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-bold',
                other && 'opacity-35',
                iso === today && !main && 'ring-2 ring-acc',
                !main && 'text-mute',
              )}
              style={main ? { background: WORKOUT_META[main.workout].color, color: '#fff' } : undefined}
            >
              {d.getDate()}
              {main && <span className="text-[10px] leading-none">{WORKOUT_META[main.workout].emoji}</span>}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">
        {Object.entries(WORKOUT_META).map(([id, m]) => (
          <span key={id} className="flex items-center gap-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: m.color }} />
            {id.charAt(0).toUpperCase() + id.slice(1)}
          </span>
        ))}
      </div>
    </Card>
  )
}
