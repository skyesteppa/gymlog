import { useLiveQuery } from 'dexie-react-hooks'
import { LineChartCard } from '../components/Chart'
import { fmtSet } from '../components/SetRow'
import { Card, SectionTitle, ScreenHeader } from '../components/ui'
import { exerciseName } from '../data/exercises'
import { WORKOUT_BY_ID } from '../data/program'
import { db } from '../db'
import { fmtDay } from '../lib/dates'
import { fmtNum } from '../lib/format'
import { loadDoneSessions } from '../lib/session'
import { exercisePoints, type Point } from '../lib/stats'

export interface ExerciseRef {
  exerciseId: string
  slotId?: string
  title?: string
}

const MAIN_LIFTS: (ExerciseRef & { title: string })[] = [
  { exerciseId: 'bench', slotId: 'push-top', title: 'Bench press topset' },
  { exerciseId: 'pullup', title: 'Pull-up' },
  { exerciseId: 'leg-press', slotId: 'legs-top', title: 'Leg press topset' },
  { exerciseId: 'hip-thrust', title: 'Hip thrust' },
]

function bestText(p: Point): string {
  if (p.mode === 'time') return `${p.best} s`
  if (p.mode === 'reps') return `${p.best} reps`
  if (p.mode === 'assist') return `${fmtNum(p.best)} kg assist. × ${p.bestReps}`
  return `${fmtNum(p.best)} kg × ${p.bestReps}`
}

