import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeftRight, ChevronLeft, ChevronRight, ChevronsDown, Flame, Info, List, Minus, NotebookPen, Plus, Square, Target, TriangleAlert, Trophy, Users } from 'lucide-react'
import { BadgeIcon } from '../components/Achievements'
import { BADGES, bodyweightNow, earnedBadges, MILESTONES, nextMilestone, reachedSet } from '../lib/achievements'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Confetti } from '../components/Confetti'
import { ExerciseInfo } from '../components/ExerciseInfo'
import { WorkoutTile } from '../components/Icons'
import { PlateSheet } from '../components/PlateSheet'
import { SetRow, fmtSet } from '../components/SetRow'
import { SwapSheet } from '../components/SwapSheet'
import { BackButton, Btn, cx, ScreenHeader, Sheet } from '../components/ui'
import { EXERCISES, exerciseName, modeOf, MUSCLE_LABEL, PATTERN, STATION_LABEL, stressedBy, type Mode, type Muscle } from '../data/exercises'
import { registerExtraSlot, SLOT_BY_ID, WORKOUT_BY_ID, WORKOUT_META, suggestedSwaps, supersetPartner, type Slot } from '../data/program'
import { AddExerciseSheet, type AddChoice } from '../components/AddExerciseSheet'
import { db, PAINS, type Entry, type LoggedSet, type Pain, type Session } from '../db'
import { cycleInfo, exerciseForWeek, phaseOf, targetFor } from '../lib/cycle'
import { fmtDay, todayISO } from '../lib/dates'
import { floorTo, fmtNum, fmtRange, fmtRest } from '../lib/format'
import { backoffWeight, warmupSets, workSets } from '../lib/progression'
import { adviceFor, buildEntry, buildSets, historyFor, loadDoneSessions, painFor, prIndex } from '../lib/session'
import { incrementFor, setSetting, type Settings } from '../lib/settings'
import { applyFeel, trainedMuscles, type Feel } from '../lib/feedback'
import { calibrate } from '../lib/estimate'
import { ghostsFor } from '../lib/ghost'
import { plannedFor, saveReplace, swapHabits } from '../lib/programEdit'
import { unlockAudio } from '../lib/sound'
import { startTimer, stopTimer } from '../lib/timer'
import { showToast } from '../lib/toast'
import { useWakeLock } from '../lib/wakelock'
import { attachPhotoToSession, clearLive, cloudReady, getMyProfile, loadGroup, queueWorkout, setLive } from '../lib/cloud'
import { duoSendSet, joinDuo, leaveDuo, useDuo } from '../lib/duo'
import { DuoBar, DuoSheet } from '../components/Duo'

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

/** Werksets die je vorige keer deed op deze plek (zelfde modus). */
function prevWorkSets(entry: Entry, others: Session[]): LoggedSet[] {
  const mode = modeOf(entry.exerciseId, entry.assist)
  const prev = historyFor(others, entry.exerciseId, entry.slotId, { includeDeload: true }).filter((h) => modeOf(h.entry.exerciseId, h.entry.assist) === mode)[0]
  return prev ? workSets(prev.entry.sets) : []
}

/** Korte feedback na een set, vergeleken met dezelfde set vorige keer. */
export function setFeedback(set: LoggedSet, prev: LoggedSet | undefined, mode: Mode): { text: string; tone: 'good' | 'info' } | null {
  if (set.kind !== 'work' || set.reps == null) return null
  if (!prev || prev.reps == null) return { text: 'Gelogd ✓ Eerste keer: dit is je startpunt', tone: 'info' }
  const dr = set.reps - prev.reps
  const unit = mode === 'time' ? 's' : dr === 1 || dr === -1 ? 'rep' : 'reps'
  if (mode === 'weight' || mode === 'assist') {
    const w = set.weight ?? 0
    const pw = prev.weight ?? 0
    const heavier = mode === 'assist' ? w < pw : w > pw
    const lighter = mode === 'assist' ? w > pw : w < pw
    if (heavier) return { text: mode === 'assist' ? `${fmtNum(pw - w)} kg minder hulp dan vorige keer 💪` : `+${fmtNum(w - pw)} kg tegenover vorige keer 💪`, tone: 'good' }
    if (lighter) return { text: 'Lichter dan vorige keer: slim gedoseerd 👍', tone: 'info' }
  }
  if (dr > 0) return { text: `+${dr} ${unit} tegenover vorige keer 💪`, tone: 'good' }
  if (dr === 0) return { text: 'Zelfde als vorige keer 👍', tone: 'info' }
  return { text: `${dr} ${unit} tegenover vorige keer, volgende keer beter`, tone: 'info' }
}

/** Volume (kg × reps) van werksets met gewicht. */
function volumeOf(s: Session): number {
  let v = 0
  for (const e of s.entries) {
    if (modeOf(e.exerciseId, e.assist) !== 'weight') continue
    for (const x of workSets(e.sets)) v += (x.weight ?? 0) * (x.reps ?? 0)
  }
  return Math.round(v)
}

/** Groepen: supersets (A1+A2) samen, de rest apart. */
function groupsOf(session: Session): number[][] {
  const groups: number[][] = []
  session.entries.forEach((e, i) => {
    const slot = SLOT_BY_ID[e.slotId]
    const prev = groups[groups.length - 1]
    const prevSlot = prev ? SLOT_BY_ID[session.entries[prev[0]].slotId] : null
    if (slot?.ss?.endsWith('2') && prevSlot?.ss === `${slot.ss[0]}1`) prev.push(i)
    else groups.push([i])
  })
  return groups
}

