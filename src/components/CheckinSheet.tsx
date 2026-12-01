import { useState } from 'react'
import { WORKOUT_BY_ID, WORKOUT_META, type WorkoutId } from '../data/program'
import { PAINS, type Checkin, type Pain } from '../db'
import { Btn, cx, Sheet } from './ui'

const PAIN_LABEL: Record<Pain, string> = { knie: 'Knie', onderrug: 'Onderrug', schouder: 'Schouder', elleboog: 'Elleboog', pols: 'Pols' }

function Choice<T extends number>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { v: T; emoji: string; text: string }[] }) {
  return (
    <div className="mb-4">
      <div className="mb-1.5 font-bold">{label}</div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((o) => (
          <button
            key={o.v}
            type="button"
            onClick={() => onChange(o.v)}
            className={cx('flex h-20 flex-col items-center justify-center rounded-2xl text-base font-bold transition-transform', o.v === value ? 'bg-brand scale-[1.03] text-white' : 'bg-card2 text-ink')}
          >
            <span className="text-2xl">{o.emoji}</span>
            {o.text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Hoe voel je je vandaag? Bij slechte signalen stelt de app een lichtere dag voor. */
export function CheckinSheet({ workout, deload, onCancel, onStart }: { workout: WorkoutId | null; deload: boolean; onCancel: () => void; onStart: (c: Checkin) => void }) {
  const [sleep, setSleep] = useState<1 | 2 | 3>(2)
  const [energy, setEnergy] = useState<1 | 2 | 3>(2)
  const [pain, setPain] = useState<Pain[]>([])
  if (!workout) return null

  const w = WORKOUT_BY_ID[workout]
  const meta = WORKOUT_META[workout]
  const bad = (sleep === 1 ? 1 : 0) + (energy === 1 ? 1 : 0) + (pain.length ? 1 : 0)
  const suggestLight = bad >= 2 && !deload
  const go = (light: boolean) => onStart({ sleep, energy, pain, light })

  return (
    <Sheet open title={`${meta.emoji} Klaar voor ${w.name}?`} onClose={onCancel}>
      <Choice
        label="Hoe heb je geslapen?"
        value={sleep}
        onChange={setSleep}
        options={[
          { v: 1, emoji: '😴', text: 'Slecht' },
          { v: 2, emoji: '🙂', text: 'Oké' },
          { v: 3, emoji: '😃', text: 'Goed' },
        ]}
      />
      <Choice
        label="Energie"
        value={energy}
        onChange={setEnergy}
        options={[
          { v: 1, emoji: '🪫', text: 'Laag' },
          { v: 2, emoji: '⚡', text: 'Oké' },
          { v: 3, emoji: '🚀', text: 'Top' },
        ]}
      />
      <div className="mb-4">
        <div className="mb-1.5 font-bold">Ergens pijn vandaag?</div>
        <div className="flex flex-wrap gap-2">
          {PAINS.map((p) => {
            const on = pain.includes(p)
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPain(on ? pain.filter((x) => x !== p) : [...pain, p])}
                className={cx('min-h-11 rounded-xl px-4 font-semibold', on ? 'bg-bad text-white' : 'bg-card2 text-ink')}
              >
                {PAIN_LABEL[p]}
              </button>
            )
          })}
        </div>
        {pain.length > 0 && <p className="mt-2 text-sm text-mute">Oefeningen die die plek belasten krijgen een waarschuwing met een wisselvoorstel.</p>}
      </div>

      {deload ? (
        <p className="mb-3 rounded-2xl bg-info/12 p-3 text-info">Deze week is al een deload: lichter trainen staat al ingesteld.</p>
      ) : suggestLight ? (
        <div className="mb-3 rounded-2xl bg-warn/12 p-3 text-warn">
          <div className="font-bold">Advies: lichtere dag</div>
          <div className="text-sm">1 set minder per oefening en 1 rep extra in reserve. Beter een goede lichte training dan een slechte zware.</div>
        </div>
      ) : (
        <p className="mb-3 text-mute">Je bent er klaar voor. Let's go! 🔥</p>
      )}

      <div className="flex flex-col gap-2">
        <Btn variant="primary" className="h-16 text-xl" onClick={() => go(suggestLight)}>
          {suggestLight ? 'Start lichtere dag' : 'Start training'}
        </Btn>
        {!deload && (
          <Btn onClick={() => go(!suggestLight)}>{suggestLight ? 'Toch normaal trainen' : 'Liever een lichtere dag'}</Btn>
        )}
      </div>
    </Sheet>
  )
}
