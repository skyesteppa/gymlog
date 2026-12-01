import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Confetti } from '../components/Confetti'
import { ExerciseInfo } from '../components/ExerciseInfo'
import { PlateSheet } from '../components/PlateSheet'
import { SetRow, fmtSet } from '../components/SetRow'
import { SwapSheet } from '../components/SwapSheet'
import { BackButton, Btn, Chip, cx, ScreenHeader, Sheet } from '../components/ui'
import { EXERCISES, exerciseName, modeOf, stressedBy } from '../data/exercises'
import { SLOT_BY_ID, WORKOUT_BY_ID, WORKOUT_META, suggestedSwaps, supersetPartner, type Slot } from '../data/program'
import { db, PAINS, type Entry, type LoggedSet, type Pain, type Session } from '../db'
import { exerciseForWeek, phaseOf } from '../lib/cycle'
import { fmtDay } from '../lib/dates'
import { fmtNum, fmtRange, fmtRest } from '../lib/format'
import { backoffWeight, warmupSets, workSets } from '../lib/progression'
import { adviceFor, buildEntry, buildSets, historyFor, loadDoneSessions, painFor, prIndex } from '../lib/session'
import { incrementFor, type Settings } from '../lib/settings'
import { unlockAudio } from '../lib/sound'
import { startTimer, stopTimer } from '../lib/timer'
import { useWakeLock } from '../lib/wakelock'
import { cloudReady, queueWorkout } from '../lib/cloud'

type Focus = { e: number; s: number } | null

const PAIN_LABEL: Record<Pain, string> = { knie: 'Knie', onderrug: 'Onderrug', schouder: 'Schouder', elleboog: 'Elleboog', pols: 'Pols' }

function firstUndoneIn(entry: Entry): number | null {
  const i = entry.sets.findIndex((s) => !s.done)
  return i === -1 ? null : i
}

function firstUndone(session: Session, from = 0): Focus {
  const n = session.entries.length
  for (let k = 0; k < n; k++) {
    const e = (from + k) % n
    const s = firstUndoneIn(session.entries[e])
    if (s != null) return { e, s }
  }
  return null
}

function partnerIndex(session: Session, ei: number): number | null {
  const slot = SLOT_BY_ID[session.entries[ei].slotId]
  const p = supersetPartner(WORKOUT_BY_ID[session.workout], slot)
  if (!p) return null
  const idx = session.entries.findIndex((x) => x.slotId === p.id)
  return idx === -1 ? null : idx
}

/** Standaard stanggewicht voor de schijvencalculator, of null als de calculator niet past. */
function barFor(exId: string, barWeight: number): number | null {
  const ex = EXERCISES[exId]
  if (!ex || exId === 'tbar-row') return null
  if (ex.equip === 'legpress') return 0
  if (ex.equip !== 'barbell') return null
  if (exId === 'skullcrusher' || exId === 'ez-curl') return 10
  return barWeight
}

