// Gymlog · meldingen versturen (Supabase Edge Function "notify").
// Wordt aangeroepen door Database Webhooks bij nieuwe rijen in pokes, reactions, activities, messages en plans.
// Elke melding wordt eerst nagekeken in de database (geen valse meldingen mogelijk).
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'

const VAPID_PUBLIC = 'BDjDF_vnFDhdeBEcq5XNg-VfKlwff-t8ar0BtqXfpuBueQnmhYVg5PqRAO-r6nKVBEufYGYLYo2GTj47z9m_uas'
const NAMES: Record<string, string> = { push: 'Push', pull: 'Pull', legs: 'Legs', upper: 'Upper', lower: 'Lower' }
const label = (p: { name?: string; workout?: string } | null | undefined) => p?.name ?? NAMES[p?.workout ?? ''] ?? p?.workout ?? ''
const TIME = new Intl.DateTimeFormat('nl-BE', { weekday: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Brussels' })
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
