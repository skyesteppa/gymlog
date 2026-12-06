// Rustmelding op je vergrendelscherm.
// Bij de start van elke rust plant de app een melding op de server (Edge Function "notify").
// Vlak voor het einde kijkt de app: staat Gymlog nog open op je scherm, dan wordt de melding
// geannuleerd en piept de app zelf. Staat je scherm op slot of zit je in Spotify, dan slaapt de app
// (iOS bevriest ze) en komt de melding van de server.
import { SUPABASE_KEY, SUPABASE_URL } from '../cloud-config'
import { cloudReady, ensureUser, sb } from './cloud'
import { getTimer, onTimer } from './timer'

let enabled = false
let plannedEnd: number | null = null
let check: number | undefined

async function call(body: Record<string, unknown>): Promise<void> {
  try {
    await ensureUser()
    const { data } = await sb().auth.getSession()
    const token = data.session?.access_token
    if (!token) return
    await fetch(`${SUPABASE_URL}/functions/v1/notify`, {
      method: 'POST',
      keepalive: true,
      headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    /* geen bereik: dan piept de app gewoon als je terugkomt */
  }
}

function cancel() {
  window.clearTimeout(check)
  if (plannedEnd == null) return
  plannedEnd = null
  void call({ kind: 'rest-cancel' })
}

function sync() {
  const t = enabled ? getTimer() : null
  if (!t || t.fired || t.endAt - Date.now() < 6000) {
    // Timer gestopt of (bijna) voorbij: alleen annuleren als hij werd overgeslagen
    if (!t && plannedEnd != null && plannedEnd - Date.now() > 3000) cancel()
    else if (!t) {
      window.clearTimeout(check)
      plannedEnd = null
    }
    return
  }
  if (plannedEnd === t.endAt) return
  plannedEnd = t.endAt
  void call({ kind: 'rest', token: Math.random().toString(36).slice(2), at: t.endAt, next: t.next ?? t.label })
  window.clearTimeout(check)
  // 2,5 s voor het einde: app nog zichtbaar? Dan zelf piepen en de melding schrappen.
  check = window.setTimeout(() => {
    if (document.visibilityState === 'visible') cancel()
  }, Math.max(0, t.endAt - Date.now() - 2500))
}

/** Eén keer bij het opstarten. */
export function initRestPush() {
  if (!cloudReady) return
  onTimer(sync)
}

export function setRestPush(on: boolean) {
  if (enabled === on) return
  enabled = on
  if (!on) cancel()
  else sync()
}
