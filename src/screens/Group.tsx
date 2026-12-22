import { ClipboardList, Flame, Hand, RefreshCw, Share2, Swords, Trophy, Users, Zap } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Avatar } from '../components/Avatar'
import { GroupAdmin } from '../components/GroupAdmin'
import { GroupBoard, PlanCard } from '../components/GroupBoard'
import { GroupFeed } from '../components/GroupFeed'
import { MemberProfile } from '../components/MemberProfile'
import { LiftTogether } from '../components/LiftTogether'
import { loadDoneSessions } from '../lib/session'
import { totalKg } from '../lib/lifted'
import { SharedProgramCard, ShareProgramSheet } from '../components/SharedPrograms'
import { PushToggle } from '../components/PushToggle'
import { Btn, Card, cx, HeroHeader, SectionTitle, Segmented, Stepper, Toggle } from '../components/ui'
import { WORKOUT_BY_ID } from '../data/program'
import {
  cloudReady,
  createGroup,
  createPlan,
  deleteMessage,
  deletePlan,
  newGroupCode,
  postMessage,
  removeMember,
  renameGroup,
  setPlanJoin,
  transferAdmin,
  unbanMember,
  watchMessages,
  myGroupId,
  syncLifted,
  flushOutbox,
  getMyProfile,
  joinGroup,
  leaveGroup,
  loadGroup,
  saveProfile,
  sendPoke,
  setMonthlyGoal,
  toggleReaction,
  addComment,
  attachPhotoToActivity,
  deleteComment,
  removeJoker,
  removePhoto,
  useJoker,
  type GroupData,
  type Profile,
} from '../lib/cloud'
import { addDays, daysBetween, mondayOf, parseISO, todayISO, toISO } from '../lib/dates'
import { quests, themeOf, themeRanking } from '../lib/themes'
import { addFriendWorkout } from '../lib/copyWorkout'
import { createSession } from '../lib/session'
import { compareDuel, duelPairs, groupStreak, lastWeekChampions, lastWeekRecap, weekIndex, weekScores, WEEK_GOAL } from '../lib/group'
import { setSetting, type Settings } from '../lib/settings'
import { showToast } from '../lib/toast'
import { clearInvite, inviteLink, parseCode, pendingInvite } from '../lib/invite'

const AVATARS = ['💪', '🔥', '🦍', '🐻', '🦁', '⚡', '🚀', '🏋️', '🐺', '🦾']

