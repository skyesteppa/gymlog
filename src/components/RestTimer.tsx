import { Plus, SkipForward } from 'lucide-react'
import { useEffect, useState } from 'react'
import { fmtClock } from '../lib/format'
import { beep, unlockAudio } from '../lib/sound'
import { addTime, markFired, stopTimer, useTimer } from '../lib/timer'
import { Ring } from './Icons'

/** Rusttimer onderaan: ring met de resterende tijd en wat er hierna komt. Klopt ook na vergrendelen. */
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
        className="animate-flash bg-brand mx-2 mb-2 flex min-h-24 w-[calc(100%-1rem)] flex-col items-center justify-center rounded-3xl px-4 text-white shadow-2xl"
        onClick={() => {
          unlockAudio()
          stopTimer()
        }}
      >
        <span className="text-3xl font-black">Rust voorbij!</span>
        <span className="text-base font-semibold">{t.next ? `Nu: ${t.next}` : 'Volgende set'} · tik om te sluiten</span>
      </button>
    )
  }

  const left = Math.max(0, remaining)
  return (
    <div className="mx-2 mb-2 flex items-center gap-3 rounded-3xl border border-line bg-card p-2.5 shadow-2xl">
      <Ring value={1 - left / t.duration} size={66} stroke={7} color="var(--color-acc)" track="var(--color-card2)">
        <span className="text-lg font-black tabular-nums">{fmtClock(left)}</span>
      </Ring>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold tracking-wider text-mute uppercase">Rust</div>
        {t.next ? (
          <div className="line-clamp-2 text-[15px] leading-tight font-extrabold">
            <span className="text-mute">Volgende: </span>
            {t.next}
          </div>
        ) : (
          <div className="truncate text-base font-extrabold">{t.label.replace(/^Rust · /, '')}</div>
        )}
      </div>
      <button
        type="button"
        aria-label="30 seconden extra"
        className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-card2 text-xs font-bold active:bg-line"
        onClick={() => {
          unlockAudio()
          addTime(30)
        }}
      >
        <Plus size={18} strokeWidth={2.6} />
        30 s
      </button>
      <button
        type="button"
        aria-label="Rust overslaan"
        className="flex h-14 w-14 flex-col items-center justify-center rounded-2xl bg-card2 text-xs font-bold text-mute active:bg-line"
        onClick={() => stopTimer()}
      >
        <SkipForward size={18} strokeWidth={2.6} />
        Klaar
      </button>
    </div>
  )
}
