import { useState } from 'react'
import {
  Award,
  CalendarCheck,
  CalendarHeart,
  Crown,
  Flame,
  Footprints,
  HeartPulse,
  Leaf,
  Lock,
  Medal,
  Moon,
  Repeat,
  Rocket,
  Sparkles,
  Star,
  Sunrise,
  Target,
  Trophy,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { exerciseName } from '../data/exercises'
import type { Session } from '../db'
import {
  BADGES,
  bestFor,
  isReached,
  MILESTONE_EXERCISES,
  MILESTONES,
  milestoneProgress,
  milestoneTarget,
  SEASON_GOALS,
  type BadgeId,
  type SeasonStats,
} from '../lib/achievements'
import { fmtShort } from '../lib/dates'
import { fmtNum } from '../lib/format'
import { Ring } from './Icons'
import { Card, cx, Sheet } from './ui'

export const BADGE_ICON: Record<BadgeId, LucideIcon> = {
  first: Footprints,
  'total-10': Star,
  'total-50': Medal,
  'total-100': Crown,
  'perfect-week': CalendarCheck,
  'streak-4': Flame,
  'streak-8': Rocket,
  'pr-1': Trophy,
  'pr-10': Award,
  'pr-25': Sparkles,
  early: Sunrise,
  late: Moon,
  comeback: Repeat,
  deload: Leaf,
  season: CalendarHeart,
  painfree: HeartPulse,
  light: Leaf,
  duo: Users,
  'duo-10': Users,
}

export function BadgeIcon({ id, earned, size = 56 }: { id: BadgeId; earned: boolean; size?: number }) {
  const Icon = BADGE_ICON[id]
  return (
    <span
      className={cx('relative flex items-center justify-center rounded-full', earned ? 'bg-brand shadow-glow text-white' : 'bg-card2 text-mute/60')}
      style={{ width: size, height: size }}
    >
      <Icon size={size * 0.46} strokeWidth={2.2} />
      {!earned && (
        <span className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-card text-mute ring-2 ring-card">
          <Lock size={11} strokeWidth={2.6} />
        </span>
      )}
    </span>
  )
}

/** Raster met alle badges; verdiende in kleur, de rest grijs met een slotje. */
export function BadgeGrid({ earned, limit }: { earned: Map<BadgeId, string>; limit?: number }) {
  const list = [...BADGES].sort((a, b) => Number(earned.has(b.id)) - Number(earned.has(a.id)))
  const shown = limit ? list.slice(0, limit) : list
  return (
    <div className="grid grid-cols-3 gap-3">
      {shown.map((b) => {
        const d = earned.get(b.id)
        return (
          <div key={b.id} className="flex flex-col items-center text-center">
            <BadgeIcon id={b.id} earned={!!d} />
            <div className={cx('mt-1.5 text-sm leading-tight font-extrabold', !d && 'text-mute')}>{b.title}</div>
            <div className="text-xs leading-tight text-mute">{d ? fmtShort(d) : b.desc}</div>
          </div>
        )
      })}
    </div>
  )
}

/** Mijlpalen per oefening met een balk naar de volgende. */
export function MilestoneList({ sessions, bw, assistStart }: { sessions: Session[]; bw: number; assistStart: number }) {
  const [all, setAll] = useState(false)
  // Eerst de mijlpalen waar je het dichtst bij bent (en die je al logde)
  const order = MILESTONE_EXERCISES.map((ex) => {
    const best = bestFor(sessions, ex)
    const next = MILESTONES.filter((m) => m.ex === ex).find((m) => !isReached(m, best, bw))
    const logged = best.maxWeight != null || best.minAssist != null
    return { ex, score: (logged ? 1 : 0) + (next ? milestoneProgress(next, best, bw, assistStart) : -1) }
  })
    .sort((a, b) => b.score - a.score)
    .map((x) => x.ex)
  const shown = all ? order : order.slice(0, 3)
  return (
    <div className="flex flex-col gap-2">
      {shown.map((ex) => {
        const best = bestFor(sessions, ex)
        const list = MILESTONES.filter((m) => m.ex === ex)
        const done = list.filter((m) => isReached(m, best, bw))
        const next = list.find((m) => !isReached(m, best, bw))
        const p = next ? milestoneProgress(next, best, bw, assistStart) : 1
        const current = ex === 'pullup' && best.maxWeight == null ? (best.minAssist != null ? `${fmtNum(best.minAssist)} kg hulp` : null) : best.maxWeight != null ? `${fmtNum(best.maxWeight)} kg` : null
        return (
          <Card key={ex} className="p-3">
            <div className="flex items-center gap-3">
              <Ring value={p} size={48} stroke={5} color="var(--color-acc)" track="var(--color-card2)">
                <Target size={18} className="text-acc" />
              </Ring>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-black">{exerciseName(ex)}</span>
                  <span className="shrink-0 text-sm text-mute">
                    {done.length}/{list.length}
                  </span>
                </div>
                {next ? (
                  <>
                    <div className="truncate text-sm font-semibold">Volgende: {next.title}</div>
                    <div className="text-xs text-mute">
                      {current ? `Nu: ${current} · doel ${next.kind === 'assist' ? `${fmtNum(milestoneTarget(next, bw))} kg hulp` : `${fmtNum(milestoneTarget(next, bw))} kg`}` : 'Nog niet gelogd'}
                    </div>
                  </>
                ) : (
                  <div className="text-sm font-bold text-good">Alle mijlpalen gehaald!</div>
                )}
              </div>
            </div>
            {done.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {done.map((m) => (
                  <span key={m.id} className="rounded-lg bg-good/12 px-2 py-0.5 text-xs font-bold text-good">
                    ✓ {m.title}
                  </span>
                ))}
              </div>
            )}
          </Card>
        )
      })}
      {order.length > 3 && (
        <button type="button" className="min-h-11 rounded-2xl bg-card2 text-sm font-bold text-acc active:bg-line" onClick={() => setAll(!all)}>
          {all ? 'Minder tonen' : `Alle ${order.length} mijlpalen tonen`}
        </button>
      )}
    </div>
  )
}

