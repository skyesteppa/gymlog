import { useLiveQuery } from 'dexie-react-hooks'
import { BarChart3, ChevronRight, Flame, HardDriveDownload, Leaf, Play } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { CheckinSheet } from '../components/CheckinSheet'
import { RecoveryCard } from '../components/RecoveryCard'
import { dayAfterRoutine, routineMinutes, type Routine } from '../lib/stretch'
import { Ring, WorkoutTile } from '../components/Icons'
import { Btn, Card, cx, SectionTitle, Sheet } from '../components/ui'
import { exerciseName } from '../data/exercises'
import { activeSlots, WORKOUTS, WORKOUT_BY_ID, WORKOUT_META, type WorkoutId } from '../data/program'
import { db, type Checkin, type Session } from '../db'
import { anchorForWeek, cycleInfo, targetFor } from '../lib/cycle'
import { addDays, daysBetween, fmtDay, fmtWeekday, mondayOf, parseISO, todayISO, toISO } from '../lib/dates'
import { fatigueSignals, weekStreak } from '../lib/insights'
import { closeSession, createSession, isStale } from '../lib/session'
import { cloudReady, queueWorkout } from '../lib/cloud'
import { showToast } from '../lib/toast'
import { setSetting, type Settings } from '../lib/settings'

const DAY = 86_400_000

function greeting(): string {
  const h = new Date().getHours()
  if (h < 6) return 'Nog wakker?'
  if (h < 12) return 'Goeiemorgen'
  if (h < 18) return 'Goeiemiddag'
  return 'Goeienavond'
}

/** Aanbevolen training: één die je deze week nog niet deed, en die het langst geleden is. */
export function recommend(done: Session[], monday: string): WorkoutId {
  const last = (w: WorkoutId) => done.find((s) => s.workout === w)?.startedAt ?? 0
  const notYet = WORKOUTS.filter((w) => !done.some((s) => s.workout === w.id && s.date >= monday))
  const pool = notYet.length ? notYet : WORKOUTS
  return [...pool].sort((a, b) => last(a.id) - last(b.id))[0].id
}

/** Geschatte duur in minuten (werk ±45 s per set + rust + opwarmen). */
function estimate(w: WorkoutId, week: number): number {
  const secs = activeSlots(WORKOUT_BY_ID[w]).reduce((a, s) => a + targetFor(s, week).sets * (45 + s.rest[0]), 0)
  return Math.round((secs / 60 + 6) / 5) * 5
}

function ago(iso: string | undefined): string {
  if (!iso) return 'nog nooit gedaan'
  const d = daysBetween(parseISO(iso), parseISO(todayISO()))
  if (d === 0) return 'vandaag gedaan'
  if (d === 1) return 'gisteren'
  return `${d} dagen geleden`
}

function Notice({ icon, title, sub, onClick, tone }: { icon: ReactNode; title: string; sub: string; onClick: () => void; tone: 'brand' | 'warn' | 'info' }) {
  return (
    <button type="button" onClick={onClick} className="shadow-card flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left active:bg-card2">
      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tone === 'brand' ? 'bg-acc text-acc-ink' : tone === 'warn' ? 'bg-warn/15 text-warn' : 'bg-info/15 text-info')}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{title}</span>
        <span className="block truncate text-sm text-mute">{sub}</span>
      </span>
      <ChevronRight size={20} className="text-mute" />
    </button>
  )
}

