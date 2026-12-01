import { Hand, Users, WifiOff, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cloudReady, getMyProfile, saveProfile } from '../lib/cloud'
import { dismissSpot, duoSendSpot, joinDuo, leaveDuo, newDuoCode, useDuo, type DuoPerson } from '../lib/duo'
import { Btn, cx, Segmented, Sheet } from './ui'

/** Blad om een duo-sessie te starten of mee te doen. */
export function DuoSheet({ open, onClose, onOffline }: { open: boolean; onClose: () => void; onOffline: (partner: string) => void }) {
  const duo = useDuo()
  const [me, setMe] = useState<DuoPerson | null | undefined>(undefined)
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'start' | 'join'>('start')
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const online = navigator.onLine && cloudReady

  useEffect(() => {
    if (!open || !online) return
    void getMyProfile()
      .then((p) => setMe(p ? { name: p.name, emoji: p.emoji } : null))
      .catch(() => setMe(null))
  }, [open, online])

  // Maatje verbonden → blad sluiten
  useEffect(() => {
    if (open && duo?.partner) onClose()
  }, [open, duo?.partner, onClose])

  if (!open) return null

  if (!online) {
    return (
      <Sheet open title="Samen trainen" onClose={onClose}>
        <div className="mb-3 flex items-start gap-2 rounded-2xl bg-card2 p-3">
          <WifiOff size={20} className="mt-0.5 shrink-0 text-mute" />
          <p className="text-sm">
            Geen internet. Live samen trainen lukt nu niet, maar je kan wel noteren met wie je traint. Dat telt mee voor je badges en de groep.
          </p>
        </div>
        <input
          className="mb-3 h-14 w-full rounded-2xl bg-card2 px-4 text-lg text-ink outline-none focus:ring-2 focus:ring-acc"
          placeholder="Naam van je maatje"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Btn variant="primary" className="h-14 w-full" disabled={!name.trim()} onClick={() => onOffline(name.trim())}>
          Noteer: samen met {name.trim() || '…'}
        </Btn>
      </Sheet>
    )
  }

  const start = async (c: string) => {
    setErr(null)
    try {
      let person = me
      if (!person) {
        if (!name.trim()) throw new Error('Vul eerst je naam in.')
        await saveProfile(name.trim(), '💪')
        person = { name: name.trim(), emoji: '💪' }
        setMe(person)
      }
      joinDuo(c, person)
    } catch (e) {
      setErr((e as Error).message)
    }
  }

  return (
    <Sheet open title="Samen trainen" onClose={onClose}>
      {me === null && (
        <input
          className="mb-3 h-14 w-full rounded-2xl bg-card2 px-4 text-lg text-ink outline-none focus:ring-2 focus:ring-acc"
          placeholder="Je naam (zo ziet je maatje je)"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      )}
      {duo && !duo.partner ? (
        <div className="text-center">
          <div className="text-sm font-bold text-mute uppercase">Jouw duo-code</div>
          <div className="text-brand my-2 font-mono text-6xl font-black tracking-[0.2em]">{duo.code}</div>
          <p className="text-mute">Laat je maatje in zijn Gymlog op "Samen trainen → Doe mee" tikken en deze code ingeven.</p>
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-mute">
            <span className="h-2 w-2 animate-pulse rounded-full bg-acc" /> Wachten op je maatje…
          </div>
          <Btn variant="ghost" className="mt-3 w-full" onClick={() => leaveDuo()}>
            Annuleren
          </Btn>
        </div>
      ) : (
        <>
          <div className="mb-3">
            <Segmented
              value={mode}
              onChange={setMode}
              options={[
                { value: 'start', label: 'Starten' },
                { value: 'join', label: 'Doe mee' },
              ]}
            />
          </div>
          {mode === 'start' ? (
            <>
              <p className="mb-3 text-mute">Je krijgt een code van 4 cijfers. Jullie trainen om de beurt, zien elkaars sets en kunnen om een spotter vragen.</p>
              <Btn variant="primary" className="h-14 w-full" onClick={() => void start(newDuoCode())}>
                Maak een duo-code
              </Btn>
            </>
          ) : (
            <>
              <input
                className="mb-3 h-16 w-full rounded-2xl bg-card2 text-center font-mono text-4xl font-black tracking-[0.3em] text-ink outline-none focus:ring-2 focus:ring-acc"
                placeholder="1234"
                inputMode="numeric"
                maxLength={4}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
              <Btn variant="primary" className="h-14 w-full" disabled={code.length !== 4} onClick={() => void start(code)}>
                Doe mee
              </Btn>
            </>
          )}
        </>
      )}
      {err && <p className="mt-3 font-semibold text-bad">{err}</p>}
    </Sheet>
  )
}

/** Balk tijdens een duo-sessie: wie is aan de beurt, laatste set van je maatje, spotter. */
export function DuoBar({ onStop }: { onStop: () => void }) {
  const duo = useDuo()
  if (!duo?.partner) return null
  const p = duo.partner
  return (
    <>
      <div className="mx-4 mt-3 rounded-3xl border-2 border-info/40 bg-card p-3 shadow-card">
        <div className="flex items-center gap-3">
          <span className="relative">
            <span className="bg-brand flex h-11 w-11 items-center justify-center rounded-full text-2xl">{p.emoji}</span>
            <span className={cx('absolute -right-0.5 -bottom-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-card', duo.online ? 'bg-good' : 'bg-mute')} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-bold text-info">
              <Users size={14} /> Samen met {p.name}
              {!duo.online && <span className="text-mute">(even offline)</span>}
            </div>
            <div className={cx('text-lg leading-tight font-black', duo.turn === 'me' ? 'text-good' : duo.turn === 'partner' ? 'text-acc' : '')}>
              {duo.turn === 'me' ? 'Jouw beurt!' : duo.turn === 'partner' ? `Beurt van ${p.name}` : 'Wie begint?'}
            </div>
            {duo.partnerLast && (
              <div className="truncate text-sm text-mute">
                {p.name}: {duo.partnerLast} · {duo.partnerDone}/{duo.partnerTotal} sets
              </div>
            )}
          </div>
          <button type="button" aria-label="Duo stoppen" onClick={onStop} className="flex h-9 w-9 items-center justify-center rounded-xl bg-card2 text-mute">
            <X size={18} />
          </button>
        </div>
        <button type="button" onClick={duoSendSpot} className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-warn/12 font-black text-warn active:scale-[0.99]">
          <Hand size={18} /> Spotter nodig!
        </button>
      </div>

      {duo.spotAt && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-6" onClick={dismissSpot}>
          <div className="animate-pop w-full max-w-sm rounded-3xl bg-warn p-6 text-center text-white shadow-2xl">
            <Hand size={48} className="mx-auto" />
            <div className="mt-2 text-3xl font-black">{p.name} heeft een spotter nodig!</div>
            <div className="mt-1 font-semibold">Tik om te sluiten</div>
          </div>
        </div>
      )}
    </>
  )
}
