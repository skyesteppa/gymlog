// "Doe deze training": de training van een vriend overnemen als eenmalige training.
import { EXERCISES } from '../data/exercises'
import { KIND_COLOR, setProgram, type Slot, type Workout, type WorkoutKind } from '../data/program'
import type { Activity } from './cloud'
import { workoutLabel } from './cloud'
import { setSetting, type Settings } from './settings'

/** Maak een training uit een gedeelde training (alleen oefeningen die jouw app kent). */
export function workoutFromActivity(a: Activity, who: string): Workout | null {
  const p = a.payload
  const slots: Slot[] = (p.ex ?? [])
    .filter(([id]) => EXERCISES[id])
    .map(([ex, sets, min, max], i) => {
      const time = EXERCISES[ex].equip === 'time'
      return {
        id: `f${a.id}-${i}`,
        ex,
        sets: Math.max(1, Math.min(6, sets)),
        reps: [min, max] as [number, number],
        rest: (i < 2 ? [150, 150] : [90, 90]) as [number, number],
        ...(time ? { unit: 'sec' as const } : { rir: [1, 2] as [number, number] }),
      }
    })
  if (!slots.length) return null
  const kind = (p.kind && p.kind in KIND_COLOR ? p.kind : 'full') as WorkoutKind
  return { id: `f-${a.id}`, name: `${workoutLabel(p)} van ${who}`.slice(0, 40), kind, color: p.color ?? KIND_COLOR[kind], slots }
}

/** Bewaar de training (in het archief, zodat je historiek leesbaar blijft) en geef de id terug. */
export async function addFriendWorkout(a: Activity, who: string, settings: Settings): Promise<string | null> {
  const w = workoutFromActivity(a, who)
  if (!w) return null
  const archive = [...settings.programArchive.filter((x) => x.id !== w.id), w]
  await setSetting('programArchive', archive)
  setProgram(settings.program, archive)
  return w.id
}