export function Group({ settings, onOpenSession }: { settings: Settings; onOpenSession: (id: number) => void }) {
  const [profileId, setProfileId] = useState<string | null>(null)
  const [sharing, setSharing] = useState(false)
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  const [data, setData] = useState<GroupData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [tab, setTab] = useState<'week' | 'feed' | 'prikbord' | 'uitdaging'>('week')

  const refresh = useCallback(async () => {
    if (!cloudReady) return
    setError(null)
    try {
      await flushOutbox()
      const p = await getMyProfile()
      setProfile(p)
      // Je eigen totaal getilde kilo's bijwerken voor "Samen tillen"
      if (p) await syncLifted(totalKg(await loadDoneSessions())).catch(() => {})
      // Geen groep (meer) op dit toestel, maar wel lid van een groep? Dan daarheen (bv. na samenvoegen).
      const fallback = async () => {
        const other = p ? await myGroupId() : null
        await setSetting('groupId', other)
        if (!other) setData(null)
        else showToast('Je groep is bijgewerkt', 'info')
      }
      if (p && settings.groupId) {
        const d = await loadGroup(settings.groupId)
        if (!d) await fallback()
        else setData(d)
      } else if (p) await fallback()
      else setData(null)
    } catch (e) {
      setError((e as Error).message)
      setProfile((cur) => (cur === undefined ? null : cur))
    }
  }, [settings.groupId])

  useEffect(() => {
    void refresh()
    const onVis = () => document.visibilityState === 'visible' && void refresh()
    document.addEventListener('visibilitychange', onVis)
    const t = window.setInterval(() => document.visibilityState === 'visible' && void refresh(), 45_000)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.clearInterval(t)
    }
  }, [refresh])

  // Prikbord live bijwerken
  const gid = data?.group.id
  useEffect(() => {
    if (!gid) return
    return watchMessages(gid, () => void refresh())
  }, [gid, refresh])

  // Ongelezen berichten (van anderen) sinds je laatst op het prikbord keek
  const seenKey = gid ? `gymlog-seen-msg-${gid}` : ''
  const lastOther = data ? Math.max(0, ...data.messages.filter((m) => m.user_id !== data.me).map((m) => m.id)) : 0
  const unread = !!seenKey && lastOther > Number(localStorage.getItem(seenKey) ?? 0)
  useEffect(() => {
    if (tab === 'prikbord' && seenKey && lastOther) localStorage.setItem(seenKey, String(lastOther))
  }, [tab, seenKey, lastOther])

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

  const poke = (to: string, kind: 'cheer' | 'nudge', name: string) =>
    run(async () => {
      await sendPoke(to, kind)
      showToast(kind === 'cheer' ? `Aanmoediging gestuurd naar ${name}` : `${name} is gepord 👉`, 'good')
    })

  const isAdmin = !!data && data.group.created_by === data.me
  const nextPlan = data?.plans.find((p) => new Date(p.at).getTime() > Date.now() - 30 * 60_000)
  const joinPlan = (id: number, on: boolean) =>
    void run(async () => {
      await setPlanJoin(id, on)
      if (on) showToast('Top, je gaat mee! 💪')
      await refresh()
    })

  let body: ReactNode
  if (!cloudReady) {
    body = (
      <Card className="mt-4">
        <div className="text-lg font-black">Nog niet ingesteld</div>
        <p className="mt-1 text-mute">De groep heeft een online database nodig.</p>
      </Card>
    )
  } else if (profile === undefined) {
    body = <p className="mt-6 text-center text-mute">Laden…</p>
  } else if (!profile) {
    const inv = pendingInvite()
    body = (
      <>
        {inv && (
          <div className="mt-4 rounded-2xl bg-acc/10 p-3 font-semibold text-acc">
            👋 {inv.from ?? 'Een vriend'} nodigt je uit{inv.group ? ` voor ${inv.group}` : ''}. Kies eerst je naam, dan word je lid.
          </div>
        )}
        <ProfileForm busy={busy} onSave={(n, e) => run(async () => { await saveProfile(n, e); await refresh() })} />
      </>
    )
  } else if (!settings.groupId || !data) {
    body = (
      <JoinOrCreate
        busy={busy}
        onCreate={(name) => run(async () => { const g = await createGroup(name); await setSetting('groupId', g.id) })}
        onJoin={(code) => run(async () => { const g = await joinGroup(code); clearInvite(); await setSetting('groupId', g.id); showToast(`Welkom in ${g.name}! 💪`) })}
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
              { value: 'week', label: 'Week' },
              { value: 'feed', label: 'Feed' },
              { value: 'prikbord', label: unread && tab !== 'prikbord' ? 'Prikbord •' : 'Prikbord' },
              { value: 'uitdaging', label: 'Doel' },
            ]}
          />
        </div>
        {tab === 'week' && nextPlan && (
          <div className="mt-4">
            <div className="mb-1 px-1 text-sm font-bold tracking-wider text-mute uppercase">Volgende afspraak</div>
            <PlanCard plan={nextPlan} data={data} isAdmin={isAdmin} onJoin={joinPlan} onDelete={(id) => void run(async () => { await deletePlan(id); await refresh() })} />
          </div>
        )}
        {tab === 'week' && (
          <ThisWeek
            data={data}
            onPoke={poke}
            busy={busy}
            onProfile={setProfileId}
            onJoker={(on) =>
              void run(async () => {
                const mon = toISO(mondayOf(new Date()))
                if (on) await useJoker(mon)
                else await removeJoker(mon)
                showToast(on ? 'Joker ingezet 🃏 Deze week telt als gehaald.' : 'Joker ingetrokken')
                await refresh()
              })
            }
          />
        )}
        {tab === 'prikbord' && (
          <GroupBoard
            data={data}
            isAdmin={isAdmin}
            busy={busy}
            onPost={async (t) => {
              let ok = false
              await run(async () => {
                await postMessage(data.group.id, t)
                ok = true
                await refresh()
              })
              return ok
            }}
            onDeleteMsg={(id) => void run(async () => { await deleteMessage(id); await refresh() })}
            onPlan={(at, what) => void run(async () => { await createPlan(data.group.id, at, what); showToast('Afspraak gedeeld met je groep 📅'); await refresh() })}
            onJoin={joinPlan}
            onDeletePlan={(id) => void run(async () => { await deletePlan(id); await refresh() })}
          />
        )}
        {tab === 'feed' && (
          <GroupFeed
            data={data}
            isAdmin={isAdmin}
            busy={busy}
            top={
              <button
                type="button"
                onClick={() => setSharing(true)}
                className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-info/40 font-bold text-info active:bg-info/5"
              >
                <ClipboardList size={18} /> Deel je schema met de groep
              </button>
            }
            renderProgram={(row) => (
              <SharedProgramCard row={row} data={data} settings={settings} isAdmin={isAdmin} onChanged={() => void refresh()} onProfile={setProfileId} />
            )}
            h={{
              onReact: (id, emoji, on) => void run(async () => { await toggleReaction(id, emoji, on); await refresh() }),
              onComment: async (id, text) => {
                let ok = false
                await run(async () => { await addComment(id, text); ok = true; await refresh() })
                return ok
              },
              onDeleteComment: (id) => void run(async () => { await deleteComment(id); await refresh() }),
              onPhoto: (a, file) => void run(async () => { showToast('Foto uploaden…', 'info', 2000); await attachPhotoToActivity(a, file); showToast('Foto gedeeld 📸'); await refresh() }),
              onRemovePhoto: (a) => void run(async () => { await removePhoto(a, a.user_id === data.me); await refresh() }),
              onCopy: (a, who) =>
                void run(async () => {
                  const wid = await addFriendWorkout(a, who, settings)
                  if (!wid) throw new Error('Deze training bevat geen oefeningen die jouw app kent.')
                  onOpenSession(await createSession(wid, settings))
                }),
              onProfile: setProfileId,
            }}
          />
        )}
        {tab === 'uitdaging' && <Challenge data={data} onGoal={(g) => run(async () => { await setMonthlyGoal(data.group.id, g); await refresh() })} />}

        <GroupAdmin
          data={data}
          busy={busy}
          onRemove={(id, name) => {
            if (!window.confirm(`${name} uit de groep verwijderen? ${name} kan niet opnieuw lid worden, tenzij je die later terug toelaat.`)) return
            void run(async () => { await removeMember(data.group.id, id); showToast(`${name} is verwijderd`); await refresh() })
          }}
          onMakeAdmin={(id, name) => {
            if (!window.confirm(`${name} beheerder maken? Jij bent dan geen beheerder meer.`)) return
            void run(async () => { await transferAdmin(data.group.id, id); showToast(`${name} is nu beheerder`); await refresh() })
          }}
          onRename={(name) => void run(async () => { await renameGroup(data.group.id, name); await refresh() })}
          onNewCode={() => void run(async () => { const c = await newGroupCode(data.group.id); showToast(`Nieuwe code: ${c}`); await refresh() })}
          onUnban={(id) => run(async () => { await unbanMember(data.group.id, id) })}
        />

        <SectionTitle>Instellingen</SectionTitle>
        <Card className="flex flex-col gap-2">
          <PushToggle />
          <Toggle
            checked={settings.shareWorkouts}
            onChange={(v) => void setSetting('shareWorkouts', v)}
            label="Mijn trainingen delen"
            sub="Soort, sets, duur en records. Nooit je gewicht, taille of foto's."
          />
          <Btn onClick={() => setProfile(null)}>Naam of avatar wijzigen</Btn>
          <Btn
            variant="ghost"
            onClick={() => {
              if (!window.confirm(`Groep "${data.group.name}" verlaten? Je kan later terug met de code ${data.group.code}.${isAdmin && data.members.length > 1 ? ' Het langst aanwezige lid wordt dan beheerder.' : ''}`)) return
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

  const champions = data ? lastWeekChampions(data.activities, data.members.map((m) => m.id)) : new Set<string>()

  return (
    <div className="pb-48">
      <HeroHeader title={data ? data.group.name : 'Groep'}>
        {data ? (
          <>
            <div className="mt-3 flex items-center gap-2">
              <div className="flex -space-x-2">
                {data.members.slice(0, 6).map((m) => (
                  <span key={m.id} className="rounded-full ring-2 ring-white/70">
                    <Avatar p={m} size={34} crown={champions.has(m.id)} />
                  </span>
                ))}
              </div>
              <span className="text-sm font-semibold text-white/90">{data.members.length} {data.members.length === 1 ? 'lid' : 'leden'}</span>
              <button type="button" aria-label="Vernieuwen" className="ml-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white/20" onClick={() => void refresh()}>
                <RefreshCw size={18} />
              </button>
            </div>
            <button
              type="button"
              className="mt-3 flex w-full items-center justify-between rounded-2xl bg-white/20 px-3 py-2 backdrop-blur active:bg-white/30"
              onClick={() => {
                const me = data.members.find((m) => m.id === data.me)?.name
                const url = inviteLink(data.group.code, data.group.name, me)
                const text = `Train mee in Gymlog! Tik op de link en word lid van "${data.group.name}" (code ${data.group.code}):`
                if (navigator.share) void navigator.share({ text, url }).catch(() => {})
                else void navigator.clipboard?.writeText(`${text} ${url}`).then(() => showToast('Uitnodiging gekopieerd'))
              }}
            >
              <span className="text-sm font-semibold">Nodig vrienden uit</span>
              <span className="flex items-center gap-2 font-mono text-lg font-black tracking-widest">
                {data.group.code} <Share2 size={16} />
              </span>
            </button>
          </>
        ) : (
          <p className="mt-1 text-white/90">Train samen, daag elkaar uit en moedig elkaar aan.</p>
        )}
      </HeroHeader>
      <div className="px-4">
        {error && <div className="mt-4 rounded-2xl bg-bad/12 p-3 font-semibold text-bad">{error}</div>}
        {body}
      </div>
      {sharing && data && (
        <ShareProgramSheet
          settings={settings}
          myName={data.members.find((m) => m.id === data.me)?.name}
          onClose={() => {
            setSharing(false)
            void refresh()
          }}
        />
      )}
      {data && profileId && <MemberProfile data={data} uid={profileId} onClose={() => setProfileId(null)} onPoke={(to, kind, name) => void poke(to, kind, name)} />}
    </div>
  )
}

function ThisWeek({
  data,
  onPoke,
  busy,
  onProfile,
  onJoker,
}: {
  data: GroupData
  onPoke: (to: string, kind: 'cheer' | 'nudge', name: string) => void
  busy: boolean
  onProfile: (id: string) => void
  onJoker: (on: boolean) => void
}) {
  const byId = new Map(data.members.map((m) => [m.id, m]))
  const jokerSet = new Set(data.jokers.map((j) => `${j.user_id}|${j.week}`))
  const streak = groupStreak(data.activities, data.members, new Date(), jokerSet)
  const ids = data.members.map((m) => m.id)
  const mon = mondayOf(new Date())
  const theme = themeRanking(data.activities, ids, mon)
  const lastTheme = themeRanking(data.activities, ids, addDays(mon, -7))
  const myQuest = quests(data.activities, ids, mon).find((q) => q.a === data.me || q.b === data.me)
  const thisMonth = toISO(new Date()).slice(0, 7)
  const myJokerThisWeek = jokerSet.has(`${data.me}|${toISO(mon)}`)
  const jokerUsedThisMonth = data.jokers.some((j) => j.user_id === data.me && j.week.slice(0, 7) === thisMonth)
  const monday = toISO(mondayOf(new Date()))
  const daysLeft = 6 - daysBetween(parseISO(monday), parseISO(todayISO()))
  const pairs = duelPairs(data.members.map((m) => m.id), weekIndex())
  const sc = weekScores(data.activities, monday)
  const myPair = pairs.find(([a, b]) => a === data.me || b === data.me)
  const champions = lastWeekChampions(data.activities, data.members.map((m) => m.id))
  const recap = lastWeekRecap(data.activities)
  const live = data.live.filter((l) => l.user_id !== data.me)

  return (
    <div className="mt-4 flex flex-col gap-3">
      {/* Nu in de gym */}
      {live.length > 0 && (
        <Card className="border-2 border-good/40">
          <div className="mb-2 flex items-center gap-2 text-sm font-black tracking-wider text-good uppercase">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-good opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-good" />
            </span>
            Nu in de gym
          </div>
          <div className="flex flex-col gap-2">
            {live.map((l) => {
              const who = byId.get(l.user_id)
              return (
                <div key={l.user_id} className="flex items-center gap-3">
                  <Avatar p={who} size={40} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-black">
                      {who?.name ?? 'Iemand'} traint {l.workout in WORKOUT_BY_ID ? WORKOUT_BY_ID[l.workout].name : l.workout}
                    </div>
                    <div className="text-sm text-mute">
                      {l.sets_done}/{l.sets_total} sets{l.duo ? ` · samen met ${l.duo}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onPoke(l.user_id, 'cheer', who?.name ?? 'je maatje')}
                    className="bg-brand flex h-11 items-center gap-1 rounded-xl px-3 text-sm font-black text-white active:scale-95"
                  >
                    <Flame size={16} /> Push!
                  </button>
                </div>
              )
            })}
          </div>
        </Card>
      )}

      {/* Groepsreeks */}
      <Card>
        <div className="flex items-center gap-3">
          <span className={cx('flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl', streak.weeks > 0 ? 'bg-acc text-acc-ink' : 'bg-card2 text-mute')}>
            <Flame size={22} strokeWidth={2.6} />
            <span className="text-lg leading-none font-black">{streak.weeks}</span>
          </span>
          <div className="min-w-0">
            <div className="text-lg font-black">Groepsreeks: {streak.weeks} {streak.weeks === 1 ? 'week' : 'weken'}</div>
            <div className="text-sm text-mute">
              {streak.thisWeekDone ? 'Deze week is binnen! Iedereen haalde het.' : `Iedereen minstens ${WEEK_GOAL} trainingen deze week, nog ${daysLeft} ${daysLeft === 1 ? 'dag' : 'dagen'}.`}
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {streak.thisWeek.map((x) => {
            const m = byId.get(x.id)
            return (
              <div key={x.id} className="flex items-center gap-2">
                <button type="button" onClick={() => onProfile(x.id)} className="flex items-center gap-2">
                  <Avatar p={m} size={32} crown={champions.has(x.id)} />
                  <span className="w-20 truncate text-left text-sm font-bold">
                    {x.id === data.me ? 'Jij' : m?.name}
                    {x.joker ? ' 🃏' : ''}
                  </span>
                </button>
                <div className="flex flex-1 gap-1">
                  {Array.from({ length: WEEK_GOAL }, (_, i) => (
                    <span key={i} className={cx('h-2.5 flex-1 rounded-full', i < x.count ? 'bg-good' : 'bg-card2')} />
                  ))}
                </div>
                {x.done ? (
                  <span className="w-14 text-right text-sm font-black text-good">{x.joker && x.count < WEEK_GOAL ? '🃏' : `✓ ${x.count}`}</span>
                ) : x.id !== data.me ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onPoke(x.id, 'nudge', m?.name ?? 'je maatje')}
                    className="flex h-8 w-14 items-center justify-center gap-1 rounded-lg bg-card2 text-xs font-black active:bg-line"
                  >
                    <Hand size={13} /> Por
                  </button>
                ) : (
                  <span className="w-14 text-right text-sm font-bold text-mute">
                    {x.count}/{WEEK_GOAL}
                  </span>
                )}
              </div>
            )
          })}
        </div>
        {(myJokerThisWeek || !jokerUsedThisMonth) && (streak.thisWeek.find((x) => x.id === data.me)?.count ?? 0) < WEEK_GOAL && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              myJokerThisWeek
                ? window.confirm('Je joker van deze week intrekken?') && onJoker(false)
                : window.confirm('Joker inzetten voor deze week? Je telt dan mee als "gehaald" voor de groepsreeks. Je krijgt er één per maand: gebruik hem als je ziek bent of op reis.') && onJoker(true)
            }
            className="mt-3 w-full rounded-xl bg-card2 py-2 text-sm font-semibold text-mute active:bg-line"
          >
            {myJokerThisWeek ? '🃏 Joker ingezet · intrekken' : '🃏 Ziek of op reis? Zet je joker in (1 per maand)'}
          </button>
        )}
      </Card>

      <LiftTogether data={data} onProfile={onProfile} />

      {/* Thema van de week */}
      <Card>
        <div className="flex items-center gap-2">
          <span className="text-2xl">{theme.theme.emoji}</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold tracking-wider text-mute uppercase">Thema van de week</div>
            <div className="text-lg leading-tight font-black">{theme.theme.title}</div>
          </div>
          <span className="text-sm text-mute">nog {daysLeft} d</span>
        </div>
        <p className="mt-1 text-sm text-mute">{theme.theme.desc}</p>
        {theme.rows.every((r) => r.score === 0) && <p className="mt-1 text-sm font-semibold text-acc">Nog niemand gescoord deze week. Pak jij de eerste punten?</p>}
        <div className="mt-3 flex flex-col gap-1.5">
          {theme.rows.map((r, i) => {
            const m = byId.get(r.id)
            const lead = theme.winners.includes(r.id)
            return (
              <button key={r.id} type="button" onClick={() => onProfile(r.id)} className={cx('flex items-center gap-2 rounded-xl px-2 py-1.5 text-left', r.id === data.me && 'bg-acc/10')}>
                <span className="w-5 text-center text-sm font-black text-mute">{r.score > 0 ? i + 1 : '–'}</span>
                <Avatar p={m} size={28} />
                <span className="flex-1 truncate text-sm font-bold">{r.id === data.me ? 'Jij' : m?.name}</span>
                <span className={cx('text-sm font-black', lead ? 'text-acc' : 'text-mute')}>
                  {lead ? '👑 ' : ''}
                  {theme.theme.fmt(r.score)}
                </span>
              </button>
            )
          })}
        </div>
        {lastTheme.winners.length > 0 && (
          <p className="mt-2 text-xs text-mute">
            Vorige week ({themeOf(addDays(mon, -7)).title}): gewonnen door {lastTheme.winners.map((w) => (w === data.me ? 'jou' : byId.get(w)?.name)).join(' & ')} 🏅
          </p>
        )}
      </Card>

      {/* Teamopdracht */}
      {myQuest && myQuest.b && (
        <Card>
          <div className="flex items-center gap-2">
            <Users size={20} className="text-info" />
            <span className="text-lg font-black">Teamopdracht</span>
            {myQuest.done && <span className="ml-auto rounded-full bg-good/15 px-2 py-0.5 text-xs font-black text-good">gehaald!</span>}
          </div>
          <p className="mt-1 text-sm text-mute">
            Jij en {byId.get(myQuest.a === data.me ? myQuest.b : myQuest.a)?.name}: samen {myQuest.goal} trainingen deze week.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <div className="flex -space-x-2">
              <Avatar p={byId.get(myQuest.a)} size={36} />
              <Avatar p={byId.get(myQuest.b)} size={36} />
            </div>
            <div className="h-4 flex-1 overflow-hidden rounded-full bg-card2">
              <div className="bg-acc h-full rounded-full transition-[width] duration-700" style={{ width: `${Math.min(100, (myQuest.count / myQuest.goal) * 100)}%` }} />
            </div>
            <span className="font-black tabular-nums">
              {Math.min(myQuest.count, myQuest.goal)}/{myQuest.goal}
            </span>
          </div>
        </Card>
      )}

      {/* Duel van de week */}
      <Card>
        <div className="mb-2 flex items-center gap-2">
          <Swords size={20} className="text-acc" />
          <span className="text-lg font-black">Duel van de week</span>
          <span className="ml-auto text-sm text-mute">nog {daysLeft} d</span>
        </div>
        {data.members.length < 2 ? (
          <p className="text-mute">Nodig een vriend uit: met twee begint het duel.</p>
        ) : myPair && myPair[1] ? (
          (() => {
            const [a, b] = myPair[0] === data.me ? myPair : [myPair[1]!, myPair[0]]
            const sa = sc.get(a)
            const sb = sc.get(b!)
            const c = compareDuel(sa, sb)
            const other = byId.get(b!)
            return (
              <div className="rounded-2xl bg-card2 p-3">
                <div className="flex items-center justify-around">
                  <div className="flex flex-col items-center">
                    <Avatar p={byId.get(a)} size={48} />
                    <span className="mt-1 text-sm font-bold">Jij</span>
                  </div>
                  <div className="text-center">
                    <div className="text-4xl font-black tabular-nums">
                      <span className={c > 0 ? 'text-good' : ''}>{sa?.workouts ?? 0}</span>
                      <span className="text-mute"> – </span>
                      <span className={c < 0 ? 'text-bad' : ''}>{sb?.workouts ?? 0}</span>
                    </div>
                    <div className="text-xs font-semibold text-mute">trainingen · bij gelijkstand tellen records</div>
                  </div>
                  <div className="flex flex-col items-center">
                    <Avatar p={other} size={48} crown={champions.has(b!)} />
                    <span className="mt-1 max-w-20 truncate text-sm font-bold">{other?.name}</span>
                  </div>
                </div>
                <div className={cx('mt-2 text-center font-black', c > 0 ? 'text-good' : c < 0 ? 'text-warn' : 'text-mute')}>
                  {c > 0 ? 'Je staat voor!' : c < 0 ? `${other?.name} staat voor: tijd voor actie!` : 'Gelijkstand: wie zet de volgende stap?'}
                </div>
              </div>
            )
          })()
        ) : (
          <p className="text-mute">Vrije week voor jou: probeer je eigen aantal van vorige week te verslaan.</p>
        )}
        {pairs.filter((p) => p[1] && p !== myPair).length > 0 && (
          <div className="mt-2 flex flex-col gap-1 text-sm">
            {pairs
              .filter((p) => p[1] && p !== myPair)
              .map(([a, b]) => (
                <div key={a + b} className="flex justify-between text-mute">
                  <span>
                    {byId.get(a)?.name} vs {byId.get(b!)?.name}
                  </span>
                  <span className="font-bold text-ink">
                    {sc.get(a)?.workouts ?? 0} – {sc.get(b!)?.workouts ?? 0}
                  </span>
                </div>
              ))}
          </div>
        )}
        <p className="mt-2 text-xs text-mute">De winnaar draagt volgende week de kroon. Elke week een andere tegenstander.</p>
      </Card>

      {/* Weekoverzicht van vorige week */}
      {(recap.mvp.length > 0 || recap.recordKing || recap.duos.length > 0) && (
        <Card>
          <div className="mb-2 text-lg font-black">Vorige week</div>
          <div className="flex flex-col gap-2">
            {recap.mvp.length > 0 && (
              <div className="flex items-center gap-2">
                <Trophy size={18} className="text-[#ca8a04]" />
                <span>
                  <b>Meeste trainingen:</b> {recap.mvp.map((x) => byId.get(x.id)?.name).join(' & ')} ({recap.mvp[0].workouts})
                </span>
              </div>
            )}
            {recap.recordKing && (
              <div className="flex items-center gap-2">
                <Zap size={18} className="text-acc" />
                <span>
                  <b>Recordkoning:</b> {byId.get(recap.recordKing.id)?.name} ({recap.recordKing.prs} {recap.recordKing.prs === 1 ? 'record' : 'records'})
                </span>
              </div>
            )}
            {recap.duos.length > 0 && (
              <div className="flex items-center gap-2">
                <Users size={18} className="text-info" />
                <span>
                  <b>Samen getraind</b> met {recap.duos.join(', ')}
                </span>
              </div>
            )}
          </div>
        </Card>
      )}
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
          <button key={a} type="button" onClick={() => setEmoji(a)} className={cx('h-14 rounded-2xl text-3xl', a === emoji ? 'bg-acc' : 'bg-card2')}>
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
  const invite = pendingInvite()
  const [name, setName] = useState('')
  const [code, setCode] = useState(invite?.code ?? '')
  const [pasteMsg, setPasteMsg] = useState<string | null>(null)
  const paste = async () => {
    try {
      const c = parseCode(await navigator.clipboard.readText())
      if (c) {
        setCode(c)
        onJoin(c)
      } else setPasteMsg('Geen code gevonden. Typ ze hieronder.')
    } catch {
      setPasteMsg('Plakken lukte niet. Typ de code hieronder.')
    }
  }
  return (
    <>
      {invite && (
        <div className="bg-brand shadow-glow mt-4 rounded-3xl p-5 text-white">
          <div className="text-sm font-bold tracking-wider text-white/80 uppercase">Uitnodiging</div>
          <div className="text-2xl leading-tight font-black">
            {invite.from ? `${invite.from} nodigt je uit` : 'Je bent uitgenodigd'}
            {invite.group ? ` voor ${invite.group}` : ''}
          </div>
          <Btn variant="white" className="mt-4 h-14 w-full text-lg" disabled={busy} onClick={() => onJoin(invite.code)}>
            Word lid
          </Btn>
        </div>
      )}
      {!invite && 'clipboard' in navigator && (
        <Btn variant="primary" className="mt-4 h-14 w-full text-lg" disabled={busy} onClick={() => void paste()}>
          Plak code en word lid
        </Btn>
      )}
      {pasteMsg && <p className="mt-2 px-1 text-sm font-semibold text-warn">{pasteMsg}</p>}
      {!invite && (
      <Card className="mt-4">
        <div className="text-lg font-black">Word lid met een code</div>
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
      )}
      <Card className="mt-3">
        <div className="text-lg font-black">{invite ? 'Of maak je eigen groep' : 'Maak een nieuwe groep'}</div>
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
        <div className="mt-2 font-bold">{pct >= 100 ? 'Uitdaging gehaald!' : `Nog ${goal - total} te gaan. Samen sterk!`}</div>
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
                <div className="bg-acc h-full rounded-full" style={{ width: `${total ? (n / total) * 100 : 0}%` }} />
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

