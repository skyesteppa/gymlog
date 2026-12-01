// Cijfers voor grafieken: beste set en geschatte 1RM per sessie.
import { EXERCISES, modeOf, MUSCLE_ORDER, type Mode, type Muscle } from '../data/exercises'
import type { BodyWeight, LoggedSet, Session } from '../db'
import { mondayOf, parseISO, toISO } from './dates'
import { epley } from './format'
import { DEFAULT_BODYWEIGHT, effectiveLoad, workSets } from './progression'

export interface Point {
  sessionId: number
  date: string
  workout: Session['workout']
  week: number
  deload: boolean
  mode: Mode
  sets: LoggedSet[]
  /** Beste set: zwaarste gewicht (bij assisted: minste assistentie; bij reps/tijd: meeste reps/s) */
  best: number | null
  bestReps: number | null
  /** Geschatte 1RM (Epley), bij assisted op effectieve belasting */
  e1rm: number | null
}

export function bodyweightAt(rows: BodyWeight[], date: string): number {
  let bw = DEFAULT_BODYWEIGHT
  for (const r of rows) if (r.date <= date) bw = r.kg
  return bw
}

/** Punten per sessie voor een oefening (oudste eerst). Optioneel alleen een bepaalde plek in het schema. */
export function exercisePoints(sessions: Session[], exerciseId: string, bw: BodyWeight[], slotId?: string): Point[] {
  const sortedBw = [...bw].sort((a, b) => a.date.localeCompare(b.date))
  const out: Point[] = []
  const sorted = [...sessions].filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt)
  for (const s of sorted) {
    for (const e of s.entries) {
      if (e.exerciseId !== exerciseId) continue
      if (slotId && e.slotId !== slotId) continue
      const ws = workSets(e.sets)
      if (!ws.length) continue
      const mode = modeOf(e.exerciseId, e.assist)
      const body = bodyweightAt(sortedBw, s.date)
      let best: number | null = null
      let bestReps: number | null = null
      let e1rm: number | null = null
      if (mode === 'reps' || mode === 'time') {
        best = Math.max(...ws.map((x) => x.reps ?? 0))
      } else {
        const withW = ws.filter((x) => x.weight != null)
        if (withW.length) {
          const pick =
            mode === 'assist'
              ? withW.reduce((a, b) => (b.weight! < a.weight! || (b.weight === a.weight && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a))
              : withW.reduce((a, b) => (b.weight! > a.weight! || (b.weight === a.weight && (b.reps ?? 0) > (a.reps ?? 0)) ? b : a))
          best = pick.weight
          bestReps = pick.reps
          e1rm = Math.round(Math.max(...withW.map((x) => epley(effectiveLoad(x.weight, mode, body), x.reps ?? 0))) * 10) / 10
        }
      }
      out.push({ sessionId: s.id!, date: s.date, workout: s.workout, week: s.week, deload: s.deload, mode, sets: e.sets, best, bestReps, e1rm })
      break // één punt per sessie
    }
  }
  return out
}

/**
 * Werksets per spiergroep in een periode [from, to] (YYYY-MM-DD).
 * Primaire spier telt als 1 set, secundaire als ½ set.
 */
export function muscleSets(sessions: Session[], from: string, to: string): Record<Muscle, number> {
  const out = Object.fromEntries(MUSCLE_ORDER.map((m) => [m, 0])) as Record<Muscle, number>
  for (const s of sessions) {
    if (s.status !== 'done' || s.date < from || s.date > to) continue
    for (const e of s.entries) {
      const ex = EXERCISES[e.exerciseId]
      if (!ex) continue
      const n = workSets(e.sets).length
      for (const m of ex.primary) out[m] += n
      for (const m of ex.secondary ?? []) out[m] += n / 2
    }
  }
  return out
}

/** Weekgemiddelden (maandag als sleutel). */
export function weeklyAverages(rows: { date: string; value: number }[]): Map<string, number> {
  const sums = new Map<string, { s: number; n: number }>()
  for (const r of rows) {
    const k = toISO(mondayOf(parseISO(r.date)))
    const cur = sums.get(k) ?? { s: 0, n: 0 }
    cur.s += r.value
    cur.n += 1
    sums.set(k, cur)
  }
  const out = new Map<string, number>()
  for (const [k, v] of sums) out.set(k, Math.round((v.s / v.n) * 100) / 100)
  return out
}
