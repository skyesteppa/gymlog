import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Btn, Card, cx, HeroHeader, SectionTitle, Segmented, Stepper, Toggle } from '../components/ui'
import { WORKOUT_META } from '../data/program'
import {
  cloudReady,
  createGroup,
  flushOutbox,
  getMyProfile,
  joinGroup,
  leaveGroup,
  loadGroup,
  saveProfile,
  setMonthlyGoal,
  toggleReaction,
  workoutLabel,
  type Activity,
  type GroupData,
  type Profile,
} from '../lib/cloud'
import { addDays, fmtDay, mondayOf, todayISO, toISO } from '../lib/dates'
import { setSetting, type Settings } from '../lib/settings'
import { activityPoints, levelOf, POINTS, scores } from '../lib/points'

const AVATARS = ['💪', '🔥', '🦍', '🐻', '🦁', '⚡', '🚀', '🏋️', '🐺', '🦾']
const REACTIONS = ['🔥', '💪', '👏'] as const

function relDay(iso: string): string {
  const t = todayISO()
  if (iso === t) return 'vandaag'
  if (iso === toISO(addDays(new Date(), -1))) return 'gisteren'
  return fmtDay(iso)
}

function Avatar({ p, size = 44 }: { p?: Profile; size?: number }) {
  return (
    <span className="bg-brand flex shrink-0 items-center justify-center rounded-full" style={{ width: size, height: size, fontSize: size * 0.5 }}>
      {p?.emoji ?? '🙂'}
    </span>
  )
}

export function Group({ settings }: { settings: Settings }) {
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const [data, setData] = useState<GroupData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'feed' | 'rang' | 'uitdaging'>('feed')

  const refresh = useCallback(async () => {
    if (!cloudReady) return
    setError(null)
    try {
      await flushOutbox()
      const p = await getMyProfile()
      setProfile(p)
      if (p && settings.groupId) {
        const d = await loadGroup(settings.groupId)
        if (!d) {
          // Niet (meer) lid, bv. na een back-up op een nieuwe iPhone
          await setSetting('groupId', null)
          setData(null)
        } else setData(d)
      } else setData(null)
    } catch (e) {
      setError((e as Error).message)
      if (profile === undefined) setProfile(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.groupId])

  useEffect(() => {
    void refresh()
    const onVis = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVis)
    const t = window.setInterval(() => document.visibilityState === 'visible' && void refresh(), 60_000)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.clearInterval(t)
    }
  }, [refresh])

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  let body: ReactNode
  if (!cloudReady) {
    body = (
      <Card className="mt-4">
        <div className="text-lg font-black">Nog niet ingesteld</div>
        <p className="mt-1 text-mute">De groep heeft een gratis online database nodig. Zodra die gekoppeld is, kan je hier een groep maken met je vrienden.</p>
      </Card>
    )
  } else if (profile === undefined) {
    body = <p className="mt-6 text-center text-mute">Laden…</p>
  } else if (!profile) {
    body = <ProfileForm busy={busy} onSave={(n, e) => run(async () => { await saveProfile(n, e); await refresh() })} />
  } else if (!settings.groupId || !data) {
    body = (
      <JoinOrCreate
        busy={busy}
        onCreate={(name) =>
          run(async () => {
            const g = await createGroup(name)
            await setSetting('groupId', g.id)
          })
        }
        onJoin={(code) =>
          run(async () => {
            const g = await joinGroup(code)
            await setSetting('groupId', g.id)
          })
        }
      />
    )
  } else {
    body = (
      <>
        <div className="mt-4">
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'feed', label: 'Feed' },
              { value: 'rang', label: 'Ranglijst' },
              { value: 'uitdaging', label: 'Uitdaging' },
            ]}
          />
        </div>
        {tab === 'feed' && <Feed data={data} onReact={(id, emoji, on) => run(async () => { await toggleReaction(id, emoji, on); await refresh() })} />}
        {tab === 'rang' && <Leaderboard data={data} />}
        {tab === 'uitdaging' && <Challenge data={data} onGoal={(g) => run(async () => { await setMonthlyGoal(data.group.id, g); await refresh() })} />}

        <SectionTitle>Instellingen</SectionTitle>
        <Card className="flex flex-col gap-2">
          <Toggle
            checked={settings.shareWorkouts}
            onChange={(v) => void setSetting('shareWorkouts', v)}
            label="Mijn trainingen delen"
            sub="Soort, sets, duur en records. Nooit je gewicht, taille of foto's."
          />
          <Btn onClick={() => setProfile(null)}>Naam of avatar wijzigen</Btn>
          <Btn
            variant="danger"
            onClick={() => {
              if (!window.confirm(`Groep "${data.group.name}" verlaten? Je kan later terug met de code ${data.group.code}.`)) return
              void run(async () => {
                await leaveGroup(data.group.id)
                await setSetting('groupId', null)
              })
            }}
          >
            Groep verlaten
          </Btn>
        </Card>
      </>
    )
  }

  return (
    <div className="pb-48">
      <HeroHeader title={data ? `${data.group.name} 👥` : 'Groep 👥'}>
        {data ? (
          <div className="mt-2 flex items-center gap-2">
            <span className="text-white/90">{data.members.length} leden · code</span>
            <button
              type="button"
              className="rounded-xl bg-white/25 px-3 py-1 font-mono text-lg font-black tracking-widest backdrop-blur active:bg-white/35"
              onClick={() => {
                const text = `Train mee in Gymlog! Installeer ${location.origin}${import.meta.env.BASE_URL} en word lid van "${data.group.name}" met code ${data.group.code}`
                if (navigator.share) void navigator.share({ text }).catch(() => {})
                else void navigator.clipboard?.writeText(text)
              }}
            >
              {data.group.code} ↗
            </button>
            <button type="button" aria-label="Vernieuwen" className="ml-auto h-10 w-10 rounded-xl bg-white/20 text-xl" onClick={() => void refresh()}>
              ↻
            </button>
          </div>
        ) : null}
        {data &&
          (() => {
            const mine = scores(data.activities, data.reactions).get(data.me)?.total ?? 0
            const lvl = levelOf(mine)
            return (
              <div className="mt-3 rounded-2xl bg-white/20 p-3 backdrop-blur">
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-black">
                    {lvl.emoji} {lvl.name}
                  </span>
                  <span className="font-black">{mine} punten</span>
                </div>
                <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/25">
                  <div className="h-full rounded-full bg-white" style={{ width: `${lvl.pct}%` }} />
                </div>
                <div className="mt-1 text-sm text-white/90">{lvl.next ? `Nog ${lvl.next.min - mine} punten tot ${lvl.next.emoji} ${lvl.next.name}` : 'Hoogste level bereikt! 👑'}</div>
              </div>
            )
          })()}
        {data ? null : (
          <p className="mt-1 text-white/90">Train samen, zie elkaars progressie en moedig elkaar aan.</p>
        )}
      </HeroHeader>
      <div className="px-4">
        {error && <div className="mt-4 rounded-2xl bg-bad/12 p-3 font-semibold text-bad">{error}</div>}
        {body}
      </div>
    </div>
  )
}

