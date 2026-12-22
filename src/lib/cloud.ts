// Groep met vrienden via Supabase. Alleen wat je deelt gaat online:
// je trainingen (soort, sets, duur, records). Gewicht, taille en foto's blijven op je iPhone.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../cloud-config'
import { EXERCISES, exerciseName, modeOf } from '../data/exercises'
import { BADGES, earnedBadges } from './achievements'
import { sessionKg } from './lifted'
import type { SharedProgram } from './shareProgram'
import { WORKOUT_BY_ID, WORKOUT_META, WORKOUTS, type WorkoutId } from '../data/program'
import { db, type Session } from '../db'
import { fmtNum } from './format'
import { workSets } from './progression'
import { prIndex } from './session'

export const cloudReady = !!(SUPABASE_URL && SUPABASE_KEY)

let client: SupabaseClient | null = null
export function sb(): SupabaseClient {
  if (!cloudReady) throw new Error('De groep is nog niet ingesteld.')
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  return client
}

export interface Profile {
  id: string
  name: string
  emoji: string
  /** Totaal getilde kilo's (berekend op eigen toestel) */
  lifted_kg?: number
  joined_at?: string
}
export interface LiveStatus {
  user_id: string
  workout: string
  sets_done: number
  sets_total: number
  duo: string | null
  updated_at: string
}
export type PokeKind = 'cheer' | 'nudge' | 'spot'
export interface Poke {
  id: number
  from_user: string
  kind: PokeKind
  created_at: string
}
export interface Group {
  id: string
  name: string
  code: string
  monthly_goal: number
  /** De beheerder (maker) van de groep */
  created_by?: string
}
export interface Message {
  id: number
  group_id: string
  user_id: string
  body: string
  created_at: string
}
export interface Plan {
  id: number
  group_id: string
  user_id: string
  at: string
  what: string
  /** Wie meegaat (zonder de maker) */
  joins: string[]
}
export interface Ban {
  user_id: string
  name: string
  emoji: string
}
export interface WorkoutPayload {
  workout: WorkoutId
  /** Naam, soort en kleur van de training (schema's verschillen per persoon) */
  name?: string
  kind?: string
  color?: string
  date: string
  sets: number
  minutes: number
  week: number
  light: boolean
  deload: boolean
  prs: string[]
  /** Samen getraind met (naam) */
  duo?: string
  /** Sets per hoofdspier (voor de thema-uitdaging) */
  muscles?: Record<string, number>
  /** Startuur (0–23) */
  hour?: number
  /** Trainingen per week in je schema */
  perWeek?: number
  /** Beste set per oefening: [gewicht, reps] (voor "ghost": wat deed je vriend?) */
  top?: Record<string, [number, number]>
  /** Oefeningen van deze training: [id, sets, minReps, maxReps] (om ze over te nemen) */
  ex?: [string, number, number, number][]
  /** Nieuw verdiende badges (titels) */
  badges?: string[]
  /** Foto in de opslag (pad) */
  photo?: string
  /** Getilde kilo's in deze training */
  kg?: number
}
export interface Comment {
  id: number
  activity_id: number
  user_id: string
  body: string
  created_at: string
}
export interface SharedProgramRow {
  id: number
  user_id: string
  name: string
  note: string | null
  data: SharedProgram
  created_at: string
}
export interface Joker {
  user_id: string
  week: string
}
export interface Activity {
  id: number
  user_id: string
  kind: 'workout'
  payload: WorkoutPayload
  created_at: string
}
export interface Reaction {
  activity_id: number
  user_id: string
  emoji: string
}

/** Fouten van Supabase in begrijpelijk Nederlands. */
function nice(e: unknown): Error {
  const msg = (e as { message?: string })?.message ?? String(e)
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return new Error('Geen internet. Probeer het opnieuw als je bereik hebt.')
  if (/Anonymous sign-ins are disabled/i.test(msg)) return new Error('Anoniem inloggen staat nog uit in Supabase (Authentication → Sign In / Providers).')
  if (/Code niet gevonden/i.test(msg)) return new Error('Deze code bestaat niet. Controleer hem nog eens.')
  return new Error(msg)
}

let userPromise: Promise<string> | null = null
let validated = false

