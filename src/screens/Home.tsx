import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { CheckinSheet } from '../components/CheckinSheet'
import { Btn, Card, cx, HeroHeader, SectionTitle } from '../components/ui'
import { exerciseName } from '../data/exercises'
import { activeSlots, WORKOUTS, WORKOUT_BY_ID, WORKOUT_META, type WorkoutId } from '../data/program'
import { db, type Checkin } from '../db'
import { anchorForWeek, cycleInfo } from '../lib/cycle'
import { addDays, fmtDay, fmtWeekday, mondayOf, todayISO, toISO } from '../lib/dates'
import { fatigueSignals, weekStreak } from '../lib/insights'
import { createSession } from '../lib/session'
import { setSetting, type Settings } from '../lib/settings'

const DAY = 86_400_000

function greeting(): string {
  const h = new Date().getHours()
  if (h < 6) return 'Nachtuil 🦉'
  if (h < 12) return 'Goeiemorgen 👋'
  if (h < 18) return 'Goeiemiddag 👋'
  return 'Goeienavond 👋'
}

export function Home({
  settings,
  onOpen,
  onGoBackup,
  onReport,
}: {
  settings: Settings
  onOpen: (id: number) => void
  onGoBackup: () => void
  onReport: (monday: string) => void
}) {
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const [checkinFor, setCheckinFor] = useState<WorkoutId | null>(null)
  const info = cycleInfo(settings.cycleAnchor ?? todayISO())
  const monday = toISO(mondayOf(new Date()))
  const lastMonday = toISO(addDays(mondayOf(new Date()), -7))
  const active = sessions.find((s) => s.status === 'active')
  const done = sessions.filter((s) => s.status === 'done').sort((a, b) => b.startedAt - a.startedAt)
  const thisWeek = done.filter((s) => s.date >= monday)
  const streak = weekStreak(done)
  const fatigue = fatigueSignals(done, settings)
  const hadLastWeek = done.some((s) => s.date >= lastMonday && s.date < monday)
  const showReport = hadLastWeek && settings.reportSeen !== lastMonday

  const backupAge = settings.lastBackup ? (Date.now() - settings.lastBackup) / DAY : Infinity
  const needsBackup = done.length > 0 && backupAge > 7

  const start = (w: WorkoutId) => {
    if (active) {
      if (window.confirm(`Je ${WORKOUT_BY_ID[active.workout].name}-training staat nog open. Die eerst verderzetten?`)) onOpen(active.id!)
      return
    }
    setCheckinFor(w)
  }

  const begin = async (c: Checkin) => {
    const w = checkinFor!
    setCheckinFor(null)
    const id = await createSession(w, settings, c)
    onOpen(id)
  }

  return (
    <div className="pb-48">
      <HeroHeader title={greeting()}>
        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <div className="text-5xl leading-none font-black">
              Week {info.week}
              <span className="text-2xl font-bold text-white/75">/8</span>
            </div>
            <div className="mt-1 text-base font-semibold text-white/90">
              {info.phase.name} · cyclus {info.cycle} · acc. {info.variant}
            </div>
          </div>
          <div className="rounded-2xl bg-white/20 px-3 py-2 text-center backdrop-blur">
            <div className="text-2xl font-black">🔥 {streak}</div>
            <div className="text-xs font-semibold text-white/90">{streak === 1 ? 'week' : 'weken'} op rij</div>
          </div>
        </div>
        <p className="mt-2 text-sm text-white/85">{info.phase.desc}</p>

        {/* Voortgang van de week: 5 bolletjes */}
        <div className="mt-4 flex items-center gap-2">
          {Array.from({ length: 5 }, (_, i) => {
            const s = [...thisWeek].reverse()[i]
            return (
              <div
                key={i}
                className={cx('flex h-10 flex-1 items-center justify-center rounded-xl text-sm font-black', s ? 'bg-white text-[#151833]' : 'bg-white/20 text-white/70')}
              >
                {s ? `${WORKOUT_META[s.workout].emoji} ${fmtWeekday(s.date)}` : i + 1}
              </div>
            )
          })}
        </div>
        <div className="mt-1.5 text-sm font-semibold text-white/90">
          {thisWeek.length >= 5 ? 'Week voltooid! 🏆' : `${thisWeek.length}/5 trainingen deze week`}
        </div>
      </HeroHeader>

      <div className="px-4">
        {active && (
          <button
            type="button"
            onClick={() => onOpen(active.id!)}
            className="shadow-glow mt-4 w-full rounded-3xl p-4 text-left text-white"
            style={{ background: WORKOUT_META[active.workout].color }}
          >
            <div className="text-sm font-bold uppercase opacity-90">Bezig</div>
            <div className="text-2xl font-black">
              {WORKOUT_META[active.workout].emoji} {WORKOUT_BY_ID[active.workout].name} verderzetten →
            </div>
          </button>
        )}

        {fatigue.suggest && (
          <Card className="mt-4 border-2 border-info/40">
            <div className="text-lg font-black text-info">🧘 Tijd voor een deload?</div>
            <p className="mt-1 text-sm text-mute">
              {fatigue.regressions.length > 0 && `Achteruit: ${fatigue.regressions.slice(0, 3).join(', ')}. `}
              {fatigue.pains > 0 && `${fatigue.pains}× pijn gemeld. `}
              {fatigue.badCheckins > 0 && `${fatigue.badCheckins}× slecht geslapen of weinig energie. `}
              Een week lichter trainen laat je herstellen; daarna start een nieuwe cyclus.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Btn
                variant="primary"
                onClick={() => {
                  if (window.confirm('Deze week wordt een deload (week 8). Volgende maandag start een nieuwe cyclus. Doorgaan?')) {
                    void setSetting('cycleAnchor', anchorForWeek(8))
                  }
                }}
              >
                Start deload
              </Btn>
              <Btn onClick={() => void setSetting('deloadDismissed', monday)}>Nu niet</Btn>
            </div>
          </Card>
        )}

        {showReport && (
          <button type="button" onClick={() => onReport(lastMonday)} className="bg-brand shadow-glow mt-4 w-full rounded-3xl p-4 text-left text-white">
            <div className="text-lg font-black">📊 Je weekrapport is klaar</div>
            <div className="text-sm text-white/90">Records, volume en lichaam van vorige week. Tik om te bekijken.</div>
          </button>
        )}

        {needsBackup && (
          <button type="button" onClick={onGoBackup} className="mt-4 w-full rounded-3xl border-2 border-warn/40 bg-warn/10 p-4 text-left">
            <div className="font-black text-warn">💾 Tijd voor een back-up</div>
            <div className="text-sm text-mute">
              {settings.lastBackup ? `Je laatste back-up is ${Math.floor(backupAge)} dagen oud.` : 'Je hebt nog geen back-up gemaakt.'} Tik hier.
            </div>
          </button>
        )}

        <SectionTitle>Welke training doe je vandaag?</SectionTitle>
        <div className="flex flex-col gap-3">
          {WORKOUTS.map((w) => {
            const meta = WORKOUT_META[w.id]
            const doneDays = thisWeek.filter((s) => s.workout === w.id)
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => start(w.id)}
                className="shadow-card flex min-h-22 w-full items-center gap-3 overflow-hidden rounded-3xl bg-card p-3 text-left active:scale-[0.99]"
              >
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl" style={{ background: meta.color }}>
                  {meta.emoji}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl font-black">{w.name}</span>
                    {doneDays.map((s) => (
                      <span key={s.id} className="rounded-lg bg-good/12 px-2 py-0.5 text-sm font-bold text-good">
                        ✓ {fmtWeekday(s.date)}
                      </span>
                    ))}
                  </div>
                  <div className="truncate text-sm text-mute">
                    {activeSlots(w)
                      .filter((s) => !s.exB && s.role !== 'backoff')
                      .slice(0, 3)
                      .map((s) => exerciseName(s.ex))
                      .join(' · ')}
                  </div>
                </div>
                <span className="text-3xl font-black" style={{ color: meta.color }}>
                  ›
                </span>
              </button>
            )
          })}
        </div>

        {done.length > 0 && (
          <>
            <SectionTitle>Recent</SectionTitle>
            <div className="flex flex-col gap-2">
              {done.slice(0, 6).map((s) => {
                const sets = s.entries.reduce((a, e) => a + e.sets.filter((x) => x.done && x.kind === 'work').length, 0)
                const meta = WORKOUT_META[s.workout]
                return (
                  <button key={s.id} type="button" onClick={() => onOpen(s.id!)} className="shadow-card flex min-h-14 items-center gap-3 rounded-2xl bg-card px-3 text-left active:bg-card2">
                    <span className="h-8 w-1.5 rounded-full" style={{ background: meta.color }} />
                    <span className="w-16 font-black">{WORKOUT_BY_ID[s.workout].name}</span>
                    <span className="flex-1 text-mute">{fmtDay(s.date)}</span>
                    <span className="text-sm text-mute">
                      {sets} sets{s.checkin?.light ? ' · licht' : ''}
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {done.length === 0 && !active && (
          <p className="mt-6 text-center text-mute">Kies hierboven je eerste training. Je gegevens blijven op deze iPhone. 💪</p>
        )}
      </div>

      <CheckinSheet workout={checkinFor} deload={info.phase.key === 'deload'} onCancel={() => setCheckinFor(null)} onStart={(c) => void begin(c)} />
    </div>
  )
}
