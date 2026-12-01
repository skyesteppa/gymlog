// Een nieuwe training aanmaken, voorgevuld met wat je vorige keer deed.
import { EXERCISES, modeOf } from '../data/exercises'
import { activeSlots, SLOT_BY_ID, WORKOUT_BY_ID, type Slot, type WorkoutId } from '../data/program'
import { db, type Checkin, type Entry, type LoggedSet, type Pain, type Session, type Target } from '../db'
import { cycleInfo, DELOAD_FACTOR, exerciseForWeek, targetFor } from './cycle'
import { todayISO } from './dates'
import { epley, floorTo, fmtNum } from './format'
import { advise, type Advice, effectiveLoad, type HistoryItem, workSets } from './progression'
import { incrementFor, type Settings } from './settings'

export interface HistRecord {
  session: Session
  entry: Entry
}

/** Alle afgewerkte trainingen, meest recente eerst. */
export async function loadDoneSessions(): Promise<Session[]> {
  const all = await db.sessions.where('status').equals('done').toArray()
  return all.sort((a, b) => b.startedAt - a.startedAt)
}

/**
 * Historiek van een oefening. Eerst uit dezelfde plek in het schema (bv. incline press in Push),
 * anders van dezelfde oefening in een andere training.
 */
export function historyFor(
  sessions: Session[],
  exerciseId: string,
  slotId?: string,
  opts: { includeDeload?: boolean; excludeId?: number } = {},
): HistRecord[] {
  const recs: HistRecord[] = []
  for (const s of sessions) {
    if (s.id === opts.excludeId) continue
    if (s.status !== 'done') continue
    if (!opts.includeDeload && s.deload) continue
    for (const e of s.entries) {
      if (e.exerciseId === exerciseId && workSets(e.sets).length) recs.push({ session: s, entry: e })
    }
  }
  if (slotId) {
    const same = recs.filter((r) => r.entry.slotId === slotId)
    if (same.length) return same
  }
  // Eén record per sessie
  const seen = new Set<number | undefined>()
  return recs.filter((r) => (seen.has(r.session.id) ? false : (seen.add(r.session.id), true)))
}

export function toHistoryItems(recs: HistRecord[]): HistoryItem[] {
  return recs.map((r) => ({ sets: r.entry.sets, target: r.entry.target }))
}

/** Sets voorvullen met gewicht en reps van vorige keer (of het startgewicht). */
export function buildSets(
  target: Target,
  exerciseId: string,
  assist: boolean | undefined,
  hist: HistRecord[],
  settings: Settings,
  deload: boolean,
): LoggedSet[] {
  const mode = modeOf(exerciseId, assist)
  const inc = incrementFor(settings, exerciseId, assist)
  // Alleen vergelijken met sessies in dezelfde modus (assisted vs verzwaard)
  const sameMode = hist.filter((h) => modeOf(h.entry.exerciseId, h.entry.assist) === mode)
  const prev = sameMode[0] ? workSets(sameMode[0].entry.sets) : []
  // Startgewicht van pull-up is assistentie: niet gebruiken als je verzwaard traint
  const start = EXERCISES[exerciseId]?.canAssist && mode !== 'assist' ? undefined : settings.startWeights[exerciseId]
  const out: LoggedSet[] = []
  for (let i = 0; i < target.sets; i++) {
    const p = prev[Math.min(i, prev.length - 1)]
    let weight: number | null = null
    if (mode === 'weight' || mode === 'assist') {
      weight = p?.weight ?? (start != null ? start : null)
      if (weight != null && deload) {
        // Deload: 10–15% lichter. Bij assisted: meer assistentie.
        weight = mode === 'assist' ? weight + (inc || 5) : floorTo(weight * DELOAD_FACTOR, inc)
      }
    }
    // Eerste keer: reps op de onderkant van de range
    const reps = p?.reps ?? target.repMin
    out.push({ kind: 'work', weight, reps, rir: null, done: false })
  }
  return out
}

/** Pull-up: was je vorige keer assisted? Anders de standaard uit Instellingen. */
function assistFor(exerciseId: string, hist: HistRecord[], settings: Settings): boolean | undefined {
  if (!EXERCISES[exerciseId]?.canAssist) return undefined
  const last = hist[0]?.entry
  if (last && last.assist != null) return last.assist
  return settings.pullupAssist
}

export function buildEntry(
  slot: Slot,
  exerciseId: string,
  target: Target,
  sessions: Session[],
  settings: Settings,
  deload: boolean,
  excludeId?: number,
): Entry {
  const hist = historyFor(sessions, exerciseId, slot.id, { excludeId })
  const assist = assistFor(exerciseId, hist, settings)
  return {
    slotId: slot.id,
    exerciseId,
    target,
    assist,
    sets: buildSets(target, exerciseId, assist, hist, settings, deload),
  }
}

/** Lichtere dag: 1 set minder (min. 1) en 1 rep extra in reserve. */
export function lighten(t: Target): Target {
  return {
    ...t,
    sets: Math.max(1, t.sets - 1),
    rirMin: t.rirMin == null ? null : Math.min(4, t.rirMin + 1),
    rirMax: t.rirMax == null ? null : Math.min(4, t.rirMax + 1),
    star: false,
  }
}