/**
 * Ingelogd zijn (zonder wachtwoord: een anonieme login die op deze iPhone bewaard blijft).
 * Gelijktijdige oproepen delen één login, zodat er nooit twee accounts ontstaan.
 */
export function ensureUser(): Promise<string> {
  if (!userPromise) {
    userPromise = (async () => {
      const { data } = await sb().auth.getSession()
      if (data.session?.user) {
        if (validated) return data.session.user.id
        // Eén keer per opstart nakijken of de login nog geldig is
        const check = await sb().auth.getUser()
        if (!check.error && check.data.user) {
          validated = true
          return check.data.user.id
        }
        const status = (check.error as { status?: number } | null)?.status
        if (status !== 401 && status !== 403) {
          // Geen internet of iets tijdelijks: gewoon de bewaarde login gebruiken
          return data.session.user.id
        }
        await sb().auth.signOut({ scope: 'local' })
      }
      const res = await sb().auth.signInAnonymously()
      if (res.error || !res.data.user) throw nice(res.error ?? 'Inloggen mislukt')
      validated = true
      return res.data.user.id
    })().finally(() => {
      // Na afloop mag een volgende oproep opnieuw kijken (bv. na uitloggen)
      setTimeout(() => (userPromise = null), 0)
    })
  }
  return userPromise
}

export async function getMyProfile(): Promise<Profile | null> {
  const uid = await ensureUser()
  const { data, error } = await sb().from('profiles').select('id,name,emoji').eq('id', uid).maybeSingle()
  if (error) throw nice(error)
  return data
}

export async function saveProfile(name: string, emoji: string): Promise<void> {
  const uid = await ensureUser()
  const { error } = await sb().from('profiles').upsert({ id: uid, name: name.trim().slice(0, 30), emoji })
  if (error) throw nice(error)
}

export async function createGroup(name: string): Promise<Group> {
  await ensureUser()
  const { data, error } = await sb().rpc('create_group', { p_name: name.trim().slice(0, 40) })
  if (error) throw nice(error)
  return data as Group
}

export async function joinGroup(code: string): Promise<Group> {
  await ensureUser()
  const { data, error } = await sb().rpc('join_group', { p_code: code.trim().toUpperCase() })
  if (error) throw nice(error)
  return data as Group
}

export async function leaveGroup(groupId: string): Promise<void> {
  const uid = await ensureUser()
  const { error } = await sb().from('group_members').delete().eq('group_id', groupId).eq('user_id', uid)
  if (error) throw nice(error)
}

export async function setMonthlyGoal(groupId: string, goal: number): Promise<void> {
  const { error } = await sb().from('groups').update({ monthly_goal: goal }).eq('id', groupId)
  if (error) throw nice(error)
}

export interface GroupData {
  me: string
  group: Group
  members: Profile[]
  activities: Activity[]
  reactions: Reaction[]
  /** Wie er nu traint (laatste 90 minuten bijgewerkt) */
  live: LiveStatus[]
  /** Prikbord: laatste berichten, oudste eerst */
  messages: Message[]
  /** Afspraken om samen te trainen (vanaf 3 uur geleden) */
  plans: Plan[]
  /** Reacties (tekst) op trainingen, oudste eerst */
  comments: Comment[]
  /** Ingezette jokers voor de groepsreeks */
  jokers: Joker[]
  /** Foto-pad → tijdelijke link om te tonen */
  photoUrls: Record<string, string>
  /** Gedeelde schema's in deze groep, nieuwste eerst */
  programs: SharedProgramRow[]
}

