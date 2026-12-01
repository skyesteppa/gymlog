// Groep met vrienden via Supabase. Alleen wat je deelt gaat online:
// je trainingen (soort, sets, duur, records). Gewicht, taille en foto's blijven op je iPhone.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { SUPABASE_KEY, SUPABASE_URL } from '../cloud-config'
import { exerciseName, modeOf } from '../data/exercises'
import { WORKOUT_BY_ID, WORKOUT_META, type WorkoutId } from '../data/program'
import { db, type Session } from '../db'
import { fmtNum } from './format'
import { workSets } from './progression'
import { prIndex } from './session'

export const cloudReady = !!(SUPABASE_URL && SUPABASE_KEY)

let client: SupabaseClient | null = null
function sb(): SupabaseClient {
  if (!cloudReady) throw new Error('De groep is nog niet ingesteld.')
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } })
  return client
}

export interface Profile {
  id: string
  name: string
  emoji: string
}
export interface Group {
  id: string
  name: string
  code: string
  monthly_goal: number
}
export interface WorkoutPayload {
  workout: WorkoutId
  date: string
  sets: number
  minutes: number
  week: number
  light: boolean
  deload: boolean
  prs: string[]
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
}

/** Alles voor het groepsscherm. null = je bent (niet meer) lid van deze groep. */
export async function loadGroup(groupId: string): Promise<GroupData | null> {
  const me = await ensureUser()
  const s = sb()
  const g = await s.from('groups').select('id,name,code,monthly_goal').eq('id', groupId).maybeSingle()
  if (g.error) throw nice(g.error)
  if (!g.data) return null
  const m = await s.from('group_members').select('user_id').eq('group_id', groupId)
  if (m.error) throw nice(m.error)
  const ids = (m.data ?? []).map((x) => x.user_id as string)
  const [p, a] = await Promise.all([
    s.from('profiles').select('id,name,emoji').in('id', ids),
    s.from('activities').select('id,user_id,kind,payload,created_at').in('user_id', ids).order('created_at', { ascending: false }).limit(400),
  ])
  if (p.error) throw nice(p.error)
  if (a.error) throw nice(a.error)
  const acts = (a.data ?? []) as Activity[]
  const r = acts.length ? await s.from('reactions').select('activity_id,user_id,emoji').in('activity_id', acts.map((x) => x.id)) : { data: [], error: null }
  if (r.error) throw nice(r.error)
  return { me, group: g.data as Group, members: (p.data ?? []) as Profile[], activities: acts, reactions: (r.data ?? []) as Reaction[] }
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
  return {
    workout: s.workout,
    date: s.date,
    sets: s.entries.reduce((a, e) => a + workSets(e.sets).length, 0),
    minutes: Math.round(((s.finishedAt ?? Date.now()) - s.startedAt) / 60_000),
    week: s.week,
    light: !!s.checkin?.light,
    deload: s.deload,
    prs: prs.slice(0, 5),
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
  return `${WORKOUT_META[p.workout]?.emoji ?? '🏋️'} ${WORKOUT_BY_ID[p.workout]?.name ?? p.workout}`
}
