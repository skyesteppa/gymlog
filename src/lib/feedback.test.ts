import { describe, it, expect } from 'vitest'
import type { Entry, Session, Target } from '../db'
import { applyAdj, applyFeel, trainedMuscles } from './feedback'

const T: Target = { sets: 3, repMin: 8, repMax: 12, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const entry = (ex: string, done = 3): Entry => ({
  slotId: ex, exerciseId: ex, target: T,
  sets: Array.from({ length: 3 }, (_, i) => ({ kind: 'work' as const, weight: 20, reps: 10, rir: 2, done: i < done })),
})

describe('spierfeedback', () => {
  it('telt alleen spieren met minstens 2 sets', () => {
    const s = { entries: [entry('bench'), entry('db-lateral', 1)] } as unknown as Session
    expect(trainedMuscles(s)).toEqual(['borst'])
  })
  it('kon meer → +1, max +2, en opnieuw kiezen op dezelfde training telt niet dubbel', () => {
    let a = applyFeel(null, 1, 'borst', 'meer', 10)
    expect(a.adj.borst).toBe(1)
    a = applyFeel(a, 1, 'borst', 'meer', 10, 'meer')
    expect(a.adj.borst).toBe(1)
    a = applyFeel(a, 1, 'borst', 'goed', 10, 'meer')
    expect(a.adj.borst).toBe(0)
    a = applyFeel(a, 1, 'borst', 'meer', 11)
    a = applyFeel(a, 1, 'borst', 'meer', 12)
    a = applyFeel(a, 1, 'borst', 'meer', 13)
    expect(a.adj.borst).toBe(2)
  })
  it('nieuwe cyclus begint op nul', () => {
    const a = applyFeel({ cycle: 1, adj: { borst: 2 } }, 2, 'borst', 'goed', 20)
    expect(a.adj.borst).toBe(0)
  })
  it('extra set gaat naar de laatste oefening van die spier', () => {
    const out = applyAdj([entry('bench', 0), entry('cable-fly', 0)], { cycle: 1, adj: { borst: 1 } }, 1)
    expect(out[0].target.sets).toBe(3)
    expect(out[1].target.sets).toBe(4)
    expect(out[1].sets.filter((s) => s.kind === 'work').length).toBe(4)
    expect(out[1].volAdj).toBe(1)
  })
  it('set minder', () => {
    const out = applyAdj([entry('cable-fly', 0)], { cycle: 1, adj: { borst: -1 } }, 1)
    expect(out[0].sets.length).toBe(2)
  })
  it('andere cyclus → niets aanpassen', () => {
    const out = applyAdj([entry('cable-fly', 0)], { cycle: 1, adj: { borst: 1 } }, 2)
    expect(out[0].target.sets).toBe(3)
  })
})
