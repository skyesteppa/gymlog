// Uitnodigen met een link: https://…/gymlog/?join=CODE&g=Groepsnaam&van=Naam
// De link opent de app; wie nog geen groep heeft, wordt met één tik lid.

export interface Invite {
  code: string
  group?: string
  from?: string
  at: number
}

const KEY = 'gymlog.invite'
const VALID_MS = 14 * 86_400_000

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

export function isIOS(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
}

export function inviteLink(code: string, group: string, from?: string): string {
  const u = new URL(`${location.origin}${import.meta.env.BASE_URL}`)
  u.searchParams.set('join', code)
  u.searchParams.set('g', group)
  if (from) u.searchParams.set('van', from)
  return u.toString()
}

/** Code uit een link of tekst halen (6 tekens, letters en cijfers). */
export function parseCode(text: string | null | undefined): string | null {
  if (!text) return null
  try {
    const fromUrl = new URL(text.trim()).searchParams.get('join')
    if (fromUrl && /^[0-9A-Z]{6}$/i.test(fromUrl)) return fromUrl.toUpperCase()
  } catch {
    /* geen link */
  }
  const m = text.toUpperCase().match(/\b[0-9A-F]{6}\b/) ?? text.toUpperCase().match(/\b[0-9A-Z]{6}\b/)
  return m ? m[0] : null
}

/** Bij het opstarten: uitnodiging uit de adresbalk bewaren en de adresbalk opkuisen. */
export function captureInvite(): Invite | null {
  const p = new URLSearchParams(location.search)
  const code = parseCode(p.get('join'))
  if (code) {
    const inv: Invite = { code, group: p.get('g')?.slice(0, 40) || undefined, from: p.get('van')?.slice(0, 30) || undefined, at: Date.now() }
    try {
      localStorage.setItem(KEY, JSON.stringify(inv))
    } catch {
      /* privémodus */
    }
    p.delete('join')
    p.delete('g')
    p.delete('van')
    const rest = p.toString()
    history.replaceState(null, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`)
    return inv
  }
  return pendingInvite()
}

export function pendingInvite(): Invite | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const inv = JSON.parse(raw) as Invite
    if (Date.now() - inv.at > VALID_MS) {
      localStorage.removeItem(KEY)
      return null
    }
    return inv
  } catch {
    return null
  }
}

export function clearInvite() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* negeren */
  }
}
