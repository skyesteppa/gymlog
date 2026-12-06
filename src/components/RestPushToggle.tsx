import { useEffect, useState } from 'react'
import { enablePush, pushState, type PushState } from '../lib/push'
import { setSetting, type Settings } from '../lib/settings'
import { showToast } from '../lib/toast'
import { Toggle } from './ui'

/** Rustmelding op je vergrendelscherm (via de meldingen van Gymlog). */
export function RestPushToggle({ settings }: { settings: Settings }) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void pushState().then(setState)
  }, [])
  if (!state || state === 'unsupported') return null
  if (state === 'install-first')
    return (
      <div className="rounded-2xl bg-card2 p-3 text-sm">
        <b>Rustmelding op je vergrendelscherm</b>: kan alleen als Gymlog op je beginscherm staat en je de app via het icoon opent.
      </div>
    )
  if (state === 'denied')
    return (
      <div className="rounded-2xl bg-card2 p-3 text-sm">
        <b>Rustmelding</b>: meldingen staan uit. Zet ze aan via Instellingen → Meldingen → Gymlog op je iPhone.
      </div>
    )
  return (
    <Toggle
      checked={settings.restPush && state === 'on'}
      label={busy ? 'Even geduld…' : 'Melding als je rust voorbij is'}
      sub="Ook met je scherm op slot of in Spotify. Werkt met internet; zonder bereik piept de app gewoon als je terugkomt."
      onChange={async (v) => {
        if (busy) return
        setBusy(true)
        try {
          if (v && state !== 'on') await enablePush()
          await setSetting('restPush', v)
          setState(await pushState())
          showToast(v ? 'Rustmelding staat aan' : 'Rustmelding staat uit', 'good')
        } catch (e) {
          showToast((e as Error).message, 'warn', 5000)
        } finally {
          setBusy(false)
        }
      }}
    />
  )
}
