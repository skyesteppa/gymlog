import { WORKOUTS } from '../data/program'
// Progressie met betekenis: mijlpalen per oefening, badges en seizoenen (= je cyclus van 8 weken).
import { exerciseName, modeOf } from '../data/exercises'
import type { BodyWeight, Session } from '../db'
import { addDays, daysBetween, mondayOf, parseISO, toISO } from './dates'
import { fmtNum, roundTo } from './format'
import { DEFAULT_BODYWEIGHT, workSets } from './progression'
import { prIndex } from './session'

// ---------- Mijlpalen ----------

export interface Milestone {
  id: string
  ex: string
  title: string
  /** weight = minstens zoveel kg; assist = hoogstens zoveel kg assistentie (pull-up) */
  kind: 'weight' | 'assist'
  /** Vaste waarde in kg… */
  kg?: number
  /** …of een factor × lichaamsgewicht */
  bw?: number
}

export const MILESTONES: Milestone[] = [
  { id: 'pu-15', ex: 'pullup', kind: 'assist', kg: 15, title: 'Pull-up met 15 kg hulp' },
  { id: 'pu-10', ex: 'pullup', kind: 'assist', kg: 10, title: 'Pull-up met 10 kg hulp' },
  { id: 'pu-5', ex: 'pullup', kind: 'assist', kg: 5, title: 'Pull-up met 5 kg hulp' },
  { id: 'pu-0', ex: 'pullup', kind: 'assist', kg: 0, title: 'Eerste pull-up zonder hulp' },
  { id: 'pu-w10', ex: 'pullup', kind: 'weight', kg: 10, title: 'Pull-up met +10 kg' },
  { id: 'bench-60', ex: 'bench', kind: 'weight', kg: 60, title: 'Plate club: 60 kg bench' },
  { id: 'bench-bw', ex: 'bench', kind: 'weight', bw: 1, title: 'Bench = je lichaamsgewicht' },
  { id: 'bench-100', ex: 'bench', kind: 'weight', kg: 100, title: 'Drie cijfers: 100 kg bench' },
  { id: 'incline-26', ex: 'incline-db', kind: 'weight', kg: 26, title: 'Incline press: 26 kg per hand' },
  { id: 'incline-32', ex: 'incline-db', kind: 'weight', kg: 32, title: 'Incline press: 32 kg per hand' },
  { id: 'lp-15', ex: 'leg-press', kind: 'weight', bw: 1.5, title: 'Leg press 1,5× je gewicht' },
  { id: 'lp-2', ex: 'leg-press', kind: 'weight', bw: 2, title: 'Leg press 2× je gewicht' },
  { id: 'lp-3', ex: 'leg-press', kind: 'weight', bw: 3, title: 'Leg press 3× je gewicht' },
  { id: 'ht-1', ex: 'hip-thrust', kind: 'weight', bw: 1, title: 'Hip thrust = je lichaamsgewicht' },
  { id: 'ht-15', ex: 'hip-thrust', kind: 'weight', bw: 1.5, title: 'Hip thrust 1,5× je gewicht' },
  { id: 'ht-2', ex: 'hip-thrust', kind: 'weight', bw: 2, title: 'Hip thrust 2× je gewicht' },
  { id: 'rdl-24', ex: 'db-rdl', kind: 'weight', kg: 24, title: 'RDL: 24 kg per hand' },
  { id: 'rdl-32', ex: 'db-rdl', kind: 'weight', kg: 32, title: 'RDL: 32 kg per hand' },
  { id: 'pd-bw', ex: 'ng-pulldown', kind: 'weight', bw: 0.75, title: 'Pulldown ¾ van je gewicht' },
]

export const MILESTONE_EXERCISES = [...new Set(MILESTONES.map((m) => m.ex))]

export function bodyweightNow(rows: BodyWeight[]): number {
  const last = [...rows].sort((a, b) => a.date.localeCompare(b.date)).pop()
  return last?.kg ?? DEFAULT_BODYWEIGHT
}

export function milestoneTarget(m: Milestone, bw: number): number {
  return m.kg ?? roundTo(m.bw! * bw, 2.5)
}

export interface Best {
  /** Zwaarste werkset (gewicht, niet-assisted) */
  maxWeight: number | null
  /** Minste assistentie (pull-up assisted) */
  minAssist: number | null
}

export function bestFor(sessions: Session[], exId: string): Best {
  let maxWeight: number | null = null
  let minAssist: number | null = null
  for (const s of sessions) {
    if (s.status !== 'done') continue
    for (const e of s.entries) {
      if (e.exerciseId !== exId) continue
      const mode = modeOf(e.exerciseId, e.assist)
      for (const x of workSets(e.sets)) {
        if (x.weight == null) continue
        if (mode === 'assist') minAssist = minAssist == null ? x.weight : Math.min(minAssist, x.weight)
        else if (mode === 'weight') maxWeight = maxWeight == null ? x.weight : Math.max(maxWeight, x.weight)
      }
    }
  }
  return { maxWeight, minAssist }
}

