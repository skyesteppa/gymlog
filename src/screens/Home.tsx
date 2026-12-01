import { useLiveQuery } from 'dexie-react-hooks'
import { Card, Chip, cx, SectionTitle } from '../components/ui'
import { exerciseName } from '../data/exercises'
import { WORKOUTS, WORKOUT_BY_ID, type WorkoutId } from '../data/program'
import { db } from '../db'
import { cycleInfo } from '../lib/cycle'
import { fmtDay, fmtWeekday, mondayOf, todayISO, toISO } from '../lib/dates'
import { createSession } from '../lib/session'
import type { Settings } from '../lib/settings'

const DAY = 86_400_000

export function Home({ settings, onOpen, onGoBackup }: { settings: Settings; onOpen: (id: number) => void; onGoBackup: () => void }) {
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const info = cycleInfo(settings.cycleAnchor ?? todayISO())
  const monday = toISO(mondayOf(new Date()))
  const active = sessions.find((s) => s.status === 'active')
  const done = sessions.filter((s) => s.status === 'done').sort((a, b) => b.startedAt - a.startedAt)
  const thisWeek = done.filter((s) => s.date >= monday)

  const backupAge = settings.lastBackup ? (Date.now() - settings.lastBackup) / DAY : Infinity
  const needsBackup = done.length > 0 && backupAge > 7

  const start = async (w: WorkoutId) => {
    if (active) {
      if (window.confirm(`Je ${WORKOUT_BY_ID[active.workout].name}-training staat nog open. Die eerst verderzetten?`)) onOpen(active.id!)
      return
    }
    const id = await createSession(w, settings)
    onOpen(id)
  }

  return (
    <div className="pt-safe px-4 pb-48">
      <h1 className="mt-2 text-3xl font-black">Gymlog</h1>

      <Card className="mt-4">
        <div className="flex items-baseline justify-between">
          <div className="text-4xl font-black">
            Week {info.week}
            <span className="text-xl text-mute">/8</span>
          </div>
          <Chip tone={info.phase.key === 'deload' ? 'info' : info.phase.key === 'overload' ? 'warn' : 'acc'}>{info.phase.name}</Chip>
        </div>
        <p className="mt-1 text-mute">{info.phase.desc}</p>
        <p className="mt-2 text-sm text-mute">
          Cyclus {info.cycle} · accessoires variant {info.variant} · deze week {thisWeek.length}/5 trainingen
        </p>
      </Card>

      {needsBackup && (
        <button type="button" onClick={onGoBackup} className="mt-3 w-full rounded-2xl border border-warn/50 bg-warn/10 p-4 text-left">
          <div className="font-bold text-warn">Tijd voor een back-up</div>
          <div className="text-sm text-mute">
            {settings.lastBackup ? `Je laatste back-up is ${Math.floor(backupAge)} dagen oud.` : 'Je hebt nog geen back-up gemaakt.'} Tik hier.
          </div>
        </button>
      )}

      {active && (
        <button type="button" onClick={() => onOpen(active.id!)} className="mt-3 w-full rounded-2xl bg-acc p-4 text-left text-acc-ink">
          <div className="text-sm font-bold uppercase">Bezig</div>
          <div className="text-2xl font-black">{WORKOUT_BY_ID[active.workout].name} verderzetten →</div>
        </button>
      )}

      <SectionTitle>Welke training doe je vandaag?</SectionTitle>
      <div className="flex flex-col gap-2">
        {WORKOUTS.map((w) => {
          const doneDays = thisWeek.filter((s) => s.workout === w.id)
          return (
            <button
              key={w.id}
              type="button"
              onClick={() => start(w.id)}
              className={cx('flex min-h-20 w-full items-center gap-3 rounded-2xl p-4 text-left active:bg-card2', doneDays.length ? 'bg-card/60' : 'bg-card')}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-extrabold">{w.name}</span>
                  {doneDays.map((s) => (
                    <Chip key={s.id} tone="acc">
                      ✓ {fmtWeekday(s.date)}
                    </Chip>
                  ))}
                </div>
                <div className="truncate text-sm text-mute">
                  {w.slots
                    .filter((s) => !s.exB && s.role !== 'backoff')
                    .slice(0, 3)
                    .map((s) => exerciseName(s.ex))
                    .join(' · ')}
                </div>
              </div>
              <span className="text-3xl text-mute">›</span>
            </button>
          )
        })}
      </div>

      {done.length > 0 && (
        <>
          <SectionTitle>Recent</SectionTitle>
          <div className="flex flex-col gap-2">
            {done.slice(0, 8).map((s) => {
              const sets = s.entries.reduce((a, e) => a + e.sets.filter((x) => x.done && x.kind === 'work').length, 0)
              return (
                <button key={s.id} type="button" onClick={() => onOpen(s.id!)} className="flex min-h-14 items-center gap-3 rounded-xl bg-card px-4 text-left active:bg-card2">
                  <span className="w-16 font-bold">{WORKOUT_BY_ID[s.workout].name}</span>
                  <span className="flex-1 text-mute">{fmtDay(s.date)}</span>
                  <span className="text-sm text-mute">
                    {sets} sets · wk {s.week}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}

      {done.length === 0 && !active && (
        <p className="mt-6 text-center text-mute">Kies hierboven je eerste training. Je gegevens blijven op deze iPhone.</p>
      )}
    </div>
  )
}
