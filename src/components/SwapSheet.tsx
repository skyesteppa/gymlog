import { useState } from 'react'
import { EXERCISE_LIST, exerciseName } from '../data/exercises'
import { suggestedSwaps, type Slot } from '../data/program'
import { Sheet } from './ui'

export function SwapSheet({ slot, current, onPick, onClose }: { slot: Slot | null; current: string; onPick: (id: string) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  if (!slot) return null
  const suggested = suggestedSwaps(slot, current)
  const all = EXERCISE_LIST.filter((e) => e.id !== current && e.name.toLowerCase().includes(q.trim().toLowerCase()))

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
      {suggested.length > 0 && (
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
        className="mb-2 h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Zoek…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="flex flex-col gap-2">
        {all.map((e) => (
          <Row key={e.id} id={e.id} />
        ))}
      </div>
    </Sheet>
  )
}
