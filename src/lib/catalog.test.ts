import { describe, it, expect } from 'vitest'
import { EXERCISE_LIST, PATTERN, alternativesFor, STRESS } from '../data/exercises'

const FILES = new Set(Object.keys(import.meta.glob('../../public/ex/*.webp')).map((p) => p.split('/').pop()))

describe('oefeningencatalogus', () => {
  it('elke oefening heeft een patroon en beide afbeeldingen', () => {
    const missing: string[] = []
    for (const e of EXERCISE_LIST) {
      if (!PATTERN[e.id]) missing.push('patroon:' + e.id)
      if (e.img) for (const i of [0, 1]) if (!FILES.has(`${e.img}-${i}.webp`)) missing.push(`img:${e.img}-${i}`)
    }
    expect(missing).toEqual([])
  })
  it('patronen en stress verwijzen naar bestaande oefeningen', () => {
    const ids = new Set(EXERCISE_LIST.map((e) => e.id))
    const bad = [...Object.keys(PATTERN), ...Object.values(STRESS).flat()].filter((id) => !ids.has(id))
    expect(bad).toEqual([])
  })
  it('alternatieven: zelfde beweging eerst, gewrichtsvriendelijk bij pijn', () => {
    const alts = alternativesFor('back-squat', ['knie'])
    expect(alts.length).toBeGreaterThan(3)
    expect(PATTERN[alts[0].id]).toBe('squat')
    const bench = alternativesFor('bench', ['schouder'])
    expect(bench[0].friendlier).toContain('schouder')
  })
})
