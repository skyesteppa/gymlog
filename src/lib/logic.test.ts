import { describe, expect, it } from 'vitest'
import { SLOT_BY_ID } from '../data/program'
import type { LoggedSet, Target } from '../db'
import { anchorForWeek, cycleInfo, exerciseForWeek, targetFor } from './cycle'
import { epley } from './format'
import { advise, backoffWeight, warmupSets } from './progression'

const T: Target = { sets: 3, repMin: 6, repMax: 10, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const s = (weight: number, reps: number, rir: number | null = 2): LoggedSet => ({ kind: 'work', weight, reps, rir, done: true })

describe('dubbele progressie', () => {
  it('verhoogt als alle sets de bovenkant halen met doel-RIR', () => {
    const a = advise([{ sets: [s(55, 10), s(55, 10), s(55, 10, 1)], target: T }], 'weight', 2.5)
    expect(a.kind).toBe('increase')
    expect(a.weight).toBe(57.5)
    expect(a.text).toBe('57,5 kg')
  })

  it('dumbbells: +2 kg per hand', () => {
    const a = advise([{ sets: [s(22, 10), s(22, 10), s(22, 10)], target: T }], 'weight', 2)
    expect(a.weight).toBe(24)
  })

  it('blijft op gewicht en mikt op meer reps als niet alles gehaald is', () => {
    const a = advise([{ sets: [s(22, 10), s(22, 9), s(22, 8)], target: T }], 'weight', 2)
    expect(a.kind).toBe('hold')
    expect(a.text).toBe('blijf op 22 kg, mik op 9 reps')
  })

  it('verhoogt niet als de RIR lager was dan het doel (tot falen)', () => {
    const a = advise([{ sets: [s(55, 10, 0), s(55, 10), s(55, 10)], target: T }], 'weight', 2.5)
    expect(a.kind).toBe('hold')
  })

  it('sterretje: laatste set op 0 RIR telt wel', () => {
    const a = advise([{ sets: [s(10, 10, 1), s(10, 10, 1), s(10, 10, 0)], target: { ...T, star: true } }], 'weight', 2)
    expect(a.kind).toBe('increase')
  })

  it('twee keer na elkaar achteruit → 7,5% lichter', () => {
    const hist = [
      { sets: [s(60, 5), s(60, 5), s(60, 4)], target: T },
      { sets: [s(60, 6), s(60, 6), s(60, 6)], target: T },
      { sets: [s(60, 8), s(60, 8), s(60, 7)], target: T },
    ]
    const a = advise(hist, 'weight', 2.5)
    expect(a.kind).toBe('decrease')
    expect(a.weight).toBe(55)
  })

  it('assisted pull-up: assistentie −5 kg bij vooruitgang', () => {
    const P: Target = { ...T, repMin: 5, repMax: 8 }
    const a = advise([{ sets: [s(21, 8), s(21, 8), s(21, 8)], target: P }], 'assist', 5)
    expect(a.kind).toBe('increase')
    expect(a.weight).toBe(16)
    expect(a.text).toContain('assistentie −5 kg')
  })

  it('eerste keer zonder historiek', () => {
    const a = advise([], 'weight', 2.5, T)
    expect(a.kind).toBe('first')
  })
})

describe('topset en opwarming', () => {
  it('back-offs 7,5% onder 55 kg → 50 kg', () => {
    expect(backoffWeight(55, 7.5, 2.5)).toBe(50)
  })
  it('leg press: afronden op 5 kg', () => {
    expect(backoffWeight(140, 7.5, 5)).toBe(130)
  })
  it('opwarmsets 50/70/85%', () => {
    expect(warmupSets(60, 2.5).map((x) => x.weight)).toEqual([30, 42.5, 50])
  })
  it('Epley', () => {
    expect(epley(60, 6)).toBe(72)
  })
})

describe('8-weekse cyclus', () => {
  const now = new Date(2026, 11, 2) // woensdag 2 dec 2026
  it('anchor voor week 3 geeft week 3', () => {
    const a = anchorForWeek(3, now)
    expect(cycleInfo(a, now).week).toBe(3)
  })
  it('na week 8 start een nieuwe cyclus', () => {
    const a = anchorForWeek(8, now)
    const next = new Date(2026, 11, 9)
    const info = cycleInfo(a, next)
    expect(info.week).toBe(1)
    expect(info.cycle).toBe(2)
  })
  it('accessoires wisselen naar variant B vanaf week 5', () => {
    const slot = SLOT_BY_ID['push-fly']
    expect(exerciseForWeek(slot, 4)).toBe('cable-fly')
    expect(exerciseForWeek(slot, 5)).toBe('pec-deck')
    expect(exerciseForWeek(SLOT_BY_ID['push-top'], 6)).toBe('bench')
  })
  it('week 1–2: 1 set minder en RIR 2–3', () => {
    const t = targetFor(SLOT_BY_ID['push-incline'], 1)
    expect(t.sets).toBe(2)
    expect([t.rirMin, t.rirMax]).toEqual([2, 3])
    expect(targetFor(SLOT_BY_ID['push-top'], 1).sets).toBe(1)
  })
  it('week 5–7: sterretje actief, week 3 niet', () => {
    expect(targetFor(SLOT_BY_ID['push-lateral'], 3).star).toBe(false)
    expect(targetFor(SLOT_BY_ID['push-lateral'], 6).star).toBe(true)
  })
  it('week 8 deload: helft van de sets en RIR 3–4', () => {
    const t = targetFor(SLOT_BY_ID['push-backoff'], 8)
    expect(t.sets).toBe(2)
    expect([t.rirMin, t.rirMax]).toEqual([3, 4])
  })
})
