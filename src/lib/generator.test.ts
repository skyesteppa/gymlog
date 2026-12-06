import { describe, it, expect } from 'vitest'
import { EXERCISES, stressedBy } from '../data/exercises'
import { supersetPartner } from '../data/program'
import { DEFAULT_PROFILE, estimateMinutes, GEAR_EQUIP, generatePlan, PREF, weeklySets, type PlanProfile } from './generator'

const DAYS = [2, 3, 4, 5, 6] as const
const GOALS = ['kracht', 'spiermassa', 'fit'] as const
const GEARS = ['gym', 'vrij', 'thuis'] as const
const MINS = [45, 60, 75, 90] as const

describe('schema op maat', () => {
  it('voorkeurslijsten bevatten alleen bestaande oefeningen', () => {
    const bad = Object.values(PREF).flat().filter((id) => !EXERCISES[id])
    expect(bad).toEqual([])
  })

  it('elke combinatie geeft een bruikbaar schema', () => {
    for (const days of DAYS)
      for (const goal of GOALS)
        for (const gear of GEARS)
          for (const minutes of MINS)
            for (const level of ['beginner', 'gevorderd'] as const) {
              const p: PlanProfile = { ...DEFAULT_PROFILE, days, goal, gear, minutes, level, joints: ['knie'], focus: 'billen' }
              const plan = generatePlan(p, 'test')
              const tag = `${days}d ${goal} ${gear} ${minutes}m ${level}`
              expect(plan.length, tag).toBe(days)
              const ids = new Set<string>()
              for (const w of plan) {
                expect(w.slots.length, `${tag} ${w.name}`).toBeGreaterThanOrEqual(4)
                const exs = w.slots.map((s) => s.ex)
                expect(new Set(exs).size, `${tag} ${w.name} dubbel`).toBe(exs.length)
                for (const s of w.slots) {
                  expect(GEAR_EQUIP[gear], `${tag} ${s.ex}`).toContain(EXERCISES[s.ex].equip)
                  if (s.exB) expect(GEAR_EQUIP[gear]).toContain(EXERCISES[s.exB].equip)
                  expect(ids.has(s.id), 'unieke slot-id').toBe(false)
                  ids.add(s.id)
                  if (s.ss) expect(supersetPartner(w, s), `${tag} superset ${s.id}`).toBeTruthy()
                }
                if (gear !== 'thuis') expect(estimateMinutes(w.slots), `${tag} ${w.name} duur`).toBeLessThanOrEqual(minutes + 15)
              }
            }
  })

  it('volume per spier ligt in een zinvol bereik', () => {
    for (const days of DAYS) {
      const sets = weeklySets(generatePlan({ ...DEFAULT_PROFILE, days, minutes: 75 }, 't'))
      for (const m of ['borst', 'rug', 'quads', 'hamstrings']) {
        expect(sets[m], `${days}d ${m}`).toBeGreaterThanOrEqual(days === 2 ? 5 : 8)
        expect(sets[m], `${days}d ${m}`).toBeLessThanOrEqual(30)
      }
    }
  })

  it('gevoelige schouder: geen schouderbelastende oefening als er een alternatief is', () => {
    const plan = generatePlan({ ...DEFAULT_PROFILE, days: 4, joints: ['schouder'] }, 't')
    const press = plan[0].slots[0]
    expect(stressedBy(press.ex)).not.toContain('schouder')
  })

  it('kracht kiest de klassieke stangoefeningen', () => {
    const plan = generatePlan({ ...DEFAULT_PROFILE, days: 4, goal: 'kracht', level: 'gevorderd', minutes: 75 }, 't')
    const all = plan.flatMap((w) => w.slots.map((s) => s.ex))
    expect(all).toContain('bench')
    expect(all).toContain('back-squat')
    expect(all).toContain('deadlift')
  })

  it('print voorbeeld', () => {
    const plan = generatePlan({ ...DEFAULT_PROFILE, days: 3, minutes: 60, focus: 'armen' }, 't')
    console.log(plan.map((w) => `${w.name} (${estimateMinutes(w.slots)} min)\n` + w.slots.map((s) => `  ${s.ss ?? '  '} ${EXERCISES[s.ex].name} ${s.sets}x${s.reps.join('-')} B:${s.exB ?? ''} swaps:${(s.swaps ?? []).join(',')}`).join('\n')).join('\n'))
    console.log(JSON.stringify(weeklySets(plan)))
  })
})
