// Schema op maat: uit een paar antwoorden (dagen, doel, niveau, materiaal, tijd, gevoelige plekken, focus)
// een volledig weekschema maken dat werkt met de 8-wekencyclus van de app.
//
// Gebaseerd op:
// - Elke spier ±2× per week trainen en 10–20 harde sets per spier per week (Schoenfeld e.a.; Pelland 2024).
// - 2–3 dagen: full body. 4 dagen: upper/lower. 5 dagen: push/pull/legs + upper/lower. 6 dagen: PPL × 2.
// - Oefeningkeuze: zittende leg curl > liggende (Maeo 2021), triceps boven het hoofd (Maeo 2022),
//   staande kuiten voor de grote kuitspier, RDL/hip thrust voor hamstrings en billen.

import { EXERCISES, stressedBy, type Equip, type Joint } from '../data/exercises'
import { KIND_COLOR, type Slot, type Workout, type WorkoutKind } from '../data/program'

export type Days = 2 | 3 | 4 | 5 | 6
export type PlanGoal = 'kracht' | 'spiermassa' | 'fit'
export type Level = 'beginner' | 'gevorderd'
export type Gear = 'gym' | 'vrij' | 'thuis'
export type Focus = 'geen' | 'borst' | 'rug' | 'schouders' | 'armen' | 'benen' | 'billen'
export type Minutes = 45 | 60 | 75 | 90

export interface PlanProfile {
  days: Days
  goal: PlanGoal
  level: Level
  gear: Gear
  minutes: Minutes
  joints: Joint[]
  focus: Focus
}

export const DEFAULT_PROFILE: PlanProfile = { days: 3, goal: 'spiermassa', level: 'beginner', gear: 'gym', minutes: 60, joints: [], focus: 'geen' }

const ALL: Equip[] = ['barbell', 'dumbbell', 'cable', 'machine', 'legpress', 'bodyweight', 'time', 'assist']
export const GEAR_EQUIP: Record<Gear, Equip[]> = {
  gym: ALL,
  vrij: ['barbell', 'dumbbell', 'bodyweight', 'time', 'assist'],
  thuis: ['dumbbell', 'bodyweight', 'time'],
}

