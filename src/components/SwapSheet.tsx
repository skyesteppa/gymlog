import { useState } from 'react'
import { EXERCISE_LIST, exerciseName, MUSCLE_LABEL, MUSCLE_ORDER } from '../data/exercises'
import { suggestedSwaps, type Slot } from '../data/program'
import { Sheet } from './ui'

export function SwapSheet({ slot, current, onPick, onClose }: { slot: Slot | null; current: string; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  if (!slot) return null
  const suggested = suggestedSwaps(slot, current)
  const query = q.trim().toLowerCase()
  const all = EXERCISE_LIST.filter((e) => e.id !== current && e.name.toLowerCase().includes(query))

  const Row = ({ id, hint }: { id: string; hint?: string }) => (
    <button
      type="button"
      className="flex min-h-14 w-full items-center justify-between rounded-xl bg-card2 px-4 text-left text-lg font-semibold active:bg-line"
      onClick={() => {
        onPick(id)
        setQ('')
      }}
    >
      <span>{exerciseName(id)}</span>
      {hint && <span className="text-sm text-mute">{hint}</span>}
    </button>
  )

  return (
    <Sheet open title="Wissel oefening" onClose={onClose}>
      <p className="mb-3 text-mute">
        Nu: <span className="font-semibold text-ink">{exerciseName(current)}</span>. De wissel geldt alleen voor deze training.
      </p>
      {suggested.length > 0 && !query && (
        <>
          <h3 className="mb-2 text-sm font-bold tracking-wider text-mute uppercase">Voorgesteld</h3>
          <div className="mb-4 flex flex-col gap-2">
            {suggested.map((id) => (
              <Row key={id} id={id} hint={id === slot.ex ? 'schema' : id === slot.exB ? 'variant B' : 'alternatief'} />
            ))}
          </div>
        </>
      )}
      <h3 className="mb-2 text-sm font-bold tracking-wider text-mute uppercase">Alle oefeningen</h3>
      <input
        className="mb-3 h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Zoek…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {MUSCLE_ORDER.map((m) => {
        const group = all.filter((e) => e.primary[0] === m)
        if (!group.length) return null
        return (
          <div key={m} className="mb-3">
            <div className="mb-1.5 px-1 text-sm font-bold text-acc">{MUSCLE_LABEL[m]}</div>
            <div className="flex flex-col gap-2">
              {group.map((e) => (
                <Row key={e.id} id={e.id} />
              ))}
            </div>
          </div>
        )
      })}
    </Sheet>
  )
}