export function Home({
  settings,
  onOpen,
  onGoBackup,
  onReport,
  onStretch,
}: {
  settings: Settings
  onOpen: (id: number) => void
  onGoBackup: () => void
  onReport: (monday: string) => void
  onStretch: (r: Routine) => void
}) {
  const sessions = useLiveQuery(() => db.sessions.toArray(), []) ?? []
  const [checkinFor, setCheckinFor] = useState<WorkoutId | null>(null)
  const [blocked, setBlocked] = useState<WorkoutId | null>(null)
  const info = cycleInfo(settings.cycleAnchor ?? todayISO())
  const monday = toISO(mondayOf(new Date()))
  const lastMonday = toISO(addDays(mondayOf(new Date()), -7))
  const active = sessions.find((s) => s.status === 'active')
  const done = sessions.filter((s) => s.status === 'done').sort((a, b) => b.startedAt - a.startedAt)
  const thisWeek = done.filter((s) => s.date >= monday).sort((a, b) => a.startedAt - b.startedAt)
  const streak = weekStreak(done)
  const fatigue = fatigueSignals(done, settings)
  const hadLastWeek = done.some((s) => s.date >= lastMonday && s.date < monday)
  const showReport = hadLastWeek && settings.reportSeen !== lastMonday
  const backupAge = settings.lastBackup ? (Date.now() - settings.lastBackup) / DAY : Infinity
  const needsBackup = done.length > 0 && backupAge > 7

  const afterRoutine = dayAfterRoutine(done, settings.stretchLog ?? [], undefined, settings.stretchStanding)
  const rec = recommend(done, monday)
  const recW = WORKOUT_BY_ID[rec]
  const recLast = done.find((s) => s.workout === rec)?.date

  // Open training afsluiten (bewaren als er sets afgevinkt zijn, anders wissen) en eventueel delen
  const close = async (s: Session) => {
    const before = done.filter((d) => d.id !== s.id)
    const saved = await closeSession(s)
    if (saved && cloudReady && settings.groupId && settings.shareWorkouts) void queueWorkout(saved, before)
    return saved
  }

  // Vergeten training (4 uur niets gedaan)? Automatisch afsluiten.
  const staleId = active && isStale(active) ? active.id : undefined
  useEffect(() => {
    if (!staleId || !active) return
    const name = WORKOUT_BY_ID[active.workout].name
    void close(active).then((saved) =>
      showToast(saved ? `Je ${name}-training stond nog open en is bewaard` : `Lege ${name}-training van eerder opgeruimd`, 'info', 4000),
    )
  }, [staleId]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = (w: WorkoutId) => {
    if (active && !isStale(active)) {
      setBlocked(w)
      return
    }
    setCheckinFor(w)
  }
  const activeDone = active ? active.entries.reduce((a, e) => a + e.sets.filter((x) => x.kind === 'work' && x.done).length, 0) : 0
  const begin = async (c: Checkin) => {
    const w = checkinFor!
    setCheckinFor(null)
    onOpen(await createSession(w, settings, c))
  }

  const perWeek = WORKOUTS.length

  return (
    <div className="pb-48">
      {/* Kop: begroeting, week van de cyclus en je reeks */}
      <div className="bg-brand pt-safe rounded-b-[2rem] px-5 pb-5 text-white shadow-lg">
        <div className="mt-2 flex items-center justify-between">
          <h1 className="text-3xl font-black tracking-tight">{greeting()}</h1>
          <span className="flex items-center gap-1 rounded-full bg-white/20 px-3 py-1.5 text-sm font-black backdrop-blur">
            <Flame size={16} strokeWidth={2.6} /> {streak} {streak === 1 ? 'week' : 'weken'}
          </span>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <Ring value={info.week / 8} size={76} stroke={8} color="#fff">
            <span className="text-center leading-none">
              <span className="block text-2xl font-black">{info.week}</span>
              <span className="block text-[10px] font-bold opacity-80">VAN 8</span>
            </span>
          </Ring>
          <div className="min-w-0">
            <div className="text-xl font-black">{info.phase.name}</div>
            <div className="text-sm text-white/85">{info.phase.desc}</div>
          </div>
        </div>
        {/* Deze week */}
        <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${perWeek}, minmax(0, 1fr))` }}>
          {Array.from({ length: perWeek }, (_, i) => {
            const s = thisWeek[i]
            return (
              <div key={i} className={cx('flex h-12 flex-col items-center justify-center rounded-xl', s ? 'bg-white' : 'bg-white/15')}>
                {s ? (
                  <>
                    <span className="h-2 w-2 rounded-full" style={{ background: WORKOUT_META[s.workout].color }} />
                    <span className="text-xs font-black text-[#151833]">{fmtWeekday(s.date)}</span>
                  </>
                ) : (
                  <span className="text-sm font-bold text-white/60">{i + 1}</span>
                )}
              </div>
            )
          })}
        </div>
        <div className="mt-1.5 text-sm font-semibold text-white/90">
          {thisWeek.length >= perWeek ? 'Week voltooid! Sterk bezig.' : `${thisWeek.length} van ${perWeek} trainingen deze week`}
        </div>
      </div>

      <div className="px-4">
        {/* Vandaag */}
        {active ? (
          <button type="button" onClick={() => onOpen(active.id!)} className="shadow-card mt-4 flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left">
            <WorkoutTile id={active.workout} size={60} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold text-mute uppercase">Bezig</span>
              <span className="block text-2xl font-black">{WORKOUT_BY_ID[active.workout].name}</span>
            </span>
            <span className="bg-brand flex h-12 items-center gap-1 rounded-2xl px-4 font-black text-white">
              Verder <ChevronRight size={18} />
            </span>
          </button>
        ) : (
          <Card className="mt-4 p-4">
            <div className="text-sm font-bold tracking-wider text-mute uppercase">Vandaag aanbevolen</div>
            <div className="mt-2 flex items-center gap-3">
              <WorkoutTile id={rec} size={64} radius={20} />
              <div className="min-w-0 flex-1">
                <div className="text-3xl leading-none font-black">{recW.name}</div>
                <div className="mt-1 text-sm text-mute">
                  {activeSlots(recW).length} oefeningen · ±{estimate(rec, info.week)} min · {ago(recLast)}
                </div>
              </div>
            </div>
            <div className="mt-2 truncate text-sm text-mute">
              {activeSlots(recW)
                .filter((s) => s.role !== 'backoff')
                .slice(0, 4)
                .map((s) => exerciseName(s.ex))
                .join(' · ')}
            </div>
            <Btn variant="primary" className="mt-3 flex h-15 w-full items-center justify-center gap-2 text-xl" onClick={() => start(rec)}>
              <Play size={22} fill="currentColor" /> Start {recW.name}
            </Btn>
          </Card>
        )}

        {afterRoutine && (
          <button
            type="button"
            onClick={() => onStretch(afterRoutine)}
            className="shadow-card mt-3 flex w-full items-center gap-3 rounded-3xl bg-card p-4 text-left active:bg-card2"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-info/15 text-3xl">🧘</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold tracking-wider text-mute uppercase">Herstel thuis</span>
              <span className="block text-lg leading-tight font-black">{routineMinutes(afterRoutine.ids)} min stretchen</span>
              <span className="block text-sm text-mute">Voor je {afterRoutine.focus} van gisteren</span>
            </span>
            <ChevronRight size={22} className="shrink-0 text-mute" />
          </button>
        )}

        <RecoveryCard sessions={done} standing={settings.stretchStanding} onStretch={onStretch} />

        {/* Meldingen, compact */}
        {(fatigue.suggest || showReport || needsBackup) && (
          <div className="mt-3 flex flex-col gap-2">
            {fatigue.suggest && (
              <Notice
                tone="info"
                icon={<Leaf size={20} />}
                title="Tijd voor een deload?"
                sub={[fatigue.regressions.length ? `Achteruit: ${fatigue.regressions.slice(0, 2).join(', ')}` : '', fatigue.pains ? `${fatigue.pains}× pijn` : '']
                  .filter(Boolean)
                  .join(' · ')}
                onClick={() => {
                  const ok = window.confirm('Je lichaam geeft signalen van vermoeidheid. Deze week een deload doen (week 8)? Volgende maandag start een nieuwe cyclus.\n\nOK = deload starten · Annuleren = nu niet')
                  if (ok) void setSetting('cycleAnchor', anchorForWeek(8))
                  else void setSetting('deloadDismissed', monday)
                }}
              />
            )}
            {showReport && <Notice tone="brand" icon={<BarChart3 size={20} />} title="Je weekrapport is klaar" sub="Records, volume en lichaam van vorige week" onClick={() => onReport(lastMonday)} />}
            {needsBackup && (
              <Notice
                tone="warn"
                icon={<HardDriveDownload size={20} />}
                title="Tijd voor een back-up"
                sub={settings.lastBackup ? `Laatste back-up ${Math.floor(backupAge)} dagen oud` : 'Nog geen back-up gemaakt'}
                onClick={onGoBackup}
              />
            )}
          </div>
        )}

        {/* Andere training */}
        <SectionTitle>Andere training</SectionTitle>
        <div className="shadow-card overflow-hidden rounded-3xl bg-card">
          {WORKOUTS.filter((w) => w.id !== rec || active).map((w, i) => {
            const doneDays = thisWeek.filter((s) => s.workout === w.id)
            const last = done.find((s) => s.workout === w.id)?.date
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => start(w.id)}
                className={cx('flex min-h-16 w-full items-center gap-3 px-3 text-left active:bg-card2', i > 0 && 'border-t border-line')}
              >
                <WorkoutTile id={w.id} size={40} radius={12} />
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-black">{w.name}</span>
                  <span className="block text-sm text-mute">{doneDays.length ? `✓ deze week (${fmtWeekday(doneDays[0].date)})` : ago(last)}</span>
                </span>
                <ChevronRight size={20} className="text-mute" />
              </button>
            )
          })}
        </div>

        {done.length > 0 && (
          <>
            <SectionTitle>Recent</SectionTitle>
            <div className="shadow-card overflow-hidden rounded-3xl bg-card">
              {done.slice(0, 5).map((s, i) => {
                const sets = s.entries.reduce((a, e) => a + e.sets.filter((x) => x.done && x.kind === 'work').length, 0)
                return (
                  <button key={s.id} type="button" onClick={() => onOpen(s.id!)} className={cx('flex min-h-14 w-full items-center gap-3 px-3 text-left active:bg-card2', i > 0 && 'border-t border-line')}>
                    <span className="h-8 w-1.5 rounded-full" style={{ background: WORKOUT_META[s.workout].color }} />
                    <span className="w-16 font-black">{WORKOUT_BY_ID[s.workout].name}</span>
                    <span className="flex-1 text-mute">{fmtDay(s.date)}</span>
                    <span className="text-sm text-mute">{sets} {sets === 1 ? 'set' : 'sets'}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}
      </div>

      {blocked && active && (
        <Sheet open title="Er staat nog een training open" onClose={() => setBlocked(null)}>
          <p className="mb-4 text-mute">
            Je <b className="text-ink">{WORKOUT_BY_ID[active.workout].name}</b>-training van {fmtDay(active.date)} is nog niet afgerond
            {activeDone ? ` (${activeDone} sets afgevinkt)` : ' (nog niets afgevinkt)'}.
          </p>
          <div className="flex flex-col gap-2">
            <Btn variant="primary" className="h-14" onClick={() => { setBlocked(null); onOpen(active.id!) }}>
              {WORKOUT_BY_ID[active.workout].name} verderzetten
            </Btn>
            <Btn
              className="h-14"
              onClick={async () => {
                const w = blocked
                setBlocked(null)
                await close(active)
                setCheckinFor(w)
              }}
            >
              {activeDone ? 'Bewaren als afgerond' : 'Weggooien'} en {WORKOUT_BY_ID[blocked].name} starten
            </Btn>
          </div>
        </Sheet>
      )}
      <CheckinSheet workout={checkinFor} deload={info.phase.key === 'deload'} onCancel={() => setCheckinFor(null)} onStart={(c) => void begin(c)} />
    </div>
  )
}