export function isReached(m: Milestone, best: Best, bw: number): boolean {
  const t = milestoneTarget(m, bw)
  if (m.kind === 'assist') {
    // Een verzwaarde pull-up telt ook als "zonder hulp"
    return (best.minAssist != null && best.minAssist <= t) || best.maxWeight != null
  }
  return best.maxWeight != null && best.maxWeight >= t
}

/** Voortgang naar een mijlpaal (0–1). */
export function milestoneProgress(m: Milestone, best: Best, bw: number, assistStart = 21): number {
  const t = milestoneTarget(m, bw)
  if (isReached(m, best, bw)) return 1
  if (m.kind === 'assist') {
    if (best.minAssist == null) return 0
    const start = Math.max(assistStart, best.minAssist)
    return start === t ? 0 : Math.max(0, Math.min(1, (start - best.minAssist) / (start - t)))
  }
  return best.maxWeight == null || t === 0 ? 0 : Math.max(0, Math.min(1, best.maxWeight / t))
}

export function reachedSet(sessions: Session[], bw: number): Set<string> {
  const out = new Set<string>()
  for (const ex of MILESTONE_EXERCISES) {
    const best = bestFor(sessions, ex)
    for (const m of MILESTONES.filter((x) => x.ex === ex)) if (isReached(m, best, bw)) out.add(m.id)
  }
  return out
}

/** De eerstvolgende mijlpaal voor een oefening (of null als alles gehaald is / geen mijlpalen). */
export function nextMilestone(sessions: Session[], exId: string, bw: number): { m: Milestone; target: number; best: Best; gap: string } | null {
  const best = bestFor(sessions, exId)
  const m = MILESTONES.find((x) => x.ex === exId && !isReached(x, best, bw))
  if (!m) return null
  const target = milestoneTarget(m, bw)
  let gap = ''
  if (m.kind === 'assist') gap = best.minAssist != null ? `nog ${fmtNum(best.minAssist - target)} kg minder hulp` : ''
  else gap = best.maxWeight != null ? `nog ${fmtNum(Math.max(0, target - best.maxWeight))} kg` : ''
  return { m, target, best, gap }
}

// ---------- Badges ----------

export type BadgeId =
  | 'first'
  | 'total-10'
  | 'total-50'
  | 'total-100'
  | 'perfect-week'
  | 'streak-4'
  | 'streak-8'
  | 'pr-1'
  | 'pr-10'
  | 'pr-25'
  | 'early'
  | 'late'
  | 'comeback'
  | 'deload'
  | 'season'
  | 'painfree'
  | 'light'
  | 'duo'
  | 'duo-10'

export interface BadgeDef {
  id: BadgeId
  title: string
  desc: string
}

export const BADGES: BadgeDef[] = [
  { id: 'first', title: 'De eerste stap', desc: 'Je eerste training afgerond' },
  { id: 'total-10', title: 'Op dreef', desc: '10 trainingen' },
  { id: 'total-50', title: 'Vaste klant', desc: '50 trainingen' },
  { id: 'total-100', title: 'Honderdclub', desc: '100 trainingen' },
  { id: 'perfect-week', title: 'Perfecte week', desc: 'Alle trainingen van je schema in één week' },
  { id: 'streak-4', title: 'Een maand sterk', desc: '4 weken op rij getraind' },
  { id: 'streak-8', title: 'Onstuitbaar', desc: '8 weken op rij getraind' },
  { id: 'pr-1', title: 'Eerste record', desc: 'Je eerste persoonlijk record' },
  { id: 'pr-10', title: 'Recordjager', desc: '10 persoonlijke records' },
  { id: 'pr-25', title: 'Recordmachine', desc: '25 persoonlijke records' },
  { id: 'early', title: 'Vroege vogel', desc: 'Training gestart vóór 8 uur' },
  { id: 'late', title: 'Nachtuil', desc: 'Training gestart na 21 uur' },
  { id: 'comeback', title: 'Comeback', desc: 'Terug na 10 dagen of meer pauze' },
  { id: 'deload', title: 'Slim herstellen', desc: 'Een deload-training afgerond' },
  { id: 'season', title: 'Seizoen voltooid', desc: 'Elke week van een cyclus getraind' },
  { id: 'painfree', title: 'Pijnvrij', desc: '12 trainingen op rij zonder pijnmelding' },
  { id: 'light', title: 'Luisteren naar je lijf', desc: 'Een lichtere dag gekozen bij weinig energie' },
  { id: 'duo', title: 'Trainingsmaatje', desc: 'Samen met iemand getraind' },
  { id: 'duo-10', title: 'Onafscheidelijk', desc: '10 keer samen getraind' },
]

