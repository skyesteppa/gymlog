const nf = new Intl.NumberFormat('nl-BE', { maximumFractionDigits: 2 })
const nf1 = new Intl.NumberFormat('nl-BE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** 57.5 → "57,5" */
export function fmtNum(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '–'
  return nf.format(n)
}

/** Altijd 1 decimaal: 78 → "78,0" */
export function fmt1(n: number | null | undefined): string {
  if (n == null || Number.isNaN(n)) return '–'
  return nf1.format(n)
}

/** Getal met teken: +0,3 / −0,2 */
export function fmtSigned(n: number, digits = 1): string {
  const s = new Intl.NumberFormat('nl-BE', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Math.abs(n))
  if (Math.abs(n) < 0.5 * 10 ** -digits) return `±${s}`
  return `${n > 0 ? '+' : '−'}${s}`
}

/** "57,5" of "57.5" → 57.5 */
export function parseNum(s: string): number | null {
  const t = s.replace(',', '.').replace(/[^\d.\-]/g, '')
  if (t === '' || t === '.' || t === '-') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

/** 150 → "2:30" */
export function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Rusttijd als tekst: [180, 240] → "3–4 min", [90, 90] → "90 s" */
export function fmtRest([a, b]: [number, number]): string {
  if (a === 0) return 'geen pauze'
  const one = (s: number) => (s % 60 === 0 ? `${s / 60}` : `${s}`)
  if (a < 120 && b < 120) return a === b ? `${a} s` : `${a}–${b} s`
  if (a % 60 === 0 && b % 60 === 0) return a === b ? `${one(a)} min` : `${one(a)}–${one(b)} min`
  return `${a}–${b} s`
}

export function fmtRange(a: number | null, b: number | null): string {
  if (a == null) return ''
  return a === b || b == null ? `${a}` : `${a}–${b}`
}

/** Afronden op een stapgrootte (bv. 2,5 kg). */
export function roundTo(x: number, step: number): number {
  if (!step) return Math.round(x * 10) / 10
  return Math.round(Math.round(x / step) * step * 100) / 100
}

export function floorTo(x: number, step: number): number {
  if (!step) return Math.floor(x * 10) / 10
  return Math.round(Math.floor(x / step + 1e-9) * step * 100) / 100
}

export function ceilTo(x: number, step: number): number {
  if (!step) return Math.ceil(x * 10) / 10
  return Math.round(Math.ceil(x / step - 1e-9) * step * 100) / 100
}

/** Formule van Epley */
export function epley(weight: number, reps: number): number {
  if (reps <= 0) return 0
  return weight * (1 + reps / 30)
}
