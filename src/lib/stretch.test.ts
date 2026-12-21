import { describe, it, expect } from 'vitest'
import { STRETCHES, STRETCH_BY_ID } from '../data/stretches'
import type { Session, Target } from '../db'
import { buildRoutine, dayAfterRoutine, presetRoutine, routineMinutes } from './stretch'

const FILES = new Set(Object.keys(import.meta.glob('../../public/ex/*.webp')).map((p) => p.split('/').pop()))
const T: Target = { sets: 3, repMin: 8, repMax: 12, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const sess = (date: string, exs: string[]): Session => ({
  workout: 'legs', date, startedAt: 1, finishedAt: 2, status: 'done', cycle: 1, week: 2, deload: false, note: '',
  entries: exs.map((ex) => ({ slotId: ex, exerciseId: ex, target: T, sets: [1, 2, 3].map(() => ({ kind: 'work' as const, weight: 50, reps: 10, rir: 2, done: true })) })),
})

describe('stretchen', () => {
  it('elke stretch heeft beide afbeeldingen en uitleg', () => {
    for (const s of STRETCHES) {
      expect(FILES.has(`${s.img}-0.webp`) && FILES.has(`${s.img}-1.webp`), s.id).toBe(true)
      expect(s.how.length).toBeGreaterThanOrEqual(2)
      expect(s.why.length).toBeGreaterThan(20)
    }
  })
  it('na benen: stretches voor benen, rustige afsluiter, 5–10 min', () => {
    const ids = buildRoutine({ quads: 9, hamstrings: 6, billen: 6, kuiten: 3 })
    const areas = new Set(ids.flatMap((id) => STRETCH_BY_ID[id].areas))
    for (const a of ['quads', 'hamstrings', 'billen']) expect(areas.has(a as never), a).toBe(true)
    expect(ids.some((id) => STRETCH_BY_ID[id].areas.includes('borst'))).toBe(false)
    expect(['knees-chest', 'childs-pose']).toContain(ids[ids.length - 1])
    expect(new Set(ids).size).toBe(ids.length)
    const min = routineMinutes(ids)
    expect(min).toBeGreaterThanOrEqual(5)
    expect(min).toBeLessThanOrEqual(10)
  })
  it('na push: borst en triceps', () => {
    const ids = buildRoutine({ borst: 8, schouders: 5, triceps: 5 })
    expect(ids).toContain('chest-opener')
    expect(ids).toContain('overhead-triceps')
  })
  it('alleen de dag na een training, en niet als je vandaag al stretchte', () => {
    const s = [sess('2026-12-20', ['leg-press', 'seated-leg-curl'])]
    expect(dayAfterRoutine(s, [], '2026-12-21')?.focus).toContain('quadriceps')
    expect(dayAfterRoutine(s, ['2026-12-21'], '2026-12-21')).toBeNull()
    expect(dayAfterRoutine(s, [], '2026-12-23')).toBeNull()
  })
  it('vaste routines', () => {
    for (const k of ['benen', 'boven', 'heel']) expect(presetRoutine(k).ids.length).toBeGreaterThanOrEqual(5)
  })
})

describe('alleen staand', () => {
  it('benen: alleen staande stretches, eerst bewegend, afsluiten met voorover hangen', () => {
    const ids = buildRoutine({ quads: 9, hamstrings: 6, billen: 6, kuiten: 3 }, 7, true)
    expect(ids.every((id) => STRETCH_BY_ID[id].pos === 'staand')).toBe(true)
    expect(ids[ids.length - 1]).toBe('toe-touch')
    const areas = new Set(ids.flatMap((id) => STRETCH_BY_ID[id].areas))
    for (const a of ['quads', 'hamstrings', 'billen', 'kuiten']) expect(areas.has(a as never), a).toBe(true)
    const firstStatic = ids.findIndex((id) => !STRETCH_BY_ID[id].dynamic)
    expect(ids.slice(firstStatic).some((id) => STRETCH_BY_ID[id].dynamic)).toBe(false)
    expect(routineMinutes(ids)).toBeLessThanOrEqual(10)
  })
  it('bovenlijf staand werkt ook', () => {
    const ids = buildRoutine({ borst: 8, rug: 6, schouders: 5 }, 7, true)
    expect(ids.length).toBeGreaterThanOrEqual(5)
    expect(ids.every((id) => STRETCH_BY_ID[id].pos === 'staand')).toBe(true)
  })
})