function ProfileForm({ busy, onSave }: { busy: boolean; onSave: (name: string, emoji: string) => void }) {
  const [name, setName] = useState('')
  const [emoji, setEmoji] = useState('💪')
  return (
    <Card className="mt-4">
      <div className="text-lg font-black">Hoe heet je?</div>
      <p className="mb-3 text-sm text-mute">Zo zien je vrienden je in de groep. Geen account of wachtwoord nodig.</p>
      <input
        className="mb-3 h-14 w-full rounded-2xl bg-card2 px-4 text-lg text-ink outline-none focus:ring-2 focus:ring-acc"
        placeholder="Je naam"
        maxLength={30}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className="mb-1 font-semibold">Kies je avatar</div>
      <div className="mb-4 grid grid-cols-5 gap-2">
        {AVATARS.map((a) => (
          <button key={a} type="button" onClick={() => setEmoji(a)} className={cx('h-14 rounded-2xl text-3xl', a === emoji ? 'bg-brand' : 'bg-card2')}>
            {a}
          </button>
        ))}
      </div>
      <Btn variant="primary" className="h-14 w-full" disabled={busy || !name.trim()} onClick={() => onSave(name, emoji)}>
        {busy ? 'Bezig…' : 'Bewaar'}
      </Btn>
    </Card>
  )
}