/** Wanneer (datum) je elke badge verdiende. Alleen verdiende badges staan in de map. */
export function earnedBadges(all: Session[]): Map<BadgeId, string> {
  const done = all.filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt)
  const out = new Map<BadgeId, string>()
  const give = (id: BadgeId, date: string) => {
    if (!out.has(id)) out.set(id, date)
  }
  const weeks = new Map<string, number>()
  const cycleWeeks = new Map<number, Set<number>>()
  let prs = 0
  let painFree = 0
  let duos = 0
  done.forEach((s, i) => {
    const n = i + 1
    give('first', s.date)
    if (n >= 10) give('total-10', s.date)
    if (n >= 50) give('total-50', s.date)
    if (n >= 100) give('total-100', s.date)

    const wk = toISO(mondayOf(parseISO(s.date)))
    weeks.set(wk, (weeks.get(wk) ?? 0) + 1)
    if ((weeks.get(wk) ?? 0) >= Math.max(2, WORKOUTS.length)) give('perfect-week', s.date)
    // Weken op rij tot en met deze week
    let streak = 0
    let m = parseISO(wk)
    while (weeks.has(toISO(m))) {
      streak++
      m = addDays(m, -7)
    }
    if (streak >= 4) give('streak-4', s.date)
    if (streak >= 8) give('streak-8', s.date)

    const before = done.slice(0, i)
    for (const e of s.entries) if (prIndex(e, before) >= 0) prs++
    if (prs >= 1) give('pr-1', s.date)
    if (prs >= 10) give('pr-10', s.date)
    if (prs >= 25) give('pr-25', s.date)

    const h = new Date(s.startedAt).getHours()
    if (h < 8) give('early', s.date)
    if (h >= 21) give('late', s.date)
    const prev = done[i - 1]
    if (prev && daysBetween(parseISO(prev.date), parseISO(s.date)) >= 10) give('comeback', s.date)
    if (s.deload) give('deload', s.date)
    if (s.checkin?.light) give('light', s.date)

    const cw = cycleWeeks.get(s.cycle) ?? new Set<number>()
    cw.add(s.week)
    cycleWeeks.set(s.cycle, cw)
    if (cw.size >= 8) give('season', s.date)

    painFree = s.entries.some((e) => e.pain?.length) ? 0 : painFree + 1
    if (painFree >= 12) give('painfree', s.date)

    if (s.duo) {
      duos++
      give('duo', s.date)
      if (duos >= 10) give('duo-10', s.date)
    }
  })
  return out
}

// ---------- Seizoenen ----------

export interface SeasonStats {
  cycle: number
  sessions: Session[]
  workSets: number
  prs: number
  from: string | null
  to: string | null
  /** Vooruitgang van de hoofdlifts: zwaarste set begin → einde van het seizoen */
  lifts: { ex: string; name: string; from: number; to: number; assist: boolean }[]
  milestones: string[]
  badges: BadgeId[]
}

const SEASON_LIFTS = ['bench', 'pullup', 'leg-press', 'hip-thrust']

export function seasonStats(all: Session[], cycle: number, bw: number): SeasonStats {
  const done = all.filter((s) => s.status === 'done').sort((a, b) => a.startedAt - b.startedAt)
  const inSeason = done.filter((s) => s.cycle === cycle)
  const before = done.filter((s) => s.cycle < cycle)
  let prs = 0
  for (const s of inSeason) {
    const prior = done.filter((x) => x.startedAt < s.startedAt)
    for (const e of s.entries) if (prIndex(e, prior) >= 0) prs++
  }
  const lifts: SeasonStats['lifts'] = []
  for (const ex of SEASON_LIFTS) {
    const vals: { v: number; assist: boolean }[] = []
    for (const s of inSeason) {
      for (const e of s.entries) {
        if (e.exerciseId !== ex) continue
        const mode = modeOf(e.exerciseId, e.assist)
        const ws = workSets(e.sets).filter((x) => x.weight != null)
        if (!ws.length) continue
        const v = mode === 'assist' ? Math.min(...ws.map((x) => x.weight!)) : Math.max(...ws.map((x) => x.weight!))
        vals.push({ v, assist: mode === 'assist' })
      }
    }
    if (vals.length >= 2 && vals[0].assist === vals[vals.length - 1].assist) {
      lifts.push({ ex, name: exerciseName(ex), from: vals[0].v, to: vals[vals.length - 1].v, assist: vals[0].assist })
    }
  }
  const reachedBefore = reachedSet(before, bw)
  const reachedAfter = reachedSet([...before, ...inSeason], bw)
  const milestones = MILESTONES.filter((m) => reachedAfter.has(m.id) && !reachedBefore.has(m.id)).map((m) => m.title)
  const from = inSeason[0]?.date ?? null
  const to = inSeason[inSeason.length - 1]?.date ?? null
  const earned = earnedBadges(done)
  const badges = [...earned.entries()].filter(([, d]) => from && to && d >= from && d <= to).map(([id]) => id)
  return {
    cycle,
    sessions: inSeason,
    workSets: inSeason.reduce((a, s) => a + s.entries.reduce((b, e) => b + workSets(e.sets).length, 0), 0),
    prs,
    from,
    to,
    lifts,
    milestones,
    badges,
  }
}

/** Seizoensdoelen voor de huidige cyclus. */
export const SEASON_GOALS = { sessions: 36, prs: 8 }