export async function createSession(workout: WorkoutId, settings: Settings, checkin?: Checkin): Promise<number> {
  const info = cycleInfo(settings.cycleAnchor ?? todayISO())
  const sessions = await loadDoneSessions()
  const deload = info.phase.key === 'deload'
  const w = WORKOUT_BY_ID[workout]
  const entries = activeSlots(w).map((slot) => {
    let target = targetFor(slot, info.week)
    if (checkin?.light && !deload) target = lighten(target)
    return buildEntry(slot, exerciseForWeek(slot, info.week), target, sessions, settings, deload)
  })
  const session: Session = {
    checkin,
    workout,
    date: todayISO(),
    startedAt: Date.now(),
    status: 'active',
    cycle: info.cycle,
    week: info.week,
    deload,
    note: '',
    entries,
  }
  return (await db.sessions.add(session)) as number
}

/** Advies voor een oefening op basis van eerdere sessies (zonder deloads). */
export function adviceFor(
  entry: Entry,
  sessions: Session[],
  settings: Settings,
  opts: { includeCurrent?: Session } = {},
): Advice {
  const mode = modeOf(entry.exerciseId, entry.assist)
  const inc = incrementFor(settings, entry.exerciseId, entry.assist)
  let hist = historyFor(sessions, entry.exerciseId, entry.slotId, { excludeId: opts.includeCurrent?.id })
  if (opts.includeCurrent && !opts.includeCurrent.deload && workSets(entry.sets).length) {
    hist = [{ session: opts.includeCurrent, entry }, ...hist]
  }
  // Alleen sessies met dezelfde modus (assisted vs verzwaard) vergelijken
  hist = hist.filter((h) => modeOf(h.entry.exerciseId, h.entry.assist) === mode)
  // Komt de historiek uit een andere training (andere rep-range)? Dan het huidige doel gebruiken.
  const items: HistoryItem[] = hist.map((h) => ({
    sets: h.entry.sets,
    target: h.entry.slotId === entry.slotId ? h.entry.target : entry.target,
  }))
  const adv = advise(items, mode, inc, entry.target)
  if (adv.kind === 'first') {
    const w = entry.sets.find((s) => s.kind === 'work')?.weight
    if (w != null && (mode === 'weight' || mode === 'assist')) {
      const t = entry.target
      return { ...adv, text: `Eerste keer: start met ${fmtNum(w)} kg${mode === 'assist' ? ' assistentie' : ''}, mik op ${t.repMin}–${t.repMax} reps` }
    }
  }
  return adv
}

export interface PainInfo {
  pains: Pain[]
  /** Aantal sessies na elkaar met pijn (max 2 bekeken) */
  streak: number
}

/** Had je vorige keer(en) pijn bij deze oefening op deze plek? */
export function painFor(entry: Entry, sessions: Session[]): PainInfo | null {
  const hist = historyFor(sessions, entry.exerciseId, entry.slotId, { includeDeload: true }).slice(0, 2)
  const first = hist[0]?.entry.pain
  if (!first?.length) return null
  const second = hist[1]?.entry.pain
  return { pains: first, streak: second?.length ? 2 : 1 }
}

/** Hoogste geschatte 1RM (of reps/seconden) ooit voor een oefening, vóór deze sessie. */
export function bestEver(sessions: Session[], exerciseId: string, mode: ReturnType<typeof modeOf>): number | null {
  let best: number | null = null
  for (const s of sessions) {
    for (const e of s.entries) {
      if (e.exerciseId !== exerciseId || modeOf(e.exerciseId, e.assist) !== mode) continue
      for (const x of workSets(e.sets)) {
        const v = setValue(x, mode)
        if (v != null && (best == null || v > best)) best = v
      }
    }
  }
  return best
}

/** Waarde van een set voor records: e1RM bij gewicht/assistentie, anders reps of seconden. */
export function setValue(s: LoggedSet, mode: ReturnType<typeof modeOf>): number | null {
  if (!s.reps) return null
  if (mode === 'reps' || mode === 'time') return s.reps
  if (s.weight == null) return null
  return Math.round(epley(effectiveLoad(s.weight, mode), s.reps) * 10) / 10
}

export function slotOf(entry: Entry): Slot {
  return SLOT_BY_ID[entry.slotId]
}

/** Index van de set met een nieuw record (hoogste waarde van vandaag boven het beste ooit), of -1. */
export function prIndex(entry: Entry, before: Session[]): number {
  const mode = modeOf(entry.exerciseId, entry.assist)
  const best = bestEver(before, entry.exerciseId, mode)
  if (best == null) return -1
  let idx = -1
  let top = best
  entry.sets.forEach((s, i) => {
    if (s.kind !== 'work' || !s.done) return
    const v = setValue(s, mode)
    if (v != null && v > top) {
      top = v
      idx = i
    }
  })
  return idx
}