function JoinOrCreate({ busy, onCreate, onJoin }: { busy: boolean; onCreate: (name: string) => void; onJoin: (code: string) => void }) {
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  return (
    <>
      <Card className="mt-4">
        <div className="text-lg font-black">🔑 Word lid met een code</div>
        <p className="mb-3 text-sm text-mute">Vraag de code van 6 tekens aan een vriend die al in de groep zit.</p>
        <input
          className="mb-3 h-14 w-full rounded-2xl bg-card2 px-4 text-center font-mono text-2xl font-black tracking-[0.3em] text-ink uppercase outline-none focus:ring-2 focus:ring-acc"
          placeholder="ABC123"
          maxLength={6}
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, ''))}
        />
        <Btn variant="primary" className="h-14 w-full" disabled={busy || code.length !== 6} onClick={() => onJoin(code)}>
          Word lid
        </Btn>
      </Card>
      <Card className="mt-3">
        <div className="text-lg font-black">✨ Maak een nieuwe groep</div>
        <p className="mb-3 text-sm text-mute">Je krijgt een code die je aan je vrienden geeft.</p>
        <input
          className="mb-3 h-14 w-full rounded-2xl bg-card2 px-4 text-lg text-ink outline-none focus:ring-2 focus:ring-acc"
          placeholder="Bv. Gym Bros"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Btn className="h-14 w-full" disabled={busy || !name.trim()} onClick={() => onCreate(name)}>
          Maak groep
        </Btn>
      </Card>
    </>
  )
}

function Feed({ data, onReact }: { data: GroupData; onReact: (id: number, emoji: string, on: boolean) => void }) {
  const byId = new Map(data.members.map((m) => [m.id, m]))
  if (!data.activities.length) {
    return <p className="mt-6 text-center text-mute">Nog geen trainingen gedeeld. Rond een training af en ze verschijnt hier! 💪</p>
  }
  return (
    <div className="mt-4 flex flex-col gap-3">
      {data.activities.map((a) => (
        <FeedItem key={a.id} a={a} who={byId.get(a.user_id)} me={data.me} reactions={data.reactions.filter((r) => r.activity_id === a.id)} onReact={onReact} />
      ))}
    </div>
  )
}

function FeedItem({ a, who, me, reactions, onReact }: { a: Activity; who?: Profile; me: string; reactions: GroupData['reactions']; onReact: (id: number, emoji: string, on: boolean) => void }) {
  const p = a.payload
  const color = WORKOUT_META[p.workout]?.color ?? '#e11d48'
  return (
    <Card className="p-3">
      <div className="flex items-center gap-3">
        <Avatar p={who} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-black">
            {who?.name ?? 'Iemand'} {a.user_id === me && <span className="font-semibold text-mute">(jij)</span>}
          </div>
          <div className="text-sm text-mute">{relDay(p.date)}</div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-xl px-2.5 py-1 text-sm font-black text-white" style={{ background: color }}>
            {workoutLabel(p)}
          </span>
          <span className="text-brand text-sm font-black">+{activityPoints(p.prs.length)} punten</span>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5 text-sm">
        <span className="rounded-lg bg-card2 px-2 py-1 font-semibold">{p.sets} sets</span>
        <span className="rounded-lg bg-card2 px-2 py-1 font-semibold">{p.minutes} min</span>
        <span className="rounded-lg bg-card2 px-2 py-1 font-semibold">week {p.week}</span>
        {p.light && <span className="rounded-lg bg-warn/12 px-2 py-1 font-semibold text-warn">lichte dag</span>}
        {p.deload && <span className="rounded-lg bg-info/12 px-2 py-1 font-semibold text-info">deload</span>}
      </div>
      {p.prs.length > 0 && (
        <div className="mt-2 rounded-2xl bg-warn/10 p-2">
          {p.prs.map((x) => (
            <div key={x} className="text-sm font-bold text-warn">
              🏆 {x}
            </div>
          ))}
        </div>
      )}
      <div className="mt-2 flex gap-2">
        {REACTIONS.map((e) => {
          const list = reactions.filter((r) => r.emoji === e)
          const mine = list.some((r) => r.user_id === me)
          return (
            <button
              key={e}
              type="button"
              onClick={() => onReact(a.id, e, !mine)}
              className={cx('flex h-11 min-w-16 items-center justify-center gap-1 rounded-2xl px-3 text-lg font-bold active:scale-95', mine ? 'bg-brand text-white' : 'bg-card2')}
            >
              {e} {list.length > 0 && <span className="text-base">{list.length}</span>}
            </button>
          )
        })}
      </div>
    </Card>
  )
}

