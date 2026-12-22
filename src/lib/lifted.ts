// Samen tillen: hoeveel kilo jullie samen verplaatsten, vergeleken met dingen die je kent.
import { modeOf } from '../data/exercises'
import type { Session } from '../db'
import { workSets } from './progression'

/** Kilo's van een training: gewicht × herhalingen van alle werksets met gewicht (dumbbells: per stuk). */
export function sessionKg(s: Session): number {
  let v = 0
  for (const e of s.entries) {
    if (modeOf(e.exerciseId, e.assist) !== 'weight') continue
    for (const x of workSets(e.sets)) v += (x.weight ?? 0) * (x.reps ?? 0)
  }
  return Math.round(v)
}

export function totalKg(sessions: Session[]): number {
  return sessions.filter((s) => s.status === 'done').reduce((a, s) => a + sessionKg(s), 0)
}

export interface Thing {
  kg: number
  emoji: string
  name: string
  /** meervoud, voor "Dat zijn 12 olifanten" */
  plural: string
}

/** Ladder van mijlpalen (ongeveer gewicht). */
export const THINGS: Thing[] = [
  { kg: 1_500, emoji: '🚗', name: 'een auto', plural: 'auto’s' },
  { kg: 6_000, emoji: '🐘', name: 'een olifant', plural: 'olifanten' },
  { kg: 8_000, emoji: '🦖', name: 'een T-rex', plural: 'T-rexen' },
  { kg: 12_000, emoji: '🚌', name: 'een bus', plural: 'bussen' },
  { kg: 40_000, emoji: '🚛', name: 'een volle vrachtwagen', plural: 'vrachtwagens' },
  { kg: 60_000, emoji: '🚂', name: 'een locomotief', plural: 'locomotieven' },
  { kg: 150_000, emoji: '🐋', name: 'een blauwe vinvis', plural: 'blauwe vinvissen' },
  { kg: 400_000, emoji: '✈️', name: 'een Boeing 747', plural: 'Boeings' },
  { kg: 2_000_000, emoji: '🚀', name: 'een spaceshuttle', plural: 'spaceshuttles' },
  { kg: 7_300_000, emoji: '🗼', name: 'de Eiffeltoren', plural: 'Eiffeltorens' },
  { kg: 100_000_000, emoji: '🚢', name: 'een cruiseschip', plural: 'cruiseschepen' },
]

/** Hoogste gehaalde mijlpaal (index in THINGS) of -1. */
export function reachedIndex(kg: number): number {
  let i = -1
  THINGS.forEach((t, k) => {
    if (kg >= t.kg) i = k
  })
  return i
}

export function nextThing(kg: number): Thing | null {
  return THINGS.find((t) => t.kg > kg) ?? null
}

/** Mooie vergelijking: "Dat zijn 12 olifanten 🐘" (het grootste ding dat er minstens 1× in past). */
export function compareText(kg: number): string | null {
  const i = reachedIndex(kg)
  if (i < 0) return null
  const t = THINGS[i]
  const n = kg / t.kg
  if (n < 2) return `Zo zwaar als ${t.name} ${t.emoji}`
  return `Dat zijn ${n >= 10 ? Math.round(n) : n.toFixed(1).replace('.', ',')} ${t.plural} ${t.emoji}`
}

/** 12345 → "12,3 ton", 850 → "850 kg" */
export function fmtKg(kg: number): string {
  if (kg < 1000) return `${Math.round(kg)} kg`
  const t = kg / 1000
  return `${t >= 100 ? Math.round(t).toLocaleString('nl-BE') : t.toFixed(1).replace('.', ',')} ton`
}
