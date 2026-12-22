import { describe, expect, it } from 'vitest'
import type { LoggedSet, Session, Target } from '../db'
import { workoutPayload } from './cloud'

const T: Target = { sets: 2, repMin: 6, repMax: 10, rirMin: 1, rirMax: 2, star: false, unit: 'reps', perSide: false }
const s = (weight: number, reps: number): LoggedSet => ({ kind: 'work', weight, reps, rir: 2, done: true })
const sess = (id: number, date: string, w: number): Session => ({
  id,
  workout: 'push',
  date,
  startedAt: new Date(date).getTime(),
  finishedAt: new Date(date).getTime() + 55 * 60_000,
  status: 'done',
  cycle: 1,
  week: 3,
  deload: false,
  note: 'privé notitie',
  checkin: { sleep: 1, energy: 2, pain: ['knie'], light: true },
  entries: [{ slotId: 'push-top', exerciseId: 'bench', target: T, sets: [s(w, 5), { ...s(w, 5), done: false }] }],
})

describe('delen met de groep', () => {
  it('deelt alleen trainingsinfo en records, geen notities of pijn', () => {
    const before = [sess(1, '2026-11-24', 55)]
    const p = workoutPayload(sess(2, '2026-12-01', 60), before)
    expect(p).toMatchObject({ workout: 'push', name: 'Push', kind: 'push', color: '#ea580c', date: '2026-12-01', sets: 1, minutes: 55, week: 3, light: true, deload: false, prs: ['Barbell bench press 60 kg × 5'] })
    expect(p.top).toEqual({ bench: [60, 5] })
    expect(p.muscles).toEqual({ borst: 1 })
    expect(p.ex?.[0][0]).toBe('bench')
    // Alleen bekende velden: geen gewicht, taille, notities of check-in
    expect(Object.keys(p).sort()).toEqual(['badges', 'color', 'date', 'deload', 'ex', 'hour', 'kg', 'kind', 'light', 'minutes', 'muscles', 'name', 'perWeek', 'prs', 'sets', 'top', 'week', 'workout'])
    const json = JSON.stringify(p)
    expect(json).not.toContain('privé')
    expect(json).not.toContain('knie')
  })
})
