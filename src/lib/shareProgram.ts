// Een schema delen met je groep en het schema van een vriend overnemen.
import { EXERCISES, type CustomExercise } from '../data/exercises'
import { activeSlots, KIND_COLOR, type Slot, type Workout, type WorkoutKind } from '../data/program'
import { registerCustom } from '../data/exercises'
import { estimateMinutes } from './generator'
import { setSetting, switchProgram, type Settings } from './settings'

type SharedSlot = Omit<Slot, 'id' | 'topSlot' | 'hidden'> & { top?: number }

export interface SharedProgram {
  v: 1
  workouts: { name: string; kind?: WorkoutKind; color?: string; slots: SharedSlot[] }[]
  /** Eigen oefeningen die in het schema voorkomen */
  custom?: CustomExercise[]
}

/** Je schema verpakken om te delen (zonder verborgen oefeningen of interne id's). */
export function packProgram(program: Workout[], customExercises: CustomExercise[] = []): SharedProgram {
  const used = new Set<string>()
  const workouts = program.map((w) => {
    const slots = activeSlots(w)
    return {
      name: w.name,
      kind: w.kind ?? ((w.id in KIND_COLOR ? w.id : 'full') as WorkoutKind),
      color: w.color ?? KIND_COLOR[(w.kind ?? w.id) as WorkoutKind],
      slots: slots.map((s) => {
        used.add(s.ex)
        if (s.exB) used.add(s.exB)
        const { id: _id, topSlot, hidden: _h, ...rest } = s
        void _id
        void _h
        const top = topSlot ? slots.findIndex((x) => x.id === topSlot) : -1
        return { ...rest, ...(top >= 0 ? { top } : {}) }
      }),
    }
  })
  const custom = customExercises.filter((c) => used.has(c.id))
  return { v: 1, workouts, ...(custom.length ? { custom } : {}) }
}

/** Een gedeeld schema uitpakken met nieuwe, unieke id's. Oefeningen die je app niet kent vallen weg. */
export function unpackProgram(data: SharedProgram, stamp = Date.now().toString(36)): Workout[] {
  const known = (id: string) => !!EXERCISES[id] || !!data.custom?.some((c) => c.id === id)
  return data.workouts
    .map((w, wi) => {
      const ids = w.slots.map((_, si) => `sh${stamp}-${wi}-${si}`)
      const slots: Slot[] = w.slots
        .map((s, si) => {
          const { top, ...rest } = s
          const slot: Slot = { ...rest, id: ids[si] }
          if (top != null && ids[top]) slot.topSlot = ids[top]
          if (slot.exB && !known(slot.exB)) delete slot.exB
          if (slot.swaps) slot.swaps = slot.swaps.filter(known)
          return slot
        })
        .filter((s) => known(s.ex))
      return { id: `sh${stamp}-${wi}`, name: w.name.slice(0, 30), kind: w.kind ?? 'full', color: w.color ?? KIND_COLOR.full, slots }
    })
    .filter((w) => w.slots.length > 0)
}

/** Korte samenvatting, bv. "4 dagen · Upper A, Lower A, … · ±60 min". */
export function describeProgram(data: SharedProgram): string {
  const ws = unpackProgram(data, 'x')
  const mins = ws.length ? Math.round(ws.reduce((a, w) => a + estimateMinutes(w.slots), 0) / ws.length / 5) * 5 : 0
  const names = ws.map((w) => w.name)
  return `${ws.length} ${ws.length === 1 ? 'dag' : 'dagen'} · ${names.slice(0, 3).join(', ')}${names.length > 3 ? ', …' : ''} · ±${mins} min`
}

/** Het gedeelde schema als je eigen schema gebruiken (je vorige schema gaat naar het archief). */
export async function adoptProgram(settings: Settings, data: SharedProgram): Promise<number> {
  const workouts = unpackProgram(data)
  if (!workouts.length) throw new Error('Dit schema bevat geen oefeningen die jouw app kent.')
  // Eigen oefeningen van je vriend mee overnemen
  const mine = new Set(settings.customExercises.map((c) => c.id))
  const extra = (data.custom ?? []).filter((c) => !mine.has(c.id) && workouts.some((w) => w.slots.some((s) => s.ex === c.id || s.exB === c.id)))
  if (extra.length) {
    const list = [...settings.customExercises, ...extra]
    await setSetting('customExercises', list)
    registerCustom(list)
  }
  await switchProgram(settings, workouts)
  return workouts.length
}