/** Voorkeurslijsten per soort oefening: beste keuze eerst. `-kracht` / `-beginner` overschrijven. */
export const PREF: Record<string, string[]> = {
  press: ['bench', 'db-bench', 'machine-chest-press', 'incline-db', 'pushup'],
  'press-kracht': ['bench', 'paused-bench', 'db-bench', 'machine-chest-press', 'pushup'],
  incline: ['incline-db', 'smith-incline', 'incline-bb', 'machine-chest-press', 'db-bench', 'pushup'],
  ohp: ['seated-db-press', 'machine-shoulder-press', 'arnold', 'ohp'],
  'ohp-kracht': ['ohp', 'seated-db-press', 'machine-shoulder-press', 'arnold'],
  fly: ['cable-fly', 'pec-deck', 'low-cable-fly', 'db-fly'],
  lateral: ['db-lateral', 'cable-lateral'],
  rear: ['reverse-pec-deck', 'face-pull', 'cable-rear-delt', 'rev-db-fly', 'rear-delt-db'],
  row: ['cs-row', 'machine-row', 'seated-cable-row', 'tbar-row', 'sa-db-row', 'bb-row', 'inverted-row'],
  'row-kracht': ['bb-row', 'tbar-row', 'cs-row', 'machine-row', 'sa-db-row', 'inverted-row'],
  row2: ['sa-cable-row', 'seated-cable-row', 'sa-db-row', 'machine-row', 'inverted-row', 'cs-row'],
  vpull: ['lat-pulldown', 'pullup', 'ng-pulldown', 'chinup', 'db-pullover'],
  'vpull-kracht': ['pullup', 'chinup', 'lat-pulldown', 'ng-pulldown', 'db-pullover'],
  vpull2: ['ng-pulldown', 'chinup', 'lat-pulldown', 'pullup', 'db-pullover'],
  latiso: ['straight-arm-pd', 'db-pullover'],
  tri: ['oh-cable-ext', 'db-oh-ext', 'skullcrusher', 'dips-tri', 'close-grip-bench'],
  tri2: ['rope-pushdown', 'pushdown', 'vbar-pushdown', 'dips-tri', 'close-grip-bench', 'db-oh-ext'],
  bi: ['incline-db-curl', 'bayesian-curl', 'ez-curl', 'cable-curl', 'db-curl'],
  bi2: ['hammer-curl', 'cable-hammer', 'preacher-curl', 'spider-curl', 'concentration-curl', 'reverse-curl'],
  squat: ['hack-squat', 'leg-press', 'back-squat', 'smith-squat', 'goblet-squat'],
  'squat-kracht': ['back-squat', 'front-squat', 'hack-squat', 'smith-squat', 'leg-press', 'goblet-squat'],
  squat2: ['leg-press', 'leg-press-high', 'hack-squat', 'smith-squat', 'goblet-squat', 'front-squat'],
  lunge: ['bss', 'lunge', 'step-up'],
  'lunge-beginner': ['step-up', 'lunge', 'bss'],
  hinge: ['bb-rdl', 'db-rdl', 'sl-rdl', 'back-ext', 'pull-through'],
  'hinge-kracht': ['deadlift', 'bb-rdl', 'db-rdl', 'sl-rdl'],
  'hinge-beginner': ['db-rdl', 'bb-rdl', 'back-ext', 'pull-through', 'sl-rdl'],
  hipext: ['hip-thrust', 'machine-hip-thrust', 'glute-bridge', 'glute-kickback', 'pull-through'],
  curl: ['seated-leg-curl', 'lying-leg-curl', 'nordic'],
  ext: ['leg-ext', 'leg-ext-1', 'spanish-squat'],
  calf: ['standing-calf', 'smith-calf', 'lp-calf', 'seated-calf'],
  abd: ['hip-abduction', 'glute-kickback'],
  abs: ['cable-crunch', 'hanging-knee-raise', 'hanging-leg-raise', 'reverse-crunch'],
  'abs-beginner': ['cable-crunch', 'reverse-crunch', 'hanging-knee-raise'],
  core: ['pallof', 'ab-wheel', 'dead-bug', 'plank', 'side-plank', 'woodchop'],
  'core-beginner': ['dead-bug', 'plank', 'pallof', 'side-plank'],
}

type Role = 'main' | 'sec' | 'acc' | 'core'
/** [soort, rol, prioriteit] — hoge prioriteit blijft staan als de tijd krap is */
type Spec = [key: string, role: Role, pri: number]

interface Template {
  id: string
  name: string
  kind: WorkoutKind
  specs: Spec[]
}

