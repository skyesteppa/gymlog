// Datumhulpjes. We werken met lokale datums als tekst 'YYYY-MM-DD'. Een week start op maandag.

const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): string {
  return toISO(new Date())
}

export function parseISO(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  x.setDate(x.getDate() + n)
  return x
}

export function mondayOf(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  const dow = (x.getDay() + 6) % 7 // maandag = 0
  x.setDate(x.getDate() - dow)
  return x
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

const dayFmt = new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric', month: 'short' })
const shortFmt = new Intl.DateTimeFormat('nl-BE', { day: 'numeric', month: 'short' })
const longFmt = new Intl.DateTimeFormat('nl-BE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const wdFmt = new Intl.DateTimeFormat('nl-BE', { weekday: 'short' })

/** "di 1 dec." */
export function fmtDay(iso: string): string {
  return dayFmt.format(parseISO(iso))
}
/** "1 dec." */
export function fmtShort(iso: string): string {
  return shortFmt.format(parseISO(iso))
}
export function fmtLong(iso: string): string {
  return longFmt.format(parseISO(iso))
}
export function fmtWeekday(iso: string): string {
  return wdFmt.format(parseISO(iso))
}