/** Alles voor het groepsscherm. null = je bent (niet meer) lid van deze groep. */
export async function loadGroup(groupId: string): Promise<GroupData | null> {
  const me = await ensureUser()
  const s = sb()
  const g = await s.from('groups').select('id,name,code,monthly_goal,created_by').eq('id', groupId).maybeSingle()
  if (g.error) throw nice(g.error)
  if (!g.data) return null
  const m = await s.from('group_members').select('user_id,joined_at').eq('group_id', groupId)
  if (m.error) throw nice(m.error)
  const ids = (m.data ?? []).map((x) => x.user_id as string)
  const joined = new Map((m.data ?? []).map((x) => [x.user_id as string, x.joined_at as string]))
  const since = new Date(Date.now() - 90 * 60_000).toISOString()
  const planSince = new Date(Date.now() - 3 * 3600_000).toISOString()
  const [p, a, l, msg, pl] = await Promise.all([
    s.from('profiles').select('*').in('id', ids),
    s.from('activities').select('id,user_id,kind,payload,created_at').in('user_id', ids).order('created_at', { ascending: false }).limit(400),
    s.from('live_status').select('user_id,workout,sets_done,sets_total,duo,updated_at').in('user_id', ids).gte('updated_at', since),
    s.from('messages').select('id,group_id,user_id,body,created_at').eq('group_id', groupId).order('created_at', { ascending: false }).limit(80),
    s.from('plans').select('id,group_id,user_id,at,what').eq('group_id', groupId).gte('at', planSince).order('at').limit(30),
  ])
  if (p.error) throw nice(p.error)
  if (a.error) throw nice(a.error)
  const acts = (a.data ?? []) as Activity[]
  const r = acts.length ? await s.from('reactions').select('activity_id,user_id,emoji').in('activity_id', acts.map((x) => x.id)) : { data: [], error: null }
  if (r.error) throw nice(r.error)
  // Prikbord en afspraken zijn optioneel (bestaan pas na schema-v3.sql)
  const plans = pl.error ? [] : ((pl.data ?? []) as Omit<Plan, 'joins'>[])
  const pj = plans.length ? await s.from('plan_joins').select('plan_id,user_id').in('plan_id', plans.map((x) => x.id)) : { data: [], error: null }
  const joins = new Map<number, string[]>()
  for (const j of (pj.data ?? []) as { plan_id: number; user_id: string }[]) joins.set(j.plan_id, [...(joins.get(j.plan_id) ?? []), j.user_id])
  // Reacties, jokers en foto's (optioneel: bestaan pas na schema-v5.sql)
  const actIds = acts.slice(0, 150).map((x) => x.id)
  const [cm, jk, sp] = await Promise.all([
    actIds.length ? s.from('comments').select('id,activity_id,user_id,body,created_at').in('activity_id', actIds).order('created_at').limit(500) : Promise.resolve({ data: [], error: null }),
    s.from('streak_jokers').select('user_id,week').in('user_id', ids),
    s.from('shared_programs').select('id,user_id,name,note,data,created_at').eq('group_id', groupId).order('created_at', { ascending: false }).limit(20),
  ])
  const photoPaths = acts.slice(0, 60).map((x) => x.payload.photo).filter((x): x is string => !!x)
  const photoUrls: Record<string, string> = {}
  if (photoPaths.length) {
    const { data: signed } = await s.storage.from('photos').createSignedUrls(photoPaths, 3600)
    for (const x of signed ?? []) if (x.signedUrl && x.path) photoUrls[x.path] = x.signedUrl
  }
  const members = ((p.data ?? []) as Profile[]).map((x) => ({ ...x, joined_at: joined.get(x.id) }))
  const result: GroupData = {
    me,
    group: g.data as Group,
    members,
    activities: acts,
    reactions: (r.data ?? []) as Reaction[],
    // Live-status is optioneel: bestaat de tabel nog niet, dan gewoon leeg
    live: l.error ? [] : ((l.data ?? []) as LiveStatus[]),
    messages: msg.error ? [] : ((msg.data ?? []) as Message[]).reverse(),
    plans: plans.map((x) => ({ ...x, joins: joins.get(x.id) ?? [] })),
    comments: cm.error ? [] : ((cm.data ?? []) as Comment[]),
    jokers: jk.error ? [] : ((jk.data ?? []) as Joker[]),
    photoUrls,
    programs: sp.error ? [] : ((sp.data ?? []) as SharedProgramRow[]),
  }
  saveGhostCache(result)
  return result
}

export async function toggleReaction(activityId: number, emoji: string, on: boolean): Promise<void> {
  const uid = await ensureUser()
  const q = on
    ? sb().from('reactions').upsert({ activity_id: activityId, user_id: uid, emoji }, { onConflict: 'activity_id,user_id,emoji', ignoreDuplicates: true })
    : sb().from('reactions').delete().eq('activity_id', activityId).eq('user_id', uid).eq('emoji', emoji)
  const { error } = await q
  if (error) throw nice(error)
}

