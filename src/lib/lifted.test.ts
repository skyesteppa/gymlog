import { describe, it, expect } from 'vitest'
import { compareText, fmtKg, nextThing, reachedIndex } from './lifted'
import { parseCode } from './invite'

describe('samen tillen', () => {
  it('vergelijkingen', () => {
    expect(compareText(500)).toBeNull()
    expect(compareText(7000)).toBe('Zo zwaar als een olifant 🐘')
    expect(compareText(30000)).toBe('Dat zijn 2,5 bussen 🚌')
    expect(reachedIndex(450_000)).toBeGreaterThan(reachedIndex(160_000))
    expect(nextThing(7000)?.emoji).toBe('🦖')
  })
  it('opmaak', () => {
    expect(fmtKg(850)).toBe('850 kg')
    expect(fmtKg(12345)).toBe('12,3 ton')
    expect(fmtKg(312_400)).toBe('312 ton')
  })
})

describe('uitnodigingscode', () => {
  it('haalt de code uit een link of tekst', () => {
    expect(parseCode('https://skyesteppa.github.io/gymlog/?join=1a1abb&g=McGym')).toBe('1A1ABB')
    expect(parseCode('Train mee! code 1A1ABB')).toBe('1A1ABB')
    expect(parseCode('hallo')).toBeNull()
  })
})
