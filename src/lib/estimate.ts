// Startgewicht schatten voor een oefening die je nog nooit deed, en bijstellen na je eerste set.
import { EXERCISES, modeOf, PATTERN, type Equip } from '../data/exercises'
import type { Session, Target } from '../db'
import { floorTo } from './format'
import { workSets } from './progression'

/** Hoeveel gewicht je ongeveer verplaatst t.o.v. een stang (dumbbell = per stuk). */
const EQUIP_FACTOR: Partial<Record<Equip, number>> = {
  barbell: 1,
  machine: 0.9,
  legpress: 1.8,
  dumbbell: 0.4,
  cable: 0.8,
}
/** Kabeloefeningen met één handvat (per arm/been): zoals een dumbbell. */
const ONE_HANDLE = new Set(['cable-lateral', 'sa-cable-row', 'cable-rear-delt', 'bayesian-curl', 'glute-kickback', 'cable-hammer'])

function factor(exId: string): number | undefined {
  if (ONE_HANDLE.has(exId)) return 0.4
  const e = EXERCISES[exId]
  return e ? EQUIP_FACTOR[e.equip] : undefined
}

/** Geschat 1RM uit gewicht, reps en reps in reserve. */
export function e1rm(weight: number, reps: number, rir = 0): number {
  return weight * (1 + (reps + rir) / 30)
}

/** Gewicht voor een doel: zoveel reps met zoveel in reserve. */
export function weightFor(oneRm: number, reps: number, rir: number): number {
  return oneRm / (1 + (reps + rir) / 30)
}

export interface Estimate {
  weight: number
  /** Op basis van welke oefening */
  from: string
}

/**
 * Schatting voor een nieuwe oefening op basis van een oefening met dezelfde beweging die je wél deed.
 * Bewust aan de lichte kant (3 reps in reserve, −10%): na je eerste set stelt de app bij.
 */
export function estimateStart(exId: string, target: Target, sessions: Session[], inc: number): Estimate | null {
  const ex = EXERCISES[exId]
  const pat = PATTERN[exId]
  const f = factor(exId)
  if (!ex || !pat || !f || modeOf(exId) !== 'weight') return null
  let best: { one: number; from: string; at: number } | null = null
  for (const s of sessions) {
    if (s.status !== 'done' || s.deload) continue
    for (const e of s.entries) {
      if (e.exerciseId === exId || PATTERN[e.exerciseId] !== pat || modeOf(e.exerciseId, e.assist) !== 'weight') continue
      const fo = factor(e.exerciseId)
      if (!fo) continue
      for (const set of workSets(e.sets)) {
        if (set.weight == null || !set.reps) continue
        const one = (e1rm(set.weight, set.reps, set.rir ?? 2) * f) / fo
        // Meest recente sessie telt; binnen die sessie de beste set
        if (!best || s.startedAt > best.at || (s.startedAt === best.at && one > best.one)) best = { one, from: e.exerciseId, at: s.startedAt }
      }
    }
  }
  if (!best) return null
  const reps = Math.round((target.repMin + target.repMax) / 2)
  const w = floorTo(weightFor(best.one, reps, 3) * 0.9, inc || 1)
  return w > 0 ? { weight: w, from: best.from } : null
}

/**
 * Na je eerste set van een nieuwe oefening: welk gewicht past bij het doel?
 * null als het huidige gewicht al goed zit (binnen één stap).
 */
export function calibrate(weight: number, reps: number, rir: number | null, target: Target, inc: number): number | null {
  if (!weight || !reps) return null
  const one = e1rm(weight, reps, rir ?? (target.rirMin ?? 2))
  const goalReps = Math.round((target.repMin + target.repMax) / 2)
  const goalRir = target.rirMax ?? target.rirMin ?? 2
  const step = inc || 1
  const next = floorTo(weightFor(one, goalReps, goalRir), step)
  if (Math.abs(next - weight) < step * 0.99 || next <= 0) return null
  return next
}
