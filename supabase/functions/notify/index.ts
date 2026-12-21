// Gymlog · meldingen versturen (Supabase Edge Function "notify").
// Wordt aangeroepen door Database Webhooks bij nieuwe rijen in pokes, reactions, activities, messages, plans en comments,
// en door de app zelf voor de rustmelding (kind: 'rest' / 'rest-cancel').
// Elke melding wordt eerst nagekeken in de database (geen valse meldingen mogelijk).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const VAPID_PUBLIC = 'BDjDF_vnFDhdeBEcq5XNg-VfKlwff-t8ar0BtqXfpuBueQnmhYVg5PqRAO-r6nKVBEufYGYLYo2GTj47z9m_uas'
const NAMES: Record<string, string> = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower' }
const label = (p: { name?: string; workout?: string } | null | undefined) => p?.name ?? NAMES[p?.workout ?? ''] ?? p?.workout ?? ''
const TIME = new Intl.DateTimeFormat('nl-BE', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' })
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const ok = (x: unknown = { sent: 0 }) => new Response(JSON.stringify(x), { headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  try {
    const body = await req.json()
    const table: string = body.table
    const rec = body.record ?? {}
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    webpush.setVapidDetails('mailto:noreply@example.invalid', VAPID_PUBLIC, Deno.env.get('VAPID_PRIVATE_KEY')!)
    const nameOf = async (uid: string) => (await db.from('profiles').select('name').eq('id', uid).maybeSingle()).data?.name ?? 'Iemand'

    const sendTo = async (to: string[], msg: { title: string; body: string; tag: string }) => {
      if (!to.length) return 0
      const { data: subs } = await db.from('push_subs').select('endpoint,sub').in('user_id', to)
      let sent = 0
      await Promise.all(
        (subs ?? []).map(async (s) => {
          try {
            await webpush.sendNotification(s.sub, JSON.stringify(msg))
            sent++
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode
            if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint)
          }
        }),
      )
      return sent
    }

    // ---------- Rustmelding: de app vraagt dit zelf aan als je hem verlaat tijdens je rust ----------
    if (body.kind === 'rest' || body.kind === 'rest-cancel') {
      const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
      const { data: u } = await db.auth.getUser(jwt)
      const uid = u?.user?.id
      if (!uid) return new Response('Niet ingelogd', { status: 401, headers: CORS })
      if (body.kind === 'rest-cancel') {
        await db.from('rest_timers').delete().eq('user_id', uid)
        return ok({ cancelled: true })
      }
      const at = Number(body.at)
      const token = String(body.token ?? '')
      const next = String(body.next ?? '').slice(0, 120)
      if (!at || !token || at - Date.now() > 15 * 60_000) return ok()
      if (!body.relay) await db.from('rest_timers').upsert({ user_id: uid, token, fire_at: new Date(at).toISOString(), next })
      const task = (async () => {
        // Een functie mag niet eeuwig wachten: lange rust → na 110 s geeft hij het stokje door aan zichzelf
        // Melding 1,5 s ná het einde: zo kan de app ze nog annuleren als je hem open hebt
        await sleep(Math.min(Math.max(0, at + 1500 - Date.now()), 110_000))
        const { data: t } = await db.from('rest_timers').select('token').eq('user_id', uid).maybeSingle()
        if (!t || t.token !== token) return // geannuleerd of vervangen
        if (at + 1500 - Date.now() > 1000) {
          await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/notify`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${jwt}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...body, relay: true }),
          })
          return
        }
        await db.from('rest_timers').delete().eq('user_id', uid).eq('token', token)
        await sendTo([uid], { title: 'Rust voorbij ⏱️', body: next ? `Volgende: ${next}` : 'Tijd voor je volgende set!', tag: 'rest' })
      })()
      EdgeRuntime.waitUntil(task)
      return ok({ scheduled: true })
    }

    let to: string[] = []
    let msg = { title: 'Gymlog', body: '', tag: 'gymlog' }

    if (table === 'pokes') {
      const { data: p } = await db.from('pokes').select('id,from_user,to_user,kind').eq('id', rec.id).maybeSingle()
      if (!p) return ok()
      const n = await nameOf(p.from_user)
      to = [p.to_user]
      msg =
        p.kind === 'cheer'
          ? { title: `${n} moedigt je aan! 🔥`, body: 'Komaan, je kan dit!', tag: 'cheer' }
          : p.kind === 'nudge'
            ? { title: `${n} port je 👉`, body: 'Tijd voor een training? De groepsreeks rekent op je.', tag: 'nudge' }
            : { title: `${n} heeft een spotter nodig!`, body: 'Ga even helpen.', tag: 'spot' }
    } else if (table === 'reactions') {
      const { data: r } = await db
        .from('reactions')
        .select('activity_id,user_id,emoji')
        .eq('activity_id', rec.activity_id)
        .eq('user_id', rec.user_id)
        .eq('emoji', rec.emoji)
        .maybeSingle()
      if (!r) return ok()
      const { data: a } = await db.from('activities').select('user_id,payload').eq('id', r.activity_id).maybeSingle()
      if (!a || a.user_id === r.user_id) return ok()
      to = [a.user_id]
      msg = { title: `${await nameOf(r.user_id)} reageerde ${r.emoji}`, body: `op je ${label(a.payload)}-training`, tag: 'reactie' }
    } else if (table === 'activities') {
      const { data: a } = await db.from('activities').select('id,user_id,payload').eq('id', rec.id).maybeSingle()
      if (!a) return ok()
      const { data: mine } = await db.from('group_members').select('group_id').eq('user_id', a.user_id)
      const gids = (mine ?? []).map((x) => x.group_id)
      if (!gids.length) return ok()
      const { data: mates } = await db.from('group_members').select('user_id').in('group_id', gids)
      to = [...new Set((mates ?? []).map((x) => x.user_id as string))].filter((u) => u !== a.user_id)
      const n = await nameOf(a.user_id)
      const prs = a.payload?.prs?.length ?? 0
      msg = {
        title: `${n} deed net ${label(a.payload) || 'een training'} 💪`,
        body: prs ? `Met ${prs} nieuw${prs > 1 ? 'e records' : ' record'}! Stuur een 🔥` : `${a.payload?.sets ?? 0} sets in ${a.payload?.minutes ?? 0} min. Stuur een 🔥`,
        tag: `act-${a.id}`,
      }
    } else if (table === 'messages') {
      const { data: m } = await db.from('messages').select('id,group_id,user_id,body').eq('id', rec.id).maybeSingle()
      if (!m) return ok()
      const { data: mates } = await db.from('group_members').select('user_id').eq('group_id', m.group_id)
      to = (mates ?? []).map((x) => x.user_id as string).filter((u) => u !== m.user_id)
      const { data: g } = await db.from('groups').select('name').eq('id', m.group_id).maybeSingle()
      msg = { title: `${await nameOf(m.user_id)} in ${g?.name ?? 'je groep'}`, body: String(m.body).slice(0, 140), tag: `msg-${m.group_id}` }
    } else if (table === 'plans') {
      const { data: p } = await db.from('plans').select('id,group_id,user_id,at,what').eq('id', rec.id).maybeSingle()
      if (!p) return ok()
      const { data: mates } = await db.from('group_members').select('user_id').eq('group_id', p.group_id)
      to = (mates ?? []).map((x) => x.user_id as string).filter((u) => u !== p.user_id)
      msg = { title: `${await nameOf(p.user_id)} gaat trainen 📅`, body: `${p.what} · ${TIME.format(new Date(p.at))}. Ga je mee?`, tag: `plan-${p.id}` }
    } else if (table === 'shared_programs') {
      const { data: sp } = await db.from('shared_programs').select('id,group_id,user_id,name').eq('id', rec.id).maybeSingle()
      if (!sp) return ok()
      const { data: mates } = await db.from('group_members').select('user_id').eq('group_id', sp.group_id)
      to = (mates ?? []).map((x) => x.user_id as string).filter((u) => u !== sp.user_id)
      msg = { title: `${await nameOf(sp.user_id)} deelde een schema 📋`, body: `"${String(sp.name).slice(0, 60)}" · Bekijk het in je groep en neem het over als je wil.`, tag: `prog-${sp.id}` }
    } else if (table === 'comments') {
      const { data: c } = await db.from('comments').select('id,activity_id,user_id,body').eq('id', rec.id).maybeSingle()
      if (!c) return ok()
      const { data: a } = await db.from('activities').select('user_id,payload').eq('id', c.activity_id).maybeSingle()
      if (!a) return ok()
      // De eigenaar van de training + wie er eerder op reageerde
      const { data: others } = await db.from('comments').select('user_id').eq('activity_id', c.activity_id)
      to = [...new Set([a.user_id as string, ...(others ?? []).map((x) => x.user_id as string)])].filter((u) => u !== c.user_id)
      const n = await nameOf(c.user_id)
      msg = {
        title: `${n} reageerde 💬`,
        body: `"${String(c.body).slice(0, 120)}" · ${label(a.payload)}-training`,
        tag: `com-${c.activity_id}`,
      }
    } else {
      return ok()
    }

    return ok({ sent: await sendTo(to, msg) })
  } catch (e) {
    return new Response(String(e), { status: 500, headers: CORS })
  }
})
