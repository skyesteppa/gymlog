// Feed van de groep: trainingen met foto, emoji, reacties en badges. Bovenaan de recordmuur.
import { Camera, Copy, MessageCircle, Send, Trash2, Trophy } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import type { Activity, GroupData, Profile, SharedProgramRow } from '../lib/cloud'
import { workoutLabel } from '../lib/cloud'
import { addDays, fmtDay, todayISO, toISO } from '../lib/dates'
import { Avatar } from './Avatar'
import { WorkoutTile } from './Icons'
import { cx } from './ui'

const REACTIONS = ['🔥', '💪', '👏'] as const
const QUICK = ['Monster! 💪', 'Sterk bezig 🔥', 'Respect 👏', 'Volgende keer samen?']

export function relDay(iso: string): string {
  const t = todayISO()
  if (iso === t) return 'vandaag'
  if (iso === toISO(addDays(new Date(), -1))) return 'gisteren'
  return fmtDay(iso)
}

export interface FeedHandlers {
  onReact: (id: number, emoji: string, on: boolean) => void
  onComment: (id: number, text: string) => Promise<boolean>
  onDeleteComment: (id: number) => void
  onPhoto: (a: Activity, file: File) => void
  onRemovePhoto: (a: Activity) => void
  onCopy: (a: Activity, who: string) => void
  onProfile: (id: string) => void
}

export function GroupFeed({
  data,
  isAdmin,
  busy,
  h,
  top,
  renderProgram,
}: {
  data: GroupData
  isAdmin: boolean
  busy: boolean
  h: FeedHandlers
  /** Bovenaan de feed (bv. knop om je schema te delen) */
  top?: ReactNode
  renderProgram?: (row: SharedProgramRow) => ReactNode
}) {
  const byId = new Map(data.members.map((m) => [m.id, m]))
  // Trainingen en gedeelde schema's samen, nieuwste eerst
  const items = [
    ...data.activities.slice(0, 80).map((a) => ({ at: a.created_at, node: <FeedItem key={`a${a.id}`} a={a} who={byId.get(a.user_id)} data={data} isAdmin={isAdmin} busy={busy} h={h} /> })),
    ...(renderProgram ? data.programs.map((p) => ({ at: p.created_at, node: <div key={`p${p.id}`}>{renderProgram(p)}</div> })) : []),
  ].sort((a, b) => b.at.localeCompare(a.at))
  return (
    <div className="mt-4 flex flex-col gap-3">
      {top}
      <RecordWall data={data} onProfile={h.onProfile} />
      {!items.length && <p className="mt-6 text-center text-mute">Nog geen trainingen gedeeld. Rond een training af en ze verschijnt hier.</p>}
      {items.map((x) => x.node)}
    </div>
  )
}

