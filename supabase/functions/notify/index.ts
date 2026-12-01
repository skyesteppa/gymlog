// Gymlog · meldingen versturen (Supabase Edge Function "notify").
// Wordt aangeroepen door Database Webhooks bij nieuwe rijen in pokes, reactions en activities.
// Elke melding wordt eerst nagekeken in de database (geen valse meldingen mogelijk).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const VAPID_PUBLIC = 'BDjDF_vnFDhdeBEcq5XNg-VfKlwff-t8ar0BtqXfpuBueQnmhYVg5PqRAO-r6nKVBEufYGYLYo2GTj47z9m_uas'
const NAMES: Record<string, string> = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower' }
const ok = (x: unknown = { sent: 0 }) => new Response(JSON.stringify(x), { headers: { 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  try {
    const body = await req.json()
    const table: string = body.table
    const rec = body.record ?? {}
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    webpush.setVapidDetails('mailto:noreply@example.invalid', VAPID_PUBLIC, Deno.env.get('VAPID_PRIVATE_KEY')!)
    const nameOf = async (uid: string) => (await db.from('profiles').select('name').eq('id', uid).maybeSingle()).data?.name ?? 'Iemand'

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
      msg = { title: `${await nameOf(r.user_id)} reageerde ${r.emoji}`, body: `op je ${NAMES[a.payload?.workout] ?? ''}-training`, tag: 'reactie' }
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
        title: `${n} deed net ${NAMES[a.payload?.workout] ?? 'een training'} 💪`,
        body: prs ? `Met ${prs} nieuw${prs > 1 ? 'e records' : ' record'}! Stuur een 🔥` : `${a.payload?.sets ?? 0} sets in ${a.payload?.minutes ?? 0} min. Stuur een 🔥`,
        tag: `act-${a.id}`,
      }
    } else {
      return ok()
    }

    if (!to.length) return ok()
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
    return ok({ sent })
  } catch (e) {
    return new Response(String(e), { status: 500 })
  }
})
