import { describe, it, expect } from 'vitest'
import type { Session, Target } from '../db'
import { recovery } from './recovery'

const T: Target = { sets: 3, repMin: 8, repMax: 12, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const s = (hoursAgo: number, ex: string, n: number, now: number): Session => ({
  workout: 'legs', date: '2026-12-01', startedAt: now - hoursAgo * 3600e3, finishedAt: now - hoursAgo * 3600e3, status: 'done', cycle: 1, week: 2, deload: false, note: '',
  entries: [{ slotId: ex, exerciseId: ex, target: T, sets: Array.from({ length: n }, () => ({ kind: 'work' as const, weight: 50, reps: 10, rir: 2, done: true })) }],
})

describe('herstel', () => {
  const now = 1_000_000_000_000
  it('benen gisteren zwaar getraind → herstelt nog', () => {
    const r = recovery([s(20, 'leg-press', 4, now)], now)
    expect(r.find((x) => x.muscle === 'quads')!.state).toBe('herstelt')
    expect(r.find((x) => x.muscle === 'borst')!.state).toBe('fris')
  })
  it('na 4 dagen is alles fris', () => {
    const r = recovery([s(100, 'leg-press', 6, now)], now)
    expect(r.every((x) => x.state === 'fris')).toBe(true)
  })
})
