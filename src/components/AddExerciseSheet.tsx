// Tijdens een training een extra oefening toevoegen: kies de oefening, dan sets en herhalingen.
import { useState } from 'react'
import { EXERCISES, EXERCISE_LIST, exerciseImage, GEAR_SHORT, MUSCLE_LABEL, MUSCLE_ORDER, type Muscle } from '../data/exercises'
import type { Session } from '../db'
import type { Settings } from '../lib/settings'
import { CustomExerciseSheet } from './CustomExerciseSheet'
import { Btn, cx, Sheet, Stepper } from './ui'

export interface AddChoice {
  exerciseId: string
  sets: number
  reps: [number, number]
}

const REPS: [number, number][] = [
  [5, 8],
  [8, 12],
  [12, 15],
  [15, 20],
]
const SECS: [number, number][] = [
  [20, 30],
  [30, 45],
  [45, 60],
]

export function AddExerciseSheet({ session, settings, onAdd, onClose }: { session: Session; settings: Settings; onAdd: (c: AddChoice) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [muscle, setMuscle] = useState<Muscle | null>(null)
  const [pick, setPick] = useState<string | null>(null)
  const [sets, setSets] = useState(3)
  const [reps, setReps] = useState<[number, number]>([8, 12])
  const [making, setMaking] = useState(false)

  // Welke spieren kregen vandaag nog weinig? Die eerst voorstellen.
  const today = new Map<Muscle, number>()
  for (const e of session.entries) {
    const m = EXERCISES[e.exerciseId]?.primary[0]
    if (m) today.set(m, (today.get(m) ?? 0) + e.target.sets)
  }
  const inSession = new Set(session.entries.map((e) => e.exerciseId))
  const query = q.trim().toLowerCase()
  const list = EXERCISE_LIST.filter((e) => !inSession.has(e.id) && (!query || e.name.toLowerCase().includes(query)) && (!muscle || e.primary[0] === muscle))

  const choose = (id: string) => {
    setPick(id)
    const time = EXERCISES[id]?.equip === 'time'
    setReps(time ? [30, 45] : [8, 12])
    setSets(3)
  }

  if (pick) {
    const ex = EXERCISES[pick]
    const time = ex?.equip === 'time'
    const img = ex ? exerciseImage(ex, 1) : null
    return (
      <Sheet open title="Oefening toevoegen" onClose={onClose}>
        <div className="mb-4 flex items-center gap-3">
          {img ? <img src={img} alt="" className="h-16 w-24 rounded-xl bg-card2 object-cover" /> : <div className="h-16 w-24 rounded-xl bg-card2" />}
          <div className="min-w-0">
            <div className="text-lg leading-tight font-black">{ex?.name}</div>
            <div className="text-sm text-mute">
              {ex ? MUSCLE_LABEL[ex.primary[0]] : ''} · {ex ? GEAR_SHORT[ex.equip] : ''}
            </div>
          </div>
        </div>
        <div className="mb-1 font-semibold">Aantal sets</div>
        <Stepper value={sets} step={1} min={1} max={8} decimal={false} big={false} onChange={(v) => setSets(Math.round(v ?? 3))} />
        <div className="mt-4 mb-1 font-semibold">{time ? 'Seconden per set' : 'Herhalingen per set'}</div>
        <div className="grid grid-cols-4 gap-2">
          {(time ? SECS : REPS).map((r) => (
            <button
              key={r.join('-')}
              type="button"
              onClick={() => setReps(r)}
              className={cx('h-12 rounded-xl font-bold', reps[0] === r[0] && reps[1] === r[1] ? 'bg-acc text-acc-ink' : 'bg-card2')}
            >
              {r[0]}–{r[1]}
            </button>
          ))}
        </div>
        <p className="mt-2 text-sm text-mute">Telt mee in je volume en records. Je schema zelf verandert niet.</p>
        <div className="mt-4 grid grid-cols-[1fr_2fr] gap-2">
          <Btn onClick={() => setPick(null)}>Terug</Btn>
          <Btn variant="primary" className="h-14 text-lg" onClick={() => onAdd({ exerciseId: pick, sets, reps })}>
            Toevoegen
          </Btn>
        </div>
      </Sheet>
    )
  }

  const low = MUSCLE_ORDER.filter((m) => (today.get(m) ?? 0) === 0)

  return (
    <Sheet open title="Oefening toevoegen" onClose={onClose}>
      <input
        className="mb-3 h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Zoek een oefening…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="-mx-1 mb-3 flex gap-2 no-scrollbar overflow-x-auto px-1 pb-1">
        <button type="button" onClick={() => setMuscle(null)} className={cx('h-11 shrink-0 rounded-full px-3 text-sm font-bold', !muscle ? 'bg-acc text-acc-ink' : 'bg-card2')}>
          Alles
        </button>
        {MUSCLE_ORDER.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMuscle(m === muscle ? null : m)}
            className={cx('h-11 shrink-0 rounded-full px-3 text-sm font-bold', m === muscle ? 'bg-acc text-acc-ink' : 'bg-card2')}
          >
            {MUSCLE_LABEL[m]}
          </button>
        ))}
      </div>
      {!query && !muscle && low.length > 0 && (
        <p className="mb-2 px-1 text-sm text-mute">
          Vandaag nog niet getraind: {low.slice(0, 4).map((m) => MUSCLE_LABEL[m].toLowerCase()).join(', ')}.
        </p>
      )}
      <div className="flex flex-col gap-2">
        {list.slice(0, query || muscle ? 80 : 30).map((e) => {
          const img = exerciseImage(e, 1)
          return (
            <button key={e.id} type="button" onClick={() => choose(e.id)} className="flex min-h-16 items-center gap-3 rounded-xl bg-card2 p-2 pr-3 text-left active:bg-line">
              {img ? <img src={img} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-white object-cover" /> : <div className="h-12 w-12 shrink-0 rounded-lg bg-line" />}
              <span className="min-w-0 flex-1">
                <span className="block leading-tight font-semibold">{e.name}</span>
                <span className="block text-sm text-mute">
                  {MUSCLE_LABEL[e.primary[0]]} · {GEAR_SHORT[e.equip]}
                </span>
              </span>
            </button>
          )
        })}
        {!list.length && <p className="py-4 text-center text-mute">Niets gevonden.</p>}
      </div>
      <button type="button" className="mt-4 h-12 w-full rounded-xl border border-dashed border-line font-semibold text-acc active:bg-card2" onClick={() => setMaking(true)}>
        + Eigen oefening maken
      </button>
      {making && <CustomExerciseSheet settings={settings} initialMuscle={muscle ?? undefined} onClose={() => setMaking(false)} onSaved={(id) => choose(id)} />}
    </Sheet>
  )
}