const FB_A: Spec[] = [['squat', 'main', 10], ['press', 'main', 10], ['row', 'sec', 9], ['curl', 'acc', 6], ['lateral', 'acc', 5], ['tri', 'acc', 4], ['abs', 'core', 3]]
const FB_B: Spec[] = [['hinge', 'main', 10], ['vpull', 'main', 10], ['ohp', 'sec', 8], ['lunge', 'sec', 7], ['fly', 'acc', 5], ['bi', 'acc', 4], ['calf', 'acc', 3]]
const FB_C: Spec[] = [['squat2', 'main', 10], ['incline', 'main', 10], ['row2', 'sec', 9], ['hipext', 'sec', 7], ['curl', 'acc', 6], ['rear', 'acc', 5], ['tri2', 'acc', 4], ['core', 'core', 3]]
const UP_A: Spec[] = [['press', 'main', 10], ['row', 'main', 10], ['ohp', 'sec', 8], ['vpull2', 'sec', 8], ['lateral', 'acc', 6], ['tri', 'acc', 5], ['bi', 'acc', 5]]
const LO_A: Spec[] = [['squat', 'main', 10], ['hinge', 'sec', 9], ['curl', 'acc', 7], ['ext', 'acc', 6], ['calf', 'acc', 5], ['abs', 'core', 3]]
const UP_B: Spec[] = [['incline', 'main', 10], ['vpull', 'main', 10], ['row2', 'sec', 8], ['fly', 'acc', 6], ['rear', 'acc', 6], ['bi2', 'acc', 5], ['tri2', 'acc', 5]]
const LO_B: Spec[] = [['hinge', 'main', 10], ['squat2', 'sec', 9], ['lunge', 'sec', 7], ['hipext', 'acc', 6], ['curl', 'acc', 6], ['calf', 'acc', 5], ['core', 'core', 3]]
const PUSH: Spec[] = [['press', 'main', 10], ['incline', 'sec', 9], ['ohp', 'sec', 8], ['fly', 'acc', 6], ['lateral', 'acc', 7], ['tri', 'acc', 6], ['tri2', 'acc', 3]]
const PULL: Spec[] = [['vpull', 'main', 10], ['row', 'main', 10], ['row2', 'sec', 7], ['latiso', 'acc', 5], ['rear', 'acc', 6], ['bi', 'acc', 6], ['bi2', 'acc', 3]]
const LEGS: Spec[] = [['squat', 'main', 10], ['hinge', 'sec', 9], ['lunge', 'sec', 5], ['ext', 'acc', 6], ['curl', 'acc', 7], ['calf', 'acc', 5], ['abs', 'core', 3]]
const UPPER: Spec[] = [['incline', 'main', 10], ['vpull2', 'sec', 9], ['row2', 'sec', 9], ['lateral', 'acc', 7], ['rear', 'acc', 6], ['bi', 'acc', 5], ['tri2', 'acc', 5]]
const LOWER: Spec[] = [['hinge', 'main', 10], ['squat2', 'sec', 9], ['hipext', 'sec', 7], ['curl', 'acc', 7], ['calf', 'acc', 5], ['abd', 'acc', 3], ['core', 'core', 3]]
const PUSH_B: Spec[] = [['ohp', 'main', 10], ['incline', 'sec', 9], ['fly', 'acc', 7], ['lateral', 'acc', 7], ['tri2', 'acc', 6], ['tri', 'acc', 3]]
const PULL_B: Spec[] = [['vpull2', 'main', 10], ['row2', 'sec', 9], ['latiso', 'acc', 6], ['rear', 'acc', 7], ['bi2', 'acc', 6], ['bi', 'acc', 3]]
const LEGS_B: Spec[] = [['hinge', 'main', 10], ['squat2', 'sec', 9], ['hipext', 'sec', 7], ['curl', 'acc', 7], ['calf', 'acc', 5], ['abd', 'acc', 3], ['core', 'core', 3]]

