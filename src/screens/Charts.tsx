import { useLiveQuery } from 'dexie-react-hooks'
import { BarChart3, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { BadgeGrid, MilestoneList, SeasonCard, SeasonRecapSheet } from '../components/Achievements'
import { Sheet } from '../components/ui'
import { BADGES, bodyweightNow, earnedBadges, seasonStats, type SeasonStats } from '../lib/achievements'
import { cycleInfo } from '../lib/cycle'
import type { Settings } from '../lib/settings'
import { LineChartCard } from '../components/Chart'
import { fmtSet } from '../components/SetRow'
import { Calendar } from '../components/Calendar'
import { ExerciseDemo } from '../components/ExerciseInfo'
import { BackButton, Card, HeroHeader, SectionTitle, ScreenHeader, Segmented } from '../components/ui'
import { EXERCISES, exerciseName, MUSCLE_LABEL, MUSCLE_ORDER } from '../data/exercises'
import { WORKOUT_BY_ID } from '../data/program'
import { db, type Session } from '../db'
import { addDays, fmtDay, mondayOf, toISO } from '../lib/dates'
import { fmtNum } from '../lib/format'
import { loadDoneSessions } from '../lib/session'
import { exercisePoints, muscleSets, type Point } from '../lib/stats'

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

export function Charts({
  settings,
  onOpen,
  onOpenSession,
  onReport,
}: {
  settings: Settings
  onOpen: (r: ExerciseRef) => void
  onOpenSession: (id: number) => void
  onReport: (monday: string) => void
}) {
  const sessions = useLiveQuery(loadDoneSessions, []) ?? []
  const bw = useLiveQuery(() => db.bodyweight.toArray(), []) ?? []
  const [recaps, setRecaps] = useState<SeasonStats[] | null>(null)
  const [showBadges, setShowBadges] = useState(false)
  const info = cycleInfo(settings.cycleAnchor ?? toISO(new Date()))
  const bwNow = bodyweightNow(bw)
  const earned = earnedBadges(sessions)
  const season = seasonStats(sessions, info.cycle, bwNow)
  const pastSeasons = [...new Set(sessions.map((s) => s.cycle))]
    .filter((c) => c < info.cycle)
    .sort((a, b) => b - a)
    .map((c) => seasonStats(sessions, c, bwNow))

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

  const lastMonday = toISO(addDays(mondayOf(new Date()), -7))
  const totalSets = sessions.reduce((a, s) => a + s.entries.reduce((b, e) => b + e.sets.filter((x) => x.kind === 'work' && x.done).length, 0), 0)

  return (
    <div className="pb-48">
      <HeroHeader title="Voortgang">
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[
            { v: sessions.length, l: 'trainingen' },
            { v: totalSets, l: 'werksets' },
            { v: lastDone.size, l: 'oefeningen' },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl bg-white/20 p-2 text-center backdrop-blur">
              <div className="text-2xl font-black">{x.v}</div>
              <div className="text-xs font-semibold text-white/90">{x.l}</div>
            </div>
          ))}
        </div>
      </HeroHeader>
      <div className="px-4">
      <div className="mt-4">
        <SeasonCard stats={season} week={info.week} hasRecaps={pastSeasons.length > 0} onRecaps={() => setRecaps(pastSeasons)} />
      </div>

      <button type="button" onClick={() => onReport(lastMonday)} className="shadow-card mt-3 flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left active:bg-card2">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-acc/12 text-acc">
          <BarChart3 size={24} />
        </span>
        <span className="flex-1">
          <span className="block text-lg font-black">Weekrapport</span>
          <span className="block text-sm text-mute">Records, volume en lichaam per week</span>
        </span>
        <ChevronRight size={22} className="text-mute" />
      </button>

      <SectionTitle right={<span className="text-sm font-bold text-mute">{earned.size}/{BADGES.length}</span>}>Badges</SectionTitle>
      <Card>
        <BadgeGrid earned={earned} limit={6} />
        <button type="button" onClick={() => setShowBadges(true)} className="mt-3 h-11 w-full rounded-xl bg-card2 font-bold">
          Alle badges bekijken
        </button>
      </Card>

      <SectionTitle>Mijlpalen</SectionTitle>
      <MilestoneList sessions={sessions} bw={bwNow} assistStart={settings.startWeights.pullup ?? 21} />

      <SectionTitle>Kalender</SectionTitle>
      <Calendar sessions={sessions} onOpen={onOpenSession} />

      <MuscleVolume sessions={sessions} />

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
            className="shadow-card flex min-h-14 items-center justify-between gap-2 rounded-2xl bg-card px-4 text-left active:bg-card2"
          >
            <span className="font-semibold">{exerciseName(id)}</span>
            <span className="shrink-0 text-sm text-mute">
              {info.n}× · {fmtDay(info.date)}
            </span>
          </button>
        ))}
      </div>
      </div>
      <SeasonRecapSheet seasons={recaps} onClose={() => setRecaps(null)} />
      <Sheet open={showBadges} title={`Badges (${earned.size}/${BADGES.length})`} onClose={() => setShowBadges(false)}>
        <BadgeGrid earned={earned} />
      </Sheet>
    </div>
  )
}

