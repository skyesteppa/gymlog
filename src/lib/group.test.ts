import { describe, expect, it } from 'vitest'
import { compareDuel, duelPairs, groupStreak, lastWeekChampions, lastWeekRecap, weekIndex, type GActivity } from './group'

let id = 0
const a = (user: string, date: string, prs = 0, duo?: string): GActivity => ({ id: ++id, user_id: user, payload: { date, prs: Array(prs).fill('x'), duo } })
const members = [
  { id: 'a', name: 'A', joined_at: '2026-10-01' },
  { id: 'b', name: 'B', joined_at: '2026-10-01' },
]
const today = new Date(2026, 11, 2) // woensdag 2 dec 2026

describe('groepsreeks', () => {
  it('telt volle weken waarin iedereen minstens 3 keer trainde', () => {
    const acts = [
      ...['2026-11-23', '2026-11-24', '2026-11-25'].flatMap((d) => [a('a', d), a('b', d)]),
      ...['2026-11-16', '2026-11-17', '2026-11-18'].flatMap((d) => [a('a', d), a('b', d)]),
      a('a', '2026-11-10'),
    ]
    const s = groupStreak(acts, members, today)
    expect(s.weeks).toBe(2)
    expect(s.thisWeekDone).toBe(false)
  })
  it('deze week al binnen telt mee', () => {
    const acts = ['2026-11-30', '2026-12-01', '2026-12-02'].flatMap((d) => [a('a', d), a('b', d)])
    expect(groupStreak(acts, members, today)).toMatchObject({ weeks: 1, thisWeekDone: true })
  })
})

describe('duel van de week', () => {
  it('elke week een andere tegenstander, iedereen precies één keer', () => {
    const ids = ['a', 'b', 'c', 'd']
    const seen = new Set<string>()
    for (let w = 0; w < 3; w++) {
      const pairs = duelPairs(ids, w)
      expect(pairs.flat().sort()).toEqual(ids)
      for (const [x, y] of pairs) seen.add([x, y].sort().join('-'))
    }
    expect(seen.size).toBe(6) // alle combinaties in 3 weken
  })
  it('oneven aantal: één persoon heeft een vrije week', () => {
    const pairs = duelPairs(['a', 'b', 'c'], 0)
    expect(pairs.filter(([, y]) => y === null).length).toBe(1)
  })
  it('meeste trainingen wint, records beslissen bij gelijkstand', () => {
    expect(compareDuel({ id: 'a', workouts: 3, prs: 0 }, { id: 'b', workouts: 2, prs: 5 })).toBe(1)
    expect(compareDuel({ id: 'a', workouts: 3, prs: 1 }, { id: 'b', workouts: 3, prs: 2 })).toBe(-1)
  })
  it('kroon voor de winnaar van vorige week', () => {
    const acts = [a('a', '2026-11-24'), a('a', '2026-11-25'), a('b', '2026-11-24')]
    expect([...lastWeekChampions(acts, ['a', 'b'], today)]).toEqual(['a'])
    expect(typeof weekIndex(today)).toBe('number')
  })
})

describe('weekoverzicht', () => {
  it('MVP, recordkoning en duo', () => {
    const r = lastWeekRecap([a('a', '2026-11-24', 2, 'B'), a('a', '2026-11-25'), a('b', '2026-11-24', 1)], today)
    expect(r.mvp).toEqual([{ id: 'a', workouts: 2 }])
    expect(r.recordKing).toEqual({ id: 'a', prs: 2 })
    expect(r.duos).toEqual(['B'])
  })
})
