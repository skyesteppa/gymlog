import { useState } from 'react'
import { alternativesFor, EXERCISES, GEAR_SHORT, EXERCISE_LIST, exerciseImage, exerciseName, MUSCLE_LABEL, MUSCLE_ORDER, patternOf } from '../data/exercises'
import { suggestedSwaps, type Slot } from '../data/program'
import { cx, Sheet } from './ui'
import { CustomExerciseSheet } from './CustomExerciseSheet'
import type { Settings } from '../lib/settings'

const JOINT_LABEL: Record<string, string> = { knie: 'knie', onderrug: 'onderrug', schouder: 'schouder', elleboog: 'elleboog', pols: 'pols' }

export function SwapSheet({
  slot,
  current,
  pains = [],
  settings,
  mode = 'workout',
  onPick,
  onClose,
}: {
  slot: Slot | null
  current: string
  /** Gevoelige plekken van vandaag (check-in) of uit je profiel */
  pains?: string[]
  settings: Settings
  /** workout = tijdens een training (keuze: alleen vandaag of ook in je schema); program = in de schema-editor */
  mode?: 'workout' | 'program'
  onPick: (id: string, permanent: boolean) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [making, setMaking] = useState(false)
  const [permanent, setPermanent] = useState(false)
  if (!slot) return null
  const fromSchema = suggestedSwaps(slot, current)
  const alts = alternativesFor(current, pains).filter((a) => !fromSchema.includes(a.id))
  const best = alts.slice(0, 6)
  const query = q.trim().toLowerCase()
  const all = EXERCISE_LIST.filter((e) => e.id !== current && e.name.toLowerCase().includes(query))
  const cur = EXERCISES[current]

  const pick = (id: string) => {
    onPick(id, mode === 'program' || permanent)
    setQ('')
    setShowAll(false)
    setPermanent(false)
  }

  const Card = ({ id, hint, friendlier }: { id: string; hint: string; friendlier?: string[] }) => {
    const ex = EXERCISES[id]
    const img = ex ? exerciseImage(ex, 1) : null
    const kind = friendlier?.filter((j) => pains.includes(j)) ?? []
    return (
      <button type="button" className="flex min-h-16 w-full items-center gap-3 rounded-xl bg-card2 p-2 pr-3 text-left active:bg-line" onClick={() => pick(id)}>
        {img ? (
          <img src={img} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-white object-cover" />
        ) : (
          <div className="h-12 w-12 shrink-0 rounded-lg bg-line" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-base leading-tight font-semibold">{exerciseName(id)}</span>
          <span className="block text-sm text-mute">{hint}</span>
          {kind.length > 0 && <span className="mt-0.5 inline-block rounded-full bg-good/15 px-2 py-0.5 text-xs font-bold text-good">sparend voor je {kind.map((j) => JOINT_LABEL[j]).join(' en ')}</span>}
        </span>
      </button>
    )
  }

  return (
    <Sheet open title={mode === 'program' ? 'Vervang in je schema' : 'Wissel oefening'} onClose={onClose}>
      <p className="mb-3 text-mute">
        Nu: <span className="font-semibold text-ink">{exerciseName(current)}</span>
        {cur && <> · {MUSCLE_LABEL[cur.primary[0]].toLowerCase()}</>}
        {mode === 'program' ? '. Je historiek blijft bewaard.' : ''}
      </p>
      {mode === 'workout' && (
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-card2 p-1">
          {[
            { v: false, label: 'Alleen vandaag' },
            { v: true, label: 'Ook in mijn schema' },
          ].map((o) => (
            <button
              key={o.label}
              type="button"
              onClick={() => setPermanent(o.v)}
              className={cx('min-h-11 rounded-xl text-sm font-bold', permanent === o.v ? 'bg-card text-ink shadow-card' : 'text-mute')}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}
      {mode === 'workout' && permanent && <p className="-mt-2 mb-3 px-1 text-sm font-semibold text-acc">Je kiest voortaan deze oefening in plaats van {exerciseName(current)}, in al je trainingen.</p>}
      {!query && (
        <>
          {fromSchema.length > 0 && (
            <>
              <h3 className="mb-2 text-sm font-bold tracking-wider text-mute uppercase">{mode === 'program' ? 'Jouw alternatieven' : 'Uit je schema'}</h3>
              <div className="mb-4 flex flex-col gap-2">
                {fromSchema.map((id) => (
                  <Card key={id} id={id} hint={id === slot.ex ? 'zoals gepland' : id === slot.exB ? 'variant B' : 'jouw alternatief'} />
                ))}
              </div>
            </>
          )}
          {best.length > 0 && (
            <>
              <h3 className="mb-1 text-sm font-bold tracking-wider text-mute uppercase">Beste alternatieven</h3>
              <p className="mb-2 text-sm text-mute">
                {patternOf(current) ? 'Zelfde beweging en spieren, ander toestel. Handig als iets bezet is.' : 'Traint dezelfde spieren.'}
              </p>
              <div className="mb-4 flex flex-col gap-2">
                {best.map((a) => (
                  <Card key={a.id} id={a.id} hint={a.reason} friendlier={a.friendlier} />
                ))}
              </div>
            </>
          )}
        </>
      )}
      <h3 className="mb-2 text-sm font-bold tracking-wider text-mute uppercase">Iets anders kiezen</h3>
      <input
        className="mb-3 h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Zoek in alle oefeningen…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {!query && !showAll ? (
        <button type="button" className="h-12 w-full rounded-xl bg-card2 font-semibold text-acc active:bg-line" onClick={() => setShowAll(true)}>
          Toon alle {EXERCISE_LIST.length} oefeningen
        </button>
      ) : (
        MUSCLE_ORDER.map((m) => {
          const group = all.filter((e) => e.primary[0] === m)
          if (!group.length) return null
          return (
            <div key={m} className="mb-3">
              <div className="mb-1.5 px-1 text-sm font-bold text-acc">{MUSCLE_LABEL[m]}</div>
              <div className="flex flex-col gap-2">
                {group.map((e) => (
                  <Card key={e.id} id={e.id} hint={GEAR_SHORT[e.equip]} />
                ))}
              </div>
            </div>
          )
        })
      )}
      <button type="button" className="mt-4 h-12 w-full rounded-xl border border-dashed border-line font-semibold text-acc active:bg-card2" onClick={() => setMaking(true)}>
        + Eigen oefening maken
      </button>
      {making && (
        <CustomExerciseSheet settings={settings} initialMuscle={cur?.primary[0]} onClose={() => setMaking(false)} onSaved={(id) => pick(id)} />
      )}
    </Sheet>
  )
}