/** Werksets per spiergroep per week, met de richtzone van 10–20 sets. */
function MuscleVolume({ sessions }: { sessions: Session[] }) {
  const [which, setWhich] = useState<'nu' | 'vorige'>('nu')
  const mon = mondayOf(new Date())
  const from = toISO(which === 'nu' ? mon : addDays(mon, -7))
  const to = toISO(addDays(which === 'nu' ? mon : addDays(mon, -7), 6))
  const sets = muscleSets(sessions, from, to)
  const MAX = 24
  const LOW = 10
  const HIGH = 20
  return (
    <>
      <SectionTitle>Sets per spiergroep</SectionTitle>
      <Card>
        <div className="mb-3">
          <Segmented
            value={which}
            onChange={setWhich}
            options={[
              { value: 'nu', label: 'Deze week' },
              { value: 'vorige', label: 'Vorige week' },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2">
          {MUSCLE_ORDER.map((m) => {
            const v = sets[m]
            const pct = Math.min(100, (v / MAX) * 100)
            return (
              <div key={m} className="flex items-center gap-2">
                <span className="w-24 shrink-0 text-sm text-mute">{MUSCLE_LABEL[m]}</span>
                <div className="relative h-6 flex-1 overflow-hidden rounded-md bg-bg">
                  {/* richtzone 10–20 sets */}
                  <div className="absolute inset-y-0 bg-card2" style={{ left: `${(LOW / MAX) * 100}%`, width: `${((HIGH - LOW) / MAX) * 100}%` }} />
                  <div className="absolute inset-y-1 left-0 rounded-r bg-brand" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-10 shrink-0 text-right font-bold">{fmtNum(v)}</span>
              </div>
            )
          })}
        </div>
        <p className="mt-3 text-sm text-mute">
          Grijze zone = 10–20 werksets per week, een gangbare richtlijn voor spiergroei. Hoofdspier telt als 1 set, meewerkende spier als ½.
        </p>
      </Card>
    </>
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
        left={<BackButton onClick={onBack} />}
      />
      <div className="flex flex-col gap-3 p-3">
        {EXERCISES[refEx.exerciseId] && (
          <ExerciseDemo exerciseId={refEx.exerciseId} />
        )}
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

        {(() => {
          const key = weighted ? 'e1rm' : 'best'
          const best = chartPts.reduce<Point | null>((a, p) => ((p[key] ?? -1) > ((a?.[key] as number | null) ?? -1) ? p : a), null)
          if (!best) return null
          return (
            <Card className="border border-warn/40">
              <div className="text-sm font-semibold text-warn">🏆 Persoonlijk record</div>
              <div className="text-xl font-black">{bestText(best)}</div>
              <div className="text-sm text-mute">
                {weighted && best.e1rm != null ? `e1RM ${fmtNum(best.e1rm)} kg · ` : ''}
                {fmtDay(best.date)}
              </div>
            </Card>
          )
        })()}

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
                      {s.kind === 'warmup' ? 'opwarm · ' : s.kind === 'drop' ? 'dropset · ' : ''}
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