// ---------- Trainingen delen, met wachtrij voor slecht bereik ----------

/** Wat er gedeeld wordt van een afgewerkte training (geen lichaamsgegevens). */
export function workoutPayload(s: Session, before: Session[]): WorkoutPayload {
  const prs: string[] = []
  for (const e of s.entries) {
    const i = prIndex(e, before)
    if (i < 0) continue
    const set = e.sets[i]
    const mode = modeOf(e.exerciseId, e.assist)
    const val = mode === 'time' ? `${set.reps} s` : mode === 'reps' ? `${set.reps} reps` : `${fmtNum(set.weight)} kg × ${set.reps}`
    prs.push(`${exerciseName(e.exerciseId)} ${val}`)
  }
  const w = WORKOUT_BY_ID[s.workout]
  const muscles: Record<string, number> = {}
  const top: Record<string, [number, number]> = {}
  const ex: [string, number, number, number][] = []
  for (const e of s.entries) {
    const ws = workSets(e.sets)
    const m = EXERCISES[e.exerciseId]?.primary[0]
    if (m && ws.length) muscles[m] = (muscles[m] ?? 0) + ws.length
    const mode = modeOf(e.exerciseId, e.assist)
    if (ws.length && mode !== 'assist') {
      const best = [...ws].sort((a, b) => (b.weight ?? 0) * (1 + (b.reps ?? 0) / 30) - (a.weight ?? 0) * (1 + (a.reps ?? 0) / 30))[0]
      top[e.exerciseId] = [mode === 'weight' ? (best.weight ?? 0) : 0, best.reps ?? 0]
    }
    if (ex.length < 12) ex.push([e.exerciseId, e.target.sets, e.target.repMin, e.target.repMax])
  }
  const had = earnedBadges(before)
  const now = earnedBadges([...before, { ...s, status: 'done' }])
  const badges = BADGES.filter((b) => now.has(b.id) && !had.has(b.id)).map((b) => b.title)
  return {
    workout: s.workout,
    name: w.name,
    kind: w.kind ?? s.workout,
    color: WORKOUT_META[s.workout].color,
    date: s.date,
    sets: s.entries.reduce((a, e) => a + workSets(e.sets).length, 0),
    minutes: Math.round(((s.finishedAt ?? Date.now()) - s.startedAt) / 60_000),
    week: s.week,
    light: !!s.checkin?.light,
    deload: s.deload,
    prs: prs.slice(0, 5),
    ...(s.duo ? { duo: s.duo.partner } : {}),
    muscles,
    hour: new Date(s.startedAt).getHours(),
    perWeek: WORKOUTS.length,
    kg: sessionKg(s),
    top,
    ex,
    ...(badges.length ? { badges: badges.slice(0, 3) } : {}),
  }
}

/** Zet een training in de wachtrij en probeer meteen te versturen. */
export async function queueWorkout(s: Session, before: Session[]): Promise<void> {
  const clientId = `s${s.id}-${s.startedAt}`
  if (await db.outbox.where('clientId').equals(clientId).count()) return
  await db.outbox.add({ clientId, payload: workoutPayload(s, before) as unknown as Record<string, unknown>, createdAt: Date.now() })
  void flushOutbox()
}

let flushing = false
/** Verstuur wat in de wachtrij staat (veilig om vaak aan te roepen). */
export async function flushOutbox(): Promise<number> {
  if (!cloudReady || flushing || !navigator.onLine) return 0
  flushing = true
  let sent = 0
  try {
    const items = await db.outbox.toArray()
    if (!items.length) return 0
    const uid = await ensureUser()
    for (const it of items) {
      const { error } = await sb()
        .from('activities')
        .upsert({ user_id: uid, kind: 'workout', payload: it.payload, client_id: `${uid}-${it.clientId}` }, { onConflict: 'client_id', ignoreDuplicates: true })
      if (error) break
      await db.outbox.delete(it.id!)
      sent++
    }
  } catch {
    /* later opnieuw */
  } finally {
    flushing = false
  }
  return sent
}