export function WorkoutScreen({ id, settings, onExit }: { id: number; settings: Settings; onExit: () => void }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const ref = useRef<Session | null>(null)
  const [focus, setFocus] = useState<Focus>(null)
  const [swapFor, setSwapFor] = useState<number | null>(null)
  const [infoFor, setInfoFor] = useState<string | null>(null)
  const [summary, setSummary] = useState(false)
  const [plates, setPlates] = useState<{ weight: number; bar: number } | null>(null)
  const [burst, setBurst] = useState(0)
  const [, tick] = useState(0)
  const allDone = useLiveQuery(loadDoneSessions, [])

  useEffect(() => {
    void db.sessions.get(id).then((s) => {
      ref.current = s ?? null
      setSession(s ?? null)
      if (s && s.status === 'active') setFocus(firstUndone(s))
    })
  }, [id])

  useEffect(() => {
    const t = window.setInterval(() => tick((x) => x + 1), 30_000)
    return () => window.clearInterval(t)
  }, [])

  useWakeLock(settings.keepAwake && session?.status === 'active')

  // Eerdere trainingen (vóór deze) voor "vorige keer", records en het advies
  const others = useMemo(() => (allDone ?? []).filter((s) => session && s.id !== session.id && s.startedAt < session.startedAt), [allDone, session])

  const update = useCallback((fn: (s: Session) => void) => {
    const cur = ref.current
    if (!cur) return
    const next = structuredClone(cur)
    fn(next)
    ref.current = next
    setSession(next)
    void db.sessions.put(next)
  }, [])

  if (session === undefined) return <div className="p-6 text-mute">Laden…</div>
  if (session === null)
    return (
      <div className="p-6">
        <p className="mb-4">Deze training bestaat niet meer.</p>
        <Btn onClick={onExit}>Terug</Btn>
      </div>
    )

  const workout = WORKOUT_BY_ID[session.workout]
  const phase = phaseOf(session.week)
  const isActive = session.status === 'active'
  const minutes = Math.round(((session.finishedAt ?? Date.now()) - session.startedAt) / 60_000)

  const onCheck = (ei: number, si: number) => {
    unlockAudio()
    const before = ref.current!
    const entry = before.entries[ei]
    const set = entry.sets[si]
    const slot = SLOT_BY_ID[entry.slotId]
    update((n) => {
      const e = n.entries[ei]
      e.sets[si].done = true
      e.sets[si].doneAt = Date.now()
      // Topset afgevinkt → back-offs automatisch 5–10% lichter
      if (slot.role === 'top' && set.kind === 'work' && set.weight != null) {
        for (const be of n.entries) {
          const bs = SLOT_BY_ID[be.slotId]
          if (bs.topSlot === slot.id && be.exerciseId === e.exerciseId) {
            const w = backoffWeight(set.weight, settings.backoffPct, incrementFor(settings, be.exerciseId, be.assist))
            for (const x of be.sets) if (!x.done && x.kind === 'work') x.weight = w
          }
        }
      }
    })
    const after = ref.current!
    // Nieuw record? Confetti! 🎉
    if (set.kind === 'work' && prIndex(after.entries[ei], others) === si) setBurst((b) => b + 1)
    if (set.kind === 'warmup') {
      setFocus(firstUndone(after, ei))
      return
    }
    const pi = partnerIndex(after, ei)
    // Superset: na A1 meteen naar A2, zonder pauze
    if (slot.ss?.endsWith('1') && pi != null) {
      const ps = firstUndoneIn(after.entries[pi])
      if (ps != null) {
        setFocus({ e: pi, s: ps })
        return
      }
    }
    const next = firstUndone(after, ei)
    if (next) {
      const restSlot: Slot = slot.rest[0] > 0 ? slot : pi != null ? SLOT_BY_ID[after.entries[pi].slotId] : slot
      const label = slot.ss ? `Superset ${slot.ss[0]}` : exerciseName(entry.exerciseId)
      startTimer(restSlot.rest[0] || 60, `Rust · ${label}`)
    }
    // Na A2: terug naar A1 voor de volgende ronde
    if (slot.ss?.endsWith('2') && pi != null) {
      const ps = firstUndoneIn(after.entries[pi])
      if (ps != null) {
        setFocus({ e: pi, s: ps })
        return
      }
    }
    setFocus(next)
  }

  /** Wissel een oefening. Bij een topset wisselen de back-offs mee. */
  const swapEntry = (ei: number, exId: string) => {
    const cur = ref.current!
    const doneCount = cur.entries[ei].sets.filter((s) => s.done).length
    if (doneCount > 0 && !window.confirm(`Je hebt al ${doneCount} set(s) afgevinkt voor deze oefening. Die vervallen bij een wissel. Doorgaan?`)) return
    update((n) => {
      const old = n.entries[ei]
      const slot = SLOT_BY_ID[old.slotId]
      n.entries[ei] = buildEntry(slot, exId, old.target, others, settings, n.deload)
      if (slot.role === 'top') {
        n.entries.forEach((be, bi) => {
          const bs = SLOT_BY_ID[be.slotId]
          if (bs.topSlot === slot.id && be.exerciseId === old.exerciseId && !be.sets.some((x) => x.done)) {
            n.entries[bi] = buildEntry(bs, exId, be.target, others, settings, n.deload)
          }
        })
      }
    })
    setFocus({ e: ei, s: 0 })
  }

  const finish = () => {
    const open = session.entries.reduce((a, e) => a + e.sets.filter((s) => !s.done && s.kind === 'work').length, 0)
    if (open > 0 && !window.confirm(`Je hebt nog ${open} set(s) niet afgevinkt. Toch afronden? (Niet-afgevinkte sets tellen niet mee.)`)) return
    update((n) => {
      n.status = 'done'
      n.finishedAt = Date.now()
    })
    stopTimer()
    setFocus(null)
    setSummary(true)
    setBurst((b) => b + 1)
    // Delen met je groep (wacht in een rij als er geen bereik is)
    if (cloudReady && settings.groupId && settings.shareWorkouts && ref.current) void queueWorkout(ref.current, others)
  }

  const remove = async () => {
    if (!window.confirm('Deze training volledig verwijderen? Dit kan niet ongedaan gemaakt worden.')) return
    await db.sessions.delete(session.id!)
    stopTimer()
    onExit()
  }

  // Groepen: supersets samen tonen
  const groups: number[][] = []
  session.entries.forEach((e, i) => {
    const slot = SLOT_BY_ID[e.slotId]
    const prev = groups[groups.length - 1]
    const prevSlot = prev ? SLOT_BY_ID[session.entries[prev[0]].slotId] : null
    if (slot.ss?.endsWith('2') && prevSlot?.ss === `${slot.ss[0]}1`) prev.push(i)
    else groups.push([i])
  })

  const prs = session.entries
    .map((e) => ({ e, i: prIndex(e, others) }))
    .filter((x) => x.i >= 0)
    .map(({ e, i }) => ({ name: exerciseName(e.exerciseId), set: e.sets[i], mode: modeOf(e.exerciseId, e.assist) }))

  return (
    <div className="pb-48">
      <ScreenHeader
        color={WORKOUT_META[session.workout].color}
        title={`${WORKOUT_META[session.workout].emoji} ${workout.name}`}
        sub={`${isActive ? '' : fmtDay(session.date) + ' · '}Week ${session.week} · ${phase.name} · ${minutes} min`}
        left={<BackButton onClick={onExit} />}
        right={
          isActive ? (
            <Btn variant="white" onClick={finish}>
              Afronden
            </Btn>
          ) : (
            <Btn variant="white" onClick={onExit}>
              Klaar
            </Btn>
          )
        }
      />

      {/* Voortgang van deze training */}
      {(() => {
        const total = session.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work').length, 0)
        const doneN = session.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work' && s.done).length, 0)
        const pct = total ? Math.round((doneN / total) * 100) : 0
        return (
          <div className="mx-4 mt-3">
            <div className="mb-1 flex justify-between text-sm font-bold text-mute">
              <span>
                {doneN}/{total} sets
              </span>
              <span>{pct === 100 ? 'Alles gedaan! 🎉' : `${pct}%`}</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-card2">
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: WORKOUT_META[session.workout].color }} />
            </div>
          </div>
        )
      })()}

      {session.deload && (
        <div className="mx-4 mt-3 rounded-2xl bg-info/12 p-3 text-info">
          🧘 Deload-week: minder sets, gewichten al 12,5% lager voorgevuld, RIR 3–4. Telt niet mee voor het advies.
        </div>
      )}
      {session.checkin?.light && !session.deload && (
        <div className="mx-4 mt-3 rounded-2xl bg-warn/12 p-3 text-warn">🌙 Lichtere dag: 1 set minder per oefening en 1 rep extra in reserve.</div>
      )}
      {!isActive && (
        <div className="mx-4 mt-3 rounded-2xl bg-card2 p-3 text-mute">Afgewerkte training – je kan nog aanpassen, alles wordt meteen bewaard.</div>
      )}

      <div className="flex flex-col gap-3 p-3">
        {groups.map((g) => {
          const slot0 = SLOT_BY_ID[session.entries[g[0]].slotId]
          const cards = g.map((ei) => (
            <ExerciseCard
              key={ei}
              ei={ei}
              session={session}
              others={others}
              settings={settings}
              focus={focus}
              setFocus={setFocus}
              update={update}
              onCheck={onCheck}
              onSwap={() => setSwapFor(ei)}
              onSwapTo={(exId) => swapEntry(ei, exId)}
              onInfo={() => setInfoFor(session.entries[ei].exerciseId)}
              onPlates={(weight) => {
                const bar = barFor(session.entries[ei].exerciseId, settings.barWeight)
                if (bar != null) setPlates({ weight, bar })
              }}
              canPlates={barFor(session.entries[ei].exerciseId, settings.barWeight) != null}
              nested={g.length > 1}
            />
          ))
          if (g.length === 1) return cards
          return (
            <div key={`g${g[0]}`} className="rounded-3xl border-2 border-info/40 p-1.5">
              <div className="px-3 pt-2 pb-2 text-sm font-bold text-info">
                SUPERSET {slot0.ss?.[0]} · {slot0.ss?.[0]}1 → {slot0.ss?.[0]}2 zonder pauze, dan rust
              </div>
              <div className="flex flex-col gap-2">{cards}</div>
            </div>
          )
        })}

        <div className="shadow-card rounded-3xl bg-card p-4">
          <label className="mb-2 block text-sm font-bold tracking-wider text-mute uppercase" htmlFor="note">
            Notities bij deze training
          </label>
          <textarea
            id="note"
            rows={3}
            className="w-full rounded-xl bg-bg p-3 text-ink outline-none focus:ring-2 focus:ring-acc"
            placeholder="Bv. slaap, energie, stress…"
            value={session.note}
            onChange={(e) => {
              const v = e.target.value
              update((n) => {
                n.note = v
              })
            }}
          />
        </div>

        {isActive && (
          <Btn variant="primary" className="h-16 text-xl" onClick={finish}>
            Training afronden
          </Btn>
        )}
        <Btn variant="danger" onClick={remove}>
          Training verwijderen
        </Btn>
      </div>

      <SwapSheet
        slot={swapFor != null ? SLOT_BY_ID[session.entries[swapFor].slotId] : null}
        current={swapFor != null ? session.entries[swapFor].exerciseId : ''}
        onClose={() => setSwapFor(null)}
        onPick={(exId) => {
          const ei = swapFor!
          setSwapFor(null)
          swapEntry(ei, exId)
        }}
      />

      <ExerciseInfo exerciseId={infoFor} settings={settings} onClose={() => setInfoFor(null)} />
      {plates && <PlateSheet weight={plates.weight} defaultBar={plates.bar} onClose={() => setPlates(null)} />}
      <Confetti burst={burst} />

      <Sheet open={summary} title="Goed gedaan! 💪" onClose={onExit}>
        {prs.length > 0 && (
          <div className="mb-4 rounded-xl border border-warn/50 bg-warn/10 p-3">
            <div className="mb-1 font-bold text-warn">🏆 Nieuwe records</div>
            {prs.map((p) => (
              <div key={p.name} className="text-base">
                {p.name}: {fmtSet(p.set, p.mode)}
              </div>
            ))}
          </div>
        )}
        <p className="mb-3 text-mute">Advies voor volgende keer:</p>
        <div className="mb-4 flex flex-col gap-2">
          {session.entries
            .filter((e) => workSets(e.sets).length)
            .map((e, i) => {
              const slot = SLOT_BY_ID[e.slotId]
              const adv = adviceFor(e, others, settings, { includeCurrent: session })
              return (
                <div key={i} className="rounded-xl bg-card2 p-3">
                  <div className="font-semibold">{exerciseName(e.exerciseId)}</div>
                  <div className={cx('text-lg', adv.kind === 'increase' ? 'text-good' : adv.kind === 'decrease' ? 'text-warn' : 'text-ink')}>
                    {slot.role === 'backoff' ? `Back-offs volgen je topset (−${fmtNum(settings.backoffPct)}%)` : session.deload ? 'Deload: geen advies' : `Volgende keer: ${adv.text}`}
                  </div>
                  {e.pain?.length ? <div className="text-sm text-bad">Pijn gemeld: {e.pain.map((p) => PAIN_LABEL[p]).join(', ')}</div> : null}
                </div>
              )
            })}
        </div>
        <Btn variant="primary" className="w-full" onClick={onExit}>
          Terug naar start
        </Btn>
      </Sheet>
    </div>
  )
}