export const TEMPLATES: Record<Days, Template[]> = {
  2: [
    { id: 'fb-a', name: 'Full body A', kind: 'full', specs: [...FB_A.slice(0, 3), ['vpull2', 'sec', 7], ...FB_A.slice(3)] },
    { id: 'fb-b', name: 'Full body B', kind: 'full', specs: [...FB_B.slice(0, 2), ['incline', 'sec', 9], ...FB_B.slice(2)] },
  ],
  3: [
    { id: 'fb-a', name: 'Full body A', kind: 'full', specs: FB_A },
    { id: 'fb-b', name: 'Full body B', kind: 'full', specs: FB_B },
    { id: 'fb-c', name: 'Full body C', kind: 'full', specs: FB_C },
  ],
  4: [
    { id: 'ul-up-a', name: 'Upper A', kind: 'upper', specs: UP_A },
    { id: 'ul-lo-a', name: 'Lower A', kind: 'lower', specs: LO_A },
    { id: 'ul-up-b', name: 'Upper B', kind: 'upper', specs: UP_B },
    { id: 'ul-lo-b', name: 'Lower B', kind: 'lower', specs: LO_B },
  ],
  5: [
    { id: 'g-push', name: 'Push', kind: 'push', specs: PUSH },
    { id: 'g-pull', name: 'Pull', kind: 'pull', specs: PULL },
    { id: 'g-legs', name: 'Legs', kind: 'legs', specs: LEGS },
    { id: 'g-upper', name: 'Upper', kind: 'upper', specs: UPPER },
    { id: 'g-lower', name: 'Lower', kind: 'lower', specs: LOWER },
  ],
  6: [
    { id: 'ppl-push-a', name: 'Push A', kind: 'push', specs: PUSH },
    { id: 'ppl-pull-a', name: 'Pull A', kind: 'pull', specs: PULL },
    { id: 'ppl-legs-a', name: 'Legs A', kind: 'legs', specs: LEGS },
    { id: 'ppl-push-b', name: 'Push B', kind: 'push', specs: PUSH_B },
    { id: 'ppl-pull-b', name: 'Pull B', kind: 'pull', specs: PULL_B },
    { id: 'ppl-legs-b', name: 'Legs B', kind: 'legs', specs: LEGS_B },
  ],
}

export const SPLIT_INFO: Record<Days, { title: string; why: string }> = {
  2: { title: 'Full body A/B', why: 'Met 2 dagen train je elke keer je hele lichaam. Zo komt elke spier 2× per week aan bod, het minimum voor goede groei.' },
  3: { title: 'Full body A/B/C', why: 'Drie keer per week je hele lichaam, telkens met andere oefeningen. Elke spier krijgt zo 3 prikkels per week zonder lange trainingen.' },
  4: { title: 'Upper/Lower × 2', why: 'Twee keer bovenlichaam, twee keer onderlichaam. Elke spier 2× per week, met genoeg rust tussen dezelfde spiergroep.' },
  5: { title: 'Push/Pull/Legs + Upper/Lower', why: 'Vijf dagen: eerst duwen, trekken en benen, daarna nog een upper- en lowerdag. Elke spier 2× per week met veel volume.' },
  6: { title: 'Push/Pull/Legs × 2', why: 'Zes dagen: twee rondes duwen, trekken en benen met andere oefeningen. Veel volume, dus alleen als je goed herstelt.' },
}

interface Scheme {
  sets: number
  reps: [number, number]
  rir: [number, number]
  rest: [number, number]
  star?: boolean
}
const SCHEME: Record<PlanGoal, Record<Role, Scheme>> = {
  kracht: {
    main: { sets: 4, reps: [3, 5], rir: [1, 2], rest: [180, 240] },
    sec: { sets: 3, reps: [6, 8], rir: [1, 2], rest: [150, 180] },
    acc: { sets: 3, reps: [8, 12], rir: [1, 2], rest: [90, 90] },
    core: { sets: 2, reps: [8, 12], rir: [1, 2], rest: [60, 60] },
  },
  spiermassa: {
    main: { sets: 3, reps: [6, 10], rir: [1, 2], rest: [150, 180] },
    sec: { sets: 3, reps: [8, 12], rir: [1, 2], rest: [120, 120] },
    acc: { sets: 3, reps: [10, 15], rir: [1, 1], rest: [90, 90], star: true },
    core: { sets: 3, reps: [10, 15], rir: [1, 2], rest: [60, 60] },
  },
  fit: {
    main: { sets: 3, reps: [8, 12], rir: [2, 3], rest: [120, 120] },
    sec: { sets: 3, reps: [10, 12], rir: [2, 2], rest: [90, 90] },
    acc: { sets: 2, reps: [12, 15], rir: [1, 2], rest: [60, 60] },
    core: { sets: 3, reps: [10, 15], rir: [1, 2], rest: [45, 45] },
  },
}

