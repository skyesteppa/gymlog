// Je schema aanpassen vanuit een training: een oefening voortaan door een andere vervangen.
import { EXERCISES } from '../data/exercises'
import { DEFAULT_WORKOUTS, SLOT_BY_ID, type Workout } from '../data/program'
import type { Session } from '../db'
import { exerciseForWeek } from './cycle'
import { setSetting, type Settings } from './settings'

/** Je huidige schema als bewerkbare kopie. */
export function editableProgram(settings: Settings): Workout[] {
  return structuredClone(settings.program ?? DEFAULT_WORKOUTS)
}

/**
 * Vervang een oefening overal in het schema (ook variant B). De oude oefening blijft als wissel-optie bewaard,
 * zodat je ze nog snel kan kiezen. Geeft het aantal aangepaste plekken terug.
 */
export function replaceExercise(program: Workout[], from: string, to: string): number {
  let n = 0
  const isTime = (id: string) => EXERCISES[id]?.equip === 'time'
  for (const w of program)
    for (const s of w.slots) {
      if (s.hidden) continue
      let hit = false
      if (s.ex === from) {
        s.ex = to
        hit = true
      }
      if (s.exB === from) {
        s.exB = to === s.ex ? undefined : to
        hit = true
      }
      if (!hit) continue
      n++
      // Tijdsoefening ↔ herhalingen: eenheid en doel mee aanpassen
      if (isTime(to) && s.unit !== 'sec') {
        s.unit = 'sec'
        s.reps = [30, 45]
        delete s.rir
      } else if (!isTime(to) && s.unit === 'sec') {
        delete s.unit
        s.reps = [8, 12]
        s.rir = [1, 2]
      }
      s.swaps = [...new Set([from, ...(s.swaps ?? [])])].filter((x) => x !== s.ex && x !== s.exB).slice(0, 4)
    }
  return n
}

export async function saveReplace(settings: Settings, from: string, to: string): Promise<number> {
  const p = editableProgram(settings)
  const n = replaceExercise(p, from, to)
  if (n) await setSetting('program', p)
  return n
}

/** Staat deze oefening (nog) in je schema? */
export function inProgram(settings: Settings, exId: string): boolean {
  return (settings.program ?? DEFAULT_WORKOUTS).some((w) => w.slots.some((s) => !s.hidden && (s.ex === exId || s.exB === exId)))
}

/** Welke oefening stond er in het schema voor deze plek in deze training? */
export function plannedFor(session: Session, slotId: string): string | null {
  const slot = SLOT_BY_ID[slotId]
  if (!slot || slotId.startsWith('x')) return null
  return exerciseForWeek(slot, session.week)
}

export interface SwapHabit {
  from: string
  to: string
  times: number
}

/**
 * Wissel je telkens dezelfde oefening? Dan stelt de app voor om ze definitief in je schema te zetten.
 * Telt de laatste 10 trainingen (inclusief de huidige).
 */
export function swapHabits(current: Session, done: Session[], settings: Settings, min = 2): SwapHabit[] {
  const recent = [current, ...done.filter((s) => s.id !== current.id && s.status === 'done').slice(0, 9)]
  const count = new Map<string, number>()
  for (const s of recent)
    for (const e of s.entries) {
      const planned = plannedFor(s, e.slotId)
      if (!planned || planned === e.exerciseId || !e.sets.some((x) => x.done)) continue
      const key = `${planned}>${e.exerciseId}`
      count.set(key, (count.get(key) ?? 0) + 1)
    }
  const out: SwapHabit[] = []
  for (const e of current.entries) {
    const planned = plannedFor(current, e.slotId)
    if (!planned || planned === e.exerciseId) continue
    const times = count.get(`${planned}>${e.exerciseId}`) ?? 0
    if (times >= min && inProgram(settings, planned) && !out.some((o) => o.from === planned)) out.push({ from: planned, to: e.exerciseId, times })
  }
  return out
}
