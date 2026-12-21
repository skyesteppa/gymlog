// Stretchroutine op maat: op basis van de spieren die je (gisteren) trainde.
import { EXERCISES, MUSCLE_LABEL, type Muscle } from '../data/exercises'
import { MUSCLE_AREAS, STRETCHES, STRETCH_BY_ID, stretchSeconds, type Area, type Position, type Stretch } from '../data/stretches'
import type { Session } from '../db'
import { addDays, todayISO, toISO } from './dates'
import { workSets } from './progression'

export type MuscleSets = Partial<Record<Muscle, number>>

export interface Routine {
  /** Korte titel, bv. "Na je benendag" */
  title: string
  /** Voor welke spieren */
  focus: string
  ids: string[]
  /** Waarop de routine gebaseerd is (om opnieuw op te bouwen, bv. alleen staand) */
  muscles: MuscleSets
  max: number
}

const POS_ORDER: Record<Position, number> = { staand: 0, knielend: 1, zittend: 2, liggend: 3 }

/** Sets per hoofdspier van een training (hulpspieren tellen half). */
export function musclesOf(s: Session): MuscleSets {
  const out: MuscleSets = {}
  for (const e of s.entries) {
    const ex = EXERCISES[e.exerciseId]
    const n = workSets(e.sets).length
    if (!ex || !n) continue
    for (const m of ex.primary) out[m] = (out[m] ?? 0) + n
    for (const m of ex.secondary ?? []) out[m] = (out[m] ?? 0) + n / 2
  }
  return out
}

/** Bouw een routine van ±max oefeningen die de zwaarst getrainde zones het meest aandacht geeft. */
export function buildRoutine(muscles: MuscleSets, max = 7, standing = false): string[] {
  const weight = new Map<Area, number>()
  for (const [m, n] of Object.entries(muscles) as [Muscle, number][]) {
    MUSCLE_AREAS[m].forEach((a, i) => weight.set(a, (weight.get(a) ?? 0) + n * (i === 0 ? 1 : 0.6)))
  }
  // Rustige afsluiter: liggend of knielend, of bij een staande routine voorover hangen
  const finisher = (picked: Stretch[]) => (standing ? 'toe-touch' : picked.some((s) => s.pos === 'liggend') ? 'knees-chest' : 'childs-pose')
  const picked: Stretch[] = []
  const skip = standing ? ['toe-touch'] : ['childs-pose', 'knees-chest']
  const pool = STRETCHES.filter((s) => !skip.includes(s.id) && (!standing || s.pos === 'staand'))
  while (picked.length < max - 1) {
    let best: Stretch | null = null
    let bestScore = 0
    for (const s of pool) {
      if (picked.includes(s)) continue
      const score = s.areas.reduce((a, ar, i) => a + (weight.get(ar) ?? 0) * (i === 0 ? 1 : 0.5), 0)
      if (score > bestScore) {
        best = s
        bestScore = score
      }
    }
    if (!best || bestScore < 0.5) break
    picked.push(best)
    // Gedekte zones minder zwaar laten wegen, zodat de routine gevarieerd blijft
    best.areas.forEach((a, i) => weight.set(a, (weight.get(a) ?? 0) * (i === 0 ? 0.35 : 0.7)))
  }
  // Eerst bewegend losmaken, dan aanhouden; van staand naar liggend
  picked.sort((a, b) => POS_ORDER[a.pos] - POS_ORDER[b.pos] || Number(!!b.dynamic) - Number(!!a.dynamic))
  return [...picked.map((s) => s.id), finisher(picked)]
}

export const PRESETS: { key: string; title: string; focus: string; muscles: MuscleSets }[] = [
  { key: 'benen', title: 'Benen en heupen', focus: 'Benen, billen en heupen', muscles: { quads: 8, hamstrings: 8, billen: 8, kuiten: 4 } },
  { key: 'boven', title: 'Bovenlichaam', focus: 'Borst, rug, schouders en armen', muscles: { borst: 6, rug: 6, schouders: 6, biceps: 3, triceps: 3 } },
  { key: 'heel', title: 'Hele lichaam', focus: 'Van nek tot kuiten', muscles: { quads: 4, hamstrings: 5, billen: 4, borst: 4, rug: 5, schouders: 3, kuiten: 2 } },
]

export function presetRoutine(key: string, standing = false): Routine {
  const p = PRESETS.find((x) => x.key === key) ?? PRESETS[2]
  const max = key === 'heel' ? 8 : 7
  return { title: p.title, focus: p.focus, ids: buildRoutine(p.muscles, max, standing), muscles: p.muscles, max }
}

export function routineMinutes(ids: string[]): number {
  return Math.max(1, Math.round(ids.reduce((a, id) => a + (STRETCH_BY_ID[id] ? stretchSeconds(STRETCH_BY_ID[id]) + 8 : 0), 0) / 60))
}

/** Grootste spiergroepen in leesbare tekst, bv. "quadriceps, billen en hamstrings". */
export function focusText(m: MuscleSets, n = 3): string {
  const top = (Object.entries(m) as [Muscle, number][])
    .filter(([, v]) => v >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k]) => MUSCLE_LABEL[k].toLowerCase())
  if (!top.length) return 'je hele lichaam'
  return top.length === 1 ? top[0] : `${top.slice(0, -1).join(', ')} en ${top[top.length - 1]}`
}

/**
 * De dag na een training: een routine voor de spieren die je gisteren trainde.
 * null als je gisteren niet trainde of vandaag al stretchte.
 */
export function dayAfterRoutine(done: Session[], stretchedOn: string[], today = todayISO(), standing = false): Routine | null {
  if (stretchedOn.includes(today)) return null
  const yesterday = toISO(addDays(new Date(`${today}T12:00:00`), -1))
  const ys = done.filter((s) => s.status === 'done' && s.date === yesterday)
  if (!ys.length) return null
  const m: MuscleSets = {}
  for (const s of ys) for (const [k, v] of Object.entries(musclesOf(s)) as [Muscle, number][]) m[k] = (m[k] ?? 0) + v
  if (!Object.keys(m).length) return null
  return { title: 'Herstel na gisteren', focus: focusText(m), ids: buildRoutine(m, 7, standing), muscles: m, max: 7 }
}
