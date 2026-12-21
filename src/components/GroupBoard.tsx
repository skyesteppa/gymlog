// Prikbord van de groep: samen trainen afspreken + korte berichten.
import { CalendarPlus, Send, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { WORKOUTS } from '../data/program'
import type { GroupData, Plan, Profile } from '../lib/cloud'
import { Avatar } from './Avatar'
import { Btn, Card, cx, SectionTitle, Sheet } from './ui'

const QUICK = ['Wie gaat er vandaag? 🙋', 'Ik ga straks 💪', 'Goed bezig allemaal 🔥', 'Iemand een spotter nodig?']

const dayFmt = new Intl.DateTimeFormat('nl-BE', { weekday: 'long', day: 'numeric', month: 'short' })
const timeFmt = new Intl.DateTimeFormat('nl-BE', { hour: '2-digit', minute: '2-digit' })

function startOfDay(d: Date) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export function planWhen(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const diff = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86_400_000)
  const day = diff === 0 ? 'vandaag' : diff === 1 ? 'morgen' : diff === -1 ? 'gisteren' : dayFmt.format(d)
  return `${day} om ${timeFmt.format(d)}`
}

function msgTime(iso: string): string {
  const d = new Date(iso)
  const diff = Math.round((startOfDay(new Date()).getTime() - startOfDay(d).getTime()) / 86_400_000)
  if (diff === 0) return timeFmt.format(d)
  if (diff === 1) return `gisteren ${timeFmt.format(d)}`
  return `${dayFmt.format(d)} ${timeFmt.format(d)}`
}

