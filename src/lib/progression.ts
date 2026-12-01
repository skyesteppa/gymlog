// Advies voor volgende keer (dubbele progressie).
import type { Mode } from '../data/exercises'
import type { LoggedSet, Target } from '../db'
import { epley, floorTo, fmtNum } from './format'

export interface HistoryItem {
  sets: LoggedSet[]
  target: Target
}

export type AdviceKind = 'first' | 'increase' | 'hold' | 'decrease' | 'top'

export interface Advice {
  kind: AdviceKind
  /** Voorgesteld gewicht (of assistentie) in kg, als dat van toepassing is */
  weight: number | null
  text: string
}

export const DEFAULT_BODYWEIGHT = 79

export function workSets(sets: LoggedSet[]): LoggedSet[] {
  return sets.filter((s) => s.kind === 'work' && s.done && s.reps != null && s.reps > 0)
}

/** Effectieve belasting: bij assisted = lichaamsgewicht − assistentie. */
export function effectiveLoad(weight: number | null, mode: Mode, bw = DEFAULT_BODYWEIGHT): number {
  const w = weight ?? 0
  if (mode === 'assist') return Math.max(0, bw - w)
  return w
}

/** Prestatiecijfer van een sessie om vooruit/achteruit te vergelijken. */
export function score(sets: LoggedSet[], mode: Mode, bw = DEFAULT_BODYWEIGHT): number | null {
  const ws = workSets(sets)
  if (!ws.length) return null
  if (mode === 'reps' || mode === 'time') return ws.reduce((a, s) => a + (s.reps ?? 0), 0)
  return Math.max(...ws.map((s) => epley(effectiveLoad(s.weight, mode, bw), s.reps ?? 0)))
}

const unitWord = (t: Target) => (t.unit === 'sec' ? 's' : 'reps')

/**
 * history: vorige sessies van deze oefening, meest recente eerst, zonder deloads.
 * inc: stapgrootte in kg.
 */
export function advise(history: HistoryItem[], mode: Mode, inc: number, current?: Target, bw = DEFAULT_BODYWEIGHT): Advice {
  const last = history[0]
  const ws = last ? workSets(last.sets) : []
  if (!last || !ws.length) {
    const t = current ?? last?.target
    if (!t) return { kind: 'first', weight: null, text: 'Eerste keer: noteer wat je doet.' }
    const rir = t.rirMin != null ? ` op RIR ${t.rirMin === t.rirMax ? t.rirMin : `${t.rirMin}–${t.rirMax}`}` : ''
    const what = mode === 'weight' ? 'kies een gewicht voor ' : mode === 'assist' ? 'kies een assistentie voor ' : 'mik op '
    return { kind: 'first', weight: null, text: `Eerste keer: ${what}${t.repMin}–${t.repMax} ${unitWord(t)}${rir}` }
  }

  const t = last.target
  const W = ws[0].weight
  const hasWeight = (mode === 'weight' || mode === 'assist') && W != null

  // 1. Twee sessies na elkaar achteruit → 5–10% lichter (7,5%)
  if (hasWeight && history.length >= 3) {
    const [a, b, c] = history.slice(0, 3).map((h) => score(h.sets, mode, bw))
    if (a != null && b != null && c != null && a < b * 0.995 && b < c * 0.995) {
      if (mode === 'assist') {
        const next = W! + (inc || 5)
        return { kind: 'decrease', weight: next, text: `Twee keer achteruit: assistentie +${fmtNum(inc || 5)} kg → ${fmtNum(next)} kg` }
      }
      const next = Math.max(0, floorTo(W! * 0.925, inc))
      return { kind: 'decrease', weight: next, text: `Twee keer achteruit: ga ±7,5% lichter → ${fmtNum(next)} kg` }
    }
  }

  // 2. Bovenkant van de rep-range gehaald op alle werksets, met doel-RIR of beter?
  const rirOk = (s: LoggedSet, i: number) =>
    s.rir == null || t.rirMin == null || s.rir >= t.rirMin || (t.star && i === ws.length - 1)
  const hitTop = ws.length >= t.sets && ws.every((s, i) => (s.reps ?? 0) >= t.repMax && rirOk(s, i))

  if (hitTop) {
    if (mode === 'weight' && W != null) {
      const next = Math.round((W + inc) * 100) / 100
      return { kind: 'increase', weight: next, text: `${fmtNum(next)} kg` }
    }
    if (mode === 'assist' && W != null) {
      const next = Math.max(0, W - (inc || 5))
      if (next === 0) return { kind: 'increase', weight: 0, text: 'probeer zonder assistentie' }
      return { kind: 'increase', weight: next, text: `assistentie −${fmtNum(inc || 5)} kg → ${fmtNum(next)} kg` }
    }
    if (mode === 'time') return { kind: 'top', weight: null, text: `mik op ${t.repMax + 5} s` }
    return { kind: 'top', weight: null, text: 'bovenkant gehaald: maak het zwaarder (extra gewicht of moeilijkere variant)' }
  }

  // 3. Anders: zelfde gewicht, meer reps
  const minReps = Math.min(...ws.map((s) => s.reps ?? 0))
  const n = Math.min(t.repMax, minReps + 1)
  if (mode === 'weight' && W != null) return { kind: 'hold', weight: W, text: `blijf op ${fmtNum(W)} kg, mik op ${n} reps` }
  if (mode === 'assist' && W != null) return { kind: 'hold', weight: W, text: `blijf op ${fmtNum(W)} kg assistentie, mik op ${n} reps` }
  return { kind: 'hold', weight: null, text: `mik op ${n} ${unitWord(t)}` }
}

/** Back-off gewicht: X% lichter dan de topset, afgerond op de stapgrootte. */
export function backoffWeight(top: number, pct: number, inc: number): number {
  const step = inc || 2.5
  return Math.max(0, Math.round(Math.round((top * (1 - pct / 100)) / step) * step * 100) / 100)
}

/** Opwarmsets: 50%, 70%, 85% van het werkgewicht. */
export function warmupSets(work: number, inc: number): LoggedSet[] {
  const step = inc || 2.5
  const plan: [number, number][] = [
    [0.5, 8],
    [0.7, 5],
    [0.85, 3],
  ]
  return plan.map(([p, reps]) => ({
    kind: 'warmup' as const,
    weight: Math.max(0, Math.round(Math.round((work * p) / step) * step * 100) / 100),
    reps,
    rir: null,
    done: false,
  }))
}
