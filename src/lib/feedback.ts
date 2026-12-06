// Feedback per spiergroep na een training (zoals RP/Alpha Progression): de app past het aantal sets aan.
// "Kon meer" → volgende keer een set extra (max +2), "Te veel" → een set minder (min −1).
// Elke nieuwe cyclus van 8 weken begint weer op nul.
import { EXERCISES, type Muscle } from '../data/exercises'
import type { Entry, Session } from '../db'
import { workSets } from './progression'

export type Feel = 'meer' | 'goed' | 'teveel'

export interface MuscleAdj {
  /** Cyclusnummer waarvoor deze aanpassingen gelden */
  cycle: number
  adj: Partial<Record<Muscle, number>>
  /** Laatste training waarvoor feedback gegeven is, per spier (geen dubbele telling) */
  lastSession?: Partial<Record<Muscle, number>>
}

export const ADJ_MIN = -1
export const ADJ_MAX = 2

/** Spieren die deze training echt getraind werden (≥ 2 afgewerkte sets als hoofdspier). */
export function trainedMuscles(s: Session): Muscle[] {
  const count = new Map<Muscle, number>()
  for (const e of s.entries) {
    const m = EXERCISES[e.exerciseId]?.primary[0]
    if (m) count.set(m, (count.get(m) ?? 0) + workSets(e.sets).length)
  }
  return [...count.entries()].filter(([, n]) => n >= 2).map(([m]) => m)
}

/** Feedback verwerken. Dezelfde training opnieuw beoordelen vervangt de vorige keuze. */
export function applyFeel(cur: MuscleAdj | null | undefined, cycle: number, muscle: Muscle, feel: Feel, sessionId: number, prevFeel?: Feel): MuscleAdj {
  const base: MuscleAdj = cur && cur.cycle === cycle ? { ...cur, adj: { ...cur.adj }, lastSession: { ...(cur.lastSession ?? {}) } } : { cycle, adj: {}, lastSession: {} }
  const delta = (f?: Feel) => (f === 'meer' ? 1 : f === 'teveel' ? -1 : 0)
  let v = base.adj[muscle] ?? 0
  // Al feedback gegeven op deze training? Eerst die terugdraaien.
  if (base.lastSession![muscle] === sessionId) v -= delta(prevFeel)
  v = Math.max(ADJ_MIN, Math.min(ADJ_MAX, v + delta(feel)))
  base.adj[muscle] = v
  base.lastSession![muscle] = sessionId
  return base
}

/**
 * Aanpassing toepassen op een nieuwe training: per spier de laatste oefening (meestal een
 * hulpoefening) krijgt de extra of minder sets, zodat zware basisoefeningen stabiel blijven.
 */
export function applyAdj(entries: Entry[], adj: MuscleAdj | null | undefined, cycle: number): Entry[] {
  if (!adj || adj.cycle !== cycle) return entries
  const out = entries.map((e) => ({ ...e }))
  for (const [m, n] of Object.entries(adj.adj) as [Muscle, number][]) {
    if (!n) continue
    const idx = out.map((e, i) => (EXERCISES[e.exerciseId]?.primary[0] === m && e.target.unit === 'reps' ? i : -1)).filter((i) => i >= 0).pop()
    if (idx == null) continue
    const e = out[idx]
    const sets = Math.max(1, Math.min(6, e.target.sets + n))
    const diff = sets - e.target.sets
    if (!diff) continue
    const work = e.sets.filter((s) => s.kind === 'work')
    const tmpl = work[work.length - 1]
    let newSets = [...e.sets]
    if (diff > 0 && tmpl) for (let i = 0; i < diff; i++) newSets.push({ ...tmpl, done: false, doneAt: undefined })
    if (diff < 0) {
      let remove = -diff
      newSets = newSets.reverse().filter((s) => (s.kind === 'work' && remove > 0 ? (remove--, false) : true)).reverse()
    }
    out[idx] = { ...e, target: { ...e.target, sets }, sets: newSets, volAdj: diff }
  }
  return out
}
