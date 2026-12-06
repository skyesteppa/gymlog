import { Crown } from 'lucide-react'
import type { Profile } from '../lib/cloud'

export function Avatar({ p, size = 44, crown }: { p?: Profile; size?: number; crown?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0">
      <span className="bg-brand flex items-center justify-center rounded-full" style={{ width: size, height: size, fontSize: size * 0.5 }}>
        {p?.emoji ?? '🙂'}
      </span>
      {crown && (
        <span className="absolute -top-2 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#facc15] text-[#151833] shadow" title="Duelwinnaar van vorige week">
          <Crown size={12} strokeWidth={2.8} />
        </span>
      )}
    </span>
  )
}
