import { describe, it, expect } from 'vitest'
import { groupStreak } from './group'
import { quests, themeRanking, THEMES } from './themes'
import { workoutFromActivity } from './copyWorkout'
import type { Activity } from './cloud'

const act = (id: number, user: string, date: string, extra: Partial<Activity['payload']> = {}) => ({
  id, user_id: user, payload: { workout: 'push', date, sets: 10, minutes: 60, week: 1, light: false, deload: false, prs: [] as string[], ...extra },
})

describe('thema van de week', () => {
  it('rangschikt per thema en vindt de winnaar', () => {
    const mon = new Date(2026, 11, 7) // maandag
    const acts = [act(1, 'a', '2026-12-08', { prs: ['x', 'y'] }), act(2, 'b', '2026-12-09', { prs: ['z'] })]
    for (const t of THEMES) {
      const r = themeRanking(acts, ['a', 'b'], mon)
      expect(r.rows.length).toBe(2)
      expect(typeof t.fmt(1)).toBe('string')
    }
  })
  it('"beter dan jezelf" vergelijkt met je eigen gemiddelde', () => {
    const t = THEMES.find((x) => x.id === 'meer')!
    const before = [act(1, 'a', '2026-11-24', { sets: 10 }), act(2, 'a', '2026-11-17', { sets: 10 })]
    expect(Math.round(t.score([act(3, 'a', '2026-12-08', { sets: 15 })], before, []))).toBe(150)
  })
})

describe('teamopdracht', () => {
  it('telt de trainingen van het duo samen', () => {
    const mon = new Date(2026, 11, 7)
    const acts = [1, 2, 3, 4].map((i) => act(i, 'a', '2026-12-08')).concat([5, 6, 7].map((i) => act(i, 'b', '2026-12-09')))
    const q = quests(acts, ['a', 'b'], mon)[0]
    expect(q.count).toBe(7)
    expect(q.done).toBe(true)
  })
})

describe('joker', () => {
  it('telt een week met joker als gehaald voor de groepsreeks', () => {
    const today = new Date(2026, 11, 9)
    const acts = [1, 2, 3].map((i) => act(i, 'a', '2026-12-08'))
    const members = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }]
    expect(groupStreak(acts, members, today).thisWeekDone).toBe(false)
    expect(groupStreak(acts, members, today, new Set(['b|2026-12-07'])).thisWeekDone).toBe(true)
  })
})

describe('training van een vriend overnemen', () => {
  it('maakt een training met alleen bekende oefeningen', () => {
    const a = act(9, 'b', '2026-12-08', { name: 'Push', kind: 'push', ex: [['bench', 3, 6, 10], ['onbekend', 3, 8, 12], ['plank', 3, 30, 60]] }) as unknown as Activity
    const w = workoutFromActivity(a, 'Jonas')!
    expect(w.name).toBe('Push van Jonas')
    expect(w.slots.map((s) => s.ex)).toEqual(['bench', 'plank'])
    expect(w.slots[1].unit).toBe('sec')
  })
})