/** Kaart van het huidige seizoen (cyclus van 8 weken) met doelen. */
export function SeasonCard({ stats, week, onRecaps, hasRecaps }: { stats: SeasonStats; week: number; onRecaps: () => void; hasRecaps: boolean }) {
  const goals = [
    { label: 'Trainingen', v: stats.sessions.length, goal: SEASON_GOALS.sessions },
    { label: 'Records', v: stats.prs, goal: SEASON_GOALS.prs },
  ]
  return (
    <div className="bg-brand shadow-glow rounded-3xl p-4 text-white">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-xs font-bold tracking-wider uppercase opacity-90">Seizoen {stats.cycle}</div>
          <div className="text-2xl font-black">Week {week} van 8</div>
        </div>
        {hasRecaps && (
          <button type="button" onClick={onRecaps} className="rounded-xl bg-white/20 px-3 py-1.5 text-sm font-bold backdrop-blur active:bg-white/30">
            Vorige seizoenen
          </button>
        )}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {goals.map((g) => (
          <div key={g.label} className="rounded-2xl bg-white/15 p-3">
            <div className="text-sm font-semibold opacity-90">{g.label}</div>
            <div className="text-2xl font-black">
              {g.v}
              <span className="text-base opacity-75">/{g.goal}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/25">
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (g.v / g.goal) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
      {stats.lifts.length > 0 && (
        <div className="mt-3 flex flex-col gap-1 text-sm">
          {stats.lifts.map((l) => {
            const d = l.assist ? l.from - l.to : l.to - l.from
            return (
              <div key={l.ex} className="flex justify-between">
                <span className="opacity-90">{l.name}</span>
                <span className="font-black">
                  {d === 0
                    ? 'gelijk'
                    : l.assist
                      ? `${fmtNum(Math.abs(d))} kg ${d > 0 ? 'minder' : 'meer'} hulp`
                      : `${d > 0 ? '+' : ''}${fmtNum(d)} kg`}
                </span>
              </div>
            )
          })}
        </div>
      )}
      {stats.milestones.length > 0 && <div className="mt-2 text-sm font-semibold">Mijlpalen dit seizoen: {stats.milestones.join(', ')}</div>}
    </div>
  )
}

/** Seizoensrecap in "Wrapped"-stijl. */
export function SeasonRecapSheet({ seasons, onClose }: { seasons: SeasonStats[] | null; onClose: () => void }) {
  if (!seasons) return null
  return (
    <Sheet open title="Vorige seizoenen" onClose={onClose}>
      <div className="flex flex-col gap-3">
        {seasons.map((s) => (
          <div key={s.cycle} className="bg-brand rounded-3xl p-4 text-white">
            <div className="text-xs font-bold tracking-wider uppercase opacity-90">
              Seizoen {s.cycle}
              {s.from && s.to ? ` · ${fmtShort(s.from)} – ${fmtShort(s.to)}` : ''}
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 text-center">
              {[
                { v: s.sessions.length, l: 'trainingen' },
                { v: s.workSets, l: 'sets' },
                { v: s.prs, l: 'records' },
              ].map((x) => (
                <div key={x.l} className="rounded-2xl bg-white/15 p-2">
                  <div className="text-2xl font-black">{x.v}</div>
                  <div className="text-xs font-semibold opacity-90">{x.l}</div>
                </div>
              ))}
            </div>
            {s.lifts.length > 0 && (
              <div className="mt-3 flex flex-col gap-1 text-sm">
                {s.lifts.map((l) => {
                  const d = l.assist ? l.from - l.to : l.to - l.from
                  return (
                    <div key={l.ex} className="flex justify-between">
                      <span className="opacity-90">{l.name}</span>
                      <span className="font-black">
                        {fmtNum(l.from)} → {fmtNum(l.to)} kg {d > 0 ? '🔥' : ''}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
            {s.milestones.length > 0 && <div className="mt-2 text-sm font-semibold">Mijlpalen: {s.milestones.join(', ')}</div>}
            {s.badges.length > 0 && <div className="mt-1 text-sm font-semibold">Badges: {s.badges.map((b) => BADGES.find((x) => x.id === b)?.title).join(', ')}</div>}
          </div>
        ))}
      </div>
    </Sheet>
  )
}
