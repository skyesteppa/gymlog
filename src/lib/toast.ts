// Korte meldingen bovenaan het scherm (bv. "+1 rep t.o.v. vorige keer").
import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  text: string
  tone: 'good' | 'info' | 'warn' | 'gold'
}

let current: Toast | null = null
let seq = 0
let hideTimer: number | undefined
const listeners = new Set<() => void>()

export function showToast(text: string, tone: Toast['tone'] = 'good', ms = 2600) {
  current = { id: ++seq, text, tone }
  listeners.forEach((l) => l())
  window.clearTimeout(hideTimer)
  hideTimer = window.setTimeout(() => {
    current = null
    listeners.forEach((l) => l())
  }, ms)
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}
