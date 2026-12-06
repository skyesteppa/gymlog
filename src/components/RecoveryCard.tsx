import { useState } from 'react'
import { MUSCLE_LABEL } from '../data/exercises'
import type { Session } from '../db'
import { recovery, type RecState } from '../lib/recovery'
import { Card, cx } from './ui'

const DOT: Record<RecState, string> = { fris: 'bg-good', bijna: 'bg-warn', herstelt: 'bg-bad' }
const TXT: Record<RecState, string> = { fris: 'fris', bijna: 'bijna', herstelt: 'herstelt' }

/** Startscherm: welke spieren zijn fris, welke herstellen nog. */
export function RecoveryCard({ sessions }: { sessions: Session[] }) {
  const [open, setOpen] = useState(false)
  const rec = recovery(sessions)
  const tired = rec.filter((r) => r.state !== 'fris')
  return (
    <Card className="mt-3 p-4">
      <button type="button" className="flex w-full items-center justify-between text-left" onClick={() => setOpen(!open)}>
        <span>
          <span className="block text-sm font-bold tracking-wider text-mute uppercase">Herstel</span>
          <span className="block font-semibold">
            {tired.length === 0
              ? 'Alle spieren zijn fris 💚'
              : `${tired.length === 1 ? MUSCLE_LABEL[tired[0].muscle] : `${tired.length} spiergroepen`} ${tired.length === 1 ? 'herstelt' : 'herstellen'} nog`}
          </span>
        </span>
        <span className="text-xl text-mute">{open ? '⌃' : '⌄'}</span>
      </button>
      <div className={cx('grid grid-cols-2 gap-1.5', (open || tired.length > 0) && 'mt-3')}>
        {(open ? rec : tired.slice(0, 4)).map((r) => (
          <div key={r.muscle} className="flex items-center gap-2 rounded-xl bg-card2 px-3 py-2">
            <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', DOT[r.state])} />
            <span className="flex-1 text-sm font-semibold">{MUSCLE_LABEL[r.muscle]}</span>
            <span className="text-xs text-mute">{r.state === 'fris' ? TXT.fris : `nog ±${r.hoursLeft} u`}</span>
          </div>
        ))}
      </div>
      {!open && <p className="mt-2 text-xs text-mute">Tik voor alle spiergroepen. Groen = fris, oranje = bijna, rood = herstelt nog.</p>}
    </Card>
  )
}
