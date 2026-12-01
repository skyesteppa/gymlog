import { describe, expect, it } from 'vitest'
import type { LoggedSet, Session } from '../db'
import { recommend } from '../screens/Home'
import { setFeedback } from '../screens/Workout'

const s = (weight: number | null, reps: number): LoggedSet => ({ kind: 'work', weight, reps, rir: 2, done: true })

describe('feedback per set', () => {
  it('+1 rep bij zelfde gewicht', () => {
    expect(setFeedback(s(60, 7), s(60, 6), 'weight')?.text).toBe('+1 rep tegenover vorige keer 💪')
  })
  it('zwaarder', () => {
    expect(setFeedback(s(62.5, 5), s(60, 6), 'weight')?.text).toBe('+2,5 kg tegenover vorige keer 💪')
  })
  it('assisted: minder hulp is vooruitgang', () => {
    expect(setFeedback(s(16, 6), s(21, 6), 'assist')?.text).toBe('5 kg minder hulp dan vorige keer 💪')
  })
  it('zelfde', () => {
    expect(setFeedback(s(60, 6), s(60, 6), 'weight')?.tone).toBe('info')
  })
  it('eerste keer', () => {
    expect(setFeedback(s(60, 6), undefined, 'weight')?.text).toContain('Eerste keer')
  })
})

describe('aanbevolen training', () => {
  const sess = (workout: Session['workout'], date: string): Session => ({
    workout,
    date,
    startedAt: new Date(date).getTime(),
    status: 'done',
    cycle: 1,
    week: 3,
    deload: false,
    note: '',
    entries: [],
  })
  it('kiest een training die deze week nog niet gedaan is, langst geleden eerst', () => {
    const done = [sess('push', '2026-12-01'), sess('legs', '2026-11-27'), sess('pull', '2026-11-26'), sess('upper', '2026-11-25'), sess('lower', '2026-11-20')].sort(
      (a, b) => b.startedAt - a.startedAt,
    )
    expect(recommend(done, '2026-11-30')).toBe('lower')
  })
})