const FOCUS_KEYS: Record<Exclude<Focus, 'geen'>, { boost: string[]; extra: string }> = {
  borst: { boost: ['press', 'incline', 'fly'], extra: 'fly' },
  rug: { boost: ['row', 'row2', 'vpull', 'vpull2', 'latiso'], extra: 'latiso' },
  schouders: { boost: ['ohp', 'lateral', 'rear'], extra: 'lateral' },
  armen: { boost: ['bi', 'bi2', 'tri', 'tri2'], extra: 'bi2' },
  benen: { boost: ['squat', 'squat2', 'lunge', 'ext', 'curl'], extra: 'ext' },
  billen: { boost: ['hipext', 'lunge', 'abd', 'hinge'], extra: 'hipext' },
}

const PER_SIDE = new Set(['bss', 'lunge', 'step-up', 'sl-rdl', 'side-plank', 'dead-bug', 'pallof', 'woodchop', 'glute-kickback'])

function prefFor(key: string, p: PlanProfile): string[] {
  return PREF[`${key}-${p.goal}`] ?? PREF[`${key}-${p.level}`] ?? PREF[key] ?? []
}

/** Kies de beste oefening voor een soort: toegelaten materiaal, nog niet gebruikt, spaart gevoelige plekken. */
export function candidates(key: string, p: PlanProfile, used: Set<string> = new Set()): string[] {
  const allowed = GEAR_EQUIP[p.gear]
  const list = prefFor(key, p).filter((id) => EXERCISES[id] && allowed.includes(EXERCISES[id].equip) && !used.has(id))
  const safe = list.filter((id) => !stressedBy(id).some((j) => p.joints.includes(j)))
  const risky = list.filter((id) => !safe.includes(id))
  return [...safe, ...risky]
}

/** Geschatte duur van een training in minuten (zoals op het startscherm). */
export function estimateMinutes(slots: Slot[]): number {
  const secs = slots.reduce((a, s) => a + s.sets * (45 + s.rest[0]), 0)
  return Math.round(secs / 60 + 6)
}

interface Draft {
  slot: Slot
  pri: number
  role: Role
}