function ExerciseCard({
  ei,
  session,
  others,
  settings,
  focus,
  setFocus,
  update,
  onCheck,
  onSwap,
  onSwapTo,
  onInfo,
  onPlates,
  canPlates,
  nested,
}: {
  ei: number
  session: Session
  others: Session[]
  settings: Settings
  focus: Focus
  setFocus: (f: Focus) => void
  update: (fn: (s: Session) => void) => void
  onCheck: (ei: number, si: number) => void
  onSwap: () => void
  onSwapTo: (exId: string) => void
  onInfo: () => void
  onPlates: (weight: number) => void
  canPlates: boolean
  nested: boolean
}) {
  const entry = session.entries[ei]
  const slot = SLOT_BY_ID[entry.slotId]
  const ex = EXERCISES[entry.exerciseId]
  const mode = modeOf(entry.exerciseId, entry.assist)
  const inc = incrementFor(settings, entry.exerciseId, entry.assist)
  const t = entry.target
  const planned = exerciseForWeek(slot, session.week)
  const swapped = entry.exerciseId !== planned
  const isActive = session.status === 'active'
  const note = settings.exNotes[entry.exerciseId]

  const prev = historyFor(others, entry.exerciseId, entry.slotId, { includeDeload: true }).filter(
    (h) => modeOf(h.entry.exerciseId, h.entry.assist) === mode,
  )[0]
  const prevSets = prev ? workSets(prev.entry.sets) : []
  const allWorkDone = entry.sets.filter((s) => s.kind === 'work').every((s) => s.done) && workSets(entry.sets).length > 0
  const anyWorkDone = entry.sets.some((s) => s.kind === 'work' && s.done)

  const advice = slot.role === 'backoff' ? null : adviceFor(entry, others, settings)
  const nextAdvice = allWorkDone && slot.role !== 'backoff' && !session.deload ? adviceFor(entry, others, settings, { includeCurrent: session }) : null
  const pain = isActive ? painFor(entry, others) : null
  // Pijn gemeld bij de check-in van vandaag, op een plek die deze oefening belast?
  const todayPain = isActive ? (session.checkin?.pain ?? []).filter((p) => stressedBy(entry.exerciseId).includes(p)) : []
  const painSwap =
    pain || todayPain.length ? (slot.swaps ?? []).find((x) => x !== entry.exerciseId) ?? suggestedSwaps(slot, entry.exerciseId)[0] : undefined
  const pr = prIndex(entry, others)

  // Back-off: gewicht volgt de topset van vandaag
  let backoffText: string | null = null
  if (slot.role === 'backoff' && slot.topSlot) {
    const top = session.entries.find((e) => e.slotId === slot.topSlot)
    const topSet = top?.sets.find((s) => s.kind === 'work')
    if (topSet?.weight != null && top?.exerciseId === entry.exerciseId) {
      backoffText = `Back-offs: ${fmtNum(backoffWeight(topSet.weight, settings.backoffPct, inc))} kg (${fmtNum(settings.backoffPct)}% onder je topset)`
    }
  }

  const workIdx = entry.sets.map((s, i) => (s.kind === 'work' ? i : -1)).filter((i) => i >= 0)
  const lastWorkIdx = workIdx[workIdx.length - 1]
  const hasWarmups = entry.sets.some((s) => s.kind === 'warmup')
  const firstWork = entry.sets.find((s) => s.kind === 'work')
  const undoneWork = entry.sets.filter((s) => s.kind === 'work' && !s.done).length

  /** Pas een set aan. Gewicht/reps van een open werkset gaan mee naar de volgende open sets met dezelfde waarde. */
  const setPatch = (si: number, patch: Partial<LoggedSet>) =>
    update((n) => {
      const sets = n.entries[ei].sets
      const cur = sets[si]
      if (cur.kind === 'work' && !cur.done) {
        for (const key of ['weight', 'reps'] as const) {
          if (!(key in patch)) continue
          const old = cur[key]
          for (let j = si + 1; j < sets.length; j++) {
            const x = sets[j]
            if (x.kind === 'work' && !x.done && x[key] === old) x[key] = patch[key] as number | null
          }
        }
      }
      Object.assign(cur, patch)
    })

  const applyAdvice = () => {
    if (advice?.weight == null) return
    update((n) => {
      for (const s of n.entries[ei].sets) if (s.kind === 'work' && !s.done) s.weight = advice.weight
    })
  }

  const togglePain = (p: Pain) =>
    update((n) => {
      const e = n.entries[ei]
      const cur = new Set(e.pain ?? [])
      if (cur.has(p)) cur.delete(p)
      else cur.add(p)
      e.pain = [...cur]
    })

  let warmN = 0
  let workN = 0

  return (
    <div className={cx('shadow-card rounded-3xl bg-card p-3', nested && 'rounded-[1.4rem]')}>
      <div className="mb-2 flex items-start gap-2 px-1">
        {slot.ss && <span className="mt-0.5 rounded-lg bg-info/20 px-2 py-0.5 text-base font-black text-info">{slot.ss}</span>}
        <div className="min-w-0 flex-1">
          <h3 className="text-xl leading-tight font-bold">{exerciseName(entry.exerciseId)}</h3>
          {swapped && <div className="text-sm text-warn">Gewisseld (schema: {exerciseName(planned)})</div>}
          {slot.note && <div className="text-sm font-semibold text-warn">{slot.note}</div>}
        </div>
        {ex && (
          <button type="button" onClick={onInfo} className="h-11 shrink-0 rounded-xl bg-card2 px-3 text-base font-semibold text-ink active:bg-line">
            ▶ Uitleg
          </button>
        )}
      </div>

      <div className="mb-2 flex flex-wrap gap-1.5 px-1">
        {slot.role === 'top' && <Chip tone="acc">Topset</Chip>}
        {slot.role === 'backoff' && <Chip tone="acc">Back-offs</Chip>}
        <Chip>
          {t.sets} × {fmtRange(t.repMin, t.repMax)}
          {t.unit === 'sec' ? ' s' : ''}
          {t.perSide ? ' /kant' : ''}
        </Chip>
        {t.rirMin != null && (
          <Chip>
            RIR {fmtRange(t.rirMin, t.rirMax)}
            {t.star ? ' · 0*' : ''}
          </Chip>
        )}
        <Chip>{slot.rest[0] === 0 ? 'direct door' : `rust ${fmtRest(slot.rest)}`}</Chip>
        {slot.exB && <Chip tone="info">acc. {session.week >= 5 ? 'B' : 'A'}</Chip>}
      </div>

      {note && <div className="mb-2 rounded-xl bg-info/10 px-3 py-2 text-sm text-info">📝 {note}</div>}

      {(pain || todayPain.length > 0) && (
        <div className={cx('mb-2 rounded-2xl px-3 py-2', pain?.streak === 2 || todayPain.length ? 'bg-bad/12 text-bad' : 'bg-warn/10 text-warn')}>
          {todayPain.length > 0 && (
            <div className="font-semibold">
              ⚠️ Je meldde vandaag {todayPain.map((p) => PAIN_LABEL[p].toLowerCase()).join(', ')}: deze oefening belast die plek. Ga lichter of wissel.
            </div>
          )}
          {pain && (
            <div className="font-semibold">
              {pain.streak >= 2 ? '2× na elkaar pijn' : 'Vorige keer pijn'}: {pain.pains.map((p) => PAIN_LABEL[p].toLowerCase()).join(', ')}
            </div>
          )}
          {painSwap && (
            <button type="button" className="mt-2 h-11 w-full rounded-lg bg-card2 px-3 text-left font-semibold text-ink" onClick={() => onSwapTo(painSwap)}>
              ⇄ Wissel naar {exerciseName(painSwap)}
            </button>
          )}
        </div>
      )}

      <div className="mb-2 rounded-xl bg-bg/60 px-3 py-2 text-sm">
        {prev ? (
          <>
            <span className="text-mute">Vorige keer ({fmtDay(prev.session.date)}{prev.session.deload ? ', deload' : ''}): </span>
            <span className="font-semibold">{prevSets.map((s) => fmtSet(s, mode).replace(' kg', '').replace(' assist.', '')).join(' · ')}</span>
            {prevSets.some((s) => s.rir != null) && <span className="text-mute"> · RIR {prevSets.map((s) => s.rir ?? '–').join('/')}</span>}
          </>
        ) : (
          <span className="text-mute">Nog geen vorige keer.</span>
        )}
      </div>

      {isActive && !allWorkDone && (backoffText || advice) && (
        <div className={cx('mb-2 flex items-center gap-2 rounded-2xl px-3 py-2', advice?.kind === 'decrease' ? 'bg-warn/10' : advice?.kind === 'increase' ? 'bg-good/10' : 'bg-info/10')}>
          <div className={cx('flex-1 text-base font-semibold', advice?.kind === 'decrease' ? 'text-warn' : advice?.kind === 'increase' ? 'text-good' : 'text-info')}>
            {backoffText ?? (session.deload ? 'Deload: gewicht al lager voorgevuld' : `Advies: ${advice!.text}`)}
          </div>
          {!backoffText && !session.deload && advice?.weight != null && (advice.kind === 'increase' || advice.kind === 'decrease') && firstWork?.weight !== advice.weight && (
            <button type="button" className="bg-brand h-11 shrink-0 rounded-xl px-3 font-bold text-white" onClick={applyAdvice}>
              Toepassen
            </button>
          )}
        </div>
      )}
      {nextAdvice && (
        <div className={cx('mb-2 rounded-xl px-3 py-2 font-semibold', nextAdvice.kind === 'decrease' ? 'bg-warn/10 text-warn' : 'bg-good/10 text-good')}>
          Volgende keer: {nextAdvice.text}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {entry.sets.map((s, si) => {
          const label = s.kind === 'warmup' ? `W${++warmN}` : `${++workN}`
          return (
            <SetRow
              key={si}
              set={s}
              label={label}
              title={`${slot.ss ? slot.ss + ' · ' : ''}${exerciseName(entry.exerciseId)}`}
              position={`Set ${workN} van ${workIdx.length}`}
              mode={mode}
              equip={ex?.equip ?? 'machine'}
              inc={inc}
              target={t}
              focused={focus?.e === ei && focus.s === si}
              isLastWork={si === lastWorkIdx}
              prev={s.kind === 'work' ? prevSets[workN - 1] : undefined}
              isPR={si === pr}
              onPlates={canPlates && s.weight != null ? () => onPlates(s.weight!) : undefined}
              onFocus={() => setFocus({ e: ei, s: si })}
              onChange={(p) => setPatch(si, p)}
              onCheck={() => onCheck(ei, si)}
              onUncheck={() => setPatch(si, { done: false, doneAt: undefined })}
              onRemove={
                s.kind === 'warmup'
                  ? () => {
                      update((n) => {
                        n.entries[ei].sets.splice(si, 1)
                      })
                      setFocus(null)
                    }
                  : undefined
              }
            />
          )
        })}
      </div>

      <div className="mt-2 grid grid-cols-4 gap-2">
        <Btn className="px-1" onClick={onSwap}>
          ⇄ Wissel
        </Btn>
        <Btn
          className="px-1"
          disabled={hasWarmups || !(mode === 'weight') || firstWork?.weight == null}
          onClick={() => {
            update((n) => {
              n.entries[ei].sets.unshift(...warmupSets(firstWork!.weight!, inc))
            })
            setFocus({ e: ei, s: 0 })
          }}
        >
          Opwarm
        </Btn>
        <Btn
          className="px-1"
          disabled={undoneWork === 0 || workIdx.length <= 1}
          onClick={() => {
            update((n) => {
              const sets = n.entries[ei].sets
              for (let j = sets.length - 1; j >= 0; j--) {
                if (sets[j].kind === 'work' && !sets[j].done) {
                  sets.splice(j, 1)
                  break
                }
              }
            })
            setFocus(null)
          }}
        >
          − Set
        </Btn>
        <Btn
          className="px-1"
          onClick={() => {
            update((n) => {
              const sets = n.entries[ei].sets
              const last = [...sets].reverse().find((x) => x.kind === 'work')
              sets.push({ kind: 'work', weight: last?.weight ?? null, reps: last?.reps ?? null, rir: null, done: false })
            })
            setFocus({ e: ei, s: entry.sets.length })
          }}
        >
          + Set
        </Btn>
      </div>

      {ex?.canAssist && !anyWorkDone && (
        <button
          type="button"
          className="mt-2 min-h-11 w-full rounded-xl border border-line text-base font-semibold text-mute"
          onClick={() =>
            update((n) => {
              const e = n.entries[ei]
              const assist = !e.assist
              const hist = historyFor(others, e.exerciseId, e.slotId)
              e.assist = assist
              e.sets = buildSets(e.target, e.exerciseId, assist, hist, settings, n.deload)
            })
          }
        >
          {entry.assist ? 'Nu: assisted → wissel naar verzwaard' : 'Nu: verzwaard → wissel naar assisted'}
        </button>
      )}

      {(anyWorkDone || !!entry.pain?.length) && (
        <div className="mt-3 px-1">
          <div className="mb-1 text-sm text-mute">Pijn tijdens deze oefening?</div>
          <div className="flex flex-wrap gap-1.5">
            {PAINS.map((p) => {
              const on = entry.pain?.includes(p)
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePain(p)}
                  className={cx('min-h-10 rounded-lg px-3 text-sm font-semibold', on ? 'bg-bad text-white' : 'bg-card2 text-mute active:bg-line')}
                >
                  {PAIN_LABEL[p]}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
