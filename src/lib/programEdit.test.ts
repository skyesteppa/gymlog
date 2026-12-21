import { describe, it, expect } from 'vitest'
import { DEFAULT_WORKOUTS } from '../data/program'
import type { Session, Target } from '../db'
import { DEFAULT_SETTINGS } from './settings'
import { replaceExercise, swapHabits } from './programEdit'

const T: Target = { sets: 3, repMin: 8, repMax: 12, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const sess = (id: number, slotId: string, ex: string): Session => ({
  id, workout: 'push', date: '2026-12-0' + id, startedAt: id, status: 'done', cycle: 1, week: 2, deload: false, note: '',
  entries: [{ slotId, exerciseId: ex, target: T, sets: [{ kind: 'work', weight: 20, reps: 10, rir: 2, done: true }] }],
})

describe('schema aanpassen', () => {
  it('vervangt een oefening overal (topset en back-offs) en houdt de oude als wissel', () => {
    const p = structuredClone(DEFAULT_WORKOUTS)
    const n = replaceExercise(p, 'bench', 'db-bench')
    expect(n).toBeGreaterThanOrEqual(2)
    const push = p.find((w) => w.id === 'push')!
    expect(push.slots[0].ex).toBe('db-bench')
    expect(push.slots[1].ex).toBe('db-bench')
    expect(push.slots[0].swaps).toContain('bench')
    expect(push.slots[0].swaps).not.toContain('db-bench')
  })
  it('tijdsoefening krijgt seconden als eenheid', () => {
    const p = structuredClone(DEFAULT_WORKOUTS)
    replaceExercise(p, 'cable-crunch', 'plank')
    const s = p.flatMap((w) => w.slots).find((x) => x.ex === 'plank')!
    expect(s.unit).toBe('sec')
    expect(s.rir).toBeUndefined()
  })
  it('stelt voor na 2× dezelfde wissel', () => {
    const cur = { ...sess(3, 'push-incline', 'smith-incline'), status: 'active' as const }
    const habits = swapHabits(cur, [sess(2, 'push-incline', 'smith-incline')], DEFAULT_SETTINGS)
    expect(habits).toEqual([{ from: 'incline-db', to: 'smith-incline', times: 2 }])
    expect(swapHabits(cur, [], DEFAULT_SETTINGS)).toEqual([])
  })
})
