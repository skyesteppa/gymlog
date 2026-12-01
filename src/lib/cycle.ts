// De 8-weekse cyclus: in welke week zit je, en wat betekent dat voor sets, RIR en gewicht.
import type { Slot } from '../data/program'
import type { Target } from '../db'
import { addDays, daysBetween, mondayOf, parseISO, toISO } from './dates'

export type PhaseKey = 'intro' | 'volume' | 'overload' | 'deload'

export interface Phase {
  key: PhaseKey
  name: string
  desc: string
}

export const PHASES: Record<PhaseKey, Phase> = {
  intro: { key: 'intro', name: 'Instap', desc: '1 werkset minder per oefening, RIR 2–3, niet tot falen.' },
  volume: { key: 'volume', name: 'Volledig volume', desc: 'Alle sets. Compounds op RIR 1–2.' },
  overload: { key: 'overload', name: 'Overload', desc: 'Gewicht en reps opbouwen. Isolatie (*) mag op de laatste set naar 0 RIR.' },
  deload: { key: 'deload', name: 'Deload', desc: 'Ongeveer de helft van de sets, 10–15% lichter, RIR 3–4.' },
}

export function phaseOf(week: number): Phase {
  if (week <= 2) return PHASES.intro
  if (week <= 4) return PHASES.volume
  if (week <= 7) return PHASES.overload
  return PHASES.deload
}

export interface CycleInfo {
  cycle: number
  week: number
  variant: 'A' | 'B'
  phase: Phase
}

/** Bereken cyclus en week uit de maandag van week 1 (anchor). Na week 8 begint automatisch een nieuwe cyclus. */
export function cycleInfo(anchorISO: string, now: Date = new Date()): CycleInfo {
  const weeks = Math.floor(daysBetween(parseISO(anchorISO), mondayOf(now)) / 7)
  const safe = Math.max(0, weeks)
  const week = (safe % 8) + 1
  const cycle = Math.floor(safe / 8) + 1
  return { cycle, week, variant: week <= 4 ? 'A' : 'B', phase: phaseOf(week) }
}

/** Zet de cyclus zo dat 'nu' in de gekozen week valt. */
export function anchorForWeek(week: number, now: Date = new Date()): string {
  return toISO(addDays(mondayOf(now), -(week - 1) * 7))
}

/** Deload: 12,5% lichter (tussen 10 en 15%). */
export const DELOAD_FACTOR = 0.875

/** De oefening voor deze slot in deze week (accessoires: variant A of B). */
export function exerciseForWeek(slot: Slot, week: number): string {
  if (slot.exB && week >= 5) return slot.exB
  return slot.ex
}

/** Het doel voor een slot in een bepaalde cyclusweek. */
export function targetFor(slot: Slot, week: number): Target {
  const phase = phaseOf(week)
  let sets = slot.sets
  let rirMin: number | null = slot.rir?.[0] ?? null
  let rirMax: number | null = slot.rir?.[1] ?? null
  let star = false

  if (phase.key === 'intro') {
    if (sets > 1) sets -= 1
    if (rirMin != null) {
      rirMin = Math.max(rirMin, 2)
      rirMax = Math.max(rirMax ?? 3, 3)
    }
  } else if (phase.key === 'overload') {
    star = !!slot.star
  } else if (phase.key === 'deload') {
    sets = Math.max(1, Math.ceil(sets / 2))
    if (rirMin != null) {
      rirMin = 3
      rirMax = 4
    }
  }

  return {
    sets,
    repMin: slot.reps[0],
    repMax: slot.reps[1],
    rirMin,
    rirMax,
    star,
    unit: slot.unit ?? 'reps',
    perSide: !!slot.perSide,
  }
}
