import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { fmtNum, parseNum } from '../lib/format'

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(' ')
}

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <div className={cx('rounded-2xl bg-card p-4', onClick && 'active:bg-card2', className)} onClick={onClick}>
      {children}
    </div>
  )
}

type BtnVariant = 'primary' | 'soft' | 'ghost' | 'danger' | 'outline'

export function Btn({
  variant = 'soft',
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant }) {
  const styles: Record<BtnVariant, string> = {
    primary: 'bg-acc text-acc-ink font-bold active:brightness-90',
    soft: 'bg-card2 text-ink active:bg-line',
    ghost: 'bg-transparent text-mute active:bg-card2',
    danger: 'bg-bad/15 text-bad active:bg-bad/25',
    outline: 'border border-line text-ink active:bg-card2',
  }
  return (
    <button
      className={cx('min-h-12 rounded-xl px-4 text-base font-semibold disabled:opacity-40', styles[variant], className)}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Chip({ children, tone = 'mute', className }: { children: ReactNode; tone?: 'mute' | 'acc' | 'warn' | 'info' | 'bad'; className?: string }) {
  const tones = {
    mute: 'bg-card2 text-mute',
    acc: 'bg-acc/15 text-acc',
    warn: 'bg-warn/15 text-warn',
    info: 'bg-info/15 text-info',
    bad: 'bg-bad/15 text-bad',
  }
  return <span className={cx('inline-flex items-center rounded-lg px-2 py-1 text-sm font-semibold', tones[tone], className)}>{children}</span>
}

/** Groot getal met −/+ knoppen. Tik op het getal om te typen (numeriek toetsenbord). */
export function Stepper({
  value,
  onChange,
  step,
  min = 0,
  max = 999,
  unit,
  decimal = true,
  big = true,
}: {
  value: number | null
  onChange: (v: number | null) => void
  step: number
  min?: number
  max?: number
  unit?: string
  decimal?: boolean
  big?: boolean
}) {
  const [text, setText] = useState(value == null ? '' : fmtNum(value))
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    if (!editing) setText(value == null ? '' : fmtNum(value))
  }, [value, editing])

  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v * 100) / 100))
  const bump = (d: number) => onChange(clamp((value ?? 0) + d))

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="min"
        className={cx('shrink-0 rounded-xl bg-card2 font-bold text-ink active:bg-line', big ? 'h-14 w-14 text-3xl' : 'h-12 w-12 text-2xl')}
        onClick={() => bump(-step)}
      >
        −
      </button>
      <div className="relative min-w-0 flex-1">
        <input
          className={cx(
            'w-full rounded-xl bg-bg text-center font-bold text-ink outline-none focus:ring-2 focus:ring-acc',
            big ? 'h-14 text-3xl' : 'h-12 text-2xl',
            unit && 'pr-8',
          )}
          inputMode={decimal ? 'decimal' : 'numeric'}
          enterKeyHint="done"
          value={text}
          placeholder="–"
          onFocus={(e) => {
            setEditing(true)
            e.currentTarget.select()
          }}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            setEditing(false)
            const n = parseNum(text)
            onChange(n == null ? null : clamp(n))
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
        {unit && <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-sm text-mute">{unit}</span>}
      </div>
      <button
        type="button"
        aria-label="plus"
        className={cx('shrink-0 rounded-xl bg-card2 font-bold text-ink active:bg-line', big ? 'h-14 w-14 text-3xl' : 'h-12 w-12 text-2xl')}
        onClick={() => bump(step)}
      >
        +
      </button>
    </div>
  )
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-xl bg-card p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className={cx('min-h-11 flex-1 rounded-lg text-base font-semibold', o.value === value ? 'bg-card2 text-ink' : 'text-mute')}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/60" onClick={onClose}>
      <div
        className="animate-sheet pb-safe flex max-h-[88vh] flex-col rounded-t-3xl bg-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h2 className="text-xl font-bold">{title}</h2>
          <button type="button" className="h-11 rounded-xl bg-card2 px-4 font-semibold text-mute" onClick={onClose}>
            Sluit
          </button>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
      </div>
    </div>
  )
}

export function Toggle({ checked, onChange, label, sub }: { checked: boolean; onChange: (v: boolean) => void; label: string; sub?: string }) {
  return (
    <button type="button" className="flex min-h-14 w-full items-center justify-between gap-3 text-left" onClick={() => onChange(!checked)}>
      <span>
        <span className="block text-base font-semibold">{label}</span>
        {sub && <span className="block text-sm text-mute">{sub}</span>}
      </span>
      <span className={cx('relative h-8 w-14 shrink-0 rounded-full transition-colors', checked ? 'bg-acc' : 'bg-line')}>
        <span className={cx('absolute top-1 h-6 w-6 rounded-full bg-white transition-all', checked ? 'left-7' : 'left-1')} />
      </span>
    </button>
  )
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mt-6 mb-2 flex items-center justify-between px-1">
      <h2 className="text-sm font-bold tracking-wider text-mute uppercase">{children}</h2>
      {right}
    </div>
  )
}

export function ScreenHeader({ title, sub, left, right }: { title: string; sub?: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-line/60 bg-bg/95 px-4 pb-3 backdrop-blur">
      <div className="flex items-center gap-2">
        {left}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold">{title}</h1>
          {sub && <p className="truncate text-sm text-mute">{sub}</p>}
        </div>
        {right}
      </div>
    </header>
  )
}
