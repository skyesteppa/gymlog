// Instellingen, bewaard in de tabel 'settings' van de lokale database.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { DEFAULT_INCREMENT, EXERCISES } from '../data/exercises'
import { START_WEIGHTS, type Workout } from '../data/program'
import type { CustomExercise, Joint } from '../data/exercises'
import type { PlanProfile } from './generator'
import type { MuscleAdj } from './feedback'
import type { ThemePref } from './theme'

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
  theme: ThemePref
  /** Doel voor je lichaamsgewicht */
  goal: Goal
  /** Gewenst tempo in % lichaamsgewicht per week [min, max] */
  rate: [number, number]
  /** Gewicht van de stang voor de schijvencalculator */
  barWeight: number
  /** Eigen versie van het schema (null = standaard) */
  program: Workout[] | null
  /** Deload-voorstel weggeklikt voor deze week (maandag als sleutel) */
  deloadDismissed: string | null
  /** Weekrapport gezien (maandag van de week waarover het rapport gaat) */
  reportSeen: string | null
  /** Groep met vrienden (id in Supabase), of null */
  groupId: string | null
  /** Trainingen automatisch delen met de groep */
  shareWorkouts: boolean
  /** Gevoelige plekken (uit de schema-wizard): wissels sparen deze */
  joints: Joint[]
  /** Antwoorden van de schema-wizard, of null */
  planProfile: PlanProfile | null
  /** Trainingen uit vorige schema's (voor je historiek) */
  programArchive: Workout[]
  /** Zelf toegevoegde oefeningen */
  customExercises: CustomExercise[]
  /** Sets per spier bijgestuurd door je feedback na trainingen */
  muscleAdj: MuscleAdj | null
  /** Feedback aan/uit na elke training */
  askFeedback: boolean
  /** Melding op je vergrendelscherm als je rust voorbij is */
  restPush: boolean
  /** Dagen waarop je een stretchroutine afwerkte (YYYY-MM-DD, laatste 60) */
  stretchLog: string[]
  /** Stretchroutines alleen met staande oefeningen (geen mat nodig) */
  stretchStanding: boolean
}

export type Goal = 'opbouwen' | 'behouden' | 'afvallen'
export const GOAL_RATE: Record<Goal, [number, number]> = {
  opbouwen: [0.25, 0.5],
  behouden: [-0.1, 0.1],
  afvallen: [-1, -0.5],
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
  theme: 'licht',
  goal: 'opbouwen',
  rate: GOAL_RATE.opbouwen,
  barWeight: 20,
  program: null,
  deloadDismissed: null,
  reportSeen: null,
  groupId: null,
  shareWorkouts: true,
  joints: [],
  planProfile: null,
  programArchive: [],
  customExercises: [],
  muscleAdj: null,
  askFeedback: true,
  restPush: false,
  stretchLog: [],
  stretchStanding: false,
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

/** Ander schema actief zetten. Het vorige schema gaat naar het archief, zodat je historiek leesbaar blijft. */
export async function switchProgram(settings: Settings, next: Workout[] | null) {
  if (settings.program) {
    const keep = [...settings.programArchive, ...settings.program]
    await setSetting('programArchive', keep.slice(-60))
  }
  await setSetting('program', next)
}