export function WorkoutScreen({ id, settings, onExit }: { id: number; settings: Settings; onExit: () => void }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const ref = useRef<Session | null>(null)
  const [focus, setFocus] = useState<Focus>(null)
  const [view, setView] = useState<'focus' | 'lijst'>(() => (localStorage.getItem('gymlog.view') === 'lijst' ? 'lijst' : 'focus'))
  const [page, setPage] = useState(0)
  const [swapFor, setSwapFor] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [infoFor, setInfoFor] = useState<string | null>(null)
  const [summary, setSummary] = useState(false)
  const [plates, setPlates] = useState<{ weight: number; bar: number } | null>(null)
  const [burst, setBurst] = useState(0)
  const [, tick] = useState(0)
  const allDone = useLiveQuery(loadDoneSessions, [])
  const bwRows = useLiveQuery(() => db.bodyweight.toArray(), [])
  const bwNow = bodyweightNow(bwRows ?? [])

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
  // Groepsgegevens verversen voor de "ghost" (wat deden je vrienden op deze oefening?)
  const gid = settings.groupId
  useEffect(() => {
    if (cloudReady && gid && navigator.onLine) void loadGroup(gid).catch(() => {})
  }, [gid])

  const groups = useMemo(() => (session ? groupsOf(session) : []), [session])

  // Focusmodus: spring mee naar de oefening van de actieve set
  useEffect(() => {
    if (!focus) return
    const gi = groups.findIndex((g) => g.includes(focus.e))
    if (gi >= 0) setPage(gi)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.e])

  useEffect(() => {
    if (view === 'focus') window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [page, view])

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

  // Samen trainen: maatje verbonden → onthouden bij deze training
  const duo = useDuo()
  const [duoOpen, setDuoOpen] = useState(false)
  useEffect(() => {
    const name = duo?.partner?.name
    if (name && ref.current && ref.current.status === 'active' && (ref.current.duo?.partner !== name || ref.current.duo?.code !== duo?.code)) {
      const code = duo?.code
      update((n) => {
        n.duo = { partner: name, code }
      })
    }
    // Ook nakijken zodra de training geladen is (maatje kan al verbonden zijn)
  }, [duo?.partner?.name, duo?.code, update, session?.id, session?.status])

  // Automatisch opnieuw verbinden (bv. nadat iOS de app op de achtergrond afsloot)
  const reconnectCode = session?.status === 'active' ? session.duo?.code : undefined
  useEffect(() => {
    if (!reconnectCode || duo || !cloudReady || !navigator.onLine) return
    void getMyProfile()
      .then((p) => {
        if (p) joinDuo(reconnectCode, { name: p.name, emoji: p.emoji })
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reconnectCode])

  // Nu in de gym: je groep ziet dat je traint (stil als er geen internet of groep is)
  const workSetsDone = session ? session.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work' && s.done).length, 0) : 0
  const workSetsTotal = session ? session.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work').length, 0) : 0
  useEffect(() => {
    if (!session || session.status !== 'active' || !settings.groupId || !settings.shareWorkouts) return
    void setLive(WORKOUT_BY_ID[session.workout].name, workSetsDone, workSetsTotal, session.duo?.partner ?? null, workSetsDone === 0)
  }, [session?.status, session?.workout, workSetsDone, workSetsTotal, session?.duo?.partner, settings.groupId, settings.shareWorkouts])

  if (session === undefined) return <div className="p-6 text-mute">Laden…</div>
  if (session === null)
    return (
      <div className="p-6">
        <p className="mb-4">Deze training bestaat niet meer.</p>
        <Btn onClick={onExit}>Terug</Btn>
      </div>
    )

  const workout = WORKOUT_BY_ID[session.workout]
  const meta = WORKOUT_META[session.workout]
  const phase = phaseOf(session.week)
  const isActive = session.status === 'active'
  const minutes = Math.round(((session.finishedAt ?? Date.now()) - session.startedAt) / 60_000)
  const lastPage = groups.length // extra pagina "Afronden"

  /** "Leg press · 32,5 kg × 6" voor de set die hierna komt. */
  const describe = (s: Session, f: Focus): string | undefined => {
    if (!f) return undefined
    const e = s.entries[f.e]
    const x = e.sets[f.s]
    return `${exerciseName(e.exerciseId)} · ${fmtSet(x, modeOf(e.exerciseId, e.assist))}`
  }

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
    let after = ref.current!
    let calMsg: string | null = null

    // Nieuwe oefening: na de eerste set het gewicht van de volgende sets bijstellen
    if (set.kind === 'work' && set.rir != null && modeOf(entry.exerciseId, entry.assist) === 'weight' && set.weight != null && set.reps) {
      const firstWork = entry.sets.filter((x) => x.kind === 'work' && x.done).length === 0
      if (firstWork && !historyFor(others, entry.exerciseId, entry.slotId).length) {
        const next = calibrate(set.weight, set.reps, set.rir, entry.target, incrementFor(settings, entry.exerciseId, entry.assist))
        if (next != null) {
          const goalReps = Math.round((entry.target.repMin + entry.target.repMax) / 2)
          update((n) => {
            for (const x of n.entries[ei].sets)
              if (!x.done && x.kind === 'work') {
                x.weight = next
                x.reps = goalReps
              }
          })
          after = ref.current!
          calMsg = `${next > set.weight ? 'Dat ging vlot' : 'Dat was zwaar'}: volgende sets ${fmtNum(next)} kg × ${goalReps}`
        }
      }
    }

    // Beloning: mijlpaal, record (confetti) of vergelijking met vorige keer
    const asDone = (s: Session): Session => ({ ...s, status: 'done' })
    const newMilestone =
      set.kind === 'work'
        ? MILESTONES.find((m) => m.ex === entry.exerciseId && !reachedSet([...others, asDone(before)], bwNow).has(m.id) && reachedSet([...others, asDone(after)], bwNow).has(m.id))
        : undefined
    if (newMilestone) {
      setBurst((b) => b + 1)
      showToast(`Mijlpaal gehaald: ${newMilestone.title}!`, 'gold', 3800)
    } else if (set.kind === 'work') {
      if (prIndex(after.entries[ei], others) === si) {
        setBurst((b) => b + 1)
        showToast(`🏆 Nieuw record: ${exerciseName(entry.exerciseId)}!`, 'gold', 3200)
      } else {
        const workIndex = entry.sets.slice(0, si).filter((x) => x.kind === 'work').length
        const fb = setFeedback(after.entries[ei].sets[si], prevWorkSets(entry, others)[workIndex], modeOf(entry.exerciseId, entry.assist))
        if (calMsg) showToast(calMsg, 'info', 3800)
        else if (fb) showToast(fb.text, fb.tone)
      }
    }

    if (set.kind === 'warmup') {
      setFocus(firstUndone(after, ei))
      return
    }
    // Duo: je maatje ziet je set en is dan aan de beurt
    if (duo?.partner) {
      const doneNow = after.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work' && s.done).length, 0)
      const totalNow = after.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work').length, 0)
      duoSendSet(`${exerciseName(entry.exerciseId)} ${fmtSet(after.entries[ei].sets[si], modeOf(entry.exerciseId, entry.assist))}`, doneNow, totalNow)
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
    let next = firstUndone(after, ei)
    // Na A2: terug naar A1 voor de volgende ronde
    if (slot.ss?.endsWith('2') && pi != null) {
      const ps = firstUndoneIn(after.entries[pi])
      if (ps != null) next = { e: pi, s: ps }
    }
    if (next) {
      const restSlot: Slot = slot.rest[0] > 0 ? slot : pi != null ? SLOT_BY_ID[after.entries[pi].slotId] : slot
      const label = slot.ss ? `Superset ${slot.ss[0]}` : exerciseName(entry.exerciseId)
      startTimer(restSlot.rest[0] || 60, `Rust · ${label}`, describe(after, next))
    } else {
      setPage(lastPage)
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
    void clearLive()
    leaveDuo()
  }

  const remove = async () => {
    if (!window.confirm('Deze training volledig verwijderen? Dit kan niet ongedaan gemaakt worden.')) return
    await db.sessions.delete(session.id!)
    void clearLive()
    leaveDuo()
    stopTimer()
    onExit()
  }

  // Extra oefening toevoegen aan deze training (het schema zelf verandert niet)
  const addExercise = (c: AddChoice) => {
    const ex = EXERCISES[c.exerciseId]
    const time = ex?.equip === 'time'
    const big = ['h-press', 'v-press', 'h-pull', 'v-pull', 'squat', 'hinge', 'lunge', 'hip-ext'].includes(PATTERN[c.exerciseId] ?? '')
    const slot: Slot = {
      id: `x${Date.now().toString(36)}`,
      ex: c.exerciseId,
      sets: c.sets,
      reps: c.reps,
      rest: time ? [60, 60] : big ? [120, 150] : [90, 90],
      ...(time ? { unit: 'sec' as const } : { rir: [1, 2] as [number, number] }),
      note: 'Extra toegevoegd',
    }
    registerExtraSlot(slot)
    const newGroup = groups.length
    update((n) => {
      const entry = buildEntry(slot, c.exerciseId, targetFor(slot, n.week), others, settings, n.deload)
      entry.slot = slot
      n.entries.push(entry)
    })
    setAdding(false)
    setPage(newGroup)
    const firstSet = ref.current!.entries[ref.current!.entries.length - 1].sets.findIndex((x) => !x.done)
    setFocus({ e: ref.current!.entries.length - 1, s: Math.max(0, firstSet) })
    showToast(`${exerciseName(c.exerciseId)} toegevoegd`, 'good')
  }

  // Een toegevoegde oefening weer weghalen (zolang er niets afgevinkt is)
  const removeExtra = (ei: number) => {
    if (!window.confirm(`${exerciseName(session.entries[ei].exerciseId)} uit deze training halen?`)) return
    update((n) => {
      n.entries.splice(ei, 1)
    })
    setFocus(null)
    setPage((p) => Math.max(0, Math.min(p, groups.length - 1)))
  }

  const goPage = (p: number) => {
    const np = Math.max(0, Math.min(lastPage, p))
    setPage(np)
    const g = groups[np]
    if (g) {
      for (const ei of g) {
        const s = firstUndoneIn(session.entries[ei])
        if (s != null) {
          setFocus({ e: ei, s })
          return
        }
      }
      setFocus(null)
    }
  }

  const prs = session.entries
    .map((e) => ({ e, i: prIndex(e, others) }))
    .filter((x) => x.i >= 0)
    .map(({ e, i }) => ({ name: exerciseName(e.exerciseId), set: e.sets[i], mode: modeOf(e.exerciseId, e.assist) }))

  const total = session.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work').length, 0)
  const doneN = session.entries.reduce((a, e) => a + e.sets.filter((s) => s.kind === 'work' && s.done).length, 0)
  const pct = total ? Math.round((doneN / total) * 100) : 0

  const renderGroup = (g: number[]) => {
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
        onRemove={session.entries[ei].slot && !session.entries[ei].sets.some((x) => x.done) ? () => removeExtra(ei) : undefined}
        onSwapTo={(exId) => swapEntry(ei, exId)}
        onInfo={() => setInfoFor(session.entries[ei].exerciseId)}
        onPlates={(weight) => {
          const bar = barFor(session.entries[ei].exerciseId, settings.barWeight)
          if (bar != null) setPlates({ weight, bar })
        }}
        canPlates={barFor(session.entries[ei].exerciseId, settings.barWeight) != null}
        nested={g.length > 1}
        bw={bwNow}
        showSetTitle={view === 'lijst' || g.length > 1}
      />
    ))
    if (g.length === 1) return cards
    return (
      <div key={`g${g[0]}`} className="rounded-[1.8rem] border-2 border-info/30 bg-info/5 p-1.5">
        <div className="px-3 pt-2 pb-2 text-sm font-bold text-info">
          Superset {slot0.ss?.[0]}: {slot0.ss?.[0]}1 → {slot0.ss?.[0]}2 zonder pauze, dan rust
        </div>
        <div className="flex flex-col gap-2">{cards}</div>
      </div>
    )
  }

  const addButton = isActive && (
    <button
      type="button"
      onClick={() => setAdding(true)}
      className="flex h-14 w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-acc/40 font-bold text-acc active:bg-acc/5"
    >
      <Plus size={20} /> Oefening toevoegen
    </button>
  )

  const finishBlock = (
    <>
      {addButton}
      <div className="shadow-card rounded-3xl bg-card p-4">
        <label className="mb-2 flex items-center gap-2 text-sm font-bold tracking-wider text-mute uppercase" htmlFor="note">
          <NotebookPen size={16} /> Notities bij deze training
        </label>
        <textarea
          id="note"
          rows={3}
          className="w-full rounded-2xl bg-card2 p-3 text-ink outline-none focus:ring-2 focus:ring-acc"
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
      <Btn variant="ghost" onClick={remove}>
        Training verwijderen
      </Btn>
    </>
  )

  return (
    <div className="pb-48">
      <ScreenHeader
        color={meta.color}
        title={workout.name}
        sub={`${isActive ? '' : fmtDay(session.date) + ' · '}Week ${session.week} · ${phase.name} · ${minutes} min`}
        left={<BackButton onClick={onExit} />}
        right={
          isActive ? (
            <Btn className="min-h-11 bg-white/20 px-3 text-sm font-bold text-white active:bg-white/30" onClick={finish}>
              Afronden
            </Btn>
          ) : (
            <Btn variant="white" onClick={onExit}>
              Klaar
            </Btn>
          )
        }
      />

      {/* Voortgang + weergave */}
      <div className="mx-4 mt-3 flex items-center gap-3">
        {view === 'focus' ? (
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-bold">{page < lastPage ? `Oefening ${page + 1} van ${groups.length}` : 'Afronden'}</div>
            <div className="text-sm text-mute tabular-nums">{pct === 100 ? 'Alle sets gedaan!' : `${doneN} van ${total} sets`}</div>
          </div>
        ) : (
          <div className="flex-1">
            <div className="mb-1 flex justify-between text-sm font-bold text-mute">
              <span>
                {doneN}/{total} sets
              </span>
              <span>{pct === 100 ? 'Alles gedaan!' : `${pct}%`}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-card2">
              <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${pct}%`, background: meta.color }} />
            </div>
          </div>
        )}
        <button
          type="button"
          aria-label={view === 'focus' ? 'Toon alle oefeningen' : 'Eén oefening per scherm'}
          className="flex h-11 items-center gap-1.5 rounded-xl bg-card2 px-3 text-sm font-bold"
          onClick={() => {
            const v = view === 'focus' ? 'lijst' : 'focus'
            setView(v)
            localStorage.setItem('gymlog.view', v)
          }}
        >
          {view === 'focus' ? <List size={18} /> : <Square size={18} />}
          {view === 'focus' ? 'Lijst' : 'Focus'}
        </button>
        {isActive && cloudReady && !duo?.partner && !session.duo && (
          <button type="button" aria-label="Samen trainen" className="flex h-11 w-11 items-center justify-center rounded-xl bg-card2 text-info" onClick={() => setDuoOpen(true)}>
            <Users size={19} />
          </button>
        )}
        {isActive && (
          <button type="button" aria-label="Oefening toevoegen" className="flex h-11 w-11 items-center justify-center rounded-xl bg-card2 text-acc" onClick={() => setAdding(true)}>
            <Plus size={20} />
          </button>
        )}
      </div>

      {/* Samen trainen */}
      {isActive && cloudReady && !duo?.partner && session.duo && (
        <div className="mx-4 mt-3">
          {session.duo && (
            <div className="flex items-center justify-between rounded-2xl bg-info/10 px-3 py-2 text-sm font-bold text-info">
              <span className="flex items-center gap-2">
                <Users size={16} /> Samen met {session.duo.partner}
              </span>
              <button type="button" className="text-info underline" onClick={() => setDuoOpen(true)}>
                Live verbinden
              </button>
            </div>
          )}
        </div>
      )}
      {isActive && <DuoBar onStop={() => leaveDuo()} />}
      <DuoSheet
        open={duoOpen}
        onClose={() => setDuoOpen(false)}
        onOffline={(partner) => {
          update((n) => {
            n.duo = { partner }
          })
          setDuoOpen(false)
          showToast(`Genoteerd: samen met ${partner}`, 'good')
        }}
      />

      {session.deload && <div className="mx-4 mt-3 rounded-2xl bg-info/12 p-3 text-info">Deload-week: minder sets, gewichten 12,5% lager, nog 3–4 reps in de tank.</div>}
      {session.checkin?.light && !session.deload && (
        <div className="mx-4 mt-3 rounded-2xl bg-warn/12 p-3 text-warn">Lichtere dag: 1 set minder per oefening en 1 rep extra in de tank.</div>
      )}
      {!isActive && <div className="mx-4 mt-3 rounded-2xl bg-card2 p-3 text-mute">Afgewerkte training: aanpassen kan nog, alles wordt meteen bewaard.</div>}

      {view === 'focus' ? (
        <div className="p-3">
          {/* Navigatie tussen oefeningen */}
          <div className="mb-3 flex items-center gap-1.5 px-1">
            {groups.map((g, gi) => {
              const allSetsDone = g.every((ei) => session.entries[ei].sets.every((s) => s.done || s.kind !== 'work'))
              return (
                <button
                  key={gi}
                  type="button"
                  aria-label={`Oefening ${gi + 1}`}
                  onClick={() => goPage(gi)}
                  className={cx('h-2.5 flex-1 rounded-full transition-colors', gi === page ? '' : allSetsDone ? 'bg-good/60' : 'bg-line')}
                  style={gi === page ? { background: meta.color } : undefined}
                />
              )
            })}
            <button
              type="button"
              aria-label="Afronden"
              onClick={() => goPage(lastPage)}
              className={cx('h-2.5 w-6 rounded-full', page === lastPage ? 'bg-acc' : 'bg-line')}
            />
          </div>

          <div className="flex flex-col gap-3">{page < lastPage ? renderGroup(groups[page]) : finishBlock}</div>

          {page < lastPage && <NextUp session={session} groups={groups} page={page} onGo={goPage} />}

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Btn className="flex items-center justify-center gap-1" disabled={page === 0} onClick={() => goPage(page - 1)}>
              <ChevronLeft size={20} /> Vorige
            </Btn>
            <Btn className="flex items-center justify-center gap-1" disabled={page === lastPage} onClick={() => goPage(page + 1)}>
              {page === lastPage - 1 ? 'Afronden' : 'Volgende'} <ChevronRight size={20} />
            </Btn>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 p-3">
          {groups.map((g) => renderGroup(g))}
          {finishBlock}
        </div>
      )}

      <SwapSheet
        slot={swapFor != null ? SLOT_BY_ID[session.entries[swapFor].slotId] : null}
        current={swapFor != null ? session.entries[swapFor].exerciseId : ''}
        pains={[...(session.checkin?.pain ?? []), ...(settings.joints ?? [])]}
        settings={settings}
        onClose={() => setSwapFor(null)}
        onPick={(exId, permanent) => {
          const ei = swapFor!
          const entry = session.entries[ei]
          const from = plannedFor(session, entry.slotId) ?? entry.exerciseId
          setSwapFor(null)
          swapEntry(ei, exId)
          if (permanent && from !== exId)
            void saveReplace(settings, from, exId).then((n) =>
              showToast(n ? `Je schema gebruikt voortaan ${exerciseName(exId)}` : 'Deze oefening staat niet in je schema', n ? 'good' : 'info', 3500),
            )
        }}
      />

      {adding && <AddExerciseSheet session={session} settings={settings} onAdd={addExercise} onClose={() => setAdding(false)} />}
      <ExerciseInfo exerciseId={infoFor} settings={settings} onClose={() => setInfoFor(null)} />
      {plates && <PlateSheet weight={plates.weight} defaultBar={plates.bar} onClose={() => setPlates(null)} />}
      <Confetti burst={burst} />

      <Sheet open={summary} title="Training voltooid" onClose={onExit}>
        <Summary session={session} others={others} prs={prs} settings={settings} bw={bwNow} />
        <Btn variant="primary" className="mt-4 h-14 w-full" onClick={onExit}>
          Terug naar start
        </Btn>
      </Sheet>
    </div>
  )
}

/** "Hierna": de volgende oefening en het toestel, plus snel wisselen als dat bezet is. */
function NextUp({ session, groups, page, onGo }: { session: Session; groups: number[][]; page: number; onGo: (p: number) => void }) {
  const [pick, setPick] = useState(false)
  const isOpen = (g: number[]) => g.some((ei) => session.entries[ei].sets.some((s) => !s.done && s.kind === 'work'))
  // Eerstvolgende groep die nog niet af is (na de huidige, anders vooraan)
  const order = [...groups.keys()].filter((gi) => gi !== page)
  const after = order.filter((gi) => gi > page)
  const nextIdx = [...after, ...order.filter((gi) => gi < page)].find((gi) => isOpen(groups[gi]))
  const others = order.filter((gi) => gi !== nextIdx && isOpen(groups[gi]))
  if (nextIdx == null) return null
  const describe = (g: number[]) =>
    g.map((ei) => {
      const e = session.entries[ei]
      const ex = EXERCISES[e.exerciseId]
      return { name: exerciseName(e.exerciseId), station: ex ? STATION_LABEL[ex.equip] : '', sets: e.sets.filter((s) => s.kind === 'work' && !s.done).length }
    })
  return (
    <div className="mt-3 rounded-3xl border-2 border-dashed border-line p-3">
      <div className="mb-1 text-xs font-black tracking-wider text-mute uppercase">Hierna</div>
      <button type="button" onClick={() => onGo(nextIdx)} className="flex w-full items-center gap-3 text-left">
        <div className="min-w-0 flex-1">
          {describe(groups[nextIdx]).map((d) => (
            <div key={d.name}>
              <div className="truncate text-lg font-black">{d.name}</div>
              <div className="text-sm text-mute">
                {d.station} · {d.sets} {d.sets === 1 ? 'set' : 'sets'}
              </div>
            </div>
          ))}
        </div>
        <ChevronRight size={22} className="shrink-0 text-mute" />
      </button>
      {others.length > 0 && (
        <>
          <button type="button" onClick={() => setPick((v) => !v)} className="mt-2 h-10 w-full rounded-xl bg-card2 text-sm font-bold">
            {pick ? 'Verberg' : 'Bezet? Doe eerst iets anders'}
          </button>
          {pick && (
            <div className="mt-2 flex flex-col gap-1.5">
              {others.map((gi) => (
                <button key={gi} type="button" onClick={() => onGo(gi)} className="flex items-center justify-between rounded-xl bg-card2 px-3 py-2 text-left active:bg-line">
                  <span className="min-w-0">
                    {describe(groups[gi]).map((d) => (
                      <span key={d.name} className="block truncate text-sm font-bold">
                        {d.name} <span className="font-normal text-mute">· {d.station}</span>
                      </span>
                    ))}
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-mute" />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

const FEELS: { v: Feel; label: string }[] = [
  { v: 'meer', label: 'Kon meer' },
  { v: 'goed', label: 'Goed' },
  { v: 'teveel', label: 'Te veel' },
]

/** Na de training: per spier kort aangeven hoe het voelde. De app stuurt het aantal sets bij. */
function MuscleFeedback({ session, settings }: { session: Session; settings: Settings }) {
  const muscles = trainedMuscles(session)
  const [feel, setFeel] = useState(session.feel ?? {})
  if (!muscles.length) return null
  const cycle = cycleInfo(settings.cycleAnchor ?? todayISO()).cycle
  const pick = async (m: Muscle, f: Feel) => {
    const prev = feel[m] as Feel | undefined
    const next = { ...feel, [m]: f }
    setFeel(next)
    await db.sessions.update(session.id!, { feel: next })
    const adj = applyFeel(settings.muscleAdj, cycle, m, f, session.id!, prev)
    await setSetting('muscleAdj', adj)
  }
  const cur = (m: Muscle) => (settings.muscleAdj?.cycle === cycle ? (settings.muscleAdj.adj[m] ?? 0) : 0)
  return (
    <div className="mb-3 rounded-2xl bg-card2 p-3">
      <div className="font-black">Hoe voelden je spieren?</div>
      <p className="mb-2 text-sm text-mute">Kon je meer aan, dan krijg je volgende keer een set extra. Te veel? Eén set minder.</p>
      <div className="flex flex-col gap-2">
        {muscles.map((m) => (
          <div key={m} className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-sm font-bold">
              {MUSCLE_LABEL[m]}
              {cur(m) !== 0 && <span className="block text-xs font-semibold text-acc">{cur(m) > 0 ? '+' : ''}{cur(m)} set</span>}
            </span>
            <div className="grid flex-1 grid-cols-3 gap-1">
              {FEELS.map((f) => (
                <button
                  key={f.v}
                  type="button"
                  onClick={() => void pick(m, f.v)}
                  className={cx('h-10 rounded-xl text-xs font-bold', feel[m] === f.v ? 'bg-acc text-acc-ink' : 'bg-card text-ink active:bg-line')}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function relDayShort(iso: string): string {
  const d = Math.round((Date.parse(todayISO()) - Date.parse(iso)) / 86_400_000)
  return d <= 0 ? 'vandaag' : d === 1 ? 'gisteren' : `${d} d geleden`
}

/** Na de training: wisselde je weer dezelfde oefening? Voorstel om je schema aan te passen. */
function SwapHabitCard({ session, others, settings }: { session: Session; others: Session[]; settings: Settings }) {
  const [handled, setHandled] = useState<string[]>([])
  const habits = swapHabits(session, others, settings).filter((h) => !handled.includes(h.from))
  if (!habits.length) return null
  return (
    <div className="mb-3 flex flex-col gap-2">
      {habits.map((h) => (
        <div key={h.from} className="rounded-2xl border-2 border-acc/30 bg-acc/5 p-3">
          <div className="font-black">Liever {exerciseName(h.to)}?</div>
          <p className="text-sm text-mute">
            Je koos al {h.times}× {exerciseName(h.to)} in plaats van {exerciseName(h.from)}. Wil je dat voortaan in je schema?
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <Btn variant="primary" onClick={() => void saveReplace(settings, h.from, h.to).then(() => { setHandled((x) => [...x, h.from]); showToast('Schema aangepast 👍') })}>
              Ja, aanpassen
            </Btn>
            <Btn onClick={() => setHandled((x) => [...x, h.from])}>Nee, dank je</Btn>
          </div>
        </div>
      ))}
    </div>
  )
}

/** Na de training: gym-selfie delen met je groep. */
function SelfieButton({ session }: { session: Session }) {
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  return (
    <>
      <button
        type="button"
        disabled={state !== 'idle'}
        onClick={() => input.current?.click()}
        className="mb-3 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-acc/50 font-bold text-acc disabled:opacity-60"
      >
        {state === 'busy' ? 'Foto uploaden…' : state === 'done' ? '✓ Foto gedeeld met je groep' : '📸 Gym-selfie delen met je groep'}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          setState('busy')
          attachPhotoToSession(session, f).then(
            () => setState('done'),
            (err: Error) => {
              setState('idle')
              showToast(err.message, 'warn', 5000)
            },
          )
        }}
      />
    </>
  )
}

function Summary({ session, others, prs, settings, bw }: { session: Session; others: Session[]; prs: { name: string; set: LoggedSet; mode: Mode }[]; settings: Settings; bw: number }) {
  const doneSession: Session = { ...session, status: 'done' }
  const reachedBefore = reachedSet(others, bw)
  const reachedNow = reachedSet([...others, doneSession], bw)
  const newMilestones = MILESTONES.filter((m) => reachedNow.has(m.id) && !reachedBefore.has(m.id))
  const badgesBefore = earnedBadges(others)
  const newBadges = BADGES.filter((b) => !badgesBefore.has(b.id) && earnedBadges([...others, doneSession]).has(b.id))
  const vol = volumeOf(session)
  const prevSame = others.find((s) => s.workout === session.workout && !s.deload)
  const prevVol = prevSame ? volumeOf(prevSame) : 0
  const diff = prevVol ? Math.round(((vol - prevVol) / prevVol) * 100) : null
  const sets = session.entries.reduce((a, e) => a + workSets(e.sets).length, 0)
  const minutes = Math.round(((session.finishedAt ?? Date.now()) - session.startedAt) / 60_000)
  const name = WORKOUT_BY_ID[session.workout].name
  return (
    <>
      <div className="mb-3 flex items-center gap-3">
        <WorkoutTile id={session.workout} size={56} />
        <div>
          <div className="text-2xl font-black">{name} afgerond</div>
          <div className="text-mute">{fmtDay(session.date)}</div>
        </div>
      </div>
      <SwapHabitCard session={session} others={others} settings={settings} />
      {cloudReady && settings.groupId && settings.shareWorkouts && <SelfieButton session={session} />}
      {settings.askFeedback && !session.deload && <MuscleFeedback session={session} settings={settings} />}
      <div className="mb-3 grid grid-cols-3 gap-2">
        {[
          { v: `${minutes}`, l: 'minuten' },
          { v: `${sets}`, l: 'sets' },
          { v: `${fmtNum(Math.round(vol / 100) / 10)}t`, l: 'volume' },
        ].map((x) => (
          <div key={x.l} className="rounded-2xl bg-card2 p-3 text-center">
            <div className="text-2xl font-black">{x.v}</div>
            <div className="text-xs font-semibold text-mute">{x.l}</div>
          </div>
        ))}
      </div>
      {diff != null && (
        <div className={cx('mb-3 rounded-2xl p-3 font-bold', diff >= 0 ? 'bg-good/12 text-good' : 'bg-card2 text-mute')}>
          {diff === 0 ? `Evenveel volume als je vorige ${name}` : `${diff > 0 ? '+' : ''}${diff}% volume tegenover je vorige ${name}`}
        </div>
      )}
      {(newMilestones.length > 0 || newBadges.length > 0) && (
        <div className="bg-brand mb-3 rounded-2xl p-3 text-white">
          {newMilestones.map((m) => (
            <div key={m.id} className="flex items-center gap-2 font-black">
              <Target size={18} /> Mijlpaal: {m.title}
            </div>
          ))}
          {newBadges.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-3">
              {newBadges.map((b) => (
                <div key={b.id} className="flex items-center gap-2">
                  <BadgeIcon id={b.id} earned size={36} />
                  <span className="text-sm leading-tight font-extrabold">
                    Nieuwe badge
                    <br />
                    {b.title}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {prs.length > 0 && (
        <div className="mb-3 rounded-2xl border border-warn/40 bg-warn/10 p-3">
          <div className="mb-1 flex items-center gap-1.5 font-black text-warn">
            <Trophy size={18} /> Nieuwe records
          </div>
          {prs.map((p) => (
            <div key={p.name} className="text-base">
              {p.name}: {fmtSet(p.set, p.mode)}
            </div>
          ))}
        </div>
      )}
      <div className="mb-2 text-sm font-bold tracking-wider text-mute uppercase">Volgende keer</div>
      <div className="flex flex-col gap-2">
        {session.entries
          .filter((e) => workSets(e.sets).length && SLOT_BY_ID[e.slotId]?.role !== 'backoff')
          .map((e, i) => {
            const adv = adviceFor(e, others, settings, { includeCurrent: session })
            return (
              <div key={i} className="rounded-2xl bg-card2 px-3 py-2">
                <div className="text-sm font-semibold text-mute">{exerciseName(e.exerciseId)}</div>
                <div className={cx('font-bold', adv.kind === 'increase' ? 'text-good' : adv.kind === 'decrease' ? 'text-warn' : 'text-ink')}>
                  {session.deload ? 'deload: geen advies' : adv.text}
                </div>
              </div>
            )
          })}
      </div>
    </>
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
  onRemove,
  onSwapTo,
  onInfo,
  onPlates,
  canPlates,
  nested,
  showSetTitle,
  bw,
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
  onRemove?: () => void
  onSwapTo: (exId: string) => void
  onInfo: () => void
  onPlates: (weight: number) => void
  canPlates: boolean
  nested: boolean
  showSetTitle: boolean
  bw: number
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

  const prev = historyFor(others, entry.exerciseId, entry.slotId, { includeDeload: true }).filter((h) => modeOf(h.entry.exerciseId, h.entry.assist) === mode)[0]
  const prevSets = prev ? workSets(prev.entry.sets) : []
  const allWorkDone = entry.sets.filter((s) => s.kind === 'work').every((s) => s.done) && workSets(entry.sets).length > 0
  const anyWorkDone = entry.sets.some((s) => s.kind === 'work' && s.done)

  const advice = slot.role === 'backoff' ? null : adviceFor(entry, others, settings)
  const nextAdvice = allWorkDone && slot.role !== 'backoff' && !session.deload ? adviceFor(entry, others, settings, { includeCurrent: session }) : null
  const pain = isActive ? painFor(entry, others) : null
  const todayPain = isActive ? (session.checkin?.pain ?? []).filter((p) => stressedBy(entry.exerciseId).includes(p)) : []
  const painSwap = pain || todayPain.length ? (slot.swaps ?? []).find((x) => x !== entry.exerciseId) ?? suggestedSwaps(slot, entry.exerciseId)[0] : undefined
  const pr = prIndex(entry, others)
  const nm = slot.role === 'backoff' ? null : nextMilestone(others, entry.exerciseId, bw)

  let backoffText: string | null = null
  if (slot.role === 'backoff' && slot.topSlot) {
    const top = session.entries.find((e) => e.slotId === slot.topSlot)
    const topSet = top?.sets.find((s) => s.kind === 'work')
    if (topSet?.weight != null && top?.exerciseId === entry.exerciseId) {
      backoffText = `${fmtNum(backoffWeight(topSet.weight, settings.backoffPct, inc))} kg (${fmtNum(settings.backoffPct)}% onder je topset)`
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

  // Doel in gewone taal: "3 × 6–10 · 1–2 in de tank · rust 2 min"
  const goal = [
    `${t.sets} × ${fmtRange(t.repMin, t.repMax)}${t.unit === 'sec' ? ' s' : ''}${t.perSide ? ' per kant' : ''}`,
    entry.volAdj ? `${entry.volAdj > 0 ? '+' : ''}${entry.volAdj} set door je feedback` : null,
    t.rirMin != null ? `${fmtRange(t.rirMin, t.rirMax)} in de tank${t.star ? ' (laatste set mag tot falen)' : ''}` : null,
    slot.rest[0] === 0 ? 'direct door' : `rust ${fmtRest(slot.rest)}`,
  ]
    .filter(Boolean)
    .join(' · ')

  let warmN = 0
  let workN = 0

  return (
    <div className={cx('shadow-card rounded-3xl bg-card p-3', nested && 'rounded-[1.4rem]')}>
      <div className="mb-1 flex items-start gap-2 px-1">
        {slot.ss && <span className="mt-0.5 rounded-lg bg-info/15 px-2 py-0.5 text-base font-black text-info">{slot.ss}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2">
            <h3 className="text-xl leading-tight font-black">{exerciseName(entry.exerciseId)}</h3>
            {slot.role && <span className="rounded-md bg-acc/12 px-1.5 text-xs font-bold text-acc uppercase">{slot.role === 'top' ? 'topset' : 'back-offs'}</span>}
          </div>
          <div className="text-sm text-mute">{goal}</div>
          {nm && (
            <div className="mt-0.5 flex items-center gap-1 text-sm text-mute">
              <Target size={14} className="shrink-0 text-acc" />
              <span className="truncate">
                {nm.m.title}
                {nm.gap ? ` · ${nm.gap}` : ''}
              </span>
            </div>
          )}
          {ghostsFor(entry.exerciseId).map((g) => (
            <div key={g.name} className="mt-0.5 truncate text-sm font-semibold text-info">
              {g.emoji} {g.name}: {g.weight ? `${fmtNum(g.weight)} kg × ${g.reps}` : `${g.reps} ${mode === 'time' ? 's' : 'reps'}`} · {relDayShort(g.date)}
            </div>
          ))}
          {swapped && <div className="text-sm text-warn">Gewisseld (schema: {exerciseName(planned)})</div>}
          {slot.note && <div className="text-sm font-semibold text-warn">{slot.note}</div>}
        </div>
        {ex && (
          <button type="button" onClick={onInfo} aria-label="Uitleg" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card2 text-ink active:bg-line">
            <Info size={22} />
          </button>
        )}
      </div>

      {note && (
        <div className="mx-1 mb-2 flex items-center gap-2 text-sm font-semibold text-info">
          <NotebookPen size={15} /> {note}
        </div>
      )}

      {(pain || todayPain.length > 0) && (
        <div className={cx('mb-2 rounded-2xl px-3 py-2', pain?.streak === 2 || todayPain.length ? 'bg-bad/10 text-bad' : 'bg-warn/10 text-warn')}>
          <div className="flex items-start gap-2 font-semibold">
            <TriangleAlert size={18} className="mt-0.5 shrink-0" />
            <span>
              {todayPain.length > 0 && `Je meldde vandaag ${todayPain.map((p) => PAIN_LABEL[p].toLowerCase()).join(', ')}: ga lichter of wissel. `}
              {pain && `${pain.streak >= 2 ? '2× na elkaar' : 'Vorige keer'} pijn: ${pain.pains.map((p) => PAIN_LABEL[p].toLowerCase()).join(', ')}.`}
            </span>
          </div>
          {painSwap && (
            <button type="button" className="mt-2 flex h-11 w-full items-center gap-2 rounded-xl bg-card px-3 text-left font-semibold text-ink" onClick={() => onSwapTo(painSwap)}>
              <ArrowLeftRight size={18} /> Wissel naar {exerciseName(painSwap)}
            </button>
          )}
        </div>
      )}

      {/* Vorige keer + advies in één kader */}
      {(prev || advice || backoffText || nextAdvice) && (
        <div className="mb-2 rounded-2xl bg-card2 px-3 py-2 text-sm">
          <div>
            <span className="text-mute">Vorige keer{prev ? ` (${fmtDay(prev.session.date)})` : ''}: </span>
            <span className="font-semibold">{prev ? prevSets.map((s) => fmtSet(s, mode).replace(' kg', '').replace(' assist.', '')).join(' · ') : 'nog niet gedaan'}</span>
          </div>
          {isActive && !allWorkDone && (backoffText || advice) && (
            <div className="mt-1 flex items-center gap-2">
              <span className={cx('flex-1 font-bold', advice?.kind === 'decrease' ? 'text-warn' : advice?.kind === 'increase' ? 'text-good' : 'text-ink')}>
                {backoffText ? `Vandaag: ${backoffText}` : session.deload ? 'Deload: gewicht al lager ingevuld' : `Vandaag: ${advice!.text}`}
              </span>
              {!backoffText && !session.deload && advice?.weight != null && (advice.kind === 'increase' || advice.kind === 'decrease') && firstWork?.weight !== advice.weight && (
                <button type="button" className="h-11 shrink-0 rounded-xl bg-acc px-3 text-sm font-bold text-acc-ink" onClick={applyAdvice}>
                  Toepassen
                </button>
              )}
            </div>
          )}
          {nextAdvice && <div className={cx('mt-1 font-bold', nextAdvice.kind === 'decrease' ? 'text-warn' : 'text-good')}>Volgende keer: {nextAdvice.text}</div>}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {entry.sets.map((s, si) => {
          const label = s.kind === 'warmup' ? `W${++warmN}` : s.kind === 'drop' ? 'D' : `${++workN}`
          return (
            <SetRow
              key={si}
              set={s}
              label={label}
              title={showSetTitle ? `${slot.ss ? slot.ss + ' · ' : ''}${exerciseName(entry.exerciseId)}` : ''}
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
                s.kind !== 'work'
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

      {/* Acties als iconen met korte label, zodat niets over twee regels loopt */}
      <div className="mt-2 flex gap-2">
        {[
          { icon: <ArrowLeftRight size={19} />, label: 'Wissel', onClick: onSwap, disabled: false },
          {
            icon: <Flame size={19} />,
            label: 'Opwarmen',
            disabled: hasWarmups || mode !== 'weight' || firstWork?.weight == null,
            onClick: () => {
              update((n) => {
                n.entries[ei].sets.unshift(...warmupSets(firstWork!.weight!, inc))
              })
              setFocus({ e: ei, s: 0 })
            },
          },
          {
            icon: <Minus size={19} />,
            label: 'Set',
            disabled: undoneWork === 0 || workIdx.length <= 1,
            onClick: () => {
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
            },
          },
          {
            icon: <ChevronsDown size={19} />,
            label: 'Drop',
            disabled: mode !== 'weight' || !entry.sets.some((x) => x.kind === 'work' && x.done && x.weight != null),
            onClick: () => {
              // Direct na de laatst afgewerkte set invoegen
              let at = -1
              entry.sets.forEach((x, i) => {
                if ((x.kind === 'work' || x.kind === 'drop') && x.done && x.weight != null) at = i
              })
              const lastDone = entry.sets[at]
              update((n) => {
                n.entries[ei].sets.splice(at + 1, 0, { kind: 'drop', weight: Math.max(inc || 1, floorTo(lastDone.weight! * 0.75, inc || 1)), reps: null, rir: 0, done: false })
              })
              stopTimer()
              setFocus({ e: ei, s: at + 1 })
            },
          },
          {
            icon: <Plus size={19} />,
            label: 'Set',
            disabled: false,
            onClick: () => {
              update((n) => {
                const sets = n.entries[ei].sets
                const last = [...sets].reverse().find((x) => x.kind === 'work')
                sets.push({ kind: 'work', weight: last?.weight ?? null, reps: last?.reps ?? null, rir: null, done: false })
              })
              setFocus({ e: ei, s: entry.sets.length })
            },
          },
        ]
          // Alleen tonen wat nu kan: minder ruis tijdens het trainen
          .filter((a) => !a.disabled)
          .map((a, i) => (
          <button
            key={i}
            type="button"
            onClick={a.onClick}
            className="flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl bg-card2 text-xs font-bold text-ink active:bg-line"
          >
            {a.icon}
            {a.label}
          </button>
        ))}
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

      {onRemove && (
        <button type="button" className="mt-2 w-full rounded-xl py-2 text-sm font-semibold text-mute active:bg-card2" onClick={onRemove}>
          Deze extra oefening weghalen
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