function buildWorkout(t: Template, p: PlanProfile, stamp: string, color: string): Workout {
  const used = new Set<string>()
  const focus = p.focus !== 'geen' ? FOCUS_KEYS[p.focus] : null
  let specs = [...t.specs]
  if (focus && specs.some(([k]) => focus.boost.includes(k)) && !specs.some(([k]) => k === focus.extra)) {
    // Extra oefening voor je focus, vóór de buikoefening
    const coreAt = specs.findIndex(([, r]) => r === 'core')
    const extra: Spec = [focus.extra, 'acc', 8]
    specs = coreAt >= 0 ? [...specs.slice(0, coreAt), extra, ...specs.slice(coreAt)] : [...specs, extra]
  }

  const drafts: Draft[] = []
  specs.forEach(([key, role, pri], i) => {
    const opts = candidates(key, p, used)
    if (!opts.length) return // niets mogelijk met dit materiaal → overslaan
    const ex = opts[0]
    used.add(ex)
    const base = SCHEME[p.goal][role]
    const isTime = EXERCISES[ex].equip === 'time'
    let sets = base.sets
    let pr = pri
    if (p.level === 'beginner' && (role === 'acc' || role === 'core')) sets = Math.min(sets, 2)
    if (focus?.boost.includes(key)) {
      sets = Math.min(sets + 1, 5)
      pr += 3
    }
    const rir: [number, number] = p.level === 'beginner' ? [Math.min(base.rir[0] + 1, 3), Math.min(base.rir[1] + 1, 4)] : base.rir
    const risky = stressedBy(ex).filter((j) => p.joints.includes(j))
    const slot: Slot = {
      id: `${t.id}-${stamp}-${i}`,
      ex,
      sets,
      reps: isTime ? (p.level === 'beginner' ? [20, 40] : [30, 60]) : base.reps,
      rest: base.rest,
      ...(isTime ? { unit: 'sec' as const } : { rir }),
      ...(base.star && p.level !== 'beginner' ? { star: true } : {}),
      ...(PER_SIDE.has(ex) ? { perSide: true } : {}),
      ...(risky.length ? { note: `Let op je ${risky.join(' en ')}: rustig opbouwen, stop bij pijn` } : {}),
    }
    // Variant B (week 5–8) voor hulpoefeningen; wissels voor alles
    const rest = opts.slice(1).filter((id) => (EXERCISES[id].equip === 'time') === isTime)
    if ((role === 'acc' || role === 'core') && rest.length) slot.exB = rest[0]
    const swaps = rest.filter((id) => id !== slot.exB).slice(0, 2)
    if (swaps.length) slot.swaps = swaps
    drafts.push({ slot, pri: pr, role })
  })

  // Past het niet in je tijd? Haal de minst belangrijke oefeningen weg (hoofdoefeningen blijven).
  const budget = p.minutes
  const supersets = p.minutes <= 60
  const est = (ds: Draft[]) =>
    estimateMinutes(ds.map((d) => (supersets && (d.role === 'acc' || d.role === 'core') ? { ...d.slot, rest: [d.slot.rest[0] / 2, d.slot.rest[1]] as [number, number] } : d.slot)))
  let kept = [...drafts]
  while (kept.length > 4 && est(kept) > budget) {
    const drop = [...kept].filter((d) => d.role !== 'main').sort((a, b) => a.pri - b.pri)[0]
    if (!drop) break
    kept = kept.filter((d) => d !== drop)
  }
  // Nog steeds te lang? Eén set minder op hulpoefeningen.
  if (est(kept) > budget) for (const d of kept) if (d.role !== 'main' && d.slot.sets > 2) d.slot.sets -= 1

  // Bij korte trainingen: hulpoefeningen per twee als superset (A1/A2, B1/B2) om tijd te winnen
  const slots = kept.map((d) => d.slot)
  if (supersets) {
    const accIdx = kept.map((d, i) => (d.role === 'acc' || d.role === 'core' ? i : -1)).filter((i) => i >= 0)
    const letters = ['A', 'B'] as const
    let li = 0
    for (let k = 0; k + 1 < accIdx.length && li < letters.length; k += 2) {
      const a = accIdx[k]
      const b = accIdx[k + 1]
      if (b !== a + 1) continue
      slots[a] = { ...slots[a], ss: `${letters[li]}1`, rest: [0, 0] }
      slots[b] = { ...slots[b], ss: `${letters[li]}2` }
      li++
    }
  }
  return { id: t.id, name: t.name, kind: t.kind, color, slots }
}

const PALETTE = [KIND_COLOR.push, KIND_COLOR.pull, KIND_COLOR.legs, KIND_COLOR.upper, KIND_COLOR.lower, KIND_COLOR.full]

/** Maak een volledig schema op basis van je antwoorden. */
export function generatePlan(p: PlanProfile, stamp = Date.now().toString(36).slice(-4)): Workout[] {
  const ts = TEMPLATES[p.days]
  return ts.map((t, i) => buildWorkout(t, p, stamp, p.days <= 3 ? PALETTE[(i + 5) % PALETTE.length] : PALETTE[i % PALETTE.length]))
}

/** Harde sets per spiergroep per week (hoofdspier telt 1, hulpspier ½). */
export function weeklySets(plan: Workout[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const w of plan)
    for (const s of w.slots) {
      const ex = EXERCISES[s.ex]
      if (!ex) continue
      for (const m of ex.primary) out[m] = (out[m] ?? 0) + s.sets
      for (const m of ex.secondary ?? []) out[m] = (out[m] ?? 0) + s.sets / 2
    }
  return out
}
