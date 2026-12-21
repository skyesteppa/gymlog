import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { MUSCLE_LABEL } from '../data/exercises'
import type { Session } from '../db'
import { recovery, type RecState } from '../lib/recovery'
import { presetRoutine, PRESETS, type Routine } from '../lib/stretch'
import { Card, cx } from './ui'

const DOT: Record<RecState, string> = { fris: 'bg-good', bijna: 'bg-warn', herstelt: 'bg-bad' }

/** Startscherm: welke spieren zijn fris, welke herstellen nog, plus stretchen voor thuis. */
export function RecoveryCard({ sessions, standing, onStretch }: { sessions: Session[]; standing: boolean; onStretch: (r: Routine) => void }) {
  const [open, setOpen] = useState(false)
  const rec = recovery(sessions)
  const tired = rec.filter((r) => r.state !== 'fris')
  const shown = open ? rec : tired.slice(0, 4)
  return (
    <Card className="mt-3 p-4">
      <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span>
          <span className="block text-sm font-bold tracking-wider text-mute uppercase">Herstel</span>
          <span className="block font-semibold">
            {tired.length === 0 ? 'Alle spieren zijn fris' : `${tired.length === 1 ? MUSCLE_LABEL[tired[0].muscle] : `${tired.length} spiergroepen`} ${tired.length === 1 ? 'herstelt' : 'herstellen'} nog`}
          </span>
        </span>
        <ChevronDown size={20} className={cx('shrink-0 text-mute transition-transform', open && 'rotate-180')} />
      </button>
      {shown.length > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {shown.map((r) => (
            <div key={r.muscle} className="flex items-center gap-2 rounded-xl bg-card2 px-3 py-2">
              <span className={cx('h-2.5 w-2.5 shrink-0 rounded-full', DOT[r.state])} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{MUSCLE_LABEL[r.muscle]}</span>
              <span className="shrink-0 text-xs whitespace-nowrap text-mute">{r.state === 'fris' ? 'fris' : `${r.hoursLeft} u`}</span>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 border-t border-line pt-3">
        <div className="mb-2 text-sm font-semibold text-mute">Stretchen voor thuis</div>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => onStretch(presetRoutine(p.key, standing))}
              className="min-h-11 rounded-xl bg-card2 px-2 text-sm leading-tight font-bold active:bg-line"
            >
              {p.key === 'benen' ? 'Benen' : p.key === 'boven' ? 'Bovenlijf' : 'Alles'}
            </button>
          ))}
        </div>
      </div>
    </Card>
  )
}
