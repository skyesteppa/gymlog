// Meldingen op je vergrendelscherm (Web Push). Werkt op iPhone vanaf iOS 16.4, alleen als de app op je beginscherm staat.

import { VAPID_PUBLIC_KEY } from '../cloud-config'
import { cloudReady, ensureUser, sb } from './cloud'

export type PushState = 'unsupported' | 'install-first' | 'denied' | 'off' | 'on'

function isStandalone(): boolean {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isIOS(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent)
}

function keyBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64url.length % 4)) % 4)
  const b64 = (b64url + pad).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(raw.length))
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i)
  return out
}

export async function pushState(): Promise<PushState> {
  if (!cloudReady || !VAPID_PUBLIC_KEY) return 'unsupported'
  if (isIOS() && !isStandalone()) return 'install-first'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}


/** Meldingen aanzetten. Moet vanuit een tik van de gebruiker gebeuren (iOS-regel). */
export async function enablePush(): Promise<void> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Je hebt meldingen niet toegestaan. Dat kan je later wijzigen in Instellingen → Meldingen → Gymlog.')
  const reg = await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }))
  const uid = await ensureUser()
  const json = sub.toJSON()
  const { error } = await sb().from('push_subs').upsert({ endpoint: json.endpoint, user_id: uid, sub: json })
  if (error) throw new Error(`Meldingen aanzetten mislukt: ${error.message}`)
}

export async function disablePush(): Promise<void> {
  const reg = await navigator.serviceWorker.getRegistration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await sb().from('push_subs').delete().eq('endpoint', sub.endpoint)
  await sub.unsubscribe()
}
