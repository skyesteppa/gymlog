// De lokale database op je iPhone (IndexedDB via Dexie). Niets gaat naar een server.
import Dexie, { type EntityTable } from 'dexie'
import { registerExtraSlot, type Slot, type WorkoutId } from './data/program'

export interface Target {
  sets: number
  repMin: number
  repMax: number
  rirMin: number | null
  rirMax: number | null
  /** Laatste set mag naar 0 RIR (week 5–7, sterretje) */
  star: boolean
  unit: 'reps' | 'sec'
  perSide: boolean
}

export interface LoggedSet {
  /** drop = dropset: meteen na een set, lichter, zo veel mogelijk reps */
  kind: 'warmup' | 'work' | 'drop'
  weight: number | null
  reps: number | null
  rir: number | null
  done: boolean
  doneAt?: number
}

export type Pain = 'knie' | 'onderrug' | 'schouder' | 'elleboog' | 'pols'
export const PAINS: Pain[] = ['knie', 'onderrug', 'schouder', 'elleboog', 'pols']

export interface Entry {
  slotId: string
  exerciseId: string
  target: Target
  sets: LoggedSet[]
  /** Pull-up: true = assisted (gewicht = assistentie) */
  assist?: boolean
  /** Pijn gemeld tijdens deze oefening */
  pain?: Pain[]
  /** Startgewicht geschat uit deze oefening (eerste keer) */
  estimatedFrom?: string
  /** Sets bijgestuurd door je spierfeedback (+1, −1…) */
  volAdj?: number
  /** Tijdens de training toegevoegd: de eigen instellingen van deze oefening */
  slot?: Slot
}

export interface Session {
  id?: number
  workout: WorkoutId
  /** Lokale datum YYYY-MM-DD */
  date: string
  startedAt: number
  finishedAt?: number
  status: 'active' | 'done'
  cycle: number
  week: number
  deload: boolean
  note: string
  entries: Entry[]
  /** Check-in vóór de training */
  checkin?: Checkin
  /** Samen getraind met (naam van je maatje) */
  duo?: { partner: string; code?: string }
  /** Jouw gevoel per spier na deze training */
  feel?: Partial<Record<string, 'meer' | 'goed' | 'teveel'>>
}

export interface Checkin {
  /** 1 = slecht, 2 = oké, 3 = goed */
  sleep: 1 | 2 | 3
  energy: 1 | 2 | 3
  pain: Pain[]
  /** Lichtere dag gekozen: 1 set minder, RIR +1 */
  light: boolean
}

export interface BodyWeight {
  date: string
  kg: number
}

export interface Waist {
  date: string
  cm: number
}

export interface Photo {
  id?: number
  date: string
  pose: 'voor' | 'zij' | 'rug'
  blob: Blob
  width: number
  height: number
}

export interface SettingRow {
  key: string
  value: unknown
}

/** Te delen activiteit die wacht op internet (gym met slecht bereik). */
export interface OutboxItem {
  id?: number
  clientId: string
  payload: Record<string, unknown>
  createdAt: number
}

export const db = new Dexie('gymlog') as Dexie & {
  sessions: EntityTable<Session, 'id'>
  bodyweight: EntityTable<BodyWeight, 'date'>
  waist: EntityTable<Waist, 'date'>
  photos: EntityTable<Photo, 'id'>
  settings: EntityTable<SettingRow, 'key'>
  outbox: EntityTable<OutboxItem, 'id'>
}

db.version(1).stores({
  sessions: '++id, status, date, workout',
  bodyweight: 'date',
  waist: 'date',
  photos: '++id, date, pose',
  settings: 'key',
})
// Versie 2: wachtrij voor de groep (bestaande gegevens blijven gewoon staan)
db.version(2).stores({
  outbox: '++id, clientId',
})

// Toegevoegde oefeningen: hun instellingen opzoekbaar maken telkens een training gelezen wordt
db.sessions.hook('reading', (s: Session) => {
  for (const e of s.entries ?? []) if (e.slot) registerExtraSlot(e.slot)
  return s
})

/** Vraag de browser om de gegevens niet automatisch op te ruimen. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    /* niet ondersteund: geen probleem */
  }
}
