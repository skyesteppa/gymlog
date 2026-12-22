// Samen tillen: alle kilo's van de groep samen, met mijlpalen (auto, olifant, Boeing…) en confetti.
import { useEffect, useState } from 'react'
import type { GroupData } from '../lib/cloud'
import { mondayOf, toISO } from '../lib/dates'
import { compareText, fmtKg, nextThing, reachedIndex, THINGS } from '../lib/lifted'
import { showToast } from '../lib/toast'
import { Avatar } from './Avatar'
import { Confetti } from './Confetti'
import { Card } from './ui'

export function LiftTogether({ data, onProfile }: { data: GroupData; onProfile: (id: string) => void }) {
  const [burst, setBurst] = useState(0)
  const members = [...data.members].map((m) => ({ m, kg: Math.max(0, Number(m.lifted_kg ?? 0)) })).sort((a, b) => b.kg - a.kg)
  const total = members.reduce((a, x) => a + x.kg, 0)
  const monday = toISO(mondayOf(new Date()))
  const weekKg = data.activities.filter((a) => a.payload.date >= monday).reduce((a, x) => a + (x.payload.kg ?? 0), 0)
  const reached = reachedIndex(total)
  const next = nextThing(total)
  const prevKg = reached >= 0 ? THINGS[reached].kg : 0
  const pct = next ? Math.min(100, ((total - prevKg) / (next.kg - prevKg)) * 100) : 100

  // Nieuwe mijlpaal sinds je laatst keek? Confetti!
  const key = `gymlog.liftMilestone.${data.group.id}`
  useEffect(() => {
    if (!total) return
    const seen = Number(localStorage.getItem(key) ?? NaN)
    if (Number.isNaN(seen)) localStorage.setItem(key, String(reached))
    else if (reached > seen) {
      localStorage.setItem(key, String(reached))
      setBurst((b) => b + 1)
      const t = THINGS[reached]
      showToast(`Mijlpaal! Samen ${t.name} getild ${t.emoji}`, 'gold', 4500)
    }
  }, [key, reached, total])

  if (!total) return null
  return (
    <Card className="p-4">
      <Confetti burst={burst} />
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-acc/12 text-3xl">{reached >= 0 ? THINGS[reached].emoji : '🏋️'}</span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold tracking-wider text-mute uppercase">Samen getild</div>
          <div className="text-3xl leading-tight font-black tabular-nums">{fmtKg(total)}</div>
          <div className="text-sm font-semibold text-acc">{compareText(total) ?? 'Op weg naar jullie eerste auto 🚗'}</div>
        </div>
      </div>

      {next && (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-xs font-semibold text-mute">
            <span>
              Volgende: {next.name} {next.emoji}
            </span>
            <span>nog {fmtKg(next.kg - total)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-card2">
            <div className="h-full rounded-full bg-acc transition-[width] duration-700" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {weekKg > 0 && <p className="mt-3 text-sm">Deze week al <b>{fmtKg(weekKg)}</b> samen. {compareText(weekKg) ?? ''}</p>}

      <div className="mt-3 flex flex-col gap-1.5">
        {members.map(({ m, kg }) => (
          <button key={m.id} type="button" onClick={() => onProfile(m.id)} className="flex items-center gap-2 text-left">
            <Avatar p={m} size={26} />
            <span className="w-20 truncate text-sm font-bold">{m.id === data.me ? 'Jij' : m.name}</span>
            <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-card2">
              <span className="block h-full rounded-full bg-acc/70" style={{ width: `${total ? (kg / total) * 100 : 0}%` }} />
            </span>
            <span className="w-16 shrink-0 text-right text-xs font-semibold text-mute tabular-nums">{fmtKg(kg)}</span>
          </button>
        ))}
      </div>
    </Card>
  )
}
