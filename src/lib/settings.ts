// Instellingen, bewaard in de tabel 'settings' van de lokale database.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { DEFAULT_INCREMENT, EXERCISES } from '../data/exercises'
import { START_WEIGHTS } from '../data/program'

export interface Settings {
  onboarded: boolean
  /** Maandag van week 1 van de huidige (of een eerdere) cyclus */
  cycleAnchor: string | null
  startWeights: Record<string, number>
  increments: Record<string, number>
  backoffPct: number
  keepAwake: boolean
  sound: boolean
  lastBackup: number | null
  /** Pull-up standaard assisted? */
  pullupAssist: boolean
  /** Vaste notitie per oefening (bv. "zitting 4") */
  exNotes: Record<string, string>
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  cycleAnchor: null,
  startWeights: START_WEIGHTS,
  increments: {},
  backoffPct: 7.5,
  keepAwake: true,
  sound: true,
  lastBackup: null,
  pullupAssist: true,
  exNotes: {},
}

export async function loadSettings(): Promise<Settings> {
  const rows = await db.settings.toArray()
  const s: Record<string, unknown> = { ...DEFAULT_SETTINGS }
  for (const r of rows) s[r.key] = r.value
  return s as unknown as Settings
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.settings.put({ key, value })
}

/** React-hook: leest de instellingen en blijft up-to-date. undefined tijdens het laden. */
export function useSettings(): Settings | undefined {
  return useLiveQuery(loadSettings, [])
}

/** Stapgrootte voor een oefening (kg). */
export function incrementFor(settings: Settings, exId: string, assist?: boolean): number {
  const custom = settings.increments[exId]
  const ex = EXERCISES[exId]
  if (ex?.canAssist) {
    if (assist) return custom ?? DEFAULT_INCREMENT.assist
    return 2.5
  }
  if (custom != null) return custom
  return ex ? DEFAULT_INCREMENT[ex.equip] : 2.5
}
