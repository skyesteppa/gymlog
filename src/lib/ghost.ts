// "Ghost": wat deden je vrienden laatst op deze oefening? (uit de bewaarde groepsgegevens, werkt ook offline)
import { readGhostCache } from './cloud'

export interface Ghost {
  name: string
  emoji: string
  weight: number
  reps: number
  date: string
}

export function ghostsFor(exId: string, max = 2): Ghost[] {
  const c = readGhostCache()
  if (!c) return []
  const out: Ghost[] = []
  for (const m of c.members) {
    if (m.id === c.me) continue
    const a = c.acts.find((x) => x.user_id === m.id && x.top?.[exId])
    if (!a) continue
    const [weight, reps] = a.top![exId]
    out.push({ name: m.name, emoji: m.emoji, weight, reps, date: a.date })
  }
  return out.sort((a, b) => b.weight * (1 + b.reps / 30) - a.weight * (1 + a.reps / 30) || b.reps - a.reps).slice(0, max)
}
