import { describe, expect, it } from 'vitest'
import { EXERCISES } from '../data/exercises'
import type { Entry, LoggedSet, Session, Target } from '../db'
import { bestEver, painFor, setValue } from './session'
import { muscleSets } from './stats'

const T: Target = { sets: 3, repMin: 6, repMax: 10, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const s = (weight: number, reps: number): LoggedSet => ({ kind: 'work', weight, reps, rir: 2, done: true })
let id = 1
const sess = (date: string, entries: Entry[]): Session => ({
  id: id++,
  workout: 'push',
  date,
  startedAt: new Date(date).getTime(),
  status: 'done',
  cycle: 1,
  week: 3,
  deload: false,
  note: '',
  entries,
})

describe('records', () => {
  it('e1RM als waarde van een set', () => {
    expect(setValue(s(60, 6), 'weight')).toBe(72)
  })
  it('beste ooit over alle sessies', () => {
    const hist = [
      sess('2026-11-20', [{ slotId: 'push-incline', exerciseId: 'incline-db', target: T, sets: [s(22, 8), s(22, 7)] }]),
      sess('2026-11-27', [{ slotId: 'push-incline', exerciseId: 'incline-db', target: T, sets: [s(24, 6)] }]),
    ]
    expect(bestEver(hist, 'incline-db', 'weight')).toBe(28.8) // 24 × (1 + 6/30)
  })
})

describe('pijn melden', () => {
  it('2× na elkaar pijn wordt herkend', () => {
    const e = (pain?: Entry['pain']): Entry => ({ slotId: 'low-squat', exerciseId: 'hack-squat', target: T, sets: [s(80, 10)], pain })
    const hist = [sess('2026-11-28', [e(['knie'])]), sess('2026-11-21', [e(['knie'])]), sess('2026-11-14', [e()])].sort((a, b) => b.startedAt - a.startedAt)
    const p = painFor(e(), hist)
    expect(p?.pains).toEqual(['knie'])
    expect(p?.streak).toBe(2)
  })
  it('geen pijn vorige keer → niets', () => {
    const e: Entry = { slotId: 'low-squat', exerciseId: 'hack-squat', target: T, sets: [s(80, 10)] }
    expect(painFor(e, [sess('2026-11-28', [e])])).toBeNull()
  })
})

describe('sets per spiergroep', () => {
  it('primair 1, secundair ½', () => {
    const hist = [sess('2026-11-30', [{ slotId: 'push-top', exerciseId: 'bench', target: T, sets: [s(55, 5), s(50, 8), { ...s(50, 8), done: false }] }])]
    const v = muscleSets(hist, '2026-11-30', '2026-12-06')
    expect(v.borst).toBe(2)
    expect(v.triceps).toBe(1)
    expect(v.rug).toBe(0)
  })
})

describe('oefeningen', () => {
  it('elke oefening heeft tips en een spiergroep', () => {
    for (const ex of Object.values(EXERCISES)) {
      expect(ex.cues.length, ex.id).toBeGreaterThan(0)
      expect(ex.primary.length, ex.id).toBeGreaterThan(0)
    }
  })
})