export function PlanCard({
  plan,
  data,
  isAdmin,
  onJoin,
  onDelete,
}: {
  plan: Plan
  data: GroupData
  isAdmin: boolean
  onJoin: (id: number, on: boolean) => void
  onDelete: (id: number) => void
}) {
  const byId = new Map(data.members.map((m) => [m.id, m]))
  const host = byId.get(plan.user_id)
  const mine = plan.user_id === data.me
  const going = plan.joins.includes(data.me)
  const people = [plan.user_id, ...plan.joins].map((id) => byId.get(id)).filter(Boolean) as Profile[]
  const past = new Date(plan.at).getTime() < Date.now()
  return (
    <Card className="p-3">
      <div className="flex items-center gap-3">
        <Avatar p={host} size={40} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-black">
            {mine ? 'Jij' : (host?.name ?? 'Iemand')} · {plan.what}
          </div>
          <div className={cx('text-sm font-semibold', past ? 'text-mute' : 'text-acc')}>{planWhen(plan.at)}</div>
        </div>
        {(mine || isAdmin) && (
          <button
            type="button"
            aria-label="Afspraak wissen"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-mute active:bg-card2"
            onClick={() => window.confirm('Deze afspraak wissen?') && onDelete(plan.id)}
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex -space-x-2">
          {people.slice(0, 6).map((p) => (
            <span key={p.id} className="rounded-full ring-2 ring-card">
              <Avatar p={p} size={28} />
            </span>
          ))}
        </div>
        <span className="text-sm text-mute">{people.length === 1 ? 'nog alleen' : `${people.length} gaan`}</span>
        {!mine && !past && (
          <Btn variant={going ? 'primary' : 'soft'} className="ml-auto min-h-10 px-3 text-sm" onClick={() => onJoin(plan.id, !going)}>
            {going ? '✓ Ik ga mee' : 'Ik ga mee'}
          </Btn>
        )}
      </div>
    </Card>
  )
}

function NewPlanSheet({ onClose, onSave }: { onClose: () => void; onSave: (at: Date, what: string) => void }) {
  const today = startOfDay(new Date())
  const days = Array.from({ length: 7 }, (_, i) => new Date(today.getTime() + i * 86_400_000))
  // Standaard: het volgende volle uur; 's avonds laat → morgen 18:00
  const late = new Date().getHours() >= 21
  const [day, setDay] = useState(late ? 1 : 0)
  const [time, setTime] = useState(late ? '18:00' : `${String(new Date().getHours() + 1).padStart(2, '0')}:00`)
  const [what, setWhat] = useState('')
  const at = (() => {
    const [h, m] = time.split(':').map(Number)
    const d = new Date(days[day])
    d.setHours(h || 0, m || 0, 0, 0)
    return d
  })()
  const inPast = at.getTime() < Date.now() - 5 * 60_000
  return (
    <Sheet open title="Samen trainen" onClose={onClose}>
      <p className="mb-3 text-mute">Je groep krijgt een melding en kan laten weten of ze meegaan.</p>
      <div className="mb-1 text-sm font-bold text-mute uppercase">Wanneer</div>
      <div className="-mx-1 mb-3 flex gap-2 no-scrollbar overflow-x-auto px-1 pb-1">
        {days.map((d, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setDay(i)}
            className={cx('h-11 shrink-0 rounded-2xl px-4 font-bold', i === day ? 'bg-acc text-acc-ink' : 'bg-card2 text-ink')}
          >
            {i === 0 ? 'Vandaag' : i === 1 ? 'Morgen' : new Intl.DateTimeFormat('nl-BE', { weekday: 'short', day: 'numeric' }).format(d)}
          </button>
        ))}
      </div>
      <input
        type="time"
        className="mb-3 h-12 w-full rounded-xl bg-bg px-4 text-lg font-bold text-ink outline-none focus:ring-2 focus:ring-acc"
        value={time}
        onChange={(e) => setTime(e.target.value)}
      />
      <div className="mb-1 text-sm font-bold text-mute uppercase">Wat</div>
      <div className="mb-2 flex flex-wrap gap-2">
        {WORKOUTS.map((w) => (
          <button
            key={w.id}
            type="button"
            onClick={() => setWhat(w.name)}
            className={cx('h-10 rounded-xl px-3 text-sm font-bold', what === w.name ? 'bg-acc text-acc-ink' : 'bg-card2')}
          >
            {w.name}
          </button>
        ))}
      </div>
      <input
        className="mb-4 h-12 w-full rounded-xl bg-bg px-4 text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Of typ zelf, bv. Benen of Cardio"
        maxLength={60}
        value={what}
        onChange={(e) => setWhat(e.target.value)}
      />
      {inPast && <p className="mb-2 text-sm font-semibold text-bad">Dat tijdstip is al voorbij.</p>}
      <Btn variant="primary" className="h-14 w-full text-lg" disabled={inPast} onClick={() => onSave(at, what || 'Training')}>
        Afspraak delen
      </Btn>
    </Sheet>
  )
}

export function GroupBoard({
  data,
  isAdmin,
  busy,
  onPost,
  onDeleteMsg,
  onPlan,
  onJoin,
  onDeletePlan,
}: {
  data: GroupData
  isAdmin: boolean
  busy: boolean
  onPost: (text: string) => Promise<boolean>
  onDeleteMsg: (id: number) => void
  onPlan: (at: Date, what: string) => void
  onJoin: (id: number, on: boolean) => void
  onDeletePlan: (id: number) => void
}) {
  const [text, setText] = useState('')
  const [planning, setPlanning] = useState(false)
  const byId = new Map(data.members.map((m) => [m.id, m]))
  const upcoming = data.plans.filter((p) => new Date(p.at).getTime() > Date.now() - 2 * 3600_000)
  const send = async (t: string) => {
    if (await onPost(t)) setText('')
  }
  return (
    <>
      <SectionTitle
        right={
          <Btn variant="soft" className="min-h-10 px-3 text-sm" onClick={() => setPlanning(true)}>
            <span className="flex items-center gap-1.5">
              <CalendarPlus size={16} /> Afspraak
            </span>
          </Btn>
        }
      >
        Samen trainen
      </SectionTitle>
      {upcoming.length ? (
        <div className="flex flex-col gap-2">
          {upcoming.map((p) => (
            <PlanCard key={p.id} plan={p} data={data} isAdmin={isAdmin} onJoin={onJoin} onDelete={onDeletePlan} />
          ))}
        </div>
      ) : (
        <Card className="text-mute">Nog geen afspraken. Zeg wanneer je gaat, dan kan iemand aansluiten.</Card>
      )}

      <SectionTitle>Prikbord</SectionTitle>
      <Card className="p-3">
        <div className="flex gap-2">
          <textarea
            rows={1}
            maxLength={500}
            className="min-h-12 flex-1 resize-none rounded-xl bg-bg px-3 py-3 text-ink outline-none focus:ring-2 focus:ring-acc"
            placeholder="Schrijf iets naar je groep…"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            type="button"
            aria-label="Versturen"
            disabled={busy || !text.trim()}
            onClick={() => void send(text)}
            className="bg-brand flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-white disabled:opacity-40"
          >
            <Send size={20} />
          </button>
        </div>
        <div className="-mx-1 mt-2 flex gap-2 no-scrollbar overflow-x-auto px-1">
          {QUICK.map((q) => (
            <button key={q} type="button" disabled={busy} onClick={() => void send(q)} className="h-11 shrink-0 rounded-full bg-card2 px-3 text-sm font-semibold active:bg-line">
              {q}
            </button>
          ))}
        </div>
      </Card>

      <div className="mt-3 flex flex-col gap-2">
        {data.messages.length === 0 && <p className="py-4 text-center text-mute">Nog stil hier. Zeg eens hallo 👋</p>}
        {[...data.messages].reverse().map((m) => {
          const mine = m.user_id === data.me
          const who = byId.get(m.user_id)
          return (
            <div key={m.id} className={cx('flex items-end gap-2', mine && 'flex-row-reverse')}>
              {!mine && <Avatar p={who} size={32} />}
              <div className={cx('max-w-[78%] rounded-2xl px-3 py-2', mine ? 'bg-brand rounded-br-md text-white' : 'shadow-card rounded-bl-md bg-card')}>
                {!mine && <div className="text-xs font-black text-acc">{who?.name ?? 'Oud lid'}</div>}
                <div className="break-words whitespace-pre-wrap">{m.body}</div>
                <div className={cx('mt-0.5 flex items-center gap-2 text-[11px]', mine ? 'text-white/75' : 'text-mute')}>
                  {msgTime(m.created_at)}
                  {(mine || isAdmin) && (
                    <button type="button" className="underline" onClick={() => window.confirm('Dit bericht wissen?') && onDeleteMsg(m.id)}>
                      wis
                    </button>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {planning && (
        <NewPlanSheet
          onClose={() => setPlanning(false)}
          onSave={(at, what) => {
            setPlanning(false)
            onPlan(at, what)
          }}
        />
      )}
    </>
  )
}
