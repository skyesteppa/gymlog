import { Calculator, Check } from 'lucide-react'
import { useEffect, useRef } from 'react'
import type { Equip, Mode } from '../data/exercises'
import type { LoggedSet, Target } from '../db'
import { fmtNum, fmtRange } from '../lib/format'
import { cx, Stepper } from './ui'

export function fmtSet(s: LoggedSet, mode: Mode): string {
  const r = s.reps ?? '–'
  if (mode === 'time') return `${r} s`
  if (mode === 'reps') return `${r} reps`
  if (mode === 'assist') return `${fmtNum(s.weight)} kg assist. × ${r}`
  return `${fmtNum(s.weight)} kg × ${r}`
}

interface Props {
  set: LoggedSet
  label: string
  /** Naam van de oefening, zichtbaar in de open set (zodat je altijd weet waar je bent) */
  title: string
  /** "set 2 van 3" */
  position: string
  mode: Mode
  equip: Equip
  inc: number
  target: Target
  focused: boolean
  isLastWork: boolean
  /** Wat je vorige keer deed in deze set */
  prev?: LoggedSet
  isPR?: boolean
  onFocus: () => void
  onChange: (patch: Partial<LoggedSet>) => void
  onCheck: () => void
  onUncheck: () => void
  onRemove?: () => void
  /** Schijvencalculator openen (alleen bij oefeningen met een stang of leg press) */
  onPlates?: () => void
}

export function SetRow({ set, label, title, position, mode, equip, inc, target, focused, isLastWork, prev, isPR, onFocus, onChange, onCheck, onUncheck, onRemove, onPlates }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focused])

  const warm = set.kind === 'warmup'
  const drop = set.kind === 'drop'

  if (!focused) {
    // Klaar om in één tik af te vinken (zoals vorige keer of zoals ingevuld)?
    const ready = !set.done && set.reps != null && (mode === 'reps' || mode === 'time' || set.weight != null)
    return (
      <div className={cx('flex min-h-14 w-full items-center rounded-xl', set.done ? 'bg-good/10' : 'bg-card2/70')}>
        <button type="button" onClick={onFocus} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-3 text-left" aria-label={`${label}: ${fmtSet(set, mode)}, aanpassen`}>
          <span
            className={cx(
              set.done && 'animate-pop',
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold',
              set.done ? 'bg-good text-white' : warm ? 'bg-warn/15 text-warn' : drop ? 'bg-bad/12 text-bad' : 'bg-card text-mute',
            )}
          >
            {set.done ? '✓' : label}
          </span>
          <span className="min-w-0 flex-1">
            <span className={cx('block text-lg leading-tight font-semibold tabular-nums', set.done ? 'text-ink' : 'text-ink/80')}>{fmtSet(set, mode)}</span>
            {(prev || warm || drop || set.rir != null) && (
              <span className="block truncate text-xs text-mute">
                {warm ? 'opwarmen' : drop ? 'dropset' : prev ? `vorige keer ${fmtSet(prev, mode)}` : ''}
                {set.rir != null ? `${warm || drop || prev ? ' · ' : ''}RIR ${set.rir}` : ''}
              </span>
            )}
          </span>
          {isPR && <span className="shrink-0 rounded-md bg-warn/20 px-1.5 text-sm font-black text-warn">🏆 PR</span>}
        </button>
        {ready && (
          <button
            type="button"
            onClick={onCheck}
            aria-label={`${label} afvinken: ${fmtSet(set, mode)}`}
            className="mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-line bg-card text-mute active:scale-95 active:bg-good active:text-white"
          >
            <Check size={22} strokeWidth={3} />
          </button>
        )}
      </div>
    )
  }

  const weightLabel =
    mode === 'assist' ? 'Assistentie (kg) – minder = sterker' : equip === 'dumbbell' ? 'Gewicht per dumbbell (kg)' : equip === 'barbell' ? 'Gewicht totaal (kg)' : 'Gewicht (kg)'
  const repLabel = mode === 'time' ? `Seconden${target.perSide ? ' per kant' : ''}` : `Reps${target.perSide ? ' per kant' : ''}`

  return (
    <div ref={ref} className={cx('scroll-mt-24 rounded-3xl border-2 p-3', warm ? 'border-warn/60 bg-card' : drop ? 'border-bad/60 bg-card' : 'border-acc bg-card')}>
      <div className="mb-2">
        {title && <div className="truncate text-base font-extrabold text-acc">{title}</div>}
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-lg font-bold">
            {warm ? `Opwarmset ${label.replace('W', '')}` : drop ? 'Dropset' : position}
            {set.done && <span className="ml-2 text-good">✓</span>}
          </span>
          {drop && <span className="text-sm text-mute">zo veel mogelijk reps</span>}
          {!warm && !drop && (
            <span className="text-sm text-mute">
              doel {fmtRange(target.repMin, target.repMax)}
              {target.unit === 'sec' ? ' s' : ''}
              {target.unit === 'sec' ? '' : ' reps'}
            </span>
          )}
        </div>
        {drop && !set.done && <div className="text-sm text-mute">Meteen na je vorige set, zonder pauze: ±25% lichter en doorgaan tot het niet meer lukt.</div>}
        {prev && !warm && !drop && (
          <div className="text-sm text-mute">
            Vorige keer: {fmtSet(prev, mode)}
            {prev.rir != null ? ` · RIR ${prev.rir}` : ''}
          </div>
        )}
      </div>

      {(mode === 'weight' || mode === 'assist') && (
        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between gap-2 text-sm text-mute">
            <span>{weightLabel}</span>
            {onPlates && set.weight != null && (
              <button type="button" onClick={onPlates} className="rounded-lg bg-card2 px-2.5 py-1 text-sm font-bold text-ink active:bg-line">
                <Calculator size={15} className="mr-1 inline" />Schijven
              </button>
            )}
          </div>
          <Stepper value={set.weight} step={inc || 1} onChange={(v) => onChange({ weight: v })} />
        </div>
      )}

      <div className="mb-3">
        <div className="mb-1 text-sm text-mute">{repLabel}</div>
        <Stepper value={set.reps} step={mode === 'time' ? 5 : 1} decimal={false} onChange={(v) => onChange({ reps: v == null ? null : Math.round(v) })} />
      </div>

      {!warm && !drop && mode !== 'time' && (
        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between text-sm text-mute">
            <span>Reps in de tank (RIR)</span>
            {target.star && isLastWork && <span className="font-semibold text-warn">laatste set mag tot falen</span>}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {[0, 1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onChange({ rir: set.rir === n ? null : n })}
                className={cx('h-13 rounded-xl text-2xl font-bold', set.rir === n ? 'bg-acc text-acc-ink' : 'bg-card2 text-ink active:bg-line')}
              >
                {n === 4 ? '4+' : n}
              </button>
            ))}
          </div>
        </div>
      )}

      {set.done ? (
        <div className="flex gap-2">
          <button type="button" className="h-14 flex-1 rounded-xl bg-card2 text-lg font-bold text-mute" onClick={onUncheck}>
            Ongedaan maken
          </button>
        </div>
      ) : (
        <button type="button" className="bg-brand shadow-glow h-16 w-full rounded-2xl text-xl font-black text-white active:scale-[0.98]" onClick={onCheck}>
          ✓ Set klaar
        </button>
      )}
      {(warm || drop) && onRemove && !set.done && (
        <button type="button" className="mt-2 h-11 w-full rounded-xl text-base font-semibold text-mute active:bg-card2" onClick={onRemove}>
          {drop ? 'Dropset schrappen' : 'Opwarmset overslaan'}
        </button>
      )}
    </div>
  )
}
