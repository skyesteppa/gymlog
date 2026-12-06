// Rusttimer op basis van een eindtijdstip. Als iOS de app pauzeert (scherm op slot),
// klopt de timer nog steeds zodra je de app terug opent.
import { useSyncExternalStore } from 'react'

export interface TimerState {
  endAt: number
  duration: number
  label: string
  /** Wat er na de rust komt, bv. "Leg press · 32,5 kg × 6" */
  next?: string
  /** Al gemeld dat de rust voorbij is? */
  fired: boolean
}

const KEY = 'gymlog.timer'
const listeners = new Set<() => void>()
let state: TimerState | null = read()

function read(): TimerState | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as TimerState) : null
  } catch {
    return null
  }
}

function write(next: TimerState | null) {
  state = next
  try {
    if (next) localStorage.setItem(KEY, JSON.stringify(next))
    else localStorage.removeItem(KEY)
  } catch {
    /* negeren */
  }
  listeners.forEach((l) => l())
}

export function startTimer(seconds: number, label: string, next?: string) {
  if (seconds <= 0) return
  write({ endAt: Date.now() + seconds * 1000, duration: seconds, label, next, fired: false })
}

export function addTime(seconds: number) {
  if (!state) return
  const base = Math.max(state.endAt, Date.now())
  write({ ...state, endAt: base + seconds * 1000, duration: state.duration + seconds, fired: false })
}

export function stopTimer() {
  write(null)
}

export function markFired() {
  if (state) write({ ...state, fired: true })
}

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useTimer(): TimerState | null {
  return useSyncExternalStore(subscribe, () => state)
}

/** Huidige timer (buiten React). */
export function getTimer(): TimerState | null {
  return state
}

/** Luisteren naar wijzigingen (buiten React). */
export function onTimer(l: () => void): () => void {
  listeners.add(l)
  return () => listeners.delete(l)
}
