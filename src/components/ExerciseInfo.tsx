import { useEffect, useState } from 'react'
import { EXERCISES, exerciseImage, MUSCLE_LABEL } from '../data/exercises'
import { setSetting, type Settings } from '../lib/settings'
import { cx, Sheet } from './ui'

/** Animatie: wisselt tussen begin- en eindpositie. */
export function ExerciseDemo({ exerciseId }: { exerciseId: string }) {
  const ex = EXERCISES[exerciseId]
  const [frame, setFrame] = useState<0 | 1>(0)
  useEffect(() => {
    setFrame(0)
    const t = window.setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), 1100)
    return () => window.clearInterval(t)
  }, [exerciseId])
  const img0 = ex ? exerciseImage(ex, 0) : null
  const img1 = ex ? exerciseImage(ex, 1) : null
  if (!img0 || !img1) return <div className="rounded-3xl bg-card2 p-4 text-mute">Geen beeld beschikbaar voor deze oefening.</div>
  return (
    <div>
      <div className="shadow-card relative aspect-[3/2] w-full overflow-hidden rounded-3xl bg-card2">
        <img src={img0} alt={`${ex.name}: beginpositie`} className="absolute inset-0 h-full w-full object-cover" />
        <img
          src={img1}
          alt={`${ex.name}: eindpositie`}
          className={cx('absolute inset-0 h-full w-full object-cover transition-opacity duration-500', frame === 1 ? 'opacity-100' : 'opacity-0')}
        />
        <span className="bg-brand absolute bottom-2 left-2 rounded-lg px-2 py-0.5 text-sm font-bold text-white">{frame === 0 ? 'begin' : 'eind'}</span>
      </div>
      {ex.imgApprox && <p className="mt-1 text-sm text-mute">Beeld toont een gelijkaardige variant.</p>}
    </div>
  )
}

/** Uitleg bij een oefening: animatie, "let op"-punten en je eigen notitie. */
export function ExerciseInfo({ exerciseId, settings, onClose }: { exerciseId: string | null; settings: Settings; onClose: () => void }) {
  const ex = exerciseId ? EXERCISES[exerciseId] : null
  const [note, setNote] = useState('')

  useEffect(() => {
    if (ex) setNote(settings.exNotes[ex.id] ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ex?.id])

  if (!ex) return null

  const saveNote = (v: string) => {
    const next = { ...settings.exNotes }
    if (v.trim()) next[ex.id] = v.trim()
    else delete next[ex.id]
    void setSetting('exNotes', next)
  }

  return (
    <Sheet open title={ex.name} onClose={onClose}>
      <div className="mb-3">
        <ExerciseDemo exerciseId={ex.id} />
      </div>

      <div className="mb-3 flex flex-wrap gap-1.5">
        {ex.primary.map((m) => (
          <span key={m} className="bg-brand rounded-lg px-2 py-1 text-sm font-bold text-white">
            {MUSCLE_LABEL[m]}
          </span>
        ))}
        {(ex.secondary ?? []).map((m) => (
          <span key={m} className="rounded-lg bg-card2 px-2 py-1 text-sm font-semibold text-mute">
            {MUSCLE_LABEL[m]}
          </span>
        ))}
      </div>

      <h3 className="mb-1 text-sm font-bold tracking-wider text-mute uppercase">Let op</h3>
      <ul className="mb-4 flex flex-col gap-2">
        {ex.cues.map((c) => (
          <li key={c} className="flex gap-2 text-base leading-snug">
            <span className="font-black text-acc">✓</span>
            <span>{c}</span>
          </li>
        ))}
      </ul>

      <label className="mb-1 block text-sm font-bold tracking-wider text-mute uppercase" htmlFor="exnote">
        Mijn notitie (blijft bewaard)
      </label>
      <textarea
        id="exnote"
        rows={2}
        value={note}
        placeholder="Bv. zitting 4, voeten hoog, kabel op stand 12"
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => saveNote(note)}
        className="w-full rounded-2xl bg-card2 p-3 text-ink outline-none focus:ring-2 focus:ring-acc"
      />
      <p className="mt-4 text-xs text-mute">Beelden: free-exercise-db (publiek domein).</p>
    </Sheet>
  )
}
