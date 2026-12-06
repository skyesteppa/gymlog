// Wekelijkse thema-uitdaging (elke week een ander thema) en de teamopdracht voor twee.
// Eerlijk: waar het kan, telt je vooruitgang t.o.v. jezelf, niet wie het zwaarst tilt.
import { addDays, mondayOf, parseISO, toISO } from './dates'
import { duelPairs, weekIndex, WEEK_GOAL } from './group'

export interface TActivity {
  id: number
  user_id: string
  payload: {
    date: string
    sets: number
    prs: string[]
    duo?: string
    muscles?: Record<string, number>
    hour?: number
    perWeek?: number
  }
}

export interface Theme {
  id: string
  emoji: string
  title: string
  desc: string
  /** Hoe de score getoond wordt */
  fmt: (v: number) => string
  /** Score van één lid voor één week */
  score: (week: TActivity[], before: TActivity[], all: TActivity[]) => number
}

const LEGS = ['quads', 'hamstrings', 'billen', 'kuiten']
const pct = (v: number) => `${Math.round(v)}%`
const n = (word: string, plural: string) => (v: number) => `${Math.round(v)} ${Math.round(v) === 1 ? word : plural}`

export const THEMES: Theme[] = [
  {
    id: 'meer',
    emoji: '📈',
    title: 'Beter dan jezelf',
    desc: 'Meer sets dan je eigen gemiddelde van de vorige 4 weken. Iedereen kan winnen.',
    fmt: pct,
    score: (week, before) => {
      const sets = week.reduce((a, x) => a + x.payload.sets, 0)
      if (!sets) return 0
      const weeks = new Map<string, number>()
      for (const x of before) {
        const w = toISO(mondayOf(parseISO(x.payload.date)))
        weeks.set(w, (weeks.get(w) ?? 0) + x.payload.sets)
      }
      const vals = [...weeks.values()]
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0
      return avg ? (sets / avg) * 100 : 100
    },
  },
  {
    id: 'records',
    emoji: '🏆',
    title: 'Recordjacht',
    desc: 'Wie zet deze week de meeste nieuwe records neer?',
    fmt: n('record', 'records'),
    score: (week) => week.reduce((a, x) => a + x.payload.prs.length, 0),
  },
  {
    id: 'vroeg',
    emoji: '🌅',
    title: 'Vroege vogel',
    desc: 'Trainingen die starten vóór 10 uur.',
    fmt: n('training', 'trainingen'),
    score: (week) => week.filter((x) => x.payload.hour != null && x.payload.hour < 10).length,
  },
  {
    id: 'benen',
    emoji: '🦵',
    title: 'Benenweek',
    desc: 'Sets voor benen en billen. Skip leg day niet!',
    fmt: n('set', 'sets'),
    score: (week) => week.reduce((a, x) => a + LEGS.reduce((b, m) => b + (x.payload.muscles?.[m] ?? 0), 0), 0),
  },
  {
    id: 'trouw',
    emoji: '✅',
    title: 'Trouw aan je schema',
    desc: 'Hoeveel van de trainingen in je eigen schema deed je? 100% = alles.',
    fmt: pct,
    score: (week) => {
      if (!week.length) return 0
      const goal = week[0].payload.perWeek ?? WEEK_GOAL
      return Math.min(100, (week.length / Math.max(1, goal)) * 100)
    },
  },
  {
    id: 'samen',
    emoji: '🤝',
    title: 'Samen sterk',
    desc: 'Trainingen samen met iemand, of op dezelfde dag als een groepslid.',
    fmt: n('keer', 'keer'),
    score: (week, _b, all) => week.filter((x) => x.payload.duo || all.some((o) => o.user_id !== x.user_id && o.payload.date === x.payload.date)).length,
  },
]

export function themeOf(monday: Date): Theme {
  return THEMES[weekIndex(monday) % THEMES.length]
}

export interface ThemeRow {
  id: string
  score: number
}

/** Ranglijst van een thema voor de week die op `monday` begint. */
export function themeRanking(acts: TActivity[], memberIds: string[], monday: Date): { theme: Theme; rows: ThemeRow[]; winners: string[] } {
  const theme = themeOf(monday)
  const start = toISO(monday)
  const end = toISO(addDays(monday, 6))
  const from4 = toISO(addDays(monday, -28))
  const weekActs = acts.filter((a) => a.payload.date >= start && a.payload.date <= end)
  const rows = memberIds
    .map((id) => {
      const mine = weekActs.filter((a) => a.user_id === id)
      const before = acts.filter((a) => a.user_id === id && a.payload.date >= from4 && a.payload.date < start)
      return { id, score: theme.score(mine, before, weekActs) }
    })
    .sort((a, b) => b.score - a.score)
  const best = rows[0]?.score ?? 0
  const winners = best > 0 ? rows.filter((r) => Math.abs(r.score - best) < 0.5).map((r) => r.id) : []
  return { theme, rows, winners }
}

// ---------- Teamopdracht: elke week twee leden met een gezamenlijk doel ----------

export const QUEST_GOAL = WEEK_GOAL * 2 + 1

export interface Quest {
  a: string
  b: string | null
  /** Samen gedaan */
  count: number
  goal: number
  done: boolean
}

/** Koppels voor de teamopdracht (andere koppels dan het duel, waar mogelijk). */
export function questPairs(memberIds: string[], monday: Date): [string, string | null][] {
  return duelPairs(memberIds, weekIndex(monday) + 3)
}

export function quests(acts: TActivity[], memberIds: string[], monday: Date): Quest[] {
  const start = toISO(monday)
  const end = toISO(addDays(monday, 6))
  const cnt = (id: string) => acts.filter((x) => x.user_id === id && x.payload.date >= start && x.payload.date <= end).length
  return questPairs(memberIds, monday).map(([a, b]) => {
    const goal = b ? QUEST_GOAL : WEEK_GOAL + 1
    const count = cnt(a) + (b ? cnt(b) : 0)
    return { a, b, count, goal, done: count >= goal }
  })
}

/** Hoeveel weken (voorbije) iemand een teamopdracht en een thema won. */
export function honors(acts: TActivity[], memberIds: string[], uid: string, weeks = 26, today = new Date()): { quests: number; themes: number } {
  let q = 0
  let t = 0
  for (let i = 1; i <= weeks; i++) {
    const mon = addDays(mondayOf(today), -7 * i)
    if (quests(acts, memberIds, mon).some((x) => x.done && (x.a === uid || x.b === uid))) q++
    if (themeRanking(acts, memberIds, mon).winners.includes(uid)) t++
  }
  return { quests: q, themes: t }
}
