// Het startschema. In de app aan te passen via Meer → Schema aanpassen (eigen versie in de instellingen).

/** Id van een training: 'push', 'pull', … of een id uit een schema op maat (bv. 'fb-a'). */
export type WorkoutId = string
/** Soort training: bepaalt het icoon */
export type WorkoutKind = 'push' | 'pull' | 'legs' | 'upper' | 'lower' | 'full'

export interface Slot {
  id: string
  /** Oefening (bij een accessoire: variant A, week 1–4) */
  ex: string
  /** Accessoire-variant B (week 5–8) */
  exB?: string
  sets: number
  reps: [number, number]
  /** Doel-RIR; leeg bij tijdsoefeningen */
  rir?: [number, number]
  /** Sterretje: laatste set mag naar 0 RIR vanaf week 5 */
  star?: boolean
  /** Rust in seconden [min, max]. 0 = geen pauze (eerste deel van een superset). */
  rest: [number, number]
  ss?: 'A1' | 'A2' | 'B1' | 'B2'
  role?: 'top' | 'backoff'
  /** Bij back-offs: de slot-id van de topset */
  topSlot?: string
  swaps?: string[]
  note?: string
  unit?: 'reps' | 'sec'
  perSide?: boolean
  /** Verwijderd uit het schema (blijft bestaan voor de historiek) */
  hidden?: boolean
}

export interface Workout {
  id: WorkoutId
  name: string
  slots: Slot[]
  /** Soort (voor het icoon); standaard = de id */
  kind?: WorkoutKind
  /** Eigen kleur (schema op maat) */
  color?: string
}