function FeedItem({ a, who, data, isAdmin, busy, h }: { a: Activity; who?: Profile; data: GroupData; isAdmin: boolean; busy: boolean; h: FeedHandlers }) {
  const p = a.payload
  const me = data.me
  const mine = a.user_id === me
  const reactions = data.reactions.filter((r) => r.activity_id === a.id)
  const comments = data.comments.filter((c) => c.activity_id === a.id)
  const byId = new Map(data.members.map((m) => [m.id, m]))
  const [open, setOpen] = useState(false)
  const [all, setAll] = useState(false)
  const [text, setText] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const photo = p.photo ? data.photoUrls[p.photo] : undefined
  const shown = all ? comments : comments.slice(-2)
  const name = mine ? 'Jij' : (who?.name ?? 'Iemand')

  const send = async (t: string) => {
    if (await h.onComment(a.id, t)) setText('')
  }

  return (
    <div className="shadow-card overflow-hidden rounded-3xl bg-card">
      <div className="flex items-center gap-3 p-3">
        <button type="button" onClick={() => h.onProfile(a.user_id)} aria-label={`Profiel van ${who?.name ?? 'lid'}`}>
          <Avatar p={who} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate">
            <b>{name}</b> deed <b>{workoutLabel(p)}</b>
          </div>
          <div className="text-sm text-mute">
            {relDay(p.date)} · {p.sets} sets · {p.minutes} min{p.duo ? ` · samen met ${p.duo}` : ''}
          </div>
        </div>
        <WorkoutTile id={p.workout} kind={p.kind} color={p.color} size={40} radius={12} />
      </div>

      {photo && (
        <div className="relative">
          <img src={photo} alt={`Foto van ${name}`} loading="lazy" className="max-h-[440px] w-full bg-card2 object-cover" />
          {(mine || isAdmin) && (
            <button
              type="button"
              aria-label="Foto wissen"
              className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/45 text-white"
              onClick={() => window.confirm('Deze foto wissen?') && h.onRemovePhoto(a)}
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      )}

      <div className="px-3 pb-3">
        {(p.light || p.deload) && (
          <div className="mt-2 flex gap-1.5 text-xs">
            {p.light && <span className="rounded-lg bg-warn/12 px-2 py-1 font-semibold text-warn">lichte dag</span>}
            {p.deload && <span className="rounded-lg bg-info/12 px-2 py-1 font-semibold text-info">deload</span>}
          </div>
        )}
        {p.prs.length > 0 && (
          <div className="mt-2 rounded-2xl bg-warn/10 p-2">
            {p.prs.map((x) => (
              <div key={x} className="flex items-center gap-1.5 text-sm font-bold text-warn">
                <Trophy size={14} /> {x}
              </div>
            ))}
          </div>
        )}
        {p.badges && p.badges.length > 0 && (
          <div className="bg-brand mt-2 rounded-2xl p-2 text-sm font-bold text-white">🏅 Nieuwe badge: {p.badges.join(', ')}</div>
        )}

        <div className="mt-2 flex flex-wrap gap-2">
          {REACTIONS.map((e) => {
            const list = reactions.filter((r) => r.emoji === e)
            const mineR = list.some((r) => r.user_id === me)
            return (
              <button
                key={e}
                type="button"
                onClick={() => h.onReact(a.id, e, !mineR)}
                className={cx('flex h-11 min-w-14 items-center justify-center gap-1 rounded-2xl px-3 text-lg font-bold active:scale-95', mineR ? 'bg-acc text-acc-ink' : 'bg-card2')}
              >
                {e} {list.length > 0 && <span className="text-base">{list.length}</span>}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className={cx('flex h-11 items-center gap-1.5 rounded-2xl px-3 font-bold active:scale-95', open ? 'bg-acc/15 text-acc' : 'bg-card2')}
          >
            <MessageCircle size={18} /> {comments.length || ''}
          </button>
          {mine && !p.photo && (
            <>
              <button type="button" disabled={busy} onClick={() => file.current?.click()} className="flex h-11 items-center gap-1.5 rounded-2xl bg-card2 px-3 font-bold active:scale-95">
                <Camera size={18} /> Foto
              </button>
              <input
                ref={file}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) h.onPhoto(a, f)
                }}
              />
            </>
          )}
          {!mine && p.ex && p.ex.length > 0 && (
            <button
              type="button"
              onClick={() => window.confirm(`De ${workoutLabel(p)}-training van ${who?.name ?? 'je vriend'} nu zelf doen?`) && h.onCopy(a, who?.name ?? 'vriend')}
              className="flex h-11 items-center gap-1.5 rounded-2xl bg-card2 px-3 text-sm font-bold active:scale-95"
            >
              <Copy size={16} /> Doe deze training
            </button>
          )}
        </div>

        {comments.length > 0 && (
          <div className="mt-2 flex flex-col gap-1.5">
            {comments.length > 2 && !all && (
              <button type="button" className="self-start text-sm font-bold text-acc" onClick={() => setAll(true)}>
                Alle {comments.length} reacties
              </button>
            )}
            {shown.map((c) => {
              const cw = byId.get(c.user_id)
              const canDel = c.user_id === me || mine
              return (
                <div key={c.id} className="flex items-start gap-2 text-sm">
                  <Avatar p={cw} size={24} />
                  <div className="min-w-0 flex-1 rounded-2xl bg-card2 px-3 py-1.5">
                    <b>{c.user_id === me ? 'Jij' : (cw?.name ?? 'Oud lid')}</b> <span className="break-words">{c.body}</span>
                  </div>
                  {canDel && (
                    <button type="button" aria-label="Reactie wissen" className="pt-1.5 text-mute" onClick={() => window.confirm('Reactie wissen?') && h.onDeleteComment(c.id)}>
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {open && (
          <div className="mt-2">
            {!mine && (
              <div className="-mx-1 mb-2 flex gap-2 no-scrollbar overflow-x-auto px-1">
                {QUICK.map((q) => (
                  <button key={q} type="button" disabled={busy} onClick={() => void send(q)} className="h-11 shrink-0 rounded-full bg-card2 px-3 text-sm font-semibold active:bg-line">
                    {q}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                className="h-11 min-w-0 flex-1 rounded-xl bg-bg px-3 text-ink outline-none focus:ring-2 focus:ring-acc"
                placeholder="Schrijf een reactie…"
                maxLength={300}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && text.trim() && void send(text)}
              />
              <button
                type="button"
                aria-label="Versturen"
                disabled={busy || !text.trim()}
                onClick={() => void send(text)}
                className="bg-brand flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white disabled:opacity-40"
              >
                <Send size={18} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** Recordmuur: de nieuwste records van iedereen (laatste 30 dagen). */
function RecordWall({ data, onProfile }: { data: GroupData; onProfile: (id: string) => void }) {
  const [all, setAll] = useState(false)
  const byId = new Map(data.members.map((m) => [m.id, m]))
  const since = toISO(addDays(new Date(), -30))
  const recs = data.activities
    .filter((a) => a.payload.date >= since)
    .flatMap((a) => a.payload.prs.map((pr) => ({ key: `${a.id}-${pr}`, uid: a.user_id, who: byId.get(a.user_id), me: a.user_id === data.me, pr, date: a.payload.date })))
  if (!recs.length) return null
  const shown = all ? recs : recs.slice(0, 5)
  const count = new Map<string, number>()
  for (const r of recs) if (r.who) count.set(r.who.name, (count.get(r.who.name) ?? 0) + 1)
  const top = [...count.entries()].sort((a, b) => b[1] - a[1])[0]
  return (
    <div className="shadow-card rounded-3xl bg-card p-4">
      <div className="flex items-center gap-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#facc15] text-[#151833]">
          <Trophy size={18} />
        </span>
        <div className="flex-1">
          <div className="text-lg font-black">Recordmuur</div>
          <div className="text-xs text-mute">
            {recs.length} records in 30 dagen{top && top[1] > 1 ? ` · ${top[0]} is on fire 🔥` : ''}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {shown.map((r) => (
          <button key={r.key} type="button" className="flex items-center gap-2 text-left" onClick={() => onProfile(r.uid)}>
            <Avatar p={r.who} size={28} />
            <span className="min-w-0 flex-1 text-sm">
              <b>{r.me ? 'Jij' : (r.who?.name ?? 'Iemand')}</b> <span className="text-ink">{r.pr}</span>
            </span>
            <span className="shrink-0 text-xs text-mute">{relDay(r.date)}</span>
          </button>
        ))}
      </div>
      {recs.length > 5 && (
        <button type="button" className="mt-2 text-sm font-bold text-acc" onClick={() => setAll(!all)}>
          {all ? 'Minder tonen' : `Alle ${recs.length} tonen`}
        </button>
      )}
    </div>
  )
}
