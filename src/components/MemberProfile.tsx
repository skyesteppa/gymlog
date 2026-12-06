// Profiel van een groepslid: cijfers, kalender, records, badges en eretitels.
import { Crown, Flame, Hand, ShieldCheck } from 'lucide-react'
import type { GroupData } from '../lib/cloud'
import { workoutLabel } from '../lib/cloud'
import { addDays, mondayOf, parseISO, toISO } from '../lib/dates'
import { compareDuel, duelPairs, weekIndex, weekScores, WEEK_GOAL } from '../lib/group'
import { honors } from '../lib/themes'
import { Avatar } from './Avatar'
import { relDay } from './GroupFeed'
import { Btn, cx, Sheet } from './ui'

const monthFmt = new Intl.DateTimeFormat('nl-BE', { month: 'long', year: 'numeric' })

export function MemberProfile({
  data,
  uid,
  onClose,
  onPoke,
}: {
  data: GroupData
  uid: string
  onClose: () => void
  onPoke: (to: string, kind: 'cheer' | 'nudge', name: string) => void
}) {
  const m = data.members.find((x) => x.id === uid)
  if (!m) return null
  const me = uid === data.me
  const acts = data.activities.filter((a) => a.user_id === uid)
  const ids = data.members.map((x) => x.id)
  const month = toISO(new Date()).slice(0, 7)
  const thisMonth = acts.filter((a) => a.payload.date.startsWith(month)).length

  // Weken op rij met minstens het weekdoel (of een joker)
  const jokers = new Set(data.jokers.filter((j) => j.user_id === uid).map((j) => j.week))
  let streak = 0
  for (let i = 0; i < 104; i++) {
    const mon = addDays(mondayOf(new Date()), -7 * i)
    const key = toISO(mon)
    const end = toISO(addDays(mon, 6))
    const c = acts.filter((a) => a.payload.date >= key && a.payload.date <= end).length
    if (c >= WEEK_GOAL || jokers.has(key)) streak++
    else if (i > 0) break
  }

  // Gemiddeld per week (laatste 8 weken)
  const from8 = toISO(addDays(mondayOf(new Date()), -56))
  const avg = acts.filter((a) => a.payload.date >= from8).length / 8

  // Favoriete training
  const fav = new Map<string, number>()
  for (const a of acts) fav.set(workoutLabel(a.payload), (fav.get(workoutLabel(a.payload)) ?? 0) + 1)
  const favorite = [...fav.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]

  // Duels gewonnen (laatste 26 weken)
  let duels = 0
  for (let i = 1; i <= 26; i++) {
    const mon = addDays(mondayOf(new Date()), -7 * i)
    const sc = weekScores(data.activities, toISO(mon))
    for (const [a, b] of duelPairs(ids, weekIndex(mon))) {
      if (!b || (a !== uid && b !== uid)) continue
      const other = a === uid ? b : a
      if (compareDuel(sc.get(uid), sc.get(other)) > 0 && (sc.get(uid)?.workouts ?? 0) > 0) duels++
    }
  }
  const h = honors(data.activities, ids, uid)

  // Kalender: laatste 12 weken
  const days = new Set(acts.map((a) => a.payload.date))
  const start = addDays(mondayOf(new Date()), -7 * 11)
  const weeks = Array.from({ length: 12 }, (_, w) => Array.from({ length: 7 }, (_, d) => toISO(addDays(start, w * 7 + d))))
  const today = toISO(new Date())

  const records = acts.flatMap((a) => a.payload.prs.map((pr) => ({ pr, date: a.payload.date }))).slice(0, 8)
  const badges = acts.flatMap((a) => (a.payload.badges ?? []).map((b) => ({ b, date: a.payload.date })))
  const isAdmin = data.group.created_by === uid
  const live = data.live.find((l) => l.user_id === uid)

  return (
    <Sheet open title={me ? 'Jouw profiel' : m.name} onClose={onClose}>
      <div className="flex items-center gap-3">
        <Avatar p={m} size={64} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-2xl font-black">{m.name}</div>
          <div className="text-sm text-mute">
            {m.joined_at ? `Lid sinds ${monthFmt.format(parseISO(m.joined_at.slice(0, 10)))}` : 'Lid'}
            {live ? ' · traint nu 💪' : ''}
          </div>
          {isAdmin && (
            <div className="flex items-center gap-1 text-xs font-bold text-acc">
              <ShieldCheck size={13} /> beheerder
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-2">
        {[
          { v: acts.length, l: 'totaal' },
          { v: thisMonth, l: 'deze maand' },
          { v: streak, l: 'weken op rij' },
          { v: avg.toFixed(1).replace('.', ','), l: 'per week' },
        ].map((x) => (
          <div key={x.l} className="rounded-2xl bg-card2 p-2 text-center">
            <div className="text-xl font-black">{x.v}</div>
            <div className="text-[11px] leading-tight font-semibold text-mute">{x.l}</div>
          </div>
        ))}
      </div>

      {(duels > 0 || h.themes > 0 || h.quests > 0 || favorite) && (
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {favorite && <span className="rounded-full bg-card2 px-3 py-1 font-semibold">❤️ {favorite}</span>}
          {duels > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-[#facc15]/25 px-3 py-1 font-semibold">
              <Crown size={14} /> {duels}× duel gewonnen
            </span>
          )}
          {h.themes > 0 && <span className="rounded-full bg-card2 px-3 py-1 font-semibold">🏅 {h.themes}× themawinnaar</span>}
          {h.quests > 0 && <span className="rounded-full bg-card2 px-3 py-1 font-semibold">🤝 {h.quests}× teamopdracht</span>}
        </div>
      )}

      <div className="mt-4 mb-1 text-sm font-bold tracking-wider text-mute uppercase">Laatste 12 weken</div>
      <div className="flex gap-1">
        {weeks.map((w, i) => (
          <div key={i} className="flex flex-1 flex-col gap-1">
            {w.map((d) => (
              <div key={d} className={cx('aspect-square rounded-[4px]', days.has(d) ? 'bg-brand' : d > today ? 'bg-transparent' : 'bg-card2')} title={d} />
            ))}
          </div>
        ))}
      </div>

      {records.length > 0 && (
        <>
          <div className="mt-4 mb-1 text-sm font-bold tracking-wider text-mute uppercase">Records</div>
          <div className="flex flex-col gap-1">
            {records.map((r, i) => (
              <div key={i} className="flex items-center justify-between gap-2 text-sm">
                <span className="font-semibold">🏆 {r.pr}</span>
                <span className="shrink-0 text-xs text-mute">{relDay(r.date)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {badges.length > 0 && (
        <>
          <div className="mt-4 mb-1 text-sm font-bold tracking-wider text-mute uppercase">Badges</div>
          <div className="flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <span key={i} className="bg-brand rounded-full px-3 py-1 text-sm font-bold text-white">
                🏅 {b.b}
              </span>
            ))}
          </div>
        </>
      )}

      {!me && (
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Btn variant="primary" onClick={() => onPoke(uid, 'cheer', m.name)}>
            <span className="flex items-center justify-center gap-1.5">
              <Flame size={16} /> Moedig aan
            </span>
          </Btn>
          <Btn onClick={() => onPoke(uid, 'nudge', m.name)}>
            <span className="flex items-center justify-center gap-1.5">
              <Hand size={16} /> Por
            </span>
          </Btn>
        </div>
      )}
    </Sheet>
  )
}
