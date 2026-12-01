import { describe, expect, it } from 'vitest'
import type { Entry, LoggedSet, Session, Target } from '../db'
import { bestFor, earnedBadges, isReached, MILESTONES, nextMilestone, reachedSet, seasonStats } from './achievements'

const T: Target = { sets: 2, repMin: 5, repMax: 8, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const st = (weight: number, reps = 6): LoggedSet => ({ kind: 'work', weight, reps, rir: 2, done: true })
let n = 0
const sess = (date: string, entries: Entry[], extra: Partial<Session> = {}): Session => ({
  id: ++n,
  workout: 'push',
  date,
  startedAt: new Date(`${date}T18:00:00`).getTime() + n,
  status: 'done',
  cycle: 1,
  week: 3,
  deload: false,
  note: '',
  entries,
  ...extra,
})
const bench = (w: number): Entry => ({ slotId: 'push-top', exerciseId: 'bench', target: T, sets: [st(w)] })
const pull = (w: number, assist = true): Entry => ({ slotId: 'pull-pullup', exerciseId: 'pullup', target: T, assist, sets: [st(w)] })

describe('mijlpalen', () => {
  it('plate club bij 60 kg bench', () => {
    const m = MILESTONES.find((x) => x.id === 'bench-60')!
    expect(isReached(m, bestFor([sess('2026-11-01', [bench(57.5)])], 'bench'), 79)).toBe(false)
    expect(isReached(m, bestFor([sess('2026-11-01', [bench(60)])], 'bench'), 79)).toBe(true)
  })
  it('bench = lichaamsgewicht (afgerond op 2,5)', () => {
    expect(reachedSet([sess('2026-11-01', [bench(80)])], 79).has('bench-bw')).toBe(true)
    expect(reachedSet([sess('2026-11-01', [bench(77.5)])], 79).has('bench-bw')).toBe(false)
  })
  it('pull-up: minder hulp en eerste zonder hulp', () => {
    const r = reachedSet([sess('2026-11-01', [pull(10)])], 79)
    expect(r.has('pu-15') && r.has('pu-10')).toBe(true)
    expect(r.has('pu-0')).toBe(false)
    expect(reachedSet([sess('2026-11-02', [pull(2.5, false)])], 79).has('pu-0')).toBe(true)
  })
  it('volgende mijlpaal met resterend verschil', () => {
    const nm = nextMilestone([sess('2026-11-01', [bench(55)])], 'bench', 79)
    expect(nm?.m.id).toBe('bench-60')
    expect(nm?.gap).toBe('nog 5 kg')
  })
})

describe('badges', () => {
  it('eerste training, perfecte week en comeback', () => {
    const week = ['2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06'].map((d) => sess(d, [bench(50)]))
    const back = sess('2026-11-20', [bench(50)])
    const b = earnedBadges([...week, back])
    expect(b.get('first')).toBe('2026-11-02')
    expect(b.get('perfect-week')).toBe('2026-11-06')
    expect(b.get('comeback')).toBe('2026-11-20')
    expect(b.has('total-10')).toBe(false)
  })
  it('pijnvrij na 12 trainingen zonder pijn; reeks breekt bij pijn', () => {
    const list = Array.from({ length: 12 }, (_, i) => sess(`2026-10-${String(i + 1).padStart(2, '0')}`, [bench(50)]))
    expect(earnedBadges(list).has('painfree')).toBe(true)
    list[6].entries[0].pain = ['knie']
    expect(earnedBadges(list).has('painfree')).toBe(false)
  })
  it('lichte dag en samen trainen', () => {
    const b = earnedBadges([sess('2026-11-01', [bench(50)], { checkin: { sleep: 1, energy: 1, pain: [], light: true }, duo: { partner: 'Jan' } })])
    expect(b.has('light') && b.has('duo')).toBe(true)
  })
})

describe('seizoen', () => {
  it('telt trainingen, records en vooruitgang van de hoofdlifts', () => {
    const s = seasonStats([sess('2026-11-01', [bench(55)]), sess('2026-11-08', [bench(60)]), sess('2026-09-01', [bench(50)], { cycle: 0 })], 1, 79)
    expect(s.sessions.length).toBe(2)
    expect(s.prs).toBe(2)
    expect(s.lifts.find((l) => l.ex === 'bench')).toMatchObject({ from: 55, to: 60 })
    expect(s.milestones).toContain('Plate club: 60 kg bench')
  })
})