export function workoutLabel(p: WorkoutPayload): string {
  return p.name ?? WORKOUT_BY_ID[p.workout]?.name ?? p.workout
}

// ---------- Nu in de gym ----------

let lastLive = 0
let pendingLive: number | undefined
/**
 * Laat je groep zien dat je traint. Hoogstens om de 20 s (spaart je bereik), maar de laatste stand
 * wordt altijd nog verstuurd zodra de 20 s om zijn. Stil bij geen internet.
 */
export async function setLive(workout: string, done: number, total: number, duo: string | null, force = false): Promise<void> {
  if (!cloudReady || !navigator.onLine) return
  window.clearTimeout(pendingLive)
  const wait = 20_000 - (Date.now() - lastLive)
  if (!force && wait > 0) {
    pendingLive = window.setTimeout(() => void setLive(workout, done, total, duo, true), wait)
    return
  }
  lastLive = Date.now()
  try {
    const uid = await ensureUser()
    await sb().from('live_status').upsert({ user_id: uid, workout, sets_done: done, sets_total: total, duo, updated_at: new Date().toISOString() })
  } catch {
    /* niet erg */
  }
}

export async function clearLive(): Promise<void> {
  window.clearTimeout(pendingLive)
  if (!cloudReady || !navigator.onLine) return
  try {
    const uid = await ensureUser()
    await sb().from('live_status').delete().eq('user_id', uid)
  } catch {
    /* niet erg */
  }
}

// ---------- Aanmoedigen, porren, spotter ----------

export async function sendPoke(to: string, kind: PokeKind): Promise<void> {
  await ensureUser()
  const { error } = await sb().from('pokes').insert({ to_user: to, kind })
  if (error) throw nice(error)
}

/** Haal nieuwe aanmoedigingen/porren op en markeer ze als gezien. */
export async function takePokes(): Promise<(Poke & { name: string })[]> {
  if (!cloudReady || !navigator.onLine) return []
  try {
    const uid = await ensureUser()
    const { data, error } = await sb().from('pokes').select('id,from_user,kind,created_at').eq('to_user', uid).eq('seen', false).order('created_at').limit(10)
    if (error || !data?.length) return []
    await sb().from('pokes').update({ seen: true }).in('id', data.map((p) => p.id))
    const ids = [...new Set(data.map((p) => p.from_user as string))]
    const prof = await sb().from('profiles').select('id,name').in('id', ids)
    const names = new Map((prof.data ?? []).map((p) => [p.id as string, p.name as string]))
    return (data as Poke[]).map((p) => ({ ...p, name: names.get(p.from_user) ?? 'Iemand' }))
  } catch {
    return []
  }
}

export function pokeText(kind: PokeKind, name: string): string {
  if (kind === 'cheer') return `${name} moedigt je aan! 🔥`
  if (kind === 'nudge') return `${name} port je: tijd voor een training! 👉`
  return `${name} heeft een spotter nodig!`
}

// ---------- Beheerder ----------

async function rpc(fn: string, args: Record<string, unknown>): Promise<unknown> {
  await ensureUser()
  const { data, error } = await sb().rpc(fn, args)
  if (error) {
    if (/could not find the function|does not exist/i.test(error.message)) throw new Error('Deze functie staat nog niet aan in de database (schema-v3.sql).')
    throw nice(error)
  }
  return data
}

export const removeMember = (groupId: string, userId: string) => rpc('remove_member', { p_group: groupId, p_user: userId }) as Promise<void>
export const transferAdmin = (groupId: string, userId: string) => rpc('transfer_admin', { p_group: groupId, p_user: userId }) as Promise<void>
export const renameGroup = (groupId: string, name: string) => rpc('rename_group', { p_group: groupId, p_name: name.trim().slice(0, 40) }) as Promise<void>
export const newGroupCode = (groupId: string) => rpc('new_group_code', { p_group: groupId }) as Promise<string>
export const listBans = async (groupId: string) => ((await rpc('list_bans', { p_group: groupId })) ?? []) as Ban[]
export const unbanMember = (groupId: string, userId: string) => rpc('unban_member', { p_group: groupId, p_user: userId }) as Promise<void>

