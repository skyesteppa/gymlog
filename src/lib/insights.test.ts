import { describe, expect, it } from 'vitest'
import { platesFor } from '../components/PlateSheet'
import { DEFAULT_WORKOUTS, SLOT_BY_ID, setProgram, WORKOUT_BY_ID } from '../data/program'
import type { BodyWeight, Session, Target } from '../db'
import { weekStreak, weightRate } from './insights'
import { lighten } from './session'

const T: Target = { sets: 3, repMin: 6, repMax: 10, rirMin: 1, rirMax: 2, star: true, unit: 'reps', perSide: false }

describe('lichtere dag', () => {
  it('1 set minder en RIR +1, geen sterretje', () => {
    expect(lighten(T)).toMatchObject({ sets: 2, rirMin: 2, rirMax: 3, star: false })
    expect(lighten({ ...T, sets: 1 }).sets).toBe(1)
  })
})

describe('tempo gewicht', () => {
  it('+0,35 kg per week wordt herkend', () => {
    const rows: BodyWeight[] = Array.from({ length: 22 }, (_, i) => {
      const d = new Date(2026, 10, 10 + i)
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
      return { date: iso, kg: 79 + (0.35 / 7) * i }
    })
    const r = weightRate(rows, '2026-12-01')!
    expect(r.kgPerWeek).toBeCloseTo(0.35, 2)
    expect(r.pctPerWeek).toBeGreaterThan(0.4)
  })
  it('te weinig metingen → geen tempo', () => {
    expect(weightRate([{ date: '2026-11-30', kg: 79 }], '2026-12-01')).toBeNull()
  })
})

describe('weken op rij', () => {
  const s = (date: string): Session => ({ workout: 'push', date, startedAt: 0, status: 'done', cycle: 1, week: 3, deload: false, note: '', entries: [] })
  it('telt opeenvolgende weken', () => {
    const now = new Date(2026, 11, 2) // wo 2 dec
    expect(weekStreak([s('2026-12-01'), s('2026-11-25'), s('2026-11-17'), s('2026-11-03')], now)).toBe(3)
  })
  it('deze week nog niet getraind: vorige week telt nog', () => {
    const now = new Date(2026, 11, 2)
    expect(weekStreak([s('2026-11-25'), s('2026-11-18')], now)).toBe(2)
  })
})

describe('schijvencalculator', () => {
  it('57,5 kg op een stang van 20 kg', () => {
    expect(platesFor(57.5, 20)).toEqual({ plates: [15, 2.5, 1.25], rest: 0 })
  })
  it('100 kg', () => {
    expect(platesFor(100, 20).plates).toEqual([25, 15])
  })
})

describe('eigen schema', () => {
  it('eigen versie wordt actief, oude slots blijven opzoekbaar', () => {
    const custom = structuredClone(DEFAULT_WORKOUTS)
    custom[0].slots[2].sets = 5
    custom[0].slots.push({ id: 'push-cx', ex: 'face-pull', sets: 2, reps: [15, 20], rest: [60, 60] })
    custom[0].slots[1].hidden = true
    setProgram(custom)
    expect(WORKOUT_BY_ID.push.slots[2].sets).toBe(5)
    expect(SLOT_BY_ID['push-cx'].ex).toBe('face-pull')
    expect(SLOT_BY_ID['push-backoff']).toBeDefined()
    setProgram(null)
    expect(WORKOUT_BY_ID.push.slots[2].sets).toBe(3)
  })
})
