import { describe, expect, it } from 'vitest'
import { levelOf, scores } from './points'

let id = 1
const act = (user: string, date: string, prs = 0) => ({ id: id++, user_id: user, payload: { date, prs: Array.from({ length: prs }, (_, i) => `pr${i}`) } })

describe('punten', () => {
  it('training 10, record 5 (max 3 per training)', () => {
    const s = scores([act('a', '2026-11-30', 1), act('a', '2026-12-01', 5)], [])
    expect(s.get('a')).toMatchObject({ workouts: 20, prs: 20, total: 40 })
  })
  it('weekbonus bij 4 en 5 trainingen', () => {
    const acts = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'].map((d) => act('b', d))
    expect(scores(acts, []).get('b')).toMatchObject({ weekBonus: 30, total: 80 })
    expect(scores(acts.slice(0, 4), []).get('b')?.weekBonus).toBe(20)
  })
  it('aanmoedigen: punten voor reacties op anderen, niet op jezelf, max 10 per week', () => {
    const mine = act('c', '2026-12-01')
    const other = act('d', '2026-12-01')
    const reactions = [{ activity_id: mine.id, user_id: 'c' }, ...Array.from({ length: 12 }, () => ({ activity_id: other.id, user_id: 'c' }))]
    expect(scores([mine, other], reactions).get('c')?.cheers).toBe(10)
  })
  it('periode: alleen deze week', () => {
    const s = scores([act('e', '2026-11-20'), act('e', '2026-12-01')], [], '2026-11-30', '2026-12-06')
    expect(s.get('e')?.total).toBe(10)
  })
  it('levels', () => {
    expect(levelOf(0).name).toBe('Starter')
    expect(levelOf(320)).toMatchObject({ name: 'Zilver', pct: 5 })
    expect(levelOf(5000).name).toBe('Legende')
  })
})