// ---------- Prikbord en afspraken ----------

export async function postMessage(groupId: string, body: string): Promise<void> {
  const uid = await ensureUser()
  const text = body.trim().slice(0, 500)
  if (!text) return
  const { error } = await sb().from('messages').insert({ group_id: groupId, user_id: uid, body: text })
  if (error) throw nice(error)
}

export async function deleteMessage(id: number): Promise<void> {
  const { error } = await sb().from('messages').delete().eq('id', id)
  if (error) throw nice(error)
}

export async function createPlan(groupId: string, at: Date, what: string): Promise<void> {
  const uid = await ensureUser()
  const { error } = await sb().from('plans').insert({ group_id: groupId, user_id: uid, at: at.toISOString(), what: what.trim().slice(0, 60) || 'Training' })
  if (error) throw nice(error)
}

export async function deletePlan(id: number): Promise<void> {
  const { error } = await sb().from('plans').delete().eq('id', id)
  if (error) throw nice(error)
}

export async function setPlanJoin(planId: number, on: boolean): Promise<void> {
  const uid = await ensureUser()
  const q = on
    ? sb().from('plan_joins').upsert({ plan_id: planId, user_id: uid }, { onConflict: 'plan_id,user_id', ignoreDuplicates: true })
    : sb().from('plan_joins').delete().eq('plan_id', planId).eq('user_id', uid)
  const { error } = await q
  if (error) throw nice(error)
}