export const DEFAULT_WORKOUTS: Workout[] = [
  {
    id: 'push',
    name: 'Push',
    slots: [
      { id: 'push-top', ex: 'bench', role: 'top', sets: 1, reps: [4, 6], rir: [1, 2], rest: [180, 240], swaps: ['db-bench'] },
      { id: 'push-backoff', ex: 'bench', role: 'backoff', topSlot: 'push-top', sets: 3, reps: [6, 8], rir: [2, 2], rest: [180, 180], swaps: ['db-bench'] },
      { id: 'push-incline', ex: 'incline-db', sets: 3, reps: [6, 10], rir: [1, 2], rest: [120, 180] },
      { id: 'push-shoulder', ex: 'seated-db-press', exB: 'machine-shoulder-press', sets: 2, reps: [6, 10], rir: [1, 2], rest: [120, 120] },
      { id: 'push-fly', ex: 'cable-fly', exB: 'pec-deck', ss: 'A1', sets: 2, reps: [12, 15], rir: [1, 1], rest: [0, 0] },
      { id: 'push-lateral', ex: 'db-lateral', exB: 'cable-lateral', ss: 'A2', sets: 2, reps: [12, 20], rir: [1, 1], star: true, rest: [90, 90] },
      { id: 'push-triceps', ex: 'skullcrusher', exB: 'oh-cable-ext', sets: 3, reps: [8, 12], rir: [1, 2], rest: [90, 90], swaps: ['pushdown'] },
    ],
  },
  {
    id: 'pull',
    name: 'Pull',
    slots: [
      { id: 'pull-pullup', ex: 'pullup', sets: 3, reps: [5, 8], rir: [1, 2], rest: [180, 180], swaps: ['lat-pulldown'] },
      { id: 'pull-row', ex: 'tbar-row', sets: 3, reps: [6, 10], rir: [1, 2], rest: [120, 180], swaps: ['machine-row'] },
      { id: 'pull-pulldown', ex: 'ng-pulldown', sets: 2, reps: [10, 12], rir: [1, 1], rest: [120, 120] },
      { id: 'pull-sarow', ex: 'sa-db-row', exB: 'sa-cable-row', sets: 2, reps: [8, 12], rir: [1, 2], rest: [90, 90] },
      { id: 'pull-revfly', ex: 'rev-db-fly', exB: 'face-pull', ss: 'A1', sets: 3, reps: [12, 20], rir: [1, 1], rest: [0, 0] },
      { id: 'pull-curl', ex: 'ez-curl', exB: 'cable-curl', ss: 'A2', sets: 3, reps: [8, 12], rir: [1, 1], rest: [90, 90] },
      { id: 'pull-hammer', ex: 'hammer-curl', exB: 'preacher-curl', sets: 2, reps: [10, 15], rir: [1, 1], star: true, rest: [90, 90] },
    ],
  },
  {
    id: 'legs',
    name: 'Legs',
    slots: [
      { id: 'legs-top', ex: 'leg-press', role: 'top', sets: 1, reps: [6, 8], rir: [1, 2], rest: [180, 180], swaps: ['leg-press-high', 'hack-squat'] },
      { id: 'legs-backoff', ex: 'leg-press', role: 'backoff', topSlot: 'legs-top', sets: 2, reps: [8, 12], rir: [2, 2], rest: [180, 180], swaps: ['leg-press-high', 'hack-squat'] },
      { id: 'legs-rdl', ex: 'db-rdl', sets: 3, reps: [6, 10], rir: [2, 2], rest: [120, 180], swaps: ['back-ext'] },
      { id: 'legs-curl', ex: 'seated-leg-curl', exB: 'lying-leg-curl', sets: 3, reps: [8, 12], rir: [1, 1], star: true, rest: [90, 90] },
      { id: 'legs-ext', ex: 'leg-ext', exB: 'leg-ext-1', sets: 2, reps: [12, 15], rir: [1, 1], rest: [90, 90], swaps: ['spanish-squat'], note: 'Alleen als pijnvrij' },
      { id: 'legs-calf', ex: 'standing-calf', exB: 'lp-calf', ss: 'A1', sets: 3, reps: [8, 12], rir: [1, 1], rest: [0, 0] },
      { id: 'legs-core', ex: 'cable-crunch', exB: 'hanging-knee-raise', ss: 'A2', sets: 3, reps: [10, 15], rir: [1, 2], rest: [90, 90], swaps: ['dead-bug'] },
      { id: 'legs-calf-extra', ex: 'standing-calf', exB: 'lp-calf', sets: 1, reps: [10, 15], rir: [1, 1], rest: [90, 90], note: 'Extra set kuiten' },
    ],
  },
  {
    id: 'upper',
    name: 'Upper',
    slots: [
      { id: 'up-bench', ex: 'paused-bench', sets: 3, reps: [6, 8], rir: [2, 2], rest: [120, 180], swaps: ['db-bench'] },
      { id: 'up-pullup', ex: 'pullup', sets: 3, reps: [6, 10], rir: [1, 2], rest: [120, 180], swaps: ['lat-pulldown'] },
      { id: 'up-incline', ex: 'incline-db', sets: 2, reps: [8, 12], rir: [1, 2], rest: [120, 120] },
      { id: 'up-row', ex: 'cs-row', sets: 3, reps: [8, 12], rir: [1, 2], rest: [120, 120], swaps: ['machine-row', 'tbar-row'] },
      { id: 'up-lateral', ex: 'db-lateral', exB: 'cable-lateral', ss: 'A1', sets: 2, reps: [12, 20], rir: [1, 1], rest: [0, 0] },
      { id: 'up-reardelt', ex: 'cable-rear-delt', exB: 'reverse-pec-deck', ss: 'A2', sets: 2, reps: [12, 20], rir: [1, 1], rest: [90, 90] },
      { id: 'up-curl', ex: 'incline-db-curl', exB: 'bayesian-curl', ss: 'B1', sets: 2, reps: [10, 12], rir: [1, 1], rest: [0, 0] },
      { id: 'up-triceps', ex: 'rope-pushdown', exB: 'vbar-pushdown', ss: 'B2', sets: 2, reps: [10, 15], rir: [1, 1], star: true, rest: [90, 90] },
    ],
  },
  {
    id: 'lower',
    name: 'Lower',
    slots: [
      { id: 'low-squat', ex: 'hack-squat', sets: 3, reps: [8, 12], rir: [1, 2], rest: [180, 180], swaps: ['leg-press-high', 'box-squat', 'leg-press'] },
      { id: 'low-hip', ex: 'hip-thrust', sets: 3, reps: [6, 10], rir: [1, 2], rest: [120, 180], swaps: ['machine-hip-thrust', 'glute-bridge'] },
      { id: 'low-curl', ex: 'lying-leg-curl', exB: 'seated-leg-curl', sets: 3, reps: [10, 15], rir: [1, 1], star: true, rest: [90, 90] },
      { id: 'low-ext', ex: 'leg-ext', exB: 'leg-ext-1', sets: 2, reps: [12, 15], rir: [1, 1], rest: [90, 90], swaps: ['spanish-squat'], note: 'Alleen als pijnvrij' },
      { id: 'low-calf', ex: 'seated-calf', exB: 'standing-calf', sets: 3, reps: [10, 15], rir: [1, 1], rest: [90, 90] },
      { id: 'low-deadbug', ex: 'dead-bug', ss: 'A1', sets: 2, reps: [8, 10], rir: [2, 2], rest: [0, 0], perSide: true },
      { id: 'low-plank', ex: 'side-plank', ss: 'A2', sets: 2, reps: [25, 40], rest: [60, 60], unit: 'sec', perSide: true },
    ],
  },
]

/** Kleur per soort training (werkt met witte tekst erop). */
export const KIND_COLOR: Record<WorkoutKind, string> = {
  push: '#ea580c',
  pull: '#2563eb',
  legs: '#15803d',
  upper: '#9333ea',
  lower: '#db2777',
  full: '#0891b2',
}

