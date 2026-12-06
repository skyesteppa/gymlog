// Herstel per spiergroep: hoe recent en hoe zwaar je een spier trainde (zoals de herstelkaart van Fitbod).
import { EXERCISES, MUSCLE_ORDER, type Muscle } from '../data/exercises'
import type { Session } from '../db'
import { workSets } from './progression'

/** Ongeveer hoeveel uur een spier nodig heeft na een stevige training. */
const REC_HOURS: Record<Muscle, number> = {
  quads: 72,
  hamstrings: 72,
  billen: 72,
  rug: 60,
  borst: 60,
  schouders: 48,
  biceps: 48,
  triceps: 48,
  kuiten: 48,
  buik: 36,
}

export type RecState = 'fris' | 'bijna' | 'herstelt'

export interface Recovery {
  muscle: Muscle
  state: RecState
  /** Uren tot (ongeveer) fris */
  hoursLeft: number
}

export function recovery(sessions: Session[], now = Date.now()): Recovery[] {
  const load = new Map<Muscle, number>()
  const until = new Map<Muscle, number>()
  for (const s of sessions) {
    if (s.status !== 'done') continue
    const at = s.finishedAt ?? s.startedAt
    const h = (now - at) / 3600_000
    if (h < 0 || h > 96) continue
    for (const e of s.entries) {
      const ex = EXERCISES[e.exerciseId]
      if (!ex) continue
      const n = workSets(e.sets).length
      if (!n) continue
      const add = (m: Muscle, w: number) => {
        const rec = REC_HOURS[m]
        const left = rec - h
        if (left <= 0) return
        load.set(m, (load.get(m) ?? 0) + n * w * (left / rec))
        until.set(m, Math.max(until.get(m) ?? 0, left))
      }
      for (const m of ex.primary) add(m, 1)
      for (const m of ex.secondary ?? []) add(m, 0.5)
    }
  }
  return MUSCLE_ORDER.map((m) => {
    const l = load.get(m) ?? 0
    const state: RecState = l >= 2.5 ? 'herstelt' : l >= 1 ? 'bijna' : 'fris'
    return { muscle: m, state, hoursLeft: state === 'fris' ? 0 : Math.round(until.get(m) ?? 0) }
  })
}