export function Charts({ onOpen }: { onOpen: (r: ExerciseRef) => void }) {
  const sessions = useLiveQuery(loadDoneSessions, []) ?? []
  const bw = useLiveQuery(() => db.bodyweight.toArray(), []) ?? []

  // Alle oefeningen met gegevens, meest recent gedaan eerst
  const lastDone = new Map<string, { date: string; n: number }>()
  for (const s of [...sessions].reverse()) {
    const seen = new Set<string>()
    for (const e of s.entries) {
      if (!e.sets.some((x) => x.done && x.kind === 'work')) continue
      // Topset en back-offs van dezelfde oefening tellen als één sessie
      if (seen.has(e.exerciseId)) continue
      seen.add(e.exerciseId)
      const cur = lastDone.get(e.exerciseId)
      lastDone.set(e.exerciseId, { date: s.date, n: (cur?.n ?? 0) + 1 })
    }
  }
  const exercises = [...lastDone.entries()].sort((a, b) => b[1].date.localeCompare(a[1].date))

  return (
    <div className="pt-safe px-4 pb-48">
      <h1 className="mt-2 text-3xl font-black">Grafieken</h1>

      <SectionTitle>Hoofdlifts</SectionTitle>
      <div className="grid grid-cols-2 gap-2">
        {MAIN_LIFTS.map((m) => {
          const pts = exercisePoints(sessions, m.exerciseId, bw, m.slotId)
          const last = pts[pts.length - 1]
          const first = pts[0]
          const delta = last && first && last.e1rm != null && first.e1rm != null && pts.length > 1 ? last.e1rm - first.e1rm : null
          return (
            <Card key={m.title} onClick={() => onOpen(m)} className="min-h-28">
              <div className="text-sm font-semibold text-mute">{m.title}</div>
              {last ? (
                <>
                  <div className="mt-1 text-xl leading-tight font-black">{bestText(last)}</div>
                  {last.e1rm != null && <div className="text-sm text-mute">e1RM {fmtNum(Math.round(last.e1rm))} kg</div>}
                  {delta != null && (
                    <div className="text-sm font-semibold text-ink">
                      {delta >= 0 ? '▲' : '▼'} {fmtNum(Math.abs(Math.round(delta * 10) / 10))} kg sinds start
                    </div>
                  )}
                </>
              ) : (
                <div className="mt-2 text-mute">Nog geen data</div>
              )}
            </Card>
          )
        })}
      </div>

      <SectionTitle>Alle oefeningen</SectionTitle>
      {exercises.length === 0 && <p className="text-mute">Na je eerste training verschijnen hier je oefeningen.</p>}
      <div className="flex flex-col gap-1.5">
        {exercises.map(([id, info]) => (
          <button
            key={id}
            type="button"
            onClick={() => onOpen({ exerciseId: id })}
            className="flex min-h-14 items-center justify-between gap-2 rounded-xl bg-card px-4 text-left active:bg-card2"
          >
            <span className="font-semibold">{exerciseName(id)}</span>
            <span className="shrink-0 text-sm text-mute">
              {info.n}× · {fmtDay(info.date)}
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function ExerciseDetail({ refEx, onBack }: { refEx: ExerciseRef; onBack: () => void }) {
  const sessions = useLiveQuery(loadDoneSessions, []) ?? []
  const bw = useLiveQuery(() => db.bodyweight.toArray(), []) ?? []
  const pts = exercisePoints(sessions, refEx.exerciseId, bw, refEx.slotId)
  const mode = pts[pts.length - 1]?.mode ?? 'weight'
  const weighted = mode === 'weight' || mode === 'assist'
  // Bij gemengde assisted/verzwaard enkel de laatste modus tonen in de grafiek
  const chartPts = pts.filter((p) => p.mode === mode)
  const data = chartPts.map((p) => ({ date: p.date, best: p.best, e1rm: p.e1rm }))

  return (
    <div className="pb-48">
      <ScreenHeader
        title={refEx.title ?? exerciseName(refEx.exerciseId)}
        sub={refEx.slotId ? 'Alleen de topset' : `${pts.length} sessies`}
        left={
          <button type="button" aria-label="Terug" className="-ml-1 h-11 w-11 rounded-xl text-3xl text-mute active:bg-card2" onClick={onBack}>
            ‹
          </button>
        }
      />
      <div className="flex flex-col gap-3 p-3">
        {weighted ? (
          mode === 'assist' ? (
            <>
              <Card>
                <div className="mb-2 font-bold">Assistentie (lager = sterker)</div>
                <LineChartCard data={data} series={[{ key: 'best', name: 'Minste assistentie' }]} unit="kg" reversed />
              </Card>
              <Card>
                <div className="mb-1 font-bold">Geschatte 1RM</div>
                <p className="mb-2 text-sm text-mute">Lichaamsgewicht − assistentie, met Epley.</p>
                <LineChartCard data={data} series={[{ key: 'e1rm', name: 'e1RM' }]} unit="kg" />
              </Card>
            </>
          ) : (
            <Card>
              <div className="mb-1 font-bold">Beste set en geschatte 1RM</div>
              <p className="mb-2 text-sm text-mute">e1RM = gewicht × (1 + reps/30)</p>
              <LineChartCard
                data={data}
                series={[
                  { key: 'best', name: 'Beste set (kg)' },
                  { key: 'e1rm', name: 'Geschatte 1RM', dashed: true },
                ]}
                unit="kg"
              />
            </Card>
          )
        ) : (
          <Card>
            <div className="mb-2 font-bold">{mode === 'time' ? 'Langste set (s)' : 'Meeste reps'}</div>
            <LineChartCard data={data} series={[{ key: 'best', name: mode === 'time' ? 'Seconden' : 'Reps' }]} unit={mode === 'time' ? 's' : 'reps'} />
          </Card>
        )}

        <SectionTitle>Historiek</SectionTitle>
        {pts.length === 0 && <p className="px-1 text-mute">Nog geen sessies.</p>}
        {[...pts].reverse().map((p) => (
          <Card key={p.sessionId}>
            <div className="mb-1 flex items-baseline justify-between">
              <span className="font-bold">{fmtDay(p.date)}</span>
              <span className="text-sm text-mute">
                {WORKOUT_BY_ID[p.workout].name} · wk {p.week}
                {p.deload ? ' · deload' : ''}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              {p.sets
                .filter((s) => s.done)
                .map((s, i) => (
                  <div key={i} className="flex justify-between text-base">
                    <span className={s.kind === 'warmup' ? 'text-mute' : ''}>
                      {s.kind === 'warmup' ? 'opwarm · ' : ''}
                      {fmtSet(s, p.mode)}
                    </span>
                    {s.rir != null && <span className="text-mute">RIR {s.rir}</span>}
                  </div>
                ))}
            </div>
            {p.e1rm != null && <div className="mt-1 text-sm text-mute">e1RM {fmtNum(p.e1rm)} kg</div>}
          </Card>
        ))}
      </div>
    </div>
  )
}
