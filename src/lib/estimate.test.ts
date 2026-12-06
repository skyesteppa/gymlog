import { describe, it, expect } from 'vitest'
import type { Session, Target } from '../db'
import { calibrate, estimateStart } from './estimate'
import { closeSession, isStale } from './session'

const T: Target = { sets: 3, repMin: 8, repMax: 12, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const sess = (ex: string, w: number, reps: number): Session => ({
  id: 1, workout: 'push', date: '2026-12-01', startedAt: 1000, status: 'done', cycle: 1, week: 2, deload: false, note: '',
  entries: [{ slotId: 'x', exerciseId: ex, target: T, sets: [{ kind: 'work', weight: w, reps, rir: 2, done: true }] }],
})

describe('startgewicht schatten', () => {
  it('dumbbell bench uit barbell bench: ongeveer 40% per hand, aan de lichte kant', () => {
    const e = estimateStart('db-bench', T, [sess('bench', 60, 8)], 2)
    expect(e?.from).toBe('bench')
    expect(e!.weight).toBeGreaterThanOrEqual(14)
    expect(e!.weight).toBeLessThanOrEqual(22)
  })
  it('leg press uit squat is zwaarder', () => {
    const e = estimateStart('leg-press', T, [sess('back-squat', 80, 8)], 5)
    expect(e!.weight).toBeGreaterThan(80)
  })
  it('geen gelijkaardige oefening → geen schatting', () => {
    expect(estimateStart('db-lateral', T, [sess('bench', 60, 8)], 1)).toBeNull()
  })
})

describe('bijstellen na de eerste set', () => {
  it('te licht (15 reps, 4 in reserve) → zwaarder', () => {
    expect(calibrate(20, 15, 4, T, 2)!).toBeGreaterThan(20)
  })
  it('te zwaar (5 reps, 0 in reserve) → lichter', () => {
    expect(calibrate(30, 5, 0, T, 2)!).toBeLessThan(30)
  })
  it('goed gekozen → niets veranderen', () => {
    expect(calibrate(20, 10, 2, T, 2)).toBeNull()
  })
})

describe('vergeten training', () => {
  it('na 4 uur stilstand is een open training vergeten', () => {
    const s: Session = { ...sess('bench', 60, 8), status: 'active', startedAt: 0 }
    expect(isStale(s, 5 * 3600_000)).toBe(true)
    expect(isStale(s, 3 * 3600_000)).toBe(false)
  })
  it('exporteert closeSession', () => expect(typeof closeSession).toBe('function'))
})