function Leaderboard({ data }: { data: GroupData }) {
  const [period, setPeriod] = useState<'week' | 'totaal'>('week')
  const monday = toISO(mondayOf(new Date()))
  const sc = period === 'week' ? scores(data.activities, data.reactions, monday) : scores(data.activities, data.reactions)
  const all = scores(data.activities, data.reactions)
  const rows = data.members
    .map((m) => ({ m, s: sc.get(m.id) ?? { total: 0, workouts: 0, prs: 0, weekBonus: 0, cheers: 0 }, lvl: levelOf(all.get(m.id)?.total ?? 0) }))
    .sort((a, b) => b.s.total - a.s.total)
  const medals = ['🥇', '🥈', '🥉']
  return (
    <>
      <div className="mt-4">
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'week', label: 'Deze week' },
            { value: 'totaal', label: 'Totaal' },
          ]}
        />
      </div>
      <div className="mt-3 flex flex-col gap-2">
        {rows.map((r, i) => (
          <Card key={r.m.id} className={cx('flex items-center gap-3 p-3', r.m.id === data.me && 'ring-2 ring-acc')}>
            <span className="w-8 text-center text-2xl font-black">{r.s.total > 0 ? (medals[i] ?? i + 1) : '–'}</span>
            <Avatar p={r.m} size={40} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-black">
                {r.m.name} <span className="text-sm font-semibold text-mute">{r.lvl.emoji} {r.lvl.name}</span>
              </div>
              <div className="text-xs text-mute">
                🏋️ {r.s.workouts} · 🏆 {r.s.prs} · 🔥 {r.s.weekBonus} · 👏 {r.s.cheers}
              </div>
            </div>
            <div className="text-right">
              <div className="text-brand text-2xl font-black">{r.s.total}</div>
              <div className="text-xs text-mute">punten</div>
            </div>
          </Card>
        ))}
      </div>
      <PointsRules />
    </>
  )
}

function PointsRules() {
  return (
    <Card className="mt-3">
      <div className="mb-1 font-black">Zo verdien je punten</div>
      <div className="flex flex-col gap-1 text-sm">
        <div>🏋️ Training afgerond: <b>+{POINTS.workout}</b> (ook een lichte dag)</div>
        <div>
          🏆 Nieuw record: <b>+{POINTS.pr}</b> per record (max {POINTS.prMaxPerWorkout} per training)
        </div>
        <div>
          🔥 Weekbonus: <b>+{POINTS.week4}</b> bij 4 trainingen, <b>+{POINTS.week5}</b> extra bij 5
        </div>
        <div>
          👏 Iemand aanmoedigen met een reactie: <b>+{POINTS.cheer}</b> (max {POINTS.cheerMaxPerWeek} per week)
        </div>
      </div>
      <p className="mt-2 text-sm text-mute">Extra sets leveren bewust geen punten op: zo blijft het om slim trainen gaan, niet om zoveel mogelijk.</p>
    </Card>
  )
}

function Challenge({ data, onGoal }: { data: GroupData; onGoal: (goal: number) => void }) {
  const month = todayISO().slice(0, 7)
  const acts = data.activities.filter((a) => a.payload.date.startsWith(month))
  const total = acts.length
  const goal = data.group.monthly_goal
  const pct = Math.min(100, Math.round((total / goal) * 100))
  const [edit, setEdit] = useState<number | null>(null)
  const monthName = new Intl.DateTimeFormat('nl-BE', { month: 'long' }).format(new Date())
  return (
    <>
      <div className="bg-brand shadow-glow mt-4 rounded-3xl p-4 text-white">
        <div className="text-sm font-bold uppercase opacity-90">Groepsuitdaging {monthName}</div>
        <div className="mt-1 text-4xl font-black">
          {total}/{goal}
        </div>
        <div className="font-semibold">trainingen samen</div>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white transition-[width] duration-700" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 font-bold">{pct >= 100 ? 'Uitdaging gehaald! 🎉' : `Nog ${goal - total} te gaan. Samen sterk! 💪`}</div>
      </div>

      <SectionTitle>Bijdrage</SectionTitle>
      <Card className="flex flex-col gap-2">
        {data.members.map((m) => {
          const n = acts.filter((a) => a.user_id === m.id).length
          return (
            <div key={m.id} className="flex items-center gap-2">
              <Avatar p={m} size={32} />
              <span className="w-20 truncate font-semibold">{m.name}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-card2">
                <div className="bg-brand h-full rounded-full" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
              </div>
              <span className="w-6 text-right font-black">{n}</span>
            </div>
          )
        })}
      </Card>

      <SectionTitle>Doel aanpassen</SectionTitle>
      <Card>
        <Stepper value={edit ?? goal} step={5} min={5} max={500} decimal={false} big={false} onChange={(v) => setEdit(v)} />
        <Btn className="mt-2 w-full" disabled={edit == null || edit === goal} onClick={() => edit && onGoal(edit)}>
          Bewaar doel
        </Btn>
      </Card>
    </>
  )
}
