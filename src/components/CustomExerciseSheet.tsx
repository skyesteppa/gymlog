// Eigen oefening toevoegen of wijzigen.
import { useState } from 'react'
import { EXERCISE_LIST, EXERCISES, MUSCLE_LABEL, MUSCLE_ORDER, PATTERN, registerCustom, type CustomExercise, type Equip, type Muscle } from '../data/exercises'
import { setSetting, type Settings } from '../lib/settings'
import { Btn, cx, Sheet } from './ui'

const EQUIPS: { value: Equip; label: string }[] = [
  { value: 'machine', label: 'Machine' },
  { value: 'cable', label: 'Kabel' },
  { value: 'dumbbell', label: 'Dumbbells' },
  { value: 'barbell', label: 'Stang' },
  { value: 'legpress', label: 'Leg press / slede' },
  { value: 'bodyweight', label: 'Eigen gewicht (reps)' },
  { value: 'time', label: 'Op tijd (seconden)' },
]

export function CustomExerciseSheet({
  settings,
  editId,
  initialMuscle,
  onClose,
  onSaved,
}: {
  settings: Settings
  editId?: string | null
  initialMuscle?: Muscle
  onClose: () => void
  onSaved?: (id: string) => void
}) {
  const existing = editId ? settings.customExercises.find((c) => c.id === editId) : undefined
  const [name, setName] = useState(existing?.name ?? '')
  const [muscle, setMuscle] = useState<Muscle>(existing?.primary[0] ?? initialMuscle ?? 'borst')
  const [equip, setEquip] = useState<Equip>(existing?.equip ?? 'machine')
  const [like, setLike] = useState<string>('')
  const [note, setNote] = useState(existing?.tip ?? '')
  const similar = EXERCISE_LIST.filter((e) => e.primary[0] === muscle && !('custom' in e))

  const save = async () => {
    const base = like ? EXERCISES[like] : undefined
    const ex: CustomExercise = {
      id: existing?.id ?? `c-${Date.now().toString(36)}`,
      custom: true,
      name: name.trim().slice(0, 50),
      equip,
      primary: [muscle],
      secondary: base?.secondary ?? existing?.secondary ?? [],
      tip: note.trim() || 'Eigen oefening.',
      cues: [],
      pattern: (like ? PATTERN[like] : undefined) ?? existing?.pattern,
    }
    const list = existing ? settings.customExercises.map((c) => (c.id === ex.id ? ex : c)) : [...settings.customExercises, ex]
    await setSetting('customExercises', list)
    registerCustom(list) // meteen bruikbaar, ook vóór het scherm opnieuw tekent
    onSaved?.(ex.id)
    onClose()
  }

  const archive = async () => {
    if (!existing || !window.confirm(`"${existing.name}" verbergen? Je historiek ervan blijft bewaard.`)) return
    await setSetting(
      'customExercises',
      settings.customExercises.map((c) => (c.id === existing.id ? { ...c, archived: true } : c)),
    )
    onClose()
  }

  return (
    <Sheet open title={existing ? 'Eigen oefening wijzigen' : 'Eigen oefening'} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <div className="mb-1 font-semibold">Naam</div>
          <input
            className="h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
            placeholder="Bv. Hammer strength chest press"
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <div className="mb-1 font-semibold">Welke spier vooral?</div>
          <div className="flex flex-wrap gap-2">
            {MUSCLE_ORDER.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMuscle(m)
                  setLike('')
                }}
                className={cx('h-10 rounded-xl px-3 text-sm font-bold', m === muscle ? 'bg-brand text-white' : 'bg-card2')}
              >
                {MUSCLE_LABEL[m]}
              </button>
            ))}
          </div>
        </div>
        <div>
          <div className="mb-1 font-semibold">Hoe noteer je het?</div>
          <div className="flex flex-wrap gap-2">
            {EQUIPS.map((q) => (
              <button
                key={q.value}
                type="button"
                onClick={() => setEquip(q.value)}
                className={cx('h-10 rounded-xl px-3 text-sm font-bold', q.value === equip ? 'bg-brand text-white' : 'bg-card2')}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>
        {!existing && (
          <div>
            <div className="mb-1 font-semibold">Lijkt het op… (optioneel)</div>
            <p className="mb-2 text-sm text-mute">Dan kent de app de beweging: betere wissels en een geschat startgewicht.</p>
            <select
              className="h-12 w-full rounded-xl bg-bg px-3 text-ink outline-none focus:ring-2 focus:ring-acc"
              value={like}
              onChange={(e) => setLike(e.target.value)}
            >
              <option value="">Niets in het bijzonder</option>
              {similar.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <div className="mb-1 font-semibold">Notitie (optioneel)</div>
          <input
            className="h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
            placeholder="Bv. toestel achteraan, stoel op 4"
            maxLength={120}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <Btn variant="primary" className="h-14 text-lg" disabled={!name.trim()} onClick={() => void save()}>
          {existing ? 'Bewaren' : 'Oefening toevoegen'}
        </Btn>
        {existing && (
          <Btn variant="danger" onClick={() => void archive()}>
            Verbergen
          </Btn>
        )}
      </div>
    </Sheet>
  )
}
