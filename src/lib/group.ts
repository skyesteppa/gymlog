// Groepsspel: groepsreeks, duel van de week en weekoverzicht. Alles berekend uit de gedeelde trainingen.
import { addDays, daysBetween, mondayOf, parseISO, toISO } from './dates'

export const WEEK_GOAL = 3 // trainingen per persoon per week voor de groepsreeks

export interface GActivity {
  id: number
  user_id: string
  payload: { date: string; prs: string[]; duo?: string }
}
export interface GMember {
  id: string
  name: string
  joined_at?: string
}

const weekOf = (iso: string) => toISO(mondayOf(parseISO(iso)))

function countsPerWeek(acts: GActivity[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>()
  for (const a of acts) {
    const w = weekOf(a.payload.date)
    const m = out.get(w) ?? new Map<string, number>()
    m.set(a.user_id, (m.get(a.user_id) ?? 0) + 1)
    out.set(w, m)
  }
  return out
}

/** Wie telt mee in een week: leden die vóór het einde van die week lid werden. */
function membersIn(members: GMember[], weekStart: string): GMember[] {
  const end = toISO(addDays(parseISO(weekStart), 7))
  return members.filter((m) => !m.joined_at || m.joined_at.slice(0, 10) < end)
}

export interface Streak {
  /** Aantal volle weken op rij waarin iedereen het doel haalde */
  weeks: number
  /** Status deze week per lid */
  thisWeek: { id: string; count: number; done: boolean; joker?: boolean }[]
  /** Iedereen deze week al binnen? */
  thisWeekDone: boolean
}

/**
 * Groepsreeks. jokers = "userId|maandag": wie een joker inzette (ziek, op reis), telt die week als gehaald.
 */
export function groupStreak(acts: GActivity[], members: GMember[], today = new Date(), jokers: Set<string> = new Set()): Streak {
  const per = countsPerWeek(acts)
  const thisMon = toISO(mondayOf(today))
  const cur = per.get(thisMon) ?? new Map()
  const ok = (id: string, week: string, c: Map<string, number>) => (c.get(id) ?? 0) >= WEEK_GOAL || jokers.has(`${id}|${week}`)
  const thisWeek = members.map((m) => ({ id: m.id, count: cur.get(m.id) ?? 0, done: ok(m.id, thisMon, cur), joker: jokers.has(`${m.id}|${thisMon}`) }))
  const thisWeekDone = thisWeek.length > 0 && thisWeek.every((x) => x.done)
  let weeks = 0
  let w = addDays(parseISO(thisMon), -7)
  for (let i = 0; i < 104; i++) {
    const key = toISO(w)
    const inWeek = membersIn(members, key)
    if (!inWeek.length) break
    const c = per.get(key) ?? new Map()
    if (!inWeek.every((m) => ok(m.id, key, c))) break
    weeks++
    w = addDays(w, -7)
  }
  return { weeks: weeks + (thisWeekDone ? 1 : 0), thisWeek, thisWeekDone }
}

/** Weeknummer sinds een vaste maandag, voor de duel-rotatie. */
export function weekIndex(d = new Date()): number {
  return Math.floor(daysBetween(parseISO('2024-01-01'), mondayOf(d)) / 7)
}

/** Koppels voor de week (round robin): elke week tegen iemand anders. null = vrije week. */
export function duelPairs(memberIds: string[], week: number): [string, string | null][] {
  const ids = [...memberIds].sort()
  if (ids.length < 2) return ids.map((i) => [i, null])
  const list: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids]
  const n = list.length
  const r = week % (n - 1)
  // Cirkelmethode: eerste vast, de rest draait
  const rot = [list[0], ...list.slice(1).map((_, i) => list[1 + ((i + r) % (n - 1))])]
  const pairs: [string, string | null][] = []
  for (let i = 0; i < n / 2; i++) {
    const a = rot[i]
    const b = rot[n - 1 - i]
    if (a == null && b != null) pairs.push([b, null])
    else if (a != null) pairs.push([a, b])
  }
  return pairs
}

export interface DuelScore {
  id: string
  workouts: number
  prs: number
}

export function weekScores(acts: GActivity[], weekStart: string): Map<string, DuelScore> {
  const end = toISO(addDays(parseISO(weekStart), 6))
  const out = new Map<string, DuelScore>()
  for (const a of acts) {
    if (a.payload.date < weekStart || a.payload.date > end) continue
    const s = out.get(a.user_id) ?? { id: a.user_id, workouts: 0, prs: 0 }
    s.workouts++
    s.prs += a.payload.prs.length
    out.set(a.user_id, s)
  }
  return out
}

/** Wint a? 1 = a, -1 = b, 0 = gelijk. Eerst trainingen, dan records. */
export function compareDuel(a?: DuelScore, b?: DuelScore): number {
  const aw = a?.workouts ?? 0
  const bw = b?.workouts ?? 0
  if (aw !== bw) return aw > bw ? 1 : -1
  const ap = a?.prs ?? 0
  const bp = b?.prs ?? 0
  if (ap !== bp) return ap > bp ? 1 : -1
  return 0
}

/** Winnaars van de duels van vorige week (dragen deze week de kroon). */
export function lastWeekChampions(acts: GActivity[], memberIds: string[], today = new Date()): Set<string> {
  const prevMon = toISO(addDays(mondayOf(today), -7))
  const sc = weekScores(acts, prevMon)
  const out = new Set<string>()
  for (const [a, b] of duelPairs(memberIds, weekIndex(addDays(mondayOf(today), -7)))) {
    if (!b) continue
    const c = compareDuel(sc.get(a), sc.get(b))
    if (c > 0 && (sc.get(a)?.workouts ?? 0) > 0) out.add(a)
    if (c < 0 && (sc.get(b)?.workouts ?? 0) > 0) out.add(b)
  }
  return out
}

export interface WeekRecap {
  mvp: { id: string; workouts: number }[]
  recordKing: { id: string; prs: number } | null
  duos: string[]
}

/** Weekoverzicht van vorige week: meeste trainingen, meeste records, samen getraind. */
export function lastWeekRecap(acts: GActivity[], today = new Date()): WeekRecap {
  const prevMon = toISO(addDays(mondayOf(today), -7))
  const sc = [...weekScores(acts, prevMon).values()]
  const max = Math.max(0, ...sc.map((s) => s.workouts))
  const mvp = max ? sc.filter((s) => s.workouts === max).map((s) => ({ id: s.id, workouts: s.workouts })) : []
  const rk = [...sc].sort((a, b) => b.prs - a.prs)[0]
  const end = toISO(addDays(parseISO(prevMon), 6))
  const duos = [...new Set(acts.filter((a) => a.payload.duo && a.payload.date >= prevMon && a.payload.date <= end).map((a) => a.payload.duo!))]
  return { mvp, recordKing: rk && rk.prs > 0 ? { id: rk.id, prs: rk.prs } : null, duos }
}
