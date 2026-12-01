// Samen trainen: een live duo-sessie via een realtime-kanaal (Supabase Realtime).
// Om de beurt trainen, elkaars sets zien en om een spotter vragen. Valt het internet weg,
// dan blijft je training gewoon werken; je ziet je maatje dan even niet live.
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useSyncExternalStore } from 'react'
import { beep } from './sound'
import { cloudReady, sb } from './cloud'
import { showToast } from './toast'

export interface DuoPerson {
  name: string
  emoji: string
}

export interface DuoState {
  code: string
  me: DuoPerson
  partner: DuoPerson | null
  /** Je maatje is nu verbonden */
  online: boolean
  turn: 'me' | 'partner' | null
  partnerLast: string | null
  partnerDone: number
  partnerTotal: number
  /** Laatste spotter-vraag van je maatje (tijdstip) */
  spotAt: number | null
}

let state: DuoState | null = null
let channel: RealtimeChannel | null = null
const listeners = new Set<() => void>()

function set(next: DuoState | null) {
  state = next
  listeners.forEach((l) => l())
}
function patch(p: Partial<DuoState>) {
  if (state) set({ ...state, ...p })
}

export function useDuo(): DuoState | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => state,
  )
}

export function newDuoCode(): string {
  return String(Math.floor(1000 + Math.random() * 9000))
}

/** Verbind met een duo-kanaal (zelfde functie voor starten en meedoen). */
export function joinDuo(code: string, me: DuoPerson): void {
  if (!cloudReady) throw new Error('Samen trainen heeft de online database nodig.')
  leaveDuo(false)
  set({ code, me, partner: null, online: false, turn: null, partnerLast: null, partnerDone: 0, partnerTotal: 0, spotAt: null })
  const key = `${me.name}-${Math.random().toString(36).slice(2, 8)}`
  const ch = sb().channel(`duo-${code}`, { config: { broadcast: { self: false }, presence: { key } } })
  channel = ch
  ch.on('presence', { event: 'sync' }, () => {
    const others = Object.entries(ch.presenceState<DuoPerson>()).filter(([k]) => k !== key)
    const p = others[0]?.[1]?.[0]
    if (p && (!state?.partner || state.partner.name !== p.name)) {
      if (!state?.partner) showToast(`${p.name} traint met je mee!`, 'gold', 3000)
      patch({ partner: { name: p.name, emoji: p.emoji } })
    }
    patch({ online: others.length > 0 })
  })
    .on('broadcast', { event: 'set' }, ({ payload }) => {
      patch({ partnerLast: payload.text, partnerDone: payload.done, partnerTotal: payload.total, turn: 'me' })
      showToast(`${state?.partner?.name ?? 'Je maatje'} is klaar. Jouw beurt!`, 'good', 3000)
    })
    .on('broadcast', { event: 'progress' }, ({ payload }) => {
      patch({ partnerDone: payload.done, partnerTotal: payload.total })
    })
    .on('broadcast', { event: 'spot' }, () => {
      patch({ spotAt: Date.now() })
      beep()
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') void ch.track({ name: me.name, emoji: me.emoji })
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') patch({ online: false })
    })
}

/** Deel een afgevinkte set; daarna is je maatje aan de beurt. */
export function duoSendSet(text: string, done: number, total: number) {
  if (!channel || !state) return
  void channel.send({ type: 'broadcast', event: 'set', payload: { text, done, total } })
  patch({ turn: 'partner' })
}

export function duoSendProgress(done: number, total: number) {
  if (!channel || !state) return
  void channel.send({ type: 'broadcast', event: 'progress', payload: { done, total } })
}

export function duoSendSpot() {
  if (!channel || !state) return
  void channel.send({ type: 'broadcast', event: 'spot', payload: {} })
  showToast(`Spotter gevraagd aan ${state.partner?.name ?? 'je maatje'}`, 'info')
}

export function dismissSpot() {
  patch({ spotAt: null })
}

export function leaveDuo(clear = true) {
  if (channel) {
    void channel.untrack()
    void sb().removeChannel(channel)
    channel = null
  }
  if (clear) set(null)
}
