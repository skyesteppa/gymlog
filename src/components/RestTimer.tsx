import { useEffect, useState } from 'react'
import { fmtClock } from '../lib/format'
import { beep, unlockAudio } from '../lib/sound'
import { addTime, markFired, stopTimer, useTimer } from '../lib/timer'

/** Rusttimer onderaan het scherm. Rekent met een eindtijdstip, dus klopt ook na vergrendelen. */
export function RestTimer({ sound }: { sound: boolean }) {
  const t = useTimer()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!t) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 250)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('focus', onVis)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('focus', onVis)
    }
  }, [t])

  const remaining = t ? (t.endAt - now) / 1000 : 0
  const finished = !!t && remaining <= 0

  useEffect(() => {
    if (!t || !finished || t.fired) return
    if (document.visibilityState !== 'visible') return
    // Rust al lang voorbij (bv. app urenlang dicht)? Dan gewoon opruimen.
    if (now - t.endAt > 15 * 60_000) {
      stopTimer()
      return
    }
    if (sound) beep()
    markFired()
  }, [t, finished, now, sound])

  if (!t) return null

  if (finished) {
    return (
      <button
        type="button"
        className="animate-flash mx-2 mb-2 flex min-h-28 w-[calc(100%-1rem)] flex-col items-center justify-center rounded-2xl text-acc-ink shadow-2xl"
        onClick={() => {
          unlockAudio()
          stopTimer()
        }}
      >
        <span className="text-3xl font-black">Rust voorbij!</span>
        <span className="text-base font-semibold">Volgende set · tik om te sluiten</span>
      </button>
    )
  }

  const pct = Math.min(100, Math.max(0, (1 - remaining / t.duration) * 100))
  return (
    <div className="mx-2 mb-2 overflow-hidden rounded-2xl border border-line bg-card2 shadow-2xl">
      <div className="h-1.5 bg-line">
        <div className="h-full bg-acc transition-[width] duration-200" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex items-center gap-2 p-2 pl-4">
        <div className="min-w-0 flex-1">
          <div className="text-4xl leading-none font-black text-acc">{fmtClock(remaining)}</div>
          <div className="truncate text-sm text-mute">{t.label}</div>
        </div>
        <button
          type="button"
          className="h-14 rounded-xl bg-card px-4 text-lg font-bold active:bg-line"
          onClick={() => {
            unlockAudio()
            addTime(30)
          }}
        >
          +30 s
        </button>
        <button type="button" className="h-14 rounded-xl bg-card px-4 text-lg font-bold text-mute active:bg-line" onClick={() => stopTimer()}>
          Overslaan
        </button>
      </div>
    </div>
  )
}
