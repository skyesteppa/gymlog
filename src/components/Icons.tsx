// Eén consistente iconenset (Lucide) in plaats van emoji.
import type { ReactNode } from 'react'
import { BicepsFlexed, Dumbbell, Footprints, Mountain, Zap, type LucideIcon } from 'lucide-react'
import { WORKOUT_META, type WorkoutId } from '../data/program'

export const WORKOUT_ICON: Record<WorkoutId, LucideIcon> = {
  push: Dumbbell,
  pull: Mountain,
  legs: Footprints,
  upper: BicepsFlexed,
  lower: Zap,
}

/** Gekleurd tegeltje met het icoon van een training. */
export function WorkoutTile({ id, size = 56, radius = 18 }: { id: WorkoutId; size?: number; radius?: number }) {
  const Icon = WORKOUT_ICON[id]
  return (
    <span
      className="flex shrink-0 items-center justify-center text-white"
      style={{ width: size, height: size, borderRadius: radius, background: WORKOUT_META[id].color }}
    >
      <Icon size={size * 0.5} strokeWidth={2.2} />
    </span>
  )
}

/** Ring die zich vult (0–1), met inhoud in het midden. */
export function Ring({ value, size = 64, stroke = 6, color = 'currentColor', track = 'rgb(255 255 255 / 0.25)', children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="absolute inset-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.3s linear' }}
        />
      </svg>
      <span className="relative">{children}</span>
    </span>
  )
}
