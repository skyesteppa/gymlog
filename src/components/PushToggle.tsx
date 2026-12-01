import { useEffect, useState } from 'react'
import { disablePush, enablePush, pushState, type PushState } from '../lib/push'
import { showToast } from '../lib/toast'
import { Toggle } from './ui'

/** Schakelaar voor meldingen op je vergrendelscherm, met uitleg als het (nog) niet kan. */
export function PushToggle() {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    void pushState().then(setState)
  }, [])
  if (!state || state === 'unsupported') return null

  if (state === 'install-first') {
    return (
      <div className="rounded-2xl bg-card2 p-3 text-sm">
        <b>Meldingen</b>: zet Gymlog eerst op je beginscherm (Safari → deelknop → Zet op beginscherm) en open de app via het icoon.
      </div>
    )
  }
  if (state === 'denied') {
    return (
      <div className="rounded-2xl bg-card2 p-3 text-sm">
        <b>Meldingen staan uit.</b> Zet ze aan via Instellingen → Meldingen → Gymlog op je iPhone.
      </div>
    )
  }
  return (
    <Toggle
      checked={state === 'on'}
      label={busy ? 'Even geduld…' : 'Meldingen'}
      sub="Als iemand je aanmoedigt, port, reageert of traint, ook als de app dicht is."
      onChange={async (v) => {
        if (busy) return
        setBusy(true)
        try {
          if (v) await enablePush()
          else await disablePush()
          setState(await pushState())
          showToast(v ? 'Meldingen staan aan' : 'Meldingen staan uit', 'good')
        } catch (e) {
          showToast((e as Error).message, 'warn', 5000)
        } finally {
          setBusy(false)
        }
      }}
    />
  )
}
