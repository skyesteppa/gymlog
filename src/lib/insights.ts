// Inzichten: weekrapport, tempo van je gewicht en signalen voor een vroegere deload.
import { exerciseName, modeOf, type Muscle } from '../data/exercises'
import type { BodyWeight, LoggedSet, Session, Waist } from '../db'
import { cycleInfo } from './cycle'
import { addDays, daysBetween, mondayOf, parseISO, toISO, todayISO } from './dates'
import { workSets } from './progression'
import { adviceFor, prIndex } from './session'
import type { Settings } from './settings'
import { muscleSets } from './stats'

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null)

export interface WeekReport {
  from: string
  to: string
  sessions: Session[]
  workSets: number
  minutes: number
  muscle: Record<Muscle, number>
  musclePrev: Record<Muscle, number>
  prs: { name: string; set: LoggedSet; mode: ReturnType<typeof modeOf> }[]
  bwAvg: number | null
  bwPrevAvg: number | null
  waist: number | null
  waistPrev: number | null
  pains: number
}

/** Rapport over de week die start op maandag `from`. `all` = alle afgewerkte trainingen. */
export function weekReport(all: Session[], bw: BodyWeight[], waist: Waist[], from: string): WeekReport {
  const to = toISO(addDays(parseISO(from), 6))
  const prevFrom = toISO(addDays(parseISO(from), -7))
  const prevTo = toISO(addDays(parseISO(from), -1))
  const done = all.filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt)
  const inWeek = done.filter((s) => s.date >= from && s.date <= to)

  const prs: WeekReport['prs'] = []
  for (const s of inWeek) {
    const before = done.filter((x) => x.startedAt < s.startedAt)
    for (const e of s.entries) {
      const i = prIndex(e, before)
      if (i >= 0) prs.push({ name: exerciseName(e.exerciseId), set: e.sets[i], mode: modeOf(e.exerciseId, e.assist) })
    }
  }

  const bwIn = (a: string, b: string) => avg(bw.filter((r) => r.date >= a && r.date <= b).map((r) => r.kg))
  const lastWaist = (upTo: string) => [...waist].filter((w) => w.date <= upTo).sort((a, b) => a.date.localeCompare(b.date)).pop()?.cm ?? null

  return {
    from,
    to,
    sessions: inWeek,
    workSets: inWeek.reduce((a, s) => a + s.entries.reduce((b, e) => b + workSets(e.sets).length, 0), 0),
    minutes: Math.round(inWeek.reduce((a, s) => a + ((s.finishedAt ?? s.startedAt) - s.startedAt), 0) / 60_000),
    muscle: muscleSets(done, from, to),
    musclePrev: muscleSets(done, prevFrom, prevTo),
    prs,
    bwAvg: bwIn(from, to),
    bwPrevAvg: bwIn(prevFrom, prevTo),
    waist: lastWaist(to),
    waistPrev: lastWaist(prevTo),
    pains: inWeek.reduce((a, s) => a + s.entries.filter((e) => e.pain?.length).length, 0),
  }
}

export interface WeightRate {
  /** kg per week (lineaire trend) */
  kgPerWeek: number
  /** % van je lichaamsgewicht per week */
  pctPerWeek: number
  days: number
}

/** Tempo van je gewicht over de laatste 4 weken (minstens 10 dagen en 5 metingen nodig). */
export function weightRate(rows: BodyWeight[], today = todayISO()): WeightRate | null {
  const from = toISO(addDays(parseISO(today), -28))
  const pts = rows.filter((r) => r.date >= from && r.date <= today).sort((a, b) => a.date.localeCompare(b.date))
  if (pts.length < 5) return null
  const x0 = parseISO(pts[0].date)
  const xs = pts.map((p) => daysBetween(x0, parseISO(p.date)))
  const span = xs[xs.length - 1]
  if (span < 10) return null
  const ys = pts.map((p) => p.kg)
  const mx = avg(xs)!
  const my = avg(ys)!
  let num = 0
  let den = 0
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i] - my)
    den += (x - mx) ** 2
  })
  const perDay = den ? num / den : 0
  const kgPerWeek = perDay * 7
  return { kgPerWeek, pctPerWeek: (kgPerWeek / my) * 100, days: span }
}

export interface Fatigue {
  regressions: string[]
  pains: number
  badCheckins: number
  suggest: boolean
}

/**
 * Signalen dat een vroegere deload slim is (laatste 14 dagen):
 * oefeningen die 2× na elkaar achteruitgingen, pijnmeldingen en slechte check-ins.
 */
export function fatigueSignals(all: Session[], settings: Settings, now = new Date()): Fatigue {
  const from = toISO(addDays(now, -14))
  const done = all.filter((s) => s.status === 'done').sort((a, b) => b.startedAt - a.startedAt)
  const recent = done.filter((s) => s.date >= from && !s.deload)

  const regressions = new Set<string>()
  for (const s of recent) {
    const before = done.filter((x) => x.startedAt < s.startedAt)
    for (const e of s.entries) {
      if (!workSets(e.sets).length) continue
      const adv = adviceFor(e, before, settings, { includeCurrent: s })
      if (adv.kind === 'decrease') regressions.add(exerciseName(e.exerciseId))
    }
  }
  const pains = recent.reduce((a, s) => a + s.entries.filter((e) => e.pain?.length).length, 0)
  const badCheckins = recent.filter((s) => s.checkin && (s.checkin.sleep === 1 || s.checkin.energy === 1)).length

  const info = cycleInfo(settings.cycleAnchor ?? todayISO(), now)
  const eligible = info.week >= 3 && info.week <= 7
  const thisMonday = toISO(mondayOf(now))
  const dismissed = settings.deloadDismissed === thisMonday
  const r = regressions.size
  const suggest = eligible && !dismissed && (r >= 2 || pains >= 3 || (r >= 1 && (pains >= 2 || badCheckins >= 2)))
  return { regressions: [...regressions], pains, badCheckins, suggest }
}

/** Opeenvolgende weken (tot nu) met minstens één training. */
export function weekStreak(all: Session[], now = new Date()): number {
  const weeks = new Set(all.filter((s) => s.status === 'done').map((s) => toISO(mondayOf(parseISO(s.date)))))
  let streak = 0
  let mon = mondayOf(now)
  // Deze week telt mee als je al trainde; anders begin je bij vorige week
  if (!weeks.has(toISO(mon))) mon = addDays(mon, -7)
  while (weeks.has(toISO(mon))) {
    streak++
    mon = addDays(mon, -7)
  }
  return streak
}
