import { useToast } from '../lib/toast'
import { cx } from './ui'

export function ToastView() {
  const t = useToast()
  if (!t) return null
  const tone = {
    good: 'bg-good text-white',
    info: 'bg-card text-ink border border-line',
    warn: 'bg-warn text-white',
    gold: 'bg-brand text-white',
  }[t.tone]
  return (
    <div className="pointer-events-none fixed inset-x-0 z-[70] flex justify-center px-4" style={{ top: 'calc(max(env(safe-area-inset-top), 12px) + 70px)' }}>
      <div key={t.id} className={cx('animate-pop max-w-sm rounded-2xl px-4 py-3 text-center text-base font-extrabold shadow-2xl', tone)} role="status">
        {t.text}
      </div>
    </div>
  )
}