/** Live nieuwe berichten op het prikbord. Geeft een functie terug om te stoppen. */
export function watchMessages(groupId: string, onNew: () => void): () => void {
  const ch = sb()
    .channel(`msg-${groupId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `group_id=eq.${groupId}` }, () => onNew())
    .subscribe()
  return () => void sb().removeChannel(ch)
}

// ---------- Reacties, foto's en jokers ----------

export async function addComment(activityId: number, body: string): Promise<void> {
  const uid = await ensureUser()
  const text = body.trim().slice(0, 300)
  if (!text) return
  const { error } = await sb().from('comments').insert({ activity_id: activityId, user_id: uid, body: text })
  if (error) throw nice(error)
}

export async function deleteComment(id: number): Promise<void> {
  const { error } = await sb().from('comments').delete().eq('id', id)
  if (error) throw nice(error)
}

/** Joker inzetten voor deze week (ziek, op reis…): telt mee als gehaald voor de groepsreeks. Max 1 per maand. */
export async function useJoker(monday: string): Promise<void> {
  const uid = await ensureUser()
  const { error } = await sb().from('streak_jokers').insert({ user_id: uid, week: monday })
  if (error) throw new Error(/row-level|policy/i.test(error.message) ? 'Je joker van deze maand is al gebruikt.' : nice(error).message)
}

export async function removeJoker(monday: string): Promise<void> {
  const uid = await ensureUser()
  const { error } = await sb().from('streak_jokers').delete().eq('user_id', uid).eq('week', monday)
  if (error) throw nice(error)
}

/** Foto verkleinen (max 1080 px, JPEG) zodat ze snel laadt en weinig plaats inneemt. */
export async function shrinkPhoto(file: Blob, max = 1080): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * scale)
  c.height = Math.round(bmp.height * scale)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Foto verwerken mislukt'))), 'image/jpeg', 0.74))
}

async function uploadPhoto(file: Blob, name: string): Promise<string> {
  const uid = await ensureUser()
  const small = await shrinkPhoto(file)
  const path = `${uid}/${name}.jpg`
  const { error } = await sb().storage.from('photos').upload(path, small, { contentType: 'image/jpeg', upsert: true })
  if (error) throw new Error(/bucket|not found/i.test(error.message) ? 'Foto\'s staan nog niet aan in de database (schema-v5.sql).' : `Foto uploaden mislukt: ${error.message}`)
  return path
}

/** Foto toevoegen aan een gedeelde training (ook als die nog in de wachtrij staat). */
export async function attachPhotoToSession(s: Session, file: Blob): Promise<void> {
  const clientId = `s${s.id}-${s.startedAt}`
  const path = await uploadPhoto(file, clientId)
  const queued = await db.outbox.where('clientId').equals(clientId).first()
  if (queued) {
    await db.outbox.update(queued.id!, { payload: { ...queued.payload, photo: path } })
    void flushOutbox()
    return
  }
  const uid = await ensureUser()
  const { data, error } = await sb().from('activities').select('id,payload').eq('client_id', `${uid}-${clientId}`).maybeSingle()
  if (error) throw nice(error)
  if (!data) throw new Error('Deze training is (nog) niet gedeeld met je groep.')
  const { error: e2 } = await sb().from('activities').update({ payload: { ...data.payload, photo: path } }).eq('id', data.id)
  if (e2) throw nice(e2)
}

/** Foto toevoegen aan een eigen training in de feed. */
export async function attachPhotoToActivity(a: Activity, file: Blob): Promise<void> {
  const path = await uploadPhoto(file, `a${a.id}`)
  const { error } = await sb().from('activities').update({ payload: { ...a.payload, photo: path } }).eq('id', a.id)
  if (error) throw nice(error)
}

/** Foto wissen (eigen foto, of als beheerder die van een lid). */
export async function removePhoto(a: Activity, isOwner: boolean): Promise<void> {
  if (!a.payload.photo) return
  const { error } = await sb().storage.from('photos').remove([a.payload.photo])
  if (error) throw nice(error)
  if (isOwner) {
    const { photo: _drop, ...rest } = a.payload
    void _drop
    await sb().from('activities').update({ payload: rest }).eq('id', a.id)
  }
}

// ---------- Cache voor tijdens de training (ghost) ----------

const CACHE = 'gymlog.groupcache'
export interface GhostCache {
  me: string
  members: Pick<Profile, 'id' | 'name' | 'emoji'>[]
  acts: { user_id: string; date: string; top?: Record<string, [number, number]> }[]
}

export function saveGhostCache(d: GroupData) {
  try {
    const c: GhostCache = {
      me: d.me,
      members: d.members.map((m) => ({ id: m.id, name: m.name, emoji: m.emoji })),
      acts: d.activities.filter((a) => a.payload.top && a.user_id !== d.me).slice(0, 120).map((a) => ({ user_id: a.user_id, date: a.payload.date, top: a.payload.top })),
    }
    localStorage.setItem(CACHE, JSON.stringify(c))
  } catch {
    /* vol of privémodus */
  }
}

export function readGhostCache(): GhostCache | null {
  try {
    const raw = localStorage.getItem(CACHE)
    return raw ? (JSON.parse(raw) as GhostCache) : null
  } catch {
    return null
  }
}

// ---------- Schema's delen ----------

export async function shareProgramToGroup(groupId: string, name: string, note: string, data: SharedProgram): Promise<void> {
  const uid = await ensureUser()
  const { error } = await sb()
    .from('shared_programs')
    .insert({ group_id: groupId, user_id: uid, name: name.trim().slice(0, 60) || 'Mijn schema', note: note.trim().slice(0, 300) || null, data })
  if (error) throw new Error(/relation|does not exist|schema cache/i.test(error.message) ? 'Schema\'s delen staat nog niet aan in de database (schema-v6.sql).' : nice(error).message)
}

export async function deleteSharedProgram(id: number): Promise<void> {
  const { error } = await sb().from('shared_programs').delete().eq('id', id)
  if (error) throw nice(error)
}

/** De groep waar je (nog) lid van bent, of null. Bij meerdere: de oudste lidmaatschap. */
export async function myGroupId(): Promise<string | null> {
  const uid = await ensureUser()
  const { data, error } = await sb().from('group_members').select('group_id,joined_at').eq('user_id', uid).order('joined_at').limit(1)
  if (error) throw nice(error)
  return (data?.[0]?.group_id as string | undefined) ?? null
}

/** Je totaal getilde kilo's bijwerken in je profiel (alleen als het veranderd is). */
export async function syncLifted(kg: number): Promise<void> {
  const key = 'gymlog.liftedSent'
  if (localStorage.getItem(key) === String(kg)) return
  const uid = await ensureUser()
  const { error } = await sb().from('profiles').update({ lifted_kg: kg }).eq('id', uid)
  if (!error) localStorage.setItem(key, String(kg))
}
