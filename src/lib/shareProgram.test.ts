import { describe, it, expect } from 'vitest'
import { DEFAULT_WORKOUTS } from '../data/program'
import { describeProgram, packProgram, unpackProgram } from './shareProgram'

describe('schema delen', () => {
  it('inpakken en uitpakken geeft hetzelfde schema met nieuwe id\'s', () => {
    const packed = packProgram(DEFAULT_WORKOUTS)
    const json = JSON.stringify(packed)
    expect(json.length).toBeLessThan(20000)
    const back = unpackProgram(JSON.parse(json), 't')
    expect(back.length).toBe(DEFAULT_WORKOUTS.length)
    const push = back[0]
    expect(push.slots.map((s) => s.ex)).toEqual(DEFAULT_WORKOUTS[0].slots.map((s) => s.ex))
    // back-off verwijst naar de topset in het nieuwe schema
    const backoff = push.slots.find((s) => s.role === 'backoff')!
    expect(push.slots.find((s) => s.id === backoff.topSlot)?.role).toBe('top')
    expect(push.slots.every((s) => s.id.startsWith('sht-'))).toBe(true)
  })
  it('onbekende oefeningen vallen weg', () => {
    const p = packProgram(DEFAULT_WORKOUTS)
    p.workouts[0].slots[2].ex = 'bestaat-niet'
    const back = unpackProgram(p, 't')
    expect(back[0].slots.length).toBe(DEFAULT_WORKOUTS[0].slots.length - 1)
  })
  it('samenvatting', () => {
    expect(describeProgram(packProgram(DEFAULT_WORKOUTS))).toMatch(/^5 dagen · Push, Pull, Legs, … · ±\d+ min$/)
  })
})