/** Kleur per training. Ook voor trainingen uit een vorig schema (historiek) of onbekende ids. */
export const WORKOUT_META: Record<WorkoutId, { color: string }> = new Proxy({} as Record<WorkoutId, { color: string }>, {
  get(target, key: string) {
    if (key in target) return target[key]
    if (key in KIND_COLOR) return { color: KIND_COLOR[key as WorkoutKind] }
    return { color: '#64748b' }
  },
})

// ---------- Huidig schema (standaard of je eigen versie) ----------

/** Het schema dat nu actief is. Wordt vervangen door setProgram(). */
export let WORKOUTS: Workout[] = DEFAULT_WORKOUTS
const byId: Record<WorkoutId, Workout> = {}
/** Training op id. Onbekend (bv. uit een gewist schema) → een lege training met een leesbare naam. */
export const WORKOUT_BY_ID: Record<WorkoutId, Workout> = new Proxy(byId, {
  get(target, key: string) {
    if (key in target) return target[key]
    if (typeof key !== 'string') return undefined
    return { id: key, name: key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, ' '), slots: [] }
  },
  has(target, key) {
    return key in target
  },
})
let archiveRef: Workout[] | undefined = undefined
/** Trainingen uit vorige schema's: blijven opzoekbaar voor je historiek */
let ARCHIVE: Workout[] = []
const slotsById: Record<string, Slot> = {}
/** Extra oefeningen die tijdens een training werden toegevoegd (horen bij die training, niet bij het schema) */
const EXTRA_SLOTS: Record<string, Slot> = {}
export const SLOT_BY_ID: Record<string, Slot> = new Proxy(slotsById, {
  get(target, key: string) {
    return target[key] ?? EXTRA_SLOTS[key]
  },
})

/** Een slot van een losse, toegevoegde oefening opzoekbaar maken. */
export function registerExtraSlot(s: Slot) {
  EXTRA_SLOTS[s.id] = s
}
let currentRef: Workout[] | null | undefined = undefined

function rebuild() {
  for (const k of Object.keys(SLOT_BY_ID)) delete SLOT_BY_ID[k]
  // Standaard-slots blijven altijd opzoekbaar, zodat oude trainingen nooit breken
  for (const k of Object.keys(byId)) delete byId[k]
  for (const k of Object.keys(WORKOUT_META)) delete (WORKOUT_META as Record<string, unknown>)[k]
  for (const w of [...DEFAULT_WORKOUTS, ...ARCHIVE]) {
    byId[w.id] = w
    if (w.color) WORKOUT_META[w.id] = { color: w.color }
    for (const s of w.slots) SLOT_BY_ID[s.id] = s
  }
  for (const w of WORKOUTS) {
    if (w.color) WORKOUT_META[w.id] = { color: w.color }
    WORKOUT_BY_ID[w.id] = w
    for (const s of w.slots) SLOT_BY_ID[s.id] = s
  }
}
rebuild()

/** Zet het actieve schema (null = standaardschema). */
export function setProgram(custom: Workout[] | null | undefined, archive?: Workout[]) {
  if (custom === currentRef && archive === archiveRef) return
  currentRef = custom
  archiveRef = archive
  ARCHIVE = archive ?? []
  WORKOUTS = custom && custom.length ? custom : DEFAULT_WORKOUTS
  rebuild()
}

/** Oefeningen die nu in een training staan (zonder verwijderde). */
export function activeSlots(w: Workout): Slot[] {
  return w.slots.filter((s) => !s.hidden)
}

/** Zoek een slot op; onbekende slot (zou niet mogen) → een veilige vervanger. */
export function slotOf(id: string, exerciseId = 'bench'): Slot {
  return SLOT_BY_ID[id] ?? { id, ex: exerciseId, sets: 3, reps: [8, 12], rir: [1, 2], rest: [90, 90] }
}

/** Startgewichten (aanpasbaar in Instellingen). Back-offs worden berekend uit de topset. */
export const START_WEIGHTS: Record<string, number> = {
  bench: 55,
  'incline-db': 22,
  'cable-fly': 32,
  'pec-deck': 32,
  'ng-pulldown': 43,
  pullup: 21,
  'ez-curl': 15,
  'db-rdl': 18,
}

/** Wissel-alternatieven voor een slot: eigen lijst + de andere accessoire-variant. */
export function suggestedSwaps(slot: Slot, current: string): string[] {
  const out = [slot.ex, ...(slot.exB ? [slot.exB] : []), ...(slot.swaps ?? [])]
  return [...new Set(out)].filter((id) => id !== current)
}

/** De superset-partner van een slot binnen dezelfde training. */
export function supersetPartner(workout: Workout, slot: Slot): Slot | undefined {
  if (!slot.ss) return undefined
  const letter = slot.ss[0]
  const other = slot.ss[1] === '1' ? '2' : '1'
  return activeSlots(workout).find((s) => s.ss === `${letter}${other}`)
}
