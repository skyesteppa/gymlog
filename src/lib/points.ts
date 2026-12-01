// Puntensysteem voor de groep. Beloont regelmaat, records en elkaar aanmoedigen,
// maar NIET zoveel mogelijk sets (dat zou overtraining en blessures uitlokken).
import { mondayOf, parseISO, toISO } from './dates'

export const POINTS = {
  workout: 10, // training afgerond (een lichte dag telt even zwaar: luisteren naar je lichaam is slim)
  pr: 5, // per nieuw record
  prMaxPerWorkout: 3,
  week4: 20, // weekbonus bij 4 trainingen
  week5: 10, // extra bij 5 trainingen
  cheer: 1, // per reactie die je geeft aan iemand anders
  cheerMaxPerWeek: 10,
}

export interface PointsActivity {
  id: number
  user_id: string
  payload: { date: string; prs: string[] }
}
export interface PointsReaction {
  activity_id: number
  user_id: string
}

export interface Score {
  total: number
  workouts: number
  prs: number
  weekBonus: number
  cheers: number
}

const weekOf = (iso: string) => toISO(mondayOf(parseISO(iso)))

/** Punten per persoon. `from`/`to` (YYYY-MM-DD) beperken tot een periode (bv. deze week). */
export function scores(activities: PointsActivity[], reactions: PointsReaction[], from = '0000-00-00', to = '9999-99-99'): Map<string, Score> {
  const out = new Map<string, Score>()
  const get = (u: string) => {
    let s = out.get(u)
    if (!s) out.set(u, (s = { total: 0, workouts: 0, prs: 0, weekBonus: 0, cheers: 0 }))
    return s
  }
  const inRange = (d: string) => d >= from && d <= to

  // Trainingen en records
  const perWeek = new Map<string, number>() // user|week → aantal trainingen
  for (const a of activities) {
    if (!inRange(a.payload.date)) continue
    const s = get(a.user_id)
    s.workouts += POINTS.workout
    s.prs += Math.min(a.payload.prs.length, POINTS.prMaxPerWorkout) * POINTS.pr
    const k = `${a.user_id}|${weekOf(a.payload.date)}`
    perWeek.set(k, (perWeek.get(k) ?? 0) + 1)
  }
  // Weekbonus
  for (const [k, n] of perWeek) {
    const s = get(k.split('|')[0])
    if (n >= 4) s.weekBonus += POINTS.week4
    if (n >= 5) s.weekBonus += POINTS.week5
  }
  // Aanmoedigen: reacties op trainingen van anderen (max per week)
  const byId = new Map(activities.map((a) => [a.id, a]))
  const cheersPerWeek = new Map<string, number>()
  for (const r of reactions) {
    const a = byId.get(r.activity_id)
    if (!a || a.user_id === r.user_id || !inRange(a.payload.date)) continue
    const k = `${r.user_id}|${weekOf(a.payload.date)}`
    const n = cheersPerWeek.get(k) ?? 0
    if (n >= POINTS.cheerMaxPerWeek) continue
    cheersPerWeek.set(k, n + 1)
    get(r.user_id).cheers += POINTS.cheer
  }
  for (const s of out.values()) s.total = s.workouts + s.prs + s.weekBonus + s.cheers
  return out
}

/** Punten die één training opleverde (zonder weekbonus). */
export function activityPoints(prs: number): number {
  return POINTS.workout + Math.min(prs, POINTS.prMaxPerWorkout) * POINTS.pr
}

export const LEVELS = [
  { min: 0, name: 'Starter', emoji: '🌱' },
  { min: 100, name: 'Brons', emoji: '🥉' },
  { min: 300, name: 'Zilver', emoji: '🥈' },
  { min: 700, name: 'Goud', emoji: '🥇' },
  { min: 1500, name: 'Platina', emoji: '💎' },
  { min: 3000, name: 'Legende', emoji: '👑' },
]

export function levelOf(points: number) {
  let i = 0
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1].min) i++
  const cur = LEVELS[i]
  const next = LEVELS[i + 1]
  const pct = next ? Math.round(((points - cur.min) / (next.min - cur.min)) * 100) : 100
  return { ...cur, next, pct }
}
